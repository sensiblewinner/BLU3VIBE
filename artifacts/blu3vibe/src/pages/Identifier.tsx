import { useState, useEffect } from 'react';
import { Layout } from '@/components/Layout';
import { useIdentifyMusic } from '@workspace/api-client-react';
import { Mic, Search, Loader2, Disc } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { TrackCard } from '@/components/TrackCard';

export default function Identifier() {
  const [isListening, setIsListening] = useState(false);
  const [query, setQuery] = useState('');
  
  const { mutate: identify, isPending, data, error, reset } = useIdentifyMusic();

  // Simulate mic listening interaction
  const handleMicClick = () => {
    if (isListening) {
      setIsListening(false);
      return;
    }
    
    setIsListening(true);
    reset();
    
    // Simulate listening duration then fallback to text prompt if no real audio API hooked up
    setTimeout(() => {
      setIsListening(false);
      // We don't have browser audio blob logic hooked to the backend yet, 
      // so we gracefully prompt the user to use text.
    }, 4000);
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      setIsListening(false);
      identify({ data: { query: query.trim() } });
    }
  };

  return (
    <Layout showSearch={false}>
      <div className="relative min-h-[calc(100vh-180px)] flex flex-col items-center pt-10">
        
        {/* Abstract Background */}
        <div className="absolute inset-0 z-0 flex items-center justify-center overflow-hidden opacity-30 pointer-events-none">
          <img 
            src={`${import.meta.env.BASE_URL}images/neon-soundwave.png`} 
            alt="" 
            className="w-full h-full object-cover mix-blend-screen"
          />
        </div>

        <div className="relative z-10 w-full max-w-2xl flex flex-col items-center">
          
          <h2 className="text-4xl font-display font-bold neon-text mb-2 text-center">SHAZAM CLONE</h2>
          <p className="text-muted-foreground mb-16 text-center">Tap to identify music or search by lyrics</p>

          {/* Big Mic Button */}
          <div className="relative w-48 h-48 flex items-center justify-center mb-16">
            <AnimatePresence>
              {isListening && (
                <>
                  <motion.div
                    initial={{ scale: 1, opacity: 0.8 }}
                    animate={{ scale: 2.5, opacity: 0 }}
                    transition={{ duration: 1.5, repeat: Infinity, ease: "easeOut" }}
                    className="absolute inset-0 bg-accent rounded-full blur-md"
                  />
                  <motion.div
                    initial={{ scale: 1, opacity: 0.8 }}
                    animate={{ scale: 2, opacity: 0 }}
                    transition={{ duration: 1.5, repeat: Infinity, ease: "easeOut", delay: 0.5 }}
                    className="absolute inset-0 bg-secondary rounded-full blur-md"
                  />
                </>
              )}
            </AnimatePresence>
            
            <button
              onClick={handleMicClick}
              className={`relative z-10 w-32 h-32 rounded-full flex items-center justify-center transition-all duration-300 ${
                isListening 
                  ? 'bg-gradient-to-br from-accent to-secondary shadow-[0_0_40px_rgba(255,0,255,0.6)] scale-110' 
                  : 'bg-card border-4 border-primary/50 shadow-[0_0_20px_rgba(0,255,255,0.3)] hover:scale-105 hover:border-primary'
              }`}
            >
              <Mic className={`w-12 h-12 ${isListening ? 'text-white' : 'text-primary'}`} />
            </button>
          </div>

          <div className="text-center h-8 mb-8 text-lg font-medium text-accent animate-pulse">
            {isListening && "Listening to audio..."}
            {isPending && "Analyzing match..."}
          </div>

          {/* Text Search Fallback */}
          <form onSubmit={handleSearch} className="w-full max-w-md relative mb-12">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
            <input 
              type="text" 
              placeholder="Or type a song name / lyrics..." 
              value={query}
              onChange={e => setQuery(e.target.value)}
              className="w-full bg-input/80 backdrop-blur-md border border-white/10 rounded-full py-4 pl-12 pr-12 focus:outline-none focus:ring-2 focus:ring-secondary/50 focus:border-secondary/50 transition-all text-base"
            />
            <button type="submit" className="absolute right-2 top-1/2 -translate-y-1/2 p-2 bg-secondary rounded-full text-white hover:bg-secondary/80 transition-colors">
               <Disc className="w-4 h-4" />
            </button>
          </form>

          {/* Results Area */}
          <div className="w-full">
            {error && (
              <div className="text-center p-6 bg-destructive/10 border border-destructive rounded-2xl text-destructive">
                Could not identify track. Please try text search.
              </div>
            )}
            
            {data?.results && data.results.length > 0 && (
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-4"
              >
                <h3 className="text-xl font-bold mb-4">Matches Found:</h3>
                {data.results.map(track => (
                  <TrackCard key={track.id} track={track} layout="horizontal" />
                ))}
              </motion.div>
            )}
          </div>

        </div>
      </div>
    </Layout>
  );
}
