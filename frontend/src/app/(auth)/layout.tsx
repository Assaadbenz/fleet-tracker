import { Plate } from '@/components/plate';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex items-center gap-3">
          <Plate plate="Ma flotte" size="md" />
        </div>
        {children}
      </div>
    </main>
  );
}
