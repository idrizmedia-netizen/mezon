import { db, fetchAll } from '@/lib/supabase';
import { route, readJson, ok } from '@/lib/route';
import { deleteQuestions } from '@/lib/qdelete';
import { questionSig } from '@/lib/qsig';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Bir fan ichidagi bir xil savollarni topadi (apply=true bo'lsa — eng eskisini qoldirib, qolganini o'chiradi).
export const POST = route(async (req) => {
  const body = await readJson(req);
  const rows = await fetchAll(() =>
    db().from('questions').select('id,subject_id,text,images,options,created_at').order('created_at').order('id')
  );
  const first = new Map();
  const dup = [];
  for (const r of rows) {
    const key = `${r.subject_id}#${questionSig(r)}`;
    if (first.has(key)) dup.push(r.id);
    else first.set(key, r.id);
  }
  if (body.apply && dup.length) await deleteQuestions(dup);
  return ok({ found: dup.length, deleted: body.apply ? dup.length : 0, total: rows.length });
}, 'admin');
