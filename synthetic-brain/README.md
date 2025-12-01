# 🧠 Synthetic Brain

A modular, biologically-inspired AI architecture that separates the **Body** (hardware/sensors) from the **Brain** (reasoning/memory).

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                         SYNTHETIC BRAIN                          │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌──────────────────┐              ┌──────────────────────────┐ │
│  │      BODY        │              │         BRAIN            │ │
│  │    (Python)      │   LiveKit    │       (Node.js)          │ │
│  │                  │◄────────────►│                          │ │
│  │  • Camera 📷     │   WebRTC     │  ┌─────────────────────┐ │ │
│  │  • Microphone 🎤 │              │  │  Cortex (agent.ts)  │ │ │
│  │  • Speakers 🔊   │              │  │  GPT-4o Realtime    │ │ │
│  │                  │              │  └─────────────────────┘ │ │
│  │  Pi Zero / Mac   │              │  ┌─────────────────────┐ │ │
│  │                  │              │  │ Hippocampus (Convex)│ │ │
│  └──────────────────┘              │  │  Memory Storage     │ │ │
│                                    │  └─────────────────────┘ │ │
│                                    │                          │ │
│                                    │  Cloud / Your Machine    │ │
│                                    └──────────────────────────┘ │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

## Key Features

- **🔌 Hardware Abstraction**: Body auto-detects Raspberry Pi vs Laptop
- **🧠 Persistent Memory**: Convex database for episodic & semantic memory
- **👁️ Vision**: Periodic camera snapshots sent to the brain
- **🎤 Voice**: Real-time audio via LiveKit
- **🔧 Modular**: Swap camera modules by editing only `senses.py`

---

## Quick Start

### Prerequisites

