// DTM tartibida baholash.
//
//   Majburiy fanlar (3 ta, har biri 10 savol x 1.1 ball)  = 33 ball
//   1-asosiy fan     (30 savol x 3.1 ball)                 = 93 ball
//   2-asosiy fan     (30 savol x 2.1 ball)                 = 63 ball
//   ----------------------------------------------------------------
//   Jami                                                     189 ball
//
// Aniqlik uchun ballar "o'ndan bir" (tenths) birligida hisoblanadi: 1.1 ball = 11, 189 ball = 1890.

export const MAX_TOTAL_TENTHS = 1890;

export const SLOT_DEFS = {
  mandatory: { count: 10, weight: 11 },
  main1: { count: 30, weight: 31 },
  main2: { count: 30, weight: 21 },
};

// Majburiy fanlarda (10 savol) sertifikat qisman hisoblanmaydi: tasdiqlangan sertifikat
// (eng past darajasi ham) fandan to'liq ball beradi va savol chiqmaydi.
// Asosiy fanlarda esa sertifikat foizi bo'yicha mutanosib hisoblanadi.
export const MANDATORY_CERT_FULL = true;

export const norm = (s) => String(s || '').trim().toLowerCase();
// Fan nomlarini solishtirish uchun kalit: "Ona tili va adabiyot", "Ona tili (majburiy)" -> "ona tili";
// "O'zbekiston tarixi", "Tarix" -> "tarix"; "Matematika" -> "matematika". Boshqa fanlar o'z nomi bilan.
export function subjKey(name) {
  const n = norm(name).replace(/[\u2018\u2019\u02bb\u02bc`´']/g, "'").replace(/\(.*?\)/g, ' ').replace(/\s+/g, ' ').trim();
  if (/\bona\s*tili|\bona-tili/.test(n)) return 'ona tili';
  if (/\btarix/.test(n)) return 'tarix';
  if (/\bmatematika|\bmatem\b/.test(n)) return 'matematika';
  return n;
}
// Shu fan bo'yicha (nomi bir xil yoki bir fanning boshqa yozilishi) eng yuqori tasdiqlangan foiz
export function certPercentFor(certMap, name) {
  const key = subjKey(name);
  let best;
  for (const [k, v] of Object.entries(certMap || {})) {
    if (k === norm(name) || subjKey(k) === key) best = Math.max(best ?? 0, Number(v));
  }
  return best;
}

export const fmt = (tenths) => (Number(tenths || 0) / 10).toFixed(1);

/**
 * Test rejasini tuzadi.
 * certMap: { [fan nomi (kichik harfda)]: tasdiqlangan sertifikat foizi }
 * Sertifikat foizi bo'yicha shuncha ulushdagi savollar "hisobga olinadi" (covered) va testda CHIQMAYDI:
 *   masalan, 30 savollik fan, sertifikat 70% -> 21 ta savol hisobga olinadi, o'quvchiga 9 ta savol chiqadi.
 * Foiz chegaraga (odatda 100) yetsa, fandan savol chiqmaydi va maksimal ball beriladi.
 */
export function buildPlan({ mandatory, main1, main2, certMap = {}, threshold = 100 }) {
  const slots = [];
  const add = (slot, kind, subject, def) => {
    const percent = certPercentFor(certMap, subject.name);
    const certPercent = percent === undefined ? null : Number(percent);
    const fullMandatory = MANDATORY_CERT_FULL && kind === 'mandatory' && certPercent !== null && certPercent > 0;
    const covered = fullMandatory
      ? def.count
      : certPercent === null
        ? 0
        : Math.min(def.count, Math.max(0, Math.floor((def.count * certPercent) / 100 + 1e-9)));
    slots.push({
      slot,
      kind,
      subject_id: subject.id,
      name: subject.name,
      count: def.count,
      weight: def.weight,
      maxTenths: def.count * def.weight,
      certPercent,
      covered, // sertifikat hisobiga olingan savollar soni
      ask: def.count - covered, // o'quvchiga chiqadigan savollar soni
      skip: certPercent !== null && (certPercent >= threshold || covered >= def.count),
    });
  };
  mandatory.slice(0, 3).forEach((s, i) => add(`m${i + 1}`, 'mandatory', s, SLOT_DEFS.mandatory));
  add('a1', 'main', main1, SLOT_DEFS.main1);
  add('a2', 'main', main2, SLOT_DEFS.main2);
  return slots;
}

export function certTenths(slot) {
  if (slot.certPercent === null || slot.certPercent === undefined) return 0;
  const p = Math.min(100, Math.max(0, Number(slot.certPercent)));
  return Math.min(slot.maxTenths, Math.round((slot.maxTenths * p) / 100));
}

/**
 * Bir fan bo'yicha yakuniy ball.
 * - Sertifikat to'liq ball bergan bo'lsa: maksimal ball
 * - Aks holda: test balli va sertifikatga mutanosib ballning kattasi
 */
export function scoreSlot(slot, correctCount) {
  if (slot.skip) return { scoreTenths: slot.maxTenths, source: 'certificate' };
  // Hisobga olingan savollar to'g'ri javob qilib sanaladi + qolgan savollardan to'g'ri javoblar
  const test = ((slot.covered || 0) + correctCount) * slot.weight;
  const cert = certTenths(slot);
  if (cert > test) return { scoreTenths: Math.min(cert, slot.maxTenths), source: 'certificate' };
  return { scoreTenths: Math.min(test, slot.maxTenths), source: 'test' };
}

export function slotLabel(slot) {
  if (slot === 'a1') return '1-asosiy fan';
  if (slot === 'a2') return '2-asosiy fan';
  return 'Majburiy fan';
}
