import { db } from '@/lib/supabase';
import { route, readJson, ok, must, sbCheck } from '@/lib/route';

export const dynamic = 'force-dynamic';

export const GET = route(async (req) => {
  const status = new URL(req.url).searchParams.get('status') || 'pending';
  let q = db()
    .from('certificates')
    .select('id,student_id,subject_name,percent,file_url,status,note,created_at,reviewed_at,students(full_name,login)')
    .order('created_at', { ascending: false })
    .limit(300);
  if (['pending', 'approved', 'rejected'].includes(status)) q = q.eq('status', status);
  const { data, error } = await q;
  sbCheck({ error });
  // Fan nomi bo'yicha turlari (asosiy / majburiy) — ball hisobi uchun
  const { data: subs } = await db().from('subjects').select('name,kind');
  const kinds = {};
  for (const s of subs || []) (kinds[s.name.trim().toLowerCase()] ||= []).push(s.kind);
  return ok({ certificates: data, kinds });
}, 'admin');

export const PATCH = route(async (req) => {
  const b = await readJson(req);
  must(b.id, 400, 'ID kerak');
  must(['approved', 'rejected', 'pending'].includes(b.status), 400, 'Holat noto\'g\'ri');
  const patch = { status: b.status, reviewed_at: new Date().toISOString() };
  if (b.percent !== undefined) {
    const p = Number(b.percent);
    must(Number.isFinite(p) && p >= 0 && p <= 100, 400, 'Foiz 0 dan 100 gacha bo\'lishi kerak');
    patch.percent = p;
  }
  if (typeof b.note === 'string') patch.note = b.note.trim().slice(0, 300) || null;
  const { error } = await db().from('certificates').update(patch).eq('id', b.id);
  sbCheck({ error });
  return ok({ ok: true });
}, 'admin');

export const DELETE = route(async (req) => {
  const id = new URL(req.url).searchParams.get('id');
  must(id, 400, 'ID kerak');
  const { error } = await db().from('certificates').delete().eq('id', id);
  sbCheck({ error });
  return ok({ ok: true });
}, 'admin');
