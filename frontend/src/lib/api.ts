import 'server-only';
import { redirect } from 'next/navigation';
import { getToken } from './session';

/** Server-side only: the browser never talks to the API directly. */
const API_URL = process.env.API_URL ?? 'http://localhost:4000/api/v1';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

type Json = Record<string, unknown> | unknown[];

async function request<T>(path: string, init: RequestInit & { json?: Json; auth?: boolean } = {}): Promise<T> {
  const { json, auth = true, headers, ...rest } = init;
  const token = auth ? await getToken() : undefined;
  if (auth && !token) redirect('/login');

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...rest,
      cache: 'no-store',
      headers: {
        Accept: 'application/json',
        ...(json ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      body: json ? JSON.stringify(json) : rest.body,
    });
  } catch {
    throw new ApiError(503, 'Le serveur est injoignable. Vérifiez qu’il est démarré, puis réessayez.');
  }

  // Expired or invalid session: send the user back to sign in.
  if (res.status === 401 && auth) redirect('/login?expired=1');

  if (!res.ok) {
    let message = `Erreur ${res.status}`;
    try {
      const body = (await res.json()) as { message?: string | string[] };
      if (body.message) message = Array.isArray(body.message) ? body.message.join(' ') : body.message;
    } catch {
      // keep the generic message
    }
    throw new ApiError(res.status, message);
  }

  const type = res.headers.get('content-type') ?? '';
  return (type.includes('application/json') ? res.json() : res.text()) as Promise<T>;
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, json?: Json) => request<T>(path, { method: 'POST', json }),
  patch: <T>(path: string, json: Json) => request<T>(path, { method: 'PATCH', json }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
  /** Unauthenticated calls (login, setup). */
  public: {
    get: <T>(path: string) => request<T>(path, { auth: false }),
    post: <T>(path: string, json: Json) => request<T>(path, { method: 'POST', json, auth: false }),
  },
  /** Raw text for CSV downloads. */
  text: (path: string) => request<string>(path),
};
