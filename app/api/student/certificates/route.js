import { db, publicPrefix } from '@/lib/supabase';
import { route, readJson, ok, must, sbCheck } from '@/lib/route';

export const dynamic = 'force-dynamic';

export const GET = route(async (req, ctx, session) => {
  const { data, error } = await db()
    .from('certificates')
    .select('*')
    .eq('student_id', session.sid)
    .order('created_at', { ascending: false });
  sbCheck({ error });
  return ok({ certificates: data });
}, 'student');

export const POST = route(async (req, ctx, session) => {
  const body = await readJson(req);
  const subjectName = String(body.subject_name || '').trim();
  const percent = Number(body.percent);
  const fileUrl = String(body.file_url || '');
  const block = String(body.block || '');
  must(['a1', 'a2', 'm'].includes(block), 400, 'Sertifikat qaysi blok uchunligini tanlang (1-asosiy, 2-asosiy yoki majburiy fan)');

  must(subjectName, 400, 'Fanni tanlang');
  must(Number.isFinite(percent) && percent >= 0 && percent <= 100, 400, 'Sertifikat foizi 0 dan 100 gacha bo\'lishi kerak');
  must(fileUrl.startsWith(`${publicPrefix()}cert/${session.sid}/`), 400, 'Sertifikat fayli noto\'g\'ri');

  const { data: known } = await db().from('subjects').select('id').eq('name', subjectName).limit(1);
  must(known && known.length, 400, 'Bunday fan topilmadi');

  const { count } = await db()
    .from('certificates')
    .select('id', { count: 'exact', head: true })
    .eq('student_id', session.sid)
    .eq('status', 'pending');
  must((count || 0) < 10, 400, 'Tekshiruvda juda ko\'p sertifikat bor. Admin ko\'rib chiqishini kuting.');

  let { data, error } = await db()
    .from('certificates')
    .insert({ student_id: session.sid, subject_name: subjectName, percent, file_url: fileUrl, block })
    .select('id')
    .single();
  // "block" ustuni hali bazaga qo'shilmagan bo'lsa ham sertifikat yuborilaversin
  if (error && /block/i.test(error.message || '')) {
    ({ data, error } = await db()
      .from('certificates')
      .insert({ student_id: session.sid, subject_name: subjectName, percent, file_url: fileUrl })
      .select('id')
      .single());
  }
  sbCheck({ error });
  return ok({ id: data.id });
}, 'student');

export const DELETE = route(async (req, ctx, session) => {
  const id = new URL(req.url).searchParams.get('id');
  must(id, 400, 'ID kerak');
  const { error } = await db()
    .from('certificates')
    .delete()
    .eq('id', id)
    .eq('student_id', session.sid)
    .neq('status', 'approved');
  sbCheck({ error });
  return ok({ ok: true });
}, 'student');
