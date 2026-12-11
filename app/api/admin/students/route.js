import bcrypt from 'bcryptjs';
import { db, fetchAll } from '@/lib/supabase';
import { route, readJson, ok, must, sbCheck, HttpError } from '@/lib/route';
import { genLogin, genPassword } from '@/lib/util';
import { isSchool, scopeStudents } from '@/lib/scope';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const clean = (s, n) => String(s ?? '').trim().slice(0, n);

export const GET = route(async (req, ctx, session) => {
  const sb = db();
  const students = await fetchAll(() =>
    scopeStudents(
      sb.from('students').select('id,full_name,login,phone,school,school_id,grade,allowed,max_attempts,active,created_at'),
      session
    ).order('created_at', { ascending: false }).order('id')
  );
  const mine = new Set(students.map((s) => s.id));
  const attempts = (
    await fetchAll(() => sb.from('attempts').select('id,student_id,status,total_tenths,finished_at,result').order('id'))
  ).filter((a) => mine.has(a.student_id));

  const stat = {};
  const subj = {};
  for (const a of attempts) {
    const s = (stat[a.student_id] = stat[a.student_id] || { used: 0, finished: 0, best: null, last: null, lastAt: null, sum: 0 });
    s.used += 1;
    if (a.status === 'finished') {
      s.finished += 1;
      s.sum += a.total_tenths || 0;
      if (s.best === null || a.total_tenths > s.best) s.best = a.total_tenths;
      if (!s.lastAt || a.finished_at > s.lastAt) {
        s.lastAt = a.finished_at;
        s.last = a.total_tenths;
      }
      for (const sl of a.result?.slots || []) {
        if (sl.skip || !sl.asked) continue;
        const k = `${sl.name}|${sl.kind}`;
        const x = (subj[k] = subj[k] || { name: sl.name, kind: sl.kind, asked: 0, correct: 0 });
        x.asked += sl.asked;
        x.correct += sl.correct;
      }
    }
  }

  let schools = [];
  if (!isSchool(session)) {
    const { data } = await sb.from('schools').select('id,name').order('name');
    schools = data || [];
  }

  return ok({
    schools,
    subjects: Object.values(subj)
      .map((x) => ({ ...x, accuracy: Math.round((x.correct / x.asked) * 100) }))
      .sort((a, b) => b.accuracy - a.accuracy),
    students: students.map((s) => {
      const st = stat[s.id] || { used: 0, finished: 0, best: null, last: null, sum: 0 };
      return { ...s, used: st.used, finished: st.finished, best: st.best, last: st.last, avg: st.finished ? Math.round(st.sum / st.finished) : null };
    }),
  });
}, ['admin', 'school']);

