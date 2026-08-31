import { spawn } from "node:child_process";
import { chmodSync, createWriteStream, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { resolveFfmpegPath } from "./ffmpeg-path.js";

try {
  process.env.FFMPEG_PATH = resolveFfmpegPath();
} catch {
  /* ffmpeg-static opcjonalny */
}

export type YtdlpTrack = {
  title: string;
  author: string;
  uri: string;
  length: number;
  extractor: string;
};

const MAX_PLAYLIST = 25;
const RESOLVE_MS = 28_000;
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

let cachedBin: string | null = null;
let ensuring: Promise<string> | null = null;

function isWin() {
  return process.platform === "win32";
}

function binName() {
  return isWin() ? "yt-dlp.exe" : "yt-dlp";
}

function localBinPath() {
  return join(process.cwd(), "data", "bin", binName());
}

async function downloadYtdlp(dest: string) {
  mkdirSync(dirname(dest), { recursive: true });
  const url = isWin()
    ? "https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe"
    : "https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp";
  const res = await fetch(url, {
    headers: { "User-Agent": UA },
    redirect: "follow",
    signal: AbortSignal.timeout(120_000)
  });
  if (!res.ok || !res.body) throw new Error(`Pobieranie yt-dlp: HTTP ${res.status}`);
  const tmp = `${dest}.part`;
  await pipeline(Readable.fromWeb(res.body as never), createWriteStream(tmp));
  const { renameSync } = await import("node:fs");
  renameSync(tmp, dest);
  if (!isWin()) chmodSync(dest, 0o755);
}

function probeBin(bin: string) {
  return new Promise<boolean>((resolve) => {
    const child = spawn(bin, ["--version"], { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
    const t = setTimeout(() => {
      child.kill();
      resolve(false);
    }, 8_000);
    child.on("error", () => {
      clearTimeout(t);
      resolve(false);
    });
    child.on("close", (code) => {
      clearTimeout(t);
      resolve(code === 0);
    });
  });
}

export async function resolveYtdlpBin(): Promise<string> {
  if (cachedBin) return cachedBin;
  if (ensuring) return ensuring;
  ensuring = (async () => {
    const candidates = [
      process.env.YTDLP_PATH?.trim(),
      localBinPath(),
      "yt-dlp",
      "yt-dlp.exe"
    ].filter(Boolean) as string[];
    for (const candidate of candidates) {
      if (candidate.includes("/") || candidate.includes("\\") || candidate.endsWith(".exe")) {
        if (!existsSync(candidate) && candidate !== "yt-dlp.exe") continue;
      }
      if (await probeBin(candidate)) {
        cachedBin = candidate;
        return candidate;
      }
    }
    const dest = localBinPath();
    console.log("[music] Pobieram yt-dlp…");
    await downloadYtdlp(dest);
    if (!(await probeBin(dest))) throw new Error("yt-dlp nie uruchamia się po pobraniu.");
    cachedBin = dest;
    return dest;
  })();
  try {
    return await ensuring;
  } finally {
    ensuring = null;
  }
}

function runYtdlp(args: string[], timeoutMs = RESOLVE_MS): Promise<string> {
  return resolveYtdlpBin().then(
    (bin) =>
      new Promise((resolve, reject) => {
        const child = spawn(bin, args, { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
        let out = "";
        let err = "";
        const timer = setTimeout(() => {
          child.kill("SIGKILL");
          reject(new Error("yt-dlp: timeout przy wyszukiwaniu."));
        }, timeoutMs);
        child.stdout.setEncoding("utf8");
        child.stderr.setEncoding("utf8");
        child.stdout.on("data", (chunk) => {
          out += chunk;
        });
        child.stderr.on("data", (chunk) => {
          err += chunk;
        });
        child.on("error", (error) => {
          clearTimeout(timer);
          reject(error);
        });
        child.on("close", (code) => {
          clearTimeout(timer);
          if (code !== 0) {
            const msg = (err || out).trim().slice(-500) || `yt-dlp zakończył się kodem ${code}`;
            reject(new Error(msg.replace(/^ERROR:\s*/i, "")));
          } else resolve(out);
        });
      })
  );
}

function asTrack(raw: Record<string, unknown>): YtdlpTrack | null {
  const title = String(raw.title || raw.fulltitle || "").trim();
  const uri = String(raw.webpage_url || raw.original_url || raw.url || "").trim();
  if (!title && !uri) return null;
  const author = String(raw.uploader || raw.channel || raw.artist || raw.creator || "Unknown").trim();
  const seconds = Number(raw.duration);
  return {
    title: title || "utwór",
    author,
    uri: uri || String(raw.id || ""),
    length: Number.isFinite(seconds) ? Math.round(seconds * 1000) : 0,
    extractor: String(raw.extractor_key || raw.extractor || "generic")
  };
}

function parseDump(text: string): YtdlpTrack[] {
  const tracks: YtdlpTrack[] = [];
  const push = (raw: Record<string, unknown> | null) => {
    if (!raw || raw._type === "playlist") return;
    const row = asTrack(raw);
    if (row) tracks.push(row);
  };
  const trimmed = text.trim();
  if (!trimmed) return tracks;
  try {
    const parsed = JSON.parse(trimmed) as Record<string, unknown>;
    if (parsed._type === "playlist" && Array.isArray(parsed.entries)) {
      for (const entry of parsed.entries.slice(0, MAX_PLAYLIST)) {
        if (entry && typeof entry === "object") push(entry as Record<string, unknown>);
      }
      return tracks;
    }
    push(parsed);
    return tracks;
  } catch {
    /* ndjson */
  }
  for (const line of trimmed.split("\n")) {
    const slice = line.trim();
    if (!slice.startsWith("{")) continue;
    try {
      push(JSON.parse(slice) as Record<string, unknown>);
    } catch {
      /* skip */
    }
  }
  return tracks;
}

const DUMP_FLAGS = [
  "--dump-single-json",
  "--no-warnings",
  "--no-check-certificates",
  "--skip-download",
  "--playlist-end",
  String(MAX_PLAYLIST)
];

export function isYoutubeInput(raw: string) {
  return /(?:youtube\.com|youtu\.be)\//i.test(String(raw || ""));
}

export async function resolveYtdlpQuery(query: string): Promise<YtdlpTrack[]> {
  const q = String(query || "").trim();
  if (!q) throw new Error("Podaj tytuł albo link.");
  const isUrl = /^https?:\/\//i.test(q);
  const target = isUrl ? q : `ytsearch1:${q}`;
  const json = await runYtdlp([...DUMP_FLAGS, "--", target]);
  let tracks = parseDump(json);
  if (!tracks.length && !isUrl) {
    const sc = await runYtdlp([...DUMP_FLAGS, "--", `scsearch1:${q}`]).catch(() => "");
    tracks = parseDump(sc);
  }
  if (!tracks.length) throw new Error("Nie znaleziono utworu (yt-dlp).");
  return tracks.slice(0, MAX_PLAYLIST);
}

export type YtdlpAudio = {
  stream: Readable;
  kill: () => void;
};

export function spawnYtdlpAudio(url: string): Promise<YtdlpAudio> {
  return resolveYtdlpBin().then((bin) => {
    const child = spawn(
      bin,
      [
        "-o",
        "-",
        "-f",
        "bestaudio/best",
        "--no-playlist",
        "--no-warnings",
        "--no-check-certificates",
        "-q",
        "--",
        url
      ],
      { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] }
    );
    const stderr: string[] = [];
    child.stderr.on("data", (chunk) => {
      const text = String(chunk);
      stderr.push(text);
      if (stderr.length > 8) stderr.shift();
    });
    child.on("error", (error) => {
      console.warn("[music] yt-dlp spawn:", error.message);
    });
    const stream = child.stdout;
    stream.on("error", () => undefined);
    return {
      stream,
      kill() {
        try {
          child.kill("SIGKILL");
        } catch {
          /* already gone */
        }
      }
    };
  });
}
