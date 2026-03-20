import { Home, Compass, Library, Download, Mic2, Disc3 } from 'lucide-react';
import { Link, useLocation } from 'wouter';
import { clsx } from 'clsx';
import { motion } from 'framer-motion';

const NAV_ITEMS = [
  { path: '/', label: 'Home', icon: Home },
  { path: '/explore', label: 'Explore', icon: Compass },
  { path: '/samples', label: 'Samples', icon: Disc3 },
  { path: '/library', label: 'Library', icon: Library },
  { path: '/downloads', label: 'Downloads', icon: Download },
];

export function BottomNav() {
  const [location] = useLocation();

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-xl border-t border-white/5 pb-safe">
      <div className="flex items-center justify-around max-w-lg mx-auto px-2 py-3 relative">
        
        {NAV_ITEMS.map((item) => {
          const isActive = location === item.path;
          return (
            <Link key={item.path} href={item.path} className="flex flex-col items-center gap-1 p-2 relative group">
              <item.icon className={clsx(
                "w-6 h-6 transition-all duration-300",
                isActive ? "text-primary drop-shadow-[0_0_8px_rgba(0,255,255,0.8)]" : "text-muted-foreground group-hover:text-foreground"
              )} />
              <span className={clsx(
                "text-[10px] font-medium transition-colors",
                isActive ? "text-primary" : "text-muted-foreground group-hover:text-foreground"
              )}>
                {item.label}
              </span>
              
              {isActive && (
                <motion.div 
                  layoutId="bottom-nav-indicator"
                  className="absolute -top-3 left-1/2 -translate-x-1/2 w-8 h-1 bg-gradient-to-b from-primary to-transparent rounded-t-full opacity-50 blur-[2px]"
                />
              )}
            </Link>
          );
        })}

        {/* Floating Identifier Button */}
        <div className="absolute -top-6 right-6 sm:right-auto sm:left-full sm:ml-4">
          <Link href="/identify" className="block relative group">
            <div className="absolute inset-0 bg-secondary rounded-full blur-md opacity-40 group-hover:opacity-80 transition-opacity" />
            <div className="relative w-14 h-14 bg-gradient-to-br from-secondary to-accent rounded-full flex items-center justify-center shadow-lg shadow-black/50 border border-white/20 transform group-hover:scale-105 transition-transform">
              <Mic2 className="w-6 h-6 text-white drop-shadow-md" />
            </div>
          </Link>
        </div>

      </div>
    </div>
  );
}
