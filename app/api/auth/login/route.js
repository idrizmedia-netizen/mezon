import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { db } from '@/lib/supabase';
import { attachSession } from '@/lib/auth';
import { ADMIN_EMAIL } from '@/lib/brand';
import { safeEqual, clientIp } from '@/lib/util';
import { fail, readJson } from '@/lib/route';

export const dynamic = 'force-dynamic';

// Oddiy urinishlar cheklovi (har bir server nusxasi uchun)
const fails = new Map();
const WINDOW = 10 * 60 * 1000;
const LIMIT = 8;

function blocked(key) {
  const e = fails.get(key);
  if (!e) return false;
  if (Date.now() - e.t > WINDOW) {
    fails.delete(key);
    return false;
  }
  return e.n >= LIMIT;
}
function addFail(key) {
  const e = fails.get(key);
  if (e && Date.now() - e.t <= WINDOW) e.n += 1;
  else fails.set(key, { n: 1, t: Date.now() });
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function POST(req) {
  try {
    const body = await readJson(req);
    const login = String(body.login || '').trim().toLowerCase();
    const password = String(body.password || '');
    if (!login || !password) return fail('Login va parolni kiriting', 400);
    if (login.length > 120 || password.length > 200) return fail('Noto\'g\'ri ma\'lumot', 400);

    const key = `${clientIp(req)}|${login}`;
    if (blocked(key)) return fail('Juda ko\'p urinish. 10 daqiqadan so\'ng qayta urinib ko\'ring.', 429);

    // ---- Bosh admin ----
    if (login === ADMIN_EMAIL) {
      const adminPass = process.env.ADMIN_PASSWORD;
      if (!adminPass) return fail('Admin paroli serverda sozlanmagan (ADMIN_PASSWORD)', 500);
      if (!safeEqual(password, adminPass)) {
        addFail(key);
        await sleep(500);
        return fail('Login yoki parol noto\'g\'ri', 401);
      }
      const res = NextResponse.json({ role: 'admin', redirect: '/admin' });
      return attachSession(res, { role: 'admin', email: ADMIN_EMAIL });
    }

    // ---- Maktab admini ----
    const { data: school } = await db()
      .from('schools')
      .select('id,name,password_hash,active')
      .eq('login', login)
      .maybeSingle();
    if (school) {
      const okPass = school.active && (await bcrypt.compare(password, school.password_hash));
      if (!okPass) {
        addFail(key);
        await sleep(500);
        return fail('Login yoki parol noto\'g\'ri', 401);
      }
      const res = NextResponse.json({ role: 'school', redirect: '/school' });
      return attachSession(res, { role: 'school', schid: school.id, name: school.name });
    }

    // ---- O'quvchi ----
    const { data: student } = await db()
      .from('students')
      .select('id,full_name,password_hash,active')
      .eq('login', login)
      .maybeSingle();

    const valid = student && student.active && (await bcrypt.compare(password, student.password_hash));
    if (!valid) {
      addFail(key);
      await sleep(500);
      return fail('Login yoki parol noto\'g\'ri', 401);
    }

    const res = NextResponse.json({ role: 'student', redirect: '/dashboard' });
    return attachSession(res, { role: 'student', sid: student.id, name: student.full_name });
  } catch (e) {
    console.error('[login]', e);
    return fail('Serverda xatolik yuz berdi', 500);
  }
}
