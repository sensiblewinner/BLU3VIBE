import { Home, Compass, Library, Download, Mic2 } from 'lucide-react';
import { Link, useLocation } from 'wouter';
import { clsx } from 'clsx';

const NAV_ITEMS = [
  { path: '/', label: 'Home', icon: Home },
  { path: '/explore', label: 'Explore', icon: Compass },
  { path: '/identify', label: 'BLU3tify', icon: Mic2, isMain: true },
  { path: '/library', label: 'Library', icon: Library },
  { path: '/downloads', label: 'Downloads', icon: Download },
];

export function BottomNav() {
  const [location] = useLocation();

  return (
    <div className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-[#060d18] border-t border-primary/10 pb-safe">
      <div className="flex items-center justify-between px-2 py-1">
        {NAV_ITEMS.map((item) => {
          const isActive = location === item.path;
          return (
            <Link key={item.path} href={item.path} className="flex-1 flex flex-col items-center gap-1 py-2 cursor-pointer">
              <div className="relative">
                <item.icon className={clsx(
                  "transition-colors",
                  item.isMain ? "w-7 h-7" : "w-6 h-6",
                  isActive ? "text-primary" : "text-muted-foreground"
                )} />
              </div>
              <span className={clsx(
                "text-[10px] transition-colors truncate max-w-full px-1",
                isActive ? "text-white font-medium" : "text-muted-foreground"
              )}>
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
