import { tx } from '@sacred/core';
import { getPublicPage } from '@/lib/data';
import { siteUrl } from '@/lib/supabase';

// Printable sticker: vendor name and stall number next to the code, so a copied sticker looks wrong at another stall.
export default async function PrintQr({ params }: { params: { slug: string } }) {
  const page = await getPublicPage(params.slug);
  if (!page) return <main><p>Not found</p></main>;
  const url = `${siteUrl}/v/${page.slug}`;
  return (
    <main>
      <div className="card" style={{ maxWidth: 360, margin: '0 auto', textAlign: 'center' }}>
        <div style={{ fontWeight: 700, fontSize: 20 }}>{tx(page.name, 'th')}</div>
        <div>{tx(page.name, 'en')}</div>
        {(page.marketName || page.stallNumber) && (
          <div style={{ fontSize: 18, margin: '8px 0' }}>
            {page.marketName} {page.stallNumber ? `· แผง ${page.stallNumber}` : ''}
          </div>
        )}
        <img src={`/api/qr/${page.slug}`} alt="QR code" style={{ width: '100%', background: '#fff' }} />
        <div className="quiet" style={{ wordBreak: 'break-all' }}>{url}</div>
        <div style={{ marginTop: 8 }}>สแกนเพื่อดูผลตรวจ · Scan for test results</div>
        <div style={{ fontWeight: 700 }}>Sacred Source</div>
      </div>
      <p className="noprint" style={{ textAlign: 'center' }}>
        <a className="button" href={`/api/qr/${page.slug}?format=png`} download={`qr-${page.slug}.png`}>PNG</a>
      </p>
    </main>
  );
}
