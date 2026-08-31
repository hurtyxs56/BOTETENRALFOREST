const UNIT: Record<string, number> = {
  s: 1000,
  sec: 1000,
  sek: 1000,
  m: 60_000,
  min: 60_000,
  h: 3_600_000,
  godz: 3_600_000,
  d: 86_400_000,
  day: 86_400_000,
  dni: 86_400_000,
  w: 604_800_000
};

export function parseDuration(input: string): number | null {
  const raw = input.trim().toLowerCase();
  if (!raw) return null;
  const iso = Date.parse(raw);
  if (!Number.isNaN(iso) && raw.length > 8) return Math.max(0, iso - Date.now());

  const re = /(\d+)\s*(dni|godz|day|min|sek|sec|[smhdw])/g;
  let total = 0;
  let matched = false;
  let part: RegExpExecArray | null;
  while ((part = re.exec(raw))) {
    const amount = Number(part[1]);
    const unit = UNIT[part[2]];
    if (!unit || !Number.isFinite(amount)) continue;
    total += amount * unit;
    matched = true;
  }
  return matched ? total : null;
}

export function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms} ms`;
  const parts: string[] = [];
  const days = Math.floor(ms / 86_400_000);
  const hours = Math.floor((ms % 86_400_000) / 3_600_000);
  const minutes = Math.floor((ms % 3_600_000) / 60_000);
  const seconds = Math.floor((ms % 60_000) / 1000);
  if (days) parts.push(`${days} d`);
  if (hours) parts.push(`${hours} h`);
  if (minutes) parts.push(`${minutes} min`);
  if (seconds && parts.length < 2) parts.push(`${seconds} s`);
  return parts.join(" ") || "0 s";
}

export function formatPlaytime(ms: number | string | bigint | null | undefined): string {
  const n = Number(ms || 0);
  if (!Number.isFinite(n) || n <= 0) return "0 min";
  return formatDuration(n);
}
