import { db } from './supabase';

export const CONTACT_KEY = 'contact';
export const EMPTY_CONTACT = {
  title: "Biz bilan bog'laning",
  intro: "Savol, taklif yoki texnik muammo bo'lsa, quyidagi manzillar orqali murojaat qiling.",
  phone: '',
  phone2: '',
  telegram: '',
  instagram: '',
  email: '',
  address: '',
  hours: '',
  map_url: '',
};
const LIMITS = { title: 80, intro: 400, phone: 30, phone2: 30, telegram: 60, instagram: 60, email: 100, address: 200, hours: 100, map_url: 300 };

export function sanitizeContact(input) {
  const out = {};
  for (const k of Object.keys(EMPTY_CONTACT)) out[k] = String(input?.[k] ?? '').trim().slice(0, LIMITS[k]);
  if (out.map_url && !/^https?:\/\//i.test(out.map_url)) out.map_url = '';
  return out;
}

export async function getContact() {
  try {
    const { data } = await db().from('settings').select('value').eq('key', CONTACT_KEY).maybeSingle();
    if (!data?.value) return { ...EMPTY_CONTACT };
    return { ...EMPTY_CONTACT, ...sanitizeContact(JSON.parse(data.value)) };
  } catch {
    return { ...EMPTY_CONTACT };
  }
}

export const hasContact = (c) => !!(c.phone || c.phone2 || c.telegram || c.instagram || c.email || c.address || c.hours);
