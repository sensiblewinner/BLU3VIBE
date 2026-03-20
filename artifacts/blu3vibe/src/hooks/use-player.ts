import { create } from 'zustand';
import { type MusicTrack } from '@workspace/api-client-react';

export type { MusicTrack };

// Tiny silent WAV — valid audio that plays instantly, used to unlock autoplay
const SILENCE =
  'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=';

function streamUrl(videoId: string, title?: string, artist?: string) {
  const params = new URLSearchParams({ videoId });
  if (title) params.set('title', title);
  if (artist) params.set('artist', artist);
  return `/api/music/stream?${params.toString()}`;
}

// Module-level singleton audio element
const audio = new Audio();
audio.preload = 'auto';

// Whether the browser's autoplay gate has been unlocked
let autoplayUnlocked = false;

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

    set({
      currentTrack: track,
      isLoading: true,
      isPlaying: false,
      progress: 0,
      duration: 0,
      error: null,
      ...(queue ? { queue } : {}),
    });

    audio.volume = get().volume;

    // ── STRATEGY ──────────────────────────────────────────────────────────
    // The browser's autoplay policy requires audio.play() to be called
    // WITHIN the user gesture activation (the click event call stack).
    // Calling play() from inside a 'canplay' event breaks this because the
    // event fires in the browser's event loop, outside the original gesture.
    //
    // Fix: call audio.play() SYNCHRONOUSLY before any await, then handle
    // the returned promise. The browser sees the call happened within the
    // gesture context even if the promise resolves later.
    // ─────────────────────────────────────────────────────────────────────

    const src = streamUrl(track.id, track.title, track.channelTitle);

    // First time: unlock autoplay by playing a silent clip, THEN immediately
    // switch to the real track — all within the synchronous gesture context.
    if (!autoplayUnlocked) {
      audio.src = SILENCE;
      try {
        await audio.play();
        autoplayUnlocked = true;
      } catch {
        // Gate already open, or will be opened by the next play() call
      }
      audio.pause();
    }

    // Set the real source and call play() immediately (still within gesture)
    audio.src = src;
    audio.load();

    const playPromise = audio.play();

    playPromise
      .then(() => {
        console.log('[BLU3VIBE] Playback started:', track.title);
        autoplayUnlocked = true;
        set({ isLoading: false, isPlaying: true, error: null });
      })
      .catch((err: DOMException) => {
        if (err?.name === 'AbortError') {
          // Benign: a new play() call superseded this one — do nothing.
          return;
        }
        if (err?.name === 'NotAllowedError') {
          // Autoplay still blocked even after our unlock attempt.
          // Leave the track loaded but paused so the user can tap ▶.
          console.warn('[BLU3VIBE] Autoplay blocked — tap ▶ to play');
          set({ isLoading: false, isPlaying: false, error: null });
          return;
        }
        // NotSupportedError or network error
        console.error('[BLU3VIBE] play() error:', err?.name, err?.message);
        set({ isLoading: false, isPlaying: false, error: 'Could not load audio' });
      });
  },

  pause: () => {
    audio.pause();
    set({ isPlaying: false });
  },

  resume: () => {
    set({ isPlaying: true });
    audio.play().catch((err) => {
      console.warn('[BLU3VIBE] resume rejected:', err?.name);
      if (err?.name !== 'AbortError') {
        set({ isPlaying: false });
      }
    });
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
