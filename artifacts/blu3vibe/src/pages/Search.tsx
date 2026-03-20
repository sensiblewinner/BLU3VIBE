import { useMemo } from 'react';
import { Layout } from '@/components/Layout';
import { TrackCard } from '@/components/TrackCard';
import { useSearchMusic } from '@workspace/api-client-react';
import type { MusicTrack } from '@workspace/api-client-react';
import { usePlayerStore } from '@/hooks/use-player';
import { Loader2, Music2, Users, ListMusic, Play } from 'lucide-react';
import { useSearch, useLocation } from 'wouter';

// ── Artist card ───────────────────────────────────────────────────────────────
function ArtistCard({ name, tracks }: { name: string; tracks: MusicTrack[] }) {
  const [, navigate] = useLocation();
  const avatar = tracks.find(t => t.channelTitle === name)?.thumbnail;

  return (
    <button
      onClick={() => navigate(`/search?q=${encodeURIComponent(name)}`)}
      className="flex flex-col items-center gap-2 p-3 rounded-2xl hover:bg-white/5 transition-colors group min-w-[100px]"
    >
      <div className="w-20 h-20 rounded-full overflow-hidden ring-2 ring-transparent group-hover:ring-primary/60 transition-all">
        {avatar
          ? <img src={avatar} alt={name} className="w-full h-full object-cover" />
          : <div className="w-full h-full bg-white/10 flex items-center justify-center">
              <Users className="w-8 h-8 text-muted-foreground" />
            </div>
        }
      </div>
      <p className="text-xs font-semibold text-center leading-tight line-clamp-2 max-w-[90px]">{name}</p>
    </button>
  );
}

