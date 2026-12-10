import { db, fetchAll, getSettings } from '@/lib/supabase';
import { route, readJson, ok, must, sbCheck } from '@/lib/route';

export const dynamic = 'force-dynamic';

export const GET = route(async () => {
  const sb = db();
  const [subjects, directions, settings] = await Promise.all([
    sb.from('subjects').select('id,name,kind,active').order('kind', { ascending: false }).order('id'),
    sb.from('directions').select('id,name,subject1_id,subject2_id,active').order('id'),
    getSettings(),
  ]);
  sbCheck(subjects);
  sbCheck(directions);

  const counts = await Promise.all(
    subjects.data.map((s) =>
      sb.from('questions').select('id', { count: 'exact', head: true }).eq('subject_id', s.id).eq('active', true)
    )
  );

  return ok({
    subjects: subjects.data.map((s, i) => ({ ...s, questions: counts[i].count || 0, need: s.kind === 'mandatory' ? 10 : 30 })),
    directions: directions.data,
    settings,
    classes: [...new Set((await fetchAll(() => sb.from('students').select('grade').order('id'))).map((s) => s.grade))].sort(),
  });
}, 'admin');

const FK_MSG = 'Bu element boshqa joyda ishlatilmoqda (yo\'nalish yoki savollar bor). Avval ularni o\'chiring.';

export const POST = route(async (req) => {
  const sb = db();
  const b = await readJson(req);

  switch (b.action) {
    case 'subject_save': {
      const name = String(b.name || '').trim().slice(0, 80);
      must(name, 400, 'Fan nomini kiriting');
      if (b.id) {
        const { error } = await sb.from('subjects').update({ name, active: b.active !== false }).eq('id', b.id);
        sbCheck({ error }, 'Saqlab bo\'lmadi (shu nomli fan bor bo\'lishi mumkin)');
      } else {
        must(b.kind === 'mandatory' || b.kind === 'main', 400, 'Fan turini tanlang');
        const { error } = await sb.from('subjects').insert({ name, kind: b.kind });
        sbCheck({ error }, 'Saqlab bo\'lmadi (shu nomli fan bor bo\'lishi mumkin)');
      }
      return ok({ ok: true });
    }
    case 'subject_delete': {
      const { count } = await sb.from('questions').select('id', { count: 'exact', head: true }).eq('subject_id', b.id);
      must(!count, 409, 'Bu fanda savollar bor. Avval savollarni o\'chiring yoki fanni nofaol qiling.');
      const { error } = await sb.from('subjects').delete().eq('id', b.id);
      sbCheck({ error }, FK_MSG);
      return ok({ ok: true });
    }
    case 'direction_save': {
      const name = String(b.name || '').trim().slice(0, 120);
      must(name, 400, 'Yo\'nalish nomini kiriting');
      const s1 = parseInt(b.subject1_id, 10);
      const s2 = parseInt(b.subject2_id, 10);
      must(Number.isInteger(s1) && Number.isInteger(s2) && s1 !== s2, 400, 'Ikkita turli asosiy fanni tanlang');
      const row = { name, subject1_id: s1, subject2_id: s2, active: b.active !== false };
      const q = b.id ? sb.from('directions').update(row).eq('id', b.id) : sb.from('directions').insert(row);
      const { error } = await q;
      sbCheck({ error }, 'Saqlab bo\'lmadi (shu nomli yo\'nalish bor bo\'lishi mumkin)');
      return ok({ ok: true });
    }
    case 'direction_delete': {
      const { error } = await sb.from('directions').delete().eq('id', b.id);
      sbCheck({ error });
      return ok({ ok: true });
    }
    case 'review_toggle': {
      const { error } = await sb.from('settings').upsert({ key: 'show_review', value: b.show === true ? '1' : '0' });
      sbCheck({ error });
      return ok({ ok: true });
    }
    case 'review_classes': {
      const value = (Array.isArray(b.classes) ? b.classes : []).map(String).join(',');
      const { error } = await sb.from('settings').upsert({ key: 'review_classes', value });
      sbCheck({ error });
      return ok({ ok: true });
    }
    case 'exam_window': {
      // Qiymatlar "2026-12-12T09:00" ko'rinishida, Toshkent vaqti
      const from = String(b.from || '');
      const to = String(b.to || '');
      must(!from || !to || from < to, 400, 'Tugash vaqti boshlanishdan keyin bo\'lishi kerak');
      const { error } = await sb.from('settings').upsert([{ key: 'exam_from', value: from }, { key: 'exam_to', value: to }]);
      sbCheck({ error });
      return ok({ ok: true });
    }
    case 'settings_save': {
      const thr = Math.min(100, Math.max(1, Number(b.cert_full_threshold)));
      const mpq = Math.min(10, Math.max(0.5, Number(b.minutes_per_question)));
      must(Number.isFinite(thr) && Number.isFinite(mpq), 400, 'Qiymatlar noto\'g\'ri');
      const { error } = await sb.from('settings').upsert([
        { key: 'cert_full_threshold', value: String(thr) },
        { key: 'minutes_per_question', value: String(mpq) },
      ]);
      sbCheck({ error });
      return ok({ ok: true });
    }
    default:
      must(false, 400, 'Noma\'lum amal');
  }
}, 'admin');
