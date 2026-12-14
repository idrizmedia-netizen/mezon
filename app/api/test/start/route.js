import { db, fetchAll, getSettings } from '@/lib/supabase';
import { route, readJson, ok, must, sbCheck } from '@/lib/route';
import crypto from 'crypto';
import { planOrders } from '@/lib/optorder';
import { shuffle } from '@/lib/util';
import { questionSig } from '@/lib/qsig';
import { buildPlan, norm } from '@/lib/dtm';
import { closeExpired, finishAttempt } from '@/lib/scoring';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

// Savollarni tanlash:
//  1) bir xil (dublikat) savollar bitta deb olinadi — o'quvchiga bir savol ikki marta tushmaydi;
//  2) avval o'quvchi hali ko'rmagan savollar, yetmasa — eng kam ko'rilganlari;
//  3) tanlangan savollar tartibi har safar tasodifiy aralashtiriladi.
async function pickQuestionIds(subjectId, n, seen) {
  const rows = await fetchAll(() =>
    db().from('questions').select('id,text,images,options').eq('subject_id', subjectId).eq('active', true).order('id')
  );
  const groups = new Map(); // barmoq izi -> { ids: [...], seen: eng ko'p ko'rilgan soni }
  for (const r of rows) {
    const sig = questionSig(r);
    const g = groups.get(sig) || { ids: [], seen: 0 };
    g.ids.push(r.id);
    g.seen = Math.max(g.seen, seen.get(r.id) || 0);
    groups.set(sig, g);
  }
  const buckets = new Map(); // necha marta ko'rilgan -> savollar (har guruhdan bittadan)
  for (const g of groups.values()) {
    if (!buckets.has(g.seen)) buckets.set(g.seen, []);
    buckets.get(g.seen).push(g.ids[Math.floor(Math.random() * g.ids.length)]);
  }
  const picked = [];
  for (const k of [...buckets.keys()].sort((a, b) => a - b)) {
    if (picked.length >= n) break;
    picked.push(...shuffle(buckets.get(k)).slice(0, n - picked.length));
  }
  return shuffle(picked);
}

