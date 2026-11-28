'use server';
import { redirect } from 'next/navigation';
import { isDemo, publicClient } from '@/lib/supabase';

const TYPES = ['farm', 'market_vendor', 'food_stall', 'restaurant', 'household', 'other_business'];

export async function signUp(form: FormData) {
  const get = (k: string) => String(form.get(k) ?? '').trim().slice(0, 200);
  const businessType = get('businessType');
  if (!get('name') || !TYPES.includes(businessType) || (!get('phone') && !get('lineId'))) {
    redirect('/signup?error=1');
  }
  if (!isDemo) {
    const { error } = await publicClient().rpc('public_signup', {
      p: {
        name: get('name'), businessType, contactName: get('contactName'), phone: get('phone'), lineId: get('lineId'),
        email: get('email'), marketName: get('marketName'), stallNumber: get('stallNumber'),
        amphoe: get('amphoe'), province: get('province'),
        level: Number(get('level') || 1), wantsWater: form.get('wantsWater') === 'on', wantsSoil: form.get('wantsSoil') === 'on',
      },
    });
    if (error) redirect('/signup?error=2');
  }
  redirect('/signup?done=1');
}
