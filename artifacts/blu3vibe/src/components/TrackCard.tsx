import { useState, useRef, useEffect } from 'react';
import { Play, Heart, Download, Loader2, Plus, ListMusic, Check, MoreVertical } from 'lucide-react';
import type { MusicTrack } from '@/hooks/use-player';
import { usePlayerStore } from '@/hooks/use-player';
import { useLocalLibrary } from '@/hooks/use-local-library';
import { usePlaylists } from '@/hooks/use-playlists';
import { clsx } from 'clsx';
import { useToast } from '@/hooks/use-toast';

interface TrackCardProps {
  track: MusicTrack;
  queue?: MusicTrack[];
  rank?: number;
  layout?: 'vertical' | 'horizontal';
}

function PlaylistMenuItems({ track, onClose }: { track: MusicTrack; onClose: () => void }) {
  const { playlists, addTrackToPlaylist, createPlaylist, isInPlaylist } = usePlaylists();
  const { toast } = useToast();

  const handleAdd = (playlistId: string, playlistName: string) => {
    addTrackToPlaylist(playlistId, track);
    toast({ title: `Added to "${playlistName}"`, description: track.title });
    onClose();
  };

  const handleNew = () => {
    const pl = createPlaylist('My Playlist');
    addTrackToPlaylist(pl.id, track);
    toast({ title: `Added to "${pl.name}"`, description: track.title });
    onClose();
  };

  return (
    <>
      <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider px-3 py-1.5">Add to playlist</p>
      <button
        onClick={handleNew}
        className="flex items-center gap-2 w-full px-3 py-2 hover:bg-white/10 text-sm text-left transition-colors"
      >
        <Plus className="w-3.5 h-3.5 text-primary" />
        New playlist
      </button>
      {playlists.map((pl) => {
        const inList = isInPlaylist(pl.id, track.id);
        return (
          <button
            key={pl.id}
            onClick={() => !inList && handleAdd(pl.id, pl.name)}
            disabled={inList}
            className={clsx(
              'flex items-center gap-2 w-full px-3 py-2 text-sm text-left transition-colors',
              inList ? 'text-muted-foreground cursor-default' : 'hover:bg-white/10',
            )}
          >
            <ListMusic className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
            <span className="flex-1 truncate">{pl.name}</span>
            {inList && <Check className="w-3.5 h-3.5 text-primary shrink-0" />}
          </button>
        );
      })}
    </>
  );
}

