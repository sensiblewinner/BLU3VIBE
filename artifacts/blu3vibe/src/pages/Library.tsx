import { useState, useRef, useEffect } from 'react';
import { Layout } from '@/components/Layout';
import { TrackCard } from '@/components/TrackCard';
import { useLocalLibrary } from '@/hooks/use-local-library';
import { usePlaylists, type Playlist } from '@/hooks/use-playlists';
import { usePlayerStore } from '@/hooks/use-player';
import {
  Library as LibraryIcon, ListMusic, Plus, Pencil, Trash2,
  ChevronLeft, Play, Music2, Check, X,
} from 'lucide-react';
import { clsx } from 'clsx';

type Tab = 'songs' | 'playlists';

export default function Library() {
  const { savedTracks } = useLocalLibrary();
  const { playlists, createPlaylist, deletePlaylist, renamePlaylist, removeTrackFromPlaylist } = usePlaylists();
  const { playTrack } = usePlayerStore();

  const [tab, setTab] = useState<Tab>('songs');
  const [selectedPlaylist, setSelectedPlaylist] = useState<Playlist | null>(null);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameVal, setRenameVal] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const createInputRef = useRef<HTMLInputElement>(null);
  const renameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (creating) createInputRef.current?.focus();
  }, [creating]);

  useEffect(() => {
    if (renamingId) renameInputRef.current?.focus();
  }, [renamingId]);

  // Keep selectedPlaylist in sync when playlists update (e.g. track removed)
  useEffect(() => {
    if (!selectedPlaylist) return;
    const updated = playlists.find((p) => p.id === selectedPlaylist.id);
    if (updated) setSelectedPlaylist(updated);
    else setSelectedPlaylist(null);
  }, [playlists]);

  const handleCreate = () => {
    if (!newName.trim()) { setCreating(false); return; }
    createPlaylist(newName);
    setNewName('');
    setCreating(false);
  };

  const handleRename = (id: string) => {
    if (renameVal.trim()) renamePlaylist(id, renameVal);
    setRenamingId(null);
    setRenameVal('');
  };

  const handleDelete = (id: string) => {
    deletePlaylist(id);
    setConfirmDeleteId(null);
    if (selectedPlaylist?.id === id) setSelectedPlaylist(null);
  };

  // ── Playlist detail view ──────────────────────────────────────────────────
  if (selectedPlaylist) {
    const pl = playlists.find((p) => p.id === selectedPlaylist.id) ?? selectedPlaylist;
    return (
      <Layout>
        <div className="space-y-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSelectedPlaylist(null)}
              className="p-2 rounded-xl hover:bg-white/10 text-muted-foreground hover:text-white transition-colors"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <div className="flex-1 min-w-0">
              <h2 className="text-2xl font-bold truncate">{pl.name}</h2>
              <p className="text-muted-foreground text-sm">{pl.tracks.length} songs</p>
            </div>
            {pl.tracks.length > 0 && (
              <button
                onClick={() => playTrack(pl.tracks[0], pl.tracks)}
                className="flex items-center gap-2 px-4 py-2 bg-primary text-black rounded-full text-sm font-semibold hover:scale-105 transition-transform"
              >
                <Play className="w-4 h-4 fill-current" />
                Play all
              </button>
            )}
          </div>

          {pl.tracks.length === 0 ? (
            <div className="text-center py-24 glass-panel rounded-3xl">
              <Music2 className="w-14 h-14 text-muted-foreground mx-auto mb-4 opacity-40" />
              <h3 className="text-lg font-bold mb-2">This playlist is empty</h3>
              <p className="text-muted-foreground text-sm max-w-xs mx-auto">
                Search for songs and use the track menu to add them to this playlist.
              </p>
            </div>
          ) : (
            <div className="space-y-1">
              {pl.tracks.map((track) => (
                <div key={track.id} className="group relative flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-white/6 transition-colors">
                  <img src={track.thumbnail} alt="" className="w-11 h-11 rounded-xl object-cover shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold truncate">{track.title}</p>
                    <p className="text-xs text-muted-foreground truncate">{track.channelTitle}</p>
                  </div>
                  <button
                    onClick={() => playTrack(track, pl.tracks)}
                    className="opacity-0 group-hover:opacity-100 p-2 rounded-lg hover:bg-white/10 text-muted-foreground hover:text-primary transition-all"
                  >
                    <Play className="w-4 h-4 fill-current" />
                  </button>
                  <button
                    onClick={() => removeTrackFromPlaylist(pl.id, track.id)}
                    className="opacity-0 group-hover:opacity-100 p-2 rounded-lg hover:bg-white/10 text-muted-foreground hover:text-red-400 transition-all"
                    aria-label="Remove from playlist"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </Layout>
    );
  }

  // ── Main library view ─────────────────────────────────────────────────────
  return (
    <Layout>
      <div className="space-y-8">
        {/* Header */}
        <div className="flex items-center gap-3 border-b border-white/10 pb-6">
          <div className="p-3 bg-primary/20 rounded-xl text-primary">
            <LibraryIcon className="w-8 h-8" />
          </div>
          <div className="flex-1">
            <h2 className="text-3xl font-display font-bold">Your Library</h2>
            <p className="text-muted-foreground">
              {savedTracks.length} saved songs · {playlists.length} playlists
            </p>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 bg-white/5 rounded-xl p-1 w-fit">
          {(['songs', 'playlists'] as Tab[]).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={clsx(
                'px-5 py-2 rounded-lg text-sm font-semibold capitalize transition-all',
                tab === t ? 'bg-primary text-black shadow' : 'text-muted-foreground hover:text-white',
              )}
            >
              {t === 'songs' ? `Songs (${savedTracks.length})` : `Playlists (${playlists.length})`}
            </button>
          ))}
        </div>

        {/* Songs tab */}
        {tab === 'songs' && (
          savedTracks.length === 0 ? (
            <div className="text-center py-32 glass-panel rounded-3xl">
              <LibraryIcon className="w-16 h-16 text-muted-foreground mx-auto mb-4 opacity-50" />
              <h3 className="text-xl font-bold mb-2">It's quiet in here</h3>
              <p className="text-muted-foreground max-w-sm mx-auto">
                You haven't saved any tracks yet. Tap the heart on any track to save it here.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {savedTracks.map(track => (
                <TrackCard key={track.id} track={track} layout="horizontal" queue={savedTracks} />
              ))}
            </div>
          )
        )}

        {/* Playlists tab */}
        {tab === 'playlists' && (
          <div className="space-y-6">
            {/* Create playlist */}
            {creating ? (
              <div className="flex items-center gap-2 p-3 bg-white/5 border border-primary/30 rounded-xl">
                <ListMusic className="w-5 h-5 text-primary shrink-0" />
                <input
                  ref={createInputRef}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') handleCreate(); if (e.key === 'Escape') { setCreating(false); setNewName(''); } }}
                  placeholder="Playlist name…"
                  className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                />
                <button onClick={handleCreate} className="p-1.5 rounded-lg bg-primary/20 hover:bg-primary/30 text-primary transition-colors">
                  <Check className="w-4 h-4" />
                </button>
                <button onClick={() => { setCreating(false); setNewName(''); }} className="p-1.5 rounded-lg hover:bg-white/10 text-muted-foreground transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                onClick={() => setCreating(true)}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary/15 hover:bg-primary/25 text-primary font-semibold text-sm transition-colors"
              >
                <Plus className="w-4 h-4" />
                New playlist
              </button>
            )}

            {/* Playlist grid */}
            {playlists.length === 0 ? (
              <div className="text-center py-24 glass-panel rounded-3xl">
                <ListMusic className="w-16 h-16 text-muted-foreground mx-auto mb-4 opacity-40" />
                <h3 className="text-xl font-bold mb-2">No playlists yet</h3>
                <p className="text-muted-foreground max-w-sm mx-auto">
                  Create your first playlist above, then add songs to it from the track menu.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {playlists.map((pl) => (
                  <div
                    key={pl.id}
                    className="group glass-panel rounded-2xl p-4 hover:bg-white/8 transition-all cursor-pointer relative"
                    onClick={() => setSelectedPlaylist(pl)}
                  >
                    {/* Playlist art */}
                    <div className="w-full aspect-square rounded-xl bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center mb-3 relative overflow-hidden">
                      {pl.tracks.slice(0, 4).length === 4 ? (
                        <div className="grid grid-cols-2 w-full h-full">
                          {pl.tracks.slice(0, 4).map((t) => (
                            <img key={t.id} src={t.thumbnail} alt="" className="w-full h-full object-cover" />
                          ))}
                        </div>
                      ) : pl.tracks.length > 0 ? (
                        <img src={pl.tracks[0].thumbnail} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <ListMusic className="w-10 h-10 text-primary/50" />
                      )}
                      {/* Play overlay */}
                      {pl.tracks.length > 0 && (
                        <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                          <button
                            onClick={(e) => { e.stopPropagation(); playTrack(pl.tracks[0], pl.tracks); }}
                            className="w-10 h-10 rounded-full bg-primary flex items-center justify-center text-black"
                          >
                            <Play className="w-5 h-5 fill-current ml-0.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Playlist name (editable inline) */}
                    {renamingId === pl.id ? (
                      <input
                        ref={renameInputRef}
                        value={renameVal}
                        onChange={(e) => setRenameVal(e.target.value)}
                        onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') handleRename(pl.id); if (e.key === 'Escape') setRenamingId(null); }}
                        onBlur={() => handleRename(pl.id)}
                        onClick={(e) => e.stopPropagation()}
                        className="w-full bg-transparent border-b border-primary text-sm font-semibold outline-none pb-0.5"
                      />
                    ) : (
                      <p className="text-sm font-semibold truncate">{pl.name}</p>
                    )}
                    <p className="text-xs text-muted-foreground mt-0.5">{pl.tracks.length} songs</p>

                    {/* Actions */}
                    <div
                      className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        onClick={() => { setRenamingId(pl.id); setRenameVal(pl.name); }}
                        className="p-1.5 rounded-lg bg-black/40 hover:bg-white/20 text-white transition-colors"
                        aria-label="Rename"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      {confirmDeleteId === pl.id ? (
                        <>
                          <button
                            onClick={() => handleDelete(pl.id)}
                            className="px-2 py-1 rounded-lg bg-red-500/80 hover:bg-red-500 text-white text-[10px] font-bold transition-colors"
                          >
                            Delete
                          </button>
                          <button
                            onClick={() => setConfirmDeleteId(null)}
                            className="p-1.5 rounded-lg bg-black/40 hover:bg-white/20 text-white transition-colors"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </>
                      ) : (
                        <button
                          onClick={() => setConfirmDeleteId(pl.id)}
                          className="p-1.5 rounded-lg bg-black/40 hover:bg-red-500/60 text-white transition-colors"
                          aria-label="Delete"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </Layout>
  );
}
