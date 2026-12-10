import { db } from './supabase';

// Javoblarni saqlaydi: [{ item_id, answer }] — answer: 0..5 yoki null (belgini olib tashlash)
export async function applyAnswers(attemptId, answers) {
  if (!Array.isArray(answers) || answers.length === 0) return;
  const clean = answers
    .slice(0, 200)
    .filter(
      (a) =>
        a &&
        typeof a.item_id === 'string' &&
        (a.answer === null || (Number.isInteger(a.answer) && a.answer >= 0 && a.answer <= 5))
    );
  await Promise.all(
    clean.map((a) =>
      db().from('attempt_items').update({ answer: a.answer }).eq('id', a.item_id).eq('attempt_id', attemptId)
    )
  );
}
