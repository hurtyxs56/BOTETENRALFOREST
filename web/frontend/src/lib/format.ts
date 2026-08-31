export function toNumber(value: number | string | bigint | null | undefined): number {
  if (typeof value === "bigint") return Number(value);
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (typeof value === "string") {
    const n = Number(value);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

export function formatPlaytime(ms: number | string | bigint | null | undefined): string {
  const n = toNumber(ms);
  if (n <= 0) return "0m";
  const totalMin = Math.floor(n / 60_000);
  const days = Math.floor(totalMin / (60 * 24));
  const hours = Math.floor((totalMin % (60 * 24)) / 60);
  const minutes = totalMin % 60;
  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

const dateTime = new Intl.DateTimeFormat("pl-PL", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Europe/Warsaw"
});

const dateOnly = new Intl.DateTimeFormat("pl-PL", {
  dateStyle: "long",
  timeZone: "Europe/Warsaw"
});

const timeOnly = new Intl.DateTimeFormat("pl-PL", {
  timeStyle: "short",
  timeZone: "Europe/Warsaw"
});

function asDate(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDatePL(value: string | Date | null | undefined): string {
  const date = asDate(value);
  return date ? dateTime.format(date) : "—";
}

export function formatDateOnlyPL(value: string | Date | null | undefined): string {
  const date = asDate(value);
  return date ? dateOnly.format(date) : "—";
}

export function formatTimePL(value: string | Date | null | undefined): string {
  const date = asDate(value);
  return date ? timeOnly.format(date) : "—";
}

export function formatMoney(amount: number | string | null | undefined, currency = "PLN"): string {
  const n = toNumber(amount);
  return new Intl.NumberFormat("pl-PL", { style: "currency", currency }).format(n);
}

export function formatNumber(value: number | string | null | undefined, digits = 1): string {
  return new Intl.NumberFormat("pl-PL", { maximumFractionDigits: digits }).format(toNumber(value));
}

export function kdr(kills: number, deaths: number): string {
  if (!deaths) return formatNumber(kills, 2);
  return formatNumber(kills / deaths, 2);
}

export function skinUrl(nick: string, size = 64): string {
  return `https://mc-heads.net/avatar/${encodeURIComponent(nick)}/${size}`;
}

export function relativePL(value: string | Date | null | undefined): string {
  const date = asDate(value);
  if (!date) return "—";
  const diff = Date.now() - date.getTime();
  if (diff < 60_000) return "teraz";
  const min = Math.floor(diff / 60_000);
  if (min < 60) return `${min} min temu`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return `${hours} h temu`;
  const days = Math.floor(hours / 24);
  if (days < 14) return `${days} d temu`;
  return formatDatePL(date);
}
