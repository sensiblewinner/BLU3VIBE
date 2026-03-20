import { create } from 'zustand';
import { downloadAudio, MusicTrack } from '@workspace/api-client-react';

interface PlayerState {
  currentTrack: MusicTrack | null;
  queue: MusicTrack[];
  isPlaying: boolean;
  isLoading: boolean;
  streamUrl: string | null;
  volume: number;
  progress: number;
  duration: number;
  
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
  streamUrl: null,
  volume: 1,
  progress: 0,
  duration: 0,

  playTrack: async (track, queue) => {
    set({ 
      currentTrack: track, 
      isLoading: true, 
      isPlaying: false, 
      streamUrl: null,
      progress: 0,
      ...(queue ? { queue } : {})
    });

    try {
      // Assuming track.id is the YouTube videoId based on API behavior
      const res = await downloadAudio({ url: `https://www.youtube.com/watch?v=${track.id}` });
      if (res.success && res.downloadUrl) {
        set({ streamUrl: res.downloadUrl, isPlaying: true, isLoading: false });
      } else {
        set({ isLoading: false });
        console.error("Failed to get stream URL");
      }
    } catch (error) {
      console.error("Error playing track:", error);
      set({ isLoading: false });
    }
  },

  pause: () => set({ isPlaying: false }),
  resume: () => {
    const { streamUrl } = get();
    if (streamUrl) set({ isPlaying: true });
  },

  next: () => {
    const { currentTrack, queue, playTrack } = get();
    if (!currentTrack || queue.length === 0) return;
    
    const currentIndex = queue.findIndex(t => t.id === currentTrack.id);
    if (currentIndex < queue.length - 1) {
      playTrack(queue[currentIndex + 1]);
    } else {
      // Loop to start if at end
      playTrack(queue[0]);
    }
  },

  prev: () => {
    const { currentTrack, queue, playTrack, progress } = get();
    if (!currentTrack || queue.length === 0) return;
    
    // If we're more than 3 seconds in, restart current track (handled by setting progress in a real app)
    // For simplicity here, just go to previous
    
    const currentIndex = queue.findIndex(t => t.id === currentTrack.id);
    if (currentIndex > 0) {
      playTrack(queue[currentIndex - 1]);
    }
  },

  setVolume: (volume) => set({ volume }),
  setProgress: (progress) => set({ progress }),
  setDuration: (duration) => set({ duration }),
  
  addToQueue: (track) => set((state) => ({ queue: [...state.queue, track] })),
}));
