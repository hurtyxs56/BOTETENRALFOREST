import { config } from "../config.js";

export type SpotifyRef = {
  query: string;
  title: string;
  author: string;
};

export type SpotifyBundle = {
  tracks: SpotifyRef[];
  label: string;
};

const MAX_TRACKS = 25;
const TOKEN_SKEW_MS = 60_000;
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

let tokenCache: { access: string; until: number } | null = null;

export function spotifyConfigured() {
  return Boolean(config.spotify.clientId && config.spotify.clientSecret);
}

export function isSpotifyInput(raw: string) {
  return /(?:open\.spotify\.com|spotify:)/i.test(String(raw || ""));
}

function spotifyId(raw: string, kind: "track" | "playlist" | "album" | "artist") {
  const text = String(raw || "").trim();
  const uri = text.match(new RegExp(`spotify:${kind}:([A-Za-z0-9]+)`, "i"));
  if (uri?.[1]) return uri[1];
  const url = text.match(new RegExp(`open\\.spotify\\.com(?:/intl-[a-z]+)?/${kind}/([A-Za-z0-9]+)`, "i"));
  return url?.[1] || null;
}

function publicUrl(kind: "track" | "playlist" | "album" | "artist", id: string) {
  return `https://open.spotify.com/${kind}/${id}`;
}

function asTrack(name: string, artists: Array<{ name?: string }> | undefined): SpotifyRef | null {
  const title = String(name || "").trim();
  const author = (artists || []).map((a) => a.name).filter(Boolean).join(", ") || "Spotify";
  if (!title) return null;
  return {
    title,
    author,
    query: `${author} ${title}`.trim()
  };
}

function fromTitleAuthor(title: string, author: string): SpotifyRef | null {
  const cleanTitle = title.replace(/\s+[—–-]\s+song\s+by\s+/i, " ").trim();
  return asTrack(cleanTitle, author ? [{ name: author }] : [{ name: "Spotify" }]);
}

async function api<T>(path: string, token: string, query?: Record<string, string>): Promise<T> {
  const url = new URL(path.startsWith("http") ? path : `https://api.spotify.com/v1${path}`);
  if (query) {
    for (const [key, value] of Object.entries(query)) url.searchParams.set(key, value);
  }
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(4000)
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Spotify API (${res.status})${body ? `: ${body.slice(0, 120)}` : ""}`);
  }
  return (await res.json()) as T;
}

async function accessToken() {
  if (!spotifyConfigured()) return null;
  if (tokenCache && Date.now() < tokenCache.until) return tokenCache.access;
  const basic = Buffer.from(`${config.spotify.clientId}:${config.spotify.clientSecret}`).toString("base64");
  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: "grant_type=client_credentials",
    signal: AbortSignal.timeout(4000)
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!data.access_token) return null;
  tokenCache = {
    access: data.access_token,
    until: Date.now() + Math.max(30, Number(data.expires_in || 3600)) * 1000 - TOKEN_SKEW_MS
  };
  return tokenCache.access;
}

async function playlistTracks(token: string, id: string) {
  const tracks: SpotifyRef[] = [];
  let next: string | null = `https://api.spotify.com/v1/playlists/${id}/tracks?limit=50`;
  while (next && tracks.length < MAX_TRACKS) {
    const page: {
      next?: string | null;
      items?: Array<{ track?: { name?: string; artists?: Array<{ name?: string }> } | null }>;
    } = await api(next, token);
    for (const row of page.items || []) {
      const ref = asTrack(row.track?.name || "", row.track?.artists);
      if (ref) tracks.push(ref);
      if (tracks.length >= MAX_TRACKS) break;
    }
    next = page.next || null;
  }
  return tracks;
}

