/**
 * Gemini multimodal helper for video + audio requests
 * Author: Nova Assistant
 */

import { GoogleGenAI, type Part, type Content } from "@google/genai";
import * as fs from "node:fs";
import * as path from "node:path";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

export interface AnalyzeOptions {
  audioPath: string;
  videoPath: string;
}

/**
 * Send raw audio + raw h264 video segments to Gemini 2.5 Flash
 */
export async function analyzeAudioVideo({
  audioPath,
  videoPath,
}: AnalyzeOptions): Promise<string> {
  console.log("[Nova] Preparing audio + video request for Gemini…");

  if (!fs.existsSync(audioPath)) {
    throw new Error(`Audio file not found: ${audioPath}`);
  }

  // --- AUDIO PART (base64 WAV) ---
  const base64Audio = fs.readFileSync(audioPath, "base64");

  const audioPart: Part = {
    inlineData: {
      mimeType: "audio/wav",
      data: base64Audio,
    },
  };

  // --- VIDEO PARTS (base64 MP4) ---
  const base64Video = fs.readFileSync(videoPath, "base64");

  const videoParts: Part[] = [
    {
      inlineData: {
        mimeType: "video/mp4",
        data: base64Video,
      },
    },
  ];

  // --- TEXT PROMPT ---
  const textPart: Part = {
    text: "Your are ai smart glasses and have to help the users question (audio) and context (video). Analyze both inputs together and provide a concise answer.",
  };

  // --- FINAL CONTENT ORDER ---
  // Important: video → audio → text
  const contents: Content[] = [
    {
      role: "user",
      parts: [...videoParts, audioPart, textPart],
    },
  ];

  console.log("[Nova] Sending multimodal request to Gemini…");

  const response = await ai.models.generateContent({
    model: "gemini-3-pro-preview",
    contents: contents,
  });

  console.log("[Nova] Gemini response received");
  return response.text || "";
}
