import { db } from './supabase';
import { sbCheck } from './route';

/**
 * Savollarni bazadan o'chiradi.
 *  - tugallangan testlar natijalari saqlanadi (savol matni "o'chirilgan" deb ko'rinadi);
 *  - hali davom etayotgan testlardan bu savollar olib tashlanadi, shunda o'quvchi bo'sh savol ko'rmaydi;
 *  - shu savollarga tushgan e'tirozlar "ko'rib chiqildi" deb belgilanadi.
 */
export async function deleteQuestions(ids) {
  const sb = db();
  if (!ids.length) return 0;
  for (let i = 0; i < ids.length; i += 200) {
    const part = ids.slice(i, i + 200);
    const { data: running, error: rErr } = await sb.from('attempts').select('id').eq('status', 'in_progress');
    sbCheck({ error: rErr });
    const runIds = (running || []).map((r) => r.id);
    if (runIds.length) {
      for (let j = 0; j < runIds.length; j += 200) {
        const { error } = await sb.from('attempt_items').delete().in('attempt_id', runIds.slice(j, j + 200)).in('question_id', part);
        sbCheck({ error });
      }
    }
    const { error: aErr } = await sb.from('appeals').update({ status: 'done' }).in('question_id', part);
    sbCheck({ error: aErr });
    const { error } = await sb.from('questions').delete().in('id', part);
    sbCheck({ error });
  }
  return ids.length;
}
