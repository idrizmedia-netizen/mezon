'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Icon from '@/components/Icon';
import { Badge, Empty, ErrorBox, PageLoader, Spinner, StatTile } from '@/components/ui';
import { toast } from '@/components/Toaster';
import { api, fmtDate, fmtScore, useFetch } from '@/lib/client';

export default function Dashboard() {
  const router = useRouter();
  const { data, error, loading, reload } = useFetch('/api/student/me');
  const [mode, setMode] = useState('direction');
  const [directionId, setDirectionId] = useState('');
  const [s1, setS1] = useState('');
  const [s2, setS2] = useState('');
  const [busy, setBusy] = useState(false);

  const plan = useMemo(() => {
    if (!data) return null;
    let a = null;
    let b = null;
    if (mode === 'direction') {
      const d = data.directions.find((x) => String(x.id) === String(directionId));
      if (d) {
        a = data.mains.find((m) => m.id === d.subject1_id);
        b = data.mains.find((m) => m.id === d.subject2_id);
      }
    } else {
      a = data.mains.find((m) => String(m.id) === String(s1));
      b = data.mains.find((m) => String(m.id) === String(s2));
    }
    return a && b ? { a, b } : null;
  }, [data, mode, directionId, s1, s2]);

  if (loading) return <PageLoader />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;

  const { student, inProgress, attempts, attemptsLeft, certMap, threshold } = data;
  const best = attempts.reduce((m, a) => Math.max(m, a.total_tenths || 0), 0);
  const canStart = student.allowed && (attemptsLeft > 0 || inProgress);

  const certOf = (name) => certMap[String(name).trim().toLowerCase()];

  const start = async () => {
    setBusy(true);
    try {
      const body = mode === 'direction' ? { direction_id: Number(directionId) } : { subject1_id: Number(s1), subject2_id: Number(s2) };
      const r = await api('/api/test/start', { method: 'POST', body });
      router.push(r.finished ? `/dashboard/result/${r.id}` : `/test/${r.id}`);
    } catch (e) {
      toast(e.message, 'error');
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="card overflow-hidden">
        <div className="bg-gradient-to-r from-indigo-600 to-violet-700 p-5 text-white sm:p-7">
          <p className="text-sm text-indigo-100">Xush kelibsiz,</p>
          <h1 className="text-2xl font-extrabold sm:text-3xl">{student.full_name}</h1>
          <p className="mt-1 text-sm text-indigo-100">{student.grade}-sinf · login: {student.login}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <StatTile icon="flag" label="Topshirilgan" value={attempts.length} tone="indigo" />
        <StatTile icon="star" label="Eng yuqori ball" value={attempts.length ? fmtScore(best) : '—'} hint="189 dan" tone="emerald" />
        <div className="col-span-2 sm:col-span-1">
          <StatTile icon="refresh" label="Qolgan urinish" value={attemptsLeft} tone="amber" />
        </div>
      </div>

      {inProgress && (
        <div className="card flex flex-wrap items-center justify-between gap-3 border-amber-200 bg-amber-50 p-5">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-amber-100 text-amber-700"><Icon name="clock" size={22} /></span>
            <div>
              <p className="font-bold text-slate-900">Tugallanmagan test bor</p>
              <p className="text-sm text-slate-600">Vaqt tugash payti: {fmtDate(inProgress.ends_at)}</p>
            </div>
          </div>
          <Link href={`/test/${inProgress.id}`} className="btn btn-primary">Davom ettirish <Icon name="right" size={16} /></Link>
        </div>
      )}

      {!student.allowed && (
        <div className="card flex items-start gap-3 border-rose-200 bg-rose-50 p-5">
          <Icon name="lock" className="mt-0.5 shrink-0 text-rose-600" />
          <div>
            <p className="font-bold text-rose-800">Testga hali ruxsat berilmagan</p>
            <p className="text-sm text-rose-700">Administrator ruxsat bergach, bu yerda test boshlash mumkin bo'ladi.</p>
          </div>
        </div>
      )}

      {student.allowed && !inProgress && (
        <div className="card p-5 sm:p-6">
          <h2 className="text-lg font-extrabold text-slate-900">Yangi test boshlash</h2>
          <p className="mb-4 text-sm text-slate-500">Yo'nalish yoki asosiy fanlar blokini tanlang. 3 ta majburiy fan avtomatik qo'shiladi.</p>

          {attemptsLeft <= 0 ? (
            <Empty icon="lock" title="Urinishlar tugagan" text="Qo'shimcha urinish uchun administratorga murojaat qiling." />
          ) : (
            <>
              <div className="mb-4 inline-flex rounded-xl bg-slate-100 p-1 text-sm font-semibold">
                {[['direction', "Ta'lim yo'nalishi"], ['blocks', 'Fanlar bloki']].map(([k, l]) => (
                  <button key={k} onClick={() => setMode(k)} className={`rounded-lg px-4 py-2 transition ${mode === k ? 'bg-white text-indigo-700 shadow' : 'text-slate-500'}`}>{l}</button>
                ))}
              </div>

              {mode === 'direction' ? (
                <div>
                  <label className="label">Yo'nalish</label>
                  <select className="input" value={directionId} onChange={(e) => setDirectionId(e.target.value)}>
                    <option value="">Tanlang...</option>
                    {data.directions.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label">1-asosiy fan (3.1 ball)</label>
                    <select className="input" value={s1} onChange={(e) => setS1(e.target.value)}>
                      <option value="">Tanlang...</option>
                      {data.mains.map((m) => <option key={m.id} value={m.id} disabled={String(m.id) === s2}>{m.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="label">2-asosiy fan (2.1 ball)</label>
                    <select className="input" value={s2} onChange={(e) => setS2(e.target.value)}>
                      <option value="">Tanlang...</option>
                      {data.mains.map((m) => <option key={m.id} value={m.id} disabled={String(m.id) === s1}>{m.name}</option>)}
                    </select>
                  </div>
                </div>
              )}

              {plan && (
                <div className="mt-5 rounded-xl border border-indigo-100 bg-indigo-50/50 p-4">
                  <p className="mb-3 text-sm font-bold text-slate-800">Test tarkibi (90 ta savol · 189 ball)</p>
                  <ul className="space-y-2 text-sm">
                    {data.mandatory.map((m) => (
                      <PlanRow key={m.id} name={m.name} info="10 ta savol · har biri 1.1 ball" cert={certOf(m.name)} threshold={threshold} />
                    ))}
                    <PlanRow name={plan.a.name} info="30 ta savol · har biri 3.1 ball" cert={certOf(plan.a.name)} threshold={threshold} />
                    <PlanRow name={plan.b.name} info="30 ta savol · har biri 2.1 ball" cert={certOf(plan.b.name)} threshold={threshold} />
                  </ul>
                </div>
              )}

              <button className="btn btn-primary mt-5 w-full !py-3 !text-base sm:w-auto" disabled={!plan || busy || !canStart} onClick={start}>
                {busy ? <Spinner className="!h-4 !w-4 !border-white/40 !border-t-white" /> : <Icon name="play" size={16} />} Testni boshlash
              </button>
              <p className="mt-2 text-xs text-slate-400">Test boshlangach vaqt ishlay boshlaydi va to'xtatilmaydi. Javoblar avtomatik saqlanadi.</p>
            </>
          )}
        </div>
      )}

      <div className="card">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-lg font-extrabold text-slate-900">Natijalarim</h2>
        </div>
        {attempts.length === 0 ? (
          <Empty icon="file" title="Hali test topshirilmagan" text="Birinchi testingizni yakunlaganingizda natija va tavsiyalar shu yerda paydo bo'ladi." />
        ) : (
          <ul className="divide-y divide-slate-100">
            {attempts.map((a) => (
              <li key={a.id}>
                <Link href={`/dashboard/result/${a.id}`} className="flex items-center justify-between gap-3 px-5 py-4 transition hover:bg-slate-50">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-800">{a.subjects.join(' + ') || 'Test'}</p>
                    <p className="text-xs text-slate-400">{fmtDate(a.finished_at)}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-lg font-extrabold text-indigo-700">{fmtScore(a.total_tenths)}</span>
                    <Icon name="right" size={16} className="text-slate-400" />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function PlanRow({ name, info, cert, threshold }) {
  const full = cert !== undefined && cert >= threshold;
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-2">
      <div>
        <p className="font-semibold text-slate-800">{name}</p>
        <p className="text-xs text-slate-500">{info}</p>
      </div>
      {full ? (
        <Badge tone="emerald"><Icon name="award" size={12} /> Sertifikat: to'liq ball, savol yo'q</Badge>
      ) : cert !== undefined ? (
        <Badge tone="teal"><Icon name="award" size={12} /> Sertifikat {cert}% hisobga olinadi</Badge>
      ) : null}
    </li>
  );
}
