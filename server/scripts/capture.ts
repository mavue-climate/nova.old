const ESP32 = "http://192.168.4.1"; // hotspot IP of the ESP32

async function getImage() {
  // 1. Set camera quality (optional)
  await fetch(`${ESP32}/control?var=quality&val=10`);

  // 2. Get a capture frame
  const res = await fetch(`${ESP32}/capture`);
  if (!res.ok) throw new Error("Failed to capture image");

  const arrayBuffer = await res.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  // 3. Save to local filesystem
  const filename = `photo_${Date.now()}.jpg`;
  await Bun.write(filename, buffer);

  console.log("Saved:", filename);
}

async function main() {
    try {
        await getImage();
        console.log("Image captured and saved");
    } catch (error) {
        console.error("Error capturing image:", error);
    }
}

main();

