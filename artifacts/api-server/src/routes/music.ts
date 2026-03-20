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

// Try ytmp3 first, then fall back through yt-dl2…yt-dl5, then yt-dl
const AUDIO_ENDPOINTS = [
  `${XCASPER}/api/downloader/ytmp3`,
  `${XCASPER}/api/downloader/yt-dl2`,
  `${XCASPER}/api/downloader/yt-dl3`,
  `${XCASPER}/api/downloader/yt-dl4`,
  `${XCASPER}/api/downloader/yt-dl5`,
  `${XCASPER}/api/downloader/yt-dl`,
];

interface AudioResult {
  success: boolean;
  downloadUrl?: string;
  title?: string;
  thumbnail?: string;
  duration?: number;
}

async function getAudioUrl(ytUrl: string): Promise<AudioResult> {
  for (const endpoint of AUDIO_ENDPOINTS) {
    try {
      const data = await xcasperFetch(`${endpoint}?url=${encodeURIComponent(ytUrl)}`) as Record<string, unknown>;
      if (!data.success) continue;

      // ytmp3 / yt-dl2..5 response shape: { data: { downloads: [{ url, ext, bitrate }] } }
      const downloads = (data.data as Record<string, unknown[]>)?.downloads as Array<{
        url: string; ext: string; bitrate?: number; quality?: string; type?: string;
      }> | undefined;

      if (downloads?.length) {
        // Prefer m4a > opus > any audio — pick highest bitrate
        const audio = downloads
          .filter(d => !d.type || d.type === "audio" || d.ext === "m4a" || d.ext === "opus" || d.ext === "mp3")
          .sort((a, b) => (b.bitrate ?? 0) - (a.bitrate ?? 0));
        const pick = audio[0] || downloads[0];
        if (pick?.url) {
          return {
            success: true,
            downloadUrl: pick.url,
            title: (data.data as Record<string, unknown>)?.title as string,
            thumbnail: (data.data as Record<string, unknown>)?.thumbnail as string,
            duration: (data.data as Record<string, unknown>)?.duration as number,
          };
        }
      }

      // yt-dl response shape: { medias: [{ type, ext, url }] }
      const medias = data.medias as Array<{
        url: string; ext: string; type: string; label?: string;
      }> | undefined;
      if (medias?.length) {
        const audio = medias.filter(m => m.type !== "video" || m.ext === "m4a" || m.ext === "opus");
        const pick = audio[0] || medias[0];
        if (pick?.url) {
          return {
            success: true,
            downloadUrl: pick.url,
            title: data.title as string,
            thumbnail: data.thumbnail as string,
            duration: data.duration as number,
          };
        }
      }
    } catch {
      // try next endpoint
    }
  }
  return { success: false };
}

// ── Audio URL cache (per videoId, 45-min TTL) ────────────────────────────────

const audioUrlCache = new Map<string, { url: string; expires: number }>();

// Probe a URL: returns true if it serves audio bytes (not a 4xx/5xx error)
async function probeUrl(url: string): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const r = await fetch(url, {
      method: "GET",
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; BLU3VIBE/1.0)",
        "Range": "bytes=0-1023",
      },
      signal: controller.signal,
    });
    clearTimeout(timer);
    // Drain body to avoid connection leaks
    await r.body?.cancel();
    return r.status === 200 || r.status === 206;
  } catch {
    return false;
  }
}

