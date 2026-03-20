import { create } from 'zustand';
import Hls from 'hls.js';
import { downloadAudio, type MusicTrack } from '@workspace/api-client-react';

export type { MusicTrack };

// Tiny silent WAV — valid audio that plays instantly, used to unlock autoplay
const SILENCE =
  'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=';

// Module-level singletons
const audio = new Audio();
// Do NOT set crossOrigin — it can block HLS segment fetches if CORS headers are missing

let hlsInstance: Hls | null = null;

function destroyHls() {
  if (hlsInstance) {
    hlsInstance.destroy();
    hlsInstance = null;
  }
}

function isHlsUrl(url: string) {
  return url.includes('.m3u8') || url.includes('manifest');
}

function attachStream(url: string, volume: number) {
  destroyHls();

  if (isHlsUrl(url) && Hls.isSupported()) {
    // HLS stream (legacy)
    hlsInstance = new Hls({ enableWorker: false });
    hlsInstance.loadSource(url);
    hlsInstance.attachMedia(audio);
    hlsInstance.on(Hls.Events.MANIFEST_PARSED, () => {
      audio.volume = volume;
      audio.play().catch((err) => {
        console.warn('[BLU3VIBE] audio.play() rejected after HLS load:', err);
        usePlayerStore.setState({ isPlaying: false, error: 'Playback blocked — tap play to start' });
      });
    });
    hlsInstance.on(Hls.Events.ERROR, (_e, data) => {
      if (data.fatal) {
        console.error('[BLU3VIBE] HLS fatal error:', data.type, data.details);
        usePlayerStore.setState({ isLoading: false, isPlaying: false, error: 'Stream error' });
      }
    });
  } else {
    // Direct audio URL (m4a, opus, mp3 via proxy)
    audio.src = url;
    audio.volume = volume;
    usePlayerStore.setState({ isLoading: false, isPlaying: true });
    audio.play().catch((err) => {
      console.warn('[BLU3VIBE] Direct audio play() rejected:', err);
      usePlayerStore.setState({ isPlaying: false, error: 'Playback blocked — tap play to start' });
    });
  }
}

interface PlayerState {
  currentTrack: MusicTrack | null;
  queue: MusicTrack[];
  isPlaying: boolean;
  isLoading: boolean;
  volume: number;
  progress: number;
  duration: number;
  error: string | null;

  playTrack: (track: MusicTrack, queue?: MusicTrack[]) => Promise<void>;
  pause: () => void;
  resume: () => void;
  next: () => void;
  prev: () => void;
  setVolume: (v: number) => void;
  setProgress: (p: number) => void;
  setDuration: (d: number) => void;
  addToQueue: (track: MusicTrack) => void;
}

export const usePlayerStore = create<PlayerState>((set, get) => ({
  currentTrack: null,
  queue: [],
  isPlaying: false,
  isLoading: false,
  volume: 1,
  progress: 0,
  duration: 0,
  error: null,

  playTrack: async (track, queue) => {
    audio.pause();
    destroyHls();

    set({
      currentTrack: track,
      isLoading: true,
      isPlaying: false,
      progress: 0,
      error: null,
      ...(queue ? { queue } : {}),
    });

    // ────────────────────────────────────────────────────────────────────
    // AUTOPLAY UNLOCK — must happen synchronously within the user-gesture
    // call stack (before any await). Playing a tiny silent audio grants
    // the browser permission for all future audio.play() calls on this
    // element, even after async gaps.
    // ────────────────────────────────────────────────────────────────────
    audio.src = SILENCE;
    audio.muted = false;
    audio.volume = get().volume;
    try {
      await audio.play();
      audio.pause();
    } catch {
      // Browser already unlocked or user gesture already consumed — continue
    }

    try {
      const res = await downloadAudio({
        url: `https://www.youtube.com/watch?v=${track.id}`,
      });

      if (res.success && res.downloadUrl) {
        attachStream(res.downloadUrl, get().volume);
        set({ isLoading: false, isPlaying: true });
      } else {
        set({ isLoading: false, isPlaying: false, error: 'Could not load stream' });
      }
    } catch {
      set({ isLoading: false, isPlaying: false, error: 'Playback error' });
    }
  },

  pause: () => {
    audio.pause();
    set({ isPlaying: false });
  },

  resume: () => {
    audio.play().catch(() => {});
    set({ isPlaying: true });
  },

  next: () => {
    const { currentTrack, queue, playTrack } = get();
    if (!currentTrack || queue.length === 0) return;
    const idx = queue.findIndex((t) => t.id === currentTrack.id);
    if (idx < queue.length - 1) playTrack(queue[idx + 1]);
    else playTrack(queue[0]);
  },

  prev: () => {
    const { currentTrack, queue, playTrack } = get();
    if (!currentTrack || queue.length === 0) return;
    // If more than 3s in, restart; otherwise go to previous
    if (audio.currentTime > 3) {
      audio.currentTime = 0;
      return;
    }
    const idx = queue.findIndex((t) => t.id === currentTrack.id);
    if (idx > 0) playTrack(queue[idx - 1]);
    else playTrack(queue[queue.length - 1]);
  },

  setVolume: (volume) => {
    audio.volume = volume;
    set({ volume });
  },

  setProgress: (progress) => set({ progress }),
  setDuration: (duration) => set({ duration }),
  addToQueue: (track) => set((state) => ({ queue: [...state.queue, track] })),
}));

export { audio };
