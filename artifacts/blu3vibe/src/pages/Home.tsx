import { Layout } from '@/components/Layout';
import { TrackCard } from '@/components/TrackCard';
import { useGetTrending, useSearchMusic } from '@workspace/api-client-react';
import { Loader2 } from 'lucide-react';

const FILTER_CHIPS = ['All', 'Songs', 'Playlists', 'Albums', 'Artists'];
const GENRES = ['Pop', 'Hip-Hop', 'R&B', 'Electronic', 'Rock', 'Jazz', 'Lo-Fi', 'Afrobeats', 'Latin', 'K-Pop'];

export default function Home() {
  const { data: trendingData, isLoading: trendingLoading } = useGetTrending({ country: 'US' });
  const { data: topPicksData, isLoading: topPicksLoading } = useSearchMusic({ q: 'top hits 2024' });

  const trendingTracks = trendingData?.items || [];
  const topPicksTracks = topPicksData?.items || [];
  
  const quickPicks = topPicksTracks.slice(0, 16);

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

        {/* Quick Picks / Speed Dial */}
        <section>
          <div className="mb-4">
            <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-1">Start radio from a song</h2>
            <h1 className="text-2xl font-bold">Quick picks</h1>
          </div>
          
          <div className="grid grid-rows-4 grid-flow-col auto-cols-[85vw] sm:auto-cols-[300px] lg:auto-cols-[350px] gap-x-4 gap-y-2 overflow-x-auto pb-4 no-scrollbar">
            {topPicksLoading ? (
              Array(16).fill(0).map((_, i) => <div key={i} className="h-[64px] bg-white/5 rounded-lg animate-pulse" />)
            ) : (
              quickPicks.map(track => (
                <TrackCard key={track.id} track={track} layout="horizontal" queue={quickPicks} />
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
