#!/bin/bash
set -euo pipefail

BASE_DIR="$(cd "$(dirname "$0")/.." && pwd)"
VIDEO_DIR="$BASE_DIR/ringbuffer/video"

RAW_H264="$VIDEO_DIR/fullstream.h264"
RAW_MP4="$VIDEO_DIR/fullstream.mp4"
OUT="$VIDEO_DIR/last30.mp4"

TARGET_SECONDS=30

echo "[Exporter] Looking for input video..."

########################################
# macOS → trim MP4 directly
########################################
if [[ -f "$RAW_MP4" ]]; then
  echo "[Exporter] macOS MP4 found — trimming last ${TARGET_SECONDS}s"

  ffmpeg -y \
    -ss -$TARGET_SECONDS \
    -i "$RAW_MP4" \
    -c:v libx264 -preset veryfast \
    -movflags +faststart \
    "$OUT"

  echo "[Exporter] Saved: $OUT"
  exit 0
fi

########################################
# Raspberry Pi → reconstruct timestamps and trim H.264
########################################
if [[ -f "$RAW_H264" ]]; then
  echo "[Exporter] Raspberry Pi raw H.264 found — trimming last ${TARGET_SECONDS}s"

  ffmpeg -y \
    -r 30 \
    -i "$RAW_H264" \
    -ss -$TARGET_SECONDS \
    -c:v libx264 -preset veryfast \
    -movflags +faststart \
    "$OUT"

  echo "[Exporter] Saved: $OUT"
  exit 0
fi

echo "[Exporter] ERROR: No raw stream found."
exit 1
