import { regrade } from '@/lib/regrade';
import { db, publicPrefix } from '@/lib/supabase';
import { route, readJson, ok, must, sbCheck, HttpError } from '@/lib/route';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

function cleanQuestion(q) {
  const prefix = publicPrefix();
  const text = String(q?.text ?? '').trim().slice(0, 5000);
  const topic = q?.topic ? String(q.topic).trim().slice(0, 120) : null;
  const explanation = q?.explanation ? String(q.explanation).trim().slice(0, 3000) : null;
  const images = (Array.isArray(q?.images) ? q.images : [])
    .filter((u) => typeof u === 'string' && u.startsWith(prefix))
    .slice(0, 6);
  const options = (Array.isArray(q?.options) ? q.options : []).slice(0, 6).map((o) => ({
    text: String(o?.text ?? '').trim().slice(0, 1000),
    image: o?.image && String(o.image).startsWith(prefix) ? String(o.image) : null,
  }));
  if (!text && images.length === 0) throw new HttpError(400, 'Savol matni yoki rasmi kerak');
  if (options.length < 2) throw new HttpError(400, 'Kamida 2 ta variant kerak');
  if (options.some((o) => !o.text && !o.image)) throw new HttpError(400, 'Bo\'sh variant bor');
  const correct = Number.isInteger(q?.correct) ? q.correct : -1;
  if (correct < 0 || correct >= options.length) throw new HttpError(400, 'To\'g\'ri javob ko\'rsatilmagan');
  return { text, topic, explanation, images, options, correct };
}

export const GET = route(async (req) => {
  const sp = new URL(req.url).searchParams;
  const page = Math.max(1, parseInt(sp.get('page'), 10) || 1);
  const size = Math.min(100, Math.max(5, parseInt(sp.get('size'), 10) || 20));
  const subjectId = parseInt(sp.get('subject_id'), 10);
  const q = (sp.get('q') || '').trim().slice(0, 100);

  let query = db()
    .from('questions')
    .select('id,subject_id,text,images,options,correct,explanation,topic,active,created_at,subjects(name,kind)', { count: 'exact' })
    .order('created_at', { ascending: false })
    .order('id');
  if (Number.isInteger(subjectId)) query = query.eq('subject_id', subjectId);
  if (q) query = query.ilike('text', `%${q.replace(/[%_]/g, '')}%`);
  const { data, count, error } = await query.range((page - 1) * size, page * size - 1);
  sbCheck({ error });
  return ok({ rows: data, total: count || 0, page, size });
}, 'admin');

export const POST = route(async (req) => {
  const body = await readJson(req);
  const subjectId = parseInt(body.subject_id, 10);
  must(Number.isInteger(subjectId), 400, 'Fanni tanlang');
  const { data: subj } = await db().from('subjects').select('id').eq('id', subjectId).maybeSingle();
  must(subj, 400, 'Fan topilmadi');

  // Ko'plab savollarni import qilish
  if (Array.isArray(body.items)) {
    must(body.items.length <= 100, 400, 'Bir so\'rovda 100 tadan ortiq savol yuborib bo\'lmaydi');
    const rows = [];
    const errors = [];
    body.items.forEach((it, idx) => {
      try {
        rows.push({ ...cleanQuestion(it), subject_id: subjectId });
      } catch (e) {
        errors.push({ index: idx, error: e.publicMessage || 'Xato' });
      }
    });
    if (rows.length) {
      const { error } = await db().from('questions').insert(rows);
      sbCheck({ error });
    }
    return ok({ inserted: rows.length, errors });
  }

  const row = { ...cleanQuestion(body), subject_id: subjectId };
  const { data, error } = await db().from('questions').insert(row).select('id').single();
  sbCheck({ error });
  return ok({ id: data.id });
}, 'admin');

export const PATCH = route(async (req) => {
  const body = await readJson(req);
  must(body.id, 400, 'ID kerak');
  const patch = {};
  if (body.options !== undefined || body.text !== undefined) {
    Object.assign(patch, cleanQuestion(body));
  }
  if (Number.isInteger(parseInt(body.subject_id, 10))) patch.subject_id = parseInt(body.subject_id, 10);
  if (typeof body.active === 'boolean') patch.active = body.active;
  must(Object.keys(patch).length > 0, 400, 'O\'zgartirish ko\'rsatilmagan');
  const { data: old } = await db().from('questions').select('options').eq('id', body.id).maybeSingle();
  const { error } = await db().from('questions').update(patch).eq('id', body.id);
  sbCheck({ error });
  // Variantlar o'zgarmagan bo'lsagina qayta hisoblash xavfsiz
  const same =
    patch.options && old && old.options.length === patch.options.length &&
    old.options.every((o, i) => o.text === patch.options[i].text && (o.image || null) === patch.options[i].image);
  const regraded = same ? await regrade(body.id, patch.correct, patch.options.length) : 0;
  return ok({ ok: true, regraded, skipped: Boolean(patch.options && !same) });
}, 'admin');

export const DELETE = route(async (req) => {
  const body = await readJson(req);
  const ids = Array.isArray(body.ids) ? body.ids.filter((x) => typeof x === 'string').slice(0, 500) : [];
  must(ids.length > 0, 400, 'Savollar tanlanmagan');
  const { error } = await db().from('questions').delete().in('id', ids);
  sbCheck({ error });
  return ok({ deleted: ids.length });
}, 'admin');
