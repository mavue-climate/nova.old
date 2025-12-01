import * as fs from "node:fs";
import * as path from "node:path";

/**
 * Returns the last N .h264 segments in chronological order.
 */
export function getLastSegments(dir: string, count = 6): string[] {
  const files = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".h264"))
    .sort()
    .reverse();

  const selected = files.slice(0, count);

  return selected.reverse().map((f) => path.join(dir, f));
}
