import bcrypt from 'bcryptjs';
import { db } from '@/lib/supabase';
import { route, readJson, ok, must, sbCheck } from '@/lib/route';
import { genPassword } from '@/lib/util';
import { assertStudentAccess } from '@/lib/scope';

export const dynamic = 'force-dynamic';

const clean = (v) => String(v ?? '').trim().slice(0, 20);

export const GET = route(async (req, { params }, session) => {
  await assertStudentAccess(params.id, session);
  const sb = db();
  const { data: student } = await sb
    .from('students')
    .select('id,full_name,login,phone,school,school_id,grade,allowed,max_attempts,active,created_at')
    .eq('id', params.id)
    .maybeSingle();
  must(student, 404, 'O\'quvchi topilmadi');

  const [attempts, certs] = await Promise.all([
    sb.from('attempts').select('id,status,total_tenths,started_at,finished_at,result,plan').eq('student_id', student.id).order('started_at', { ascending: false }),
    sb.from('certificates').select('id,subject_name,percent,file_url,status,note,created_at').eq('student_id', student.id).order('created_at', { ascending: false }),
  ]);
  sbCheck(attempts);
  sbCheck(certs);

  // Fanlar bo'yicha o'zlashtirish
  const subj = {};
  for (const a of attempts.data) {
    if (a.status !== 'finished' || !a.result) continue;
    for (const s of a.result.slots) {
      if (s.skip || !s.asked) continue;
      const k = `${s.name}|${s.kind}`;
      subj[k] = subj[k] || { name: s.name, kind: s.kind, asked: 0, correct: 0 };
      subj[k].asked += s.asked;
      subj[k].correct += s.correct;
    }
  }

  return ok({
    student,
    attempts: attempts.data.map((a) => ({
      id: a.id,
      status: a.status,
      total_tenths: a.total_tenths,
      started_at: a.started_at,
      finished_at: a.finished_at,
      slots: a.result?.slots?.map((s) => ({
        name: s.name,
        kind: s.kind,
        slot: s.slot,
        asked: s.asked,
        correct: s.correct,
        scoreTenths: s.scoreTenths,
        maxTenths: s.maxTenths,
        source: s.source,
        skip: s.skip,
      })) || null,
    })),
    certificates: certs.data,
    subjects: Object.values(subj).map((s) => ({ ...s, accuracy: Math.round((s.correct / s.asked) * 100) })),
  });
}, ['admin', 'school']);

export const PATCH = route(async (req, { params }, session) => {
  await assertStudentAccess(params.id, session);
  const body = await readJson(req);
  const patch = {};
  if (typeof body.allowed === 'boolean') patch.allowed = body.allowed;
  if (typeof body.active === 'boolean') patch.active = body.active;
  if (body.max_attempts !== undefined) patch.max_attempts = Math.min(50, Math.max(1, parseInt(body.max_attempts, 10) || 1));
  if (clean(body.grade)) patch.grade = clean(body.grade).toUpperCase();
  if (typeof body.full_name === 'string' && body.full_name.trim()) patch.full_name = body.full_name.trim().slice(0, 120);
  if (typeof body.phone === 'string') patch.phone = body.phone.trim().slice(0, 30) || null;
  if (typeof body.school === 'string') patch.school = body.school.trim().slice(0, 120) || null;

  // Urinishlarni o'zgartirish: +N (qayta urinish, ruxsat ham yoqiladi) yoki -N (kamaytirish).
  // Kamaytirganda umumiy limit ishlatilgan urinishlardan kam bo'lmaydi.
  const add = parseInt(body.add_attempts, 10);
  if (Number.isInteger(add) && add !== 0) {
    const n = Math.max(-10, Math.min(10, add));
    const { data: cur } = await db().from('students').select('max_attempts').eq('id', params.id).single();
    if (n > 0) {
      patch.max_attempts = Math.min(50, (cur?.max_attempts || 0) + n);
      patch.allowed = true;
    } else {
      const { count } = await db().from('attempts').select('id', { count: 'exact', head: true }).eq('student_id', params.id);
      patch.max_attempts = Math.max(1, count || 0, (cur?.max_attempts || 0) + n);
    }
  }

  let newPassword = null;
  if (body.reset_password) {
    newPassword = typeof body.password === 'string' && body.password.trim().length >= 6 ? body.password.trim().slice(0, 60) : genPassword(8);
    patch.password_hash = await bcrypt.hash(newPassword, 9);
  }
  must(Object.keys(patch).length > 0, 400, 'O\'zgartirish ko\'rsatilmagan');

  const { error } = await db().from('students').update(patch).eq('id', params.id);
  sbCheck({ error });
  return ok({ ok: true, password: newPassword });
}, ['admin', 'school']);

export const DELETE = route(async (req, { params }, session) => {
  await assertStudentAccess(params.id, session);
  const { error } = await db().from('students').delete().eq('id', params.id);
  sbCheck({ error });
  return ok({ ok: true });
}, ['admin', 'school']);
