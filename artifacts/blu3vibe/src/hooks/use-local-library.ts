import { useState, useEffect } from 'react';
import { MusicTrack } from '@workspace/api-client-react';

// A simple hook to manage saved tracks in local storage since we don't have an auth backend
export function useLocalLibrary() {
  const [savedTracks, setSavedTracks] = useState<MusicTrack[]>([]);
  const [downloadedTracks, setDownloadedTracks] = useState<MusicTrack[]>([]);

  useEffect(() => {
    const storedSaved = localStorage.getItem('blu3vibe_saved');
    const storedDownloaded = localStorage.getItem('blu3vibe_downloaded');
    
    if (storedSaved) {
      try { setSavedTracks(JSON.parse(storedSaved)); } catch (e) {}
    }
    if (storedDownloaded) {
      try { setDownloadedTracks(JSON.parse(storedDownloaded)); } catch (e) {}
    }
  }, []);

  const toggleSaveTrack = (track: MusicTrack) => {
    setSavedTracks(prev => {
      const isSaved = prev.some(t => t.id === track.id);
      const newTracks = isSaved 
        ? prev.filter(t => t.id !== track.id)
        : [...prev, track];
      
      localStorage.setItem('blu3vibe_saved', JSON.stringify(newTracks));
      window.dispatchEvent(new Event('blu3vibe:library'));
      return newTracks;
    });
  };

  const isSaved = (id: string) => savedTracks.some(t => t.id === id);

  const simulateDownload = (track: MusicTrack) => {
    if (downloadedTracks.some(t => t.id === track.id)) return;
    
    const newTracks = [...downloadedTracks, track];
    setDownloadedTracks(newTracks);
    localStorage.setItem('blu3vibe_downloaded', JSON.stringify(newTracks));
  };

  return {
    savedTracks,
    downloadedTracks,
    toggleSaveTrack,
    isSaved,
    simulateDownload
  };
}
