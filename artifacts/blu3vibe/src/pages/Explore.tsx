import { Layout } from '@/components/Layout';
import { Link } from 'wouter';

const CATEGORIES = [
  { name: 'Pop',        color: 'from-blue-500 to-cyan-400' },
  { name: 'Hip-Hop',    color: 'from-purple-600 to-pink-500' },
  { name: 'Electronic', color: 'from-green-400 to-emerald-500' },
  { name: 'R&B',        color: 'from-orange-400 to-red-500' },
  { name: 'Rock',       color: 'from-slate-600 to-zinc-500' },
  { name: 'Jazz',       color: 'from-amber-600 to-yellow-400' },
  { name: 'Classical',  color: 'from-indigo-400 to-blue-600' },
  { name: 'Lo-Fi',      color: 'from-fuchsia-500 to-purple-600' },
  { name: 'Afrobeats',  color: 'from-red-500 to-orange-500' },
  { name: 'Latin',      color: 'from-rose-400 to-red-500' },
  { name: 'K-Pop',      color: 'from-pink-400 to-rose-400' },
  { name: 'Country',    color: 'from-yellow-600 to-amber-500' },
];

export default function Explore() {
  return (
    <Layout>
      <div className="space-y-8">
        <h2 className="text-3xl font-display font-bold">Explore Genres</h2>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
          {CATEGORIES.map(cat => (
            <Link
              key={cat.name}
              href={`/search?q=${encodeURIComponent(cat.name + ' music')}&category=1`}
            >
              <div className={`relative overflow-hidden rounded-2xl aspect-[4/3] p-4 cursor-pointer group bg-gradient-to-br ${cat.color}`}>
                <div className="absolute inset-0 bg-black/20 group-hover:bg-black/0 transition-colors duration-300" />
                <h3 className="relative z-10 text-xl sm:text-2xl font-bold text-white tracking-tight mt-auto flex h-full items-end group-hover:scale-105 transition-transform origin-bottom-left">
                  {cat.name}
                </h3>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </Layout>
  );
}
