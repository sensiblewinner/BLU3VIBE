import { create } from 'zustand';
import { type MusicTrack } from '@workspace/api-client-react';
import { recordPlay } from '@/hooks/use-play-history';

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
      Player: new (element: HTMLElement, options: YTPlayerOptions) => YTPlayer;
      PlayerState: { UNSTARTED: -1; ENDED: 0; PLAYING: 1; PAUSED: 2; BUFFERING: 3; CUED: 5 };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

// YT.PlayerState constants
const YT_PLAYING  = 1;
const YT_PAUSED   = 2;
const YT_ENDED    = 0;
const YT_BUFFERING = 3;

// ── Singleton YT player ───────────────────────────────────────────────────────

let lastRecordedId: string | null = null; // deduplicate recordPlay across resume events

let ytPlayer: YTPlayer | null = null;
let ytReady = false;
let ytInitStarted = false;
let ytReadyCallbacks: Array<() => void> = [];
let progressInterval: ReturnType<typeof setInterval> | null = null;

function initYTPlayer() {
  if (ytInitStarted) return;
  if (!window.YT?.Player) return;

  const container = document.getElementById('yt-player-container');
  if (!container) return;

  ytInitStarted = true;

  // Clean up any previous instance
  container.innerHTML = '';
  const inner = document.createElement('div');
  container.appendChild(inner);

  ytPlayer = new window.YT.Player(inner, {
    height: 1,
    width: 1,
    playerVars: {
      autoplay:         0,
      controls:         0,
      disablekb:        1,
      fs:               0,
      iv_load_policy:   3,
      modestbranding:   1,
      playsinline:      1,
      rel:              0,
      enablejsapi:      1,
    },
    events: {
      onReady: () => {
        console.log('[BLU3VIBE] YT player ready');
        ytReady = true;
        const pending = [...ytReadyCallbacks];
        ytReadyCallbacks = [];
        pending.forEach((fn) => fn());
      },
      onStateChange: (e) => handleYTStateChange(e.data),
      onError: (e) => {
        // Error codes: 2=invalid videoId, 5=HTML5 error, 100=not found,
        // 101/150=embedding disabled by owner
        console.warn('[BLU3VIBE] YT player error code:', e.data);
        const { currentTrack } = usePlayerStore.getState();
        if (currentTrack) {
          // Fall back to Deezer for this track
          playWithDeezer(currentTrack);
        } else {
          usePlayerStore.setState({ isLoading: false, isPlaying: false, error: 'Video unavailable' });
        }
      },
    },
  });
}

// Poll for YT API — handles race conditions where the API loads before our module
const ytPollInterval = setInterval(() => {
  if (window.YT?.Player && !ytInitStarted) {
    initYTPlayer();
  }
  if (ytInitStarted) {
    clearInterval(ytPollInterval);
  }
}, 300);

// Also hook the global callback (in case API fires after our module)
window.onYouTubeIframeAPIReady = () => {
  if (!ytInitStarted) initYTPlayer();
};

// ── Media Session API ─────────────────────────────────────────────────────────

let mediaSessionReady = false;

function setupMediaSessionHandlers() {
  if (mediaSessionReady || !('mediaSession' in navigator)) return;
  mediaSessionReady = true;

  const ms = navigator.mediaSession;

  ms.setActionHandler('play', () => {
    usePlayerStore.getState().resume();
  });
  ms.setActionHandler('pause', () => {
    usePlayerStore.getState().pause();
  });
  ms.setActionHandler('stop', () => {
    usePlayerStore.getState().pause();
  });
  ms.setActionHandler('nexttrack', () => {
    usePlayerStore.getState().next();
  });
  ms.setActionHandler('previoustrack', () => {
    usePlayerStore.getState().prev();
  });
  ms.setActionHandler('seekto', (details) => {
    if (details.seekTime != null) usePlayerStore.getState().seek(details.seekTime);
  });
}

