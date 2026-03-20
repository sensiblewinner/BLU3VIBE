import { Play, Heart, MoreVertical } from 'lucide-react';
import { MusicTrack } from '@workspace/api-client-react';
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
  
  const isCurrent = currentTrack?.id === track.id;
  const saved = isSaved(track.id);

  const handlePlay = () => {
    if (isCurrent) {
      isPlaying ? pause() : resume();
    } else {
      playTrack(track, queue || [track]);
    }
  };

  const handleMenu = (e: React.MouseEvent) => {
    e.stopPropagation();
    toggleSaveTrack(track);
    toast({
      title: saved ? "Removed from Library" : "Added to Library",
      description: track.title,
    });
  };

  if (layout === 'horizontal') {
    return (
      <div 
        onClick={handlePlay}
        className={clsx(
          "flex items-center gap-3 p-2 rounded-lg cursor-pointer group yt-card",
          isCurrent && "bg-white/5"
        )}
      >
        <div className="relative w-12 h-12 sm:w-14 sm:h-14 rounded overflow-hidden shrink-0">
          <img src={track.thumbnail} alt={track.title} className="w-full h-full object-cover" />
          <div className={clsx(
            "absolute inset-0 bg-black/60 flex items-center justify-center transition-opacity",
            isCurrent || "opacity-0 group-hover:opacity-100"
          )}>
            {isCurrent && isPlaying ? (
              <div className="flex gap-[2px] items-center">
                <div className="w-1 h-3 bg-white animate-pulse rounded-full" style={{ animationDelay: '0ms' }} />
                <div className="w-1 h-5 bg-white animate-pulse rounded-full" style={{ animationDelay: '150ms' }} />
                <div className="w-1 h-3 bg-white animate-pulse rounded-full" style={{ animationDelay: '300ms' }} />
              </div>
            ) : (
              <Play className="w-6 h-6 text-white fill-white ml-1" />
            )}
          </div>
        </div>

        <div className="flex-1 min-w-0 flex flex-col justify-center">
          <h4 className={clsx("font-medium text-sm truncate", isCurrent ? "text-primary" : "text-foreground")}>
            {track.title}
          </h4>
          <p className="text-[13px] text-[#aaa] truncate mt-0.5">{track.channelTitle}</p>
        </div>

        <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
          <button onClick={handleMenu} className="p-2 hover:bg-white/10 rounded-full transition-colors">
            <MoreVertical className="w-5 h-5 text-foreground" />
          </button>
        </div>
      </div>
    );
  }

  // Vertical layout
  return (
    <div className="flex flex-col gap-2 group w-[140px] sm:w-[160px] shrink-0">
      <div 
        className="relative aspect-square rounded-lg overflow-hidden cursor-pointer bg-[#1f1f1f]"
        onClick={handlePlay}
      >
        <img src={track.thumbnail} alt={track.title} className="w-full h-full object-cover" />
        
        <div className={clsx(
          "absolute inset-0 bg-black/50 flex items-center justify-center transition-opacity duration-200",
          isCurrent ? "opacity-100" : "opacity-0 group-hover:opacity-100"
        )}>
          {isCurrent && isPlaying ? (
            <div className="flex gap-[3px] items-center">
              <div className="w-1.5 h-4 bg-white animate-pulse rounded-full" />
              <div className="w-1.5 h-6 bg-white animate-pulse rounded-full" style={{ animationDelay: '150ms' }} />
              <div className="w-1.5 h-4 bg-white animate-pulse rounded-full" style={{ animationDelay: '300ms' }} />
            </div>
          ) : (
            <div className="w-12 h-12 rounded-full bg-black/60 flex items-center justify-center hover:bg-black/80 hover:scale-105 transition-all">
              <Play className="w-6 h-6 text-white fill-white ml-1" />
            </div>
          )}
        </div>
      </div>

      <div className="px-0.5">
        <h4 className={clsx("font-medium text-[14px] sm:text-[15px] leading-tight line-clamp-2 cursor-pointer hover:underline", isCurrent ? "text-primary" : "text-foreground")} onClick={handlePlay}>
          {track.title}
        </h4>
        <p className="text-[13px] sm:text-[14px] text-[#aaa] truncate mt-1">{track.channelTitle}</p>
      </div>
    </div>
  );
}
