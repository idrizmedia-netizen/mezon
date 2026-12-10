import { db, fetchAll } from '@/lib/supabase';
import { route, ok, sbCheck } from '@/lib/route';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export const GET = route(async () => {
  const sb = db();
  const items = await fetchAll(() =>
    sb.from('attempt_items').select('question_id,answer,correct,attempts!inner(status)').eq('attempts.status', 'finished').order('id')
  );
  const stat = {};
  for (const i of items) {
    const s = (stat[i.question_id] ||= { id: i.question_id, total: 0, wrong: 0 });
    s.total += 1;
    if (i.answer !== i.correct) s.wrong += 1;
  }
  const hard = Object.values(stat)
    .filter((s) => s.total >= 3 && s.wrong > 0)
    .sort((a, b) => b.wrong / b.total - a.wrong / a.total || b.total - a.total)
    .slice(0, 30);
  const { data: qs, error } = await sb.from('questions').select('id,text,topic,subjects(name)').in('id', hard.map((h) => h.id));
  sbCheck({ error });

  const attempts = await fetchAll(() =>
    sb.from('attempts').select('id,total_tenths,finished_at,tab_switches,plan,students(full_name,grade),directions(name)').eq('status', 'finished').order('finished_at', { ascending: false }).order('id')
  );
  return ok({
    hard: hard.map((h) => ({ ...h, q: qs.find((q) => q.id === h.id) || null })),
    results: attempts.map((a) => ({
      id: a.id,
      name: a.students?.full_name,
      grade: a.students?.grade,
      direction: a.directions?.name || a.plan.filter((p) => p.kind === 'main').map((p) => p.name).join(' + '),
      score: a.total_tenths / 10,
      switches: a.tab_switches,
    })),
  });
}, 'admin');
