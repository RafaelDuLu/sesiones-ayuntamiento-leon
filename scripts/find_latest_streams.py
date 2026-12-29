#!/usr/bin/env python3
"""Lista los últimos N streams del canal oficial Secretaría del Ayuntamiento León (sin descargar videos)."""
import json
import sys
from yt_dlp import YoutubeDL

limit = int(sys.argv[1]) if len(sys.argv) > 1 else 60
url = "https://www.youtube.com/@secretariadelayuntamientol6940/streams"

ydl_opts = {
    "quiet": True,
    "no_warnings": True,
    "extract_flat": True,
    "playlistend": limit,
}

with YoutubeDL(ydl_opts) as ydl:
    info = ydl.extract_info(url, download=False)

entries = []
for e in info.get("entries") or []:
    entries.append({
        "id": e.get("id"),
        "title": e.get("title"),
        "duration": e.get("duration"),
    })

print(json.dumps(entries, ensure_ascii=False, indent=2))
