// Shared rules for Sacred Source. Used by the web app (QR page, console) and the field app,
// so status and expiry are computed the same way everywhere.

export type Locale = 'th' | 'en';
export const LOCALES: Locale[] = ['th', 'en'];
export const FALLBACK_LOCALE: Locale = 'en';

export type I18nText = { th?: string; en?: string };

export type BusinessType = 'farm' | 'market_vendor' | 'food_stall' | 'restaurant' | 'household' | 'other_business';

export interface PublicKit {
  code: string;
  name: I18nText;
  screensFor: I18nText;
  matrix: 'produce' | 'water' | 'soil';
  isFungicide?: boolean;
  inPlan: boolean;
}

export interface PublicResult {
  kitCode: string;
  reading: string;
  unit?: string | null;
  passed: boolean;
  limitApplied?: string | null;
  measuredAt: string; // ISO
  evidenceClass: 'field_screen' | 'lab_confirmed';
  sampleDescription?: string | null;
  inspectorCode?: string | null;
  matrix?: string;
}

export interface PublicPageData {
  slug: string;
  name: I18nText;
  orgName: I18nText;
  businessType: BusinessType;
  kind: string;
  marketName?: string | null;
  stallNumber?: string | null;
  products?: { th?: string[]; en?: string[] } | null;
  area: { tambon?: string | null; amphoe?: string | null; province?: string | null };
  photoPath?: string | null;
  listed: boolean;
  validityDays: 30 | 60;
  plan: { level: number; name: I18nText; kitCodes: string[] };
  kits: PublicKit[];
  certification?: {
    scheme: string;
    body: string;
    lastAuditOn?: string | null;
    validUntil?: string | null;
    checkedAt?: string | null;
  } | null;
  latest?: { status: string; validUntil?: string | null; validFrom?: string | null; tier: string } | null;
  results: PublicResult[]; // only results inside verified judgements
  waterConsent?: { precision: 'exact' | 'grid_1km' | 'tambon'; showOwnerName: boolean } | null;
  waterResults: PublicResult[]; // includes failures, only with consent
}

// ------------------------------------------------------------------ text and dates

export function tx(text: I18nText | null | undefined, locale: Locale): string {
  if (!text) return '';
  return text[locale] ?? text.en ?? text.th ?? '';
}

/** Pick th or en from an Accept-Language header; anything else falls back to English. */
export function negotiateLocale(acceptLanguage: string | null | undefined): Locale {
  if (!acceptLanguage) return FALLBACK_LOCALE;
  const prefs = acceptLanguage
    .split(',')
    .map((part) => {
      const [tag, ...params] = part.trim().split(';');
      const q = params.find((p) => p.trim().startsWith('q='));
      return { tag: tag.toLowerCase(), q: q ? parseFloat(q.split('=')[1]) : 1 };
    })
    .filter((p) => p.tag && !Number.isNaN(p.q))
    .sort((a, b) => b.q - a.q);
  for (const p of prefs) {
    const base = p.tag.split('-')[0] as Locale;
    if (LOCALES.includes(base)) return base;
  }
  return FALLBACK_LOCALE;
}

const DAY = 86_400_000;

export function addDays(iso: string, days: number): string {
  const d = new Date(iso);
  return new Date(d.getTime() + days * DAY).toISOString();
}

export function daysBetween(fromIso: string, to: Date): number {
  return Math.floor((to.getTime() - new Date(fromIso).getTime()) / DAY);
}

/** Thai shows the Buddhist Era year (2569 for 2026). Times are shown in Bangkok time. */
export function formatDate(iso: string | null | undefined, locale: Locale): string {
  if (!iso) return '';
  return new Intl.DateTimeFormat(locale === 'th' ? 'th-TH-u-ca-buddhist' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Bangkok',
  }).format(new Date(iso));
}

// ------------------------------------------------------------------ validity per kit

/** Days after a window ends during which the page shows "Test overdue" before Unverified. */
export const GRACE_DAYS = 15;
export const SOIL_VALID_DAYS = 365;

/**
 * How long one kit's result stays current.
 * The first kit in the level (GT) runs every visit, so it lasts one window.
 * The other kits rotate one per visit, so each lasts (number of rotating kits) windows.
 */
export function kitValidityDays(kit: PublicKit, planKitCodes: string[], windowDays: number): number {
  if (kit.matrix === 'soil') return SOIL_VALID_DAYS;
  if (kit.matrix === 'water') return windowDays;
  const idx = planKitCodes.indexOf(kit.code);
  if (idx <= 0) return windowDays;
  const rotating = planKitCodes.length - 1;
  return rotating * windowDays;
}

export type KitState = 'current' | 'overdue' | 'expired' | 'not_yet_tested';

export interface KitGroup {
  kit: PublicKit;
  state: KitState;
  result?: PublicResult;
  validUntil?: string;
  isBase: boolean;
}

