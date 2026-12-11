import crypto from 'crypto';

// Eski (1-versiya) urinishlar uchun: har bir savolga barqaror, tasodifiy tartib.
export function optionOrder(itemId, n) {
  const key = process.env.AUTH_SECRET || 'dev';
  return [...Array(n).keys()]
    .map((i) => [crypto.createHmac('sha256', key).update(`${itemId}:${i}`).digest('hex'), i])
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map((x) => x[1]);
}

// Ko'rsatiladigan tartib: perm[j] = j-o'rinda ko'rsatiladigan ASL variant indeksi.
//  - yangi urinishlar: bazada saqlangan `opt_order`
//  - 1-versiya urinishlari (plan[0].shuffled): HMAC tartibi
//  - eng eski urinishlar: aralashtirilmagan
export function orderFor(attempt, item, n) {
  if (Array.isArray(item.opt_order) && item.opt_order.length === n) return item.opt_order;
  if (attempt?.plan?.[0]?.shuffled) return optionOrder(item.id, n);
  return [...Array(n).keys()];
}

export function applyOrder(options, order) {
  return order.map((k) => options[k]);
}

// "Hammasi to'g'ri", "A va B" kabi variantlar odatda oxirida turadi — ularni joyidan qo'zg'atmaymiz.
const PINNED_RE = /(hammasi|barchasi|hech biri|hech qaysi|yuqoridagi|yuqorida|\ba\s*(va|,|и)\s*b\b|\bb\s*(va|,|и)\s*c\b|все|ни один|none of|all of)/i;
export const isPinnedLast = (options) => {
  const t = String(options[options.length - 1]?.text || '');
  return options.length >= 3 && PINNED_RE.test(t);
};

function randInt(n) {
  return crypto.randomInt(n);
}

function shuf(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = randInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Bir fan (slot) savollari uchun variant tartiblarini tuzadi.
 * questions: [{ options: [...], correct: <asl indeks> }]
 * Qaytaradi: har bir savol uchun { order, correct } — order[j] = ko'rsatiladigan asl indeks,
 * correct = to'g'ri javobning ko'rsatiladigan o'rni.
 *
 * To'g'ri javob harflari teng taqsimlanadi (A, B, C, D deyarli bir xil sonda)
 * va ketma-ket 3 ta bir xil harf kelmaydi.
 */
export function planOrders(questions) {
  const decks = {}; // variantlar soni -> aralashtirilgan "kolodа"
  const history = [];
  const nextTarget = (k, avoid) => {
    let deck = decks[k];
    for (let tries = 0; tries < 6; tries++) {
      if (!deck || deck.length === 0) deck = decks[k] = shuf([...Array(k).keys()]);
      const idx = deck.findIndex((t) => t !== avoid);
      if (idx >= 0) return deck.splice(idx, 1)[0];
      decks[k] = null; // faqat "avoid" qoldi — yangi kolodа
      deck = null;
    }
    return randInt(k);
  };

  return questions.map((q) => {
    const n = q.options.length;
    const pinned = isPinnedLast(q.options);
    const free = pinned ? n - 1 : n; // aralashadigan variantlar soni
    let target;
    if (pinned && q.correct === n - 1) {
      target = n - 1;
    } else {
      const h = history;
      const avoid = h.length >= 2 && h[h.length - 1] === h[h.length - 2] ? h[h.length - 1] : -1;
      target = nextTarget(free, avoid);
    }
    history.push(target);

    // To'g'ri javobni `target` o'rniga, qolganlarini tasodifiy tartibda qo'yamiz
    const order = Array(n).fill(-1);
    if (pinned) order[n - 1] = n - 1;
    if (!(pinned && q.correct === n - 1)) order[target] = q.correct;
    const rest = shuf([...Array(free).keys()].filter((i) => i !== q.correct || (pinned && q.correct === n - 1)));
    let r = 0;
    for (let j = 0; j < n; j++) if (order[j] === -1) order[j] = rest[r++];
    return { order, correct: order.indexOf(q.correct) };
  });
}
