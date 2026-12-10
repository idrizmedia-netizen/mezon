import { db, fetchAll } from './supabase';
import { MAX_TOTAL_TENTHS, scoreSlot } from './dtm';
import { optionOrder } from './optorder';
import { buildRecommendations } from './recommend';

// Savol kaliti tuzatilgach, shu savol tushgan testlarni qayta hisoblaydi
export async function regrade(questionId, correct, optionCount) {
  const sb = db();
  const hits = await fetchAll(() =>
    sb.from('attempt_items').select('id,attempt_id,correct,attempts(plan)').eq('question_id', questionId).order('id')
  );
  let changed = 0;
  for (const h of hits) {
    const key = h.attempts.plan[0]?.shuffled ? optionOrder(h.id, optionCount).indexOf(correct) : correct;
    if (key !== h.correct) {
      const { error } = await sb.from('attempt_items').update({ correct: key }).eq('id', h.id);
      if (error) throw error;
    }
    const { data: a, error } = await sb.from('attempts').select('*').eq('id', h.attempt_id).single();
    if (error) throw error;
    if (a.status !== 'finished') continue;

    const items = await fetchAll(() => sb.from('attempt_items').select('slot,correct,topic,answer').eq('attempt_id', a.id).order('position'));
    let differs = false;
    const slots = a.result.slots.map((s) => {
      const mine = items.filter((i) => i.slot === s.slot);
      const right = mine.filter((i) => i.answer !== null && i.answer === i.correct).length;
      if (right === s.correct) return s;
      differs = true;
      const topics = {};
      for (const i of mine.filter((x) => x.topic)) {
        const t = (topics[i.topic] ||= { topic: i.topic, wrong: 0, total: 0 });
        t.total += 1;
        if (i.answer !== i.correct) t.wrong += 1;
      }
      const plan = a.plan.find((p) => p.slot === s.slot);
      return {
        ...s,
        ...scoreSlot(plan, right),
        correct: right,
        wrong: s.asked - right - s.blank,
        weakTopics: Object.values(topics).filter((t) => t.wrong).sort((x, y) => y.wrong - x.wrong),
      };
    });
    if (!differs) continue;

    const total = Math.min(MAX_TOTAL_TENTHS, slots.reduce((n, s) => n + s.scoreTenths, 0));
    const result = { ...a.result, slots, totalTenths: total };
    const { data: prev } = await sb.from('attempts').select('total_tenths').eq('student_id', a.student_id).eq('status', 'finished')
      .lt('finished_at', a.finished_at).order('finished_at', { ascending: false }).limit(1);
    const recommendations = buildRecommendations(result, { prevTotalTenths: prev?.[0]?.total_tenths ?? null });
    const { error: upErr } = await sb.from('attempts').update({ total_tenths: total, result, recommendations }).eq('id', a.id);
    if (upErr) throw upErr;
    changed += 1;
  }
  return changed;
}
