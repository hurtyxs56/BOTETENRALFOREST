import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

/** Ścieżka ffmpeg: paczka, a na GAMEHOST (Linux + ZIP z Windowsa) binarka z PATH. */
export function resolveFfmpegPath(): string {
  if (process.env.FFMPEG_PATH && existsSync(process.env.FFMPEG_PATH)) {
    return process.env.FFMPEG_PATH;
  }
  try {
    const packed = require("ffmpeg-static") as string | null;
    if (packed && existsSync(packed)) return packed;
    const root = dirname(require.resolve("ffmpeg-static/package.json"));
    for (const name of ["ffmpeg", "ffmpeg.exe"]) {
      const candidate = join(root, name);
      if (existsSync(candidate)) return candidate;
    }
  } catch {
    /* brak paczki */
  }
  return process.env.FFMPEG_PATH || "ffmpeg";
}
