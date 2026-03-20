import { Layout } from '@/components/Layout';
import { TrackCard } from '@/components/TrackCard';
import { useGetTrending, useSearchMusic } from '@workspace/api-client-react';
import { Sparkles, Zap, Flame, Loader2 } from 'lucide-react';
import { Link } from 'wouter';

const GENRES = ['Pop', 'Hip-Hop', 'R&B', 'Electronic', 'Rock', 'Jazz', 'Lo-Fi', 'Afrobeats', 'Latin', 'K-Pop'];

export default function Home() {
  // Use trending for the main sections
  const { data: trendingData, isLoading: trendingLoading } = useGetTrending({ country: 'US' });
  
  // Use a generic search to populate "Top Picks" to vary the content
  const { data: topPicksData, isLoading: topPicksLoading } = useSearchMusic({ q: 'top hits 2024' });

  const trendingTracks = trendingData?.items || [];
  const topPicksTracks = topPicksData?.items || [];
  
  // Speed Dial (just take first few of top picks)
  const speedDial = topPicksTracks.slice(0, 4);

  return (
    <Layout>
      <div className="space-y-12">
        
        {/* Speed Dial Section */}
        <section>
          <div className="flex items-center gap-2 mb-6">
            <Zap className="w-5 h-5 text-accent" />
            <h2 className="text-2xl font-bold">Speed Dial</h2>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {topPicksLoading ? (
              Array(4).fill(0).map((_, i) => <div key={i} className="h-20 bg-card rounded-2xl animate-pulse" />)
            ) : (
              speedDial.map(track => (
                <div key={track.id} className="relative overflow-hidden rounded-2xl aspect-[3/1] group cursor-pointer glass-panel-hover p-2 flex items-center gap-3">
                  <img src={track.thumbnail} className="w-12 h-12 rounded-lg object-cover" alt="" />
                  <p className="font-semibold text-sm truncate pr-2">{track.title}</p>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Categories / Genres */}
        <section>
          <div className="flex gap-3 overflow-x-auto no-scrollbar pb-4">
            {GENRES.map(genre => (
              <Link 
                key={genre} 
                href={`/explore?genre=${genre}`}
                className="px-6 py-2.5 rounded-full border border-white/10 bg-white/5 hover:bg-primary hover:text-primary-foreground hover:border-primary transition-colors whitespace-nowrap font-medium text-sm"
              >
                {genre}
              </Link>
            ))}
          </div>
        </section>

        {/* Top Picks */}
        <section>
          <div className="flex items-center gap-2 mb-6">
            <Sparkles className="w-5 h-5 text-primary" />
            <h2 className="text-2xl font-bold">Top Picks for You</h2>
          </div>
          
          <div className="flex overflow-x-auto no-scrollbar gap-6 pb-6 -mx-4 px-4 sm:mx-0 sm:px-0">
            {topPicksLoading ? (
               <div className="flex items-center justify-center w-full h-48"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
            ) : (
               topPicksTracks.map(track => (
                 <TrackCard key={`picks-${track.id}`} track={track} queue={topPicksTracks} />
               ))
            )}
          </div>
        </section>

        {/* Trending */}
        <section>
          <div className="flex items-center gap-2 mb-6">
            <Flame className="w-5 h-5 text-destructive" />
            <h2 className="text-2xl font-bold">Trending Now</h2>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {trendingLoading ? (
               <div className="col-span-full flex justify-center py-10"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
            ) : (
               trendingTracks.map((track, idx) => (
                 <TrackCard key={`trending-${track.id}`} track={track} rank={idx + 1} layout="horizontal" queue={trendingTracks} />
               ))
            )}
          </div>
        </section>

      </div>
    </Layout>
  );
}
