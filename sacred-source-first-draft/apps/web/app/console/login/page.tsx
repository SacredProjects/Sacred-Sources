'use client';
import { useState } from 'react';
import { createBrowserClient } from '@supabase/ssr';

export default function Login() {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'sent' | 'error'>('idle');
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!url || !anon) return setState('error');
    const supabase = createBrowserClient(url, anon);
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${window.location.origin}/auth/callback`, shouldCreateUser: false },
    });
    setState(error ? 'error' : 'sent');
  }

  return (
    <main>
      <h1>Staff sign in · เข้าสู่ระบบเจ้าหน้าที่</h1>
      {!url && <p className="quiet">Demo mode: sign-in needs Supabase. Open /console to see sample data.</p>}
      <form onSubmit={send} className="card">
        <label htmlFor="email">Email</label>
        <input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <button type="submit">Send link · ส่งลิงก์</button>
        {state === 'sent' && <p>Check your email · ตรวจสอบอีเมล</p>}
        {state === 'error' && <p className="pill bad">Could not send the link.</p>}
      </form>
    </main>
  );
}
