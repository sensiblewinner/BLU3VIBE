import { useEffect, useState } from 'react';
import { Play, Pause, SkipBack, SkipForward, Volume2, Loader2, Heart, Repeat, Shuffle, ChevronDown } from 'lucide-react';
import { usePlayerStore, audio } from '@/hooks/use-player';
import { clsx } from 'clsx';
import { useLocalLibrary } from '@/hooks/use-local-library';

export function PlayerBar() {
  const {
    currentTrack,
    isPlaying,
    isLoading,
    progress,
    duration,
    pause,
    resume,
    next,
    prev,
    setProgress,
    setDuration,
  } = usePlayerStore();
  
  const { isSaved, toggleSaveTrack } = useLocalLibrary();

  const [localVolume, setLocalVolume] = useState(1);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const onTimeUpdate = () => {
      setProgress(audio.currentTime);
      setDuration(isNaN(audio.duration) ? 0 : audio.duration);
    };
    const onEnded = () => next();
    const onPlay = () => usePlayerStore.setState({ isPlaying: true });
    const onPause = () => usePlayerStore.setState({ isPlaying: false });

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);

    return () => {
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
    };
  }, [next, setProgress, setDuration]);

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = Number(e.target.value);
    audio.currentTime = time;
    setProgress(time);
  };

  const handleVolume = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = Number(e.target.value);
    audio.volume = v;
    setLocalVolume(v);
  };

  const formatTime = (time: number) => {
    if (!time || isNaN(time)) return '0:00';
    const mins = Math.floor(time / 60);
    const secs = Math.floor(time % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const progressPct = duration ? (progress / duration) * 100 : 0;
  
  if (!currentTrack) return null;

  const saved = isSaved(currentTrack.id);

  if (expanded) {
    return (
      <div className="fixed inset-0 z-50 bg-[#121212] flex flex-col items-center justify-center p-6 sm:p-10 animate-in slide-in-from-bottom-full duration-300">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <img src={currentTrack.thumbnail} alt="" className="w-full h-full object-cover blur-[100px] opacity-30" />
          <div className="absolute inset-0 bg-black/60" />
        </div>
        
        <div className="w-full max-w-lg z-10 flex flex-col h-full">
          <header className="flex justify-between items-center mb-8 shrink-0">
            <button onClick={() => setExpanded(false)} className="p-2 hover:bg-white/10 rounded-full transition-colors">
              <ChevronDown className="w-7 h-7" />
            </button>
            <div className="text-center">
              <p className="text-[12px] uppercase tracking-widest text-[#aaa]">Playing from</p>
              <p className="text-sm font-medium">{currentTrack.channelTitle}</p>
            </div>
            <div className="w-11" />
          </header>

          <div className="flex-1 flex flex-col justify-center min-h-0">
            <div className="aspect-square w-full max-h-[50vh] rounded-lg overflow-hidden shadow-2xl mb-8 mx-auto">
              <img src={currentTrack.thumbnail} className="w-full h-full object-cover" alt="" />
            </div>

            <div className="flex justify-between items-end mb-6">
              <div className="min-w-0 flex-1 pr-4">
                <h2 className="text-2xl sm:text-3xl font-bold truncate mb-1">{currentTrack.title}</h2>
                <p className="text-[#aaa] text-lg truncate">{currentTrack.channelTitle}</p>
              </div>
              <button onClick={() => toggleSaveTrack(currentTrack)} className="p-2 hover:bg-white/10 rounded-full shrink-0">
                <Heart className={clsx("w-7 h-7", saved && "fill-primary text-primary")} />
              </button>
            </div>

            <div className="mb-6">
              <input
                type="range"
                min="0"
                max={duration || 100}
                value={progress}
                onChange={handleSeek}
                className="w-full h-1.5 bg-white/20 rounded-full appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white"
              />
              <div className="flex justify-between text-xs text-[#aaa] mt-2 font-medium">
                <span>{formatTime(progress)}</span>
                <span>{formatTime(duration)}</span>
              </div>
            </div>

            <div className="flex items-center justify-between mb-8">
              <button className="p-3 text-[#aaa] hover:text-white"><Shuffle className="w-5 h-5" /></button>
              <button onClick={prev} className="p-3 text-white hover:text-primary"><SkipBack className="w-8 h-8 fill-current" /></button>
              <button 
                onClick={isPlaying ? pause : resume} 
                className="w-16 h-16 sm:w-20 sm:h-20 flex items-center justify-center bg-white text-black rounded-full hover:scale-105 transition-transform"
              >
                {isLoading ? <Loader2 className="w-8 h-8 animate-spin" /> : isPlaying ? <Pause className="w-8 h-8 fill-current" /> : <Play className="w-8 h-8 fill-current ml-1" />}
              </button>
              <button onClick={next} className="p-3 text-white hover:text-primary"><SkipForward className="w-8 h-8 fill-current" /></button>
              <button className="p-3 text-[#aaa] hover:text-white"><Repeat className="w-5 h-5" /></button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed bottom-[65px] md:bottom-0 left-0 right-0 z-50 bg-[#212121] text-white border-t border-transparent h-[65px] md:h-[90px] flex items-center px-4 md:px-6 shadow-[0_-8px_20px_rgba(0,0,0,0.3)]">
      {/* Absolute thin progress bar at top */}
      <div className="absolute top-0 left-0 right-0 h-[2px] bg-white/10">
        <div className="h-full bg-primary" style={{ width: `${progressPct}%` }} />
      </div>

      <div className="flex-1 flex items-center gap-3 md:gap-4 cursor-pointer" onClick={() => setExpanded(true)}>
        <img src={currentTrack.thumbnail} alt="" className="w-10 h-10 md:w-14 md:h-14 rounded-sm object-cover" />
        <div className="min-w-0 flex flex-col justify-center">
          <h4 className="text-sm md:text-base font-medium truncate">{currentTrack.title}</h4>
          <p className="text-xs md:text-sm text-[#aaa] truncate">{currentTrack.channelTitle}</p>
        </div>
      </div>

      <div className="flex items-center gap-2 md:gap-5 shrink-0">
        <div className="hidden md:flex items-center gap-5 mr-4">
          <button className="text-[#aaa] hover:text-white p-2"><Shuffle className="w-5 h-5" /></button>
          <button onClick={prev} className="text-white hover:text-primary p-2"><SkipBack className="w-6 h-6 fill-current" /></button>
        </div>

        <button onClick={isPlaying ? pause : resume} className="w-10 h-10 md:w-12 md:h-12 flex items-center justify-center rounded-full bg-white text-black hover:scale-105 transition-transform shrink-0">
          {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : isPlaying ? <Pause className="w-5 h-5 md:w-6 md:h-6 fill-current" /> : <Play className="w-5 h-5 md:w-6 md:h-6 fill-current ml-1" />}
        </button>

        <button onClick={next} className="text-white hover:text-primary p-2 shrink-0">
          <SkipForward className="w-6 h-6 fill-current" />
        </button>
        
        <div className="hidden md:flex items-center gap-4 ml-4 pl-4 border-l border-white/10">
          <button className="text-[#aaa] hover:text-white p-2"><Repeat className="w-5 h-5" /></button>
          <div className="flex items-center gap-2 group w-32">
            <Volume2 className="w-5 h-5 text-[#aaa] group-hover:text-white transition-colors shrink-0" />
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={localVolume}
              onChange={handleVolume}
              className="w-full h-1 bg-white/20 rounded-full appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white opacity-0 group-hover:opacity-100 transition-opacity"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
