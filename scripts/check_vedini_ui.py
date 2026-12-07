#!/usr/bin/env python3
"""Regression checks for the shared Vedini shell and compact chanting players."""
from __future__ import annotations
from html.parser import HTMLParser
from pathlib import Path
import re
import json

ROOT = Path(__file__).resolve().parent.parent
PAGES = (
    "index.html",
    "library.html",
    "purpose.html",
    "acknowledgements.html",
    "contact.html",
    "lalita/index.html",
    "lalita/names.html",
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
    nav=re.search(r'<nav class="site-tabs"[^>]*>(.*?)</nav>',source,re.S)
    assert nav, f"{path}: missing standard site navigation"
    labels=re.findall(r'<a class="site-tab[^"]*"[^>]*>([^<]+)</a>',nav.group(1))
    assert labels==["Home","Library","About","Contact"], f"{path}: inconsistent navigation labels {labels}"
    assert "vedini-shell.js?v=20261206-menu-tap-v3" in source, f"{path}: shared menu version missing"
    expected_style=("20261206-integrated-header-v5" if path in
      {"lalita/index.html","lalita/names.html","vidura/index.html"}
      else "20261206-unified-nav-v4")
    assert "vedini-identity.css?v="+expected_style in source, f"{path}: shared navigation styles missing"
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
            assert "divine-names-panel" not in p.ids, "Separate Divine Names must not be embedded in study"
            assert {"./index.html?mode=study", "./chant.html", "./names.html"}.issubset(set(p.links)), "All three reading views must be linked"
    print(f"PASS {path}")

legacy_names=(ROOT / "lalita/names.html").read_text(encoding="utf-8")
assert 'id="name-rows"' in legacy_names, "Original 1000-name Divine Names table must be restored"
assert 'href="./chant.html"' in legacy_names, "Divine Names must link to Full Chanting"
assert 'http-equiv="refresh"' not in legacy_names, "Divine Names must not redirect"
chant=(ROOT / "lalita/chant.html").read_text(encoding="utf-8")
assert 'index.html?mode=full' in chant, "Full Chanting URL must still open the full reader mode"
print("PASS separate Divine Names and Full Chanting routes")
styles = (ROOT / "vedini-identity.css").read_text(encoding="utf-8")
assert re.search(r"\.vedini-site-header[\s\S]*?position:sticky", styles), "Global sticky header missing"
for script in ("vedini-shell.js", "vedini-player.css"):
    assert (ROOT / script).exists(), f"Missing {script}"
assert not (ROOT / "vedini-collection-switch.js").exists(), "Rejected switcher still tracked"
audio_map=json.loads((ROOT/"data/lalita/dhyana-mss-phrases.json").read_text(encoding="utf-8"))
by_dhyana={n:0 for n in range(1,5)}
for phrase in audio_map["phrases"]:
    if phrase["verse"] in by_dhyana:
        assert phrase.get("clip") or phrase.get("clips"), f"Unmapped Dhyana phrase: {phrase}"
        by_dhyana[phrase["verse"]]+=1
assert all(count>0 for count in by_dhyana.values()), f"Missing Dhyana phrase audio: {by_dhyana}"
application=(ROOT/"app.js").read_text(encoding="utf-8")
assert "function guidedBuildSequence(" in application, "Guided playback needs Dhyana-aware range"
assert 'from.value="s-1"' in application and 'to.value="s-"+Math.min(10,verses.length)' in application, "Default range should match both modes"
for path in ("lalita/index.html","lalita/names.html","vidura/index.html"):
    source=(ROOT/path).read_text(encoding="utf-8")
    assert "vedini-kannada-iast.js?v=20261206-sanskrit-v2" in source, f"{path}: refreshed Sanskrit selector missing"
    assert "vedini-kannada-iast.css?v=20261206-sanskrit-v2" in source, f"{path}: refreshed language typography missing"
select_js=(ROOT/"vedini-kannada-iast.js").read_text(encoding="utf-8")
assert '<option value="dev">Sanskrit</option>' in select_js, "Primary language must be labeled Sanskrit"
assert '<option value="dev">English</option>' not in select_js, "Old English label remains"
identity=(ROOT/"vedini-identity.css").read_text(encoding="utf-8")
for selector in ("lalita-view-switcher a","verse-type-tabs button","vidura-verse-navigation button"):
    assert selector in identity, f"Missing shared underline-menu CSS: {selector}"
print("PASS consistent navigation and Sanskrit/Kannada type labels")
print("PASS Dhyana phrase mappings:",by_dhyana)
print("PASS shared shell and reader-player contracts")


# Editorial headings are attached to the established expanded meaning files,
# not to a parallel database or separate sloka pages.
files=("001-010","011-020","021-030","031-040","041-050","051-100","101-150","151-183")
metadata=[]
for section in files:
    contents=json.loads((ROOT/f"data/lalita/expanded-verses-{section}.json").read_text(encoding="utf-8"))
    metadata.extend(contents["verses"])
assert len(metadata)==183
assert sorted(v["verse_number"] for v in metadata)==list(range(1,184)), "All 183 sloka numbers must remain stable"
for verse in metadata:
    assert isinstance(verse.get("title"),str) and 9<=len(verse["title"])<=95, f"Bad title in sloka {verse['verse_number']}"
    tags=verse.get("tags")
    assert isinstance(tags,list) and 2<=len(tags)<=3, f"Missing tags in sloka {verse['verse_number']}"
    assert len(set(tags))==len(tags), f"Repeated tags in sloka {verse['verse_number']}"
    assert verse.get("meaning",{}).get("en") and verse.get("meaning",{}).get("kn"), f"Meaning lost for sloka {verse['verse_number']}"
dh=json.loads((ROOT/"data/lalita/dhyana.json").read_text(encoding="utf-8"))
assert len(dh)==4 and all(v.get("title") and v.get("tags") for v in dh), "All Dhyana verses need headings"
lalita_html=(ROOT/"lalita/index.html").read_text(encoding="utf-8")
assert 'class="vedini-verse-dropdown"' in lalita_html and 'id="verse-selector"' in lalita_html, "Native titled dropdown required"
assert 'id="verse-rail"' in lalita_html and 'hidden' in lalita_html, "Do not show long numbered strip"
assert 'vedini-verse-navigation.css' in lalita_html, "Missing compact dropdown styling"
app=(ROOT/"app.js").read_text(encoding="utf-8")
assert 'verseStudyTitle' in app and 'JSON.stringify(verseNavigation' in app, "Titles and tags must reach headings and search"
vidura_html=(ROOT/"vidura/index.html").read_text(encoding="utf-8")
assert 'class="vedini-vidura-intro"' in vidura_html and '<details class="about-lalita">' not in vidura_html, "Viduraniti needs readable visible hero"
for cssfile in ("vedini-verse-navigation.css","vedini-collection-hero.css"):
    assert (ROOT/cssfile).is_file(), f"Missing {cssfile}"
print("PASS 183 Lalita titles, tags, Dhyana headings, native dropdown and Viduraniti hero")

# Viduranīti now shares Lalitā's two reading destinations without
# duplicating the chanting player or changing the verse JSON/audio catalog.
vidura_reader=(ROOT/"vidura/index.html").read_text(encoding="utf-8")
vidura_js=(ROOT/"vidura/vidura.js").read_text(encoding="utf-8")
assert 'data-vidura-view="study"' in vidura_reader and 'data-vidura-view="full"' in vidura_reader
assert (ROOT/"vidura/chant.html").is_file() and "index.html?mode=full" in (ROOT/"vidura/chant.html").read_text(encoding="utf-8")
assert (ROOT/"vedini-vidura-study.css").is_file()
assert "function fullCard(" in vidura_js and "function setReaderView(" in vidura_js
assert "data-vidura-start" in vidura_js and "vidura-part-meaning" in vidura_js
assert "vidura-phrase-audio" in vidura_js and "data-play-all-parts" not in vidura_js, "Avoid redundant play buttons for the same audio"
print("PASS Viduranīti study/full reading modes and compact single-player phrase meanings")

# Ensure the prayer references are acknowledgements, not part of their meaning.
prayer_js=(ROOT/"vidura/vidura.js").read_text(encoding="utf-8")
acknowledgements=(ROOT/"acknowledgements.html").read_text(encoding="utf-8")
vidura_html=(ROOT/"vidura/index.html").read_text(encoding="utf-8")
assert "Opening invocation from the supplied Samskrita Bharati" not in prayer_js
assert "ವಿನಯದಿಂದ" in prayer_js and "Nārāyaṇa" in prayer_js
assert "<h2>Samskrita Bharati</h2>" in acknowledgements
assert "Samskrita Bharati" not in vidura_html
assert 'id="vidura-progressbar"' in vidura_html
assert "syncPlayerProgress" in prayer_js
for page in ("lalita/index.html","vidura/index.html"):
 assert "vedini-reading-refinement.css?v=20261206-spacing-v1" in (ROOT/page).read_text(encoding="utf-8"), f"Reader type styles missing in {page}"
print("PASS Viduraniti independently written prayer meanings, source credit and both reader styles")

vidura_reader_markup=(ROOT/"vidura/index.html").read_text(encoding="utf-8")
assert "vidura-shruti-controls" not in vidura_reader_markup and './shruti.js' not in vidura_reader_markup
assert vidura_reader_markup.count('id="vidura-speed"')==1
assert "vedini-reader-layout.css" in vidura_reader_markup and "vedini-reader-layout.css" in (ROOT/"lalita/index.html").read_text(encoding="utf-8")
assert "audio.preservesPitch=true" in (ROOT/"vidura/vidura.js").read_text(encoding="utf-8")
print("PASS shared no-overlap reader styles, pitch-safe speed in advanced settings, no drone")

assert "vedini-reader-layout.css" in (ROOT/"lalita/names.html").read_text(encoding="utf-8"), "Standalone Divine Names needs the non-overlapping toolbar"

# Source-grounded, plain-language trial for the first ten Lalitā names.
significance = json.loads((ROOT/"data/lalita/significance-rewrites.json").read_text(encoding="utf-8"))
assert len(significance["names"]) == 1000
assert significance["simplification_review"]["completed_name_range"] == [1,10]
assert significance["simplification_review"]["language"] == "kn"
for name in significance["names"][:10]:
 assert name["kannada_review_status"] == "simplified_editorial_draft"
 assert name["short"]["kn"] and name["significance"]["kn"]
 assert len(name["significance"]["kn"]) <= 350, "Name %s Kannada significance is too complex" % (name["number"])
# Guard against inadvertently shortening the English text again.
original_six_en = "Her radiance is that of a thousand suns rising together, a glow of dawn-red rather than harsh noon."
assert significance["names"][5]["significance"]["en"].startswith(original_six_en)
assert significance["names"][5]["short"]["en"] == "Warmth of a Thousand Dawns"
six = significance["names"][5]
assert six["number"]==6
assert "ಬಿರುಬಿಸಿಲ" not in six["significance"]["kn"]
assert "ಧ್ಯಾನಕ್ಕೆ ಕುಳಿತಾಗ" not in six["significance"]["kn"]
assert "ಸಾವಿರ ಸೂರ್ಯರಿಗೆ" in six["significance"]["kn"]
assert six["source_context"][0]["url"].startswith("https://manblunder.com/")
print("PASS first ten Kannada-only Lalitā revisions; English Name 6 wording restored")

assert "significance-rewrites.json?v=20261206-kannada-only-v2" in (ROOT/"app.js").read_text(encoding="utf-8"), "Load updated editorial content after revisions"
assert "app.js?v=20261206-deduplicated-meaning-v2" in (ROOT/"lalita/index.html").read_text(encoding="utf-8"), "Reader must refresh cached editorial script"
