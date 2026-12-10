'use client';
import { useState } from 'react';
import Link from 'next/link';
import { toast } from '@/components/Toaster';
import ExamSettings from '@/components/ExamSettings';
import Icon from '@/components/Icon';
import { Bar, Empty, ErrorBox, PageHeader, PageLoader, StatTile, Toggle, toneForPercent } from '@/components/ui';
import { api, fmtDate, fmtScore, useFetch } from '@/lib/client';

function ReviewSwitch() {
  const { data, error } = useFetch('/api/admin/meta');
  const [value, setValue] = useState(null);
  const [busy, setBusy] = useState(false);
  if (error) return <ErrorBox message={error} />;
  if (!data) return null;
  const on = value ?? data.settings.show_review;

  const change = async (show) => {
    setBusy(true);
    try {
      await api('/api/admin/meta', { method: 'POST', body: { action: 'review_toggle', show } });
      setValue(show);
      toast(show ? 'Tahlil ochildi' : 'Tahlil yopildi', 'success');
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card flex items-center justify-between gap-4 p-4">
      <div>
        <p className="font-bold text-slate-800">Savollar tahlili: {on ? 'ochiq' : 'yopiq'}</p>
        <p className="text-xs text-slate-500">Ochiq bo'lsa, o'quvchilar yakunlangan testda savollar, to'g'ri javoblar va izohlarni ko'radi.</p>
      </div>
      <Toggle checked={on} onChange={change} disabled={busy} label="Savollar tahlili" />
    </div>
  );
}

export default function AdminHome() {
  const { data, error, loading, reload } = useFetch('/api/admin/stats');
  if (loading) return <PageLoader />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;

  const { counts, histogram, subjects, top, daily, recent } = data;
  const maxH = Math.max(1, ...histogram.map((h) => h.n));
  const maxD = Math.max(1, ...daily.map((d) => d.n));

  return (
    <div className="space-y-5">
      <PageHeader title="Boshqaruv paneli" subtitle="Platforma bo'yicha umumiy statistika" />

      <ReviewSwitch />
      <ExamSettings />

      {counts.pendingCerts > 0 && (
        <Link href="/admin/certificates" className="card flex items-center justify-between gap-3 border-amber-200 bg-amber-50 p-4 transition hover:shadow-soft">
          <span className="flex items-center gap-3 text-sm font-semibold text-amber-900">
            <Icon name="award" /> {counts.pendingCerts} ta sertifikat tekshirilishini kutmoqda
          </span>
          <Icon name="right" className="text-amber-700" />
        </Link>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile icon="users" label="O'quvchilar" value={counts.students} hint={`${counts.allowed} tasiga ruxsat`} />
        <StatTile icon="flag" label="Yakunlangan testlar" value={counts.finished} hint={`${counts.running} ta jarayonda`} tone="emerald" />
        <StatTile icon="target" label="O'rtacha ball" value={fmtScore(data.avgTenths)} hint="189 dan" tone="amber" />
        <StatTile icon="star" label="Eng yuqori ball" value={fmtScore(data.bestTenths)} hint={`${counts.questions} ta savol bazada`} tone="teal" />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="card p-5">
          <h2 className="mb-4 font-extrabold text-slate-900">Ball taqsimoti</h2>
          {counts.finished === 0 ? (
            <Empty icon="trend" title="Ma'lumot yo'q" />
          ) : (
            <div className="flex h-44 items-end gap-2">
              {histogram.map((h) => (
                <div key={h.label} className="flex h-full flex-1 flex-col items-center gap-1.5">
                  <span className="h-4 text-xs font-bold text-slate-600">{h.n || ''}</span>
                  <div className="flex w-full flex-1 items-end">
                    <div className="w-full rounded-t-lg bg-gradient-to-t from-indigo-600 to-violet-500" style={{ height: `${(h.n / maxH) * 100}%`, minHeight: h.n ? 6 : 2, opacity: h.n ? 1 : 0.2 }} />
                  </div>
                  <span className="text-[10px] font-semibold text-slate-400">{h.label}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card p-5">
          <h2 className="mb-4 font-extrabold text-slate-900">So'nggi 14 kun faolligi</h2>
          <div className="flex h-44 items-end gap-1.5">
            {daily.map((d) => (
              <div key={d.date} className="flex h-full flex-1 flex-col items-center gap-1.5" title={`${d.date}: ${d.n}`}>
                <span className="h-3.5 text-[10px] font-bold text-slate-500">{d.n || ''}</span>
                <div className="flex w-full flex-1 items-end">
                  <div className="w-full rounded-t-md bg-emerald-500" style={{ height: `${(d.n / maxD) * 100}%`, minHeight: d.n ? 6 : 2, opacity: d.n ? 1 : 0.2 }} />
                </div>
                <span className="text-[9px] text-slate-400">{d.date.slice(8)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="card p-5">
          <h2 className="mb-1 font-extrabold text-slate-900">Fanlar bo'yicha o'zlashtirish</h2>
          <p className="mb-4 text-xs text-slate-400">To'g'ri javoblar ulushi (barcha urinishlar bo'yicha)</p>
          {subjects.length === 0 ? (
            <Empty icon="layers" title="Ma'lumot yo'q" />
          ) : (
            <ul className="space-y-3.5">
              {subjects.map((s) => (
                <li key={`${s.name}${s.kind}`}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="font-semibold text-slate-700">{s.name} <span className="text-xs font-normal text-slate-400">· {s.kind === 'main' ? 'asosiy' : 'majburiy'}</span></span>
                    <span className="font-bold text-slate-800">{s.accuracy}%</span>
                  </div>
                  <Bar value={s.accuracy} tone={toneForPercent(s.accuracy)} />
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="space-y-5">
          <div className="card">
            <div className="border-b border-slate-100 px-5 py-4"><h2 className="font-extrabold text-slate-900">Eng yuqori natijalar</h2></div>
            {top.length === 0 ? (
              <Empty icon="star" title="Ma'lumot yo'q" />
            ) : (
              <ol className="divide-y divide-slate-100">
                {top.map((t, i) => (
                  <li key={t.student_id}>
                    <Link href={`/admin/students/${t.student_id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50">
                      <span className={`grid h-7 w-7 place-items-center rounded-full text-xs font-extrabold ${i < 3 ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-500'}`}>{i + 1}</span>
                      <span className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-700">{t.full_name}</span>
                      <span className="font-extrabold text-indigo-700">{fmtScore(t.best)}</span>
                    </Link>
                  </li>
                ))}
              </ol>
            )}
          </div>

          <div className="card">
            <div className="border-b border-slate-100 px-5 py-4"><h2 className="font-extrabold text-slate-900">Oxirgi topshirganlar</h2></div>
            {recent.length === 0 ? (
              <Empty icon="clock" title="Ma'lumot yo'q" />
            ) : (
              <ul className="divide-y divide-slate-100">
                {recent.map((r) => (
                  <li key={r.id}>
                    <Link href={`/admin/students/${r.student_id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-700">{r.full_name}</p>
                        <p className="text-xs text-slate-400">{fmtDate(r.finished_at)}</p>
                      </div>
                      <span className="font-extrabold text-indigo-700">{fmtScore(r.total_tenths)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
