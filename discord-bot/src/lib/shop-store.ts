import { randomBytes } from "node:crypto";
import { readJsonFile, writeJsonFile } from "./json-data.js";

export const SHOP_EFFECTS = ["ranga", "item", "klucz", "inne"] as const;

export type ShopItem = {
  id: string;
  name: string;
  price: number;
  category: string;
  description: string;
  effect: string;
  effectValue: string;
};

type FileShape = { items: ShopItem[] };
const FILE = "shop-items.json";

export function listShopItems(): ShopItem[] {
  return readJsonFile<FileShape>(FILE, { items: [] }).items || [];
}

export function saveShopItems(items: ShopItem[]) {
  writeJsonFile(FILE, { items });
}

export function upsertShopItem(input: Partial<ShopItem> & { name?: string }): ShopItem {
  const items = listShopItems();
  const id = String(input.id || "").trim() || randomBytes(6).toString("hex");
  const next: ShopItem = {
    id,
    name: String(input.name || "").trim().slice(0, 80),
    price: Math.max(0, Number(input.price) || 0),
    category: String(input.category || "inne").trim().slice(0, 40),
    description: String(input.description || "").trim().slice(0, 500),
    effect: String(input.effect || "inne").trim().slice(0, 40),
    effectValue: String(input.effectValue || "").trim().slice(0, 120)
  };
  if (!next.name) throw new Error("Podaj nazwę przedmiotu.");
  const idx = items.findIndex((row) => row.id === id);
  if (idx >= 0) items[idx] = next;
  else items.push(next);
  saveShopItems(items);
  return next;
}

export function deleteShopItem(id: string) {
  const items = listShopItems().filter((row) => row.id !== id);
  saveShopItems(items);
}