export function buildKitGroups(page: PublicPageData, now: Date = new Date()): KitGroup[] {
  const order = (k: PublicKit) => {
    const i = page.plan.kitCodes.indexOf(k.code);
    return i === -1 ? 100 + (k.matrix === 'water' ? 0 : 1) : i;
  };
  return page.kits
    .filter((k) => k.inPlan)
    .sort((a, b) => order(a) - order(b))
    .map((kit) => {
      const isBase = page.plan.kitCodes[0] === kit.code;
      const result = page.results
        .filter((r) => r.kitCode === kit.code && r.passed)
        .sort((a, b) => b.measuredAt.localeCompare(a.measuredAt))[0];
      if (!result) return { kit, state: 'not_yet_tested' as KitState, isBase };
      const validUntil = addDays(result.measuredAt, kitValidityDays(kit, page.plan.kitCodes, page.validityDays));
      const late = daysBetween(validUntil, now);
      const state: KitState = late < 0 ? 'current' : late < GRACE_DAYS ? 'overdue' : 'expired';
      return { kit, state, result, validUntil, isBase };
    });
}

export type PublicStatus = 'verified' | 'overdue' | 'unverified';

/**
 * The public sees Verified or Unverified, plus a short Test overdue grace state.
 * - Latest judgement must be verified: one failed test in the latest visit makes the whole page Unverified.
 * - The every-visit kit must be current (or within grace).
 * - A rotating kit past its grace period also drops the page to Unverified.
 * - Rotating kits not yet reached in the first cycle don't count against a new customer.
 */
export function publicStatus(page: PublicPageData, now: Date = new Date()): PublicStatus {
  if (!page.latest || page.latest.status !== 'verified') return 'unverified';
  const groups = buildKitGroups(page, now).filter((g) => g.kit.matrix !== 'soil');
  const base = groups.find((g) => g.isBase);
  if (!base || base.state === 'not_yet_tested' || base.state === 'expired') return 'unverified';
  if (groups.some((g) => g.state === 'expired')) return 'unverified';
  if (groups.some((g) => g.state === 'overdue')) return 'overdue';
  return 'verified';
}

/** Kits in the catalog this customer's level does not test: shown so a pass isn't read as "no chemicals". */
export function notTestedFor(page: PublicPageData): PublicKit[] {
  // Water-only customers (households) aren't testing produce, so a produce "not tested" list would mislead.
  if (!page.kits.some((k) => k.inPlan && k.matrix === 'produce')) return [];
  return page.kits.filter((k) => !k.inPlan && k.matrix === 'produce');
}

// ------------------------------------------------------------------ visit planning

/**
 * Kits to run on the next visit: the base kit every time, plus one rotating kit picked at random
 * from those due, so a customer can't time spraying around a known schedule.
 * In the rainy season (May to October) fungicide kits go first when they're due.
 */
export function planVisitKits(opts: {
  planKitCodes: string[];
  lastTested: Record<string, string | undefined>;
  fungicideCodes: string[];
  windowDays: number;
  today?: Date;
  random?: () => number;
}): string[] {
  const { planKitCodes, lastTested, fungicideCodes, windowDays } = opts;
  const today = opts.today ?? new Date();
  const random = opts.random ?? Math.random;
  const [base, ...rotating] = planKitCodes;
  if (!base) return [];
  if (rotating.length === 0) return [base];

  const cycleDays = rotating.length * windowDays;
  const age = (code: string) => (lastTested[code] ? daysBetween(lastTested[code]!, today) : Infinity);
  let due = rotating.filter((c) => age(c) >= cycleDays - windowDays);
  if (due.length === 0) {
    const oldest = Math.max(...rotating.map(age));
    due = rotating.filter((c) => age(c) === oldest);
  }
  const month = today.getUTCMonth() + 1;
  if (month >= 5 && month <= 10) {
    const wet = due.filter((c) => fungicideCodes.includes(c));
    if (wet.length) due = wet;
  }
  const pick = due[Math.min(due.length - 1, Math.floor(random() * due.length))];
  return [base, pick];
}

// ------------------------------------------------------------------ misc

/** Short label code printed on a sample, e.g. CM-7K4Q. No 0/O/1/I to avoid misreading. */
export function sampleCode(prefix = 'CM', random: () => number = Math.random): string {
  const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let s = '';
  for (let i = 0; i < 4; i++) s += alphabet[Math.floor(random() * alphabet.length)];
  return `${prefix}-${s}`;
}

export function lineDeepLink(oaId: string, slug: string): string {
  const id = oaId.startsWith('@') ? oaId : `@${oaId}`;
  return `https://line.me/R/oaMessage/${encodeURIComponent(id)}/?${encodeURIComponent(`Code ${slug}: `)}`;
}
