import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { EmbedBuilder } from "discord.js";
import { COLOR, brand } from "./embeds.js";

export type RegulaminSection = {
  id: string;
  title: string;
  body: string;
  color?: string;
};

export type RegulaminDoc = {
  sections: RegulaminSection[];
  updatedAt?: string;
  updatedBy?: string;
};

function bundledPath() {
  return join(process.cwd(), "src", "lib", "regulamin-sections.json");
}

function dataPath() {
  return join(process.cwd(), "data", "regulamin.json");
}

function colorOf(name?: string) {
  if (name === "gold") return COLOR.gold;
  if (name === "warn") return COLOR.warn;
  if (name === "info") return COLOR.info;
  if (name === "err") return COLOR.err;
  return COLOR.forest;
}

function readDoc(file: string): RegulaminDoc | null {
  try {
    const parsed = JSON.parse(readFileSync(file, "utf8")) as RegulaminDoc;
    if (!parsed || !Array.isArray(parsed.sections) || !parsed.sections.length) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function bundledRegulamin(): RegulaminDoc {
  return readDoc(bundledPath()) || { sections: [] };
}

export function loadRegulamin(): RegulaminDoc {
  return readDoc(dataPath()) || bundledRegulamin();
}

export function saveRegulamin(doc: RegulaminDoc) {
  const file = dataPath();
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(doc, null, 2), "utf8");
}

export function ensureRegulaminFile() {
  if (existsSync(dataPath())) return;
  saveRegulamin(bundledRegulamin());
}

export function regulaminDataPath() {
  return dataPath();
}

function rulesEmbed(title: string, body: string, color = COLOR.forest) {
  return brand(new EmbedBuilder().setColor(color).setTitle(title.slice(0, 256)).setDescription(body.slice(0, 4096)));
}

/** Embedy z aktualnego regulaminu (plik data/regulamin.json albo domyślny). */
export function regulaminEmbeds(serverName = "Eternal Forest") {
  const doc = loadRegulamin();
  return doc.sections.map((section) => {
    let title = section.title || "Regulamin";
    let body = section.body || "";
    if (section.id === "header") {
      title = title.replace(/Eternal Forest/g, serverName);
    }
    if (section.id === "s7") {
      body = body.replace(/Eternal Forest/g, serverName);
    }
    return rulesEmbed(title, body, colorOf(section.color));
  });
}
