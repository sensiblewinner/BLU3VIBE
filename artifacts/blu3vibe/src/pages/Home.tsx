import { useState } from 'react';
import { Layout } from '@/components/Layout';
import { TrackCard } from '@/components/TrackCard';
import { useGetTrending, useSearchMusic } from '@workspace/api-client-react';
import { usePlayerStore } from '@/hooks/use-player';
import type { MusicTrack } from '@/hooks/use-player';
import { usePlayHistory } from '@/hooks/use-play-history';
import { Loader2, Play, Pause, RefreshCw, Clock, TrendingUp, Music2, ListMusic, Disc3, Mic2 } from 'lucide-react';
import { clsx } from 'clsx';
import { usePlaylists } from '@/hooks/use-playlists';

type FilterChip = 'All' | 'Songs' | 'Playlists' | 'Albums' | 'Artists';
const FILTER_CHIPS: FilterChip[] = ['All', 'Songs', 'Playlists', 'Albums', 'Artists'];
const GENRES = ['Pop', 'Hip-Hop', 'R&B', 'Electronic', 'Rock', 'Jazz', 'Lo-Fi', 'Afrobeats', 'Latin', 'K-Pop'];

const SPEED_DIAL_QUERIES = [
  'top hits 2025 song',
  'viral songs 2025',
  'best pop songs',
  'trending music 2025',
  'summer hits song',
  'new music 2025',
  'chart toppers 2025',
  'popular hip hop song',
  'best r&b songs',
  'indie pop song',
  'electronic song 2025',
  'feel good songs',
];

// Exclude remixes, mixes, mashups, compilations, and playlist videos from Speed Dial
const MIX_PATTERN = /\b(remix|remixed|re-mix|mix(?:es|tape)?|mash-?up|medley|mega-?mix|mega mix|compil|playlist|collection|top \d+|best of|\d+ songs|\d+ hits|nonstop|non-stop)\b/i;

function isSingleTrack(track: { title: string }): boolean {
  return !MIX_PATTERN.test(track.title);
}

// Replace hqdefault (has letterbox bars) with sddefault (4:3, no bars) for square display
function squareFriendlyThumb(url: string): string {
  return url
    .replace('/hqdefault.jpg', '/sddefault.jpg')
    .replace('/hqdefault.webp', '/sddefault.jpg');
}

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
      className="relative aspect-square rounded-3xl overflow-hidden group focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      <img
        src={squareFriendlyThumb(track.thumbnail)}
        alt={track.title}
        className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-105"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
      <div className={clsx(
        'absolute inset-0 flex items-center justify-center transition-opacity duration-200',
        isCurrent ? 'opacity-100' : 'opacity-0 group-hover:opacity-100',
      )}>
        <div className="w-11 h-11 rounded-full bg-primary/90 flex items-center justify-center shadow-lg shadow-primary/30">
          {isCurrent && isPlaying
            ? <Pause className="w-5 h-5 text-black fill-current" />
            : <Play className="w-5 h-5 text-black fill-current ml-0.5" />}
        </div>
      </div>
      <div className="absolute bottom-0 left-0 right-0 p-2.5">
        <p className="text-white text-[11px] font-semibold leading-tight line-clamp-2 text-left drop-shadow">{track.title}</p>
        <p className="text-white/60 text-[10px] truncate text-left mt-0.5">{track.channelTitle}</p>
      </div>
      {isCurrent && (
        <div className="absolute inset-0 ring-2 ring-inset ring-primary rounded-3xl pointer-events-none" />
      )}
    </button>
  );
}

