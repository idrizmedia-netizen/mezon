// Bepul sun'iy intellekt ulanishi (OpenAI bilan mos "chat/completions" interfeysi).
// Standart: Google Gemini (bepul tarif). Boshqa provayder (Groq, OpenRouter ...) uchun faqat env o'zgaruvchilari almashtiriladi.
//   AI_API_KEY   — kalit (bo'lmasa, AI funksiyasi o'chiq turadi)
//   AI_BASE_URL  — standart: https://generativelanguage.googleapis.com/v1beta/openai
//   AI_MODEL     — standart: gemini-2.5-flash
export const aiEnabled = () => !!process.env.AI_API_KEY;

export class AiError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.status = status;
  }
}

const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta/openai';
// AI_MODEL berilmasa, Gemini uchun ketma-ket sinab ko'riladigan bepul modellar
// Tezroq va limiti kengroq "lite" model birinchi turadi
const GEMINI_FALLBACK = ['gemini-2.5-flash-lite', 'gemini-2.5-flash', 'gemini-flash-latest', 'gemini-2.0-flash'];
const PER_TRY_MS = 15000; // bitta urinish uchun
const TOTAL_MS = 52000; // hammasi uchun (Vercel funksiya vaqtidan kam)

// Gemini'dan hozir mavjud modellar ro'yxatini olamiz (eski nomlar o'chib ketishi mumkin)
let modelCache = { at: 0, list: [] };
async function discoverGemini(base, key) {
  if (Date.now() - modelCache.at < 6 * 3600 * 1000 && modelCache.list.length) return modelCache.list;
  try {
    const res = await fetch(`${base}/models`, { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(6000) });
    if (!res.ok) return [];
    const j = await res.json();
    const ids = (j?.data || j?.models || []).map((m) => String(m.id || m.name || '').replace(/^models\//, ''));
    const good = ids.filter((id) => /^gemini-/.test(id) && /flash/.test(id) && !/image|tts|live|audio|embed|robotics|computer|thinking-exp|vision|learnlm|gemma/i.test(id));
    const ver = (id) => parseFloat((id.match(/gemini-(\d+(?:\.\d+)?)/) || [0, 0])[1]) || 0;
    // "lite" modellar (tez, limiti keng) oldin, ular ichida yangisi birinchi; keyin oddiy flash; "latest"/preview oxirida
    const rank = (id) => (/lite/.test(id) ? 0 : 1) * 100 + (/latest|preview|exp/.test(id) ? 50 : 0);
    good.sort((a, b) => rank(a) - rank(b) || ver(b) - ver(a));
    modelCache = { at: Date.now(), list: good.slice(0, 5) };
    return modelCache.list;
  } catch {
    return [];
  }
}

async function readErr(res) {
  try {
    const j = await res.json();
    const m = j?.error?.message || j?.[0]?.error?.message || j?.message || '';
    return String(m).replace(/\s+/g, ' ').slice(0, 160);
  } catch {
    return '';
  }
}

export async function aiChat({ system, user, maxTokens = 2800 }) {
  const key = process.env.AI_API_KEY;
  if (!key) throw new AiError('AI ulanmagan', 503);
  const base = (process.env.AI_BASE_URL || GEMINI_BASE).replace(/\/+$/, '');
  const isGemini = base.includes('generativelanguage.googleapis.com');
  let models = process.env.AI_MODEL ? [process.env.AI_MODEL] : isGemini ? GEMINI_FALLBACK : ['gpt-4o-mini'];
  if (isGemini) {
    // Mavjud modellarni avtomatik aniqlaymiz; AI_MODEL (agar berilgan) birinchi, qolganlari zaxira
    const found = await discoverGemini(base, key);
    const rest = found.length ? found : GEMINI_FALLBACK;
    models = [...new Set([...(process.env.AI_MODEL ? [process.env.AI_MODEL] : []), ...rest])];
  }

  const t0 = Date.now();
  let lastErr = null;
  try {
    for (const model of models) {
      for (const withEffort of isGemini ? [true, false] : [false]) {
        const body = {
          model,
          temperature: 0.4,
          max_tokens: maxTokens,
          messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
        };
        if (withEffort) body.reasoning_effort = 'low'; // fikrlashga ketadigan vaqt va limitni tejaydi
        const left = TOTAL_MS - (Date.now() - t0);
        if (left < 4000) throw lastErr || new AiError("AI javobi kechikdi. Qayta urinib ko'ring.", 504);
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), Math.min(PER_TRY_MS, left));
        let res;
        try {
          res = await fetch(`${base}/chat/completions`, {
          method: 'POST',
          signal: ctrl.signal,
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
          body: JSON.stringify(body),
          });
        } catch (e) {
          if (e?.name === 'AbortError') {
            console.error(`[AI] ${model} -> kechikdi (${PER_TRY_MS / 1000}s)`);
            lastErr = new AiError("AI javobi kechikdi. Qayta urinib ko'ring.", 504);
            break; // keyingi (boshqa) modelga o'tamiz
          }
          throw e;
        } finally {
          clearTimeout(timer);
        }
        if (res.ok) {
          const json = await res.json();
          const text = String(json?.choices?.[0]?.message?.content || '').trim();
          if (text) {
            modelCache.list = [model, ...modelCache.list.filter((m) => m !== model)];
            return { text, model };
          }
          lastErr = new AiError("AI bo'sh javob qaytardi. Qayta urinib ko'ring.", 502);
          break;
        }
        const detail = await readErr(res);
        console.error(`[AI] ${model} -> ${res.status} ${detail}`);
        if (res.status === 429) throw new AiError("AI hozir band (bepul limit tugagan bo'lishi mumkin). Birozdan so'ng qayta urinib ko'ring.", 429);
        if (res.status === 401 || res.status === 403 || (res.status === 400 && /api key|api_key|credential/i.test(detail))) {
          throw new AiError("AI kaliti noto'g'ri yoki ruxsat yo'q — Vercel'dagi AI_API_KEY ni tekshiring.", 502);
        }
        if (res.status === 400 && withEffort) continue; // reasoning_effort qo'llanmasa, usiz qayta urinamiz
        lastErr = new AiError(res.status === 404 ? `AI modeli topilmadi (${model}). Vercel'da AI_MODEL ni o'chirib qo'ying (bo'sh qolsin).` : `AI xatosi (${res.status}): ${detail || 'javob berilmadi'}`, 502);
        break; // keyingi modelga o'tamiz
      }
    }
    throw lastErr || new AiError("AI javob bermadi. Birozdan so'ng qayta urinib ko'ring.", 502);
  } catch (e) {
    if (e instanceof AiError) throw e;
    if (e?.name === 'AbortError') throw new AiError("AI javobi kechikdi. Qayta urinib ko'ring.", 504);
    console.error('[AI] fetch', e);
    throw new AiError("AI bilan bog'lanib bo'lmadi", 502);
  }
}
