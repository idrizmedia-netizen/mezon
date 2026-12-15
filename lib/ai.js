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
const GEMINI_FALLBACK = ['gemini-2.5-flash', 'gemini-flash-latest', 'gemini-2.5-flash-lite', 'gemini-2.0-flash'];

async function readErr(res) {
  try {
    const j = await res.json();
    const m = j?.error?.message || j?.[0]?.error?.message || j?.message || '';
    return String(m).replace(/\s+/g, ' ').slice(0, 160);
  } catch {
    return '';
  }
}

export async function aiChat({ system, user, maxTokens = 3500 }) {
  const key = process.env.AI_API_KEY;
  if (!key) throw new AiError('AI ulanmagan', 503);
  const base = (process.env.AI_BASE_URL || GEMINI_BASE).replace(/\/+$/, '');
  const isGemini = base.includes('generativelanguage.googleapis.com');
  const models = process.env.AI_MODEL ? [process.env.AI_MODEL] : isGemini ? GEMINI_FALLBACK : ['gpt-4o-mini'];

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 45000);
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
        const res = await fetch(`${base}/chat/completions`, {
          method: 'POST',
          signal: ctrl.signal,
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
          body: JSON.stringify(body),
        });
        if (res.ok) {
          const json = await res.json();
          const text = String(json?.choices?.[0]?.message?.content || '').trim();
          if (text) return { text, model };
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
        lastErr = new AiError(res.status === 404 ? `AI modeli topilmadi (${model}). Vercel'da AI_MODEL ni tekshiring.` : `AI xatosi (${res.status}): ${detail || 'javob berilmadi'}`, 502);
        break; // keyingi modelga o'tamiz
      }
    }
    throw lastErr || new AiError("AI javob bermadi. Birozdan so'ng qayta urinib ko'ring.", 502);
  } catch (e) {
    if (e instanceof AiError) throw e;
    if (e?.name === 'AbortError') throw new AiError("AI javobi kechikdi. Qayta urinib ko'ring.", 504);
    console.error('[AI] fetch', e);
    throw new AiError("AI bilan bog'lanib bo'lmadi", 502);
  } finally {
    clearTimeout(timer);
  }
}
