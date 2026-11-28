import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import { getLocale, getMessages } from '@/lib/i18n';
import { isDemo } from '@/lib/supabase';
import LangToggle from './LangToggle';
import './globals.css';

export const metadata: Metadata = {
  title: 'Sacred Source',
  description: 'Dated test results for local food and water in Northern Thailand',
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = getLocale();
  const m = getMessages(locale);
  return (
    <html lang={locale}>
      <body>
        {isDemo && <div className="banner">{m.demoBanner}</div>}
        <header className="top">
          <Link href="/" className="brand">{m.brand}</Link>
          <LangToggle label={m.langSwitch} to={locale === 'th' ? 'en' : 'th'} />
        </header>
        {children}
      </body>
    </html>
  );
}
