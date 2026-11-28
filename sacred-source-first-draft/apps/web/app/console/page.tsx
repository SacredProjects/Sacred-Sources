import Link from 'next/link';
import { redirect } from 'next/navigation';
import { formatDate, tx } from '@sacred/core';
import { getLocale, getMessages } from '@/lib/i18n';
import { isDemo, staffClient } from '@/lib/supabase';
import { demoPages, demoQueue } from '@/lib/demo';
import { review } from './actions';

export const dynamic = 'force-dynamic';

interface QueueRow { id: string; source: string; inspector: string; received: string; allPassed: boolean | null; photosPending: number }
interface RequestRow { id: string; source: string; slug: string; origin: string; requested: string; status: string }
interface ReportRow { id: string; path: string; description: string; created: string; priority: number }

export default async function Console({ searchParams }: { searchParams: { error?: string } }) {
  const locale = getLocale();
  const m = getMessages(locale);
  let queue: QueueRow[] = [];
  let requests: RequestRow[] = [];
  let reports: ReportRow[] = [];

  if (isDemo) {
    queue = demoQueue;
    requests = demoPages.map((p, i) => ({ id: String(i), source: tx(p.name, locale), slug: p.slug, origin: 'sign_up', requested: new Date().toISOString(), status: 'requested' }));
  } else {
    const supabase = staffClient();
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) redirect('/console/login');
    const [q, r, rep] = await Promise.all([
      supabase.from('review_queue').select('*').order('received_at'),
      supabase.from('test_request').select('id, origin, status, requested_at, source:source_id(name, public_slug)').in('status', ['requested', 'scheduled']).order('requested_at'),
      supabase.from('report').select('id, path, description, created_at, priority').eq('triage_state', 'received').order('priority', { ascending: false }),
    ]);
    queue = (q.data ?? []).map((x: any) => ({ id: x.id, source: tx(x.source_name, locale), inspector: x.inspector, received: x.received_at, allPassed: x.all_passed, photosPending: x.photos_pending }));
    requests = (r.data ?? []).map((x: any) => ({ id: x.id, source: tx(x.source?.name, locale), slug: x.source?.public_slug, origin: x.origin, requested: x.requested_at, status: x.status }));
    reports = (rep.data ?? []).map((x: any) => ({ id: x.id, path: x.path, description: x.description, created: x.created_at, priority: x.priority }));
  }

  return (
    <main>
      <h1>{m.consoleTitle}</h1>
      {searchParams.error && <p className="pill bad">{searchParams.error}</p>}

      <div className="card">
        <h2>{m.reviewQueue}</h2>
        {queue.length === 0 ? <p className="quiet">{m.nothingHere}</p> : (
          <table>
            <tbody>
              {queue.map((row) => (
                <tr key={row.id}>
                  <td>
                    {row.source}
                    <div className="quiet">{row.inspector} · {formatDate(row.received, locale)}</div>
                    {row.photosPending > 0 && <span className="pill warn">{row.photosPending} photos uploading</span>}{' '}
                    <span className={`pill ${row.allPassed ? 'good' : 'bad'}`}>{row.allPassed ? m.passed : m.failed}</span>
                  </td>
                  <td>
                    <form action={review}>
                      <input type="hidden" name="id" value={row.id} />
                      <input name="reason" placeholder="Reason / note" />
                      <button name="decision" value="approve" disabled={row.photosPending > 0}>{m.approve}</button>{' '}
                      <button name="decision" value="reject" className="secondary">{m.reject}</button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="card">
        <h2>{m.newRequests}</h2>
        {requests.length === 0 ? <p className="quiet">{m.nothingHere}</p> : (
          <ul className="plain">
            {requests.map((r) => (
              <li key={r.id}>
                <Link href={`/v/${r.slug}`}>{r.source}</Link> <span className="pill">{r.origin}</span>{' '}
                <span className="quiet">{formatDate(r.requested, locale)}</span>{' '}
                <Link href={`/console/qr/${r.slug}`}>{m.printQr}</Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="card">
        <h2>{m.reports}</h2>
        {reports.length === 0 ? <p className="quiet">{m.nothingHere}</p> : (
          <ul className="plain">
            {reports.map((r) => (
              <li key={r.id}>
                <span className={`pill ${r.priority > 0 ? 'bad' : ''}`}>{r.path}</span> {r.description}
                <div className="quiet">{formatDate(r.created, locale)}</div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
