import { describe, expect, it } from 'vitest';
import {
  buildKitGroups, formatDate, lineDeepLink, negotiateLocale, notTestedFor, planVisitKits, publicStatus,
  type PublicPageData,
} from '../src';

const kits = [
  { code: 'GT', name: { en: 'GT' }, screensFor: { en: 'OP' }, matrix: 'produce' as const, inPlan: true },
  { code: 'MKIT2', name: { en: 'M KIT2' }, screensFor: { en: 'Pyr' }, matrix: 'produce' as const, inPlan: true },
  { code: 'DTC', name: { en: 'DTC' }, screensFor: { en: 'Fung' }, matrix: 'produce' as const, inPlan: false, isFungicide: true },
];

function page(over: Partial<PublicPageData> = {}): PublicPageData {
  return {
    slug: 'abc', name: { en: 'Farm' }, orgName: { en: 'Farm' }, businessType: 'farm', kind: 'farm_plot',
    area: {}, listed: true, validityDays: 30,
    plan: { level: 2, name: { en: 'Level 2' }, kitCodes: ['GT', 'MKIT2'] },
    kits,
    latest: { status: 'verified', tier: 'field' },
    results: [
      { kitCode: 'GT', reading: 'safe', passed: true, measuredAt: '2026-11-01T03:00:00Z', evidenceClass: 'field_screen' },
      { kitCode: 'MKIT2', reading: 'no change', passed: true, measuredAt: '2026-11-01T03:00:00Z', evidenceClass: 'field_screen' },
    ],
    waterResults: [],
    ...over,
  };
}

describe('negotiateLocale', () => {
  it('picks Thai from a Thai phone', () => expect(negotiateLocale('th-TH,th;q=0.9,en;q=0.8')).toBe('th'));
  it('respects q values', () => expect(negotiateLocale('th;q=0.5,en-US;q=0.9')).toBe('en'));
  it('falls back to English for other languages', () => expect(negotiateLocale('zh-CN,zh;q=0.9')).toBe('en'));
  it('handles a missing header', () => expect(negotiateLocale(undefined)).toBe('en'));
});

describe('status', () => {
  it('is verified while the every-visit kit is current', () => {
    expect(publicStatus(page(), new Date('2026-11-20T00:00:00Z'))).toBe('verified');
  });
  it('shows Test overdue in the 15 days after the window', () => {
    expect(publicStatus(page(), new Date('2026-12-05T00:00:00Z'))).toBe('overdue');
  });
  it('drops to Unverified after the grace period', () => {
    expect(publicStatus(page(), new Date('2026-12-20T00:00:00Z'))).toBe('unverified');
  });
  it('a failed latest visit makes the page Unverified even if older passes exist', () => {
    expect(publicStatus(page({ latest: { status: 'failed', tier: 'field' } }), new Date('2026-11-05'))).toBe('unverified');
  });
  it('a 60-day window lasts longer', () => {
    expect(publicStatus(page({ validityDays: 60 }), new Date('2026-12-20T00:00:00Z'))).toBe('verified');
  });
  it('rotating kits last one full cycle', () => {
    const g = buildKitGroups(page(), new Date('2026-11-20T00:00:00Z'));
    expect(g.find((x) => x.kit.code === 'MKIT2')?.state).toBe('current'); // 1 rotating kit -> 30 days
  });
  it('lists what the level does not test', () => {
    expect(notTestedFor(page()).map((k) => k.code)).toEqual(['DTC']);
  });
});

describe('planVisitKits', () => {
  const base = { planKitCodes: ['GT', 'MKIT2', 'DTC', 'CARBENDAZIM'], fungicideCodes: ['DTC', 'CARBENDAZIM'], windowDays: 30 };
  it('always runs the base kit plus one rotating kit', () => {
    const kits = planVisitKits({ ...base, lastTested: {}, today: new Date('2026-01-10'), random: () => 0 });
    expect(kits).toHaveLength(2);
    expect(kits[0]).toBe('GT');
  });
  it('never repeats a kit tested this cycle when others are due', () => {
    const kits = planVisitKits({
      ...base, lastTested: { MKIT2: '2026-01-01T00:00:00Z', DTC: '2025-11-01T00:00:00Z' },
      today: new Date('2026-01-20'), random: () => 0.99,
    });
    expect(kits[1]).not.toBe('MKIT2');
  });
  it('prefers fungicide kits in the rainy season', () => {
    const kits = planVisitKits({ ...base, lastTested: {}, today: new Date('2026-07-01'), random: () => 0 });
    expect(['DTC', 'CARBENDAZIM']).toContain(kits[1]);
  });
});

describe('formatting', () => {
  it('uses the Buddhist Era year in Thai', () => expect(formatDate('2026-11-28T05:00:00Z', 'th')).toContain('2569'));
  it('builds a LINE link with the code filled in', () =>
    expect(lineDeepLink('sacredsource', 'abc')).toBe('https://line.me/R/oaMessage/%40sacredsource/?Code%20abc%3A%20'));
});
