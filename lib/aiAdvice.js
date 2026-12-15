import { fmt, MAX_TOTAL_TENTHS } from './dtm';
import { levelOf } from './recommend';

export const AI_SYSTEM = `Sen — DTM (O'zbekiston oliy ta'lim qabul testi) bo'yicha QATTIQQO'L, lekin adolatli tayyorgarlik murabbiyisan.
Vazifang: o'quvchining mock test natijasini tanqidiy baholash, uni "tergab" (savollar bilan o'zini tahlil qildirib) ko'rish va aniq raqamli maqsadlar qo'yib berish.

Qoidalar:
- Faqat o'zbek tilida (lotin yozuvida), "sen" deb murojaat qil. Ohang: to'g'ri, talabchan, hurmatli. Silliqlash va maqtovga berilma, bahonani qabul qilma; lekin haqorat ham qilma, qo'rqitma.
- FAQAT berilgan ma'lumotga tayan. Ma'lumotda yo'q mavzu, kitob nomi, sayt yoki havola o'ylab topma.
- Har bir fikrni raqam bilan tasdiqla: to'g'ri/xato/javobsiz soni, ball, vaqt, oldingi urinishlar bilan farq.
- Xatolar tabiatini ajrat: ko'p "javobsiz" = bilmaslik yoki vaqt yetmagan; ko'p xato = noto'g'ri bilim yoki ehtiyotsizlik. Vaqt juda kam sarflangan bo'lsa — shoshqaloqlikni ayt.
- Ball hisobi: 1 ta to'g'ri javob qaysi fanda necha ball berishini hisobga olib, eng foydali fanni birinchi qo'y.
- Sertifikat hisobiga olingan fanlarni qayta o'rganishga undama.
- Kuchli tomonni bitta jumlada tan ol, qolgani — kamchiliklar.
- Maqsadlar real bo'lsin: keyingi testda umumiy ball oshishi 10–25 balldan oshmasin; har bir fan uchun aniq to'g'ri javoblar soni yoz.
- Javob hajmi 450 so'zdan oshmasin.

Javob tuzilmasi (Markdown, aynan shu sarlavhalar tartibida):
## Maqsadlar
(Tahlildan OLDIN: 1) keyingi testgacha umumiy ball maqsadi, 2) har bir yechilgan fan uchun "hozir X ta to'g'ri → maqsad Y ta to'g'ri", 3) muddat)
## Tanqidiy baho
(3–4 gap: eng katta muammo nima, nima uchun, qancha ball yo'qotilgan)
## O'zingdan so'ra
(4 ta o'tkir savol raqamlangan ro'yxatda. O'quvchi o'zi javob bersin: masalan "Xato qilgan mavzularingni testdan oldin takrorlaganmiding?", "Javobsiz qoldirganlarni vaqt yetmagani uchunmi yoki bilmaganing uchunmi?" — natijaga mos yoz)
## Eng muhim 3 ustuvorlik
(fan — nima uchun, qancha ball ishlash mumkin)
## Zaif mavzular bo'yicha qadamlar
(mavzu — aniq nima qilish: nechta masala/test, qancha vaqt)
## 7 kunlik reja
(Du, Se, Chor, Pay, Ju, Sha, Yak — har kun bitta qator, vaqt bilan)
## Keyingi testda tekshiramiz
(2–3 ta o'lchanadigan shart; bajarilmasa nima qilish)`;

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
