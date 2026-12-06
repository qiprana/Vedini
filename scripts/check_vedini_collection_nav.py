#!/usr/bin/env python3
"""Ensure collection navigation stays consistent across Vedini readers."""
from pathlib import Path
from html.parser import HTMLParser

ROOT = Path(__file__).resolve().parent.parent
PAGES = {
    "lalita/index.html": "lalita",
    "lalita/names.html": "lalita",
    "vidura/index.html": "vidura",
}


class PageParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.switchers = []
        self.scripts = []
        self.styles = []
        self.links = []
        self.headers = []
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "nav" and "data-vedini-collection-switch" in a:
            self.switchers.append(a)
        if tag == "script" and a.get("src"):
            self.scripts.append(a["src"])
        if tag == "link" and a.get("rel") == "stylesheet":
            self.styles.append(a.get("href"))
        if tag == "a" and a.get("href"):
            self.links.append(a["href"])
        if tag == "header" and "vedini-site-header" in a.get("class", ""):
            self.headers.append(a)


for page, key in PAGES.items():
    html = (ROOT / page).read_text(encoding="utf-8")
    p = PageParser()
    p.feed(html)
    assert len(p.headers) == 1, f"{page}: expected one site header"
    assert len(p.switchers) == 1, f"{page}: expected one collection switcher"
    assert p.switchers[0].get("data-collection") == key, f"{page}: wrong selected collection"
    assert p.switchers[0].get("data-site-root") == "../", f"{page}: wrong site root"
    assert any("vedini-collection-switch.js" in url for url in p.scripts), f"{page}: shared JS missing"
    assert any("vedini-identity.css" in (url or "") for url in p.styles), f"{page}: shared styles missing"
    assert "../library.html" in p.links, f"{page}: missing library link"
    assert "../assets/vedini-emblem.svg" in html, f"{page}: missing shared Vedini emblem"
    print(f"Navigation check passed: {page}")

source = (ROOT / "vedini-collection-switch.js").read_text(encoding="utf-8")
for collection in ('id:"lalita"', 'id:"vidura"'):
    assert collection in source, f"Collection registry is missing {collection}"
print("Collection registry and all three reader pages verified.")
