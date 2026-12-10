import { db, getSettings } from '@/lib/supabase';
import { route, ok, HttpError, sbCheck } from '@/lib/route';
import { closeExpired } from '@/lib/scoring';
import { norm } from '@/lib/dtm';

export const dynamic = 'force-dynamic';

export const GET = route(async (req, ctx, session) => {
  const sb = db();
  await closeExpired(session.sid);

  const { data: student } = await sb
    .from('students')
    .select('id,full_name,login,phone,school,grade,allowed,max_attempts,active')
    .eq('id', session.sid)
    .maybeSingle();
  if (!student || !student.active) throw new HttpError(401, 'Hisob faol emas. Admin bilan bog\'laning.');

  const [subjects, directions, certs, attempts, settings] = await Promise.all([
    sb.from('subjects').select('id,name,kind').eq('active', true).order('id'),
    sb.from('directions').select('id,name,subject1_id,subject2_id').eq('active', true).order('id'),
    sb.from('certificates').select('id,subject_name,percent,status,note,created_at').eq('student_id', student.id).order('created_at', { ascending: false }),
    sb.from('attempts').select('id,status,total_tenths,started_at,ends_at,finished_at,plan,direction_id').eq('student_id', student.id).order('started_at', { ascending: false }),
    getSettings(),
  ]);
  sbCheck(subjects);
  sbCheck(directions);
  sbCheck(certs);
  sbCheck(attempts);

  const mandatory = subjects.data.filter((s) => s.kind === 'mandatory').slice(0, 3);
  const mains = subjects.data.filter((s) => s.kind === 'main');

  const certMap = {};
  for (const c of certs.data) {
    if (c.status !== 'approved') continue;
    const k = norm(c.subject_name);
    certMap[k] = Math.max(certMap[k] ?? 0, Number(c.percent));
  }

  const inProgress = attempts.data.find((a) => a.status === 'in_progress') || null;
  const finished = attempts.data.filter((a) => a.status === 'finished');
  const used = attempts.data.length;

  return ok({
    student,
    mandatory,
    mains,
    directions: directions.data,
    certs: certs.data,
    certMap,
    threshold: settings.cert_full_threshold,
    minutesPerQuestion: settings.minutes_per_question,
    inProgress: inProgress ? { id: inProgress.id, ends_at: inProgress.ends_at, started_at: inProgress.started_at } : null,
    attempts: finished.map((a) => ({
      id: a.id,
      total_tenths: a.total_tenths,
      finished_at: a.finished_at,
      subjects: (a.plan || []).filter((p) => p.slot === 'a1' || p.slot === 'a2').map((p) => p.name),
    })),
    attemptsLeft: Math.max(0, student.max_attempts - used),
    serverNow: new Date().toISOString(),
  });
}, 'student');
