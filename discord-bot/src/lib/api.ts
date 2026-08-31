import { config } from "../config.js";

/**
 * Klient HTTP do backendu Eternal Forest.
 *
 * Nagłówki (zawsze):
 *   Authorization: Bearer API_KEY
 *   X-API-KEY: API_KEY
 *
 * Akcje w imieniu użytkownika Discord (komendy user-scoped):
 *   X-Discord-Id: interaction.user.id
 *
 * CSRF: brak — bot jest klientem serwisowym, nie przeglądarką.
 *
 * Backend obecnie traktuje poprawny API_KEY jako użytkownika serwisowego
 * z rolą OWNER. Dlatego /link/request (sesja gracza) NIE działa z bota.
 * Linkowanie idzie przez POST /link/discord { discordId, nick }.
 */
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public payload?: unknown
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export type ApiOptions = {
  method?: string;
  body?: unknown;
  discordId?: string;
  query?: Record<string, string | number | boolean | undefined | null>;
};

export async function api<T = unknown>(path: string, opts: ApiOptions = {}): Promise<T> {
  const base = path.startsWith("http") ? path : `${config.apiBaseUrl}${path.startsWith("/") ? path : `/${path}`}`;
  const url = new URL(base);
  if (opts.query) {
    for (const [key, value] of Object.entries(opts.query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
  }

  const headers: Record<string, string> = {
    Authorization: `Bearer ${config.apiKey}`,
    "X-API-KEY": config.apiKey,
    Accept: "application/json"
  };
  if (opts.discordId) headers["X-Discord-Id"] = opts.discordId;
  if (opts.body !== undefined) headers["Content-Type"] = "application/json";

  const res = await fetch(url, {
    method: opts.method || (opts.body !== undefined ? "POST" : "GET"),
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    signal: AbortSignal.timeout(2500)
  });

  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { raw: text.slice(0, 300) };
    }
  }

  if (!res.ok) {
    const message =
      data && typeof data === "object" && data !== null && "error" in data
        ? String((data as { error: unknown }).error)
        : `Błąd API (${res.status})`;
    throw new ApiError(res.status, message, data);
  }

  return data as T;
}

export async function apiSafe<T = unknown>(path: string, opts: ApiOptions = {}): Promise<T | null> {
  try {
    return await api<T>(path, opts);
  } catch {
    return null;
  }
}
