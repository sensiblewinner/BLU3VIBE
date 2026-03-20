import { useEffect, useState, useCallback, useRef } from 'react';
import {
  Play, Pause, SkipBack, SkipForward, Volume2, Loader2,
  Heart, ThumbsDown, Repeat, Repeat1, Shuffle, ChevronDown, Download,
  Bookmark, Share2, ListMusic, FileText, Radio, X, Plus, Search,
} from 'lucide-react';
import { usePlayerStore } from '@/hooks/use-player';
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
  const containerRef = useRef<HTMLDivElement>(null);
  const lineRefs = useRef<(HTMLDivElement | null)[]>([]);
  const prevIdxRef = useRef(-1);

  const activeIdx = lines.reduce<number>((best, line, i) => (line.time <= progress ? i : best), -1);

  useEffect(() => {
    if (activeIdx === prevIdxRef.current) return;
    prevIdxRef.current = activeIdx;

    const container = containerRef.current;
    const activeLine = lineRefs.current[activeIdx];
    if (!container || !activeLine || activeIdx < 0) return;

    const containerCenter = container.clientHeight / 2;
    const lineCenter = activeLine.offsetTop + activeLine.clientHeight / 2;
    const targetScroll = lineCenter - containerCenter;

    // Smooth scroll manually so it's contained within the lyrics box
    const start = container.scrollTop;
    const delta = targetScroll - start;
    const duration = 380;
    const startTime = performance.now();

    const ease = (t: number) => t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(elapsed / duration, 1);
      container.scrollTop = start + delta * ease(t);
      if (t < 1) requestAnimationFrame(step);
    };

    requestAnimationFrame(step);
  }, [activeIdx]);

  return (
    <div
      ref={containerRef}
      className="overflow-y-auto no-scrollbar"
      style={{ height: 'clamp(360px, 55vh, 580px)' }}
    >
      <div className="space-y-5 py-10 px-4">
        {lines.map((line, i) => {
          const dist = i - activeIdx;
          const isActive = dist === 0;
          const isClose = Math.abs(dist) === 1;
          const isMid   = Math.abs(dist) === 2;
          const opacity = isActive ? 1
            : isClose ? 0.65
            : isMid   ? 0.38
            : Math.max(0.14, 0.28 - Math.abs(dist) * 0.04);
          const scale = isActive ? 1.08 : isClose ? 1 : 0.94;
          return (
            <div
              key={i}
              ref={(el) => { lineRefs.current[i] = el; }}
              className={clsx(
                'text-center leading-tight select-none',
                'transition-all duration-500 ease-in-out',
                isActive
                  ? 'text-primary font-black text-3xl'
                  : isClose
                    ? 'text-white font-bold text-xl'
                    : isMid
                      ? 'text-white/80 font-semibold text-lg'
                      : 'text-white/50 font-medium text-base',
              )}
              style={{ opacity, transform: `scale(${scale})`, transformOrigin: 'center' }}
            >
              {line.text}
            </div>
          );
        })}
      </div>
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
    shuffle, repeat, toggleShuffle, cycleRepeat, removeFromQueue, addToQueueNext,
  } = usePlayerStore();

  const { isSaved, toggleSaveTrack } = useLocalLibrary();
  const { toast } = useToast();

  const [localVolume, setLocalVolume] = useState(1);
  const [expanded, setExpanded] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [likeAnim, setLikeAnim] = useState(false);
  const [disliked, setDisliked] = useState(false);
  const [activeTab, setActiveTab] = useState<'upnext' | 'lyrics' | 'related'>('upnext');
  const [queueSearch, setQueueSearch] = useState('');
  const [showQueueSearch, setShowQueueSearch] = useState(false);
  const likeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { data: queueSearchData } = useSearchMusic(
    { q: queueSearch },
    { query: { enabled: showQueueSearch && queueSearch.length > 1 } },
  );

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

  const handleDownload = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!currentTrack || isDownloading) return;
    // /music/download/direct resolves the xcasper URL and streams bytes
    // in a single server-side request — no expiry gap possible
    const params = new URLSearchParams({
      videoId: currentTrack.id,
      title: currentTrack.title,
    });
    const a = document.createElement('a');
    a.href = `/api/music/download/direct?${params}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    toast({ title: 'Download started', description: currentTrack.title });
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

  // ── Reusable tab panel markup (used in both mobile and desktop) ─────────────
  const tabContent = (
    <>
      {activeTab === 'upnext' && (
        <div className="space-y-2">
          {/* Add to queue row */}
          <div className="flex items-center gap-2 mb-3">
            <button
              onClick={() => { setShowQueueSearch((s) => !s); setQueueSearch(''); }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-primary/15 hover:bg-primary/25 text-primary text-xs font-semibold transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Add songs
            </button>
            {queue.length > 0 && (
              <span className="text-xs text-muted-foreground ml-auto">{upNext.length} up next</span>
            )}
          </div>

          {/* Inline search to add songs */}
          {showQueueSearch && (
            <div className="mb-3 space-y-2">
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/8 border border-white/10">
                <Search className="w-4 h-4 text-muted-foreground shrink-0" />
                <input
                  autoFocus
                  value={queueSearch}
                  onChange={(e) => setQueueSearch(e.target.value)}
                  placeholder="Search songs to add…"
                  className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                />
                {queueSearch && (
                  <button onClick={() => setQueueSearch('')} className="text-muted-foreground hover:text-white">
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              {queueSearch.length > 1 && queueSearchData?.items && (
                <div className="space-y-0.5 max-h-48 overflow-y-auto no-scrollbar rounded-xl bg-white/5 border border-white/8">
                  {queueSearchData.items.slice(0, 8).map((t) => (
                    <button
                      key={t.id}
                      onClick={() => {
                        addToQueueNext(t);
                        toast({ title: 'Added to Up Next', description: t.title });
                      }}
                      className="flex items-center gap-2.5 w-full px-3 py-2 hover:bg-white/10 transition-colors text-left"
                    >
                      <img src={t.thumbnail} alt="" className="w-8 h-8 rounded-lg object-cover shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium truncate">{t.title}</p>
                        <p className="text-[10px] text-muted-foreground truncate">{t.channelTitle}</p>
                      </div>
                      <Plus className="w-3.5 h-3.5 text-primary shrink-0" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Currently playing */}
          <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-primary/10 border border-primary/20 mb-2">
            <img src={currentTrack?.thumbnail} alt="" className="w-9 h-9 rounded-lg object-cover shrink-0 ring-1 ring-primary/30" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-primary truncate">{currentTrack?.title}</p>
              <p className="text-[10px] text-muted-foreground truncate">Now playing</p>
            </div>
          </div>

          {/* Queue items */}
          {upNext.length === 0 ? (
            <p className="text-muted-foreground text-sm text-center py-6">Nothing up next — add some songs above</p>
          ) : (
            upNext.map((track) => (
              <div key={track.id} className="group relative flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-white/6 transition-colors">
                <img src={track.thumbnail} alt="" className="w-9 h-9 rounded-lg object-cover shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium truncate">{track.title}</p>
                  <p className="text-[10px] text-muted-foreground truncate">{track.channelTitle}</p>
                </div>
                <button
                  onClick={() => removeFromQueue(track.id)}
                  className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg hover:bg-white/15 text-muted-foreground hover:text-white transition-all shrink-0"
                  aria-label="Remove from queue"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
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
            <pre className="whitespace-pre-wrap text-base text-white/85 leading-8 font-sans font-semibold px-2 tracking-wide">{plainLyrics}</pre>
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
    </>
  );

  const tabBar = (sticky: boolean) => (
    <div className={clsx('px-4 z-10', sticky && 'sticky top-0 bg-[#060d18]/90 backdrop-blur-md')}>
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
              activeTab === id ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-white',
            )}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>
    </div>
  );

  // ── Expanded / full-screen player ────────────────────────────────────────
  if (expanded) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col bg-[#060d18] animate-in slide-in-from-bottom duration-300 overflow-hidden">
        {/* Blurred art background */}
        <div className="absolute inset-0 pointer-events-none">
          <img src={currentTrack.thumbnail} alt="" className="w-full h-full object-cover scale-125 blur-[80px] opacity-15" />
          <div className="absolute inset-0 bg-[#060d18]/80" />
        </div>

        {/* ── Header ── */}
        <header className="relative z-10 flex items-center justify-between px-4 pt-safe pt-4 pb-3 border-b border-primary/10 shrink-0">
          <button onClick={() => setExpanded(false)} className="p-2 hover:bg-white/10 rounded-full transition-colors">
            <ChevronDown className="w-6 h-6" />
          </button>
          <div className="text-center">
            <p className="text-[11px] uppercase tracking-[0.15em] text-muted-foreground font-medium">Now Playing</p>
            <p className="text-sm font-semibold truncate max-w-[200px]">{currentTrack.channelTitle}</p>
          </div>
          <div className="w-10" />
        </header>

        {/* ── Body: single column mobile / two-panel desktop ── */}
        <div className="relative z-10 flex-1 overflow-hidden flex flex-col md:flex-row">

          {/* ── LEFT PANEL — art + info + controls ── */}
          <div className="md:w-[420px] lg:w-[480px] md:border-r md:border-white/8 flex flex-col overflow-y-auto no-scrollbar md:overflow-hidden">
            <div className="flex flex-col items-center px-8 pt-6 pb-6 md:flex-1 md:justify-center gap-5">

              {/* Album art */}
              <div className="relative w-full max-w-[280px] md:max-w-[320px] lg:max-w-[360px] aspect-square rounded-2xl overflow-hidden shadow-2xl shadow-primary/20 ring-1 ring-primary/20 shrink-0">
                <img src={currentTrack.thumbnail} className="w-full h-full object-cover" alt="" />
                {isLoading && (
                  <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                    <Loader2 className="w-10 h-10 text-primary animate-spin" />
                  </div>
                )}
              </div>

              {/* Title */}
              <div className="w-full max-w-[360px] text-center md:text-left">
                <h2 className="text-xl font-bold truncate text-white leading-tight mb-1">{currentTrack.title}</h2>
                <p className="text-muted-foreground text-sm truncate">{currentTrack.channelTitle}</p>
              </div>

              {/* Action buttons */}
              <div className="flex items-center justify-between w-full max-w-[360px]">
                {[
                  { onClick: handleLike, icon: <Heart className={clsx('w-5 h-5 transition-all duration-200', saved ? 'fill-primary text-primary scale-110' : 'text-muted-foreground group-hover:text-primary')} />, extra: <LikeAnimation active={likeAnim} />, label: 'Like', hover: 'hover:bg-primary/20' },
                  { onClick: handleDislike, icon: <ThumbsDown className={clsx('w-5 h-5 transition-all', disliked ? 'fill-red-400 text-red-400' : 'text-muted-foreground group-hover:text-red-400')} />, label: 'Dislike', hover: 'hover:bg-red-500/20' },
                  { onClick: handleDownload, icon: isDownloading ? <Loader2 className="w-5 h-5 text-primary animate-spin" /> : <Download className="w-5 h-5 text-muted-foreground group-hover:text-primary transition-colors" />, label: 'Download', hover: 'hover:bg-primary/20' },
                  { onClick: handleLike, icon: <Bookmark className={clsx('w-5 h-5 transition-all', saved ? 'fill-primary text-primary' : 'text-muted-foreground group-hover:text-primary')} />, label: 'Save', hover: 'hover:bg-primary/20' },
                  { onClick: handleShare, icon: <Share2 className="w-5 h-5 text-muted-foreground group-hover:text-primary transition-colors" />, label: 'Share', hover: 'hover:bg-primary/20' },
                ].map(({ onClick, icon, extra, label, hover }) => (
                  <button key={label} onClick={onClick} className="relative flex flex-col items-center gap-1 group" title={label}>
                    <div className={clsx('relative w-11 h-11 flex items-center justify-center rounded-full bg-white/5 transition-colors', hover)}>
                      {icon}{extra}
                    </div>
                    <span className="text-[10px] text-muted-foreground">{label}</span>
                  </button>
                ))}
              </div>

              {/* Progress bar */}
              <div className="w-full max-w-[360px]">
                <div className="relative w-full h-1.5 bg-white/10 rounded-full cursor-pointer group">
                  <div className="h-full bg-primary rounded-full relative transition-all" style={{ width: `${progressPct}%` }}>
                    <div className="absolute right-0 top-1/2 -translate-y-1/2 w-3 h-3 bg-white rounded-full shadow opacity-0 group-hover:opacity-100 transition-opacity" />
                  </div>
                  <input type="range" min="0" max={duration || 100} value={progress} onChange={handleSeek} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
                </div>
                <div className="flex justify-between text-[11px] text-muted-foreground mt-1.5 font-medium tabular-nums">
                  <span>{fmt(progress)}</span>
                  <span>{fmt(duration)}</span>
                </div>
              </div>

              {/* Playback controls */}
              <div className="flex items-center justify-between w-full max-w-[360px]">
                <button
                  onClick={toggleShuffle}
                  className={clsx('p-2 transition-colors relative', shuffle ? 'text-primary' : 'text-muted-foreground hover:text-white')}
                  aria-label="Shuffle"
                >
                  <Shuffle className="w-5 h-5" />
                  {shuffle && <span className="absolute bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-primary" />}
                </button>
                <button onClick={prev} aria-label="Previous" className="p-2 text-white hover:text-primary transition-colors"><SkipBack className="w-7 h-7 fill-current" /></button>
                <button
                  onClick={isPlaying ? pause : resume}
                  aria-label={isLoading ? 'Loading' : isPlaying ? 'Pause' : 'Play'}
                  className="w-16 h-16 flex items-center justify-center rounded-full bg-primary text-black hover:scale-105 active:scale-95 transition-transform shadow-lg shadow-primary/30"
                >
                  {isLoading ? <Loader2 className="w-7 h-7 animate-spin" /> : isPlaying ? <Pause className="w-7 h-7 fill-current" /> : <Play className="w-7 h-7 fill-current ml-1" />}
                </button>
                <button onClick={next} aria-label="Next" className="p-2 text-white hover:text-primary transition-colors"><SkipForward className="w-7 h-7 fill-current" /></button>
                <button
                  onClick={cycleRepeat}
                  className={clsx('p-2 transition-colors relative', repeat !== 'off' ? 'text-primary' : 'text-muted-foreground hover:text-white')}
                  aria-label={repeat === 'off' ? 'Repeat off' : repeat === 'all' ? 'Repeat all' : 'Repeat one'}
                >
                  {repeat === 'one' ? <Repeat1 className="w-5 h-5" /> : <Repeat className="w-5 h-5" />}
                  {repeat !== 'off' && <span className="absolute bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-primary" />}
                </button>
              </div>

              {/* Volume */}
              <div className="flex items-center gap-3 w-full max-w-[360px] pb-2">
                <Volume2 className="w-4 h-4 text-muted-foreground shrink-0" />
                <input type="range" min="0" max="1" step="0.01" value={localVolume} onChange={handleVolume} className="flex-1 h-1 rounded-full appearance-none cursor-pointer accent-primary bg-white/10" />
              </div>
            </div>

            {/* Mobile-only: tabs + content appear below controls in the same scroll */}
            <div className="md:hidden">
              {tabBar(false)}
              <div className="px-4 py-4 pb-8">{tabContent}</div>
            </div>
          </div>

          {/* ── RIGHT PANEL — tabs + content (desktop only) ── */}
          <div className="hidden md:flex flex-col flex-1 overflow-hidden">
            {tabBar(false)}
            <div className="flex-1 overflow-y-auto no-scrollbar px-4 py-4 pb-8">{tabContent}</div>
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
