import { create } from 'zustand';
import Hls from 'hls.js';
import { downloadAudio, type MusicTrack } from '@workspace/api-client-react';

export type { MusicTrack };

// Module-level singletons — created once, persist across re-renders
const audio = new Audio();
audio.crossOrigin = 'anonymous';

let hlsInstance: Hls | null = null;
let audioCtx: AudioContext | null = null;

function unlockAudioContext() {
  // Create/resume an AudioContext synchronously within the user gesture.
  // This is the reliable way to satisfy browser autoplay policies.
  try {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      // Connect the audio element to this context so it shares the same unlocked context
      const source = audioCtx.createMediaElementSource(audio);
      source.connect(audioCtx.destination);
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
  } catch {
    // AudioContext may not be available in all environments
  }
}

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

    hlsInstance.on(Hls.Events.MANIFEST_PARSED, () => {
      // Audio context is already unlocked from the user gesture — safe to play now
      audio.play().catch(() => {});
    });

    hlsInstance.on(Hls.Events.ERROR, (_e, data) => {
      if (data.fatal) {
        usePlayerStore.setState({ isLoading: false, isPlaying: false, error: 'Stream error' });
      }
    });
  } else if (audio.canPlayType('application/vnd.apple.mpegurl')) {
    // Safari native HLS
    audio.src = url;
    audio.play().catch(() => {});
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
    // Stop any currently playing audio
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

    // *** UNLOCK AUDIO CONTEXT synchronously within the user-gesture call stack ***
    // This must happen before any await — AudioContext.resume() called here
    // grants permission for subsequent audio.play() calls even after async gaps.
    unlockAudioContext();

    try {
      const res = await downloadAudio({
        url: `https://www.youtube.com/watch?v=${track.id}`,
      });

      if (res.success && res.downloadUrl) {
        // attachStream calls audio.play() inside MANIFEST_PARSED
        // The AudioContext is already unlocked, so this will work
        attachStream(res.downloadUrl);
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
    if (audioCtx?.state === 'suspended') audioCtx.resume();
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

export { audio };
