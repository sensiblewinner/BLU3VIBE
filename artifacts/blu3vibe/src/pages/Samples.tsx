import { Layout } from '@/components/Layout';
import { useGetTrending } from '@workspace/api-client-react';
import { usePlayerStore } from '@/hooks/use-player';
import { Loader2, Play, Pause } from 'lucide-react';
import { clsx } from 'clsx';
import { motion } from 'framer-motion';

export default function Samples() {
  const { data, isLoading } = useGetTrending();
  const { playTrack, currentTrack, isPlaying, pause, resume } = usePlayerStore();
  
  const tracks = data?.items?.slice(0, 10) || [];

  return (
    <Layout>
      <div className="space-y-6 max-w-md mx-auto h-[calc(100vh-200px)] overflow-y-auto no-scrollbar snap-y snap-mandatory rounded-2xl">
        {isLoading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        ) : (
          tracks.map(track => {
            const isCurrent = currentTrack?.id === track.id;
            
            return (
              <div 
                key={track.id} 
                className="w-full h-[70vh] min-h-[500px] bg-card rounded-3xl snap-center snap-always relative overflow-hidden flex flex-col justify-end p-6 border border-white/10"
              >
                {/* Background Image Blurred */}
                <div className="absolute inset-0 z-0">
                  <img src={track.thumbnail} alt="" className="w-full h-full object-cover blur-md opacity-40 scale-110" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black via-black/60 to-transparent" />
                </div>
                
                {/* Content */}
                <div className="relative z-10 flex flex-col items-center text-center">
                  <motion.div 
                    whileHover={{ scale: 1.05 }}
                    className="w-48 h-48 rounded-2xl overflow-hidden shadow-2xl mb-8 border border-white/20"
                  >
                    <img src={track.thumbnail} className="w-full h-full object-cover" alt="" />
                  </motion.div>
                  
                  <h3 className="text-2xl font-bold mb-2 drop-shadow-md">{track.title}</h3>
                  <p className="text-muted-foreground mb-8">{track.channelTitle}</p>
                  
                  <button 
                    onClick={() => {
                      if (isCurrent) isPlaying ? pause() : resume();
                      else playTrack(track, tracks);
                    }}
                    className={clsx(
                      "w-20 h-20 rounded-full flex items-center justify-center transition-transform hover:scale-105",
                      isCurrent && isPlaying ? "bg-accent/80 neon-border" : "bg-primary text-primary-foreground"
                    )}
                  >
                    {isCurrent && isPlaying ? (
                      <Pause className="w-8 h-8 fill-current" />
                    ) : (
                      <Play className="w-8 h-8 fill-current ml-1" />
                    )}
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </Layout>
  );
}