1. **Node.js 18+** - [Install](https://nodejs.org/)
2. **Python 3.10+** - [Install](https://python.org/)
3. **LiveKit Cloud Account** - [Sign up (free)](https://cloud.livekit.io)
4. **OpenAI API Key** - [Get key](https://platform.openai.com/api-keys)
5. **Convex Account** - [Sign up (free)](https://convex.dev)

---

## Setup Instructions

### Step 1: Install Dependencies

```bash
# Clone and navigate to the project
cd synthetic-brain

# Install Brain dependencies
cd brain
npm install

# Install Body dependencies
cd ../body
pip install -r requirements.txt
```

### Step 2: Configure LiveKit

1. Go to [LiveKit Cloud](https://cloud.livekit.io)
2. Create a new project
3. Copy your **WebSocket URL** (e.g., `wss://your-project.livekit.cloud`)
4. Go to **Settings → Keys** and create API credentials

### Step 3: Configure Convex

```bash
cd brain
npx convex dev
```

This will:

- Prompt you to log in to Convex
- Create a new project
- Generate the CONVEX_URL (copy this!)
- Generate the `_generated` folder

### Step 4: Fill in Environment Variables

**`brain/.env`**:

```env
OPENAI_API_KEY=sk-...
LIVEKIT_URL=wss://your-project.livekit.cloud
LIVEKIT_API_KEY=API...
LIVEKIT_API_SECRET=...
CONVEX_URL=https://your-deployment.convex.cloud
```

**`body/.env`**:

```env
LIVEKIT_URL=wss://your-project.livekit.cloud
LIVEKIT_TOKEN=<generated-token>
```

### Step 5: Generate a LiveKit Token

You need an access token for the body to connect. Use the LiveKit CLI:

```bash
# Install LiveKit CLI
brew install lk  # Mac
# or: https://docs.livekit.io/home/cli/cli-setup/

# Generate token
lk create-token \
  --api-key YOUR_API_KEY \
  --api-secret YOUR_API_SECRET \
  --join --room synthetic-brain \
  --identity body \
  --valid-for 24h
```

Copy the generated token into `body/.env` as `LIVEKIT_TOKEN`.

---

## Running the System

### Terminal 1: Start Convex (Database)

```bash
cd brain
npx convex dev
```

Keep this running! It syncs your schema with Convex.

### Terminal 2: Start the Brain (Agent)

```bash
cd brain
npm run agent
```

Or manually:

```bash
npx livekit-agents dev src/agent.ts
```

### Terminal 3: Start the Body (Client)

```bash
cd body
python main.py
```

---

## Development Workflow

### On Your Laptop (Development)

Use your **webcam** and **microphone** for testing:

```bash
# Terminal 1: Database
cd brain && npx convex dev

# Terminal 2: Brain
cd brain && npm run agent

# Terminal 3: Body (uses laptop webcam)
cd body && python main.py
```

### On Raspberry Pi (Production)

1. Copy the `body/` folder to your Pi
2. Install dependencies: `pip install -r requirements.txt`
3. Configure `.env` with your LiveKit credentials
4. Run: `python main.py`

The code auto-detects it's on a Pi and uses `libcamera` instead of OpenCV.

---

## Folder Structure

```
synthetic-brain/
├── body/                       # [PYTHON] Physical Body (Pi/Laptop)
│   ├── main.py                 # Nervous system (LiveKit connection)
│   ├── senses.py               # Hardware abstraction (camera/mic)
│   ├── requirements.txt        # Python dependencies
│   └── .env                    # LiveKit credentials
│
├── brain/                      # [NODE.JS] The Mind (Cloud)
│   ├── convex/                 # Hippocampus (Memory DB)
│   │   ├── schema.ts           # Memory structure
│   │   └── reflexes.ts         # Fast DB operations
│   ├── src/                    # Cortex (Reasoning)
│   │   ├── agent.ts            # Main consciousness (GPT-4o)
│   │   └── tools.ts            # Capability definitions
│   ├── package.json            # Node dependencies
│   ├── tsconfig.json           # TypeScript config
│   └── .env                    # API keys
│
└── README.md                   # This file
```

---

## Customization

### Adding New Senses

Edit `body/senses.py` to add new input modalities:

```python
class Senses:
    async def get_temperature(self):
        """Read from a temperature sensor"""
        # Add your sensor code here
        pass
```

### Adding New Tools

Edit `brain/src/tools.ts` to give the brain new abilities:

```typescript
export const toolDefinitions = [
  // ... existing tools
  {
    type: "function",
    function: {
      name: "control_lights",
      description: "Turn lights on or off",
      parameters: {
        /* ... */
      },
    },
  },
];
```

### Upgrading to Video Stream

Replace image snapshots with video in `senses.py`:

```python
async def get_video_frame(self):
    """Returns continuous video frames"""
    # LiveKit supports video tracks natively
    pass
```

---

## Memory System

The brain uses **Convex** for memory with three main tables:

| Table            | Purpose                 | Example               |
| ---------------- | ----------------------- | --------------------- |
| `memories`       | Long-term facts         | "User's name is John" |
| `logs`           | Conversation history    | Recent messages       |
| `visualMemories` | What the brain has seen | "Saw a red car"       |
| `userProfile`    | User preferences        | Timezone, language    |

### Vector Search

Memories support vector embeddings for semantic search:

```typescript
// Find memories similar to a query
const results = await vectorSearchMemories({
  embedding: queryEmbedding,
  limit: 5,
});
```

---

## Troubleshooting

### "Cannot find module" errors

```bash
cd brain
npm install
npx convex dev  # Generates _generated folder
```

### Camera not working on Pi

```bash
# Test libcamera
libcamera-still -o test.jpg

# If it fails, enable camera:
sudo raspi-config
# → Interface Options → Camera → Enable
```

### LiveKit connection fails

1. Check your token hasn't expired
2. Verify LIVEKIT_URL starts with `wss://`
3. Ensure firewall allows WebSocket connections

### Convex sync issues

```bash
# Reset Convex
cd brain
rm -rf convex/_generated
npx convex dev
```

---

## Architecture Decisions

### Why LiveKit?

- **Real-time**: Sub-100ms latency for voice
- **Built-in**: Audio processing, VAD, noise cancellation
- **Agents Framework**: Native support for AI agents

### Why Convex?

- **Real-time sync**: Changes propagate instantly
- **Vector search**: Built-in embeddings support
- **Serverless**: No infrastructure to manage

### Why Separate Body & Brain?

- **Portability**: Same brain, different bodies
- **Scalability**: Brain can run on powerful cloud hardware
- **Reliability**: Body can be simple and robust

---

## License

MIT

---

## Credits

Built with:

- [LiveKit](https://livekit.io) - Real-time communication
- [Convex](https://convex.dev) - Backend database
- [OpenAI](https://openai.com) - GPT-4o reasoning
