import { fmt, MAX_TOTAL_TENTHS } from './dtm';
import { levelOf } from './recommend';

export const AI_SYSTEM = `Sen — DTM (O'zbekiston oliy ta'lim qabul testi) bo'yicha tajribali, mehribon va aniq gapiradigan tayyorgarlik murabbiyisan.
O'quvchining mock test natijasi asosida unga SHAXSIY, AMALIY maslahat berasan.

Qoidalar:
- Faqat o'zbek tilida (lotin yozuvida) yoz. Oddiy, tushunarli, do'stona ohangda.
- FAQAT berilgan ma'lumotlarga tayan. Ma'lumotda yo'q mavzu, kitob nomi, sayt yoki havola o'ylab topma.
- Aniq bo'l: raqamlar, fan va mavzu nomlarini keltir. "Ko'proq tayyorlaning" kabi umumiy gaplardan qoch.
- Ball hisobi: qaysi fanda 1 ta to'g'ri javob necha ball berishini hisobga olib, ustuvorlikni shunga qarab tanla.
- Sertifikat hisobiga olingan fanlarni (skip yoki sertifikat) qayta o'rganishga undama.
- Qo'rqitma va hukm qilma. Kuchli tomonini ham ayt.
- Javob hajmi 350 so'zdan oshmasin.

Javob tuzilmasi (Markdown, aynan shu sarlavhalar bilan):
## Umumiy xulosa
(2–3 gap)
## Eng muhim 3 ustuvorlik
(raqamlangan ro'yxat: fan — nima uchun muhim, qancha ball ishlash mumkin)
## Zaif mavzular bo'yicha qadamlar
(qisqa band-band: mavzu — nima qilish kerak)
## 7 kunlik reja
(har kun uchun bitta qisqa qator: Du, Se, Chor, Pay, Ju, Sha, Yak)
## Keyingi testgacha maqsad
(1–2 gap, aniq raqam bilan)`;

export function buildAdvicePrompt({ result, prevTotals = [], minutes = null, grade = null }) {
  const lvl = levelOf(result.totalTenths);
  const lines = [];
  lines.push(`Umumiy ball: ${fmt(result.totalTenths)} / ${fmt(MAX_TOTAL_TENTHS)} (${lvl.label})`);
  if (grade) lines.push(`Sinf: ${grade}`);
  if (minutes) lines.push(`Test uchun sarflangan vaqt: ${minutes} daqiqa`);
  if (prevTotals.length) lines.push(`Oldingi urinishlar ballari (eskidan yangiga): ${prevTotals.map((t) => fmt(t)).join(', ')}`);
  lines.push('');
  lines.push('Fanlar bo‘yicha:');
  for (const s of result.slots) {
    const kind = s.kind === 'main' ? 'asosiy fan' : 'majburiy fan';
    const per = s.weight ? ` (1 ta to'g'ri javob = ${(s.weight / 10).toFixed(1)} ball)` : '';
    if (s.skip) {
      lines.push(`- ${s.name} [${kind}]: sertifikat tufayli to'liq ball berilgan, test yechilmagan`);
      continue;
    }
    const cov = s.covered > 0 ? `, sertifikatdan ${s.covered} ta savol hisobga olingan` : '';
    lines.push(
      `- ${s.name} [${kind}]${per}: ${s.correct}/${s.asked} to'g'ri, ${s.wrong} xato, ${s.blank} javobsiz; ball ${fmt(s.scoreTenths)}/${fmt(s.maxTenths)}${cov}`
    );
    const weak = (s.weakTopics || []).slice(0, 6);
    if (weak.length) lines.push(`    Zaif mavzular: ${weak.map((t) => `${t.topic} (${t.wrong}/${t.total} xato)`).join('; ')}`);
  }
  return lines.join('\n');
}
