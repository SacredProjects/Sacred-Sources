import Link from 'next/link';
import { tx } from '@sacred/core';
import { getLocale, getMessages } from '@/lib/i18n';
import { searchSites } from '@/lib/data';

export default async function Home({ searchParams }: { searchParams: { q?: string } }) {
  const locale = getLocale();
  const m = getMessages(locale);
  const q = (searchParams.q ?? '').slice(0, 100);
  const hits = await searchSites(q);
  return (
    <main>
      <h1>{m.homeTitle}</h1>
      <p className="quiet">{m.homeIntro}</p>
      <form method="get" className="card">
        <input name="q" defaultValue={q} placeholder={m.searchPlaceholder} aria-label={m.search} />
        <button type="submit">{m.search}</button>
      </form>
      <div className="card">
        {hits.length === 0 ? (
          <p className="quiet">{m.noResults}</p>
        ) : (
          <ul className="plain">
            {hits.map((h) => (
              <li key={h.slug}>
                <Link href={`/v/${h.slug}`}>{tx(h.name, locale)}</Link>
                <div className="quiet">
                  {m.types[h.business_type]}
                  {h.market_name ? ` · ${h.market_name}` : ''}
                  {h.amphoe ? ` · ${h.amphoe}` : ''}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      <p><Link className="button" href="/signup">{m.signUpCta}</Link></p>
    </main>
  );
}
