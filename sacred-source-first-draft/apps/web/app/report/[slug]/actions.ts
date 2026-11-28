'use server';
import { redirect } from 'next/navigation';
import { isDemo, publicClient } from '@/lib/supabase';

const PATHS = ['status_wrong', 'copied_code', 'illness_or_product'];

export async function sendReport(form: FormData) {
  const slug = String(form.get('slug') ?? '');
  const path = String(form.get('path') ?? '');
  const description = String(form.get('description') ?? '').trim();
  const contact = String(form.get('contact') ?? '').trim();
  const back = `/report/${encodeURIComponent(slug)}`;
  if (!PATHS.includes(path) || description.length < 5) redirect(`${back}?error=1`);
  if (!isDemo) {
    const { error } = await publicClient().rpc('public_report', {
      p_slug: slug, p_path: path, p_description: description.slice(0, 4000), p_contact: contact.slice(0, 200),
    });
    if (error) redirect(`${back}?error=2`);
  }
  redirect(`${back}?done=1`);
}
