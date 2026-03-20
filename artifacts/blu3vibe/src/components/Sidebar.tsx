import { Home, Compass, Library, Download, Mic2 } from 'lucide-react';
import { Link, useLocation } from 'wouter';
import { clsx } from 'clsx';

const NAV_ITEMS = [
  { path: '/', label: 'Home', icon: Home },
  { path: '/explore', label: 'Explore', icon: Compass },
  { path: '/library', label: 'Library', icon: Library },
  { path: '/downloads', label: 'Downloads', icon: Download },
  { path: '/identify', label: 'Identify', icon: Mic2, isBottomRight: true }, // We will include this in the main nav structure
];

export function Sidebar() {
  const [location] = useLocation();

  return (
    <aside className="hidden md:flex flex-col w-[72px] lg:w-[240px] fixed top-0 left-0 bottom-[90px] bg-background border-r border-transparent hover:border-white/5 transition-colors z-40 pt-4 pb-4 overflow-y-auto">
      <div className="px-4 mb-6 flex items-center lg:px-6">
        <Link href="/" className="flex items-center gap-2 cursor-pointer">
          <img src={`${import.meta.env.BASE_URL}images/logo-mark.png`} alt="BLU3VIBE" className="w-8 h-8 object-contain" />
          <h1 className="text-xl font-bold hidden lg:block tracking-tighter">
            <span className="text-primary">BLU3</span>VIBE
          </h1>
        </Link>
      </div>

      <nav className="flex-1 px-2 space-y-1">
        {NAV_ITEMS.filter(i => !i.isBottomRight).map((item) => {
          const isActive = location === item.path;
          return (
            <Link key={item.path} href={item.path}>
              <div className={clsx(
                "flex items-center gap-4 px-3 py-3 rounded-lg cursor-pointer transition-colors",
                isActive ? "bg-white/10 text-white" : "text-muted-foreground hover:bg-white/5 hover:text-white"
              )}>
                <item.icon className={clsx("w-6 h-6 shrink-0", isActive ? "text-primary" : "")} />
                <span className={clsx("hidden lg:block font-medium", isActive ? "font-bold" : "")}>
                  {item.label}
                </span>
              </div>
            </Link>
          );
        })}
      </nav>

      <div className="px-2 mt-auto">
        <Link href="/identify">
          <div className={clsx(
            "flex items-center gap-4 px-3 py-3 rounded-lg cursor-pointer transition-colors",
            location === '/identify' ? "bg-white/10 text-white" : "text-muted-foreground hover:bg-white/5 hover:text-white"
          )}>
            <Mic2 className={clsx("w-6 h-6 shrink-0", location === '/identify' ? "text-primary" : "")} />
            <span className={clsx("hidden lg:block font-medium", location === '/identify' ? "font-bold" : "")}>
              Music Identifier
            </span>
          </div>
        </Link>
      </div>
    </aside>
  );
}
