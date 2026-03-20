import { ReactNode } from 'react';
import { BottomNav } from './BottomNav';
import { PlayerBar } from './PlayerBar';
import { Search } from 'lucide-react';
import { useLocation } from 'wouter';

interface LayoutProps {
  children: ReactNode;
  showSearch?: boolean;
}

export function Layout({ children, showSearch = true }: LayoutProps) {
  const [, setLocation] = useLocation();

  const handleSearch = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && e.currentTarget.value.trim()) {
      setLocation(`/search?q=${encodeURIComponent(e.currentTarget.value.trim())}`);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground pb-[140px]">
      {showSearch && (
        <header className="sticky top-0 z-30 bg-background/80 backdrop-blur-xl border-b border-white/5 py-4 px-4 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto flex items-center gap-4">
            <div className="flex items-center gap-2">
              <img src={`${import.meta.env.BASE_URL}images/logo-mark.png`} alt="BLU3VIBE" className="w-8 h-8 object-contain" />
              <h1 className="text-xl font-display font-bold neon-text hidden sm:block">BLU3VIBE</h1>
            </div>
            
            <div className="flex-1 max-w-2xl ml-auto relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
              <input 
                type="search" 
                placeholder="Search songs, artists, albums..." 
                onKeyDown={handleSearch}
                className="w-full bg-input/50 border border-white/10 rounded-full py-3 pl-12 pr-4 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary/50 transition-all placeholder:text-muted-foreground text-sm font-medium"
              />
            </div>
          </div>
        </header>
      )}

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {children}
      </main>

      <PlayerBar />
      <BottomNav />
    </div>
  );
}
