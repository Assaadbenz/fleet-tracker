import 'server-only';
import { cookies } from 'next/headers';

export const SESSION_COOKIE = 'fleet_session';
const MAX_AGE = 60 * 60 * 24 * 7; // matches the API's 7-day token
// Secure cookies in production, unless served over plain HTTP (e.g. on a LAN): COOKIE_SECURE=false.
const SECURE = process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE !== 'false' : process.env.NODE_ENV === 'production';

export async function getToken(): Promise<string | undefined> {
  return (await cookies()).get(SESSION_COOKIE)?.value;
}

/** Only callable from a Server Action or Route Handler. */
export async function setSession(token: string) {
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: SECURE,
    sameSite: 'lax',
    path: '/',
    maxAge: MAX_AGE,
  });
}

export async function clearSession() {
  (await cookies()).delete(SESSION_COOKIE);
}
