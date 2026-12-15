'use client';
import { useState } from 'react';
import Link from 'next/link';
import Icon from '@/components/Icon';
import RichText, { QImage } from '@/components/RichText';
import { Badge, Bar, ErrorBox, PageLoader, toneForPercent } from '@/components/ui';
import MarkdownLite from '@/components/MarkdownLite';
import { toast } from '@/components/Toaster';
import { api, fmtDate, fmtDuration, fmtScore, useFetch } from '@/lib/client';

const TONE_BOX = {
  emerald: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  teal: 'border-teal-200 bg-teal-50 text-teal-900',
  amber: 'border-amber-200 bg-amber-50 text-amber-900',
  orange: 'border-orange-200 bg-orange-50 text-orange-900',
  rose: 'border-rose-200 bg-rose-50 text-rose-900',
  indigo: 'border-indigo-200 bg-indigo-50 text-indigo-900',
};
const TONE_ICON = { summary: 'target', progress: 'trend', priority: 'flag', weak: 'alert', mid: 'zap', good: 'check', strong: 'star', blank: 'info', time: 'clock', cert: 'award', plan: 'book' };
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

function AiAdvice({ id, initial }) {
  const [ai, setAi] = useState(initial || null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const ask = async () => {
    setBusy(true);
    setErr('');
    try {
      const r = await api(`/api/result/${id}/ai`, { method: 'POST' });
      setAi(r.ai);
    } catch (e) {
      setErr(e.message);
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="card overflow-hidden border-violet-200">
      <div className="flex items-center gap-2 bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-3 text-white">
        <Icon name="zap" size={18} />
        <h2 className="text-base font-extrabold">AI maslahatchi</h2>
        <span className="ml-auto rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-semibold">shaxsiy tahlil</span>
      </div>
      <div className="p-5">
        {ai ? (
          <>
            <MarkdownLite text={ai.text} />
            <p className="mt-4 border-t border-slate-100 pt-3 text-[11px] text-slate-400">Bu tavsiya sun'iy intellekt tomonidan sizning natijangiz asosida tuzilgan. Xato bo'lishi mumkin — o'qituvchingiz bilan ham maslahatlashing.</p>
          </>
        ) : (
          <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-slate-600">Natijangizni tanqidiy baholaydi, o'zingizga savollar beradi va aniq raqamli maqsadlar qo'yib beradi.</p>
            <button className="btn btn-primary shrink-0" onClick={ask} disabled={busy}>
              {busy ? <><span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> Tahlil qilinmoqda...</> : <><Icon name="zap" size={16} /> AI tavsiya olish</>}
            </button>
          </div>
        )}
        {err && !ai && <p className="mt-3 text-sm font-semibold text-rose-600">{err}</p>}
      </div>
    </div>
  );
}

export default function ResultPage({ params }) {
  const { data, error, loading, reload } = useFetch(`/api/result/${params.id}`);
  const [filter, setFilter] = useState('wrong');

  if (loading) return <PageLoader text="Natija hisoblanmoqda..." />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;

  const { result, recommendations, review, reviewOpen } = data;
  const pct = Math.round((result.totalTenths / result.maxTenths) * 100);
  const shown = review.filter((r) => (filter === 'all' ? true : filter === 'wrong' ? r.answer !== r.correct : r.answer === r.correct));

  return (
    <div className="space-y-5">
      <Link href="/dashboard" className="inline-flex items-center gap-1 text-sm font-semibold text-slate-500 hover:text-indigo-600">
        <Icon name="left" size={16} /> Bosh sahifa
      </Link>

      <div className="card overflow-hidden">
        <div className="bg-gradient-to-br from-indigo-600 to-violet-700 p-6 text-white sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-indigo-100">{fmtDate(data.finished_at)}</p>
            <span className="badge bg-white/20 text-white">{recommendations.level.label}</span>
          </div>
          <p className="mt-3 text-6xl font-extrabold leading-none">
            {fmtScore(result.totalTenths)}
            <span className="ml-1 text-2xl font-bold text-indigo-200">/ 189</span>
          </p>
          <div className="mt-5 h-3 overflow-hidden rounded-full bg-white/20">
            <div className="h-full rounded-full bg-amber-300" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-2 flex items-center gap-1.5 text-xs text-indigo-100">
            <Icon name="clock" size={13} /> Sarflangan vaqt: {fmtDuration(result.usedSec)}
          </p>
        </div>
      </div>

      <div className="card divide-y divide-slate-100">
        <div className="px-5 py-4"><h2 className="text-lg font-extrabold text-slate-900">Fanlar bo'yicha natija</h2></div>
        {result.slots.map((s) => {
          const p = s.asked ? Math.round((s.correct / s.asked) * 100) : 100;
          return (
            <div key={s.slot} className="px-5 py-4">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-slate-800">{s.name}</p>
                  <p className="text-xs text-slate-400">{s.kind === 'main' ? 'Asosiy fan' : 'Majburiy fan'}</p>
                </div>
                <div className="text-right">
                  <p className="text-lg font-extrabold text-indigo-700">{fmtScore(s.scoreTenths)} <span className="text-sm font-semibold text-slate-400">/ {fmtScore(s.maxTenths)}</span></p>
                  {s.skip ? (
                    <Badge tone="emerald"><Icon name="award" size={12} /> Sertifikat: to'liq ball</Badge>
                  ) : s.covered > 0 && s.source !== 'certificate' ? (
                    <>
                      <Badge tone="teal"><Icon name="award" size={12} /> Sertifikatdan {s.covered} ta savol hisobga olindi</Badge>
                      <p className="mt-1 text-xs text-slate-500">{s.correct} / {s.asked} to'g'ri</p>
                    </>
                  ) : s.source === 'certificate' ? (
                    <Badge tone="teal"><Icon name="award" size={12} /> Sertifikat bali hisoblandi</Badge>
                  ) : (
                    <p className="text-xs text-slate-500">{s.correct} / {s.asked} to'g'ri</p>
                  )}
                </div>
              </div>
              <Bar value={s.skip ? 100 : p} tone={toneForPercent(s.skip ? 100 : p)} />
              {!s.skip && s.asked > 0 && (
                <p className="mt-1.5 text-xs text-slate-400">To'g'ri: {s.correct} · Noto'g'ri: {s.wrong} · Javobsiz: {s.blank}</p>
              )}
            </div>
          );
        })}
      </div>

      <div className="space-y-3">
        <h2 className="text-lg font-extrabold text-slate-900">Sizga tavsiyalar</h2>
        {recommendations.items.map((it, i) => (
          <div key={i} className={`flex gap-3 rounded-2xl border p-4 ${TONE_BOX[it.tone] || TONE_BOX.indigo}`}>
            <Icon name={TONE_ICON[it.type] || 'info'} className="mt-0.5 shrink-0" />
            <div>
              <p className="font-bold">{it.title}</p>
              <p className="mt-0.5 text-sm opacity-90">{it.text}</p>
            </div>
          </div>
        ))}
      </div>

      {data.aiEnabled && <AiAdvice id={data.id} initial={recommendations?.ai} />}

      {!reviewOpen ? (
        <div className="card flex items-center gap-3 p-5 text-sm text-slate-600">
          <Icon name="info" className="shrink-0 text-indigo-600" />
          <p>Savollar tahlili hozircha yopiq. Admin ruxsat bergach, shu sahifada ko'rinadi.</p>
        </div>
      ) : (
      <div className="card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <h2 className="text-lg font-extrabold text-slate-900">Xatolar tahlili</h2>
          <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
            {[['wrong', "Xatolar"], ['right', "To'g'ri"], ['all', 'Hammasi']].map(([k, l]) => (
              <button key={k} onClick={() => setFilter(k)} className={`rounded-lg px-3 py-1.5 ${filter === k ? 'bg-white text-indigo-700 shadow' : 'text-slate-500'}`}>{l}</button>
            ))}
          </div>
        </div>
        {shown.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-slate-400">Bu bo'limda savol yo'q.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {shown.map((r) => (
              <li key={r.position} className="space-y-3 px-5 py-4">
                <div className="flex items-center gap-2 text-xs">
                  <Badge tone="slate">{r.position + 1}-savol</Badge>
                  <span className="font-semibold text-slate-500">{r.subject}</span>
                  {r.answer === null && <Badge tone="orange">Javobsiz</Badge>}
                </div>
                {r.deleted ? (
                  <p className="text-sm italic text-slate-400">Bu savol keyinchalik o'chirilgan.</p>
                ) : (
                  <>
                    <RichText text={r.text} className="text-sm font-medium text-slate-800" />
                    {r.images.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {r.images.map((u) => <QImage key={u} src={u} className="max-h-56 max-w-full" />)}
                      </div>
                    )}
                    <ul className="space-y-1.5">
                      {r.options.map((o, i) => {
                        const right = i === r.correct;
                        const mine = i === r.answer;
                        return (
                          <li key={i} className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-sm ${right ? 'border-emerald-300 bg-emerald-50' : mine ? 'border-rose-300 bg-rose-50' : 'border-slate-100'}`}>
                            <b className="mt-px w-4 shrink-0">{LETTERS[i]}</b>
                            <div className="min-w-0 flex-1">
                              <RichText text={o.text} />
                              {o.image && <QImage src={o.image} className="mt-1 max-h-32" />}
                            </div>
                            {right && <Icon name="check" size={16} className="mt-0.5 shrink-0 text-emerald-600" />}
                            {mine && !right && <Icon name="x" size={16} className="mt-0.5 shrink-0 text-rose-600" />}
                          </li>
                        );
                      })}
                    </ul>
                    {r.explanation && (
                      <div className="rounded-lg bg-indigo-50 px-3 py-2 text-sm text-indigo-900">
                        <b>Izoh: </b><RichText text={r.explanation} className="inline" />
                      </div>
                    )}
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      )}
    </div>
  );
}
