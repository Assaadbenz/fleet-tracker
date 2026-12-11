import Link from 'next/link';
import { buttonClass } from '@/components/ui';

export default function NotFound() {
  return (
    <main className="mx-auto max-w-lg px-4 py-24 text-center">
      <h1 className="font-display text-2xl font-semibold">Page introuvable</h1>
      <p className="mt-2 text-steel">Ce véhicule ou cette page n’existe pas, ou a été supprimé.</p>
      <Link href="/" className={`${buttonClass('primary')} mt-6`}>
        Retour à l’aperçu
      </Link>
    </main>
  );
}
