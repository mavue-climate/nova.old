import Bun from "bun";
import { analyzeAudioVideo } from "./gemini";
import { getLastSegments } from "./video";
import * as fs from "node:fs";

// Paths for your Pi setup
const AUDIO_FILE = "/home/donatus/nova/nova-assistant/latest.wav";
const VIDEO_DIR = "/home/donatus/nova/nova-assistant/ringbuffer/video/last30.mp4";

const server = Bun.serve({
  routes: {
    // -------------------------------
    // YOUR EXISTING ROUTES (UNCHANGED)
    // -------------------------------
    "/api/status": new Response("OK"),

    "/users/:id": req => {
      return new Response(`Hello User ${req.params.id}!`);
    },

    "/api/posts": {
      GET: () => new Response("List posts"),
      POST: async req => {
        const body = await req.json();
        return Response.json({ created: true, ...body });
      },
    },

    "/blog/hello": Response.redirect("/blog/hello/world"),

    // ---------------------------------------
    // NEW: Gemini multimodal analysis endpoint
    // ---------------------------------------
    "/api/gemini": {
      POST: async req => {
        try {
          console.log("[Nova] /api/gemini called");

          // Ensure audio exists
          if (!fs.existsSync(AUDIO_FILE)) {
            return Response.json(
              { error: "Audio file missing: " + AUDIO_FILE },
              { status: 400 }
            );
          }

          // Call our Gemini helper
          const reply = await analyzeAudioVideo({
            audioPath: AUDIO_FILE,
            videoPath: VIDEO_DIR,
          })
          
          console.log("[Nova] Gemini reply:", reply);

          return Response.json({ reply });
        } catch (error) {
          console.error("[Nova Gemini Error]", error);
          return new Response("Gemini error", { status: 500 });
        }
      },
    },

    // -----------------------------------
    // FALLBACK FOR UNMATCHED /api/*
    // -----------------------------------
    "/api/*": Response.json({ message: "Not found" }, { status: 404 }),
  },

  error(error) {
    console.error(error);
    return new Response("Internal Server Error", { status: 500 });
  },
});

console.log(`Nova Server running at ${server.url}`);