export function TrackCard({ track, queue, rank, layout = 'vertical' }: TrackCardProps) {
  const { playTrack, currentTrack, isPlaying, pause, resume, addToQueue } = usePlayerStore();
  const { isSaved, toggleSaveTrack } = useLocalLibrary();
  const { toast } = useToast();
  const [isDownloading, setIsDownloading] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const isCurrent = currentTrack?.id === track.id;
  const saved = isSaved(track.id);

  // Close menu on outside click
  useEffect(() => {
    if (!showMenu) return;
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowMenu(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showMenu]);

  const handlePlay = () => {
    if (isCurrent) {
      isPlaying ? pause() : resume();
    } else {
      playTrack(track, queue || [track]);
    }
  };

  const handleSave = (e: React.MouseEvent) => {
    e.stopPropagation();
    toggleSaveTrack(track);
    toast({
      title: saved ? 'Removed from Library' : 'Added to Library',
      description: track.title,
    });
  };

  const handleDownload = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isDownloading) return;
    setIsDownloading(true);
    const params = new URLSearchParams({ videoId: track.id, title: track.title });
    const a = document.createElement('a');
    a.href = `/api/music/download/direct?${params}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    toast({ title: 'Download started', description: track.title });
    setTimeout(() => setIsDownloading(false), 2000);
  };

  const handleAddToQueue = (e: React.MouseEvent) => {
    e.stopPropagation();
    addToQueue(track);
    toast({ title: 'Added to queue', description: track.title });
  };

  if (layout === 'horizontal') {
    return (
      <div
        onClick={handlePlay}
        className={clsx(
          'flex items-center gap-3 p-2 rounded-lg cursor-pointer group yt-card',
          isCurrent && 'bg-white/5'
        )}
      >
        {rank && (
          <span className="text-lg font-bold text-muted-foreground w-6 text-center shrink-0">{rank}</span>
        )}
        <div className="relative w-12 h-12 sm:w-14 sm:h-14 rounded overflow-hidden shrink-0">
          <img src={track.thumbnail} alt={track.title} className="w-full h-full object-cover" />
          <div
            className={clsx(
              'absolute inset-0 bg-black/60 flex items-center justify-center transition-opacity',
              isCurrent ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
            )}
          >
            {isCurrent && isPlaying ? (
              <div className="flex gap-[2px] items-center">
                <div className="w-1 h-3 bg-primary animate-pulse rounded-full" style={{ animationDelay: '0ms' }} />
                <div className="w-1 h-5 bg-primary animate-pulse rounded-full" style={{ animationDelay: '150ms' }} />
                <div className="w-1 h-3 bg-primary animate-pulse rounded-full" style={{ animationDelay: '300ms' }} />
              </div>
            ) : (
              <Play className="w-6 h-6 text-white fill-white ml-1" />
            )}
          </div>
        </div>

        <div className="flex-1 min-w-0 flex flex-col justify-center">
          <h4 className={clsx('font-medium text-sm truncate', isCurrent ? 'text-primary' : 'text-foreground')}>
            {track.title}
          </h4>
          <p className="text-[13px] text-muted-foreground truncate mt-0.5">{track.channelTitle}</p>
        </div>

        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
          <button
            onClick={handleSave}
            className="p-2 hover:bg-white/10 rounded-full transition-colors"
            title={saved ? 'Remove from Library' : 'Save to Library'}
          >
            <Heart className={clsx('w-4 h-4', saved ? 'fill-primary text-primary' : 'text-muted-foreground')} />
          </button>
          <button
            onClick={handleDownload}
            className="p-2 hover:bg-white/10 rounded-full transition-colors"
            title="Download"
          >
            {isDownloading ? (
              <Loader2 className="w-4 h-4 text-primary animate-spin" />
            ) : (
              <Download className="w-4 h-4 text-muted-foreground hover:text-primary transition-colors" />
            )}
          </button>
          {/* More menu */}
          <div ref={menuRef} className="relative" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={() => setShowMenu((s) => !s)}
              className="p-2 hover:bg-white/10 rounded-full transition-colors"
              title="More options"
            >
              <MoreVertical className="w-4 h-4 text-muted-foreground" />
            </button>
            {showMenu && (
              <div className="absolute right-0 top-8 z-50 min-w-[180px] bg-[#0d1a2a] border border-white/10 rounded-xl shadow-2xl py-1 overflow-hidden">
                <button
                  onClick={handleAddToQueue}
                  className="flex items-center gap-2 w-full px-3 py-2 hover:bg-white/10 text-sm text-left transition-colors"
                >
                  <Plus className="w-3.5 h-3.5 text-primary" />
                  Add to Up Next
                </button>
                <div className="border-t border-white/8 my-1" />
                <PlaylistMenuItems track={track} onClose={() => setShowMenu(false)} />
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Vertical layout
  return (
    <div className="flex flex-col gap-2 group w-[140px] sm:w-[160px] shrink-0">
      <div
        className="relative aspect-square rounded-lg overflow-hidden cursor-pointer bg-secondary"
        onClick={handlePlay}
      >
        <img src={track.thumbnail} alt={track.title} className="w-full h-full object-cover" />

        <div
          className={clsx(
            'absolute inset-0 bg-black/50 flex items-center justify-center transition-opacity duration-200',
            isCurrent ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
          )}
        >
          {isCurrent && isPlaying ? (
            <div className="flex gap-[3px] items-center">
              <div className="w-1.5 h-4 bg-primary animate-pulse rounded-full" />
              <div className="w-1.5 h-6 bg-primary animate-pulse rounded-full" style={{ animationDelay: '150ms' }} />
              <div className="w-1.5 h-4 bg-primary animate-pulse rounded-full" style={{ animationDelay: '300ms' }} />
            </div>
          ) : (
            <div className="w-12 h-12 rounded-full bg-black/60 flex items-center justify-center hover:bg-black/80 hover:scale-105 transition-all">
              <Play className="w-6 h-6 text-white fill-white ml-1" />
            </div>
          )}
        </div>

        {/* Download button */}
        <button
          onClick={handleDownload}
          className="absolute bottom-2 right-2 p-1.5 rounded-full bg-black/70 hover:bg-primary transition-all opacity-0 group-hover:opacity-100 z-10"
          title="Download audio"
        >
          {isDownloading ? (
            <Loader2 className="w-3.5 h-3.5 text-white animate-spin" />
          ) : (
            <Download className="w-3.5 h-3.5 text-white" />
          )}
        </button>

        {/* More menu */}
        <div ref={menuRef} className="absolute top-2 right-2 z-10" onClick={(e) => e.stopPropagation()}>
          <button
            onClick={() => setShowMenu((s) => !s)}
            className="p-1.5 rounded-full bg-black/70 hover:bg-white/20 opacity-0 group-hover:opacity-100 transition-all"
          >
            <MoreVertical className="w-3.5 h-3.5 text-white" />
          </button>
          {showMenu && (
            <div className="absolute right-0 top-8 z-50 min-w-[180px] bg-[#0d1a2a] border border-white/10 rounded-xl shadow-2xl py-1 overflow-hidden">
              <button
                onClick={handleAddToQueue}
                className="flex items-center gap-2 w-full px-3 py-2 hover:bg-white/10 text-sm text-left transition-colors"
              >
                <Plus className="w-3.5 h-3.5 text-primary" />
                Add to Up Next
              </button>
              <div className="border-t border-white/8 my-1" />
              <PlaylistMenuItems track={track} onClose={() => setShowMenu(false)} />
            </div>
          )}
        </div>
      </div>

      <div className="px-0.5">
        <h4
          className={clsx(
            'font-medium text-[14px] sm:text-[15px] leading-tight line-clamp-2 cursor-pointer hover:underline',
            isCurrent ? 'text-primary' : 'text-foreground'
          )}
          onClick={handlePlay}
        >
          {track.title}
        </h4>
        <div className="flex items-center justify-between mt-1">
          <p className="text-[13px] sm:text-[14px] text-muted-foreground truncate flex-1">{track.channelTitle}</p>
          <button
            onClick={handleSave}
            className="p-1 hover:text-primary transition-colors shrink-0 ml-1"
            title={saved ? 'Remove from Library' : 'Save'}
          >
            <Heart className={clsx('w-3.5 h-3.5', saved ? 'fill-primary text-primary' : 'text-muted-foreground')} />
          </button>
        </div>
      </div>
    </div>
  );
}
