#!/usr/bin/env python3
"""
Extrae metadatos y transcripción con marcas de tiempo de un video público de YouTube
sin utilizar ninguna API key de pago.
Uso: .venv/bin/python scripts/extract_yt.py <URL_DE_YOUTUBE>
"""

import json
import re
import sys
import tempfile
import urllib.request
from pathlib import Path

from yt_dlp import YoutubeDL
from youtube_transcript_api import YouTubeTranscriptApi


def extract_video_id(url: str) -> str:
    patterns = [
        r"(?:v=|/v/|youtu\.be/|/live/|/embed/)([A-Za-z0-9_-]{11})",
        r"^([A-Za-z0-9_-]{11})$",
    ]
    for pattern in patterns:
        m = re.search(pattern, url)
        if m:
            return m.group(1)
    raise ValueError(f"No se pudo identificar el videoId en: {url}")


def fetch_transcript_via_api(video_id: str):
    api = YouTubeTranscriptApi()
    transcript_list = api.list(video_id)
    preferred_langs = ["es", "es-MX", "es-419", "es-ES", "es-US"]

    chosen = None
    source_kind = "unknown"

    try:
        chosen = transcript_list.find_manually_created_transcript(preferred_langs)
        source_kind = "youtube_manual"
    except Exception:
        pass

    if chosen is None:
        try:
            chosen = transcript_list.find_generated_transcript(preferred_langs)
            source_kind = "youtube_auto"
        except Exception:
            pass

    if chosen is None:
        for tr in transcript_list:
            if tr.language_code.startswith("es"):
                chosen = tr
                source_kind = "youtube_auto" if tr.is_generated else "youtube_manual"
                break

    if chosen is None:
        return None, None, None

    fetched = chosen.fetch()
    segments = []
    for item in fetched:
        text = getattr(item, "text", None) or (item.get("text") if isinstance(item, dict) else "")
        start = getattr(item, "start", None)
        if start is None and isinstance(item, dict):
            start = item.get("start", 0.0)
        duration = getattr(item, "duration", None)
        if duration is None and isinstance(item, dict):
            duration = item.get("duration", 0.0)
        cleaned = re.sub(r"\s+", " ", str(text or "")).strip()
        if cleaned:
            segments.append(
                {
                    "start": round(float(start or 0.0), 2),
                    "duration": round(float(duration or 0.0), 2),
                    "text": cleaned,
                }
            )
    return segments, source_kind, chosen.language_code


def parse_json3_subtitles(raw_bytes: bytes):
    data = json.loads(raw_bytes.decode("utf-8"))
    segments = []
    for ev in data.get("events", []):
        segs = ev.get("segs")
        if not segs:
            continue
        text = "".join(s.get("utf8", "") for s in segs)
        text = re.sub(r"\s+", " ", text).strip()
        if not text:
            continue
        start_ms = ev.get("tStartMs", 0)
        dur_ms = ev.get("dDurationMs", 0)
        segments.append(
            {
                "start": round(start_ms / 1000.0, 2),
                "duration": round(dur_ms / 1000.0, 2),
                "text": text,
            }
        )
    return segments


def fetch_transcript_via_ytdlp_info(info: dict):
    for bucket_name, kind in [("subtitles", "youtube_manual"), ("automatic_captions", "youtube_auto")]:
        bucket = info.get(bucket_name) or {}
        for lang in ["es", "es-MX", "es-419", "es-ES", "es-orig"]:
            tracks = bucket.get(lang)
            if not tracks:
                continue
            for tr in tracks:
                if tr.get("ext") == "json3" and tr.get("url"):
                    req = urllib.request.Request(
                        tr["url"], headers={"User-Agent": "Mozilla/5.0"}
                    )
                    with urllib.request.urlopen(req, timeout=30) as resp:
                        segments = parse_json3_subtitles(resp.read())
                        if segments:
                            return segments, kind, lang
    return None, None, None


def main():
    if len(sys.argv) < 2:
        print(json.dumps({"error": "Falta la URL de YouTube"}), file=sys.stderr)
        sys.exit(2)

    url = sys.argv[1].strip()
    video_id = extract_video_id(url)
    canonical_url = f"https://www.youtube.com/watch?v={video_id}"

    ydl_opts = {
        "quiet": True,
        "no_warnings": True,
        "skip_download": True,
        "extract_flat": False,
        "writesubtitles": False,
        "writeautomaticsub": False,
    }

    with YoutubeDL(ydl_opts) as ydl:
        info = ydl.extract_info(canonical_url, download=False)

    segments = None
    source_kind = None
    language = None
    transcript_error = None

    try:
        segments, source_kind, language = fetch_transcript_via_api(video_id)
    except Exception as exc:
        transcript_error = str(exc)

    if not segments:
        try:
            segments, source_kind, language = fetch_transcript_via_ytdlp_info(info)
        except Exception as exc:
            transcript_error = f"{transcript_error or ''} | yt-dlp fallback: {exc}".strip(" |")

    payload = {
        "videoId": video_id,
        "url": canonical_url,
        "shortUrl": f"https://youtu.be/{video_id}",
        "titulo": info.get("title") or "",
        "descripcion": info.get("description") or "",
        "canal": info.get("channel") or info.get("uploader") or "",
        "channelId": info.get("channel_id") or "",
        "uploadDate": info.get("upload_date") or "",
        "releaseTimestamp": info.get("release_timestamp"),
        "duracionSegundos": int(info.get("duration") or 0),
        "liveStatus": info.get("live_status") or "",
        "thumbnail": info.get("thumbnail") or f"https://i.ytimg.com/vi/{video_id}/hqdefault.jpg",
        "transcripcion": {
            "disponible": bool(segments),
            "fuente": source_kind or "no_disponible",
            "idioma": language or "",
            "error": transcript_error if not segments else None,
            "totalSegmentos": len(segments) if segments else 0,
            "segmentos": segments or [],
        },
    }

    print(json.dumps(payload, ensure_ascii=False))


if __name__ == "__main__":
    main()
