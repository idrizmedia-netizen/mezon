import { db } from '@/lib/supabase';
import { route, readJson, ok, must } from '@/lib/route';
import { applyAnswers } from '@/lib/answers';

export const dynamic = 'force-dynamic';

export const POST = route(async (req, { params }, session) => {
  const sb = db();
  const { answers } = await readJson(req);
  const { data: attempt } = await sb.from('attempts').select('id,student_id,status,ends_at').eq('id', params.id).maybeSingle();
  must(attempt && attempt.student_id === session.sid, 404, 'Test topilmadi');
  must(attempt.status === 'in_progress', 409, 'Test yakunlangan');
  // 30 soniya imtiyoz: tarmoq kechikishi uchun
  must(new Date(attempt.ends_at).getTime() + 30000 > Date.now(), 409, 'Test vaqti tugagan');

  await applyAnswers(attempt.id, answers);
  return ok({ ok: true });
}, 'student');