// Yangi o'quvchilar yaratish (bittalab yoki ko'plab)
export const POST = route(async (req, ctx, session) => {
  const body = await readJson(req);
  const list = Array.isArray(body.students) ? body.students : [];
  must(list.length > 0, 400, 'O\'quvchilar ro\'yxati bo\'sh');
  must(list.length <= 200, 400, 'Bir vaqtda 200 tadan ortiq o\'quvchi qo\'shib bo\'lmaydi');

  const maxAttempts = Math.min(50, Math.max(1, parseInt(body.max_attempts, 10) || 1));
  const allowed = !!body.allowed;
  const sb = db();

  // Maktab: o'quvchilar avtomatik shu maktabga biriktiriladi
  let schoolId = null;
  let schoolName = null;
  if (isSchool(session)) {
    schoolId = session.schid;
  } else if (body.school_id) {
    schoolId = parseInt(body.school_id, 10) || null;
  }
  if (schoolId) {
    const { data: sc } = await sb.from('schools').select('id,name').eq('id', schoolId).maybeSingle();
    must(sc, 400, 'Maktab topilmadi');
    schoolName = sc.name;
  }

  // Loginlarni noyob qilish
  const used = new Set();
  const prepared = list.map((s) => {
    const full_name = clean(s.full_name, 120);
    if (!full_name) throw new HttpError(400, 'Ism-familiya bo\'sh bo\'lishi mumkin emas');
    return {
      full_name,
      phone: clean(s.phone, 30) || null,
      school: schoolName || clean(s.school, 120) || null,
      grade: clean(s.grade, 20).toUpperCase() || '11',
      customLogin: clean(s.login, 40).toLowerCase() || null,
      customPassword: clean(s.password, 60) || null,
    };
  });

  for (const p of prepared) {
    if (p.customLogin) {
      must(/^[a-z0-9._-]{3,40}$/.test(p.customLogin), 400, `Login noto'g'ri: ${p.customLogin} (faqat lotin harflari, raqam, . _ -)`);
      must(!used.has(p.customLogin), 400, `Login takrorlangan: ${p.customLogin}`);
      used.add(p.customLogin);
    }
    if (p.customPassword) must(p.customPassword.length >= 6, 400, 'Parol kamida 6 belgi bo\'lishi kerak');
  }
  for (const p of prepared) {
    if (p.customLogin) {
      p.login = p.customLogin;
      continue;
    }
    let l;
    do l = genLogin(p.full_name);
    while (used.has(l));
    used.add(l);
    p.login = l;
  }

  // Bazadagi mavjud loginlar bilan to'qnashuv
  for (let attempt = 0; attempt < 6; attempt++) {
    const [{ data: exist }, { data: existSch }] = await Promise.all([
      sb.from('students').select('login').in('login', [...used]),
      sb.from('schools').select('login').in('login', [...used]),
    ]);
    const taken = new Set([...(exist || []), ...(existSch || [])].map((e) => e.login));
    if (!taken.size) break;
    for (const p of prepared) {
      if (!taken.has(p.login)) continue;
      must(!p.customLogin, 409, `Bu login band: ${p.login}`);
      used.delete(p.login);
      let l;
      do l = genLogin(p.full_name);
      while (used.has(l));
      used.add(l);
      p.login = l;
    }
  }

  const rows = [];
  for (const p of prepared) {
    const password = p.customPassword || genPassword(8);
    rows.push({
      full_name: p.full_name,
      login: p.login,
      password,
      phone: p.phone,
      school: p.school,
      school_id: schoolId,
      grade: p.grade,
      password_hash: await bcrypt.hash(password, 9),
      allowed,
      max_attempts: maxAttempts,
    });
  }

  const { data, error } = await sb
    .from('students')
    .insert(rows.map(({ password, ...r }) => r))
    .select('id,login');
  sbCheck({ error }, 'O\'quvchilarni saqlab bo\'lmadi (login band bo\'lishi mumkin)');

  const idByLogin = Object.fromEntries(data.map((d) => [d.login, d.id]));
  return ok({
    created: rows.map((r) => ({ id: idByLogin[r.login], full_name: r.full_name, login: r.login, password: r.password })),
  });
}, ['admin', 'school']);

// Ommaviy o'zgartirish: ruxsat berish/olish, urinishlar soni, faollik, qayta urinish
export const PATCH = route(async (req, ctx, session) => {
  const body = await readJson(req);
  const ids = Array.isArray(body.ids) ? body.ids.filter((x) => typeof x === 'string').slice(0, 1000) : [];
  must(ids.length > 0, 400, 'O\'quvchilar tanlanmagan');
  const sb = db();

  // Faqat ruxsat etilgan o'quvchilar (maktab admini uchun — o'z maktabi)
  const { data: own, error: ownErr } = await scopeStudents(sb.from('students').select('id,max_attempts'), session).in('id', ids);
  sbCheck({ error: ownErr });
  must(own.length > 0, 404, 'O\'quvchilar topilmadi');

  // Urinishlarni o'zgartirish: +N (qayta urinish, ruxsat ham yoqiladi) yoki -N (kamaytirish).
  // Kamaytirganda umumiy limit o'quvchi allaqachon ishlatgan urinishlardan kam bo'lmaydi.
  const add = parseInt(body.add_attempts, 10);
  if (Number.isInteger(add) && add !== 0) {
    const n = Math.max(-10, Math.min(10, add));
    const used = {};
    if (n < 0) {
      const att = await fetchAll(() => sb.from('attempts').select('id,student_id').in('student_id', own.map((r) => r.id)).order('id'));
      for (const a of att) used[a.student_id] = (used[a.student_id] || 0) + 1;
    }
    await Promise.all(
      own.map(async (r) => {
        const upd =
          n > 0
            ? { max_attempts: Math.min(50, (r.max_attempts || 0) + n), allowed: true }
            : { max_attempts: Math.max(1, used[r.id] || 0, (r.max_attempts || 0) + n) };
        const { error } = await sb.from('students').update(upd).eq('id', r.id);
        sbCheck({ error });
      })
    );
    return ok({ updated: own.length });
  }

  const patch = {};
  if (typeof body.allowed === 'boolean') patch.allowed = body.allowed;
  if (typeof body.active === 'boolean') patch.active = body.active;
  if (body.max_attempts !== undefined) patch.max_attempts = Math.min(50, Math.max(1, parseInt(body.max_attempts, 10) || 1));
  if (clean(body.grade, 20)) patch.grade = clean(body.grade, 20).toUpperCase();
  must(Object.keys(patch).length > 0, 400, 'O\'zgartirish ko\'rsatilmagan');
  const { error } = await sb.from('students').update(patch).in('id', own.map((r) => r.id));
  sbCheck({ error });
  return ok({ updated: own.length });
}, ['admin', 'school']);
