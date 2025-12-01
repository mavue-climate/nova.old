# Body - Synthetic Brain Client

Streams audio + video to a LiveKit Brain and plays back responses.

## What it does

```
    YOUR DEVICE                         LIVEKIT BRAIN
┌─────────────────────┐              ┌─────────────────┐
│  🎤 Microphone      │──── audio ──►│                 │
│  📷 Camera          │──── video ──►│   Processing    │
│                     │              │                 │
│  🔊 Speaker         │◄─── TTS ─────│   Response      │
└─────────────────────┘              └─────────────────┘
```

## Platform Support

- **Mac/PC**: Uses OpenCV for camera
- **Raspberry Pi**: Uses libcamera (lightweight, no OpenCV)

Platform is auto-detected.

## Setup

1. Install dependencies:

```bash
# Mac/PC (includes OpenCV)
pip install -e ".[desktop]"

# Raspberry Pi (minimal)
pip install -e .
```

2. Configure `.env`:

```
LIVEKIT_URL=wss://your-livekit-server.livekit.cloud
LIVEKIT_TOKEN=your-token-here
```

## Usage

```bash
# Use microphone + camera
python src/main.py

# Use test audio file (for testing without speaking)
python src/main.py --test-audio tests/who-are-you.wav
```

## Files

| File            | Purpose                                                   |
| --------------- | --------------------------------------------------------- |
| `src/main.py`   | Streams audio + video to LiveKit, handles Brain responses |
| `src/senses.py` | Platform detection, camera capture                        |
| `src/voice.py`  | Plays audio responses through speaker                     |
| `tests/*.wav`   | Test audio files                                          |
