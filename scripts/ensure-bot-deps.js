"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const root = path.join(__dirname, "..");
const bot = path.join(root, "discord-bot");
const installed =
  fs.existsSync(path.join(bot, "node_modules", "discord.js")) ||
  fs.existsSync(path.join(root, "node_modules", "discord.js"));

if (installed) process.exit(0);

const yarn = spawnSync("yarn", ["install", "--ignore-engines"], {
  cwd: bot,
  stdio: "inherit",
  shell: true
});
if (yarn.status === 0) process.exit(0);

const npm = spawnSync("npm", ["install"], { cwd: bot, stdio: "inherit", shell: true });
process.exit(npm.status ?? 1);
