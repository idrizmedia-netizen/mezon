import { db, fetchAll } from './supabase';
import { MAX_TOTAL_TENTHS, scoreSlot } from './dtm';
import { buildRecommendations } from './recommend';

/**
 * Urinishni yakunlaydi: ballarni hisoblaydi, tavsiyalarni tuzadi va saqlaydi.
 * Bir necha marta chaqirilsa ham xavfsiz (idempotent).
 */
export async function finishAttempt(attemptId) {
  const sb = db();
  const { data: attempt, error } = await sb.from('attempts').select('*').eq('id', attemptId).single();
  if (error || !attempt) throw new Error('Urinish topilmadi');
  if (attempt.status === 'finished') return attempt;

  const items = await fetchAll(() =>
    sb.from('attempt_items').select('slot,correct,topic,answer,position').eq('attempt_id', attemptId).order('position')
  );

  const slots = attempt.plan.map((p) => {
    const mine = items.filter((i) => i.slot === p.slot);
    const asked = mine.length;
    const correct = mine.filter((i) => i.answer !== null && i.answer === i.correct).length;
    const blank = mine.filter((i) => i.answer === null).length;

    const topicMap = {};
    for (const i of mine) {
      if (!i.topic) continue;
      topicMap[i.topic] = topicMap[i.topic] || { topic: i.topic, wrong: 0, total: 0 };
      topicMap[i.topic].total += 1;
      if (i.answer !== i.correct) topicMap[i.topic].wrong += 1;
    }
    const weakTopics = Object.values(topicMap)
      .filter((t) => t.wrong > 0)
      .sort((a, b) => b.wrong - a.wrong);

    const { scoreTenths, source } = scoreSlot(p, correct);
    return {
      slot: p.slot,
      kind: p.kind,
      name: p.name,
      subject_id: p.subject_id,
      weight: p.weight,
      asked,
      correct,
      wrong: asked - correct - blank,
      blank,
      maxTenths: p.maxTenths,
      scoreTenths,
      source,
      skip: !!p.skip,
      certPercent: p.certPercent ?? null,
      covered: p.covered || 0,
      totalCount: p.count,
      weakTopics,
    };
  });

  const totalTenths = Math.min(
    MAX_TOTAL_TENTHS,
    slots.reduce((n, s) => n + s.scoreTenths, 0)
  );

  const now = new Date();
  const startedAt = new Date(attempt.started_at);
  const endsAt = new Date(attempt.ends_at);
  const allowedSec = Math.max(0, Math.round((endsAt - startedAt) / 1000));
  const usedSec = Math.min(allowedSec, Math.max(0, Math.round((now - startedAt) / 1000)));

  const result = { slots, totalTenths, maxTenths: MAX_TOTAL_TENTHS, usedSec, allowedSec };

  // Oldingi yakunlangan urinish
  const { data: prev } = await sb
    .from('attempts')
    .select('total_tenths')
    .eq('student_id', attempt.student_id)
    .eq('status', 'finished')
    .order('finished_at', { ascending: false })
    .limit(1);
  const prevTotal = prev && prev[0] ? prev[0].total_tenths : null;

  const recommendations = buildRecommendations(result, { prevTotalTenths: prevTotal });

  const { data: updated, error: upErr } = await sb
    .from('attempts')
    .update({
      status: 'finished',
      finished_at: now.toISOString(),
      total_tenths: totalTenths,
      result,
      recommendations,
    })
    .eq('id', attemptId)
    .eq('status', 'in_progress')
    .select('*')
    .maybeSingle();
  if (upErr) throw upErr;
  if (updated) return updated;

  // Boshqa so'rov oldinroq yakunlab bo'lgan
  const { data: again } = await sb.from('attempts').select('*').eq('id', attemptId).single();
  return again;
}

// Vaqti tugagan, lekin hali yakunlanmagan urinishlarni yakunlaydi.
export async function closeExpired(studentId) {
  const { data } = await db()
    .from('attempts')
    .select('id')
    .eq('student_id', studentId)
    .eq('status', 'in_progress')
    .lt('ends_at', new Date().toISOString());
  for (const a of data || []) await finishAttempt(a.id);
}
