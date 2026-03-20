import { Layout } from '@/components/Layout';
import { AlertCircle } from 'lucide-react';
import { Link } from 'wouter';

export default function NotFound() {
  return (
    <Layout showSearch={false}>
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center space-y-6">
        <div className="w-24 h-24 bg-destructive/10 rounded-full flex items-center justify-center mb-4">
          <AlertCircle className="w-12 h-12 text-destructive" />
        </div>
        <h1 className="text-4xl font-display font-bold">404</h1>
        <p className="text-xl text-muted-foreground max-w-md">
          The track you're looking for seems to have skipped.
        </p>
        <Link href="/" className="px-8 py-4 bg-primary text-primary-foreground font-bold rounded-full hover:scale-105 transition-transform">
          Return Home
        </Link>
      </div>
    </Layout>
  );
}
