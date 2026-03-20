import { ReactNode } from 'react';
import { BottomNav } from './BottomNav';
import { PlayerBar } from './PlayerBar';
import { Sidebar } from './Sidebar';
import { Search, Mic2 } from 'lucide-react';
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
    <div className="min-h-screen bg-[#060d18] text-foreground flex flex-col md:flex-row">
      <Sidebar />
      
      <div className="flex-1 flex flex-col min-w-0 md:ml-[72px] lg:ml-[240px] pb-[130px] md:pb-[90px]">
        {showSearch && (
          <header className="sticky top-0 z-30 bg-[#060d18]/95 backdrop-blur-sm border-b border-primary/5 px-4 py-3 flex items-center justify-between gap-4 h-16 md:h-20">
            <div className="flex items-center gap-2 md:hidden">
              <img src={`${import.meta.env.BASE_URL}images/logo-mark.png`} alt="BLU3VIBE" className="w-8 h-8 object-contain" />
            </div>
            
            <div className="flex-1 max-w-2xl mx-auto flex items-center gap-4">
              <div className="relative w-full">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                <input 
                  type="search" 
                  placeholder="Search songs, artists, albums..." 
                  onKeyDown={handleSearch}
                  className="w-full bg-[#0d1b30] border border-primary/10 rounded-full py-2.5 pl-12 pr-4 focus:outline-none focus:border-primary/40 focus:bg-[#0f2040] transition-colors placeholder:text-muted-foreground text-sm"
                />
              </div>
              <button className="hidden sm:flex items-center justify-center w-10 h-10 rounded-full bg-[#0d1b30] border border-primary/10 hover:border-primary/40 hover:bg-[#0f2040] shrink-0 transition-colors">
                <Mic2 className="w-5 h-5 text-white" />
              </button>
            </div>
            
            <div className="w-8 md:hidden" />
          </header>
        )}

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 w-full max-w-[1600px] mx-auto">
          {children}
        </main>
      </div>

      <PlayerBar />
      <BottomNav />
    </div>
  );
}
