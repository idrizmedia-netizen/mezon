import { db } from '@/lib/supabase';
import { route, ok, must, sbCheck } from '@/lib/route';

export const dynamic = 'force-dynamic';

export const POST = route(async (req, { params }, session) => {
  const { data: a } = await db().from('attempts').select('student_id,status,tab_switches').eq('id', params.id).maybeSingle();
  must(a && a.student_id === session.sid, 404, 'Test topilmadi');
  if (a.status === 'in_progress') {
    const { error } = await db().from('attempts').update({ tab_switches: a.tab_switches + 1 }).eq('id', params.id);
    sbCheck({ error });
  }
  return ok({ ok: true });
}, 'student');
