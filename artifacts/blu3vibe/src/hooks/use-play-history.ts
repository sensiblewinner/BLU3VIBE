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

function getSavedTracks(): MusicTrack[] {
  try {
    return JSON.parse(localStorage.getItem('blu3vibe_saved') ?? '[]');
  } catch {
    return [];
  }
}

// Builds a deduped list: liked tracks first, then most-played, then recent
export function getSpeedDialSuggestions(limit = 9): MusicTrack[] {
  const saved = getSavedTracks();
  const recent = getRecentlyPlayed();
  const counts = getPlayCounts();
  const mostPlayed = [...recent].sort((a, b) => (counts[b.id] ?? 0) - (counts[a.id] ?? 0));

  const seen = new Set<string>();
  const result: MusicTrack[] = [];

  const add = (track: MusicTrack) => {
    if (!seen.has(track.id) && result.length < limit) {
      seen.add(track.id);
      result.push(track);
    }
  };

  saved.forEach(add);
  mostPlayed.forEach(add);
  recent.forEach(add);

  return result;
}

// ── React hook ────────────────────────────────────────────────────────────────

export function usePlayHistory() {
  const [recentlyPlayed, setRecentlyPlayed] = useState<MusicTrack[]>([]);
  const [mostPlayed, setMostPlayed] = useState<MusicTrack[]>([]);
  const [speedDialSuggestions, setSpeedDialSuggestions] = useState<MusicTrack[]>([]);

  const reload = useCallback(() => {
    setRecentlyPlayed(getRecentlyPlayed().slice(0, 20));
    setMostPlayed(getMostPlayed(9));
    setSpeedDialSuggestions(getSpeedDialSuggestions(9));
  }, []);

  useEffect(() => {
    reload();
    window.addEventListener('blu3vibe:history', reload);
    window.addEventListener('blu3vibe:library', reload);
    return () => {
      window.removeEventListener('blu3vibe:history', reload);
      window.removeEventListener('blu3vibe:library', reload);
    };
  }, [reload]);

  return { recentlyPlayed, mostPlayed, speedDialSuggestions };
}
