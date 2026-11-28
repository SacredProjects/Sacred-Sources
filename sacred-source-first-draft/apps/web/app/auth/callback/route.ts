import { NextResponse, type NextRequest } from 'next/server';
import { staffClient } from '@/lib/supabase';

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get('code');
  if (code) await staffClient().auth.exchangeCodeForSession(code);
  return NextResponse.redirect(new URL('/console', req.url));
}
