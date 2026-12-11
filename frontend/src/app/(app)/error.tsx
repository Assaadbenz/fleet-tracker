'use client';

import { buttonClass } from '@/components/ui';

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  // Messages from our API client are written for the user; anything else is not.
  const known = error.message && !error.digest;
  return (
    <div role="alert" className="mx-auto max-w-lg py-16 text-center">
      <h1 className="font-display text-2xl font-semibold">Cette page n’a pas pu se charger</h1>
      <p className="mt-2 text-steel">
        {known ? error.message : 'Le serveur n’a pas répondu correctement. Vérifiez qu’il est démarré, puis réessayez.'}
      </p>
      <button type="button" onClick={reset} className={`${buttonClass('primary')} mt-6`}>
        Réessayer
      </button>
    </div>
  );
}
