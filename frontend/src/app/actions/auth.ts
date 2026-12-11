'use server';

import { redirect } from 'next/navigation';
import { api, ApiError } from '@/lib/api';
import { clearSession, setSession } from '@/lib/session';
import type { ActionState } from '@/lib/action';

interface AuthResponse {
  accessToken: string;
}

export async function login(_: ActionState, fd: FormData): Promise<ActionState> {
  const email = String(fd.get('email') ?? '').trim();
  const password = String(fd.get('password') ?? '');
  if (!email || !password) return { ok: false, message: 'Saisissez votre e-mail et votre mot de passe.' };

  try {
    const res = await api.public.post<AuthResponse>('/auth/login', { email, password });
    await setSession(res.accessToken);
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 401) return { ok: false, message: 'E-mail ou mot de passe incorrect.' };
      if (error.status === 429) return { ok: false, message: 'Trop de tentatives. Patientez une minute.' };
      return { ok: false, message: error.message };
    }
    throw error;
  }
  redirect('/');
}

export async function setup(_: ActionState, fd: FormData): Promise<ActionState> {
  const companyName = String(fd.get('companyName') ?? '').trim();
  const email = String(fd.get('email') ?? '').trim();
  const password = String(fd.get('password') ?? '');
  const confirm = String(fd.get('confirm') ?? '');

  if (password.length < 8) return { ok: false, message: 'Le mot de passe doit faire au moins 8 caractères.' };
  if (password !== confirm) return { ok: false, message: 'Les deux mots de passe ne correspondent pas.' };

  try {
    const res = await api.public.post<AuthResponse>('/auth/register', { companyName, email, password });
    await setSession(res.accessToken);
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 403) redirect('/login');
      return { ok: false, message: error.message };
    }
    throw error;
  }
  redirect('/');
}

export async function logout() {
  await clearSession();
  redirect('/login');
}
