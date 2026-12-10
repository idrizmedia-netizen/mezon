import { MAX_TOTAL_TENTHS, fmt } from './dtm';

export function levelOf(totalTenths) {
  const p = totalTenths / MAX_TOTAL_TENTHS;
  if (p >= 0.85) return { key: 'excellent', label: "A'lo daraja", color: 'emerald' };
  if (p >= 0.7) return { key: 'good', label: 'Yaxshi daraja', color: 'teal' };
  if (p >= 0.5) return { key: 'average', label: "O'rta daraja", color: 'amber' };
  if (p >= 0.3) return { key: 'fair', label: 'Qoniqarli daraja', color: 'orange' };
  return { key: 'low', label: 'Boshlang\'ich daraja', color: 'rose' };
}

const WEIGHT_NOTE = {
  a1: "1-asosiy fandagi har bir to'g'ri javob 3.1 ball beradi — natijaga eng katta ta'sir shu fanda.",
  a2: "2-asosiy fandagi har bir to'g'ri javob 2.1 ball beradi.",
  m: "Majburiy fanlarda har bir to'g'ri javob 1.1 ball beradi.",
};

/**
 * Natija (result) va oldingi urinishlar asosida o'quvchiga tavsiyalar.
 * result.slots: [{ slot, kind, name, asked, correct, blank, scoreTenths, maxTenths, skip, source, certPercent, weakTopics }]
 */
