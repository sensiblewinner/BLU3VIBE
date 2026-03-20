import { useEffect, useState, useCallback, useRef } from 'react';
import {
  Play, Pause, SkipBack, SkipForward, Volume2, Loader2,
  Heart, ThumbsDown, Repeat, Shuffle, ChevronDown, Download,
  Bookmark, Share2, ListMusic, FileText, Radio, X,
} from 'lucide-react';
import { usePlayerStore } from '@/hooks/use-player';
import { downloadAudio } from '@workspace/api-client-react';
import { clsx } from 'clsx';
import { useLocalLibrary } from '@/hooks/use-local-library';
import { useToast } from '@/hooks/use-toast';
import { TrackCard } from './TrackCard';
import { useSearchMusic } from '@workspace/api-client-react';

// ── Like animation helpers ─────────────────────────────────────────────────
const HEART_COUNT = 8;

function LikeAnimation({ active }: { active: boolean }) {
  if (!active) return null;
  return (
    <div className="absolute inset-0 pointer-events-none overflow-visible z-50">
      {Array.from({ length: HEART_COUNT }).map((_, i) => {
        const angle = (i / HEART_COUNT) * 360;
        const dist = 28 + Math.random() * 18;
        const tx = Math.round(Math.cos((angle * Math.PI) / 180) * dist);
        const ty = Math.round(Math.sin((angle * Math.PI) / 180) * dist);
        const delay = i * 30;
        const size = 10 + Math.floor(Math.random() * 8);
        return (
          <span
            key={i}
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-primary select-none animate-like-burst"
            style={{
              '--tx': `${tx}px`,
              '--ty': `${ty}px`,
              animationDelay: `${delay}ms`,
              fontSize: `${size}px`,
            } as React.CSSProperties}
          >
            ♥
          </span>
        );
      })}
    </div>
  );
}

// ── LRC parser & karaoke view ────────────────────────────────────────────────

interface SyncedLine { time: number; text: string; }

function parseLRC(lrc: string): SyncedLine[] {
  const lines: SyncedLine[] = [];
  for (const raw of lrc.split('\n')) {
    const m = raw.match(/^\[(\d{2}):(\d{2})\.(\d{2,3})\](.*)/);
    if (!m) continue;
    const time = parseInt(m[1]) * 60 + parseInt(m[2]) + parseInt(m[3]) / (m[3].length === 3 ? 1000 : 100);
    const text = m[4].trim();
    if (text) lines.push({ time, text });
  }
  return lines.sort((a, b) => a.time - b.time);
}

