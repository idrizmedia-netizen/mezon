import { db } from '@/lib/supabase';
import { route, readJson, ok, must, sbCheck } from '@/lib/route';

export const dynamic = 'force-dynamic';

export const POST = route(async (req, { params }, session) => {
  const b = await readJson(req);
  const text = String(b.text || '').trim().slice(0, 500);
  must(text, 400, "E'tiroz matnini yozing");
  const { data: item } = await db()
    .from('attempt_items')
    .select('id,question_id,attempts!inner(student_id)')
    .eq('id', String(b.item_id))
    .eq('attempt_id', params.id)
    .maybeSingle();
  must(item && item.attempts.student_id === session.sid, 404, 'Savol topilmadi');
  const { error } = await db()
    .from('appeals')
    .upsert({ attempt_item_id: item.id, question_id: item.question_id, student_id: session.sid, text, status: 'new' }, { onConflict: 'attempt_item_id' });
  sbCheck({ error }, "E'tirozni saqlab bo'lmadi");
  return ok({ ok: true });
}, 'student');