export const POST = route(async (req, ctx, session) => {
  const sb = db();
  const body = await readJson(req);

  await closeExpired(session.sid);

  const { data: student } = await sb.from('students').select('*').eq('id', session.sid).maybeSingle();
  must(student && student.active, 403, 'Hisobingiz faol emas');
  must(student.allowed, 403, 'Testga hali ruxsat berilmagan. Admin bilan bog\'laning.');

  // Davom etayotgan urinish bo'lsa — shuni davom ettiramiz
  const { data: running } = await sb
    .from('attempts')
    .select('id')
    .eq('student_id', student.id)
    .eq('status', 'in_progress')
    .limit(1);
  if (running && running.length) return ok({ id: running[0].id, resumed: true });

  const { exam_from, exam_to } = await getSettings();
  const at = (v) => new Date(`${v}:00+05:00`).getTime();
  const when = (v) => v.replace('T', ' ');
  if (exam_from) must(Date.now() >= at(exam_from), 403, `Imtihon ${when(exam_from)} da boshlanadi`);
  if (exam_to) must(Date.now() < at(exam_to), 403, `Imtihon vaqti ${when(exam_to)} da tugagan`);

  const { count: used } = await sb
    .from('attempts')
    .select('id', { count: 'exact', head: true })
    .eq('student_id', student.id);
  must((used || 0) < student.max_attempts, 403, 'Test topshirish urinishlari tugagan. Admin bilan bog\'laning.');

  // ---- Yo'nalish yoki fanlar bloki ----
  const { data: subjects } = await sb.from('subjects').select('id,name,kind').eq('active', true).order('id');
  const byId = Object.fromEntries(subjects.map((s) => [s.id, s]));
  let s1;
  let s2;
  let directionId = null;

  if (body.direction_id) {
    const { data: d } = await sb
      .from('directions')
      .select('id,subject1_id,subject2_id,active')
      .eq('id', Number(body.direction_id))
      .maybeSingle();
    must(d && d.active, 400, 'Yo\'nalish topilmadi');
    directionId = d.id;
    s1 = byId[d.subject1_id];
    s2 = byId[d.subject2_id];
  } else {
    s1 = byId[Number(body.subject1_id)];
    s2 = byId[Number(body.subject2_id)];
  }
  must(s1 && s2 && s1.kind === 'main' && s2.kind === 'main', 400, 'Ikkita asosiy fanni tanlang');
  must(s1.id !== s2.id, 400, 'Asosiy fanlar bir xil bo\'lmasligi kerak');

  const mandatory = subjects.filter((s) => s.kind === 'mandatory').slice(0, 3);
  must(mandatory.length > 0, 500, 'Majburiy fanlar sozlanmagan');

  // ---- Tasdiqlangan sertifikatlar ----
  const { data: certs } = await sb
    .from('certificates')
    .select('subject_name,percent')
    .eq('student_id', student.id)
    .eq('status', 'approved');
  const certMap = {};
  for (const c of certs || []) {
    const k = norm(c.subject_name);
    certMap[k] = Math.max(certMap[k] ?? 0, Number(c.percent));
  }

  const settings = await getSettings();
  const plan = buildPlan({ mandatory, main1: s1, main2: s2, certMap, threshold: settings.cert_full_threshold });

  // ---- O'quvchi avval ko'rgan savollar (qayta urinishda yangilari tushishi uchun) ----
  const seen = new Map();
  const prevItems = await fetchAll(() =>
    sb.from('attempt_items').select('question_id,attempts!inner(student_id)').eq('attempts.student_id', student.id).order('id')
  );
  for (const p of prevItems) if (p.question_id) seen.set(p.question_id, (seen.get(p.question_id) || 0) + 1);

  // ---- Savollarni tanlash ----
  const items = [];
  let position = 0;
  for (const slot of plan) {
    if (slot.skip) continue;
    const ids = await pickQuestionIds(slot.subject_id, slot.ask ?? slot.count, seen);
    if (!ids.length) {
      must(false, 409, `"${slot.name}" fanida hali savollar yuklanmagan. Admin bilan bog'laning.`);
    }
    const { data: qs, error } = await sb.from('questions').select('id,correct,topic,options').in('id', ids);
    sbCheck({ error });
    const qmap = Object.fromEntries(qs.map((q) => [q.id, q]));
    const chosen = ids.map((id) => qmap[id]).filter(Boolean);
    // To'g'ri javob harflari A/B/C/D bo'yicha teng taqsimlanadi, variantlar aralashtiriladi
    const orders = planOrders(chosen);
    chosen.forEach((q, i) => {
      items.push({
        id: crypto.randomUUID(),
        slot: slot.slot,
        position: position++,
        subject_id: slot.subject_id,
        question_id: q.id,
        correct: orders[i].correct,
        opt_order: orders[i].order,
        topic: q.topic,
      });
    });
  }

  const minutes = Math.max(10, Math.ceil(items.length * settings.minutes_per_question));
  const now = new Date();
  // Imtihon yopilish vaqtidan keyin davom etmaydi
  const endsAt = new Date(Math.min(now.getTime() + minutes * 60 * 1000, exam_to ? at(exam_to) : Infinity));

  const { data: attempt, error: aErr } = await sb
    .from('attempts')
    .insert({
      student_id: student.id,
      direction_id: directionId,
      plan: plan.map((p) => ({ ...p, shuffled: true })),
      started_at: now.toISOString(),
      ends_at: endsAt.toISOString(),
    })
    .select('id')
    .single();
  sbCheck({ error: aErr });

  if (items.length) {
    const { error: iErr } = await sb.from('attempt_items').insert(items.map((i) => ({ ...i, attempt_id: attempt.id })));
    if (iErr) {
      await sb.from('attempts').delete().eq('id', attempt.id);
      sbCheck({ error: iErr });
    }
  } else {
    // Barcha fanlar sertifikat bilan yopilgan — test kerak emas
    await finishAttempt(attempt.id);
    return ok({ id: attempt.id, finished: true });
  }

  return ok({ id: attempt.id });
}, 'student');
