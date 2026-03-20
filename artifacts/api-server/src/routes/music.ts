import { Router, type IRouter } from "express";

const router: IRouter = Router();

const XCASPER = "https://apis.xcasper.space";

// ── YouTube InnerTube helpers ────────────────────────────────────────────────

const YT_BASE = "https://www.youtube.com/youtubei/v1";
const YT_CTX = {
  context: {
    client: {
      clientName: "WEB",
      clientVersion: "2.20240101.00.00",
      hl: "en",
      gl: "US",
    },
  },
};

async function ytPost(endpoint: string, body: object): Promise<unknown> {
  const res = await fetch(`${YT_BASE}/${endpoint}?prettyPrint=false`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "User-Agent": "Mozilla/5.0 (compatible; BLU3VIBE/1.0)",
      "X-Youtube-Client-Name": "1",
      "X-Youtube-Client-Version": "2.20240101.00.00",
    },
    body: JSON.stringify({ ...YT_CTX, ...body }),
  });
  if (!res.ok) throw new Error(`YouTube API ${res.status}`);
  return res.json();
}

function thumb(videoId: string) {
  return `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
}

function parseVideos(renderers: Record<string, unknown>[]): Array<{
  id: string;
  title: string;
  channelTitle: string;
  duration: number;
  thumbnail: string;
  source: string;
}> {
  const results: ReturnType<typeof parseVideos> = [];
  for (const r of renderers) {
    const v = (r as Record<string, Record<string, unknown>>).videoRenderer;
    if (!v) continue;
    const id = v.videoId as string;
    const title =
      ((v.title as Record<string, unknown[]>)?.runs as Array<{ text: string }>)?.[0]?.text || "";
    const channelTitle =
      ((v.ownerText as Record<string, unknown[]>)?.runs as Array<{ text: string }>)?.[0]?.text ||
      ((v.shortBylineText as Record<string, unknown[]>)?.runs as Array<{ text: string }>)?.[0]?.text ||
      "";
    const durationText =
      ((v.lengthText as Record<string, string>)?.simpleText) || "";
    let duration = 0;
    if (durationText) {
      const parts = durationText.split(":").map(Number);
      if (parts.length === 2) duration = parts[0] * 60 + parts[1];
      else if (parts.length === 3) duration = parts[0] * 3600 + parts[1] * 60 + parts[2];
    }
    if (id && title) {
      results.push({ id, title, channelTitle, duration, thumbnail: thumb(id), source: "yt" });
    }
  }
  return results;
}

async function ytSearch(query: string): Promise<ReturnType<typeof parseVideos>> {
  const data = await ytPost("search", { query }) as Record<string, unknown>;
  const sections =
    (data?.contents as Record<string, unknown>)
    ?.twoColumnSearchResultsRenderer as Record<string, unknown>;
  const primary =
    (sections?.primaryContents as Record<string, unknown>)
    ?.sectionListRenderer as Record<string, unknown>;
  const contentsList = (primary?.contents as Record<string, unknown>[]) || [];
  const renderers: Record<string, unknown>[] = [];
  for (const section of contentsList) {
    const items =
      ((section as Record<string, unknown>).itemSectionRenderer as Record<string, unknown[]>)
      ?.contents || [];
    renderers.push(...(items as Record<string, unknown>[]));
  }
  return parseVideos(renderers);
}

// ── xcasper.space helpers ────────────────────────────────────────────────────

async function xcasperFetch(url: string): Promise<unknown> {
  const res = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; BLU3VIBE/1.0)" },
  });
  return res.json();
}

// ── Deezer preview helpers ────────────────────────────────────────────────────
// Deezer Public API — no auth required
// Strategy: search for title+artist → get signed CDN preview URL from track API
// The track API returns preview URLs with HDNEA tokens that work from any IP

interface DeezerTrack {
  id: number;
  title: string;
  preview: string; // signed CDN URL (with hdnea token) — audio/mpeg MP3 ~30s
  artist: { name: string };
  album: { cover_medium: string };
  duration: number;
}

async function deezerSearch(title: string, artist?: string): Promise<DeezerTrack[]> {
  const q = [title, artist].filter(Boolean).join(" ").slice(0, 120);
  const url = `https://api.deezer.com/search?q=${encodeURIComponent(q)}&limit=10&output=json`;
  const r = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; BLU3VIBE/1.0)" },
    signal: AbortSignal.timeout(6000),
  });
  if (!r.ok) return [];
  const d = await r.json() as { data?: DeezerTrack[]; error?: { message: string } };
  return d.data ?? [];
}

