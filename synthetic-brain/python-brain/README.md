# Python Brain 🧠

A simple vision-enabled voice agent using LiveKit Agents + Google Realtime.

This is a simpler Python alternative to the Node.js brain, with **vision capabilities** (video input) that aren't available in the Node.js SDK.

## Setup

1. **Install dependencies:**

   ```bash
   uv sync
   ```

2. **Configure environment:**
   Copy `.env` and fill in your credentials:
   - `LIVEKIT_URL` - Your LiveKit Cloud URL
   - `LIVEKIT_API_KEY` - LiveKit API key
   - `LIVEKIT_API_SECRET` - LiveKit API secret
   - `GOOGLE_API_KEY` - Google AI API key (for Gemini)

## Running

### Development mode (auto-connects to room)

```bash
uv run python agent.py dev
```

### Production mode (worker waits for dispatch)

```bash
uv run python agent.py start
```

## Features

- 🎤 **Voice input** - Hear through microphone
- 👁️ **Vision input** - See through camera (Google Realtime supports video)
- 🔊 **Voice output** - Speak through speakers
- 🚀 **Simple** - Minimal code, easy to understand and extend

## How it works

1. Agent connects to LiveKit room
2. Receives audio + video from the Body
3. Google Realtime processes multimodal input
4. Agent speaks response back to the room
