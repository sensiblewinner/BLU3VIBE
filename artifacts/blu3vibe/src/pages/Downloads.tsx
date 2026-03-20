import { Layout } from '@/components/Layout';
import { TrackCard } from '@/components/TrackCard';
import { useLocalLibrary } from '@/hooks/use-local-library';
import { Download } from 'lucide-react';

export default function Downloads() {
  const { downloadedTracks } = useLocalLibrary();

  return (
    <Layout>
      <div className="space-y-8">
        <div className="flex items-center gap-3 border-b border-white/10 pb-6">
          <div className="p-3 bg-secondary/20 rounded-xl text-secondary">
            <Download className="w-8 h-8" />
          </div>
          <div>
            <h2 className="text-3xl font-display font-bold">Downloads</h2>
            <p className="text-muted-foreground">{downloadedTracks.length} tracks available offline</p>
          </div>
        </div>

        {downloadedTracks.length === 0 ? (
          <div className="text-center py-32 glass-panel rounded-3xl border-dashed border-2">
            <Download className="w-16 h-16 text-muted-foreground mx-auto mb-4 opacity-50" />
            <h3 className="text-xl font-bold mb-2">No downloads yet</h3>
            <p className="text-muted-foreground max-w-sm mx-auto">
              Tracks you download will appear here so you can listen to them even when you're offline.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {downloadedTracks.map(track => (
              <TrackCard key={track.id} track={track} layout="horizontal" queue={downloadedTracks} />
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}
