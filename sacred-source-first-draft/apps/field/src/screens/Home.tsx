import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, RefreshControl, Text, View } from 'react-native';
import { db, type RequestRow } from '../db';
import { lastSync, syncAll } from '../sync';
import { supabase } from '../supabase';
import { t } from '../i18n';
import { Button, s } from '../ui';

export default function Home({ onStart, onOutbox }: { onStart: (r: RequestRow) => void; onOutbox: () => void }) {
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [waiting, setWaiting] = useState(0);
  const [busy, setBusy] = useState(false);
  const [syncedAt, setSyncedAt] = useState<string | null>(lastSync());

  const load = useCallback(() => {
    setRequests(db.getAllSync<RequestRow>("SELECT * FROM request WHERE status != 'done' ORDER BY scheduled_for"));
    setWaiting(db.getFirstSync<{ n: number }>("SELECT COUNT(*) AS n FROM outbox WHERE state != 'synced'")?.n ?? 0);
    setSyncedAt(lastSync());
  }, []);

  const sync = useCallback(async () => {
    setBusy(true);
    try { await syncAll(); } catch { /* offline: try again later */ }
    setBusy(false);
    load();
  }, [load]);

  useEffect(() => { load(); sync(); }, [load, sync]);

  return (
    <FlatList
      contentContainerStyle={s.page}
      refreshControl={<RefreshControl refreshing={busy} onRefresh={sync} />}
      ListHeaderComponent={
        <View style={{ gap: 8 }}>
          <Text style={s.h1}>{t.visits}</Text>
          <Pressable onPress={onOutbox} style={s.card}>
            <Text style={s.h2}>{t.outbox}: {waiting} {t.waiting}</Text>
            <Text style={s.quiet}>{t.lastSync}: {syncedAt ? new Date(syncedAt).toLocaleString() : t.never}</Text>
          </Pressable>
          <Button title={t.sync} onPress={sync} disabled={busy} kind="secondary" />
        </View>
      }
      data={requests}
      keyExtractor={(r) => r.id}
      ListEmptyComponent={<Text style={s.quiet}>{t.noVisits}</Text>}
      renderItem={({ item }) => (
        <View style={s.card}>
          <Text style={s.h2}>{item.source_name}</Text>
          <Text style={s.quiet}>{[item.market, item.stall, item.scheduled_for].filter(Boolean).join(' · ')}</Text>
          <Button title={t.start} onPress={() => onStart(item)} />
        </View>
      )}
      ListFooterComponent={<Button title={t.signOut} kind="secondary" onPress={() => supabase.auth.signOut()} />}
    />
  );
}