// Get signed preview URL from Deezer track API (the /search preview URLs aren't signed)
async function deezerSignedPreview(trackId: number): Promise<string | null> {
  try {
    const r = await fetch(`https://api.deezer.com/track/${trackId}`, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; BLU3VIBE/1.0)" },
      signal: AbortSignal.timeout(5000),
    });
    if (!r.ok) return null;
    const d = await r.json() as DeezerTrack & { error?: { message: string } };
    if ((d as { error?: { message: string } }).error) return null;
    return d.preview || null;
  } catch {
    return null;
  }
}

// Main Deezer preview resolver: search → get signed URL for best match
async function deezerPreviewUrl(title: string, artist?: string): Promise<string | null> {
  try {
    const tracks = await deezerSearch(title, artist);
    if (!tracks.length) return null;

    // Try tracks in order until we get a signed preview
    for (const track of tracks.slice(0, 3)) {
      const preview = await deezerSignedPreview(track.id);
      if (preview) return preview;
    }
    return null;
  } catch {
    return null;
  }
}

// ── iTunes preview fallback ──────────────────────────────────────────────────

async function itunesPreviewUrl(title: string, artist?: string): Promise<string | null> {
  try {
    const term = [title, artist].filter(Boolean).join(" ").slice(0, 100);
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&entity=song&limit=5`;
    const r = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0" },
      signal: AbortSignal.timeout(6000),
    });
    const d = await r.json() as { results?: Array<{ previewUrl?: string; trackName: string }> };
    return d.results?.find((s) => s.previewUrl)?.previewUrl ?? null;
  } catch {
    return null;
  }
}

// ── Audio URL cache (per videoId, 45-min TTL) ────────────────────────────────

const audioUrlCache = new Map<string, { url: string; expires: number; mimeType?: string }>();

async function getCachedAudioUrl(
  videoId: string,
  title?: string,
  artist?: string,
): Promise<{ url: string; mimeType: string } | null> {
  const cached = audioUrlCache.get(videoId);
  if (cached && cached.expires > Date.now()) {
    return { url: cached.url, mimeType: cached.mimeType ?? "audio/mpeg" };
  }

  if (!title) return null;

  // ── Strategy ─────────────────────────────────────────────────────────────
  // 1. Deezer (primary): 90M+ catalog, signed CDN URLs, audio/mpeg MP3
  // 2. iTunes (fallback): 30-sec previews, ~50M catalog
  // Both run in parallel for speed; Deezer is preferred when both succeed.

  const deezerP = deezerPreviewUrl(title, artist).catch(() => null);
  const itunesP = itunesPreviewUrl(title, artist).catch(() => null);

  // Wait for Deezer first (usually slightly slower than iTunes but far better coverage)
  const [deezerUrl, itunesUrl] = await Promise.all([deezerP, itunesP]);

  if (deezerUrl) {
    audioUrlCache.set(videoId, { url: deezerUrl, expires: Date.now() + 45 * 60 * 1000, mimeType: "audio/mpeg" });
    return { url: deezerUrl, mimeType: "audio/mpeg" };
  }

  if (itunesUrl) {
    audioUrlCache.set(videoId, { url: itunesUrl, expires: Date.now() + 30 * 60 * 1000, mimeType: "audio/mp4" });
    return { url: itunesUrl, mimeType: "audio/mp4" };
  }

  return null;
}

// ── Categories ───────────────────────────────────────────────────────────────

const CATEGORIES = [
  { id: "pop", name: "Pop", emoji: "🎤", query: "top pop hits 2025" },
  { id: "hiphop", name: "Hip-Hop", emoji: "🎧", query: "hip hop hits 2025" },
  { id: "rnb", name: "R&B", emoji: "🎶", query: "r&b soul 2025" },
  { id: "electronic", name: "Electronic", emoji: "🎛️", query: "electronic dance music EDM 2025" },
  { id: "rock", name: "Rock", emoji: "🎸", query: "rock music hits 2025" },
  { id: "jazz", name: "Jazz", emoji: "🎷", query: "best jazz music" },
  { id: "classical", name: "Classical", emoji: "🎻", query: "classical music beautiful" },
  { id: "lofi", name: "Lo-Fi", emoji: "☕", query: "lofi hip hop chill beats" },
  { id: "afrobeats", name: "Afrobeats", emoji: "🌍", query: "afrobeats hits 2025" },
  { id: "latin", name: "Latin", emoji: "💃", query: "latin hits reggaeton 2025" },
  { id: "kpop", name: "K-Pop", emoji: "✨", query: "kpop hits 2025" },
  { id: "country", name: "Country", emoji: "🤠", query: "country music hits 2025" },
];

// ── Routes ───────────────────────────────────────────────────────────────────

router.get("/music/search", async (req, res) => {
  const { q } = req.query as { q?: string };
  if (!q) {
    res.status(400).json({ success: false, error: "Query parameter 'q' is required" });
    return;
  }
  try {
    const items = await ytSearch(q);
    res.json({ success: true, query: q, items });
  } catch (err) {
    req.log.error(err, "Search failed");
    res.status(500).json({ success: false, error: "Search failed" });
  }
});

router.get("/music/trending", async (req, res) => {
  const { country: _country } = req.query as { country?: string };
  try {
    const queries = [
      "trending music hits 2025",
      "top chart songs 2025",
      "most popular songs right now",
    ];
    const q = queries[Math.floor(Math.random() * queries.length)];
    const items = await ytSearch(q);
    res.json({ success: true, items });
  } catch (err) {
    req.log.error(err, "Trending failed");
    res.status(500).json({ success: false, error: "Failed to fetch trending" });
  }
});

// ── Streaming proxy ───────────────────────────────────────────────────────────

router.get("/music/stream", async (req, res) => {
  const { videoId, title, artist } = req.query as { videoId?: string; title?: string; artist?: string };
  if (!videoId) { res.status(400).end("videoId required"); return; }

  try {
    const result = await getCachedAudioUrl(videoId, title, artist);
    if (!result) { res.status(404).json({ error: "Audio not found for this track" }); return; }

    const { url: audioUrl, mimeType } = result;

    const fetchHeaders: Record<string, string> = {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      "Accept": "audio/webm,audio/ogg,audio/wav,audio/*;q=0.9,*/*;q=0.5",
    };
    if (req.headers.range) fetchHeaders["Range"] = req.headers.range;

    const audioRes = await fetch(audioUrl, {
      headers: fetchHeaders,
      signal: AbortSignal.timeout(15000),
    });

    if (!audioRes.ok && audioRes.status !== 206) {
      // Cached URL expired or gone — evict and retry once
      audioUrlCache.delete(videoId);
      res.status(502).json({ error: `Upstream returned ${audioRes.status}` });
      return;
    }

    res.status(audioRes.status);
    // Use detected MIME type; normalize any m4a/aac variants
    const upstreamType = audioRes.headers.get("Content-Type") ?? mimeType;
    const normalizedType =
      upstreamType.includes("m4") || upstreamType.includes("aac")
        ? "audio/mp4"
        : upstreamType.startsWith("audio/")
          ? upstreamType.split(";")[0].trim()
          : mimeType;

    res.setHeader("Content-Type", normalizedType);
    res.setHeader("Accept-Ranges", "bytes");
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Cache-Control", "public, max-age=3600");

    const cl = audioRes.headers.get("Content-Length");
    if (cl) res.setHeader("Content-Length", cl);
    const cr = audioRes.headers.get("Content-Range");
    if (cr) res.setHeader("Content-Range", cr);

    if (!audioRes.body) { res.end(); return; }

    const reader = audioRes.body.getReader();
    req.on("close", () => reader.cancel().catch(() => {}));

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const ok = res.write(value);
      if (!ok) await new Promise<void>((r) => res.once("drain", r));
    }
    res.end();
  } catch (err) {
    req.log.error(err, "Stream failed");
    if (!res.headersSent) res.status(500).end();
  }
});

// Legacy JSON endpoint (kept for API client compatibility — just returns URL)
router.get("/music/download/audio", async (req, res) => {
  const { url, videoId } = req.query as { url?: string; videoId?: string };
  const ytUrl = url || (videoId ? `https://www.youtube.com/watch?v=${videoId}` : null);
  if (!ytUrl) { res.status(400).json({ success: false, error: "url or videoId required" }); return; }
  try {
    for (const ep of [`${XCASPER}/api/downloader/ytmp3`, `${XCASPER}/api/downloader/yt-dl`]) {
      try {
        const data = await xcasperFetch(`${ep}?url=${encodeURIComponent(ytUrl)}`) as Record<string, unknown>;
        if (!data.success) continue;
        const downloads = (data.data as Record<string, unknown[]>)?.downloads as Array<{ url: string; ext: string; bitrate?: number }> | undefined;
        const pick = downloads?.sort((a, b) => (b.bitrate ?? 0) - (a.bitrate ?? 0))[0];
        if (pick?.url) { res.json({ success: true, downloadUrl: pick.url }); return; }
      } catch { continue; }
    }
    res.json({ success: false, error: "No audio found" });
  } catch (err) {
    req.log.error(err, "Audio download failed");
    res.status(500).json({ success: false, error: "Audio download failed" });
  }
});

