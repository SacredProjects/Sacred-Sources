import type { PublicPageData } from '@sacred/core';
import { demoPages } from './demo';
import { isDemo, publicClient } from './supabase';

export async function getPublicPage(slug: string): Promise<PublicPageData | null> {
  if (isDemo) return demoPages.find((p) => p.slug === slug) ?? null;
  const { data, error } = await publicClient().rpc('get_public_page', { p_slug: slug });
  if (error) throw error;
  return (data as PublicPageData) ?? null;
}

export interface SiteHit {
  slug: string;
  name: { th?: string; en?: string };
  business_type: string;
  market_name?: string | null;
  amphoe?: string | null;
}

export async function searchSites(q: string): Promise<SiteHit[]> {
  if (isDemo) {
    const s = q.toLowerCase();
    return demoPages
      .filter((p) => p.listed && (!s || JSON.stringify(p.name).toLowerCase().includes(s) || (p.marketName ?? '').toLowerCase().includes(s) || (p.area.amphoe ?? '').toLowerCase().includes(s)))
      .map((p) => ({ slug: p.slug, name: p.name, business_type: p.businessType, market_name: p.marketName, amphoe: p.area.amphoe }));
  }
  const { data, error } = await publicClient().rpc('search_public_sites', { p_query: q });
  if (error) throw error;
  return (data ?? []) as SiteHit[];
}

export async function logScan(slug: string, area: string | null, ua: string | null) {
  if (isDemo) return;
  await publicClient().rpc('log_scan', { p_slug: slug, p_area: area, p_ua: ua });
}
