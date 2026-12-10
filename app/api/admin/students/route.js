import bcrypt from 'bcryptjs';
import { db, fetchAll } from '@/lib/supabase';
import { route, readJson, ok, must, sbCheck, HttpError } from '@/lib/route';
import { genLogin, genPassword } from '@/lib/util';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const clean = (s, n) => String(s ?? '').trim().slice(0, n);

export const GET = route(async () => {
  const sb = db();
  const students = await fetchAll(() =>
    sb.from('students').select('id,full_name,login,phone,school,grade,allowed,max_attempts,active,created_at').order('created_at', { ascending: false })
  );
  const attempts = await fetchAll(() =>
    sb.from('attempts').select('id,student_id,status,total_tenths,finished_at').order('id')
  );

  const stat = {};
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
    }
  }

  return ok({
    students: students.map((s) => {
      const st = stat[s.id] || { used: 0, finished: 0, best: null, last: null, sum: 0 };
      return { ...s, used: st.used, finished: st.finished, best: st.best, last: st.last, avg: st.finished ? Math.round(st.sum / st.finished) : null };
    }),
  });
}, 'admin');

// Yangi o'quvchilar yaratish (bittalab yoki ko'plab)
export const POST = route(async (req) => {
  const body = await readJson(req);
  const list = Array.isArray(body.students) ? body.students : [];
  must(list.length > 0, 400, 'O\'quvchilar ro\'yxati bo\'sh');
  must(list.length <= 200, 400, 'Bir vaqtda 200 tadan ortiq o\'quvchi qo\'shib bo\'lmaydi');

  const maxAttempts = Math.min(50, Math.max(1, parseInt(body.max_attempts, 10) || 1));
  const allowed = !!body.allowed;
  const sb = db();

  // Loginlarni noyob qilish
  const used = new Set();
  const prepared = list.map((s) => {
    const full_name = clean(s.full_name, 120);
    if (!full_name) throw new HttpError(400, 'Ism-familiya bo\'sh bo\'lishi mumkin emas');
    return {
      full_name,
      phone: clean(s.phone, 30) || null,
      school: clean(s.school, 120) || null,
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
    const { data: exist } = await sb.from('students').select('login').in('login', [...used]);
    const taken = new Set((exist || []).map((e) => e.login));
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
}, 'admin');

// Ommaviy o'zgartirish: ruxsat berish/olish, urinishlar soni, faollik
export const PATCH = route(async (req) => {
  const body = await readJson(req);
  const ids = Array.isArray(body.ids) ? body.ids.filter((x) => typeof x === 'string').slice(0, 1000) : [];
  must(ids.length > 0, 400, 'O\'quvchilar tanlanmagan');
  const patch = {};
  if (typeof body.allowed === 'boolean') patch.allowed = body.allowed;
  if (typeof body.active === 'boolean') patch.active = body.active;
  if (body.max_attempts !== undefined) patch.max_attempts = Math.min(50, Math.max(1, parseInt(body.max_attempts, 10) || 1));
  if (clean(body.grade, 20)) patch.grade = clean(body.grade, 20).toUpperCase();
  must(Object.keys(patch).length > 0, 400, 'O\'zgartirish ko\'rsatilmagan');
  const { error } = await db().from('students').update(patch).in('id', ids);
  sbCheck({ error });
  return ok({ updated: ids.length });
}, 'admin');
