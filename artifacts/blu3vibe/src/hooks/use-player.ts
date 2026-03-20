import { create } from 'zustand';
import Hls from 'hls.js';
import { downloadAudio, type MusicTrack } from '@workspace/api-client-react';

export type { MusicTrack };

// Module-level singletons — created once, persist across re-renders
const audio = new Audio();
audio.crossOrigin = 'anonymous';

let hlsInstance: Hls | null = null;

function destroyHls() {
  if (hlsInstance) {
    hlsInstance.destroy();
    hlsInstance = null;
  }
}

function attachStream(url: string) {
  destroyHls();

  if (Hls.isSupported()) {
    hlsInstance = new Hls({ enableWorker: true });
    hlsInstance.loadSource(url);
    hlsInstance.attachMedia(audio);
    // Don't call audio.play() here — it's already playing (muted)
    // Just unmute and let the stream load in
    hlsInstance.on(Hls.Events.MANIFEST_PARSED, () => {
      audio.muted = false;
    });
    hlsInstance.on(Hls.Events.ERROR, (_e, data) => {
      if (data.fatal) {
        audio.muted = false; // unmute anyway so user knows something happened
      }
    });
  } else if (audio.canPlayType('application/vnd.apple.mpegurl')) {
    // Safari native HLS
    audio.src = url;
    audio.muted = false;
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

  // Actions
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
    set({
      currentTrack: track,
      isLoading: true,
      isPlaying: true,
      progress: 0,
      error: null,
      ...(queue ? { queue } : {}),
    });

    // *** CRITICAL: call audio.play() synchronously within the user-gesture stack ***
    // Play muted so the browser allows it even under autoplay restrictions.
    // Once the HLS stream loads, we unmute.
    audio.muted = true;
    audio.src = ''; // clear any previous native src

    try {
      await audio.play();
    } catch {
      // Some browsers still refuse; try again silently
    }

    // Now fetch the real stream URL asynchronously (gesture no longer needed)
    try {
      const res = await downloadAudio({
        url: `https://www.youtube.com/watch?v=${track.id}`,
      });

      if (res.success && res.downloadUrl) {
        attachStream(res.downloadUrl);
        set({ isLoading: false });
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
    const idx = queue.findIndex(t => t.id === currentTrack.id);
    if (idx < queue.length - 1) playTrack(queue[idx + 1]);
    else playTrack(queue[0]);
  },

  prev: () => {
    const { currentTrack, queue, playTrack } = get();
    if (!currentTrack || queue.length === 0) return;
    const idx = queue.findIndex(t => t.id === currentTrack.id);
    if (idx > 0) playTrack(queue[idx - 1]);
    else playTrack(queue[queue.length - 1]);
  },

  setVolume: (volume) => {
    audio.volume = volume;
    set({ volume });
  },

  setProgress: (progress) => set({ progress }),
  setDuration: (duration) => set({ duration }),
  addToQueue: (track) => set(state => ({ queue: [...state.queue, track] })),
}));

// Export audio element so PlayerBar can attach event listeners
export { audio };
