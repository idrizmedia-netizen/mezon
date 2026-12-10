import { db } from '@/lib/supabase';
import { route, readJson, ok, must, sbCheck } from '@/lib/route';
import { applyAnswers } from '@/lib/answers';
import { finishAttempt } from '@/lib/scoring';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

// 1-chiqish: ogohlantirish, 2-chiqish: test yopiladi
export const POST = route(async (req, { params }, session) => {
  const { answers } = await readJson(req);
  const { data: a } = await db().from('attempts').select('student_id,status,ends_at,tab_switches').eq('id', params.id).maybeSingle();
  must(a && a.student_id === session.sid, 404, 'Test topilmadi');
  if (a.status !== 'in_progress') return ok({ closed: true });

  const count = a.tab_switches + 1;
  const { error } = await db().from('attempts').update({ tab_switches: count }).eq('id', params.id);
  sbCheck({ error });
  if (new Date(a.ends_at).getTime() + 30000 > Date.now()) await applyAnswers(params.id, answers);
  if (count >= 2) await finishAttempt(params.id);
  return ok({ closed: count >= 2 });
}, 'student');
