import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { setup } from '@/app/actions/auth';
import { Field, Input } from '@/components/ui';
import { api } from '@/lib/api';
import { AuthForm } from '../auth-form';

export const metadata: Metadata = { title: 'Création du compte' };

export default async function SetupPage() {
  await connection(); // always ask the API, never prerender
  const { needsSetup } = await api.public.get<{ needsSetup: boolean }>('/auth/setup-status');
  if (!needsSetup) redirect('/login');

  return (
    <>
      <h1 className="font-display text-3xl font-semibold">Créez votre compte</h1>
      <p className="mt-1 mb-6 text-steel">
        Vous serez le seul utilisateur. Une fois le compte créé, l’inscription est fermée.
      </p>
      <AuthForm action={setup} submitLabel="Créer mon compte">
        <Field label="Nom de l’entreprise">
          <Input name="companyName" required minLength={2} maxLength={120} autoComplete="organization" autoFocus />
        </Field>
        <Field label="E-mail">
          <Input name="email" type="email" required autoComplete="email" />
        </Field>
        <Field label="Mot de passe" hint="8 caractères minimum.">
          <Input name="password" type="password" required minLength={8} autoComplete="new-password" />
        </Field>
        <Field label="Confirmez le mot de passe">
          <Input name="confirm" type="password" required minLength={8} autoComplete="new-password" />
        </Field>
      </AuthForm>
    </>
  );
}
