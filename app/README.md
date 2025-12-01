# Nova - Smart Glasses Demo

A React Native smart glasses simulation app with voice commands, camera integration, and n8n webhook support for manufacturing QC workflows.

## 🚀 Features

- **Full-screen camera interface** (simulating smart glasses view)
- **Voice recording with push-to-talk** functionality
- **"Hey Nova" wake-word simulation** button
- **Photo capture** with voice commands
- **Text-to-Speech responses** (local and remote)
- **n8n webhook integration** for custom workflows
- **Manufacturing QC demo** responses

## 📦 Project Structure

```
nova/
├── app/(tabs)/index.tsx          # Main smart glasses interface
├── components/voice-interface.tsx # Voice detection utilities
├── n8n-webhook.js                # Local webhook server
├── package-webhook.json          # Webhook server dependencies
├── package.json                  # React Native app dependencies
├── app.json                     # Expo configuration
└── README.md                    # This file
```

## 🛠 Setup Instructions

### 1. Install React Native App Dependencies

```bash
# Install Expo app dependencies
pnpm install

# For iOS development, ensure Xcode is installed
# For Android development, ensure Android Studio is installed
```

### 2. Set Up the Webhook Server

```bash
# Install webhook server dependencies
npm install --prefix . express multer cors

# Or if you prefer using the webhook package.json:
cp package-webhook.json package-webhook-temp.json
npm install express multer cors nodemon
```

### 3. Start the Webhook Server

```bash
# Start the webhook server (runs on port 5678)
node n8n-webhook.js

# Or with auto-restart during development:
# npm install -g nodemon
# nodemon n8n-webhook.js
```

You should see:

```
🚀 Nova Webhook Server running!
📡 Webhook URL: http://localhost:5678/webhook/nova-demo
🏥 Health check: http://localhost:5678/health
```

### 4. Start the Expo App

```bash
# Start the Expo development server
pnpm start

# Then press:
# 'i' for iOS simulator
# 'a' for Android emulator
# Or scan QR code with Expo Go app
```

## 📱 How to Use

### 1. Grant Permissions

- Allow camera access for the smart glasses simulation
- Allow microphone access for voice commands

### 2. Voice Commands

- **Hold to Talk**: Press and hold the main button, speak your command, then release
- **Talk + Snap**: 5-second recording with automatic photo capture
- **🎤 Simulate "Hey Nova"**: Test the wake-word detection flow

### 3. Demo Workflow

1. Point camera at a car (or any object)
2. Say: "Hey Nova, what do I check for this car?"
3. Listen to the manufacturing QC instructions
4. Follow the guided checklist for oil, brakes, and tires

## 🔧 Configuration

### Webhook URL

Update the webhook URL in `app/(tabs)/index.tsx`:

```typescript
const N8N_WEBHOOK = "http://localhost:5678/webhook/nova-demo";
```

For production, replace with your actual n8n instance:

```typescript
const N8N_WEBHOOK = "https://your-n8n-instance.com/webhook/nova-demo";
```

### Wake-Word Detection

The app includes a simulated wake-word button. To add real "Hey Nova" detection:

1. Get a [Picovoice](https://picovoice.ai/) access key
2. Update `components/voice-interface.tsx` with your access key
3. Train a custom "Hey Nova" keyword model

## 🔗 n8n Integration

### Webhook Endpoint

**POST** `http://localhost:5678/webhook/nova-demo`

### Request Format

- **Content-Type**: `multipart/form-data`
- **Fields**:
  - `audio`: Audio file (m4a format)
  - `image`: Optional photo (jpeg format)
  - `meta`: JSON metadata string

### Response Format

```json
{
  "text": "Response text to speak",
  "audioUrl": "https://optional-tts-url.mp3",
  "actions": [{ "type": "custom", "data": {} }],
  "status": "success",
  "timestamp": "2024-01-01T12:00:00.000Z"
}
```

### Connecting to n8n

1. Create a new workflow in n8n
2. Add a **Webhook** trigger node:

   - Method: POST
   - Path: `/webhook/nova-demo`
   - Response Mode: `Respond to Webhook`

3. Add your processing nodes:

   - **Whisper/Speech-to-Text** (OpenAI/Deepgram)
   - **LLM** for manufacturing logic (OpenAI/Claude)
   - **Database lookup** for inventory
   - **TTS** for audio responses (ElevenLabs/OpenAI)

4. Configure the **Respond to Webhook** node:
   - Response Body: JSON with `text`, `audioUrl`, `actions`

## 🧪 Testing

### 1. Test Webhook Server

```bash
curl http://localhost:5678/health
```

### 2. Test Voice Recording

1. Open the Nova app
2. Press "Hold to Talk"
3. Speak clearly: "Check oil level"
4. Check webhook server logs for received data

### 3. Test Full Flow

1. Use "🎤 Simulate 'Hey Nova'" button
2. Speak: "What do I check for car M-SM-2334?"
3. Listen for TTS response
4. Verify manufacturing QC steps are provided

## 🔊 Audio Formats

### Recording Settings

- **Format**: M4A (AAC encoding)
- **Sample Rate**: 44.1 kHz
- **Channels**: Stereo (2)
- **Bit Rate**: 128 kbps

### TTS Response

- **Priority**: Remote TTS (if `audioUrl` provided)
- **Fallback**: Local TTS using `expo-speech`
- **Voice**: English (US), normal pitch and rate

## 🚀 Deployment Options

### Mobile App

1. **Expo Build**: `eas build`
2. **App Store/Google Play**: Follow Expo deployment guides
3. **Enterprise**: Use Expo custom development builds

### n8n Instance

1. **n8n Cloud**: Hosted solution
2. **Self-hosted**: Docker or VPS deployment
3. **Railway/DigitalOcean**: One-click deployments

## 📋 Manufacturing QC Demo

The webhook server includes sample responses for a car inspection workflow:

1. **Oil Level Check**: "Pull out the dipstick and check if the oil is between min and max marks"
2. **Brake Pad Inspection**: "Look through the wheel spokes - the brake pad should be at least 3mm thick"
3. **Tire Pressure**: "Check tire pressure - it should be around 32 PSI"
4. **Completion**: "All checks completed successfully. The vehicle is ready for operation"

## 🔧 Troubleshooting

### Permission Issues

- **iOS**: Check Settings > Privacy & Security > Camera/Microphone
- **Android**: Check App Settings > Permissions

### Network Issues

- **Localhost**: Use your computer's IP address instead of `localhost`
- **CORS**: The webhook server includes CORS headers
- **Firewall**: Ensure port 5678 is accessible

### Audio Issues

- **Recording fails**: Check microphone permissions
- **TTS not working**: Check device volume and expo-speech setup
- **Format errors**: Ensure audio recording configuration is correct

## 🎯 Next Steps

1. **Real Wake-Word**: Integrate proper Porcupine "Hey Nova" detection
2. **Advanced QC**: Add barcode scanning and parts lookup
3. **Offline Mode**: Cache responses for poor network conditions
4. **Analytics**: Track usage and improve voice recognition
5. **Multi-language**: Support multiple languages for TTS

## 📄 License

MIT License - feel free to modify and use for your projects!

---

**Ready to revolutionize manufacturing QC with smart glasses? Start the webhook server and launch the Nova app!** 🚀

eas login
eas build:configure
eas build --platform android -> programm creneditals missing
eas build --platform ios
eas build --platform all

eas build --platform ios --auto-submit

eas submit --platform ios
