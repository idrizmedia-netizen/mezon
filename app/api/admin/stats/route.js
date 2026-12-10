import { db, fetchAll } from '@/lib/supabase';
import { route, ok, sbCheck } from '@/lib/route';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const BUCKETS = [
  { label: '0–30', from: 0, to: 300 },
  { label: '30–60', from: 300, to: 600 },
  { label: '60–90', from: 600, to: 900 },
  { label: '90–120', from: 900, to: 1200 },
  { label: '120–150', from: 1200, to: 1500 },
  { label: '150–180', from: 1500, to: 1800 },
  { label: '180–189', from: 1800, to: 1891 },
];

export const GET = route(async () => {
  const sb = db();
  const [students, attempts, questions, pending] = await Promise.all([
    fetchAll(() => sb.from('students').select('id,full_name,allowed,active').order('id')),
    fetchAll(() => sb.from('attempts').select('id,student_id,status,total_tenths,finished_at,result').order('id')),
    sb.from('questions').select('id', { count: 'exact', head: true }).eq('active', true),
    sb.from('certificates').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
  ]);
  sbCheck(questions);
  sbCheck(pending);

  const finished = attempts.filter((a) => a.status === 'finished' && a.total_tenths !== null);
  const totals = finished.map((a) => a.total_tenths);
  const avg = totals.length ? Math.round(totals.reduce((n, t) => n + t, 0) / totals.length) : null;

  // Ball taqsimoti
  const histogram = BUCKETS.map((b) => ({ label: b.label, n: totals.filter((t) => t >= b.from && t < b.to).length }));

  // Fanlar bo'yicha o'zlashtirish
  const subj = {};
  for (const a of finished) {
    for (const s of a.result?.slots || []) {
      if (s.skip || !s.asked) continue;
      const k = `${s.name}|${s.kind}`;
      subj[k] = subj[k] || { name: s.name, kind: s.kind, asked: 0, correct: 0 };
      subj[k].asked += s.asked;
      subj[k].correct += s.correct;
    }
  }
  const subjects = Object.values(subj)
    .map((s) => ({ ...s, accuracy: Math.round((s.correct / s.asked) * 100) }))
    .sort((a, b) => b.accuracy - a.accuracy);

  // Eng yaxshi o'quvchilar
  const nameById = Object.fromEntries(students.map((s) => [s.id, s.full_name]));
  const best = {};
  for (const a of finished) {
    const b = (best[a.student_id] = best[a.student_id] || { student_id: a.student_id, best: 0, attempts: 0 });
    b.attempts += 1;
    b.best = Math.max(b.best, a.total_tenths);
  }
  const top = Object.values(best)
    .sort((a, b) => b.best - a.best)
    .slice(0, 10)
    .map((t) => ({ ...t, full_name: nameById[t.student_id] || '—' }));

  // So'nggi 14 kun (Toshkent vaqti, UTC+5)
  const tz = 5 * 3600 * 1000;
  const dayKey = (d) => new Date(new Date(d).getTime() + tz).toISOString().slice(0, 10);
  const daily = [];
  for (let i = 13; i >= 0; i--) {
    const key = dayKey(Date.now() - i * 86400000);
    daily.push({ date: key, n: finished.filter((a) => a.finished_at && dayKey(a.finished_at) === key).length });
  }

  const recent = [...finished]
    .sort((a, b) => (b.finished_at || '').localeCompare(a.finished_at || ''))
    .slice(0, 8)
    .map((a) => ({ id: a.id, full_name: nameById[a.student_id] || '—', student_id: a.student_id, total_tenths: a.total_tenths, finished_at: a.finished_at }));

  const studentsWithAttempt = new Set(finished.map((a) => a.student_id)).size;

  return ok({
    counts: {
      students: students.length,
      allowed: students.filter((s) => s.allowed && s.active).length,
      tested: studentsWithAttempt,
      finished: finished.length,
      running: attempts.filter((a) => a.status === 'in_progress').length,
      questions: questions.count || 0,
      pendingCerts: pending.count || 0,
    },
    avgTenths: avg,
    bestTenths: totals.length ? Math.max(...totals) : null,
    histogram,
    subjects,
    top,
    daily,
    recent,
  });
}, 'admin');
