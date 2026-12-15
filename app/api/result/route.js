import { db } from '@/lib/supabase';
import { route, ok, must, sbCheck } from '@/lib/route';
import { aiChat, aiEnabled, AiError } from '@/lib/ai';
import { AI_SYSTEM, buildAdvicePrompt } from '@/lib/aiAdvice';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// O'quvchi natijasi bo'yicha AI tavsiyasi. Har bir urinish uchun BIR marta yaratiladi va saqlanadi
// (bepul limitni tejash uchun). O'quvchining ismi AI'ga yuborilmaydi.
export const POST = route(async (req, { params }, session) => {
  must(aiEnabled(), 503, 'AI maslahatchi hozircha yoqilmagan');
  const sb = db();
  const { data: attempt } = await sb.from('attempts').select('*').eq('id', params.id).maybeSingle();
  must(attempt && attempt.student_id === session.sid, 404, 'Natija topilmadi');
  must(attempt.status === 'finished' && attempt.result, 409, 'Test hali yakunlanmagan');

  const rec = attempt.recommendations || {};
  if (rec.ai?.text) return ok({ ai: rec.ai });

  const [{ data: prev }, { data: me }] = await Promise.all([
    sb.from('attempts').select('total_tenths').eq('student_id', session.sid).eq('status', 'finished').lt('finished_at', attempt.finished_at).order('finished_at', { ascending: false }).limit(4),
    sb.from('students').select('grade').eq('id', session.sid).maybeSingle(),
  ]);
  const minutes = attempt.started_at && attempt.finished_at ? Math.max(1, Math.round((new Date(attempt.finished_at) - new Date(attempt.started_at)) / 60000)) : null;
  const prompt = buildAdvicePrompt({
    result: attempt.result,
    prevTotals: (prev || []).map((p) => p.total_tenths).reverse(),
    minutes,
    grade: me?.grade || null,
  });

  let out;
  try {
    out = await aiChat({ system: AI_SYSTEM, user: prompt });
  } catch (e) {
    if (e instanceof AiError) must(false, e.status === 429 ? 429 : 502, e.message);
    throw e;
  }
  const ai = { text: out.text, model: out.model, at: new Date().toISOString() };
  const { error } = await sb.from('attempts').update({ recommendations: { ...rec, ai } }).eq('id', attempt.id);
  sbCheck({ error });
  return ok({ ai });
}, 'student');
