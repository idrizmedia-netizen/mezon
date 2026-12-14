import { db, fetchAll } from '@/lib/supabase';
import { orderFor, applyOrder } from '@/lib/optorder';
import { route, ok, must, sbCheck } from '@/lib/route';
import { finishAttempt } from '@/lib/scoring';

export const dynamic = 'force-dynamic';

export const GET = route(async (req, { params }, session) => {
  const sb = db();
  const { data: attempt } = await sb.from('attempts').select('*').eq('id', params.id).maybeSingle();
  must(attempt && attempt.student_id === session.sid, 404, 'Test topilmadi');

  if (attempt.status === 'in_progress' && new Date(attempt.ends_at) < new Date()) {
    await finishAttempt(attempt.id);
    return ok({ status: 'finished' });
  }
  if (attempt.status === 'finished') return ok({ status: 'finished' });

  const items = await fetchAll(() =>
    sb.from('attempt_items').select('id,position,slot,question_id,answer,opt_order').eq('attempt_id', attempt.id).order('position')
  );
  const qids = items.map((i) => i.question_id).filter(Boolean);
  const { data: qs, error } = await sb.from('questions').select('id,text,images,options').in('id', qids);
  sbCheck({ error });
  const qmap = Object.fromEntries(qs.map((q) => [q.id, q]));

  return ok({
    id: attempt.id,
    status: attempt.status,
    started_at: attempt.started_at,
    ends_at: attempt.ends_at,
    serverNow: new Date().toISOString(),
    plan: attempt.plan.map((p) => ({
      slot: p.slot,
      kind: p.kind,
      name: p.name,
      count: p.count,
      weight: p.weight,
      skip: p.skip,
      certPercent: p.certPercent ?? null,
      covered: p.covered || 0,
    })),
    items: items.map((i) => {
      const q = qmap[i.question_id];
      return {
        id: i.id,
        position: i.position,
        slot: i.slot,
        text: q?.text || '',
        images: q?.images || [],
        options: (q ? applyOrder(q.options, orderFor(attempt, i, q.options.length)) : []).map((o) => ({ text: o.text, image: o.image || null })),
        answer: i.answer,
      };
    }),
  });
}, 'student');
