import { Layout } from '@/components/Layout';
import { TrackCard } from '@/components/TrackCard';
import { useSearchMusic } from '@workspace/api-client-react';
import { Loader2 } from 'lucide-react';
import { useSearch } from 'wouter';

export default function SearchPage() {
  const searchString = useSearch();
  const params = new URLSearchParams(searchString);
  const q = params.get('q') || '';

  const { data, isLoading, error } = useSearchMusic({ q }, { query: { enabled: !!q } });

  return (
    <Layout>
      <div className="space-y-6">
        <h2 className="text-2xl font-bold">
          {q ? `Search results for "${q}"` : 'Search'}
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

        {error && (
          <div className="p-4 bg-destructive/20 border border-destructive rounded-xl text-destructive">
            Failed to search music. Please try again later.
          </div>
        )}

        {data?.items && data.items.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data.items.map(track => (
              <TrackCard key={track.id} track={track} layout="horizontal" queue={data.items} />
            ))}
          </div>
        )}

        {data?.items && data.items.length === 0 && (
          <div className="text-center py-20 text-muted-foreground">
            No tracks found.
          </div>
        )}
      </div>
    </Layout>
  );
}
