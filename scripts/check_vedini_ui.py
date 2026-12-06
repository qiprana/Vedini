#!/usr/bin/env python3
"""Regression checks for the shared Vedini shell and compact chanting players."""
from __future__ import annotations
from html.parser import HTMLParser
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parent.parent
PAGES = (
    "index.html",
    "library.html",
    "purpose.html",
    "acknowledgements.html",
    "contact.html",
    "lalita/index.html",
    "vidura/index.html",
)
READERS = {
    "lalita/index.html": {
        "player": "practice-dock",
        "auto": "lalita-auto-next",
        "modes": ("repeat", "names"),
        "controls": (
            "dock-play", "dock-pause", "dock-next", "dock-stop",
            "learning-mode", "practice-from", "practice-to", "practice-repeat",
            "practice-voice", "guided-from", "guided-to", "guided-name-repeat",
            "guided-voice", "chant-speed", "practice-audio",
            "lalita-player-from", "lalita-player-to",
            "lalita-player-repeat", "lalita-player-recording",
            "divine-names-panel", "divine-names-rows",
        ),
    },
    "vidura/index.html": {
        "player": "vidura-player",
        "auto": "vidura-auto-next",
        "modes": ("full", "practice"),
        "controls": (
            "vidura-play", "vidura-pause", "vidura-next", "vidura-stop",
            "vidura-mode", "vidura-range-from", "vidura-range-to",
            "vidura-repeats", "vidura-speed", "vidura-audio",
            "vidura-shruti-enabled", "vidura-shruti-tonic",
        ),
    },
}

class Markup(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = []
        self.classes = []
        self.links = []
        self.scripts = []
        self.checkboxes = []
        self.modebuttons = []
        self.stack = []
        self.errors = []

    def handle_starttag(self, tag, attrs):
        data = dict(attrs)
        self.classes.extend(data.get("class", "").split())
        if "id" in data:
            self.ids.append(data["id"])
        if tag == "a":
            self.links.append(data.get("href", ""))
        if tag == "script" and data.get("src"):
            self.scripts.append(data["src"])
        if tag == "link" and data.get("href"):
            self.links.append(data["href"])
        if tag == "input" and data.get("type") == "checkbox":
            self.checkboxes.append(data.get("id", ""))
        for key in ("data-chant-mode", "data-vidura-mode"):
            if key in data:
                self.modebuttons.append(data[key])
        if tag in ("div", "aside", "section", "nav", "header", "details", "main"):
            self.stack.append(tag)

    def handle_endtag(self, tag):
        if tag in ("div", "aside", "section", "nav", "header", "details", "main"):
            if not self.stack or self.stack[-1] != tag:
                self.errors.append(f"Expected {self.stack[-1] if self.stack else '(nothing)'}, closed {tag}")
            else:
                self.stack.pop()


for path in PAGES:
    source = (ROOT / path).read_text(encoding="utf-8")
    p = Markup()
    p.feed(source)
    assert not p.errors and not p.stack, f"Broken section nesting {path}: {p.errors[:4]} {p.stack[:4]}"
    assert "vedini-site-header" in p.classes, f"{path}: missing site header"
    assert any("vedini-shell.js" in x for x in p.scripts), f"{path}: sticky shell missing"
    assert any("vedini-identity.css" in x for x in p.links), f"{path}: shared CSS missing"
    assert not any("vedini-collection-switch" in x for x in p.scripts), f"{path}: rejected switcher script"
    assert "vedini-reader-context" not in p.classes, f"{path}: rejected collection bar remains"
    assert "vedini-collection-switch" not in p.classes, f"{path}: rejected switcher remains"
    assert len(p.ids) == len(set(p.ids)), f"{path}: duplicate IDs"
    if path in READERS:
        want = READERS[path]
        assert want["player"] in p.ids and "vedini-compact-player" in p.classes, f"{path}: compact player absent"
        assert want["auto"] in p.checkboxes, f"{path}: auto-next checkbox missing"
        assert set(want["modes"]) == set(p.modebuttons), f"{path}: mode controls not wired"
        assert "vedini-player-more" in p.classes, f"{path}: no advanced settings disclosure"
        for control in want["controls"]:
            assert control in p.ids, f"{path}: required playback control {control} missing"
        assert any("vedini-player.css" in x for x in p.links), f"{path}: shared player styles missing"
        if path == "lalita/index.html":
            assert "vedini-engine-controls" in p.classes, "Missing hidden audio-engine wrapper"
            assert "vedini-unified-fields" in p.classes, "Missing single mode-independent field grid"
            assert "reader-print" not in p.ids, "Print Reading must be removed"
            assert any("divine-names-view.css" in x for x in p.links), "Integrated Divine Names styles missing"
    print(f"PASS {path}")

legacy_names=(ROOT / "lalita/names.html").read_text(encoding="utf-8")
assert 'index.html#divine-names' in legacy_names, "Legacy Divine Names link must lead into the reader"
assert 'Audio coming soon' not in legacy_names, "Disconnected audio placeholder must be removed"
print("PASS integrated Divine Names redirect")
styles = (ROOT / "vedini-identity.css").read_text(encoding="utf-8")
assert re.search(r"\.vedini-site-header[\s\S]*?position:sticky", styles), "Global sticky header missing"
for script in ("vedini-shell.js", "vedini-player.css"):
    assert (ROOT / script).exists(), f"Missing {script}"
assert not (ROOT / "vedini-collection-switch.js").exists(), "Rejected switcher still tracked"
print("PASS shared shell and reader-player contracts")
