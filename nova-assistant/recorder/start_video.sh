#!/bin/bash
set -euo pipefail

# --- CONFIG ---
WIDTH=1920
HEIGHT=1080
FRAMERATE=30
BITRATE=8000000   # 8 Mbps

BASE_DIR="$(cd "$(dirname "$0")/.." && pwd)"
VIDEO_DIR="$BASE_DIR/ringbuffer/video"
LOG_FILE="$BASE_DIR/logs/video.log"

mkdir -p "$VIDEO_DIR"
mkdir -p "$BASE_DIR/logs"

RAW_H264="$VIDEO_DIR/fullstream.h264"
RAW_MP4="$VIDEO_DIR/fullstream.mp4"
PTS="$VIDEO_DIR/fullstream.pts"

echo "[Recorder] Starting recorder..." | tee -a "$LOG_FILE"

rm -f "$RAW_H264" "$RAW_MP4" "$PTS" || true

# --- SIGNAL HANDLING ---
cleanup() {
  echo "[Recorder] Stopping..." | tee -a "$LOG_FILE"
  pkill -P $$ || true
  exit 0
}
trap cleanup SIGINT SIGTERM
# ------------------------

OS="$(uname -s)"

###########################################
# macOS — record MP4 (stable)
###########################################
if [[ "$OS" == "Darwin" ]]; then
  echo "[Recorder] macOS detected — using MP4 recording" | tee -a "$LOG_FILE"

  INPUT_DEVICE="0"  # default camera

  ffmpeg \
    -f avfoundation \
    -framerate $FRAMERATE \
    -video_size ${WIDTH}x${HEIGHT} \
    -i "$INPUT_DEVICE" \
    -c:v h264_videotoolbox \
    -b:v $BITRATE \
    -movflags +faststart \
    "$RAW_MP4" \
    2>>"$LOG_FILE"

  exit 0
fi

###########################################
# Raspberry Pi — raw H.264 + PTS
###########################################
echo "[Recorder] Raspberry Pi detected — using rpicam-vid" | tee -a "$LOG_FILE"

rpicam-vid \
  --timeout 0 \
  --width $WIDTH \
  --height $HEIGHT \
  --framerate $FRAMERATE \
  --codec h264 \
  --bitrate $BITRATE \
  --level 4.2 \
  --inline \
  --denoise cdn_off \
  --nopreview \
  -o "$RAW_H264" \
  --save-pts "$PTS" \
  2>>"$LOG_FILE"
