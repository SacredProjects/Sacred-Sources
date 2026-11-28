import * as FileSystem from 'expo-file-system';
import { db, getMeta, setMeta, type OutboxRow } from './db';
import { supabase } from './supabase';

/** Pull assigned visits and the kit catalog. Safe to call often; does nothing useful offline. */
export async function pull(): Promise<void> {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return;

  const kits = await supabase.from('test_kit').select('id, code, name, result_type, matrix, threshold_text, is_fungicide').eq('active', true);
  if (kits.error) throw kits.error;
  for (const k of kits.data) {
    db.runSync('INSERT OR REPLACE INTO kit VALUES (?, ?, ?, ?, ?, ?, ?, ?)', k.id, k.code, k.name?.th ?? '', k.name?.en ?? '', k.result_type, k.matrix, k.threshold_text, k.is_fungicide ? 1 : 0);
  }
  const lots = await supabase.from('kit_lot').select('id, kit_id, lot_number, expires_on').gte('expires_on', new Date().toISOString().slice(0, 10));
  if (lots.error) throw lots.error;
  db.runSync('DELETE FROM kit_lot');
  for (const l of lots.data) db.runSync('INSERT INTO kit_lot VALUES (?, ?, ?, ?)', l.id, l.kit_id, l.lot_number, l.expires_on);

  const reqs = await supabase
    .from('test_request')
    .select('id, source_id, scheduled_for, kit_codes, status, source:source_id(name, kind, market_name, stall_number), customer:customer_id(validity_days, wants_water_test, plan:plan_id(kit_codes))')
    .eq('inspector_id', auth.user.id)
    .in('status', ['scheduled', 'requested']);
  if (reqs.error) throw reqs.error;
  for (const r of reqs.data as any[]) {
    db.runSync(
      'INSERT OR REPLACE INTO request VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      r.id, r.source_id, r.source?.name?.th ?? r.source?.name?.en ?? '', r.source?.kind ?? '', r.source?.market_name ?? null,
      r.source?.stall_number ?? null, r.scheduled_for, r.kit_codes ? JSON.stringify(r.kit_codes) : null,
      JSON.stringify(r.customer?.plan?.kit_codes ?? ['GT']), r.customer?.validity_days ?? 30, r.customer?.wants_water_test ? 1 : 0, r.status,
    );
  }
  setMeta('last_pull', new Date().toISOString());
}

/**
 * Push the outbox in order. Rows go up first (small), photos after. The server upserts on the
 * device-made id, so a retry after a dropped connection never makes a duplicate.
 */
export async function push(): Promise<{ sent: number; failed: number }> {
  let sent = 0, failed = 0;
  const rows = db.getAllSync<OutboxRow>("SELECT * FROM outbox WHERE state != 'synced' ORDER BY seq");
  for (const row of rows) {
    const { error } = await supabase.from(row.tbl).upsert(JSON.parse(row.payload), { onConflict: 'id', ignoreDuplicates: true });
    if (error) {
      db.runSync("UPDATE outbox SET state = 'failed', error = ? WHERE seq = ?", error.message, row.seq);
      failed++;
      break; // keep order: later rows depend on earlier ones
    }
    db.runSync("UPDATE outbox SET state = 'synced', error = NULL WHERE seq = ?", row.seq);
    sent++;
  }
  // photos: only after their evidence rows exist on the server
  const photos = db.getAllSync<{ id: string; inspection_id: string; local_uri: string; sha256: string }>(
    "SELECT p.* FROM photo p WHERE uploaded = 0 AND NOT EXISTS (SELECT 1 FROM outbox o WHERE o.row_id = p.id AND o.state != 'synced')",
  );
  for (const p of photos) {
    try {
      const path = `${p.inspection_id}/${p.id}.jpg`;
      const base64 = await FileSystem.readAsStringAsync(p.local_uri, { encoding: FileSystem.EncodingType.Base64 });
      const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      const up = await supabase.storage.from('evidence').upload(path, bytes, { contentType: 'image/jpeg', upsert: false });
      if (up.error && !String(up.error.message).includes('exists')) throw up.error;
      const ev = await supabase.from('evidence').update({ storage_path: path }).eq('id', p.id).is('storage_path', null);
      if (ev.error) throw ev.error;
      db.runSync('UPDATE photo SET uploaded = 1 WHERE id = ?', p.id);
      sent++;
    } catch {
      failed++;
    }
  }
  setMeta('last_push', new Date().toISOString());
  return { sent, failed };
}

export async function syncAll() {
  const result = await push();
  await pull();
  return result;
}

export function lastSync(): string | null {
  return getMeta('last_push');
}