// Search iTunes for a song by title+artist and return its 30-second preview URL
async function itunesPreviewUrl(title: string, artist?: string): Promise<string | null> {
  try {
    const term = [title, artist].filter(Boolean).join(" ").slice(0, 100);
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&entity=song&limit=5`;
    const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
    const d = await r.json() as { results?: Array<{ previewUrl?: string; trackName: string }> };
    return d.results?.find((s) => s.previewUrl)?.previewUrl ?? null;
  } catch {
    return null;
  }
}

async function getCachedAudioUrl(videoId: string, title?: string, artist?: string): Promise<string | null> {
  const cached = audioUrlCache.get(videoId);
  if (cached && cached.expires > Date.now()) return cached.url;

  // ── Run xcasper and iTunes in parallel ──────────────────────────────────
  // iTunes resolves in ~500ms (always works, 30-sec preview)
  // xcasper probe takes ~7s and is currently returning 403 on all URLs
  // Strategy: return iTunes immediately, let xcasper run in background to
  // potentially upgrade the cache to a full song for future requests.

  const xcasperP = getAudioUrl(`https://www.youtube.com/watch?v=${videoId}`)
    .then(async (r) => {
      if (!r.success || !r.downloadUrl) return null;
      const works = await probeUrl(r.downloadUrl);
      return works ? r.downloadUrl : null;
    })
    .catch(() => null);

  const itunesP = title
    ? itunesPreviewUrl(title, artist).catch(() => null)
    : Promise.resolve<string | null>(null);

  // Wait for iTunes first (fast path)
  const itunesUrl = await itunesP;
  if (itunesUrl) {
    audioUrlCache.set(videoId, { url: itunesUrl, expires: Date.now() + 30 * 60 * 1000 });
    // Background: if xcasper eventually works, upgrade the cache
    xcasperP.then((url) => {
      if (url) audioUrlCache.set(videoId, { url, expires: Date.now() + 45 * 60 * 1000 });
    });
    return itunesUrl;
  }

  // iTunes failed — fall back to xcasper (wait for it)
  const xcasperUrl = await xcasperP;
  if (xcasperUrl) {
    audioUrlCache.set(videoId, { url: xcasperUrl, expires: Date.now() + 45 * 60 * 1000 });
    return xcasperUrl;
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
    // Use YouTube search for trending music discovery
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

// ── Streaming proxy — pipes audio to browser so src can be set synchronously ──

router.get("/music/stream", async (req, res) => {
  const { videoId, title, artist } = req.query as { videoId?: string; title?: string; artist?: string };
  if (!videoId) { res.status(400).end("videoId required"); return; }

  try {
    const audioUrl = await getCachedAudioUrl(videoId, title, artist);
    if (!audioUrl) { res.status(404).json({ error: "Audio not found" }); return; }

    const fetchHeaders: Record<string, string> = {
      "User-Agent": "Mozilla/5.0 (compatible; BLU3VIBE/1.0)",
    };
    if (req.headers.range) fetchHeaders["Range"] = req.headers.range;

    const audioRes = await fetch(audioUrl, { headers: fetchHeaders });

    // Forward status (206 for range, 200 for full)
    res.status(audioRes.status);
    // Normalize iTunes-specific MIME types to standard audio/mp4 for browser compatibility
    const upstreamType = audioRes.headers.get("Content-Type") ?? "audio/mpeg";
    const normalizedType = upstreamType.includes("m4") || upstreamType.includes("aac")
      ? "audio/mp4"
      : upstreamType;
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

router.get("/music/download/audio", async (req, res) => {
  const { url, videoId } = req.query as { url?: string; videoId?: string };
  const ytUrl = url || (videoId ? `https://www.youtube.com/watch?v=${videoId}` : null);
  if (!ytUrl) {
    res.status(400).json({ success: false, error: "url or videoId required" });
    return;
  }
  try {
    const result = await getAudioUrl(ytUrl);
    res.json(result);
  } catch (err) {
    req.log.error(err, "Audio download failed");
    res.status(500).json({ success: false, error: "Audio download failed" });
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

    // Prefer highest bitrate mp4 with audio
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

  // If an audio URL is provided, use the Shazam-like recognition API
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

  // Text-based fallback: search YouTube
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

router.get("/music/lyrics", async (req, res) => {
  const { artist, title } = req.query as { artist?: string; title?: string };
  if (!artist || !title) {
    res.status(400).json({ success: false, error: "artist and title are required" });
    return;
  }
  try {
    const lyricsRes = await fetch(
      `https://api.lyrics.ovh/v1/${encodeURIComponent(artist)}/${encodeURIComponent(title)}`,
      { headers: { "User-Agent": "Mozilla/5.0 (compatible; BLU3VIBE/1.0)" } }
    );
    const data = await lyricsRes.json() as Record<string, unknown>;
    if (data.lyrics) {
      res.json({ success: true, lyrics: data.lyrics });
    } else {
      res.json({ success: false, lyrics: null });
    }
  } catch {
    res.json({ success: false, lyrics: null });
  }
});

export default router;
