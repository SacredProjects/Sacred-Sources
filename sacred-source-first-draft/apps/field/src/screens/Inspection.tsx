import { useEffect, useMemo, useState } from 'react';
import { Image, ScrollView, Text, TextInput, View } from 'react-native';
import * as Crypto from 'expo-crypto';
import * as FileSystem from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { planVisitKits, sampleCode } from '@sacred/core';
import { db, enqueue, type KitRow, type LotRow, type RequestRow } from '../db';
import { supabase } from '../supabase';
import { locale, t } from '../i18n';
import { Button, s } from '../ui';

const WATER_KINDS = ['well', 'spring', 'tap', 'water_filter', 'tank'];

interface Photo { uri: string; sha256: string; takenAt: string }
interface KitEntry { passed: boolean | null; reading: string; lotId: string | null; photo: Photo | null }

/** Takes a photo with the camera only (never the gallery), keeps a copy and hashes it on the phone. */
async function takePhoto(): Promise<Photo | null> {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) return null;
  const shot = await ImagePicker.launchCameraAsync({ quality: 0.7, exif: true });
  if (shot.canceled) return null;
  const uri = `${FileSystem.documentDirectory}${Crypto.randomUUID()}.jpg`;
  await FileSystem.copyAsync({ from: shot.assets[0].uri, to: uri });
  const base64 = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const digest = await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, bytes);
  const sha256 = Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
  return { uri, sha256, takenAt: new Date().toISOString() };
}

