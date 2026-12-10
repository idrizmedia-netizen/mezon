import { createClient } from '@supabase/supabase-js';

let client;

// Faqat server tomonda ishlatiladi (service_role kaliti bilan).
export function db() {
  if (!client) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error('Supabase muhit o\'zgaruvchilari sozlanmagan');
    client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      // Next.js fetch keshini o'chirish: har doim yangi ma'lumot
      global: { fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' }) },
    });
  }
  return client;
}

export function publicPrefix() {
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/media/`;
}

export function publicUrl(path) {
  return publicPrefix() + path;
}

// 1000 tadan ko'p qatorni sahifalab olish
export async function fetchAll(make, step = 1000) {
  const out = [];
  for (let from = 0; ; from += step) {
    const { data, error } = await make().range(from, from + step - 1);
    if (error) throw error;
    out.push(...data);
    if (data.length < step) break;
  }
  return out;
}

export async function getSettings() {
  const { data } = await db().from('settings').select('key,value');
  const map = Object.fromEntries((data || []).map((r) => [r.key, r.value]));
  return {
    cert_full_threshold: clampNum(map.cert_full_threshold, 1, 100, 100),
    show_review: map.show_review === '1',
    review_classes: String(map.review_classes || '').split(',').filter(Boolean),
    exam_from: map.exam_from || '',
    exam_to: map.exam_to || '',
    minutes_per_question: clampNum(map.minutes_per_question, 0.5, 10, 2),
  };
}

function clampNum(v, min, max, dflt) {
  const n = Number(v);
  if (!Number.isFinite(n)) return dflt;
  return Math.min(max, Math.max(min, n));
}
