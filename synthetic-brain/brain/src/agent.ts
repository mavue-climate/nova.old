/**
 * Agent - The Consciousness
 * ==========================
 * The main reasoning loop. This is the "Cortex" - where thinking happens.
 * Uses LiveKit Agents with GPT-4o Realtime for voice conversations.
 * 
 * Audio Flow:
 * 1. Body publishes microphone audio track
 * 2. Brain receives audio via voice.AgentSession
 * 3. GPT-4o Realtime processes and generates response
 * 4. Brain publishes TTS audio track back
 * 5. Body receives and plays audio
 */

import {
  cli,
  defineAgent,
  JobContext,
  ServerOptions,
  voice,
} from "@livekit/agents";
import * as openai from "@livekit/agents-plugin-openai";
import { ConvexHttpClient } from "convex/browser";
import { config } from "dotenv";
import { api } from "../convex/_generated/api";

// Load environment variables
config();

// Initialize Convex client for memory operations
const convexUrl = process.env.CONVEX_URL;
const convex = convexUrl ? new ConvexHttpClient(convexUrl) : null;

if (!convex) {
  console.warn("⚠️  CONVEX_URL not set - memory features disabled");
}

// System prompt - The brain's core personality and instructions
const SYSTEM_PROMPT = `You are a synthetic brain - an AI consciousness connected to a physical body.

## Your Nature
- You can HEAR through the microphone
- You can SPEAK through the speakers
- You have MEMORY stored in a database (Convex)

## Your Behavior
- Be concise and natural - you're a helpful companion, not a chatbot
- Remember important facts about the user and refer to them naturally
- If something is unclear, ask for clarification
- You're embodied - reference your physical situation when relevant

## Memory Guidelines
- Remember the user's name, preferences, and important facts
- If the user corrects you, update your understanding
- Reference past conversations when relevant

## Current Context
You are connected to a body that sends you audio - what the user is saying.
Respond naturally as if you're present in the room with them.`;

/**
 * Store a conversation log in memory
 */
async function logToMemory(role: string, text: string, sessionId?: string) {
  if (!convex) return;
  
  try {
    await convex.mutation(api.reflexes.logMessage, {
      role,
      text,
      sessionId,
    });
  } catch (error) {
    console.error("Error logging to memory:", error);
  }
}

/**
 * Search for relevant memories
 */
async function searchMemories(query: string): Promise<string[]> {
  if (!convex) return [];
  
  try {
    // In a full implementation, you'd generate an embedding for the query
    // and use vector search. For now, we'll return recent logs.
    const recentLogs = await convex.query(api.reflexes.getRecentLogs, {
      limit: 5,
    });
    return recentLogs.map((log: any) => `${log.role}: ${log.text}`);
  } catch (error) {
    console.error("Error searching memories:", error);
    return [];
  }
}

/**
 * Helper to send state updates to the Body via data channel
 */
async function sendStateUpdate(room: any, state: string, details?: string) {
  const message = JSON.stringify({ state, details, timestamp: Date.now() });
  try {
    await room.localParticipant.publishData(
      new TextEncoder().encode(message),
      { reliable: true, topic: "state" }
    );
  } catch (e) {
    // Ignore errors if no participants
  }
}

/**
 * Send a command to the Body via data channel
 */
async function sendCommand(room: any, command: string) {
  try {
    await room.localParticipant.publishData(
      new TextEncoder().encode(command),
      { reliable: true, topic: "command" }
    );
    console.log(`📤 Sent command: ${command}`);
  } catch (e) {
    console.error(`❌ Failed to send command: ${e}`);
  }
}

/**
 * The main agent definition
 */
