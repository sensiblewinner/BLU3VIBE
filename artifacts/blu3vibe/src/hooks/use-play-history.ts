import { useState, useEffect, useCallback } from 'react';
import type { MusicTrack } from '@workspace/api-client-react';

const RECENT_KEY = 'blu3vibe_recent_v2';
const COUNTS_KEY = 'blu3vibe_play_counts_v2';
const MAX_RECENT = 60;

// ── Helpers (used outside React too, e.g. from the player store) ─────────────

export function getRecentlyPlayed(): MusicTrack[] {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]');
  } catch {
    return [];
  }
}

export function getPlayCounts(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(COUNTS_KEY) ?? '{}');
  } catch {
    return {};
  }
}

export function recordPlay(track: MusicTrack) {
  // Recently played: deduplicated, newest first
  const recent = getRecentlyPlayed().filter((t) => t.id !== track.id);
  recent.unshift(track);
  localStorage.setItem(RECENT_KEY, JSON.stringify(recent.slice(0, MAX_RECENT)));

  // Play counts
  const counts = getPlayCounts();
  counts[track.id] = (counts[track.id] ?? 0) + 1;
  localStorage.setItem(COUNTS_KEY, JSON.stringify(counts));

  // Notify listeners on this tab
  window.dispatchEvent(new Event('blu3vibe:history'));
}

export function getMostPlayed(limit = 9): MusicTrack[] {
  const recent = getRecentlyPlayed();
  const counts = getPlayCounts();
  return [...recent]
    .sort((a, b) => (counts[b.id] ?? 0) - (counts[a.id] ?? 0))
    .slice(0, limit);
}

// ── React hook ────────────────────────────────────────────────────────────────

export function usePlayHistory() {
  const [recentlyPlayed, setRecentlyPlayed] = useState<MusicTrack[]>([]);
  const [mostPlayed, setMostPlayed] = useState<MusicTrack[]>([]);

  const reload = useCallback(() => {
    setRecentlyPlayed(getRecentlyPlayed().slice(0, 20));
    setMostPlayed(getMostPlayed(9));
  }, []);

  useEffect(() => {
    reload();
    window.addEventListener('blu3vibe:history', reload);
    return () => window.removeEventListener('blu3vibe:history', reload);
  }, [reload]);

  return { recentlyPlayed, mostPlayed };
}
