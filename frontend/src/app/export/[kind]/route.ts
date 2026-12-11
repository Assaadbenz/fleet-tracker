import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE } from '@/lib/session';

const API_URL = process.env.API_URL ?? 'http://localhost:4000/api/v1';

const EXPORTS: Record<string, { path: string; file: string }> = {
  vehicles: { path: '/vehicles/export/csv', file: 'vehicules.csv' },
  'work-orders': { path: '/maintenance/work-orders/export/csv', file: 'interventions.csv' },
};

/** CSV download proxied through Next so the session token stays in an httpOnly cookie. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ kind: string }> }) {
  const target = EXPORTS[(await params).kind];
  if (!target) return new NextResponse('Not found', { status: 404 });

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return NextResponse.redirect(new URL('/login', request.url));

  const res = await fetch(`${API_URL}${target.path}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  if (res.status === 401) return NextResponse.redirect(new URL('/login?expired=1', request.url));
  if (!res.ok) return new NextResponse('Export impossible', { status: 502 });

  const date = new Date().toISOString().slice(0, 10);
  return new NextResponse(await res.text(), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${date}-${target.file}"`,
      'Cache-Control': 'no-store',
    },
  });
}
