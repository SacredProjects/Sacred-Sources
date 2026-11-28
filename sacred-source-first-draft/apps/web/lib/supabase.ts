import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** No Supabase settings = demo mode with sample data. */
export const isDemo = !url || !anon;

/** Anonymous client for public pages: can only call the public functions. */
export function publicClient(): SupabaseClient {
  return createClient(url!, anon!, { auth: { persistSession: false } });
}

/** Signed-in staff client for the console (session kept in cookies). */
export function staffClient(): SupabaseClient {
  const store = cookies();
  return createServerClient(url!, anon!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // called from a server component: cookies are read-only there, middleware refreshes them
        }
      },
    },
  });
}

export function photoUrl(path?: string | null): string | null {
  if (!path || isDemo) return null;
  return `${url}/storage/v1/object/public/site-photos/${path}`;
}

export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '');
