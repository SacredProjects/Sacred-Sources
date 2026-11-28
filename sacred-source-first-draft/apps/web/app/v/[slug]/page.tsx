import Link from 'next/link';
import { headers } from 'next/headers';
import type { Metadata } from 'next';
import {
  buildKitGroups, daysBetween, formatDate, notTestedFor, publicStatus, tx,
  type KitGroup, type PublicResult,
} from '@sacred/core';
import { getLocale, getMessages } from '@/lib/i18n';
import { getPublicPage, logScan } from '@/lib/data';
import { photoUrl } from '@/lib/supabase';

// Always live: a failed or lapsed test must show on the very next scan.
export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const page = await getPublicPage(params.slug);
  return { title: page ? `${tx(page.name, getLocale())} · Sacred Source` : 'Sacred Source', robots: page?.listed ? undefined : { index: false } };
}

export default async function QrPage({ params }: { params: { slug: string } }) {
  const locale = getLocale();
  const m = getMessages(locale);
  const page = await getPublicPage(params.slug);

  if (!page) {
    return (
      <main>
        <div className="card">
          <p>{m.notFound}</p>
          <Link href={`/report/${encodeURIComponent(params.slug)}`}>{m.reportProblem}</Link>
        </div>
      </main>
    );
  }

  const h = headers();
  // Rough scanner area from the hosting provider's IP lookup; used only to flag copied codes.
  const area = h.get('x-vercel-ip-city') ?? h.get('cf-ipcity') ?? null;
  logScan(page.slug, area ? decodeURIComponent(area) : null, h.get('user-agent')).catch(() => {});

  const now = new Date();
  const status = publicStatus(page, now);
  const groups = status === 'unverified' ? [] : buildKitGroups(page, now).filter((g) => g.state !== 'expired');
  const base = groups.find((g) => g.isBase)?.result;
  const missing = notTestedFor(page);
  const photo = photoUrl(page.photoPath);
  const products = page.products?.[locale] ?? page.products?.en ?? [];
  const place = [page.area.tambon, page.area.amphoe, page.area.province].filter(Boolean).join(', ');
  const note = status === 'verified' ? m.verifiedNote : status === 'overdue' ? m.overdueNote : m.unverifiedNote;

  return (
    <main>
      <div className="card">
        {photo ? <img className="photo" src={photo} alt={tx(page.name, locale)} /> : <div className="photo">{tx(page.name, locale)}</div>}
        <h1>{tx(page.name, locale)}</h1>
        <div className="quiet">{m.types[page.businessType]}</div>
        <dl className="facts">
          {page.marketName && (<><dt>{m.market}</dt><dd>{page.marketName}</dd></>)}
          {page.stallNumber && (<><dt>{m.stall}</dt><dd>{page.stallNumber}</dd></>)}
          {place && (<><dt>{m.location}</dt><dd>{place}</dd></>)}
          {products.length > 0 && (<><dt>{m.products}</dt><dd>{products.join(', ')}</dd></>)}
          {page.kits.some((k) => k.inPlan && k.matrix === 'produce') && (<><dt>{m.testingLevel}</dt><dd>{tx(page.plan.name, locale)}</dd></>)}
        </dl>
      </div>

      <div className="card">
        <span className={`badge ${status}`}>{status === 'verified' ? '✓ ' : ''}{m[status]}</span>
        <p>{note}</p>
        {base && status !== 'unverified' && (
          <p>
            <strong>{m.lastTested}:</strong> {formatDate(base.measuredAt, locale)} ({m.daysAgo(Math.max(0, daysBetween(base.measuredAt, now)))})
          </p>
        )}
      </div>

      {groups.length > 0 && (
        <div className="card">
          <h2>{m.testsPassed}</h2>
          {groups.map((g) => <TestRow key={g.kit.code} g={g} locale={locale} m={m} />)}
        </div>
      )}

      {page.waterConsent && page.waterResults.length > 0 && (
        <div className="card">
          <h2>{m.waterTitle}</h2>
          <table>
            <thead><tr><th>{m.test}</th><th>{m.date}</th><th>{m.limit}</th><th></th></tr></thead>
            <tbody>
              {page.waterResults.map((r, i) => <WaterRow key={i} r={r} locale={locale} m={m} />)}
            </tbody>
          </table>
        </div>
      )}

      {missing.length > 0 && (
        <div className="card">
          <h2>{m.notTested}</h2>
          <ul>
            {missing.map((k) => <li key={k.code}>{tx(k.screensFor, locale)}</li>)}
          </ul>
          <p className="quiet">{m.notTestedNote}</p>
        </div>
      )}

      {page.certification && (
        <div className="card">
          <h2>{m.certTitle}</h2>
          <p>{page.certification.scheme} · {page.certification.body}</p>
          {page.certification.lastAuditOn && (
            <p><strong>{m.certAudit}:</strong> {formatDate(page.certification.lastAuditOn, locale)}</p>
          )}
          <p className="quiet">
            {page.certification.checkedAt ? m.certChecked(formatDate(page.certification.checkedAt, locale)) : m.certDeclared}
          </p>
          <p className="quiet">{m.certContrast}</p>
        </div>
      )}

      <div className="card">
        <h2>{m.whatThisMeans}</h2>
        <p className="quiet">{m.whatThisMeansBody}</p>
        <Link href={`/report/${page.slug}`}>{m.reportProblem}</Link>
      </div>
    </main>
  );
}

type M = ReturnType<typeof getMessages>;

function TestRow({ g, locale, m }: { g: KitGroup; locale: 'th' | 'en'; m: M }) {
  const r = g.result;
  return (
    <div className="test">
      <div className="row">
        <strong>{tx(g.kit.name, locale)}</strong>
        {r ? (
          <span className={`pill ${r.evidenceClass === 'lab_confirmed' ? 'good' : ''}`}>
            {r.evidenceClass === 'lab_confirmed' ? m.labConfirmed : m.fieldScreen}
          </span>
        ) : (
          <span className="pill">{m.notYetTested}</span>
        )}
      </div>
      <div className="quiet">{m.screensFor}: {tx(g.kit.screensFor, locale)}</div>
      {r && (
        <dl className="facts">
          {r.sampleDescription && (<><dt>{m.sample}</dt><dd>{r.sampleDescription}</dd></>)}
          <dt>{m.date}</dt><dd>{formatDate(r.measuredAt, locale)}</dd>
          <dt>{m.validUntil}</dt>
          <dd>
            {formatDate(g.validUntil, locale)} {g.state === 'overdue' && <span className="pill warn">{m.overdue}</span>}
          </dd>
          {r.inspectorCode && (<><dt>{m.inspector}</dt><dd>{r.inspectorCode}</dd></>)}
        </dl>
      )}
    </div>
  );
}

function WaterRow({ r, locale, m }: { r: PublicResult; locale: 'th' | 'en'; m: M }) {
  return (
    <tr>
      <td>{r.reading}{r.unit ? ` ${r.unit}` : ''}<div className="quiet">{r.evidenceClass === 'lab_confirmed' ? m.labConfirmed : m.fieldScreen}</div></td>
      <td>{formatDate(r.measuredAt, locale)}</td>
      <td>{r.limitApplied ?? ''}</td>
      <td><span className={`pill ${r.passed ? 'good' : 'bad'}`}>{r.passed ? m.passed : m.failed}</span></td>
    </tr>
  );
}
