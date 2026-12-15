import { db, fetchAll, getSettings } from '@/lib/supabase';
import { orderFor, applyOrder } from '@/lib/optorder';
import { route, ok, must, sbCheck } from '@/lib/route';
import { finishAttempt } from '@/lib/scoring';
import { aiEnabled } from '@/lib/ai';

export const dynamic = 'force-dynamic';

export const GET = route(async (req, { params }, session) => {
  const sb = db();
  let { data: attempt } = await sb.from('attempts').select('*').eq('id', params.id).maybeSingle();
  must(attempt && attempt.student_id === session.sid, 404, 'Natija topilmadi');

  if (attempt.status === 'in_progress') {
    must(new Date(attempt.ends_at) < new Date(), 409, 'Test hali yakunlanmagan');
    attempt = await finishAttempt(attempt.id);
  }

  // Tahlil yopiq bo'lsa, savol va javoblar brauzerga umuman yuborilmaydi
  const settings = await getSettings();
  const { data: me } = await sb.from('students').select('grade').eq('id', session.sid).maybeSingle();
  const show_review = settings.show_review || settings.review_classes.includes(me?.grade);
  const items = !show_review ? [] : await fetchAll(() =>
    sb.from('attempt_items').select('id,position,slot,question_id,correct,topic,answer,opt_order').eq('attempt_id', attempt.id).order('position')
  );
  const qids = items.map((i) => i.question_id).filter(Boolean);
  let qmap = {};
  if (qids.length) {
    const { data: qs, error } = await sb.from('questions').select('id,text,images,options,explanation').in('id', qids);
    sbCheck({ error });
    qmap = Object.fromEntries(qs.map((q) => [q.id, q]));
  }

  const nameBySlot = Object.fromEntries(attempt.plan.map((p) => [p.slot, p.name]));

  return ok({
    id: attempt.id,
    started_at: attempt.started_at,
    finished_at: attempt.finished_at,
    total_tenths: attempt.total_tenths,
    result: attempt.result,
    recommendations: attempt.recommendations,
    aiEnabled: aiEnabled(),
    reviewOpen: show_review,
    review: items.map((i) => {
      const q = qmap[i.question_id];
      return {
        position: i.position,
        slot: i.slot,
        subject: nameBySlot[i.slot],
        deleted: !q,
        text: q?.text || '',
        images: q?.images || [],
        options: (q ? applyOrder(q.options, orderFor(attempt, i, q.options.length)) : []).map((o) => ({ text: o.text, image: o.image || null })),
        explanation: q?.explanation || null,
        topic: i.topic,
        answer: i.answer,
        correct: i.correct,
      };
    }),
  });
}, 'student');
