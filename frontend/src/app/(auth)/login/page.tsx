import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { login } from '@/app/actions/auth';
import { Field, Input } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { AuthForm } from '../auth-form';

export const metadata: Metadata = { title: 'Connexion' };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ expired?: string }> }) {
  await connection(); // always ask the API, never prerender
  let needsSetup = false;
  let unreachable = false;
  try {
    ({ needsSetup } = await api.public.get<{ needsSetup: boolean }>('/auth/setup-status'));
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    unreachable = true;
  }
  if (needsSetup) redirect('/setup');
  const { expired } = await searchParams;

  return (
    <>
      <h1 className="font-display text-3xl font-semibold">Connexion</h1>
      <p className="mt-1 mb-6 text-steel">
        {expired ? 'Votre session a expiré. Reconnectez-vous pour continuer.' : 'Retrouvez votre flotte.'}
      </p>
      {unreachable && (
        <p role="alert" className="mb-4 rounded-md bg-over-wash px-3 py-2 text-[15px] text-over">
          Le serveur est injoignable. Vérifiez qu’il est démarré, puis rechargez la page.
        </p>
      )}
      <AuthForm action={login} submitLabel="Se connecter">
        <Field label="E-mail">
          <Input name="email" type="email" autoComplete="email" required autoFocus />
        </Field>
        <Field label="Mot de passe">
          <Input name="password" type="password" autoComplete="current-password" required />
        </Field>
      </AuthForm>
    </>
  );
}
