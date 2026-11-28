import * as SQLite from 'expo-sqlite';

// SQLite on the phone is the source of truth for the inspector. Screens read only from here.
export const db = SQLite.openDatabaseSync('sacred.db');

db.execSync(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS request (
    id TEXT PRIMARY KEY, source_id TEXT NOT NULL, source_name TEXT, source_kind TEXT, market TEXT, stall TEXT,
    scheduled_for TEXT, kit_codes TEXT, plan_kit_codes TEXT, validity_days INTEGER, wants_water INTEGER, status TEXT
  );
  CREATE TABLE IF NOT EXISTS kit (
    id TEXT PRIMARY KEY, code TEXT UNIQUE, name_th TEXT, name_en TEXT, result_type TEXT, matrix TEXT,
    threshold_text TEXT, is_fungicide INTEGER
  );
  CREATE TABLE IF NOT EXISTS kit_lot (id TEXT PRIMARY KEY, kit_id TEXT, lot_number TEXT, expires_on TEXT);
  -- Every record waiting to reach the server, oldest first. Rows are never deleted, only marked synced.
  CREATE TABLE IF NOT EXISTS outbox (
    seq INTEGER PRIMARY KEY AUTOINCREMENT, tbl TEXT NOT NULL, row_id TEXT NOT NULL, payload TEXT NOT NULL,
    label TEXT, state TEXT NOT NULL DEFAULT 'queued', error TEXT, created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS photo (
    id TEXT PRIMARY KEY, inspection_id TEXT NOT NULL, local_uri TEXT NOT NULL, sha256 TEXT NOT NULL,
    uploaded INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT);
`);

export interface RequestRow {
  id: string; source_id: string; source_name: string; source_kind: string; market: string | null; stall: string | null;
  scheduled_for: string | null; kit_codes: string | null; plan_kit_codes: string; validity_days: number; wants_water: number; status: string;
}
export interface KitRow { id: string; code: string; name_th: string; name_en: string; result_type: string; matrix: string; threshold_text: string | null; is_fungicide: number }
export interface LotRow { id: string; kit_id: string; lot_number: string; expires_on: string }
export interface OutboxRow { seq: number; tbl: string; row_id: string; payload: string; label: string | null; state: string; error: string | null; created_at: string }

export function enqueue(tbl: string, row: Record<string, unknown>, label?: string) {
  db.runSync('INSERT INTO outbox (tbl, row_id, payload, label, created_at) VALUES (?, ?, ?, ?, ?)',
    tbl, String(row.id), JSON.stringify(row), label ?? null, new Date().toISOString());
}

export function getMeta(k: string): string | null {
  return db.getFirstSync<{ v: string }>('SELECT v FROM meta WHERE k = ?', k)?.v ?? null;
}
export function setMeta(k: string, v: string) {
  db.runSync('INSERT OR REPLACE INTO meta (k, v) VALUES (?, ?)', k, v);
}
