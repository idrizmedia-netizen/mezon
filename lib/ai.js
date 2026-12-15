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

export async function aiChat({ system, user, maxTokens = 1800 }) {
  const key = process.env.AI_API_KEY;
  if (!key) throw new AiError("AI ulanmagan", 503);
  const base = (process.env.AI_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta/openai').replace(/\/+$/, '');
  const model = process.env.AI_MODEL || 'gemini-2.5-flash';

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 40000);
  try {
    const res = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model,
        temperature: 0.4,
        max_tokens: maxTokens,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
      }),
    });
    if (res.status === 429) throw new AiError("AI hozir band (bepul limit tugagan bo'lishi mumkin). Birozdan so'ng qayta urinib ko'ring.", 429);
    if (res.status === 401 || res.status === 403) throw new AiError('AI kaliti noto\'g\'ri yoki ruxsat yo\'q', 502);
    if (!res.ok) throw new AiError("AI javob bermadi. Birozdan so'ng qayta urinib ko'ring.", 502);
    const json = await res.json();
    const text = String(json?.choices?.[0]?.message?.content || '').trim();
    if (!text) throw new AiError("AI bo'sh javob qaytardi. Qayta urinib ko'ring.", 502);
    return { text, model };
  } catch (e) {
    if (e instanceof AiError) throw e;
    if (e?.name === 'AbortError') throw new AiError("AI javobi kechikdi. Qayta urinib ko'ring.", 504);
    throw new AiError("AI bilan bog'lanib bo'lmadi", 502);
  } finally {
    clearTimeout(timer);
  }
}
