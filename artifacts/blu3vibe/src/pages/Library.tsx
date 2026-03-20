import { Layout } from '@/components/Layout';
import { TrackCard } from '@/components/TrackCard';
import { useLocalLibrary } from '@/hooks/use-local-library';
import { Library as LibraryIcon } from 'lucide-react';

export default function Library() {
  const { savedTracks } = useLocalLibrary();

  return (
    <Layout>
      <div className="space-y-8">
        <div className="flex items-center gap-3 border-b border-white/10 pb-6">
          <div className="p-3 bg-primary/20 rounded-xl text-primary">
            <LibraryIcon className="w-8 h-8" />
          </div>
          <div>
            <h2 className="text-3xl font-display font-bold">Your Library</h2>
            <p className="text-muted-foreground">{savedTracks.length} saved tracks</p>
          </div>
        </div>

        {savedTracks.length === 0 ? (
          <div className="text-center py-32 glass-panel rounded-3xl">
            <LibraryIcon className="w-16 h-16 text-muted-foreground mx-auto mb-4 opacity-50" />
            <h3 className="text-xl font-bold mb-2">It's quiet in here</h3>
            <p className="text-muted-foreground max-w-sm mx-auto">
              You haven't saved any tracks yet. Explore the home page and click the heart icon on a track to save it to your library.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {savedTracks.map(track => (
              <TrackCard key={track.id} track={track} layout="horizontal" queue={savedTracks} />
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}
