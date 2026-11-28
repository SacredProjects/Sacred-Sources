import { cookies, headers } from 'next/headers';
import { negotiateLocale, type Locale } from '@sacred/core';
import { messages } from './messages';

export const LANG_COOKIE = 'lang';

/** Cookie (set by the TH/EN toggle) wins; otherwise the phone's language; otherwise English. */
export function getLocale(): Locale {
  const c = cookies().get(LANG_COOKIE)?.value;
  if (c === 'th' || c === 'en') return c;
  return negotiateLocale(headers().get('accept-language'));
}

export function getMessages(locale: Locale = getLocale()) {
  return messages[locale];
}
