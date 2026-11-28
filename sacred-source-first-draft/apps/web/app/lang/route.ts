import { NextResponse, type NextRequest } from 'next/server';
import { LANG_COOKIE } from '@/lib/i18n';

export function GET(req: NextRequest) {
  const to = req.nextUrl.searchParams.get('to') === 'en' ? 'en' : 'th';
  const back = req.nextUrl.searchParams.get('back') || '/';
  const safe = back.startsWith('/') && !back.startsWith('//') ? back : '/';
  const res = NextResponse.redirect(new URL(safe, req.url));
  res.cookies.set(LANG_COOKIE, to, { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' });
  return res;
}