function syncMediaSessionTrack(track: import('@workspace/api-client-react').MusicTrack) {
  if (!('mediaSession' in navigator)) return;
  setupMediaSessionHandlers();

  const thumb = track.thumbnail;
  const sizes = ['96x96', '128x128', '192x192', '256x256', '384x384', '512x512'];
  navigator.mediaSession.metadata = new MediaMetadata({
    title:  track.title,
    artist: track.channelTitle,
    album:  'BLU3VIBE',
    artwork: sizes.map((sz) => ({
      src:   thumb,
      sizes: sz,
      type:  'image/jpeg',
    })),
  });
}

function syncMediaSessionState(playing: boolean, progress: number, duration: number) {
  if (!('mediaSession' in navigator)) return;
  navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
  if (duration > 0) {
    try {
      navigator.mediaSession.setPositionState({
        duration,
        playbackRate: 1,
        position: Math.min(progress, duration),
      });
    } catch { /* some browsers don't support setPositionState */ }
  }
}

// ── YT state handler ──────────────────────────────────────────────────────────

function handleYTStateChange(state: number) {
  const store = usePlayerStore.getState();

  if (state === YT_PLAYING) {
    // Record only on first PLAYING transition for each new track (not resume)
    const { currentTrack, progress, duration } = usePlayerStore.getState();
    if (currentTrack && currentTrack.id !== lastRecordedId) {
      lastRecordedId = currentTrack.id;
      recordPlay(currentTrack);
      syncMediaSessionTrack(currentTrack);
    }
    usePlayerStore.setState({ isPlaying: true, isLoading: false, error: null });
    syncMediaSessionState(true, progress, duration);
    startProgressPolling();
  } else if (state === YT_PAUSED) {
    usePlayerStore.setState({ isPlaying: false, isLoading: false });
    const { progress, duration } = usePlayerStore.getState();
    syncMediaSessionState(false, progress, duration);
    stopProgressPolling();
  } else if (state === YT_ENDED) {
    stopProgressPolling();
    usePlayerStore.setState({ isPlaying: false, progress: 0 });
    store.next();
  } else if (state === YT_BUFFERING) {
    usePlayerStore.setState({ isLoading: true });
  }
}

