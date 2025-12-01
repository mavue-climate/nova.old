import { spawn } from "bun";
import fs from "fs";

// The EarPods button input device
const DEVICE = "/dev/input/event5";
const REC_FILE = "/home/donatus/nova/nova-assistant/latest.wav";

let isRecording = false;
let recProcess: ReturnType<typeof spawn> | null = null;

console.log("[Nova] Listening on", DEVICE);

// Open the event device
const file = Bun.file(DEVICE);
const reader = file.stream().getReader();

// Decode raw Linux input_event struct (24 bytes)
function parseEvent(buffer: Uint8Array) {
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);

  const type = view.getUint16(16, true);
  const code = view.getUint16(18, true);
  const value = view.getUint32(20, true);

  return { type, code, value };
}

(async function listen() {
  let leftover = new Uint8Array(0);


  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    const chunk = new Uint8Array(value);
    const combined = new Uint8Array(leftover.length + chunk.length);

    combined.set(leftover);
    combined.set(chunk, leftover.length);

    let offset = 0;

    while (offset + 24 <= combined.length) {
      const eventBytes = combined.slice(offset, offset + 24);
      offset += 24;

      const ev = parseEvent(eventBytes);

      // Only EV_KEY & KEY_PLAYPAUSE
      if (ev.type === 1 && ev.code === 164) {
        if (ev.value === 1 && !isRecording) {
          // -----------------------------
          // START RECORDING
          // -----------------------------
          console.log("▶️ Start recording...");

          recProcess = spawn([
            "arecord",
            "-D", "plughw:2,0",
            "-f", "S16_LE",
            "-r", "16000",
            "-c", "1",
            REC_FILE,
          ]);

          isRecording = true;

        } else if (ev.value === 1 && isRecording) {
            console.log("⏹ Stop recording...");

            if (recProcess) {
              recProcess.kill("SIGTERM");
              await recProcess.exited;
            }

            isRecording = false;

            if (fs.existsSync(REC_FILE)) {
              await Bun.spawn(["bash", "/home/donatus/nova/nova-assistant/tools/extract-last-30.sh"]).exited;

              console.log("📡 Triggering Gemini processing...");

              const res = await fetch("http://localhost:3000/api/gemini", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({})
              });

              console.log("Gemini server reply:", await res.text());
            }
          }

      }
    }

    leftover = combined.slice(offset);
  }
})();
