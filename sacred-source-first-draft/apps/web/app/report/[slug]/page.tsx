import { lineDeepLink } from '@sacred/core';
import { getMessages } from '@/lib/i18n';
import { sendReport } from './actions';

export default function Report({ params, searchParams }: { params: { slug: string }; searchParams: { done?: string; error?: string } }) {
  const m = getMessages();
  const oa = process.env.NEXT_PUBLIC_LINE_OA_ID;
  if (searchParams.done) return <main><div className="card"><p>{m.reportDone}</p></div></main>;
  return (
    <main>
      <h1>{m.reportTitle}</h1>
      <p className="quiet">{m.reportIntro}</p>
      <form action={sendReport} className="card">
        <input type="hidden" name="slug" value={params.slug} />
        <label className="check"><input type="radio" name="path" value="status_wrong" required /> {m.pathStatusWrong}</label>
        <label className="check"><input type="radio" name="path" value="copied_code" /> {m.pathCopied}</label>
        <label className="check"><input type="radio" name="path" value="illness_or_product" /> {m.pathIllness}</label>
        <label htmlFor="description">{m.describe}</label>
        <textarea id="description" name="description" rows={5} required minLength={5} maxLength={4000} />
        <label htmlFor="contact">{m.yourContact}</label>
        <input id="contact" name="contact" maxLength={200} />
        {searchParams.error && <p className="pill bad">!</p>}
        <button type="submit">{m.submit}</button>
      </form>
      {oa && (
        <p><a className="button" href={lineDeepLink(oa, params.slug)}>{m.orLine}</a></p>
      )}
    </main>
  );
}
