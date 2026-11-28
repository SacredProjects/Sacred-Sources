import QRCode from 'qrcode';
import { siteUrl } from '@/lib/supabase';

// SVG QR code pointing at the site's permanent page. Use ?format=png for a PNG.
export async function GET(req: Request, { params }: { params: { slug: string } }) {
  const target = `${siteUrl}/v/${encodeURIComponent(params.slug)}`;
  const png = new URL(req.url).searchParams.get('format') === 'png';
  if (png) {
    const buf = await QRCode.toBuffer(target, { errorCorrectionLevel: 'M', margin: 2, width: 1024 });
    return new Response(new Uint8Array(buf), { headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=86400' } });
  }
  const svg = await QRCode.toString(target, { type: 'svg', errorCorrectionLevel: 'M', margin: 2 });
  return new Response(svg, { headers: { 'content-type': 'image/svg+xml', 'cache-control': 'public, max-age=86400' } });
}
