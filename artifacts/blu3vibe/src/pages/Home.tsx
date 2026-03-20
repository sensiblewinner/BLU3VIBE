import { Layout } from '@/components/Layout';
import { TrackCard } from '@/components/TrackCard';
import { useGetTrending, useSearchMusic } from '@workspace/api-client-react';
import { usePlayerStore } from '@/hooks/use-player';
import type { MusicTrack } from '@/hooks/use-player';
import { Loader2, Play, Pause } from 'lucide-react';
import { clsx } from 'clsx';

const FILTER_CHIPS = ['All', 'Songs', 'Playlists', 'Albums', 'Artists'];
const GENRES = ['Pop', 'Hip-Hop', 'R&B', 'Electronic', 'Rock', 'Jazz', 'Lo-Fi', 'Afrobeats', 'Latin', 'K-Pop'];

function SpeedDialCard({ track, queue }: { track: MusicTrack; queue: MusicTrack[] }) {
  const { playTrack, currentTrack, isPlaying, pause, resume } = usePlayerStore();
  const isCurrent = currentTrack?.id === track.id;

  const handleClick = () => {
    if (isCurrent) { isPlaying ? pause() : resume(); }
    else { playTrack(track, queue); }
  };

  return (
    <button
      onClick={handleClick}
      className="relative aspect-square rounded-2xl overflow-hidden group focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      <img src={track.thumbnail} alt={track.title} className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105" />
      {/* Gradient overlay */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
      {/* Play/pause badge */}
      <div className={clsx(
        'absolute inset-0 flex items-center justify-center transition-opacity duration-200',
        isCurrent ? 'opacity-100' : 'opacity-0 group-hover:opacity-100',
      )}>
        <div className="w-10 h-10 rounded-full bg-primary/90 flex items-center justify-center shadow-lg">
          {isCurrent && isPlaying
            ? <Pause className="w-4 h-4 text-black fill-current" />
            : <Play className="w-4 h-4 text-black fill-current ml-0.5" />}
        </div>
      </div>
      {/* Title */}
      <div className="absolute bottom-0 left-0 right-0 p-2">
        <p className="text-white text-[11px] font-semibold leading-tight line-clamp-2 text-left">{track.title}</p>
        <p className="text-white/60 text-[10px] truncate text-left mt-0.5">{track.channelTitle}</p>
      </div>
      {/* Active ring */}
      {isCurrent && <div className="absolute inset-0 ring-2 ring-inset ring-primary rounded-2xl pointer-events-none" />}
    </button>
  );
}

export default function Home() {
  const { data: trendingData, isLoading: trendingLoading } = useGetTrending({ country: 'US' });
  const { data: topPicksData, isLoading: topPicksLoading } = useSearchMusic({ q: 'top hits 2024' });

  const trendingTracks = trendingData?.items || [];
  const topPicksTracks = topPicksData?.items || [];
  
  const speedDial = topPicksTracks.slice(0, 9);

  return (
    <Layout>
      <div className="space-y-10">
        
        {/* Top Filters */}
        <section>
          <div className="flex gap-3 overflow-x-auto no-scrollbar pb-2">
            {FILTER_CHIPS.map((chip, i) => (
              <button 
                key={chip} 
                className={`px-4 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
                  i === 0 ? 'bg-primary text-black' : 'bg-white/10 hover:bg-white/20 text-white'
                }`}
              >
                {chip}
              </button>
            ))}
          </div>
        </section>

        {/* Speed Dial — 3×3 square grid */}
        <section>
          <div className="mb-4">
            <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-1">Start radio from a song</h2>
            <h1 className="text-2xl font-bold">Speed dial</h1>
          </div>
          
          <div className="grid grid-cols-3 gap-3">
            {topPicksLoading ? (
              Array(9).fill(0).map((_, i) => (
                <div key={i} className="aspect-square rounded-2xl bg-white/5 animate-pulse" />
              ))
            ) : (
              speedDial.map(track => (
                <SpeedDialCard key={track.id} track={track} queue={speedDial} />
              ))
            )}
          </div>
        </section>

        {/* Top Picks Shelf */}
        <section>
          <div className="mb-4">
            <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-1">For you</h2>
            <h1 className="text-2xl font-bold">Top Picks</h1>
          </div>
          
          <div className="flex overflow-x-auto no-scrollbar gap-5 pb-4">
            {topPicksLoading ? (
               <div className="flex items-center justify-center w-full h-48"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
            ) : (
               topPicksTracks.map(track => (
                 <TrackCard key={`picks-${track.id}`} track={track} queue={topPicksTracks} />
               ))
            )}
          </div>
        </section>
        
        {/* Genre Moods */}
        <section>
          <div className="mb-4">
            <h1 className="text-2xl font-bold">Moods & genres</h1>
          </div>
          <div className="flex gap-3 overflow-x-auto no-scrollbar pb-2">
            {GENRES.map(genre => (
              <div 
                key={genre} 
                className="h-12 px-6 bg-white/10 hover:bg-white/20 border-l-4 border-primary rounded-md flex items-center cursor-pointer transition-colors whitespace-nowrap shrink-0 font-medium"
              >
                {genre}
              </div>
            ))}
          </div>
        </section>

        {/* Trending */}
        <section>
          <div className="mb-4">
            <h1 className="text-2xl font-bold">Trending Now</h1>
          </div>
          
          <div className="flex overflow-x-auto no-scrollbar gap-5 pb-4">
            {trendingLoading ? (
               <div className="flex items-center justify-center w-full h-48"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
            ) : (
               trendingTracks.map(track => (
                 <TrackCard key={`trending-${track.id}`} track={track} queue={trendingTracks} />
               ))
            )}
          </div>
        </section>

      </div>
    </Layout>
  );
}
