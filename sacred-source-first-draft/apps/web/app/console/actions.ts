'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { isDemo, staffClient } from '@/lib/supabase';

/** Approve or reject an inspection. The database refuses if you inspected it yourself. */
export async function review(form: FormData) {
  if (isDemo) redirect('/console?demo=1');
  const id = String(form.get('id'));
  const approve = form.get('decision') === 'approve';
  const reason = String(form.get('reason') ?? '').slice(0, 1000) || null;
  const { error } = await staffClient().rpc('review_inspection', { p_inspection: id, p_approve: approve, p_reason: reason });
  if (error) redirect(`/console?error=${encodeURIComponent(error.message)}`);
  revalidatePath('/console');
}

export async function setWindow(form: FormData) {
  if (isDemo) redirect('/console?demo=1');
  const supabase = staffClient();
  const customerId = String(form.get('customerId'));
  const newDays = Number(form.get('days'));
  const reason = String(form.get('reason'));
  const { data: acct } = await supabase.from('customer_account').select('validity_days').eq('id', customerId).single();
  if (!acct || ![30, 60].includes(newDays)) redirect('/console?error=window');
  const { data: user } = await supabase.auth.getUser();
  await supabase.from('window_change').insert({ customer_id: customerId, old_days: acct.validity_days, new_days: newDays, reason, changed_by: user.user?.id });
  await supabase.from('customer_account').update({ validity_days: newDays }).eq('id', customerId);
  revalidatePath('/console');
}
