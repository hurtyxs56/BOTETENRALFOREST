"use strict";

/**
 * Punkt startowy pod Pterodactyl / GAMEHOST.
 * Panel odpala: node /home/container/index.js
 * Bot leży w discord-bot/src/index.ts (TypeScript + ESM).
 */
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const root = __dirname;

function firstExisting(paths) {
  return paths.find((p) => fs.existsSync(p));
}

const botDir = firstExisting([
  path.join(root, "discord-bot"),
  path.join(root, "EternalForest", "discord-bot")
]);

if (!botDir) {
  console.error("[host] Brak folderu discord-bot.");
  console.error("[host] Wgraj zawartość ZIP-a bezpośrednio do /home/container (package.json i discord-bot obok siebie), nie w podfolder EternalForest.");
  process.exit(1);
}

const botEntry = path.join(botDir, "src", "index.ts");
if (!fs.existsSync(botEntry)) {
  console.error("[host] Brak pliku discord-bot/src/index.ts");
  process.exit(1);
}

const tsxCli = firstExisting([
  path.join(botDir, "node_modules", "tsx", "dist", "cli.mjs"),
  path.join(botDir, "node_modules", "tsx", "dist", "cli.js"),
  path.join(root, "node_modules", "tsx", "dist", "cli.mjs"),
  path.join(root, "node_modules", "tsx", "dist", "cli.js"),
  path.join(root, "EternalForest", "node_modules", "tsx", "dist", "cli.mjs")
]);

if (!tsxCli) {
  console.error("[host] Brak pakietu tsx. Uruchom ponownie serwer (yarn install) albo: yarn add tsx");
  process.exit(1);
}

function loadEnvFile(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq < 1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = value;
  }
}
loadEnvFile(path.join(root, ".env"));
loadEnvFile("/home/container/.env");

const { startHostSite } = require("./host-site.js");

console.log("[host] Start bota Eternal Forest…");
startHostSite();

const child = spawn(process.execPath, [tsxCli, botEntry], {
  cwd: botDir,
  stdio: "inherit",
  env: { ...process.env }
});

child.on("exit", (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 1);
});