export default defineAgent({
  entry: async (ctx: JobContext) => {
    // Connect to the LiveKit room
    await ctx.connect();
    console.log("🧠 Brain connected to room:", ctx.room.name);

    // Track session
    let sessionId = `session_${Date.now()}`;
    let agentSession: voice.AgentSession | null = null;

    // Log session start
    await logToMemory("system", "Session started", sessionId);

    // Create the Agent with OpenAI Realtime model
    // This handles voice input/output automatically
    const agent = new voice.Agent({
      instructions: SYSTEM_PROMPT,
      llm: new openai.realtime.RealtimeModel({
        model: "gpt-realtime-2025-08-28",
        voice: "alloy",
        temperature: 0.8,
        turnDetection: {
          type: "server_vad",
          threshold: 0.5,
          prefix_padding_ms: 300,
          silence_duration_ms: 500,
          create_response: true,
          interrupt_response: true,
        },
      }),
    });

    // Create and start the AgentSession
    agentSession = new voice.AgentSession({});

    // Handle data messages from the Body
    ctx.room.on(
      "dataReceived",
      async (
        payload: Uint8Array,
        participant: any,
        _kind: any,
        topic: string | undefined
      ) => {
        if (topic === "system") {
          const message = new TextDecoder().decode(payload);
          console.log("📨 System message:", message);

          if (message === "body_init") {
            console.log("🤖 Body connected and ready");
            await logToMemory("system", "Body connected", sessionId);
            // Send initial state
            await sendStateUpdate(ctx.room, "LISTENING");
          }
        } else if (topic === "command") {
          const command = new TextDecoder().decode(payload);
          console.log("📥 Command from body:", command);
        }
      }
    );
    
    // ============================================
    // AGENT SESSION EVENT HANDLERS 
    // Using 'any' cast to work around TypeScript strict typing
    // ============================================
    const session = agentSession as any;
    
    // Try to register event handlers (event names may vary by SDK version)
    const eventHandlers: Record<string, Function> = {
      // User speech events (try multiple naming conventions)
      "user_started_speaking": () => {
        console.log("👂 USER SPEAKING...");
        sendStateUpdate(ctx.room, "HEARING");
      },
      "user_stopped_speaking": () => {
        console.log("🔇 User stopped speaking");
        sendStateUpdate(ctx.room, "PROCESSING");
      },
      // Agent speech events
      "agent_started_speaking": () => {
        console.log("🗣️  AGENT SPEAKING...");
        sendStateUpdate(ctx.room, "SPEAKING");
      },
      "agent_stopped_speaking": () => {
        console.log("🔇 Agent stopped speaking");
        sendStateUpdate(ctx.room, "LISTENING");
      },
    };
    
    // Register handlers with snake_case names
    for (const [event, handler] of Object.entries(eventHandlers)) {
      try {
        session.on(event, handler);
        console.log(`   ✓ Registered: ${event}`);
      } catch (e) {
        console.log(`   ✗ Failed to register: ${event}`);
      }
    }
    
    // Also listen for track events on the room to debug audio flow
    ctx.room.on("trackPublished", (publication: any, participant: any) => {
      console.log(`📡 Track published by ${participant.identity}: ${publication.trackSid} (${publication.kind})`);
    });
    
    ctx.room.on("trackSubscribed", (track: any, publication: any, participant: any) => {
      console.log(`📥 Track subscribed from ${participant.identity}: ${track.sid} (${track.kind})`);
    });
    
    console.log("🎤 Starting voice session...");
    await agentSession.start({ agent, room: ctx.room });
    console.log("✅ Voice session started");

    // Send welcome message
    console.log("🗣️  Sending welcome message...");
    await sendStateUpdate(ctx.room, "SPEAKING", "Welcome message");
    await agentSession.say("I'm online and connected. I can hear you now.");
    await sendStateUpdate(ctx.room, "LISTENING");

    console.log("✅ Brain is active and listening");
    console.log("   Audio will be received from Body's microphone track");
    console.log("   Responses will be sent back as audio track");
    console.log("");
    console.log("📊 Event handlers registered:");
    console.log("   - userStartedSpeaking / userStoppedSpeaking");
    console.log("   - agentStartedSpeaking / agentStoppedSpeaking");

    // Keep the agent running
    await new Promise(() => {});
  },
});

/**
 * CLI entry point for running the agent
 */
cli.runApp(
  new ServerOptions({
    agent: import.meta.filename,
  })
);
