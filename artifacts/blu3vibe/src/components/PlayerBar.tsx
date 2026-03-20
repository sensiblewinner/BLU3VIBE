import { useEffect, useRef } from 'react';
import { Play, Pause, SkipBack, SkipForward, Volume2, Maximize2, Loader2 } from 'lucide-react';
import { usePlayerStore } from '@/hooks/use-player';
import Hls from 'hls.js';
import { clsx } from 'clsx';
import { motion, AnimatePresence } from 'framer-motion';

export function PlayerBar() {
  const { 
    currentTrack, 
    isPlaying, 
    isLoading, 
    streamUrl, 
    progress, 
    duration,
    pause, 
    resume, 
    next, 
    prev,
    setProgress,
    setDuration
  } = usePlayerStore();
  
  const audioRef = useRef<HTMLAudioElement>(null);

  // HLS logic
  useEffect(() => {
    if (!streamUrl || !audioRef.current) return;

    const audio = audioRef.current;
    let hls: Hls | null = null;

    if (Hls.isSupported()) {
      hls = new Hls({
        enableWorker: true,
        lowLatencyMode: true,
      });
      hls.loadSource(streamUrl);
      hls.attachMedia(audio);
      
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        if (isPlaying) {
          audio.play().catch(e => console.error("Play error", e));
        }
      });
    } else if (audio.canPlayType('application/vnd.apple.mpegurl')) {
      // Fallback for Safari
      audio.src = streamUrl;
      if (isPlaying) {
        audio.play().catch(e => console.error("Play error", e));
      }
    }

    return () => {
      if (hls) {
        hls.destroy();
      }
    };
  }, [streamUrl]);

  // Handle play/pause sync
  useEffect(() => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.play().catch(e => {
          console.error("Autoplay prevented", e);
          pause(); // Sync state if autoplay fails
        });
      } else {
        audioRef.current.pause();
      }
    }
  }, [isPlaying, streamUrl]);

  // Time updates
  const handleTimeUpdate = () => {
    if (audioRef.current) {
      setProgress(audioRef.current.currentTime);
      setDuration(audioRef.current.duration || 0);
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = Number(e.target.value);
    if (audioRef.current) {
      audioRef.current.currentTime = time;
      setProgress(time);
    }
  };

  const formatTime = (time: number) => {
    if (!time || isNaN(time)) return "0:00";
    const mins = Math.floor(time / 60);
    const secs = Math.floor(time % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  if (!currentTrack) return null;

  return (
    <AnimatePresence>
      <motion.div 
        initial={{ y: 100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 100, opacity: 0 }}
        className="fixed bottom-[72px] sm:bottom-0 left-0 right-0 z-40 px-2 sm:px-4 pb-2 sm:pb-4"
      >
        <div className="max-w-7xl mx-auto">
          <div className="glass-panel rounded-2xl sm:rounded-full p-2 sm:pr-6 flex flex-col sm:flex-row items-center gap-4 relative overflow-hidden">
            
            {/* Progress bar background */}
            <div className="absolute top-0 left-0 right-0 h-1 sm:hidden bg-white/5">
              <div 
                className="h-full bg-gradient-to-r from-primary to-accent"
                style={{ width: `${(progress / duration) * 100 || 0}%` }}
              />
            </div>

            {/* Hidden Audio Element */}
            <audio 
              ref={audioRef} 
              onTimeUpdate={handleTimeUpdate}
              onEnded={next}
            />

            {/* Left: Track Info */}
            <div className="flex items-center gap-3 w-full sm:w-1/3">
              <div className="relative w-12 h-12 rounded-full sm:rounded-xl overflow-hidden shrink-0 animate-spin-slow" style={{ animationPlayState: isPlaying ? 'running' : 'paused' }}>
                <img src={currentTrack.thumbnail} alt="cover" className="w-full h-full object-cover" />
                <div className="absolute inset-0 border border-white/20 rounded-full sm:rounded-xl" />
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="text-sm font-bold text-foreground truncate">{currentTrack.title}</h4>
                <p className="text-xs text-muted-foreground truncate">{currentTrack.channelTitle}</p>
              </div>
            </div>

            {/* Center: Controls & Scrubber */}
            <div className="flex-col items-center justify-center w-full sm:w-1/3 hidden sm:flex">
              <div className="flex items-center gap-6">
                <button onClick={prev} className="text-muted-foreground hover:text-white transition-colors">
                  <SkipBack className="w-5 h-5" />
                </button>
                
                <button 
                  onClick={isPlaying ? pause : resume}
                  className="w-12 h-12 flex items-center justify-center rounded-full bg-foreground text-background hover:scale-105 transition-transform"
                >
                  {isLoading ? (
                    <Loader2 className="w-6 h-6 animate-spin" />
                  ) : isPlaying ? (
                    <Pause className="w-6 h-6 fill-current" />
                  ) : (
                    <Play className="w-6 h-6 fill-current ml-1" />
                  )}
                </button>
                
                <button onClick={next} className="text-muted-foreground hover:text-white transition-colors">
                  <SkipForward className="w-5 h-5" />
                </button>
              </div>
              
              <div className="flex items-center gap-3 w-full mt-2">
                <span className="text-[10px] text-muted-foreground font-medium w-8 text-right">
                  {formatTime(progress)}
                </span>
                <input 
                  type="range" 
                  min="0" 
                  max={duration || 100} 
                  value={progress}
                  onChange={handleSeek}
                  className="flex-1 h-1 bg-white/10 rounded-full appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-primary"
                />
                <span className="text-[10px] text-muted-foreground font-medium w-8">
                  {formatTime(duration)}
                </span>
              </div>
            </div>

            {/* Mobile Controls Overlay (shows up on small screens instead of center) */}
            <div className="absolute right-4 top-1/2 -translate-y-1/2 flex sm:hidden items-center gap-3">
              <button onClick={isPlaying ? pause : resume} className="p-2">
                {isLoading ? (
                  <Loader2 className="w-6 h-6 animate-spin text-primary" />
                ) : isPlaying ? (
                  <Pause className="w-6 h-6 text-foreground fill-current" />
                ) : (
                  <Play className="w-6 h-6 text-foreground fill-current" />
                )}
              </button>
              <button onClick={next} className="p-2">
                <SkipForward className="w-6 h-6 text-foreground" />
              </button>
            </div>

            {/* Right: Extra Controls */}
            <div className="items-center justify-end w-1/3 gap-4 hidden sm:flex">
              <Volume2 className="w-5 h-5 text-muted-foreground" />
              <div className="w-24 h-1 bg-white/10 rounded-full overflow-hidden">
                <div className="w-full h-full bg-muted-foreground" />
              </div>
              <Maximize2 className="w-4 h-4 text-muted-foreground hover:text-white cursor-pointer" />
            </div>

          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
