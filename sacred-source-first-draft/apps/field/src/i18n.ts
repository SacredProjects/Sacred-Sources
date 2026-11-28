import { getLocales } from 'expo-localization';

// The field app follows the phone's language: Thai on a Thai phone, English otherwise.
export const locale: 'th' | 'en' = getLocales()[0]?.languageCode === 'th' ? 'th' : 'en';

const en = {
  signIn: 'Sign in', email: 'Staff email', password: 'Password', visits: 'Assigned visits', noVisits: 'No visits assigned. Sync to check.',
  outbox: 'Outbox', waiting: 'waiting to upload', sync: 'Sync now', lastSync: 'Last sync', never: 'never',
  start: 'Start inspection', gps: 'GPS', accuracy: 'accuracy', consent: 'Water consent', consentHelp: 'Photograph the signed consent form (WC-1.0) before taking any water sample.',
  consentPhoto: 'Photo of signed form', sampleDesc: 'Sample (e.g. kale, bed 3)', result: 'Result', safe: 'Safe / not detected', unsafe: 'Unsafe / detected',
  reading: 'Reading', lot: 'Kit lot', photo: 'Take photo of the test', retake: 'Retake photo', notes: 'Notes', save: 'Save to outbox',
  missing: 'Missing', saved: 'Saved. It will upload when you have signal.', back: 'Back', queued: 'queued', synced: 'synced', failed: 'failed', retry: 'Retry',
  signOut: 'Sign out',
};
const th: typeof en = {
  signIn: 'เข้าสู่ระบบ', email: 'อีเมลเจ้าหน้าที่', password: 'รหัสผ่าน', visits: 'งานตรวจที่ได้รับมอบหมาย', noVisits: 'ยังไม่มีงานตรวจ กดซิงค์เพื่อตรวจสอบ',
  outbox: 'รายการรอส่ง', waiting: 'รอส่งข้อมูล', sync: 'ซิงค์ตอนนี้', lastSync: 'ซิงค์ล่าสุด', never: 'ยังไม่เคย',
  start: 'เริ่มตรวจ', gps: 'GPS', accuracy: 'ความแม่นยำ', consent: 'ความยินยอมตรวจน้ำ', consentHelp: 'ถ่ายรูปแบบยินยอมที่ลงนามแล้ว (WC-1.0) ก่อนเก็บตัวอย่างน้ำ',
  consentPhoto: 'รูปแบบยินยอมที่ลงนาม', sampleDesc: 'ตัวอย่าง (เช่น คะน้า แปลง 3)', result: 'ผล', safe: 'ปลอดภัย / ไม่พบ', unsafe: 'ไม่ปลอดภัย / พบ',
  reading: 'ค่าที่อ่านได้', lot: 'ล็อตชุดทดสอบ', photo: 'ถ่ายรูปผลทดสอบ', retake: 'ถ่ายใหม่', notes: 'หมายเหตุ', save: 'บันทึกลงรายการรอส่ง',
  missing: 'ยังขาด', saved: 'บันทึกแล้ว จะส่งเมื่อมีสัญญาณ', back: 'กลับ', queued: 'รอส่ง', synced: 'ส่งแล้ว', failed: 'ไม่สำเร็จ', retry: 'ลองใหม่',
  signOut: 'ออกจากระบบ',
};
export const t = locale === 'th' ? th : en;
