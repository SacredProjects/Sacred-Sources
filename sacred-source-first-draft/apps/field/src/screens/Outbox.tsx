import { useEffect, useState } from 'react';
import { FlatList, Text, View } from 'react-native';
import { db, type OutboxRow } from '../db';
import { push } from '../sync';
import { t } from '../i18n';
import { Button, s } from '../ui';

// Inspectors must always see what has and hasn't reached the server.
export default function Outbox({ onBack }: { onBack: () => void }) {
  const [rows, setRows] = useState<OutboxRow[]>([]);
  const load = () => setRows(db.getAllSync<OutboxRow>('SELECT * FROM outbox ORDER BY seq DESC LIMIT 200'));
  useEffect(load, []);
  return (
    <FlatList
      contentContainerStyle={s.page}
      ListHeaderComponent={
        <View style={s.row}>
          <Button title={t.back} kind="secondary" onPress={onBack} />
          <Button title={t.retry} onPress={async () => { try { await push(); } catch {} load(); }} />
        </View>
      }
      data={rows}
      keyExtractor={(r) => String(r.seq)}
      renderItem={({ item }) => (
        <View style={s.card}>
          <Text style={s.h2}>{item.label ?? item.tbl}</Text>
          <Text style={item.state === 'failed' ? s.bad : s.quiet}>
            {t[item.state as 'queued' | 'synced' | 'failed'] ?? item.state} · {new Date(item.created_at).toLocaleString()}
          </Text>
          {item.error && <Text style={s.bad}>{item.error}</Text>}
        </View>
      )}
    />
  );
}