// ── Combined: resolve xcasper URL AND stream bytes in one request (no expiry gap) ──
router.get("/music/download/direct", async (req, res) => {
  const { videoId, title } = req.query as { videoId?: string; title?: string };
  if (!videoId) { res.status(400).send("videoId required"); return; }

  const ytUrl = `https://www.youtube.com/watch?v=${videoId}`;
  const safeName = ((title || videoId) + ".mp3")
    .replace(/[^\w\s.\-]/g, "")
    .replace(/\s+/g, "_")
    .slice(0, 120);

  let streamUrl: string | null = null;
  let ext = "mp3";

  // Try xcasper downloader endpoints
  for (const ep of [`${XCASPER}/api/downloader/ytmp3`, `${XCASPER}/api/downloader/yt-dl`]) {
    try {
      const data = await xcasperFetch(`${ep}?url=${encodeURIComponent(ytUrl)}`) as Record<string, unknown>;
      if (!data.success) continue;
      const downloads = (data.data as Record<string, unknown[]>)?.downloads as Array<{
        url: string; ext?: string; bitrate?: number;
      }> | undefined;
      const pick = downloads?.sort((a, b) => (b.bitrate ?? 0) - (a.bitrate ?? 0))[0];
      if (pick?.url) { streamUrl = pick.url; ext = pick.ext || "opus"; break; }
    } catch { continue; }
  }

  if (!streamUrl) { res.status(502).send("Could not get audio"); return; }

  // Immediately stream — URL is fresh, no second round-trip
  try {
    const upstream = await fetch(streamUrl, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; BLU3VIBE/1.0)" },
      signal: AbortSignal.timeout(90000),
    });

    if (!upstream.ok) { res.status(502).send(`Upstream ${upstream.status}`); return; }

    const filename = safeName.replace(/\.mp3$/, `.${ext}`);
    const ct = upstream.headers.get("Content-Type") || "audio/mpeg";
    const cl = upstream.headers.get("Content-Length");

    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.setHeader("Content-Type", ct);
    res.setHeader("Cache-Control", "no-store");
    if (cl) res.setHeader("Content-Length", cl);

    if (!upstream.body) { res.status(502).end(); return; }
    const reader = upstream.body.getReader();
    while (true) {
      const { done, value } = await reader.read();
      if (done) { res.end(); break; }
      if (!res.write(value)) await new Promise(r => res.once("drain", r));
    }
  } catch (err) {
    req.log.error(err, "Direct stream failed");
    if (!res.headersSent) res.status(500).send("Stream error");
  }
});

