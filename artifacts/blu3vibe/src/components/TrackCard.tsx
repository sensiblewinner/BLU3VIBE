import { Play, Heart, Download } from 'lucide-react';
import { MusicTrack } from '@workspace/api-client-react';
import { usePlayerStore } from '@/hooks/use-player';
import { useLocalLibrary } from '@/hooks/use-local-library';
import { motion } from 'framer-motion';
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
  const { isSaved, toggleSaveTrack, simulateDownload } = useLocalLibrary();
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

  const handleSave = (e: React.MouseEvent) => {
    e.stopPropagation();
    toggleSaveTrack(track);
    toast({
      title: saved ? "Removed from Library" : "Added to Library",
      description: track.title,
    });
  };
  
  const handleDownload = (e: React.MouseEvent) => {
    e.stopPropagation();
    simulateDownload(track);
    toast({
      title: "Download Started",
      description: "Track will be available offline.",
    });
  };

  if (layout === 'horizontal') {
    return (
      <motion.div 
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
        onClick={handlePlay}
        className={clsx(
          "flex items-center gap-4 p-3 rounded-2xl cursor-pointer group glass-panel-hover",
          isCurrent ? "bg-primary/10 border-primary/30" : "glass-panel"
        )}
      >
        {rank && <span className="text-xl font-display text-muted-foreground w-8 text-center">{rank}</span>}
        
        <div className="relative w-16 h-16 rounded-xl overflow-hidden shrink-0">
          <img src={track.thumbnail} alt={track.title} className="w-full h-full object-cover" />
          <div className={clsx(
            "absolute inset-0 bg-black/40 flex items-center justify-center transition-opacity",
            isCurrent ? "opacity-100" : "opacity-0 group-hover:opacity-100"
          )}>
            {isCurrent && isPlaying ? (
              <div className="flex gap-1 items-center">
                <div className="w-1 h-4 bg-primary animate-pulse rounded-full" style={{ animationDelay: '0ms' }} />
                <div className="w-1 h-6 bg-primary animate-pulse rounded-full" style={{ animationDelay: '150ms' }} />
                <div className="w-1 h-3 bg-primary animate-pulse rounded-full" style={{ animationDelay: '300ms' }} />
              </div>
            ) : (
              <Play className="w-8 h-8 text-white fill-white ml-1" />
            )}
          </div>
        </div>

        <div className="flex-1 min-w-0">
          <h4 className={clsx("font-semibold truncate", isCurrent ? "text-primary" : "text-foreground")}>
            {track.title}
          </h4>
          <p className="text-sm text-muted-foreground truncate">{track.channelTitle}</p>
        </div>

        <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity pr-2">
          <button onClick={handleSave} className="p-2 hover:bg-white/10 rounded-full transition-colors">
            <Heart className={clsx("w-5 h-5", saved ? "fill-secondary text-secondary" : "text-muted-foreground")} />
          </button>
        </div>
      </motion.div>
    );
  }

  // Vertical layout (Default for Top Picks)
  return (
    <motion.div 
      whileHover={{ y: -4 }}
      className="flex flex-col gap-3 group w-40 sm:w-48 shrink-0"
    >
      <div 
        className="relative aspect-square rounded-2xl overflow-hidden cursor-pointer shadow-lg shadow-black/40"
        onClick={handlePlay}
      >
        <img src={track.thumbnail} alt={track.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
        
        <div className={clsx(
          "absolute inset-0 bg-black/40 backdrop-blur-[2px] flex items-center justify-center transition-all duration-300",
          isCurrent ? "opacity-100" : "opacity-0 group-hover:opacity-100"
        )}>
          <button className="w-14 h-14 rounded-full bg-primary/90 text-primary-foreground flex items-center justify-center shadow-[0_0_20px_rgba(0,255,255,0.4)] hover:scale-110 transition-transform">
             {isCurrent && isPlaying ? (
               <div className="flex gap-1.5 items-center">
                 <div className="w-1.5 h-5 bg-current animate-pulse rounded-full" />
                 <div className="w-1.5 h-8 bg-current animate-pulse rounded-full" style={{ animationDelay: '150ms' }} />
                 <div className="w-1.5 h-4 bg-current animate-pulse rounded-full" style={{ animationDelay: '300ms' }} />
               </div>
             ) : (
               <Play className="w-6 h-6 fill-current ml-1" />
             )}
          </button>
        </div>
      </div>

      <div>
        <h4 className="font-semibold text-sm truncate hover:underline cursor-pointer" onClick={handlePlay}>
          {track.title}
        </h4>
        <p className="text-xs text-muted-foreground truncate">{track.channelTitle}</p>
      </div>
    </motion.div>
  );
}