let positionSyncTick = 0;
function startProgressPolling() {
  stopProgressPolling();
  progressInterval = setInterval(() => {
    if (!ytPlayer) return;
    try {
      const ct = ytPlayer.getCurrentTime();
      const dur = ytPlayer.getDuration();
      const progress = isFinite(ct)  ? ct  : 0;
      const duration = isFinite(dur) && dur > 0 ? dur : 0;
      usePlayerStore.setState({ progress, duration });
      // Sync position to lock screen every ~10s (every 20th tick at 500ms)
      if (++positionSyncTick % 20 === 0) {
        syncMediaSessionState(true, progress, duration);
      }
    } catch { /* player may not be settled */ }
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
    // Kick off initialization if it hasn't started yet
    if (!ytInitStarted && window.YT?.Player) initYTPlayer();
  }
}

// ── Deezer fallback (Audio element) ──────────────────────────────────────────

// Tiny silent WAV — plays instantly, used to unlock browser autoplay gate
const SILENCE =
  'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=';

const audio = new Audio();
audio.preload = 'auto';
let autoplayUnlocked = false;
let deezerTimeoutId: ReturnType<typeof setTimeout> | null = null;

function streamUrl(videoId: string, title?: string, artist?: string) {
  const p = new URLSearchParams({ videoId });
  if (title) p.set('title', title);
  if (artist) p.set('artist', artist);
  return `/api/music/stream?${p.toString()}`;
}

export function playWithDeezer(track: MusicTrack) {
  // Cancel any pending YT timeout
  if (deezerTimeoutId) { clearTimeout(deezerTimeoutId); deezerTimeoutId = null; }

  stopProgressPolling();
  audio.pause();

  usePlayerStore.setState({ isLoading: true, error: null });
  audio.volume = usePlayerStore.getState().volume;

  const src = streamUrl(track.id, track.title, track.channelTitle);

  const doPlay = () => {
    audio.src = src;
    audio.load();
    const p = audio.play();
    p.then(() => {
      autoplayUnlocked = true;
      if (track.id !== lastRecordedId) {
        lastRecordedId = track.id;
        recordPlay(track);
        syncMediaSessionTrack(track);
      }
      usePlayerStore.setState({ isLoading: false, isPlaying: true, error: null });
      syncMediaSessionState(true, audio.currentTime, isNaN(audio.duration) ? 0 : audio.duration);
    }).catch((err: DOMException) => {
      if (err?.name === 'AbortError') return;
      console.error('[BLU3VIBE] Deezer play error:', err?.name, err?.message);
      usePlayerStore.setState({ isLoading: false, isPlaying: false, error: 'Audio unavailable' });
    });
  };

  if (!autoplayUnlocked) {
    audio.src = SILENCE;
    audio.play().then(() => { autoplayUnlocked = true; }).catch(() => {});
    audio.pause();
    doPlay();
  } else {
    doPlay();
  }

  // Wire Deezer audio events for progress
  let deezerPosTick = 0;
  const onTime = () => {
    const progress = isNaN(audio.currentTime) ? 0 : audio.currentTime;
    const duration = isNaN(audio.duration)    ? 0 : audio.duration;
    usePlayerStore.setState({ progress, duration });
    // Sync position to lock screen every ~5s (every 10th timeupdate ~500ms apart)
    if (++deezerPosTick % 10 === 0) {
      syncMediaSessionState(true, progress, duration);
    }
  };
  const onEnded = () => {
    usePlayerStore.getState().next();
  };
  const onPause = () => {
    const { progress, duration } = usePlayerStore.getState();
    syncMediaSessionState(false, progress, duration);
  };
  const onPlay = () => {
    const { progress, duration } = usePlayerStore.getState();
    syncMediaSessionState(true, progress, duration);
  };
  audio.removeEventListener('timeupdate', onTime);
  audio.removeEventListener('ended', onEnded);
  audio.removeEventListener('pause', onPause);
  audio.removeEventListener('play', onPlay);
  audio.addEventListener('timeupdate', onTime);
  audio.addEventListener('ended', onEnded);
  audio.addEventListener('pause', onPause);
  audio.addEventListener('play', onPlay);
}

// ── Player Store ──────────────────────────────────────────────────────────────

export type RepeatMode = 'off' | 'all' | 'one';

interface PlayerState {
  currentTrack: MusicTrack | null;
  queue: MusicTrack[];
  isPlaying: boolean;
  isLoading: boolean;
  volume: number;
  progress: number;
  duration: number;
  error: string | null;
  shuffle: boolean;
  repeat: RepeatMode;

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
  addToQueueNext: (track: MusicTrack) => void;
  removeFromQueue: (trackId: string) => void;
  setQueue: (tracks: MusicTrack[]) => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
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
  shuffle: false,
  repeat: 'off',

  playTrack: (track, queue) => {
    // Stop any current playback
    stopProgressPolling();
    audio.pause();
    if (deezerTimeoutId) { clearTimeout(deezerTimeoutId); deezerTimeoutId = null; }

    set({
      currentTrack: track,
      isLoading: true,
      isPlaying: false,
      progress: 0,
      duration: 0,
      error: null,
      ...(queue ? { queue } : {}),
    });

    // Update lock screen metadata immediately so artwork shows during buffering
    syncMediaSessionTrack(track);

    // Try YouTube IFrame player first
    waitForYT(() => {
      if (!ytPlayer) {
        // YT player failed to init — go straight to Deezer
        playWithDeezer(track);
        return;
      }
      const vol = Math.round(get().volume * 100);
      ytPlayer.setVolume(vol);
      ytPlayer.loadVideoById(track.id, 0);

      // Safety timeout: if YT hasn't started playing in 6s, fall back to Deezer
      deezerTimeoutId = setTimeout(() => {
        const s = usePlayerStore.getState();
        if (s.currentTrack?.id === track.id && s.isLoading && !s.isPlaying) {
          console.warn('[BLU3VIBE] YT timeout — falling back to Deezer for', track.title);
          ytPlayer?.pauseVideo();
          playWithDeezer(track);
        }
      }, 6000);
    });

    // If YT isn't ready within 5s at all, fall back to Deezer immediately
    if (!ytReady) {
      deezerTimeoutId = setTimeout(() => {
        const s = usePlayerStore.getState();
        if (s.currentTrack?.id === track.id && s.isLoading && !s.isPlaying) {
          console.warn('[BLU3VIBE] YT not ready — falling back to Deezer for', track.title);
          playWithDeezer(track);
        }
      }, 5000);
    }
  },

  pause: () => {
    ytPlayer?.pauseVideo();
    audio.pause();
    set({ isPlaying: false });
    const { progress, duration } = get();
    syncMediaSessionState(false, progress, duration);
  },

  resume: () => {
    if (ytReady && ytPlayer && get().currentTrack) {
      ytPlayer.playVideo();
    } else {
      audio.play().catch(() => {});
    }
    const { currentTrack, progress, duration } = get();
    if (currentTrack) {
      syncMediaSessionTrack(currentTrack);
      syncMediaSessionState(true, progress, duration);
    }
  },

  next: () => {
    const { currentTrack, queue, shuffle, repeat, playTrack } = get();
    if (!currentTrack) return;
    // repeat one — just replay
    if (repeat === 'one') { playTrack(currentTrack); return; }
    if (queue.length === 0) return;
    const idx = queue.findIndex((t) => t.id === currentTrack.id);
    if (shuffle) {
      const others = queue.filter((t) => t.id !== currentTrack.id);
      if (others.length === 0) { if (repeat === 'all') playTrack(currentTrack); return; }
      playTrack(others[Math.floor(Math.random() * others.length)]);
    } else {
      if (idx < queue.length - 1) {
        playTrack(queue[idx + 1]);
      } else if (repeat === 'all') {
        playTrack(queue[0]);
      }
    }
  },

  prev: () => {
    const { currentTrack, queue, playTrack } = get();
    if (!currentTrack || queue.length === 0) return;
    const currentTime = ytReady && ytPlayer ? ytPlayer.getCurrentTime() : audio.currentTime;
    if (currentTime > 3) {
      if (ytReady && ytPlayer) ytPlayer.seekTo(0, true);
      else audio.currentTime = 0;
      return;
    }
    const idx = queue.findIndex((t) => t.id === currentTrack.id);
    playTrack(idx > 0 ? queue[idx - 1] : queue[queue.length - 1]);
  },

  seek: (seconds) => {
    if (ytReady && ytPlayer) ytPlayer.seekTo(seconds, true);
    else audio.currentTime = seconds;
    set({ progress: seconds });
  },

  setVolume: (volume) => {
    if (ytPlayer) ytPlayer.setVolume(Math.round(volume * 100));
    audio.volume = volume;
    set({ volume });
  },

  setProgress: (progress) => set({ progress }),
  setDuration: (duration) => set({ duration }),
  addToQueue: (track) => set((state) => ({
    queue: state.queue.find((t) => t.id === track.id) ? state.queue : [...state.queue, track],
  })),
  addToQueueNext: (track) => set((state) => {
    const idx = state.queue.findIndex((t) => t.id === state.currentTrack?.id);
    const without = state.queue.filter((t) => t.id !== track.id);
    const insertAt = idx >= 0 ? idx + 1 : without.length;
    return { queue: [...without.slice(0, insertAt), track, ...without.slice(insertAt)] };
  }),
  removeFromQueue: (trackId) => set((state) => ({
    queue: state.queue.filter((t) => t.id !== trackId),
  })),
  setQueue: (tracks) => set({ queue: tracks }),
  toggleShuffle: () => set((state) => ({ shuffle: !state.shuffle })),
  cycleRepeat: () => set((state) => ({
    repeat: state.repeat === 'off' ? 'all' : state.repeat === 'all' ? 'one' : 'off',
  })),
}));
