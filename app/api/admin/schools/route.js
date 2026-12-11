import bcrypt from 'bcryptjs';
import { db, fetchAll } from '@/lib/supabase';
import { route, readJson, ok, must, sbCheck } from '@/lib/route';
import { genLogin, genPassword } from '@/lib/util';
import { ADMIN_EMAIL } from '@/lib/brand';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const clean = (s, n) => String(s ?? '').trim().slice(0, n);

async function loginTaken(login) {
  if (login === ADMIN_EMAIL) return true;
  const sb = db();
  const [a, b] = await Promise.all([
    sb.from('schools').select('id').eq('login', login).maybeSingle(),
    sb.from('students').select('id').eq('login', login).maybeSingle(),
  ]);
  return !!(a.data || b.data);
}

export const GET = route(async () => {
  const sb = db();
  const { data: schools, error } = await sb.from('schools').select('id,name,login,phone,active,created_at').order('name');
  sbCheck({ error });
  const students = await fetchAll(() => sb.from('students').select('id,school_id').not('school_id', 'is', null).order('id'));
  const attempts = await fetchAll(() => sb.from('attempts').select('student_id,total_tenths').eq('status', 'finished').order('id'));
  const bySchool = {};
  const stuSchool = {};
  for (const s of students) {
    stuSchool[s.id] = s.school_id;
    (bySchool[s.school_id] ||= { students: 0, tests: 0, sum: 0 }).students += 1;
  }
  for (const a of attempts) {
    const sid = stuSchool[a.student_id];
    if (!sid) continue;
    bySchool[sid].tests += 1;
    bySchool[sid].sum += a.total_tenths || 0;
  }
  return ok({
    schools: schools.map((s) => {
      const b = bySchool[s.id] || { students: 0, tests: 0, sum: 0 };
      return { ...s, students: b.students, tests: b.tests, avg: b.tests ? Math.round(b.sum / b.tests) : null };
    }),
  });
}, 'admin');

export const POST = route(async (req) => {
  const b = await readJson(req);
  const name = clean(b.name, 120);
  must(name, 400, 'Maktab nomini kiriting');
  let login = clean(b.login, 40).toLowerCase();
  if (login) {
    must(/^[a-z0-9._-]{3,40}$/.test(login), 400, 'Login noto\'g\'ri (faqat lotin harflari, raqam, . _ -)');
    must(!(await loginTaken(login)), 409, 'Bu login band');
  } else {
    for (let i = 0; i < 10; i++) {
      const l = genLogin(name);
      if (!(await loginTaken(l))) { login = l; break; }
    }
    must(login, 500, 'Login yaratib bo\'lmadi, qayta urinib ko\'ring');
  }
  const password = clean(b.password, 60).length >= 6 ? clean(b.password, 60) : genPassword(8);
  const { data, error } = await db()
    .from('schools')
    .insert({ name, login, phone: clean(b.phone, 30) || null, password_hash: await bcrypt.hash(password, 9) })
    .select('id')
    .single();
  sbCheck({ error }, 'Maktabni saqlab bo\'lmadi (nomi band bo\'lishi mumkin)');
  return ok({ id: data.id, name, login, password });
}, 'admin');

export const PATCH = route(async (req) => {
  const b = await readJson(req);
  const id = parseInt(b.id, 10);
  must(Number.isInteger(id), 400, 'ID kerak');
  const patch = {};
  if (typeof b.active === 'boolean') patch.active = b.active;
  if (clean(b.name, 120)) patch.name = clean(b.name, 120);
  if (typeof b.phone === 'string') patch.phone = clean(b.phone, 30) || null;
  let password = null;
  if (b.reset_password) {
    password = clean(b.password, 60).length >= 6 ? clean(b.password, 60) : genPassword(8);
    patch.password_hash = await bcrypt.hash(password, 9);
  }
  must(Object.keys(patch).length > 0, 400, 'O\'zgartirish ko\'rsatilmagan');
  const { error } = await db().from('schools').update(patch).eq('id', id);
  sbCheck({ error });
  // Nom o'zgarsa, o'quvchilardagi maktab nomi ham yangilanadi
  if (patch.name) await db().from('students').update({ school: patch.name }).eq('school_id', id);
  return ok({ ok: true, password });
}, 'admin');

export const DELETE = route(async (req) => {
  const id = parseInt(new URL(req.url).searchParams.get('id'), 10);
  must(Number.isInteger(id), 400, 'ID kerak');
  const { count } = await db().from('students').select('id', { count: 'exact', head: true }).eq('school_id', id);
  must(!count, 409, 'Maktabda o\'quvchilar bor. Avval ularni o\'chiring yoki maktabni faolsizlantiring.');
  const { error } = await db().from('schools').delete().eq('id', id);
  sbCheck({ error });
  return ok({ ok: true });
}, 'admin');
