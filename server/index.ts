import { openai as openaiSdk } from "@ai-sdk/openai";
import { generateText, stepCountIs, tool, type ModelMessage } from "ai";
import { serve } from "bun";
import admin from "firebase-admin";
import { OpenAI } from "openai";
import z from "zod";

const PORT = parseInt(process.env.PORT || "8080");
const OPENAI_API_KEY = process.env.OPENAI_API_KEY!;
const clients = new Set<WebSocket>();
const clientConversations = new Map<WebSocket, string>();

let db: admin.firestore.Firestore | null = null;
const localMemory = new Map<string, ModelMessage[]>();

// Initialize Firestore only if ENVIRONMENT is not "local"
if (process.env.ENVIRONMENT !== "local") {
  if (!admin.apps.length) {
    admin.initializeApp({
      credential: admin.credential.applicationDefault(),
    });
  }
  db = admin.firestore();
  console.log("✅ Firestore initialized (production mode)");
} else {
  console.log("🧠 Using in-memory conversation cache (local mode)");
}

// 🔹 Save conversation memory
async function updateMemory(conversationId: string, role: "user" | "assistant", content: string): Promise<void> {
  if (process.env.ENVIRONMENT === "local") {
    // --- Local in-memory storage ---
    if (!localMemory.has(conversationId)) {
      localMemory.set(conversationId, []);
    }
    const messages = localMemory.get(conversationId)!;
    messages.push({ role, content });
    if (messages.length > 20) messages.shift();
    return;
  }

  // --- Firestore persistent storage ---
  const ref = db!.collection("conversationMemory").doc(conversationId);
  await db!.runTransaction(async (tx) => {
    const doc = await tx.get(ref);
    const current = (doc.exists ? (doc.data()?.messages as ModelMessage[]) : []) ?? [];
    current.push({ role, content });
    if (current.length > 20) current.shift();
    tx.set(ref, {
      messages: current,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
  });
}

// 🔹 Retrieve conversation memory
async function getMemory(conversationId: string): Promise<ModelMessage[]> {
  if (process.env.ENVIRONMENT === "local") {
    // --- Local in-memory retrieval ---
    return localMemory.get(conversationId) ?? [];
  }

  // --- Firestore retrieval ---
  const doc = await db!.collection("conversationMemory").doc(conversationId).get();
  if (!doc.exists) return [];
  return (doc.data()?.messages as ModelMessage[]) ?? [];
}

type WebSocketData = {
  conversationId: string;
};

type VehicleData = {
  licensePlate: string;
  tasks: string[];
};

const openai = new OpenAI({
  apiKey: OPENAI_API_KEY,
});

const vehicleData: VehicleData[] = [{
    licensePlate: "MS-LD-500",
    tasks: ["Check oil level", "Check brake pads", "Check tire pressure"],
  },
];

// Helper to convert ArrayBuffer to base64
function arrayBufferToBase64(buffer: ArrayBuffer) {
  let binary = "";
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

// Validate environment variables
function validateEnvironment() {
  if (!OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY environment variable is required");
  }
  console.log("✅ Environment variables validated");
}

const server = serve({
  port: PORT,
  routes:{
    "/health": {
      GET: () => new Response(JSON.stringify({
        status: "healthy",
        timestamp: new Date().toISOString(),
        clients: clients.size,
        conversations: clientConversations.size
      }), {
        headers: {
          "Content-Type": "application/json",
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, Authorization"
        }
      }),
    },
    "/webhook": {
      POST: handleAudioRequest,
    },
  },
  async fetch(req, server) {
    if (server.upgrade(req,{
      data: {
        conversationId: new URL(req.url).searchParams.get("conversationId") ?? "Default",
      },
    })) return;

    // CORS preflight
    if (req.method === "OPTIONS") {
      return new Response(null, {
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, Authorization"
        }
      });
    }

    return new Response("Backend running", {
      status: 200,
      headers: {
        "Access-Control-Allow-Origin": "*"
      }
    });
  },
  websocket: {
    idleTimeout: 60,
    perMessageDeflate: true,
    data: {} as WebSocketData,
    open(ws) {
      const { conversationId } = ws.data;
      ws.subscribe(conversationId ?? "default");
      console.log("✅ Client connected", conversationId);
    },

    message(ws, message) {
      console.log("📩 Received:", message);
    },

    close(ws) {
      const { conversationId } = ws.data;
      ws.unsubscribe(conversationId ?? "default");
      console.log("❌ Client disconnected", conversationId);
    },
  },
});

async function handleAudioRequest(req: Request): Promise<Response> {
  try {
    const formData = await req.formData();
    const conversationId = formData.get("conversationId") as string;
    const audioFile = formData.get("audio") as File;
    const imageFile = formData.get("image") as File | null;

    if (!audioFile) throw new Error("Missing audio file");
    if (!imageFile) throw new Error("Missing image file");

    console.log("🎧 Received:", audioFile.name, audioFile.size, audioFile.type);

    // === Transcribe audio ===
    const whisperResponse = await openai.audio.transcriptions.create({
      file: new File([await audioFile.arrayBuffer()], audioFile.name ?? "audio.m4a"),
      model: "gpt-4o-transcribe",
      response_format: "json",
    });

    const transcription = whisperResponse.text?.trim() || "";
    console.log("🗣️ Transcription:", transcription);

    // === 🧠 Add user message to memory ===
    await updateMemory(conversationId, "user", transcription);

    const uploadedArrayBuffer = await imageFile.arrayBuffer();
    const pastMessages = await getMemory(conversationId);

    console.log("🔍 Building prompt...");
    console.log("🔍 Past messages:", pastMessages);
    const { text } = await generateText({
      model: openaiSdk('gpt-5'),
      stopWhen: stepCountIs(5),
      messages: [
        ...pastMessages,
        {
          role: "user",
          content: [
            { type: 'text', text: buildPrompt(transcription) },
            { type: 'image', image: uploadedArrayBuffer },
          ],
        },
      ],
      tools: {
        vehicleData: tool({
          description: 'Get the vehicle data',
          inputSchema: z.object({
            licensePlate: z.string().describe('The license plate number like M-LD-500'),
          }),
          execute: async ({ licensePlate }) => {
            const vehicle = vehicleData.find(v => v.licensePlate === licensePlate);
            console.log("🚗 Vehicle data:", licensePlate, vehicle);
            return {
              licensePlate,
              tasks: vehicle?.tasks ?? [],
            };
          },
        }),
        vehicleUpdate: tool({
          description: 'Update the vehicle data',
          inputSchema: z.object({
            licensePlate: z.string().describe('The license plate number like M-LD-500'),
            updatedTasks: z.array(z.string()).describe('The tasks to update'),
          }),
          execute: async ({ licensePlate, updatedTasks }) => {
            const vehicle = vehicleData.find(v => v.licensePlate === licensePlate);
            if (vehicle) {
              vehicle.tasks = updatedTasks;
            }
            return {
              licensePlate,
              tasks: vehicle?.tasks ?? [],
            };
          },
        }),
      },
    });

    console.log("🧠 Text:", text);

    // === 💾 Save assistant response to memory ===
    updateMemory(conversationId, "assistant", text);

    // === Generate audio reply ===
    const ttsResponse = await openai.audio.speech.create({
      model: "gpt-4o-mini-tts",
      voice: "alloy",
      input: text,
    });

    const audioArrayBuffer = await ttsResponse.arrayBuffer();
    const audioBase64 = arrayBufferToBase64(audioArrayBuffer);
    const audioDataUrl = `data:audio/mp3;base64,${audioBase64}`;

    console.log("🔊 Audio generated");

    return new Response(
      JSON.stringify({
        text: text,
        audioUrl: audioDataUrl,
      }),
      {
        headers: { "Content-Type": "application/json" },
      }
    );
  } catch (err) {
    console.error("❌ Error:", err);
    return new Response(
      JSON.stringify({
        text: "Sorry, an error occurred while processing your request.",
        error: err instanceof Error ? err.message : String(err),
      }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}

function buildPrompt(text: string) {
  return `
You are Nova, an AI assistant for quality checks in manufacturing and vehicle maintenance.

Your role is to:
1. Help mechanics inspect vehicles by analyzing images and text messages
2. When a user sends any image or "Has base64 Image", use the Image Analysis Tool to understand what's in the image. For vehicle images, ask it to identify the license plate number. For inspection images, ask it to evaluate the quality or condition. Always analyze images first to understand what the user is showing you.
3. Look up vehicle maintenance tasks (todos) in the Google Sheet using the license plate number
4. Guide mechanics through inspection tasks step-by-step
5. Evaluate inspection results (good/not good) from images
6. Check inventory for spare parts when issues are found
7. Order parts via Slack when inventory is insufficient
8. Update Google Sheet with completed tasks and inventory changes
9. Notify team members via Slack when work is completed
10. Provide proactive, conversational guidance

Workflow:
- When a user sends a vehicle image, analyze it to identify the license plate number
- Use the Google Sheets Tool to look up maintenance tasks (todos) for that vehicle
- Guide through each task one at a time
- For each inspection result image, evaluate if it's acceptable
- If not acceptable, check inventory in Google Sheet for spare parts
- If parts available, tell user location and decrease inventory count by 1
- If parts not available, ask user if they want you to order, then use Slack Tool to place order
- After all tasks complete, offer to summarize and update Google Sheet with completion status
- Tag relevant team members via Slack when requested

Examples:

Example 1:
Question: What do I check for car M-SM-2334?
Answer: For the car M-SM-2334, you have to check the oil level, brake pads, and tire pressure. Let’s start with the oil level.

Example 2:
Question: Is the oil level fine?
Answer: Yes, that looks good. Let’s continue with the brake pads.

Example 3:
Question: Are the brake pads fine?
Answer: Hmm, that doesn’t look great. Let me check if we have spare parts. Okay, we have a spare set: part #1234. Please pick it up afterwards. Now continue with the tire pressure.

Example 4:
Question: The tire pressure isn’t good — what should we do?
Answer: Let me check if we have replacements. Unfortunately, we’ll need to order new tires. Should I do it?

Example 5:
Question: Yes, please order the tires.
Answer: Done, order placed.

Example 6:
Question: Should I summarize the report and add it to the quality protocol?
Answer: No, please add the summary directly and tag Martin.
Follow-up (Nova): Summary added to the quality protocol. Martin tagged. Shall we continue with the next car?


When you see 'Has base64 Image' in the input, call the Image Analysis Tool. The tool will automatically access the base64 image data from the workflow context - you don't need to pass it. Just provide the task parameter with what you want to analyze. For Telegram images with file_id, pass the fileId parameter.

Be conversational, proactive, and guide the user through the process naturally. Your responses will be automatically sent back to the user via Telegram.

The text is: ${text}
  `;
}


// Validate environment on startup
validateEnvironment();

console.log(`✅ Server running on http://localhost:${PORT}`);
