'use client';
import { usePathname } from 'next/navigation';

/** Switches language and remembers it in a cookie, returning to the same page. */
export default function LangToggle({ label, to }: { label: string; to: 'th' | 'en' }) {
  const back = encodeURIComponent(usePathname() || '/');
  return (
    <a className="lang" href={`/lang?to=${to}&back=${back}`} hrefLang={to}>
      {label}
    </a>
  );
}
