#!/bin/bash
set -e

INPUT="$1"

if [ -z "$INPUT" ]; then
  echo "Usage: ./convert-one.sh segment_00001.h264"
  exit 1
fi

OUTPUT="${INPUT%.h264}.mp4"

echo "Converting $INPUT → $OUTPUT"

ffmpeg -framerate 30 -i "$INPUT" -c copy "$OUTPUT"

echo "Done: $OUTPUT"