router.get("/music/download/video", async (req, res) => {
  const { url, videoId } = req.query as { url?: string; videoId?: string };
  const ytUrl = url || (videoId ? `https://www.youtube.com/watch?v=${videoId}` : null);
  if (!ytUrl) {
    res.status(400).json({ success: false, error: "url or videoId required" });
    return;
  }
  try {
    const data = await xcasperFetch(
      `${XCASPER}/api/downloader/ytmp4?url=${encodeURIComponent(ytUrl)}`
    ) as Record<string, unknown>;

    const downloads = (data.data as Record<string, unknown[]>)?.downloads as Array<{
      url: string; extension: string; bitrate?: number; hasAudio?: boolean; quality?: string;
    }> | undefined;

    if (!downloads?.length) {
      res.json({ success: false, error: "No video found" });
      return;
    }

    const mp4 = downloads
      .filter(d => d.hasAudio !== false && (d.extension === "mp4" || !d.extension))
      .sort((a, b) => (b.bitrate ?? 0) - (a.bitrate ?? 0));
    const pick = mp4[0] || downloads[0];
    res.json({ success: true, downloadUrl: pick.url, quality: pick.quality });
  } catch (err) {
    req.log.error(err, "Video download failed");
    res.status(500).json({ success: false, error: "Video download failed" });
  }
});

