import { useEffect, useState } from 'react';
import { Play, Pause, SkipBack, SkipForward, Volume2, Loader2, Heart, Repeat, Shuffle, ChevronDown, Download } from 'lucide-react';
import { usePlayerStore, audio } from '@/hooks/use-player';
import { downloadAudio } from '@workspace/api-client-react';
import { clsx } from 'clsx';
import { useLocalLibrary } from '@/hooks/use-local-library';
import { useToast } from '@/hooks/use-toast';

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
  const { toast } = useToast();
  const [localVolume, setLocalVolume] = useState(1);
  const [expanded, setExpanded] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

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

  const handleDownload = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!currentTrack || isDownloading) return;
    setIsDownloading(true);
    toast({ title: 'Preparing download…', description: currentTrack.title });
    try {
      const res = await downloadAudio({
        url: `https://www.youtube.com/watch?v=${currentTrack.id}`,
      });
      if (res.success && res.downloadUrl) {
        const a = document.createElement('a');
        a.href = res.downloadUrl;
        a.download = `${currentTrack.title}.mp3`;
        a.target = '_blank';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        toast({ title: 'Download started', description: currentTrack.title });
      } else {
        toast({ title: 'Download failed', description: 'Could not get download link' });
      }
    } catch {
      toast({ title: 'Download failed', description: 'An error occurred' });
    } finally {
      setIsDownloading(false);
    }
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

  // ── Expanded (full-screen) player ──────────────────────────────────────────
  if (expanded) {
    return (
      <div className="fixed inset-0 z-50 bg-[#050d18] flex flex-col items-center justify-center p-6 sm:p-10 animate-in slide-in-from-bottom-full duration-300">
        {/* Background blur art */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <img src={currentTrack.thumbnail} alt="" className="w-full h-full object-cover blur-[80px] opacity-20 scale-110" />
          <div className="absolute inset-0 bg-[#050d18]/70" />
        </div>

        <div className="w-full max-w-lg z-10 flex flex-col h-full">
          <header className="flex justify-between items-center mb-8 shrink-0">
            <button
              onClick={() => setExpanded(false)}
              className="p-2 hover:bg-white/10 rounded-full transition-colors"
            >
              <ChevronDown className="w-7 h-7" />
            </button>
            <div className="text-center">
              <p className="text-[11px] uppercase tracking-widest text-muted-foreground">Now Playing</p>
              <p className="text-sm font-semibold">{currentTrack.channelTitle}</p>
            </div>
            <button
              onClick={handleDownload}
              className="p-2 hover:bg-white/10 rounded-full transition-colors"
              title="Download"
            >
              {isDownloading ? (
                <Loader2 className="w-6 h-6 text-primary animate-spin" />
              ) : (
                <Download className="w-6 h-6 text-muted-foreground hover:text-primary transition-colors" />
              )}
            </button>
          </header>

          <div className="flex-1 flex flex-col justify-center min-h-0">
            {/* Album art */}
            <div className="aspect-square w-full max-h-[45vh] rounded-xl overflow-hidden shadow-2xl shadow-primary/10 mb-8 mx-auto ring-1 ring-primary/20">
              <img src={currentTrack.thumbnail} className="w-full h-full object-cover" alt="" />
            </div>

            {/* Title + save */}
            <div className="flex justify-between items-end mb-6">
              <div className="min-w-0 flex-1 pr-4">
                <h2 className="text-2xl sm:text-3xl font-bold truncate mb-1">{currentTrack.title}</h2>
                <p className="text-muted-foreground text-lg truncate">{currentTrack.channelTitle}</p>
              </div>
              <button
                onClick={() => toggleSaveTrack(currentTrack)}
                className="p-2 hover:bg-white/10 rounded-full shrink-0"
              >
                <Heart className={clsx('w-7 h-7', saved && 'fill-primary text-primary')} />
              </button>
            </div>

            {/* Progress */}
            <div className="mb-6">
              <input
                type="range"
                min="0"
                max={duration || 100}
                value={progress}
                onChange={handleSeek}
                className="w-full h-1 rounded-full appearance-none cursor-pointer accent-primary"
                style={{
                  background: `linear-gradient(to right, hsl(199 100% 50%) ${progressPct}%, rgba(255,255,255,0.15) ${progressPct}%)`,
                }}
              />
              <div className="flex justify-between text-xs text-muted-foreground mt-2 font-medium">
                <span>{formatTime(progress)}</span>
                <span>{formatTime(duration)}</span>
              </div>
            </div>

            {/* Controls */}
            <div className="flex items-center justify-between mb-8">
              <button className="p-3 text-muted-foreground hover:text-white transition-colors">
                <Shuffle className="w-5 h-5" />
              </button>
              <button onClick={prev} className="p-3 text-white hover:text-primary transition-colors">
                <SkipBack className="w-8 h-8 fill-current" />
              </button>
              <button
                onClick={isPlaying ? pause : resume}
                className="w-16 h-16 sm:w-20 sm:h-20 flex items-center justify-center bg-primary text-black rounded-full hover:scale-105 transition-transform shadow-lg shadow-primary/30"
              >
                {isLoading ? (
                  <Loader2 className="w-8 h-8 animate-spin" />
                ) : isPlaying ? (
                  <Pause className="w-8 h-8 fill-current" />
                ) : (
                  <Play className="w-8 h-8 fill-current ml-1" />
                )}
              </button>
              <button onClick={next} className="p-3 text-white hover:text-primary transition-colors">
                <SkipForward className="w-8 h-8 fill-current" />
              </button>
              <button className="p-3 text-muted-foreground hover:text-white transition-colors">
                <Repeat className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── Mini player bar ────────────────────────────────────────────────────────
  return (
    <div className="fixed bottom-[65px] md:bottom-0 left-0 right-0 z-50 bg-[#09111f] text-white border-t border-primary/10 h-[65px] md:h-[90px] flex items-center px-4 md:px-6 shadow-[0_-4px_20px_rgba(0,180,255,0.08)]">
      {/* Thin progress bar at top */}
      <div className="absolute top-0 left-0 right-0 h-[2px] bg-white/10">
        <div className="h-full bg-primary transition-all duration-300" style={{ width: `${progressPct}%` }} />
      </div>

      {/* Track info — click to expand */}
      <div
        className="flex-1 flex items-center gap-3 md:gap-4 cursor-pointer min-w-0"
        onClick={() => setExpanded(true)}
      >
        <img
          src={currentTrack.thumbnail}
          alt=""
          className="w-10 h-10 md:w-14 md:h-14 rounded object-cover ring-1 ring-primary/20 shrink-0"
        />
        <div className="min-w-0 flex flex-col justify-center">
          <h4 className="text-sm md:text-base font-semibold truncate text-white">{currentTrack.title}</h4>
          <p className="text-xs md:text-sm text-muted-foreground truncate">{currentTrack.channelTitle}</p>
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center gap-2 md:gap-4 shrink-0">
        {/* Desktop-only extra controls */}
        <div className="hidden md:flex items-center gap-3 mr-2">
          <button className="text-muted-foreground hover:text-white p-2 transition-colors">
            <Shuffle className="w-4 h-4" />
          </button>
          <button onClick={prev} className="text-white hover:text-primary p-2 transition-colors">
            <SkipBack className="w-5 h-5 fill-current" />
          </button>
        </div>

        {/* Play/pause */}
        <button
          onClick={isPlaying ? pause : resume}
          className="w-10 h-10 md:w-12 md:h-12 flex items-center justify-center rounded-full bg-primary text-black hover:scale-105 transition-transform shadow-md shadow-primary/30 shrink-0"
        >
          {isLoading ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : isPlaying ? (
            <Pause className="w-5 h-5 md:w-6 md:h-6 fill-current" />
          ) : (
            <Play className="w-5 h-5 md:w-6 md:h-6 fill-current ml-1" />
          )}
        </button>

        <button onClick={next} className="text-white hover:text-primary p-2 transition-colors shrink-0">
          <SkipForward className="w-5 h-5 md:w-6 md:h-6 fill-current" />
        </button>

        {/* Desktop-only: save + download + volume */}
        <div className="hidden md:flex items-center gap-2 ml-2 pl-4 border-l border-primary/10">
          <button
            onClick={() => toggleSaveTrack(currentTrack)}
            className="p-2 text-muted-foreground hover:text-primary transition-colors"
            title={saved ? 'Remove from Library' : 'Save'}
          >
            <Heart className={clsx('w-5 h-5', saved && 'fill-primary text-primary')} />
          </button>
          <button
            onClick={handleDownload}
            className="p-2 text-muted-foreground hover:text-primary transition-colors"
            title="Download audio"
          >
            {isDownloading ? (
              <Loader2 className="w-5 h-5 text-primary animate-spin" />
            ) : (
              <Download className="w-5 h-5" />
            )}
          </button>
          <div className="flex items-center gap-2 group w-28">
            <Volume2 className="w-4 h-4 text-muted-foreground shrink-0" />
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={localVolume}
              onChange={handleVolume}
              className="w-full h-1 rounded-full appearance-none cursor-pointer accent-primary opacity-0 group-hover:opacity-100 transition-opacity"
            />
          </div>
        </div>

        {/* Mobile-only download icon */}
        <button
          onClick={handleDownload}
          className="p-2 text-muted-foreground hover:text-primary transition-colors md:hidden"
          title="Download"
        >
          {isDownloading ? (
            <Loader2 className="w-4 h-4 text-primary animate-spin" />
          ) : (
            <Download className="w-4 h-4" />
          )}
        </button>
      </div>
    </div>
  );
}
