'use client';
import { useState } from 'react';
import Link from 'next/link';
import Icon from '@/components/Icon';
import { Badge, Bar, ConfirmModal, Empty, ErrorBox, Modal, PageLoader, StatTile, Toggle, toneForPercent } from '@/components/ui';
import { toast } from '@/components/Toaster';
import { api, fmtDate, fmtScore, useFetch } from '@/lib/client';

const CERT = { pending: ['amber', 'Tekshiruvda'], approved: ['emerald', 'Tasdiqlangan'], rejected: ['rose', 'Rad etilgan'] };

export default function StudentDetail({ params }) {
  const { data, error, loading, reload } = useFetch(`/api/admin/students/${params.id}`);
  const [pw, setPw] = useState(null);
  const [confirmReset, setConfirmReset] = useState(false);

  if (loading) return <PageLoader />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;

  const { student, attempts, certificates, subjects } = data;
  const finished = attempts.filter((a) => a.status === 'finished');
  const best = finished.reduce((m, a) => Math.max(m, a.total_tenths || 0), 0);
  const avg = finished.length ? Math.round(finished.reduce((n, a) => n + a.total_tenths, 0) / finished.length) : null;

  const patch = async (body, msg) => {
    try {
      const r = await api(`/api/admin/students/${params.id}`, { method: 'PATCH', body });
      if (msg) toast(msg, 'success');
      reload();
      return r;
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  const reset = async () => {
    const r = await patch({ reset_password: true });
    setConfirmReset(false);
    if (r?.password) setPw(r.password);
  };

  return (
    <div className="space-y-5">
      <Link href="/admin/students" className="inline-flex items-center gap-1 text-sm font-semibold text-slate-500 hover:text-indigo-600"><Icon name="left" size={16} /> O'quvchilar</Link>

      <div className="card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">{student.full_name}</h1>
            <p className="mt-1 text-sm text-slate-500">Login: <span className="font-mono font-semibold text-slate-700">{student.login}</span></p>
            <p className="text-sm text-slate-400">{[student.school, student.phone].filter(Boolean).join(' · ')}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
              Testga ruxsat <Toggle checked={student.allowed} label="Ruxsat" onChange={(v) => patch({ allowed: v }, v ? 'Ruxsat berildi' : 'Ruxsat olindi')} />
            </label>
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
              Faol <Toggle checked={student.active} label="Faol" onChange={(v) => patch({ active: v }, v ? 'Hisob faollashtirildi' : 'Hisob bloklandi')} />
            </label>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-slate-600">Urinishlar soni:</span>
            <input
              className="input !w-20 !py-1.5"
              type="number"
              min="1"
              max="50"
              defaultValue={student.max_attempts}
              onBlur={(e) => Number(e.target.value) !== student.max_attempts && patch({ max_attempts: e.target.value }, 'Saqlandi')}
            />
          </div>
          <button className="btn btn-ghost btn-sm" onClick={() => setConfirmReset(true)}><Icon name="key" size={14} /> Yangi parol yaratish</button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile icon="flag" label="Testlar" value={finished.length} hint={`${attempts.length - finished.length} ta jarayonda`} />
        <StatTile icon="star" label="Eng yuqori" value={finished.length ? fmtScore(best) : '—'} tone="emerald" />
        <StatTile icon="target" label="O'rtacha" value={fmtScore(avg)} tone="amber" />
        <StatTile icon="award" label="Sertifikat" value={certificates.filter((c) => c.status === 'approved').length} tone="teal" />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="card p-5">
          <h2 className="mb-4 font-extrabold text-slate-900">Fanlar bo'yicha o'zlashtirish</h2>
          {subjects.length === 0 ? <Empty icon="layers" title="Ma'lumot yo'q" /> : (
            <ul className="space-y-3.5">
              {subjects.map((s) => (
                <li key={s.name + s.kind}>
                  <div className="mb-1 flex justify-between text-sm"><span className="font-semibold text-slate-700">{s.name}</span><span className="font-bold">{s.accuracy}% <span className="text-xs font-normal text-slate-400">({s.correct}/{s.asked})</span></span></div>
                  <Bar value={s.accuracy} tone={toneForPercent(s.accuracy)} />
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card">
          <div className="border-b border-slate-100 px-5 py-4"><h2 className="font-extrabold text-slate-900">Sertifikatlar</h2></div>
          {certificates.length === 0 ? <Empty icon="award" title="Sertifikat yo'q" /> : (
            <ul className="divide-y divide-slate-100">
              {certificates.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <a href={c.file_url} target="_blank" rel="noreferrer" className="min-w-0 text-sm font-semibold text-slate-700 hover:text-indigo-600">{c.subject_name} — {c.percent}%</a>
                  <Badge tone={CERT[c.status][0]}>{CERT[c.status][1]}</Badge>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="card">
        <div className="border-b border-slate-100 px-5 py-4"><h2 className="font-extrabold text-slate-900">Urinishlar tarixi</h2></div>
        {attempts.length === 0 ? <Empty icon="file" title="Hali test topshirilmagan" /> : (
          <ul className="divide-y divide-slate-100">
            {attempts.map((a) => (
              <li key={a.id} className="px-5 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm text-slate-500">{fmtDate(a.finished_at || a.started_at)}</p>
                  {a.status === 'finished' ? <span className="text-xl font-extrabold text-indigo-700">{fmtScore(a.total_tenths)} <span className="text-sm font-semibold text-slate-400">/ 189</span></span> : <Badge tone="amber">Jarayonda</Badge>}
                </div>
                {a.slots && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {a.slots.map((s) => (
                      <span key={s.slot} className="badge bg-slate-100 text-slate-600">
                        {s.name}: {fmtScore(s.scoreTenths)}{s.skip ? ' (sertifikat)' : ` · ${s.correct}/${s.asked}`}
                      </span>
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <ConfirmModal open={confirmReset} onClose={() => setConfirmReset(false)} onConfirm={reset} title="Yangi parol yaratish" text="Eski parol ishlamay qoladi. Yangi parol bir marta ko'rsatiladi." confirmText="Yaratish" />
      <Modal open={!!pw} onClose={() => setPw(null)} title="Yangi parol" footer={<button className="btn btn-primary" onClick={() => setPw(null)}>Yopish</button>}>
        <p className="text-sm text-slate-600">Login: <b className="font-mono">{student.login}</b></p>
        <p className="mt-2 text-sm text-slate-600">Yangi parol:</p>
        <p className="mt-1 rounded-xl bg-indigo-50 px-4 py-3 text-center font-mono text-2xl font-extrabold tracking-wider text-indigo-700">{pw}</p>
        <p className="mt-3 text-xs text-slate-400">Bu parol faqat hozir ko'rinadi. Saqlab oling.</p>
      </Modal>
    </div>
  );
}