router.post("/music/identify", async (req, res) => {
  const { query, audioUrl } = req.body as { query?: string; audioUrl?: string };

  if (audioUrl) {
    try {
      const data = await xcasperFetch(
        `${XCASPER}/api/search/shazam?url=${encodeURIComponent(audioUrl)}`
      ) as Record<string, unknown>;
      if (data.success) {
        res.json({ success: true, results: [data], raw: data });
        return;
      }
    } catch {
      // fall through to text search
    }
  }

  if (!query) {
    res.status(400).json({ success: false, error: "query or audioUrl is required" });
    return;
  }
  try {
    const items = await ytSearch(query);
    res.json({ success: true, results: items });
  } catch (err) {
    req.log.error(err, "Identify failed");
    res.status(500).json({ success: false, error: "Identification failed" });
  }
});

router.get("/music/spotify/search", async (req, res) => {
  const { q } = req.query as { q?: string };
  if (!q) {
    res.status(400).json({ success: false, error: "Query parameter 'q' is required" });
    return;
  }
  try {
    const items = await ytSearch(q);
    res.json({ success: true, query: q, items });
  } catch (err) {
    req.log.error(err, "Search failed");
    res.status(500).json({ success: false, error: "Search failed" });
  }
});

router.get("/music/categories", (_req, res) => {
  res.json({ categories: CATEGORIES });
});

// Strip YouTube-specific noise from artist / title before querying lyrics APIs
function cleanArtist(raw: string): string {
  return raw
    .replace(/\s*-\s*Topic\s*$/i, '')
    .replace(/\s*VEVO\s*$/i, '')
    .replace(/\s*Official\s*$/i, '')
    .replace(/\s*Music\s*$/i, '')
    .trim();
}

function cleanTitle(raw: string): string {
  return raw
    .replace(/\s*\(Official\s*(Video|Audio|Music\s*Video|Lyric\s*Video|Visualizer)?\)\s*/gi, '')
    .replace(/\s*\[Official\s*(Video|Audio|Music\s*Video|Lyric\s*Video|Visualizer)?\]\s*/gi, '')
    .replace(/\s*\(Lyrics?\s*(Video)?\)\s*/gi, '')
    .replace(/\s*\[Lyrics?\s*(Video)?\]\s*/gi, '')
    .replace(/\s*\(Audio\)\s*/gi, '')
    .replace(/\s*\[Audio\]\s*/gi, '')
    .replace(/\s*\|\s*.*$/, '')
    .trim();
}

router.get("/music/lyrics", async (req, res) => {
  const { artist: rawArtist, title: rawTitle } = req.query as { artist?: string; title?: string };
  if (!rawArtist || !rawTitle) {
    res.status(400).json({ success: false, error: "artist and title are required" });
    return;
  }

  const artist = cleanArtist(rawArtist);
  const title = cleanTitle(rawTitle);

  // ── 1. lrclib.net — synced (LRC) + plain lyrics, no key required ──────────
  try {
    const lrclibRes = await fetch(
      `https://lrclib.net/api/get?artist_name=${encodeURIComponent(artist)}&track_name=${encodeURIComponent(title)}`,
      { headers: { "User-Agent": "BLU3VIBE/1.0 (music-app)" }, signal: AbortSignal.timeout(6000) }
    );
    if (lrclibRes.ok) {
      const data = await lrclibRes.json() as {
        instrumental?: boolean;
        plainLyrics?: string | null;
        syncedLyrics?: string | null;
      };
      if (data.instrumental) {
        res.json({ success: true, plainLyrics: null, syncedLyrics: null, instrumental: true });
        return;
      }
      if (data.plainLyrics || data.syncedLyrics) {
        res.json({
          success: true,
          plainLyrics: data.plainLyrics ?? null,
          syncedLyrics: data.syncedLyrics ?? null,
        });
        return;
      }
    }
  } catch { /* fall through to next source */ }

  // ── 2. lyrics.ovh — plain text fallback ──────────────────────────────────
  try {
    const ovhRes = await fetch(
      `https://api.lyrics.ovh/v1/${encodeURIComponent(artist)}/${encodeURIComponent(title)}`,
      { headers: { "User-Agent": "Mozilla/5.0 (compatible; BLU3VIBE/1.0)" }, signal: AbortSignal.timeout(5000) }
    );
    const data = await ovhRes.json() as Record<string, unknown>;
    if (data.lyrics) {
      res.json({ success: true, plainLyrics: data.lyrics as string, syncedLyrics: null });
      return;
    }
  } catch { /* fall through */ }

  res.json({ success: false, plainLyrics: null, syncedLyrics: null });
});

export default router;
