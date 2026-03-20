import { useState, useEffect, useCallback } from 'react';
import type { MusicTrack } from '@/hooks/use-player';

const STORAGE_KEY = 'blu3vibe_playlists_v1';

export interface Playlist {
  id: string;
  name: string;
  tracks: MusicTrack[];
  createdAt: number;
}

function load(): Playlist[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function save(playlists: Playlist[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(playlists));
  window.dispatchEvent(new CustomEvent('blu3vibe:playlists'));
}

export function usePlaylists() {
  const [playlists, setPlaylists] = useState<Playlist[]>(load);

  useEffect(() => {
    const handler = () => setPlaylists(load());
    window.addEventListener('blu3vibe:playlists', handler);
    return () => window.removeEventListener('blu3vibe:playlists', handler);
  }, []);

  const createPlaylist = useCallback((name: string): Playlist => {
    const pl: Playlist = { id: crypto.randomUUID(), name: name.trim() || 'New Playlist', tracks: [], createdAt: Date.now() };
    const next = [...load(), pl];
    save(next);
    setPlaylists(next);
    return pl;
  }, []);

  const deletePlaylist = useCallback((id: string) => {
    const next = load().filter((p) => p.id !== id);
    save(next);
    setPlaylists(next);
  }, []);

  const renamePlaylist = useCallback((id: string, name: string) => {
    const next = load().map((p) => (p.id === id ? { ...p, name: name.trim() || p.name } : p));
    save(next);
    setPlaylists(next);
  }, []);

  const addTrackToPlaylist = useCallback((playlistId: string, track: MusicTrack) => {
    const next = load().map((p) => {
      if (p.id !== playlistId) return p;
      if (p.tracks.find((t) => t.id === track.id)) return p;
      return { ...p, tracks: [...p.tracks, track] };
    });
    save(next);
    setPlaylists(next);
  }, []);

  const removeTrackFromPlaylist = useCallback((playlistId: string, trackId: string) => {
    const next = load().map((p) => {
      if (p.id !== playlistId) return p;
      return { ...p, tracks: p.tracks.filter((t) => t.id !== trackId) };
    });
    save(next);
    setPlaylists(next);
  }, []);

  const isInPlaylist = useCallback((playlistId: string, trackId: string): boolean => {
    return !!playlists.find((p) => p.id === playlistId)?.tracks.find((t) => t.id === trackId);
  }, [playlists]);

  return {
    playlists,
    createPlaylist,
    deletePlaylist,
    renamePlaylist,
    addTrackToPlaylist,
    removeTrackFromPlaylist,
    isInPlaylist,
  };
}