// ── Playlist card ─────────────────────────────────────────────────────────────
function PlaylistCard({ track, queue }: { track: MusicTrack; queue: MusicTrack[] }) {
  const { playTrack, currentTrack, isPlaying, pause, resume } = usePlayerStore();
  const isCurrent = currentTrack?.id === track.id;

  return (
    <button
      onClick={() => isCurrent ? (isPlaying ? pause() : resume()) : playTrack(track, queue)}
      className="relative shrink-0 w-44 rounded-2xl overflow-hidden group focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      <div className="aspect-video w-full">
        <img src={track.thumbnail} alt={track.title} className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105" />
      </div>
      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />
      <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
        <div className="w-10 h-10 rounded-full bg-primary/90 flex items-center justify-center shadow-lg">
          <Play className="w-4 h-4 text-black fill-current ml-0.5" />
        </div>
      </div>
      <div className="absolute bottom-0 left-0 right-0 p-2.5">
        <p className="text-white text-[11px] font-semibold line-clamp-2 text-left">{track.title}</p>
        <p className="text-white/50 text-[10px] truncate text-left mt-0.5">{track.channelTitle}</p>
      </div>
      {isCurrent && <div className="absolute inset-0 ring-2 ring-inset ring-primary rounded-2xl pointer-events-none" />}
    </button>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function SearchPage() {
  const searchString = useSearch();
  const params = new URLSearchParams(searchString);
  const q = params.get('q') || '';
  const isCategory = params.get('category') === '1';

  // Genre label — e.g. "Pop music" → "Pop"
  const genreLabel = isCategory ? q.replace(/\s+music$/i, '') : q;

  // Primary songs search
  const { data: songsData, isLoading: songsLoading } = useSearchMusic(
    { q },
    { query: { enabled: !!q } },
  );

  // Secondary playlist search — always fetch when there's a query
  const playlistQuery = isCategory ? `${genreLabel} playlist mix` : q ? `${q} playlist` : '';
  const { data: playlistData, isLoading: playlistLoading } = useSearchMusic(
    { q: playlistQuery },
    { query: { enabled: !!playlistQuery } },
  );

  const songs = songsData?.items ?? [];
  const playlistTracks = playlistData?.items ?? [];

  // Derive unique artists from song channelTitles
  const artists = useMemo(() => {
    if (!songs.length) return [];
    const seen = new Set<string>();
    const result: string[] = [];
    for (const t of songs) {
      const name = t.channelTitle
        .replace(/\s*-\s*Topic\s*$/i, '')
        .replace(/\s*VEVO\s*$/i, '')
        .replace(/\s*Official\s*$/i, '')
        .trim();
      if (name && !seen.has(name)) {
        seen.add(name);
        result.push(name);
      }
    }
    return result.slice(0, 10);
  }, [songs]);

  const isLoading = songsLoading || playlistLoading;

  // ── Generic keyword search layout ─────────────────────────────────────────
  if (!isCategory) {
    return (
      <Layout>
        <div className="space-y-8">
          <h2 className="text-2xl font-bold">
            {q ? `Results for "${q}"` : 'Search'}
          </h2>

          {!q && (
            <div className="text-center py-20 text-muted-foreground">
              Type something in the search bar above to find music.
            </div>
          )}

          {isLoading && (
            <div className="flex justify-center py-20">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
          )}

          {!isLoading && q && (
            <>
              {/* Artists */}
              {artists.length > 0 && (
                <section>
                  <div className="flex items-center gap-2 mb-4">
                    <Users className="w-4 h-4 text-primary" />
                    <h3 className="text-xl font-bold">Artists</h3>
                  </div>
                  <div className="flex gap-2 overflow-x-auto no-scrollbar pb-2">
                    {artists.map(name => (
                      <ArtistCard key={name} name={name} tracks={songs} />
                    ))}
                  </div>
                </section>
              )}

              {/* Songs */}
              {songs.length > 0 && (
                <section>
                  <div className="flex items-center gap-2 mb-4">
                    <Music2 className="w-4 h-4 text-primary" />
                    <h3 className="text-xl font-bold">Songs</h3>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {songs.map(track => (
                      <TrackCard key={track.id} track={track} layout="horizontal" queue={songs} />
                    ))}
                  </div>
                </section>
              )}

              {/* Playlists */}
              {playlistTracks.length > 0 && (
                <section>
                  <div className="flex items-center gap-2 mb-4">
                    <ListMusic className="w-4 h-4 text-primary" />
                    <h3 className="text-xl font-bold">Playlists & Mixes</h3>
                  </div>
                  <div className="flex gap-4 overflow-x-auto no-scrollbar pb-4">
                    {playlistTracks.map(track => (
                      <PlaylistCard key={track.id} track={track} queue={playlistTracks} />
                    ))}
                  </div>
                </section>
              )}

              {songs.length === 0 && playlistTracks.length === 0 && (
                <div className="text-center py-20 text-muted-foreground">No tracks found.</div>
              )}
            </>
          )}
        </div>
      </Layout>
    );
  }

  // ── Category / genre search layout ────────────────────────────────────────
  return (
    <Layout>
      <div className="space-y-10">

        <div>
          <p className="text-sm text-primary font-medium uppercase tracking-wider mb-1">Genre</p>
          <h2 className="text-3xl font-bold">{genreLabel}</h2>
        </div>

        {isLoading && (
          <div className="flex justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        )}

        {!isLoading && (
          <>
            {/* Artists */}
            {artists.length > 0 && (
              <section>
                <div className="flex items-center gap-2 mb-4">
                  <Users className="w-4 h-4 text-primary" />
                  <h3 className="text-xl font-bold">Artists</h3>
                </div>
                <div className="flex gap-2 overflow-x-auto no-scrollbar pb-2">
                  {artists.map(name => (
                    <ArtistCard key={name} name={name} tracks={songs} />
                  ))}
                </div>
              </section>
            )}

            {/* Top Songs */}
            {songs.length > 0 && (
              <section>
                <div className="flex items-center gap-2 mb-4">
                  <Music2 className="w-4 h-4 text-primary" />
                  <h3 className="text-xl font-bold">Top Songs</h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {songs.map(track => (
                    <TrackCard key={track.id} track={track} layout="horizontal" queue={songs} />
                  ))}
                </div>
              </section>
            )}

            {/* Playlists */}
            {playlistTracks.length > 0 && (
              <section>
                <div className="flex items-center gap-2 mb-4">
                  <ListMusic className="w-4 h-4 text-primary" />
                  <h3 className="text-xl font-bold">Playlists & Mixes</h3>
                </div>
                <div className="flex gap-4 overflow-x-auto no-scrollbar pb-4">
                  {playlistTracks.map(track => (
                    <PlaylistCard key={track.id} track={track} queue={playlistTracks} />
                  ))}
                </div>
              </section>
            )}

            {songs.length === 0 && playlistTracks.length === 0 && (
              <div className="text-center py-20 text-muted-foreground">No content found for this genre.</div>
            )}
          </>
        )}
      </div>
    </Layout>
  );
}
