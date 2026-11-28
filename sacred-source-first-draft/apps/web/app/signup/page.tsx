import { getMessages } from '@/lib/i18n';
import { signUp } from './actions';

// Draft prices (baht per month), rough until kit, labour and fuel costs are run.
// The live list comes from the `plan` table; this copy is for display only.
const LEVELS = [
  { level: 1, vendor: 99, farm: 299, kits: 'GT' },
  { level: 2, vendor: 199, farm: 499, kits: 'GT, M KIT2' },
  { level: 3, vendor: 499, farm: 799, kits: 'GT, M KIT2, DTC, carbendazim' },
  { level: 4, vendor: 799, farm: 1099, kits: 'GT, M KIT2, DTC, carbendazim, glyphosate + paraquat' },
];
// Rollout stage 1: farms. Vendors open in stage 2, stalls and restaurants in stage 3.
const OPEN_TYPES = ['farm', 'market_vendor', 'household'];

export default function SignUp({ searchParams }: { searchParams: { done?: string; error?: string } }) {
  const m = getMessages();
  if (searchParams.done) {
    return <main><div className="card"><h1>{m.signupTitle}</h1><p>{m.signupDone}</p></div></main>;
  }
  return (
    <main>
      <h1>{m.signupTitle}</h1>
      <p className="quiet">{m.signupIntro}</p>
      {searchParams.error && <p className="pill bad">!</p>}
      <form action={signUp} className="card">
        <label htmlFor="name">{m.businessName}</label>
        <input id="name" name="name" required maxLength={200} />
        <label htmlFor="businessType">{m.businessType}</label>
        <select id="businessType" name="businessType" defaultValue="farm">
          {OPEN_TYPES.map((t) => <option key={t} value={t}>{m.types[t]}</option>)}
        </select>
        <label htmlFor="contactName">{m.contactName}</label>
        <input id="contactName" name="contactName" />
        <label htmlFor="phone">{m.phone}</label>
        <input id="phone" name="phone" inputMode="tel" />
        <label htmlFor="lineId">{m.lineId}</label>
        <input id="lineId" name="lineId" />
        <label htmlFor="email">{m.email}</label>
        <input id="email" name="email" type="email" />
        <label htmlFor="marketName">{m.marketName}</label>
        <input id="marketName" name="marketName" />
        <label htmlFor="stallNumber">{m.stallNumber}</label>
        <input id="stallNumber" name="stallNumber" />
        <label htmlFor="amphoe">{m.amphoe}</label>
        <input id="amphoe" name="amphoe" />
        <label htmlFor="province">{m.province}</label>
        <input id="province" name="province" defaultValue="Chiang Mai" />
        <label htmlFor="level">{m.level}</label>
        <select id="level" name="level" defaultValue="1">
          {LEVELS.map((l) => (
            <option key={l.level} value={l.level}>
              {l.level}: {l.kits} ({l.vendor} / {l.farm} {m.perMonth})
            </option>
          ))}
        </select>
        <label className="check"><input type="checkbox" name="wantsWater" /> {m.wantsWater}</label>
        <label className="check"><input type="checkbox" name="wantsSoil" /> {m.wantsSoil}</label>
        <p className="quiet">{m.householdPrivate}</p>
        <button type="submit">{m.submit}</button>
      </form>
    </main>
  );
}
