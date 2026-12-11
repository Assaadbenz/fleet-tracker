import 'server-only';
import { refresh } from 'next/cache';
import { unstable_rethrow } from 'next/navigation';
import { ApiError } from './api';

export type ActionState = { ok: boolean; message?: string; at?: number } | null;

/**
 * Runs a mutation for a Server Action: refreshes the page data on success and
 * turns API errors into a message the form can show.
 */
export async function runAction(fn: () => Promise<unknown>, success?: string): Promise<ActionState> {
  try {
    await fn();
  } catch (error) {
    unstable_rethrow(error); // let redirect() and friends through
    if (error instanceof ApiError) return { ok: false, message: error.message, at: Date.now() };
    console.error(error);
    return { ok: false, message: 'Une erreur inattendue est survenue. Réessayez.', at: Date.now() };
  }
  refresh();
  return { ok: true, message: success, at: Date.now() };
}

// FormData helpers: empty strings become undefined so optional fields stay optional.
export function str(fd: FormData, key: string): string | undefined {
  const v = fd.get(key);
  if (typeof v !== 'string') return undefined;
  const t = v.trim();
  return t === '' ? undefined : t;
}

export function num(fd: FormData, key: string): number | undefined {
  const v = str(fd, key);
  if (v === undefined) return undefined;
  const n = Number(v.replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : undefined;
}

export function bool(fd: FormData, key: string): boolean {
  return fd.get(key) === 'on' || fd.get(key) === 'true';
}

/** Drops undefined keys so PATCH bodies only carry what changed. */
export function compact<T extends Record<string, unknown>>(obj: T): Partial<T> {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as Partial<T>;
}
