import { create } from 'zustand';
import { type MusicTrack } from '@workspace/api-client-react';

export type { MusicTrack };

// ── YouTube IFrame Player types ───────────────────────────────────────────────

interface YTPlayerOptions {
  height?: number | string;
  width?: number | string;
  videoId?: string;
  playerVars?: Record<string, unknown>;
  events?: {
    onReady?: (e: { target: YTPlayer }) => void;
    onStateChange?: (e: { data: number }) => void;
    onError?: (e: { data: number }) => void;
  };
}

interface YTPlayer {
  loadVideoById(videoId: string, startSeconds?: number): void;
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  setVolume(volume: number): void;
  getVolume(): number;
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
  destroy(): void;
}

declare global {
  interface Window {
    YT?: {
      Player: new (element: string | HTMLElement, options: YTPlayerOptions) => YTPlayer;
      PlayerState: { UNSTARTED: -1; ENDED: 0; PLAYING: 1; PAUSED: 2; BUFFERING: 3; CUED: 5 };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

// ── Singleton YT player ───────────────────────────────────────────────────────

let ytPlayer: YTPlayer | null = null;
let ytReady = false;
let ytReadyCallbacks: Array<() => void> = [];
let progressInterval: ReturnType<typeof setInterval> | null = null;

function onYTReady() {
  ytReady = true;
  ytReadyCallbacks.forEach((fn) => fn());
  ytReadyCallbacks = [];
}

// Called when the YT IFrame API script finishes loading
window.onYouTubeIframeAPIReady = () => {
  const container = document.getElementById('yt-player-container');
  if (!container || !window.YT) return;

  const inner = document.createElement('div');
  inner.id = 'yt-player';
  container.appendChild(inner);

  ytPlayer = new window.YT.Player('yt-player', {
    height: 1,
    width: 1,
    playerVars: {
      autoplay: 0,
      controls: 0,
      disablekb: 1,
      fs: 0,
      iv_load_policy: 3,
      modestbranding: 1,
      playsinline: 1,
      rel: 0,
    },
    events: {
      onReady: () => onYTReady(),
      onStateChange: (e) => handleYTStateChange(e.data),
      onError: (e) => {
        console.error('[BLU3VIBE] YT player error:', e.data);
        usePlayerStore.setState({ isLoading: false, isPlaying: false, error: 'Video unavailable' });
      },
    },
  });
};

// YT.PlayerState constants
const YT_PLAYING = 1;
const YT_PAUSED = 2;
const YT_ENDED = 0;
const YT_BUFFERING = 3;

function handleYTStateChange(state: number) {
  const store = usePlayerStore.getState();

  if (state === YT_PLAYING) {
    usePlayerStore.setState({ isPlaying: true, isLoading: false, error: null });
    startProgressPolling();
  } else if (state === YT_PAUSED) {
    usePlayerStore.setState({ isPlaying: false, isLoading: false });
    stopProgressPolling();
  } else if (state === YT_ENDED) {
    stopProgressPolling();
    usePlayerStore.setState({ isPlaying: false, progress: 0 });
    store.next();
  } else if (state === YT_BUFFERING) {
    usePlayerStore.setState({ isLoading: true });
  }
}

function startProgressPolling() {
  stopProgressPolling();
  progressInterval = setInterval(() => {
    if (!ytPlayer) return;
    try {
      const ct = ytPlayer.getCurrentTime();
      const dur = ytPlayer.getDuration();
      usePlayerStore.setState({
        progress: isFinite(ct) ? ct : 0,
        duration: isFinite(dur) && dur > 0 ? dur : 0,
      });
    } catch {
      // player may not be ready
    }
  }, 500);
}

function stopProgressPolling() {
  if (progressInterval !== null) {
    clearInterval(progressInterval);
    progressInterval = null;
  }
}

function waitForYT(fn: () => void) {
  if (ytReady && ytPlayer) {
    fn();
  } else {
    ytReadyCallbacks.push(fn);
  }
}

// ── Player Store ──────────────────────────────────────────────────────────────

interface PlayerState {
  currentTrack: MusicTrack | null;
  queue: MusicTrack[];
  isPlaying: boolean;
  isLoading: boolean;
  volume: number;
  progress: number;
  duration: number;
  error: string | null;

  playTrack: (track: MusicTrack, queue?: MusicTrack[]) => void;
  pause: () => void;
  resume: () => void;
  next: () => void;
  prev: () => void;
  seek: (seconds: number) => void;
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

  playTrack: (track, queue) => {
    stopProgressPolling();

    set({
      currentTrack: track,
      isLoading: true,
      isPlaying: false,
      progress: 0,
      duration: 0,
      error: null,
      ...(queue ? { queue } : {}),
    });

    waitForYT(() => {
      if (!ytPlayer) return;
      const vol = Math.round(get().volume * 100);
      ytPlayer.setVolume(vol);
      ytPlayer.loadVideoById(track.id, 0);
    });
  },

  pause: () => {
    ytPlayer?.pauseVideo();
    set({ isPlaying: false });
  },

  resume: () => {
    ytPlayer?.playVideo();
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
    if (ytPlayer && ytPlayer.getCurrentTime() > 3) {
      ytPlayer.seekTo(0, true);
      return;
    }
    const idx = queue.findIndex((t) => t.id === currentTrack.id);
    if (idx > 0) playTrack(queue[idx - 1]);
    else playTrack(queue[queue.length - 1]);
  },

  seek: (seconds) => {
    ytPlayer?.seekTo(seconds, true);
    set({ progress: seconds });
  },

  setVolume: (volume) => {
    ytPlayer?.setVolume(Math.round(volume * 100));
    set({ volume });
  },

  setProgress: (progress) => set({ progress }),
  setDuration: (duration) => set({ duration }),
  addToQueue: (track) => set((state) => ({ queue: [...state.queue, track] })),
}));
