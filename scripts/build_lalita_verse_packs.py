#!/usr/bin/env python3
"""Build or check Lalitā verse packs from the original JSON source files.

The editable source of truth remains data/lalita/verses/verse-NNN.json.
The browser downloads 18-verse packs to avoid 183 HTTP requests on load.

Regenerate after editing an individual śloka:
    python3 scripts/build_lalita_verse_packs.py

Verify no pack is stale:
    python3 scripts/build_lalita_verse_packs.py --check
"""
from __future__ import annotations

import argparse
import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SOURCE = ROOT / "data" / "lalita" / "verses"
TARGET = ROOT / "data" / "lalita" / "packs"
VERSE_COUNT = 183
PACK_SIZE = 18


def build(check: bool) -> int:
    if not check:
        TARGET.mkdir(parents=True, exist_ok=True)
    for first in range(1, VERSE_COUNT + 1, PACK_SIZE):
        last = min(first + PACK_SIZE - 1, VERSE_COUNT)
        verses = []
        for n in range(first, last + 1):
            path = SOURCE / f"verse-{n:03d}.json"
            data = json.loads(path.read_text(encoding="utf-8"))
            if data.get("verse_number") != n:
                raise ValueError(f"Wrong verse_number in {path}")
            verses.append(data)
        pack = {"start": first, "end": last, "verses": verses}
        file = TARGET / f"verses-{first:03d}-{last:03d}.json"
        if check:
            if not file.exists() or json.loads(file.read_text(encoding="utf-8")) != pack:
                print(f"Out-of-date verse pack: {file.relative_to(ROOT)}", file=sys.stderr)
                return 1
        else:
            file.write_text(
                json.dumps(pack, ensure_ascii=False, separators=(",", ":")) + "\n",
                encoding="utf-8",
            )
    print("Validated all 183 Lalitā verses in 11 packs." if check
          else "Rebuilt 11 Lalitā verse packs from the original 183 JSON files.")
    return 0


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Fail if a verse pack is stale or missing")
    args = parser.parse_args()
    raise SystemExit(build(args.check))
