#!/bin/bash
# Generate LiveKit access token using the lk CLI tool
# Usage: ./generate_token.sh [identity] [room_name] [valid_for]

# Get the directory where the script is located
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Load environment variables from .env file
if [ -f "$SCRIPT_DIR/.env" ]; then
    export $(grep -v '^#' "$SCRIPT_DIR/.env" | xargs)
fi

# Parameters with defaults
IDENTITY="${1:-audio-streamer}"
ROOM="${2:-$ROOM_NAME}"
VALID_FOR="${3:-1h}"

# Check if required environment variables are set
if [ -z "$LIVEKIT_API_KEY" ] || [ -z "$LIVEKIT_API_SECRET" ]; then
    echo "Error: LIVEKIT_API_KEY and LIVEKIT_API_SECRET must be set in .env file" >&2
    exit 1
fi

# Generate token using lk CLI and extract just the token
OUTPUT=$(lk token create \
  --api-key "$LIVEKIT_API_KEY" \
  --api-secret "$LIVEKIT_API_SECRET" \
  --identity "$IDENTITY" \
  --room "$ROOM" \
  --join \
  --valid-for "$VALID_FOR" 2>/dev/null)

# Extract the access token from the output (line starting with "Access token: ")
TOKEN=$(echo "$OUTPUT" | grep -E "^(Access token: |eyJ)" | sed 's/Access token: //' | head -1)

if [ -z "$TOKEN" ]; then
    echo "Error: Failed to extract token from lk output" >&2
    exit 1
fi

echo "$TOKEN"