function KaraokeView({ lines, progress }: { lines: SyncedLine[]; progress: number }) {
  const lineRefs = useRef<(HTMLParagraphElement | null)[]>([]);
  const activeIdx = lines.reduce<number>((best, line, i) => (line.time <= progress ? i : best), -1);

  useEffect(() => {
    lineRefs.current[activeIdx]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [activeIdx]);

  return (
    <div className="space-y-3 py-6 px-2">
      {lines.map((line, i) => {
        const dist = i - activeIdx;
        const isActive = dist === 0;
        const opacity = isActive ? 1 : Math.max(0.18, 1 - Math.abs(dist) * 0.18);
        return (
          <p
            key={i}
            ref={(el) => { lineRefs.current[i] = el; }}
            className={clsx(
              'text-center leading-snug transition-all duration-500 select-none',
              isActive
                ? 'text-primary font-extrabold text-2xl'
                : Math.abs(dist) <= 1
                  ? 'text-white font-semibold text-lg'
                  : 'text-white/70 font-normal text-sm',
            )}
            style={{ opacity }}
          >
            {line.text}
          </p>
        );
      })}
    </div>
  );
}

// ── Lyrics fetcher ─────────────────────────────────────────────────────────
function useLyrics(artist: string, title: string, enabled: boolean) {
  const [plainLyrics, setPlainLyrics] = useState<string | null>(null);
  const [syncedLines, setSyncedLines] = useState<SyncedLine[] | null>(null);
  const [instrumental, setInstrumental] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!enabled || !artist || !title) return;
    setPlainLyrics(null);
    setSyncedLines(null);
    setInstrumental(false);
    setLoading(true);
    const params = new URLSearchParams({ artist, title });
    fetch(`/api/music/lyrics?${params}`)
      .then((r) => r.json())
      .then((d: { success: boolean; plainLyrics?: string | null; syncedLyrics?: string | null; instrumental?: boolean }) => {
        if (d.instrumental) { setInstrumental(true); return; }
        setPlainLyrics(d.plainLyrics ?? null);
        setSyncedLines(d.syncedLyrics ? parseLRC(d.syncedLyrics) : null);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [artist, title, enabled]);

  return { plainLyrics, syncedLines, instrumental, loading };
}

// ── Related tracks ─────────────────────────────────────────────────────────

// Strips parentheticals / brackets / common suffixes so we can detect
// "Blinding Lights (Official Video)" === "Blinding Lights (Lyrics)"
function normTitle(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\s*\(.*?\)\s*/g, '')
    .replace(/\s*\[.*?\]\s*/g, '')
    .replace(/official|audio|video|lyrics?|hd|4k|live|acoustic|ft\.?|feat\.?/gi, '')
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function useRelated(artist: string, trackId: string, trackTitle: string, enabled: boolean) {
  const { data } = useSearchMusic(
    { q: artist },
    { query: { enabled: enabled && !!artist } },
  );
  const currentNorm = normTitle(trackTitle);
  const items = (data?.items ?? [])
    .filter((t) => {
      if (t.id === trackId) return false;            // exact duplicate
      if (normTitle(t.title) === currentNorm) return false; // same song, different upload
      return true;
    })
    .slice(0, 10);
  return items;
}

// ── Main component ─────────────────────────────────────────────────────────
export function PlayerBar() {
  const {
    currentTrack, isPlaying, isLoading, progress, duration,
    queue, pause, resume, next, prev, seek, setVolume, setProgress,
  } = usePlayerStore();

  const { isSaved, toggleSaveTrack } = useLocalLibrary();
  const { toast } = useToast();

  const [localVolume, setLocalVolume] = useState(1);
  const [expanded, setExpanded] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [likeAnim, setLikeAnim] = useState(false);
  const [disliked, setDisliked] = useState(false);
  const [activeTab, setActiveTab] = useState<'upnext' | 'lyrics' | 'related'>('upnext');
  const likeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const lyricsEnabled = expanded && activeTab === 'lyrics';
  const relatedEnabled = expanded && activeTab === 'related';

  const { plainLyrics, syncedLines, instrumental, loading: lyricsLoading } = useLyrics(
    currentTrack?.channelTitle ?? '',
    currentTrack?.title ?? '',
    lyricsEnabled,
  );

  const relatedTracks = useRelated(
    currentTrack?.channelTitle ?? '',
    currentTrack?.id ?? '',
    currentTrack?.title ?? '',
    relatedEnabled,
  );

  // Progress and duration are polled directly from the YT player inside use-player.ts.
  // No audio element event listeners needed here.

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const t = Number(e.target.value);
    seek(t);
    setProgress(t);
  };

  const handleVolume = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = Number(e.target.value);
    setVolume(v);
    setLocalVolume(v);
  };

  const handleLike = useCallback(() => {
    if (!currentTrack) return;
    const wasSaved = isSaved(currentTrack.id);
    toggleSaveTrack(currentTrack);
    setDisliked(false);
    if (!wasSaved) {
      // Trigger heart burst animation
      setLikeAnim(false);
      requestAnimationFrame(() => setLikeAnim(true));
      if (likeTimerRef.current) clearTimeout(likeTimerRef.current);
      likeTimerRef.current = setTimeout(() => setLikeAnim(false), 900);
    }
  }, [currentTrack, isSaved, toggleSaveTrack]);

  const handleDislike = () => {
    setDisliked((d) => !d);
    if (isSaved(currentTrack!.id)) toggleSaveTrack(currentTrack!);
  };

  const handleDownload = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!currentTrack || isDownloading) return;
    setIsDownloading(true);
    toast({ title: 'Preparing download…', description: currentTrack.title });
    try {
      const res = await downloadAudio({ url: `https://www.youtube.com/watch?v=${currentTrack.id}` });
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
        toast({ title: 'Download failed', description: 'Could not get link' });
      }
    } catch {
      toast({ title: 'Download failed', description: 'An error occurred' });
    } finally {
      setIsDownloading(false);
    }
  };

  const handleShare = () => {
    if (!currentTrack) return;
    const url = `https://www.youtube.com/watch?v=${currentTrack.id}`;
    if (navigator.share) {
      navigator.share({ title: currentTrack.title, url }).catch(() => {});
    } else {
      navigator.clipboard.writeText(url).then(() => {
        toast({ title: 'Link copied!', description: currentTrack.title });
      });
    }
  };

  const fmt = (t: number) => {
    if (!t || isNaN(t)) return '0:00';
    return `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  };

  const progressPct = duration ? (progress / duration) * 100 : 0;

  if (!currentTrack) return null;
  const saved = isSaved(currentTrack.id);

  // ── Up-next list ──
  const currentIdx = queue.findIndex((t) => t.id === currentTrack.id);
  const upNext = currentIdx >= 0 ? queue.slice(currentIdx + 1) : queue;

  // ── Expanded / full-screen player ────────────────────────────────────────
  if (expanded) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col bg-[#060d18] animate-in slide-in-from-bottom duration-300 overflow-hidden">
        {/* Blurred art background */}
        <div className="absolute inset-0 pointer-events-none">
          <img
            src={currentTrack.thumbnail}
            alt=""
            className="w-full h-full object-cover scale-125 blur-[80px] opacity-15"
          />
          <div className="absolute inset-0 bg-[#060d18]/80" />
        </div>

        {/* ── Header ── */}
        <header className="relative z-10 flex items-center justify-between px-4 pt-safe pt-4 pb-3 border-b border-primary/10 shrink-0">
          <button
            onClick={() => setExpanded(false)}
            className="p-2 hover:bg-white/10 rounded-full transition-colors"
          >
            <ChevronDown className="w-6 h-6" />
          </button>
          <div className="text-center">
            <p className="text-[11px] uppercase tracking-[0.15em] text-muted-foreground font-medium">Now Playing</p>
            <p className="text-sm font-semibold truncate max-w-[200px]">{currentTrack.channelTitle}</p>
          </div>
          <button
            onClick={() => setExpanded(false)}
            className="p-2 hover:bg-white/10 rounded-full transition-colors opacity-0 pointer-events-none"
          >
            <X className="w-6 h-6" />
          </button>
        </header>

        {/* ── Scrollable body ── */}
        <div className="relative z-10 flex-1 overflow-y-auto no-scrollbar">
          <div className="px-6 pt-6 pb-4 flex flex-col items-center">

            {/* Album art */}
            <div className="relative w-full max-w-xs aspect-square rounded-2xl overflow-hidden shadow-2xl shadow-primary/20 ring-1 ring-primary/20 mb-6 shrink-0">
              <img src={currentTrack.thumbnail} className="w-full h-full object-cover" alt="" />
              {isLoading && (
                <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                  <Loader2 className="w-10 h-10 text-primary animate-spin" />
                </div>
              )}
            </div>

            {/* Title + actions */}
            <div className="w-full max-w-xs mb-5">
              <h2 className="text-xl font-bold truncate text-white leading-tight mb-1">
                {currentTrack.title}
              </h2>
              <p className="text-muted-foreground text-sm truncate">{currentTrack.channelTitle}</p>
            </div>

            {/* ── Action buttons ── */}
            <div className="flex items-center justify-between w-full max-w-xs mb-6">
              {/* Like */}
              <button
                onClick={handleLike}
                className="relative flex flex-col items-center gap-1 group"
                title="Like"
              >
                <div className="relative w-11 h-11 flex items-center justify-center rounded-full bg-white/5 hover:bg-primary/20 transition-colors">
                  <Heart
                    className={clsx(
                      'w-5 h-5 transition-all duration-200',
                      saved ? 'fill-primary text-primary scale-110' : 'text-muted-foreground group-hover:text-primary',
                    )}
                  />
                  <LikeAnimation active={likeAnim} />
                </div>
                <span className="text-[10px] text-muted-foreground">Like</span>
              </button>

              {/* Dislike */}
              <button
                onClick={handleDislike}
                className="relative flex flex-col items-center gap-1 group"
                title="Dislike"
              >
                <div className="w-11 h-11 flex items-center justify-center rounded-full bg-white/5 hover:bg-red-500/20 transition-colors">
                  <ThumbsDown
                    className={clsx(
                      'w-5 h-5 transition-all',
                      disliked ? 'fill-red-400 text-red-400' : 'text-muted-foreground group-hover:text-red-400',
                    )}
                  />
                </div>
                <span className="text-[10px] text-muted-foreground">Dislike</span>
              </button>

              {/* Download */}
              <button
                onClick={handleDownload}
                className="relative flex flex-col items-center gap-1 group"
                title="Download"
              >
                <div className="w-11 h-11 flex items-center justify-center rounded-full bg-white/5 hover:bg-primary/20 transition-colors">
                  {isDownloading ? (
                    <Loader2 className="w-5 h-5 text-primary animate-spin" />
                  ) : (
                    <Download className="w-5 h-5 text-muted-foreground group-hover:text-primary transition-colors" />
                  )}
                </div>
                <span className="text-[10px] text-muted-foreground">Download</span>
              </button>

              {/* Save */}
              <button
                onClick={handleLike}
                className="relative flex flex-col items-center gap-1 group"
                title="Save to Library"
              >
                <div className="w-11 h-11 flex items-center justify-center rounded-full bg-white/5 hover:bg-primary/20 transition-colors">
                  <Bookmark
                    className={clsx(
                      'w-5 h-5 transition-all',
                      saved ? 'fill-primary text-primary' : 'text-muted-foreground group-hover:text-primary',
                    )}
                  />
                </div>
                <span className="text-[10px] text-muted-foreground">Save</span>
              </button>

              {/* Share */}
              <button
                onClick={handleShare}
                className="relative flex flex-col items-center gap-1 group"
                title="Share"
              >
                <div className="w-11 h-11 flex items-center justify-center rounded-full bg-white/5 hover:bg-primary/20 transition-colors">
                  <Share2 className="w-5 h-5 text-muted-foreground group-hover:text-primary transition-colors" />
                </div>
                <span className="text-[10px] text-muted-foreground">Share</span>
              </button>
            </div>

            {/* ── Progress ── */}
            <div className="w-full max-w-xs mb-4">
              <div className="relative w-full h-1.5 bg-white/10 rounded-full cursor-pointer group">
                <div
                  className="h-full bg-primary rounded-full relative transition-all"
                  style={{ width: `${progressPct}%` }}
                >
                  <div className="absolute right-0 top-1/2 -translate-y-1/2 w-3 h-3 bg-white rounded-full shadow opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
                <input
                  type="range"
                  min="0"
                  max={duration || 100}
                  value={progress}
                  onChange={handleSeek}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
              </div>
              <div className="flex justify-between text-[11px] text-muted-foreground mt-1.5 font-medium tabular-nums">
                <span>{fmt(progress)}</span>
                <span>{fmt(duration)}</span>
              </div>
            </div>

            {/* ── Playback controls ── */}
            <div className="flex items-center justify-between w-full max-w-xs mb-6">
              <button className="p-2 text-muted-foreground hover:text-white transition-colors">
                <Shuffle className="w-5 h-5" />
              </button>
              <button onClick={prev} aria-label="Previous" className="p-2 text-white hover:text-primary transition-colors">
                <SkipBack className="w-7 h-7 fill-current" />
              </button>
              <button
                onClick={isPlaying ? pause : resume}
                aria-label={isLoading ? 'Loading' : isPlaying ? 'Pause' : 'Play'}
                className="w-16 h-16 flex items-center justify-center rounded-full bg-primary text-black hover:scale-105 active:scale-95 transition-transform shadow-lg shadow-primary/30"
              >
                {isLoading
                  ? <Loader2 className="w-7 h-7 animate-spin" />
                  : isPlaying
                  ? <Pause className="w-7 h-7 fill-current" />
                  : <Play className="w-7 h-7 fill-current ml-1" />}
              </button>
              <button onClick={next} aria-label="Next" className="p-2 text-white hover:text-primary transition-colors">
                <SkipForward className="w-7 h-7 fill-current" />
              </button>
              <button className="p-2 text-muted-foreground hover:text-white transition-colors">
                <Repeat className="w-5 h-5" />
              </button>
            </div>

            {/* ── Volume ── */}
            <div className="flex items-center gap-3 w-full max-w-xs mb-8">
              <Volume2 className="w-4 h-4 text-muted-foreground shrink-0" />
              <input
                type="range" min="0" max="1" step="0.01" value={localVolume}
                onChange={handleVolume}
                className="flex-1 h-1 rounded-full appearance-none cursor-pointer accent-primary bg-white/10"
              />
            </div>
          </div>

          {/* ── Tabs ── */}
          <div className="px-4 sticky top-0 bg-[#060d18]/90 backdrop-blur-md z-10">
            <div className="flex border-b border-white/10">
              {([
                { id: 'upnext', label: 'Up Next', icon: ListMusic },
                { id: 'lyrics', label: 'Lyrics', icon: FileText },
                { id: 'related', label: 'Related', icon: Radio },
              ] as const).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => setActiveTab(id)}
                  className={clsx(
                    'flex items-center gap-1.5 px-4 py-3 text-sm font-medium border-b-2 transition-colors -mb-px',
                    activeTab === id
                      ? 'border-primary text-primary'
                      : 'border-transparent text-muted-foreground hover:text-white',
                  )}
                >
                  <Icon className="w-4 h-4" />
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* ── Tab content ── */}
          <div className="px-4 py-4 pb-8">
            {activeTab === 'upnext' && (
              <div className="space-y-1">
                {upNext.length === 0 ? (
                  <p className="text-muted-foreground text-sm text-center py-8">Queue is empty</p>
                ) : (
                  upNext.map((track) => (
                    <TrackCard key={track.id} track={track} layout="horizontal" queue={queue} />
                  ))
                )}
              </div>
            )}

            {activeTab === 'lyrics' && (
              <div className="min-h-[200px]">
                {lyricsLoading ? (
                  <div className="flex justify-center py-12">
                    <Loader2 className="w-7 h-7 text-primary animate-spin" />
                  </div>
                ) : instrumental ? (
                  <div className="flex flex-col items-center py-12 text-center gap-3">
                    <Radio className="w-10 h-10 text-primary opacity-60" />
                    <p className="text-white/70 text-sm font-medium">This track is instrumental</p>
                  </div>
                ) : syncedLines && syncedLines.length > 0 ? (
                  <KaraokeView lines={syncedLines} progress={progress} />
                ) : plainLyrics ? (
                  <pre className="whitespace-pre-wrap text-sm text-white/80 leading-7 font-sans px-1">
                    {plainLyrics}
                  </pre>
                ) : (
                  <div className="flex flex-col items-center py-12 text-center gap-3">
                    <FileText className="w-10 h-10 text-muted-foreground opacity-40" />
                    <p className="text-muted-foreground text-sm">Lyrics not available for this track</p>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'related' && (
              <div className="space-y-1">
                {relatedTracks.length === 0 ? (
                  <div className="flex justify-center py-12">
                    <Loader2 className="w-7 h-7 text-primary animate-spin" />
                  </div>
                ) : (
                  relatedTracks.map((track) => (
                    <TrackCard key={track.id} track={track} layout="horizontal" queue={relatedTracks} />
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ── Mini player bar ──────────────────────────────────────────────────────
  return (
    <div className="fixed bottom-[77px] md:bottom-4 left-3 right-3 z-50 bg-[#09111f]/95 backdrop-blur-md border border-primary/15 rounded-2xl h-[68px] md:h-[76px] flex items-center px-3 md:px-5 shadow-[0_8px_32px_rgba(0,0,0,0.5),0_0_0_1px_rgba(0,180,255,0.08)] overflow-hidden">
      {/* Thin progress line at bottom of card */}
      <div className="absolute bottom-0 left-0 right-0 h-[3px] bg-white/10 rounded-b-2xl">
        <div className="h-full bg-primary rounded-full transition-all duration-300" style={{ width: `${progressPct}%` }} />
      </div>

      {/* Track info */}
      <div
        className="flex-1 flex items-center gap-3 cursor-pointer min-w-0 mr-3"
        onClick={() => setExpanded(true)}
      >
        <img
          src={currentTrack.thumbnail}
          alt=""
          className="w-11 h-11 rounded-xl object-cover ring-1 ring-primary/20 shrink-0"
        />
        <div className="min-w-0">
          <h4 className="text-sm font-semibold truncate">{currentTrack.title}</h4>
          <p className="text-xs text-muted-foreground truncate">{currentTrack.channelTitle}</p>
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center gap-1 md:gap-3 shrink-0">
        {/* Like button (mini) */}
        <button
          onClick={handleLike}
          className="relative hidden md:flex items-center justify-center w-9 h-9 rounded-full hover:bg-white/10 transition-colors"
        >
          <Heart className={clsx('w-4 h-4', saved ? 'fill-primary text-primary' : 'text-muted-foreground')} />
          <LikeAnimation active={likeAnim} />
        </button>

        {/* Desktop prev */}
        <button onClick={prev} aria-label="Previous" className="hidden md:flex text-white hover:text-primary p-2 transition-colors">
          <SkipBack className="w-5 h-5 fill-current" />
        </button>

        {/* Play/Pause */}
        <button
          onClick={isPlaying ? pause : resume}
          aria-label={isLoading ? 'Loading' : isPlaying ? 'Pause' : 'Play'}
          className="w-10 h-10 md:w-12 md:h-12 flex items-center justify-center rounded-full bg-primary text-black hover:scale-105 active:scale-95 transition-transform shadow-md shadow-primary/30"
        >
          {isLoading
            ? <Loader2 className="w-5 h-5 animate-spin" />
            : isPlaying
            ? <Pause className="w-5 h-5 fill-current" />
            : <Play className="w-5 h-5 fill-current ml-0.5" />}
        </button>

        {/* Next */}
        <button onClick={next} aria-label="Next" className="text-white hover:text-primary p-2 transition-colors">
          <SkipForward className="w-5 h-5 fill-current" />
        </button>

        {/* Desktop download + volume */}
        <div className="hidden md:flex items-center gap-1 ml-2 pl-3 border-l border-primary/10">
          <button
            onClick={handleDownload}
            className="p-2 text-muted-foreground hover:text-primary transition-colors"
          >
            {isDownloading
              ? <Loader2 className="w-4 h-4 text-primary animate-spin" />
              : <Download className="w-4 h-4" />}
          </button>
          <div className="flex items-center gap-2 group w-24">
            <Volume2 className="w-4 h-4 text-muted-foreground shrink-0" />
            <input
              type="range" min="0" max="1" step="0.01" value={localVolume}
              onChange={handleVolume}
              className="flex-1 h-1 rounded-full appearance-none cursor-pointer accent-primary bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity"
            />
          </div>
        </div>

        {/* Mobile download */}
        <button
          onClick={handleDownload}
          className="md:hidden p-2 text-muted-foreground hover:text-primary transition-colors"
        >
          {isDownloading
            ? <Loader2 className="w-4 h-4 text-primary animate-spin" />
            : <Download className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
}