export function buildRecommendations(result, { prevTotalTenths = null } = {}) {
  const level = levelOf(result.totalTenths);
  const items = [];
  const tested = result.slots.filter((s) => !s.skip && s.asked > 0);

  items.push({
    type: 'summary',
    tone: level.color,
    title: `Umumiy natija: ${fmt(result.totalTenths)} / 189 ball`,
    text: `Sizning darajangiz — ${level.label.toLowerCase()}. Oliy ta'lim muassasasiga kirish uchun kerakli ball yo'nalish va yil bo'yicha farq qiladi, shuning uchun tanlagan yo'nalishingiz bo'yicha o'tgan yillardagi o'tish ballarini ham tekshirib boring.`,
  });

  if (prevTotalTenths !== null) {
    const diff = result.totalTenths - prevTotalTenths;
    if (diff > 0) {
      items.push({
        type: 'progress',
        tone: 'emerald',
        title: `Oldingi urinishga nisbatan +${fmt(diff)} ball`,
        text: "O'sish bor — tanlangan o'qish usulingiz ishlayapti. Shu tempni saqlang.",
      });
    } else if (diff < 0) {
      items.push({
        type: 'progress',
        tone: 'orange',
        title: `Oldingi urinishga nisbatan ${fmt(diff)} ball`,
        text: "Natija pasaygan. Xato qilingan savollar tahlilini ko'rib chiqing va eng zaif fanlarga ko'proq vaqt ajrating.",
      });
    }
  }

  // Eng ko'p ball yo'qotilgan fan
  const byLoss = [...tested].sort((a, b) => b.maxTenths - b.scoreTenths - (a.maxTenths - a.scoreTenths));
  if (byLoss.length && byLoss[0].maxTenths - byLoss[0].scoreTenths > 0) {
    const s = byLoss[0];
    const note = s.slot === 'a1' ? WEIGHT_NOTE.a1 : s.slot === 'a2' ? WEIGHT_NOTE.a2 : WEIGHT_NOTE.m;
    items.push({
      type: 'priority',
      tone: 'rose',
      subject: s.name,
      title: `Birinchi navbatda "${s.name}" fanini kuchaytiring`,
      text: `Bu fandan ${fmt(s.maxTenths - s.scoreTenths)} ball yo'qotdingiz — boshqa fanlarga qaraganda eng ko'p. ${note}`,
    });
  }

  // Har bir fan bo'yicha
  for (const s of result.slots) {
    if (s.skip) {
      items.push({
        type: 'strong',
        tone: 'emerald',
        subject: s.name,
        title: `${s.name}: sertifikat asosida to'liq ball`,
        text: `Sertifikatingiz tufayli bu fandan maksimal ${fmt(s.maxTenths)} ball berildi, savollar chiqmadi. Bu vaqtni boshqa fanlarga sarflang.`,
      });
      continue;
    }
    if (!s.asked) continue;
    const pct = Math.round((s.correct / s.asked) * 100);
    const topics = (s.weakTopics || []).slice(0, 4).map((t) => t.topic);
    const topicText = topics.length ? ` Ayniqsa quyidagi mavzularda xatolar ko'p: ${topics.join(', ')}.` : '';
    if (pct < 40) {
      items.push({
        type: 'weak',
        tone: 'rose',
        subject: s.name,
        title: `${s.name}: zaif (${pct}%)`,
        text: `Asosiy tushuncha va formulalarni boshidan takrorlang, har kuni shu fandan 20–30 ta test yeching va har bir xatoni daftarga yozib boring.${topicText}`,
      });
    } else if (pct < 70) {
      items.push({
        type: 'mid',
        tone: 'amber',
        subject: s.name,
        title: `${s.name}: o'rtacha (${pct}%)`,
        text: `Poydevor bor, lekin barqarorlik yetishmaydi. Xato qilgan savollaringizni tahlil qiling va vaqt chegarasi bilan mashq qiling.${topicText}`,
      });
    } else if (pct < 90) {
      items.push({
        type: 'good',
        tone: 'teal',
        subject: s.name,
        title: `${s.name}: yaxshi (${pct}%)`,
        text: `Yaxshi natija. Qiyin va non-standart savollarni ko'proq yechib, 90% dan oshirishga harakat qiling.${topicText}`,
      });
    } else {
      items.push({
        type: 'strong',
        tone: 'emerald',
        subject: s.name,
        title: `${s.name}: a'lo (${pct}%)`,
        text: "Bu fan sizning kuchli tomoningiz. Haftasiga 1–2 marta takrorlab, darajani saqlang.",
      });
    }
  }

  // Javobsiz qolgan savollar
  const blank = tested.reduce((n, s) => n + (s.blank || 0), 0);
  if (blank > 0) {
    items.push({
      type: 'blank',
      tone: 'orange',
      title: `${blank} ta savol javobsiz qoldi`,
      text: "Noto'g'ri javob uchun ball ayirilmaydi, shuning uchun aniq bilmagan savolda ham eng ehtimolli variantni belgilang. Qiyin savollarda ko'p vaqt sarflamay, keyingisiga o'ting va oxirida qaytib keling.",
    });
  }

  // Vaqt
  if (result.allowedSec > 0 && tested.length) {
    const used = result.usedSec / result.allowedSec;
    const askedTotal = tested.reduce((n, s) => n + s.asked, 0);
    const correctTotal = tested.reduce((n, s) => n + s.correct, 0);
    const acc = askedTotal ? correctTotal / askedTotal : 0;
    if (used > 0.97 && blank > 0) {
      items.push({
        type: 'time',
        tone: 'orange',
        title: 'Vaqt yetishmadi',
        text: "Test vaqtini to'liq ishlatdingiz va savollar javobsiz qoldi. Tezlikni oshirish uchun har kuni vaqtni o'lchab mashq qiling: 1 savolga o'rtacha 2 daqiqadan oshirmang.",
      });
    } else if (used < 0.5 && acc < 0.6) {
      items.push({
        type: 'time',
        tone: 'orange',
        title: 'Shoshilgan bo\'lishingiz mumkin',
        text: "Vaqtning yarmidan kami ishlatildi, lekin to'g'ri javoblar ulushi past. Javobni belgilashdan oldin savolni diqqat bilan o'qing va oxirida belgilangan javoblarni qayta tekshiring.",
      });
    }
  }

  // Sertifikat bo'yicha tavsiya
  const certCandidates = tested.filter((s) => s.certPercent === null || s.certPercent === undefined).filter((s) => s.correct / s.asked < 0.7);
  if (certCandidates.length) {
    items.push({
      type: 'cert',
      tone: 'indigo',
      title: 'Sertifikat ball qo\'shishi mumkin',
      text: `Agar ${certCandidates.map((s) => `"${s.name}"`).join(', ')} fanlaridan sertifikatingiz bo'lsa, uni "Sertifikatlar" bo'limiga yuklang. Admin tasdiqlasa, sertifikat bali shu fan natijasiga mutanosib qo'shiladi, 100% bo'lsa fandan to'liq ball beriladi va savol chiqmaydi.`,
    });
  }

  // Rejа
  const plan = [...tested]
    .filter((s) => s.correct / s.asked < 0.9)
    .sort((a, b) => a.correct / a.asked - b.correct / b.asked)
    .slice(0, 3);
  if (plan.length) {
    const lines = [];
    if (plan[0]) lines.push(`1 soat — ${plan[0].name}`);
    if (plan[1]) lines.push(`40 daqiqa — ${plan[1].name}`);
    if (plan[2]) lines.push(`20 daqiqa — ${plan[2].name}`);
    lines.push('20 daqiqa — xato qilingan savollar tahlili');
    items.push({
      type: 'plan',
      tone: 'indigo',
      title: 'Keyingi 2 hafta uchun kunlik reja',
      text: `${lines.join(' · ')}. Ikki haftadan so'ng yangi mock test topshirib, natijani solishtiring.`,
    });
  }

  return { level, items };
}