async function oembed(kind: "track" | "playlist" | "album" | "artist", id: string) {
  const url = `https://open.spotify.com/oembed?url=${encodeURIComponent(publicUrl(kind, id))}`;
  const res = await fetch(url, {
    headers: { "User-Agent": UA, Accept: "application/json" },
    signal: AbortSignal.timeout(4000)
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { title?: string; author_name?: string };
  if (!data.title) return null;
  return { title: data.title, author: data.author_name || "Spotify" };
}

function walkTracks(node: unknown, out: SpotifyRef[], seen: Set<string>) {
  if (!node || out.length >= MAX_TRACKS) return;
  if (Array.isArray(node)) {
    for (const item of node) walkTracks(item, out, seen);
    return;
  }
  if (typeof node !== "object") return;
  const rec = node as Record<string, unknown>;
  const name = typeof rec.name === "string" ? rec.name : "";
  const artists = rec.artists;
  const type = typeof rec.type === "string" ? rec.type : "";
  if (name && Array.isArray(artists) && (type === "track" || artists.some((a) => a && typeof a === "object" && "name" in (a as object)))) {
    const ref = asTrack(name, artists as Array<{ name?: string }>);
    const key = ref ? `${ref.author}|${ref.title}` : "";
    if (ref && key && !seen.has(key)) {
      seen.add(key);
      out.push(ref);
    }
  }
  for (const value of Object.values(rec)) {
    if (value && typeof value === "object") walkTracks(value, out, seen);
  }
}

async function embedTracks(kind: "track" | "playlist" | "album" | "artist", id: string) {
  const res = await fetch(`https://open.spotify.com/embed/${kind}/${id}`, {
    headers: { "User-Agent": UA, Accept: "text/html" },
    signal: AbortSignal.timeout(5000)
  });
  if (!res.ok) return [] as SpotifyRef[];
  const html = await res.text();
  const chunks = [
    ...html.matchAll(/<script id="__NEXT_DATA__"[^>]*>([^<]+)<\/script>/g),
    ...html.matchAll(/<script type="application\/json"[^>]*>([^<]+)<\/script>/g)
  ];
  const out: SpotifyRef[] = [];
  const seen = new Set<string>();
  for (const match of chunks) {
    try {
      walkTracks(JSON.parse(match[1] || "null"), out, seen);
    } catch {
      /* zły JSON w embedzie */
    }
  }
  return out;
}

async function publicBundle(kind: "track" | "playlist" | "album" | "artist", id: string): Promise<SpotifyBundle> {
  const fromEmbed = await embedTracks(kind, id).catch(() => [] as SpotifyRef[]);
  if (fromEmbed.length) {
    const label =
      kind === "playlist" ? "Spotify · playlista" : kind === "album" ? "Spotify · album" : kind === "artist" ? "Spotify · top" : "Spotify";
    return { tracks: fromEmbed.slice(0, MAX_TRACKS), label };
  }
  const card = await oembed(kind, id);
  if (!card) throw new Error("Nie odczytałem tego linku Spotify. Wklej konkretny utwór.");
  const ref = fromTitleAuthor(card.title, card.author);
  if (!ref) throw new Error("Spotify nie podał tytułu.");
  return { tracks: [ref], label: "Spotify" };
}

async function fromApi(query: string): Promise<SpotifyBundle | null> {
  const token = await accessToken();
  if (!token) return null;

  const trackId = spotifyId(query, "track");
  const playlistId = spotifyId(query, "playlist");
  const albumId = spotifyId(query, "album");
  const artistId = spotifyId(query, "artist");

  if (trackId) {
    const data = await api<{ name?: string; artists?: Array<{ name?: string }> }>(`/tracks/${trackId}`, token);
    const ref = asTrack(data.name || "", data.artists);
    if (!ref) return null;
    return { tracks: [ref], label: "Spotify" };
  }
  if (playlistId) {
    const meta = await api<{ name?: string }>(`/playlists/${playlistId}`, token);
    const tracks = await playlistTracks(token, playlistId);
    if (!tracks.length) return null;
    return { tracks, label: meta.name ? `Spotify · ${meta.name}` : "Spotify · playlista" };
  }
  if (albumId) {
    const data = await api<{
      name?: string;
      artists?: Array<{ name?: string }>;
      tracks?: { items?: Array<{ name?: string; artists?: Array<{ name?: string }> }> };
    }>(`/albums/${albumId}`, token);
    const albumArtist = (data.artists || []).map((a) => a.name).filter(Boolean).join(", ");
    const tracks = (data.tracks?.items || [])
      .map((item) => asTrack(item.name || "", item.artists?.length ? item.artists : [{ name: albumArtist }]))
      .filter((row): row is SpotifyRef => Boolean(row))
      .slice(0, MAX_TRACKS);
    if (!tracks.length) return null;
    return { tracks, label: data.name ? `Spotify · ${data.name}` : "Spotify · album" };
  }
  if (artistId) {
    const data = await api<{ tracks?: Array<{ name?: string; artists?: Array<{ name?: string }> }> }>(
      `/artists/${artistId}/top-tracks`,
      token,
      { market: "PL" }
    );
    const tracks = (data.tracks || [])
      .map((item) => asTrack(item.name || "", item.artists))
      .filter((row): row is SpotifyRef => Boolean(row))
      .slice(0, 10);
    if (!tracks.length) return null;
    return { tracks, label: "Spotify · top" };
  }

  const search = await api<{ tracks?: { items?: Array<{ name?: string; artists?: Array<{ name?: string }> }> } }>(
    "/search",
    token,
    { q: query, type: "track", limit: "1", market: "PL" }
  );
  const hit = search.tracks?.items?.[0];
  const ref = hit ? asTrack(hit.name || "", hit.artists) : null;
  return ref ? { tracks: [ref], label: "Spotify" } : null;
}

export async function resolveSpotify(raw: string): Promise<SpotifyBundle | null> {
  const query = String(raw || "").trim();
  if (!query) return null;
  if (/youtu\.be|youtube\.com|soundcloud\.com/i.test(query)) return null;

  const trackId = spotifyId(query, "track");
  const playlistId = spotifyId(query, "playlist");
  const albumId = spotifyId(query, "album");
  const artistId = spotifyId(query, "artist");
  const wantsLink = Boolean(trackId || playlistId || albumId || artistId || isSpotifyInput(query));

  if (spotifyConfigured()) {
    try {
      const viaApi = await fromApi(query);
      if (viaApi?.tracks.length) return viaApi;
    } catch (error) {
      if (!wantsLink) throw error;
      console.warn("[spotify] api:", error instanceof Error ? error.message : error);
    }
  }

  if (trackId) return publicBundle("track", trackId);
  if (playlistId) return publicBundle("playlist", playlistId);
  if (albumId) return publicBundle("album", albumId);
  if (artistId) return publicBundle("artist", artistId);
  if (wantsLink) throw new Error("Nie rozpoznaję linku Spotify. Wklej utwór, playlistę albo album.");
  return null;
}
