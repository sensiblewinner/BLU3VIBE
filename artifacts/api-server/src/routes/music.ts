import { Router, type IRouter } from "express";

const router: IRouter = Router();

const BASE_URL = "https://apis.xwolf.space";

async function fetchExternal(url: string): Promise<unknown> {
  const res = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0 (compatible; BLU3VIBE/1.0)",
    },
  });
  return res.json();
}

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
  { id: "reggae", name: "Reggae", emoji: "🌴", query: "reggae music hits" },
  { id: "gospel", name: "Gospel", emoji: "🙏", query: "gospel music praise worship" },
  { id: "dance", name: "Dance", emoji: "🕺", query: "dance club music 2025" },
];

router.get("/music/search", async (req, res) => {
  const { q } = req.query as { q?: string };
  if (!q) {
    res.status(400).json({ success: false, error: "Query parameter 'q' is required" });
    return;
  }
  try {
    const data = await fetchExternal(`${BASE_URL}/api/search?q=${encodeURIComponent(q)}`);
    const result = data as Record<string, unknown>;
    const items = ((result.items as Array<Record<string, unknown>>) || []).map((item) => ({
      id: item.id,
      title: item.title,
      channelTitle: item.channelTitle,
      duration: item.duration,
      size: item.size,
      thumbnail: `https://img.youtube.com/vi/${item.id}/hqdefault.jpg`,
      source: item.source || "yt",
    }));
    res.json({ success: true, query: q, items });
  } catch (err) {
    req.log.error(err, "Search failed");
    res.status(500).json({ success: false, error: "Search failed" });
  }
});

router.get("/music/trending", async (req, res) => {
  const { country } = req.query as { country?: string };
  try {
    const data = await fetchExternal(`${BASE_URL}/api/trending${country ? `?country=${country}` : ""}`);
    const result = data as Record<string, unknown>;
    const items = ((result.items as Array<Record<string, unknown>>) || []).map((item) => ({
      id: item.id,
      title: item.title,
      channelTitle: item.channelTitle,
      duration: item.duration,
      size: item.size,
      thumbnail: `https://img.youtube.com/vi/${item.id}/hqdefault.jpg`,
      source: item.source || "yt",
    }));
    res.json({ success: true, items });
  } catch (err) {
    req.log.error(err, "Trending failed");
    res.status(500).json({ success: false, error: "Failed to fetch trending" });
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
    const data = await fetchExternal(`${BASE_URL}/download/mp3?url=${encodeURIComponent(ytUrl)}`);
    res.json(data);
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
    const data = await fetchExternal(`${BASE_URL}/download/mp4?url=${encodeURIComponent(ytUrl)}`);
    res.json(data);
  } catch (err) {
    req.log.error(err, "Video download failed");
    res.status(500).json({ success: false, error: "Video download failed" });
  }
});

router.post("/music/identify", async (req, res) => {
  const { query } = req.body as { query?: string };
  if (!query) {
    res.status(400).json({ success: false, error: "query is required" });
    return;
  }
  try {
    const data = await fetchExternal(`${BASE_URL}/api/search?q=${encodeURIComponent(query)}`);
    const result = data as Record<string, unknown>;
    const items = ((result.items as Array<Record<string, unknown>>) || []).map((item) => ({
      id: item.id,
      title: item.title,
      channelTitle: item.channelTitle,
      duration: item.duration,
      size: item.size,
      thumbnail: `https://img.youtube.com/vi/${item.id}/hqdefault.jpg`,
      source: item.source || "yt",
    }));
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
    const data = await fetchExternal(`${BASE_URL}/api/search?q=${encodeURIComponent(q + " spotify")}`);
    const result = data as Record<string, unknown>;
    const items = ((result.items as Array<Record<string, unknown>>) || []).map((item) => ({
      id: item.id,
      title: item.title,
      channelTitle: item.channelTitle,
      duration: item.duration,
      size: item.size,
      thumbnail: `https://img.youtube.com/vi/${item.id}/hqdefault.jpg`,
      source: item.source || "yt",
    }));
    res.json({ success: true, query: q, items });
  } catch (err) {
    req.log.error(err, "Spotify search failed");
    res.status(500).json({ success: false, error: "Spotify search failed" });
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
