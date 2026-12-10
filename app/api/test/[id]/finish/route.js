import { db } from '@/lib/supabase';
import { route, readJson, ok, must } from '@/lib/route';
import { finishAttempt } from '@/lib/scoring';
import { applyAnswers } from '@/lib/answers';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export const POST = route(async (req, { params }, session) => {
  const { answers } = await readJson(req);
  const { data: attempt } = await db()
    .from('attempts')
    .select('id,student_id,status,ends_at')
    .eq('id', params.id)
    .maybeSingle();
  must(attempt && attempt.student_id === session.sid, 404, 'Test topilmadi');

  if (attempt.status === 'in_progress') {
    // Oxirgi javoblarni (agar vaqt ichida yuborilgan bo'lsa) saqlab, so'ng yakunlaymiz
    if (new Date(attempt.ends_at).getTime() + 30000 > Date.now()) {
      await applyAnswers(attempt.id, answers);
    }
    await finishAttempt(attempt.id);
  }
  return ok({ id: attempt.id });
}, 'student');