export default function Home() {
  const [queryIdx, setQueryIdx] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [activeFilter, setActiveFilter] = useState<FilterChip>('All');

  const { playlists } = usePlaylists();

  // Personal listening history
  const { recentlyPlayed, speedDialSuggestions } = usePlayHistory();
  const hasHistory = recentlyPlayed.length > 0;
  const hasPersonalDial = speedDialSuggestions.filter(isSingleTrack).length > 0;

  // Fallback data when user has no history yet
  const { data: trendingData, isLoading: trendingLoading } = useGetTrending({ country: 'US' });
  const { data: topPicksData, isLoading: topPicksLoading } = useSearchMusic({ q: 'top hits 2025' });
  const { data: dialData, isLoading: dialLoading, refetch: refetchDial } = useSearchMusic(
    { q: SPEED_DIAL_QUERIES[queryIdx] },
    { query: { enabled: !hasPersonalDial } }
  );

  const trendingTracks = trendingData?.items || [];
  const fallbackTopPicks = topPicksData?.items || [];

  // Fallback dial from API, filtered to singles
  const fallbackDialRaw = (dialData?.items || fallbackTopPicks).filter(isSingleTrack);

  // Top Picks: recently played (newest first) when available, else fallback
  const topPicksTracks = hasHistory ? recentlyPlayed : fallbackTopPicks;
  const topPicksIsPersonal = hasHistory;

  // Speed Dial: personal suggestions (liked + played) padded with API fallback up to 9
  const personalFiltered = speedDialSuggestions.filter(isSingleTrack);
  const padded = [...personalFiltered];
  for (const t of fallbackDialRaw) {
    if (padded.length >= 9) break;
    if (!padded.find(p => p.id === t.id)) padded.push(t);
  }
  const speedDial = hasPersonalDial ? padded.slice(0, 9) : fallbackDialRaw.slice(0, 9);
  const dialIsPersonal = hasPersonalDial;
  const isDialLoading = !hasPersonalDial && (dialLoading || topPicksLoading);

  const handleRefresh = () => {
    if (dialIsPersonal) return; // personal data — nothing to rotate
    setSpinning(true);
    const next = (queryIdx + 1 + Math.floor(Math.random() * (SPEED_DIAL_QUERIES.length - 1))) % SPEED_DIAL_QUERIES.length;
    setQueryIdx(next);
    refetchDial();
    setTimeout(() => setSpinning(false), 600);
  };

  return (
    <Layout>
      <div className="space-y-10">

        {/* Top Filters */}
        <section>
          <div className="flex gap-3 overflow-x-auto no-scrollbar pb-2">
            {FILTER_CHIPS.map((chip) => (
              <button
                key={chip}
                onClick={() => setActiveFilter(chip)}
                className={clsx(
                  'px-4 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-all',
                  activeFilter === chip
                    ? 'bg-primary text-black shadow-md shadow-primary/30 scale-105'
                    : 'bg-white/10 hover:bg-white/20 text-white',
                )}
              >
                {chip}
              </button>
            ))}
          </div>
        </section>

        {/* Speed Dial — 3×3 square grid */}
        {(activeFilter === 'All' || activeFilter === 'Songs') && <section>
          <div className="flex items-end justify-between mb-4">
            <div>
              {dialIsPersonal ? (
                <>
                  <div className="flex items-center gap-1.5 mb-1">
                    <TrendingUp className="w-3.5 h-3.5 text-primary" />
                    <h2 className="text-sm font-medium text-primary uppercase tracking-wider">Your most played</h2>
                  </div>
                  <h1 className="text-2xl font-bold">Speed dial</h1>
                </>
              ) : (
                <>
                  <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-1">Start radio from a song</h2>
                  <h1 className="text-2xl font-bold">Speed dial</h1>
                </>
              )}
            </div>
            {!dialIsPersonal && (
              <button
                onClick={handleRefresh}
                disabled={isDialLoading}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/8 hover:bg-white/15 text-muted-foreground hover:text-white text-xs font-medium transition-all disabled:opacity-40"
              >
                <RefreshCw className={clsx('w-3.5 h-3.5 transition-transform duration-500', spinning && 'rotate-180')} />
                Refresh
              </button>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {isDialLoading ? (
              Array(9).fill(0).map((_, i) => (
                <div key={i} className="aspect-square rounded-3xl bg-white/5 animate-pulse" />
              ))
            ) : (
              speedDial.map(track => (
                <SpeedDialCard key={track.id} track={track} queue={speedDial} />
              ))
            )}
          </div>
        </section>}

        {/* Top Picks / Recently Played */}
        {(activeFilter === 'All' || activeFilter === 'Songs') && <section>
          <div className="mb-4">
            {topPicksIsPersonal ? (
              <>
                <div className="flex items-center gap-1.5 mb-1">
                  <Clock className="w-3.5 h-3.5 text-primary" />
                  <h2 className="text-sm font-medium text-primary uppercase tracking-wider">Jump back in</h2>
                </div>
                <h1 className="text-2xl font-bold">Recently played</h1>
              </>
            ) : (
              <>
                <div className="flex items-center gap-1.5 mb-1">
                  <Music2 className="w-3.5 h-3.5 text-primary" />
                  <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">For you</h2>
                </div>
                <h1 className="text-2xl font-bold">Top Picks</h1>
              </>
            )}
          </div>

          <div className="flex overflow-x-auto no-scrollbar gap-5 pb-4">
            {!topPicksIsPersonal && topPicksLoading ? (
              <div className="flex items-center justify-center w-full h-48">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
              </div>
            ) : (
              topPicksTracks.map(track => (
                <TrackCard key={`picks-${track.id}`} track={track} queue={topPicksTracks} />
              ))
            )}
          </div>
        </section>}

        {/* Genre Moods */}
        {(activeFilter === 'All' || activeFilter === 'Playlists') && <section>
          <div className="mb-4">
            <div className="flex items-center gap-1.5 mb-1">
              <ListMusic className="w-3.5 h-3.5 text-primary" />
              <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Browse by</h2>
            </div>
            <h1 className="text-2xl font-bold">Moods & genres</h1>
          </div>
          <div className="flex gap-3 overflow-x-auto no-scrollbar pb-2">
            {GENRES.map(genre => (
              <div
                key={genre}
                className="h-12 px-6 bg-white/10 hover:bg-white/20 border-l-4 border-primary rounded-xl flex items-center cursor-pointer transition-colors whitespace-nowrap shrink-0 font-medium"
              >
                {genre}
              </div>
            ))}
          </div>
        </section>}

        {/* Your Playlists (visible when filter = Playlists or All) */}
        {(activeFilter === 'All' || activeFilter === 'Playlists') && playlists.length > 0 && (
          <section>
            <div className="mb-4">
              <div className="flex items-center gap-1.5 mb-1">
                <ListMusic className="w-3.5 h-3.5 text-primary" />
                <h2 className="text-sm font-medium text-primary uppercase tracking-wider">Your library</h2>
              </div>
              <h1 className="text-2xl font-bold">Your Playlists</h1>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {playlists.map((pl) => (
                <div key={pl.id} className="glass-panel rounded-2xl p-4 hover:bg-white/8 transition-colors cursor-pointer">
                  <div className="w-full aspect-square rounded-xl bg-primary/15 flex items-center justify-center mb-3">
                    <ListMusic className="w-10 h-10 text-primary/60" />
                  </div>
                  <p className="text-sm font-semibold truncate">{pl.name}</p>
                  <p className="text-xs text-muted-foreground">{pl.tracks.length} songs</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Trending Now / Albums */}
        {(activeFilter === 'All' || activeFilter === 'Albums' || activeFilter === 'Artists') && <section>
          <div className="mb-4">
            <div className="flex items-center gap-1.5 mb-1">
              {activeFilter === 'Artists'
                ? <Mic2 className="w-3.5 h-3.5 text-primary" />
                : activeFilter === 'Albums'
                  ? <Disc3 className="w-3.5 h-3.5 text-primary" />
                  : <TrendingUp className="w-3.5 h-3.5 text-primary" />}
              <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
                {activeFilter === 'Artists' ? 'Top artists' : activeFilter === 'Albums' ? 'New releases' : 'Charts'}
              </h2>
            </div>
            <h1 className="text-2xl font-bold">
              {activeFilter === 'Artists' ? 'Trending Artists' : activeFilter === 'Albums' ? 'Albums & EPs' : 'Trending Now'}
            </h1>
          </div>

          <div className="flex overflow-x-auto no-scrollbar gap-5 pb-4">
            {trendingLoading ? (
              <div className="flex items-center justify-center w-full h-48">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
              </div>
            ) : (
              trendingTracks.map(track => (
                <TrackCard key={`trending-${track.id}`} track={track} queue={trendingTracks} />
              ))
            )}
          </div>
        </section>}

      </div>
    </Layout>
  );
}