export default function Inspection({ request, onDone }: { request: RequestRow; onDone: () => void }) {
  const startedAt = useMemo(() => new Date().toISOString(), []);
  const [gps, setGps] = useState<Location.LocationObject | null>(null);
  const [sampleDesc, setSampleDesc] = useState('');
  const [notes, setNotes] = useState('');
  const [consentPhoto, setConsentPhoto] = useState<Photo | null>(null);
  const [saved, setSaved] = useState(false);

  const allKits = useMemo(() => db.getAllSync<KitRow>('SELECT * FROM kit'), []);
  const lots = useMemo(() => db.getAllSync<LotRow>('SELECT * FROM kit_lot'), []);
  const isWater = WATER_KINDS.includes(request.source_kind) || request.wants_water === 1;

  // Kits for this visit: as scheduled by staff, or the base kit plus one random rotating kit.
  const kits = useMemo(() => {
    const planCodes: string[] = JSON.parse(request.plan_kit_codes || '["GT"]');
    const produceCodes: string[] = request.kit_codes
      ? JSON.parse(request.kit_codes)
      : WATER_KINDS.includes(request.source_kind)
        ? []
        : planVisitKits({
            planKitCodes: planCodes,
            lastTested: {},
            fungicideCodes: allKits.filter((k) => k.is_fungicide).map((k) => k.code),
            windowDays: request.validity_days,
          });
    const codes = [...produceCodes, ...(isWater ? allKits.filter((k) => k.matrix === 'water').map((k) => k.code) : [])];
    return codes.map((c) => allKits.find((k) => k.code === c)).filter((k): k is KitRow => !!k);
  }, [request, allKits, isWater]);

  const [entries, setEntries] = useState<Record<string, KitEntry>>({});
  const entry = (code: string): KitEntry => entries[code] ?? { passed: null, reading: '', lotId: null, photo: null };
  const update = (code: string, patch: Partial<KitEntry>) => setEntries((e) => ({ ...e, [code]: { ...entry(code), ...patch } }));

  useEffect(() => {
    (async () => {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.granted) setGps(await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }));
    })();
  }, []);

  const missing: string[] = [];
  if (!gps) missing.push(t.gps);
  if (isWater && !consentPhoto) missing.push(t.consent);
  for (const k of kits) {
    const e = entry(k.code);
    if (e.passed === null || !e.photo) missing.push(locale === 'th' ? k.name_th : k.name_en);
  }

  async function save() {
    const { data } = await supabase.auth.getSession(); // stored session: works offline
    const me = data.session?.user.id;
    if (!me || missing.length) return;
    const inspectionId = Crypto.randomUUID();
    const label = request.source_name;
    const loc = { lat: gps?.coords.latitude ?? null, lng: gps?.coords.longitude ?? null };

    enqueue('inspection', {
      id: inspectionId, source_id: request.source_id, test_request_id: request.id, inspector_id: me,
      started_at: startedAt, ...loc, gps_accuracy_m: gps?.coords.accuracy ?? null, notes: notes || null,
    }, `${label}: inspection`);

    const addPhoto = (p: Photo, resultId: string | null) => {
      const id = Crypto.randomUUID();
      db.runSync('INSERT INTO photo (id, inspection_id, local_uri, sha256) VALUES (?, ?, ?, ?)', id, inspectionId, p.uri, p.sha256);
      enqueue('evidence', { id, inspection_id: inspectionId, test_result_id: resultId, sha256: p.sha256, captured_at: p.takenAt, ...loc }, `${label}: photo`);
      return id;
    };

    if (isWater && consentPhoto) {
      const evId = addPhoto(consentPhoto, null);
      // Consent comes before sampling, so its time is the photo time.
      enqueue('consent', {
        id: Crypto.randomUUID(), source_id: request.source_id, given_at: consentPhoto.takenAt, collected_by: me,
        method: 'paper_photo', form_version: 'WC-1.0', evidence_id: evId,
      }, `${label}: consent`);
    }

    const samples: Record<string, string> = {};
    for (const k of kits) {
      const matrix = k.matrix;
      if (!samples[matrix]) {
        samples[matrix] = Crypto.randomUUID();
        enqueue('sample', {
          id: samples[matrix], inspection_id: inspectionId, code: sampleCode(), matrix,
          description: sampleDesc || null, collected_at: new Date().toISOString(), ...loc,
        }, `${label}: sample`);
      }
      const e = entry(k.code);
      const resultId = Crypto.randomUUID();
      enqueue('test_result', {
        id: resultId, sample_id: samples[matrix], kit_id: k.id, kit_lot_id: e.lotId,
        reading: e.reading || (e.passed ? 'safe' : 'unsafe'), passed: e.passed, limit_applied: k.threshold_text,
        measured_at: e.photo!.takenAt, evidence_class: 'field_screen', entered_by: me,
      }, `${label}: ${k.code}`);
      addPhoto(e.photo!, resultId);
    }
    db.runSync("UPDATE request SET status = 'done' WHERE id = ?", request.id);
    setSaved(true);
  }

  if (saved) {
    return (
      <View style={s.page}>
        <Text style={s.h2}>{t.saved}</Text>
        <Button title={t.back} onPress={onDone} />
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={s.page}>
      <Button title={t.back} kind="secondary" onPress={onDone} />
      <Text style={s.h1}>{request.source_name}</Text>
      <Text style={s.quiet}>
        {t.gps}: {gps ? `${gps.coords.latitude.toFixed(5)}, ${gps.coords.longitude.toFixed(5)} (${t.accuracy} ${Math.round(gps.coords.accuracy ?? 0)} m)` : '…'}
      </Text>

      {isWater && (
        <View style={s.card}>
          <Text style={s.h2}>{t.consent}</Text>
          <Text style={s.quiet}>{t.consentHelp}</Text>
          {consentPhoto && <Image source={{ uri: consentPhoto.uri }} style={{ height: 140, borderRadius: 8 }} />}
          <Button title={consentPhoto ? t.retake : t.consentPhoto} kind="secondary" onPress={async () => setConsentPhoto(await takePhoto())} />
        </View>
      )}

      <TextInput style={s.input} placeholder={t.sampleDesc} value={sampleDesc} onChangeText={setSampleDesc} />

      {kits.map((k) => {
        const e = entry(k.code);
        const kitLots = lots.filter((l) => l.kit_id === k.id);
        return (
          <View key={k.code} style={s.card}>
            <Text style={s.h2}>{locale === 'th' ? k.name_th : k.name_en}</Text>
            <View style={s.row}>
              <Button title={t.safe} kind={e.passed === true ? 'primary' : 'secondary'} onPress={() => update(k.code, { passed: true })} />
              <Button title={t.unsafe} kind={e.passed === false ? 'primary' : 'secondary'} onPress={() => update(k.code, { passed: false })} />
            </View>
            {k.result_type !== 'pass_unsafe' && (
              <TextInput style={s.input} placeholder={t.reading} value={e.reading} onChangeText={(v) => update(k.code, { reading: v })} />
            )}
            {kitLots.length > 0 && (
              <View style={s.row}>
                <Text style={s.quiet}>{t.lot}:</Text>
                {kitLots.map((l) => (
                  <Button key={l.id} title={l.lot_number} kind={e.lotId === l.id ? 'primary' : 'secondary'} onPress={() => update(k.code, { lotId: l.id })} />
                ))}
              </View>
            )}
            {e.photo && <Image source={{ uri: e.photo.uri }} style={{ height: 160, borderRadius: 8 }} />}
            <Button title={e.photo ? t.retake : t.photo} kind="secondary" onPress={async () => update(k.code, { photo: await takePhoto() })} />
          </View>
        );
      })}

      <TextInput style={[s.input, { minHeight: 80 }]} placeholder={t.notes} multiline value={notes} onChangeText={setNotes} />
      {missing.length > 0 && <Text style={s.bad}>{t.missing}: {missing.join(', ')}</Text>}
      <Button title={t.save} onPress={save} disabled={missing.length > 0} />
    </ScrollView>
  );
}
