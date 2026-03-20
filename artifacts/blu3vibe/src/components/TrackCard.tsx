import { useState } from 'react';
import { Play, Heart, Download, Loader2 } from 'lucide-react';
import { MusicTrack, downloadAudio } from '@workspace/api-client-react';
import { usePlayerStore } from '@/hooks/use-player';
import { useLocalLibrary } from '@/hooks/use-local-library';
import { clsx } from 'clsx';
import { useToast } from '@/hooks/use-toast';

interface TrackCardProps {
  track: MusicTrack;
  queue?: MusicTrack[];
  rank?: number;
  layout?: 'vertical' | 'horizontal';
}

export function TrackCard({ track, queue, rank, layout = 'vertical' }: TrackCardProps) {
  const { playTrack, currentTrack, isPlaying, pause, resume } = usePlayerStore();
  const { isSaved, toggleSaveTrack } = useLocalLibrary();
  const { toast } = useToast();
  const [isDownloading, setIsDownloading] = useState(false);

  const isCurrent = currentTrack?.id === track.id;
  const saved = isSaved(track.id);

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

  const handleDownload = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isDownloading) return;
    setIsDownloading(true);
    toast({ title: 'Preparing download…', description: track.title });
    try {
      const res = await downloadAudio({
        url: `https://www.youtube.com/watch?v=${track.id}`,
      });
      if (res.success && res.downloadUrl) {
        const a = document.createElement('a');
        a.href = res.downloadUrl;
        a.download = `${track.title}.mp3`;
        a.target = '_blank';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        toast({ title: 'Download started', description: track.title });
      } else {
        toast({ title: 'Download failed', description: 'Could not get download link' });
      }
    } catch {
      toast({ title: 'Download failed', description: 'An error occurred' });
    } finally {
      setIsDownloading(false);
    }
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
            title="Download audio"
          >
            {isDownloading ? (
              <Loader2 className="w-4 h-4 text-primary animate-spin" />
            ) : (
              <Download className="w-4 h-4 text-muted-foreground hover:text-primary transition-colors" />
            )}
          </button>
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

        {/* Download button — appears on hover in the bottom-right corner */}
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
