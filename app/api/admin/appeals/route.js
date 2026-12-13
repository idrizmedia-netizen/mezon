import { db } from '@/lib/supabase';
import { route, readJson, ok, must, sbCheck } from '@/lib/route';
import { deleteQuestions } from '@/lib/qdelete';

export const dynamic = 'force-dynamic';

export const GET = route(async () => {
  const { data, error } = await db()
    .from('appeals')
    .select('id,question_id,text,created_at,students(full_name,grade)')
    .eq('status', 'new')
    .order('created_at')
    .limit(200);
  sbCheck({ error });
  const { data: qs, error: qErr } = await db().from('questions').select('id,text,images,options,correct').in('id', data.map((a) => a.question_id));
  sbCheck({ error: qErr });
  return ok({ appeals: data.map((a) => ({ ...a, question: qs.find((q) => q.id === a.question_id) || null })) });
}, 'admin');

export const PATCH = route(async (req) => {
  const { id } = await readJson(req);
  must(id, 400, 'ID kerak');
  const { error } = await db().from('appeals').update({ status: 'done' }).eq('id', id);
  sbCheck({ error });
  return ok({ ok: true });
}, 'admin');

// E'tiroz bildirilgan savolni bazadan butunlay o'chiradi (shu savolga tushgan barcha e'tirozlar yopiladi)
export const DELETE = route(async (req) => {
  const id = new URL(req.url).searchParams.get('id');
  must(id, 400, 'ID kerak');
  const { data: appeal } = await db().from('appeals').select('id,question_id').eq('id', id).maybeSingle();
  must(appeal, 404, "E'tiroz topilmadi");
  if (appeal.question_id) await deleteQuestions([appeal.question_id]);
  else await db().from('appeals').update({ status: 'done' }).eq('id', id);
  return ok({ ok: true });
}, 'admin');
