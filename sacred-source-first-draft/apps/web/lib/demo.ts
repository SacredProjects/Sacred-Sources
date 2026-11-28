import type { PublicKit, PublicPageData } from '@sacred/core';

// Sample data so the site shows something real-looking before a database is connected.
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();

const catalog: Omit<PublicKit, 'inPlan'>[] = [
  { code: 'GT', name: { th: 'ชุดทดสอบ GT', en: 'GT test kit' }, screensFor: { th: 'สารกำจัดแมลงกลุ่มออร์กาโนฟอสเฟตและคาร์บาเมต', en: 'Organophosphate and carbamate insecticides' }, matrix: 'produce' },
  { code: 'MKIT2', name: { th: 'ชุดทดสอบ M KIT2', en: 'M KIT2' }, screensFor: { th: 'สารกำจัดแมลงกลุ่มไพรีทรอยด์และออร์กาโนคลอรีน', en: 'Pyrethroid and organochlorine insecticides' }, matrix: 'produce' },
  { code: 'DTC', name: { th: 'ชุดทดสอบไดไทโอคาร์บาเมต', en: 'Dithiocarbamate (DTC) kit' }, screensFor: { th: 'สารป้องกันกำจัดเชื้อรากลุ่มไดไทโอคาร์บาเมต', en: 'Dithiocarbamate fungicides such as mancozeb' }, matrix: 'produce', isFungicide: true },
  { code: 'CARBENDAZIM', name: { th: 'แถบทดสอบคาร์เบนดาซิม', en: 'Carbendazim strip' }, screensFor: { th: 'สารป้องกันกำจัดเชื้อราคาร์เบนดาซิม', en: 'Carbendazim fungicide' }, matrix: 'produce', isFungicide: true },
  { code: 'HERBICIDE', name: { th: 'ชุดทดสอบไกลโฟเซตและพาราควอต', en: 'Glyphosate and paraquat kit' }, screensFor: { th: 'สารกำจัดวัชพืชไกลโฟเซตและพาราควอต', en: 'Glyphosate and paraquat herbicides' }, matrix: 'produce' },
  { code: 'WATER_CHEM', name: { th: 'ชุดทดสอบเคมีและโลหะหนักในน้ำ', en: 'Water chemical and heavy metals kit' }, screensFor: { th: 'สารเคมีและโลหะหนักในน้ำ', en: 'Chemicals and heavy metals in water' }, matrix: 'water' },
];
const kitsFor = (codes: string[]): PublicKit[] => catalog.map((k) => ({ ...k, inPlan: codes.includes(k.code) }));

export const demoPages: PublicPageData[] = [
  {
    slug: 'demo-farm',
    name: { th: 'สวนผักอินทรีย์บ้านแม่แตง', en: 'Ban Mae Taeng Organic Garden' },
    orgName: { th: 'สวนผักอินทรีย์บ้านแม่แตง', en: 'Ban Mae Taeng Organic Garden' },
    businessType: 'farm', kind: 'farm_plot',
    products: { th: ['ผักกาดหอม', 'คะน้า', 'ผักชี'], en: ['Lettuce', 'Kale', 'Coriander'] },
    area: { tambon: 'Inthakhin', amphoe: 'Mae Taeng', province: 'Chiang Mai' },
    listed: true, validityDays: 30,
    plan: { level: 3, name: { th: 'ระดับ 3', en: 'Level 3' }, kitCodes: ['GT', 'MKIT2', 'DTC', 'CARBENDAZIM'] },
    kits: kitsFor(['GT', 'MKIT2', 'DTC', 'CARBENDAZIM']),
    certification: { scheme: 'Organic Thailand', body: 'Department of Agriculture', lastAuditOn: daysAgo(240), validUntil: daysAgo(-120), checkedAt: daysAgo(30) },
    latest: { status: 'verified', tier: 'field', validFrom: daysAgo(6) },
    results: [
      { kitCode: 'GT', reading: 'safe', passed: true, measuredAt: daysAgo(6), evidenceClass: 'field_screen', sampleDescription: 'Kale, bed 3', inspectorCode: 'SS-04' },
      { kitCode: 'DTC', reading: 'not detected', passed: true, measuredAt: daysAgo(6), evidenceClass: 'field_screen', sampleDescription: 'Kale, bed 3', inspectorCode: 'SS-04' },
      { kitCode: 'MKIT2', reading: 'no change', passed: true, measuredAt: daysAgo(36), evidenceClass: 'field_screen', sampleDescription: 'Lettuce, bed 1', inspectorCode: 'SS-04' },
      { kitCode: 'CARBENDAZIM', reading: 'negative', passed: true, measuredAt: daysAgo(66), evidenceClass: 'lab_confirmed', sampleDescription: 'Coriander', inspectorCode: 'SS-02' },
    ],
    waterResults: [],
  },
  {
    slug: 'demo-vendor',
    name: { th: 'แผงผักป้าแดง', en: 'Auntie Daeng\'s vegetables' },
    orgName: { th: 'แผงผักป้าแดง', en: 'Auntie Daeng\'s vegetables' },
    businessType: 'market_vendor', kind: 'stall', marketName: 'Kad Muang Mai', stallNumber: 'B-17',
    products: { th: ['ผักใบเขียว', 'มะเขือเทศ'], en: ['Leafy greens', 'Tomatoes'] },
    area: { amphoe: 'Mueang Chiang Mai', province: 'Chiang Mai' },
    listed: true, validityDays: 30,
    plan: { level: 1, name: { th: 'ระดับ 1', en: 'Level 1' }, kitCodes: ['GT'] },
    kits: kitsFor(['GT']),
    latest: { status: 'verified', tier: 'field', validFrom: daysAgo(38) },
    results: [{ kitCode: 'GT', reading: 'safe', passed: true, measuredAt: daysAgo(38), evidenceClass: 'field_screen', sampleDescription: 'Morning glory', inspectorCode: 'SS-01' }],
    waterResults: [],
  },
  {
    slug: 'demo-well',
    name: { th: 'บ่อน้ำบ้านสันทราย', en: 'San Sai village well' },
    orgName: { th: 'ครัวเรือน', en: 'Household' },
    businessType: 'household', kind: 'well',
    area: { tambon: 'Nong Han', amphoe: 'San Sai', province: 'Chiang Mai' },
    listed: true, validityDays: 60,
    plan: { level: 1, name: { th: 'ระดับ 1', en: 'Level 1' }, kitCodes: ['GT'] },
    kits: kitsFor(['WATER_CHEM']),
    latest: { status: 'failed', tier: 'field', validFrom: daysAgo(12) },
    results: [],
    waterConsent: { precision: 'grid_1km', showOwnerName: false },
    waterResults: [
      { kitCode: 'WATER_CHEM', reading: 'Arsenic 0.02', unit: 'mg/L', passed: false, limitApplied: '0.01 mg/L', measuredAt: daysAgo(12), evidenceClass: 'lab_confirmed' },
      { kitCode: 'WATER_CHEM', reading: 'Nitrate 12', unit: 'mg/L', passed: true, limitApplied: '50 mg/L', measuredAt: daysAgo(12), evidenceClass: 'field_screen' },
    ],
  },
];

export const demoQueue = [
  { id: 'demo-1', source: 'Ban Mae Taeng Organic Garden', inspector: 'SS-04', received: daysAgo(0), allPassed: true, photosPending: 0 },
  { id: 'demo-2', source: 'Auntie Daeng\'s vegetables', inspector: 'SS-01', received: daysAgo(1), allPassed: false, photosPending: 2 },
];
