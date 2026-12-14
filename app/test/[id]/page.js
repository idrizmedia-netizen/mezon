'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Logo from '@/components/Logo';
import Icon from '@/components/Icon';
import RichText, { QImage } from '@/components/RichText';
import { ConfirmModal, ErrorBox, PageLoader, Spinner } from '@/components/ui';
import { toast } from '@/components/Toaster';
import { api } from '@/lib/client';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
const pad = (n) => String(n).padStart(2, '0');

function Appeal({ testId, itemId }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [sent, setSent] = useState(false);
  const send = async () => {
    try {
      await api(`/api/test/${testId}/appeal`, { method: 'POST', body: { item_id: itemId, text } });
      setSent(true);
    } catch (e) {
      toast(e.message, 'error');
    }
  };
  if (sent) return <p className="mt-4 text-sm font-semibold text-emerald-700">E'tirozingiz yuborildi.</p>;
  if (!open) return <button className="btn btn-ghost btn-sm mt-4" onClick={() => setOpen(true)}><Icon name="alert" size={14} /> E'tiroz bildirish</button>;
  return (
    <div className="mt-4 space-y-2">
      <textarea className="input min-h-[80px]" maxLength={500} value={text} onChange={(e) => setText(e.target.value)} placeholder="Savolda nima xato?" />
      <button className="btn btn-primary btn-sm" onClick={send} disabled={!text.trim()}>Yuborish</button>
    </div>
  );
}

export default function TestPage({ params }) {
  const router = useRouter();
  const [test, setTest] = useState(null);
  const [error, setError] = useState('');
  const [answers, setAnswers] = useState({}); // item.id -> index
  const [cur, setCur] = useState(0);
  const [left, setLeft] = useState(null);
  const [confirm, setConfirm] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [warned, setWarned] = useState(false);
  const dirty = useRef({}); // saqlanmagan javoblar
  const offset = useRef(0); // server va qurilma vaqti farqi
  const finishedRef = useRef(false);
  const answersRef = useRef({});
  answersRef.current = answers;

  const load = useCallback(async () => {
    try {
      const t = await api(`/api/test/${params.id}`);
      if (t.status === 'finished') return router.replace(`/dashboard/result/${params.id}`);
      offset.current = new Date(t.serverNow).getTime() - Date.now();
      const a = {};
      t.items.forEach((i) => {
        if (i.answer !== null && i.answer !== undefined) a[i.id] = i.answer;
      });
      setAnswers(a);
      setTest(t);
    } catch (e) {
      setError(e.message);
    }
  }, [params.id, router]);

  useEffect(() => {
    load();
  }, [load]);

  // Rasmlarni oldindan yuklab olamiz: joriy savoldan boshlab, keyingilari, so'ng qolganlari.
  // Shunda savolga o'tganda rasm darrov ko'rinadi.
  useEffect(() => {
    if (!test) return;
    const urls = [];
    test.items.forEach((it, idx) => {
      const order = (idx - cur + test.items.length) % test.items.length; // joriy -> keyingilar
      [...(it.images || []), ...it.options.map((o) => o.image).filter(Boolean)].forEach((u) => urls.push([order, u]));
    });
    urls.sort((a, b) => a[0] - b[0]);
    const seen = new Set();
    const keep = [];
    let i = 0;
    const next = () => {
      while (i < urls.length && seen.has(urls[i][1])) i += 1;
      if (i >= urls.length) return;
      const u = urls[i++][1];
      seen.add(u);
      const img = new Image();
      img.decoding = 'async';
      img.onload = img.onerror = () => setTimeout(next, 0);
      img.src = u;
      keep.push(img);
    };
    next(); next(); next(); // 3 ta parallel oqim
    return () => { i = urls.length; };
  }, [test, cur]);

  const flush = useCallback(async () => {
    const entries = Object.entries(dirty.current);
    if (!entries.length) return true;
    const payload = entries.map(([item_id, answer]) => ({ item_id, answer }));
    try {
      await api(`/api/test/${params.id}/save`, { method: 'POST', body: { answers: payload } });
      for (const [k, v] of entries) if (dirty.current[k] === v) delete dirty.current[k];
      return true;
    } catch {
      return false;
    }
  }, [params.id]);

  // Har 8 soniyada fonda saqlash
  useEffect(() => {
    const t = setInterval(flush, 8000);
    return () => clearInterval(t);
  }, [flush]);

  const finish = useCallback(
    async (auto = false) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      setFinishing(true);
      setConfirm(false);
      // Barcha javoblarni (faqat saqlanmaganlarni emas) yakuniy so'rovda ham yuboramiz
      const all = Object.entries({ ...answersRef.current, ...dirty.current }).map(([item_id, answer]) => ({ item_id, answer }));
      try {
        await api(`/api/test/${params.id}/finish`, { method: 'POST', body: { answers: all } });
        router.replace(`/dashboard/result/${params.id}`);
      } catch (e) {
        finishedRef.current = false;
        setFinishing(false);
        toast(auto ? 'Vaqt tugadi, natijani yuborishda xatolik. Qayta uriniladi...' : e.message, 'error');
        if (auto) setTimeout(() => finish(true), 3000);
      }
    },
    [params.id, router]
  );

  // Taymer (server vaqtiga asoslangan)
  useEffect(() => {
    if (!test) return;
    const end = new Date(test.ends_at).getTime();
    const tick = () => {
      const sec = Math.max(0, Math.round((end - (Date.now() + offset.current)) / 1000));
      setLeft(sec);
      if (sec <= 0) finish(true);
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [test, finish]);

  // Oynadan chiqish: 1-marta ogohlantirish, 2-marta test yopiladi
  useEffect(() => {
    if (!test) return;
    const h = async () => {
      if (document.visibilityState !== 'hidden' || finishedRef.current) return;
      const answers = Object.entries({ ...answersRef.current, ...dirty.current }).map(([item_id, answer]) => ({ item_id, answer }));
      try {
        const res = await fetch(`/api/test/${params.id}/blur`, { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ answers }) });
        if (!res.ok) return;
        const { closed } = await res.json();
        if (closed) {
          finishedRef.current = true;
          router.replace(`/dashboard/result/${params.id}`);
        } else setWarned(true);
      } catch {}
    };
    document.addEventListener('visibilitychange', h);
    return () => document.removeEventListener('visibilitychange', h);
  }, [test, params.id, router]);

  // Sahifani tark etishdan oldin ogohlantirish
  useEffect(() => {
    const h = (e) => {
      if (!finishedRef.current) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, []);

  const choose = (item, idx) => {
    const next = answers[item.id] === idx ? null : idx; // qayta bosilsa belgi olib tashlanadi
    setAnswers((a) => {
      const copy = { ...a };
      if (next === null) delete copy[item.id];
      else copy[item.id] = next;
      return copy;
    });
    dirty.current[item.id] = next;
  };

  const groups = useMemo(() => {
    if (!test) return [];
    return test.plan
      .filter((p) => !p.skip)
      .map((p) => ({ ...p, idx: test.items.map((it, i) => (it.slot === p.slot ? i : -1)).filter((i) => i >= 0) }));
  }, [test]);

  if (error) return <div className="mx-auto max-w-md p-6"><ErrorBox message={error} onRetry={() => { setError(''); load(); }} /></div>;
  if (!test) return <PageLoader text="Test yuklanmoqda..." />;

  const item = test.items[cur];
  const total = test.items.length;
  const answered = Object.keys(answers).length;
  const urgent = left !== null && left <= 300;
  const group = groups.find((g) => g.slot === item.slot);
  const posInGroup = group ? group.idx.indexOf(cur) + 1 : 0;

  return (
    <div className="min-h-dvh bg-slate-50">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5">
          <Logo size={30} className="hidden sm:inline-flex" />
          <div className="text-sm font-semibold text-slate-600">
            <span className="text-indigo-700">{answered}</span> / {total} javob
          </div>
          <div className={`flex items-center gap-2 rounded-xl px-3 py-1.5 font-mono text-base font-extrabold tabular-nums ${urgent ? 'animate-pulse bg-rose-50 text-rose-600' : 'bg-indigo-50 text-indigo-700'}`}>
            <Icon name="clock" size={16} />
            {left === null ? '--:--' : `${pad(Math.floor(left / 3600))}:${pad(Math.floor((left % 3600) / 60))}:${pad(left % 60)}`}
          </div>
          <button className="btn btn-primary btn-sm" onClick={() => setConfirm(true)} disabled={finishing}>
            {finishing ? <Spinner className="!h-3.5 !w-3.5 !border-white/40 !border-t-white" /> : <Icon name="flag" size={14} />} Yakunlash
          </button>
        </div>
        <div className="h-1 bg-slate-100"><div className="h-full bg-indigo-500 transition-all" style={{ width: `${(answered / total) * 100}%` }} /></div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-5 px-4 py-5 pb-28 lg:grid-cols-[1fr_320px]">
        <section className="card p-5 sm:p-7">
          <div className="mb-4 flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="badge bg-indigo-50 text-indigo-700">{group?.name}</span>
            <span className="text-slate-400">{posInGroup}/{group?.idx.length} · umumiy {cur + 1}/{total}</span>
          </div>

          <RichText text={item.text} className="space-y-1 text-base font-medium leading-relaxed text-slate-900 sm:text-lg" />
          {item.images.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-3">
              {item.images.map((u) => <QImage key={u} src={u} eager className="max-h-72 max-w-full sm:max-h-96" />)}
            </div>
          )}

          <ul className="mt-6 space-y-2.5">
            {item.options.map((o, i) => {
              const on = answers[item.id] === i;
              return (
                <li key={i}>
                  <button
                    onClick={() => choose(item, i)}
                    className={`flex w-full items-start gap-3 rounded-xl border-2 px-4 py-3 text-left transition active:scale-[.99] ${on ? 'border-indigo-500 bg-indigo-50' : 'border-slate-200 bg-white hover:border-indigo-200 hover:bg-slate-50'}`}
                  >
                    <span className={`mt-px grid h-7 w-7 shrink-0 place-items-center rounded-lg text-sm font-extrabold ${on ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'}`}>{LETTERS[i]}</span>
                    <span className="min-w-0 flex-1 pt-0.5 text-sm sm:text-base">
                      <RichText text={o.text} />
                      {o.image && <QImage src={o.image} eager className="mt-2 max-h-40" />}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <Appeal key={item.id} testId={params.id} itemId={item.id} />
        </section>

        {/* Savollar xaritasi */}
        <aside className="card h-fit p-4 lg:sticky lg:top-20">
          <p className="mb-3 text-sm font-bold text-slate-800">Savollar</p>
          <div className="space-y-4">
            {groups.map((g) => (
              <div key={g.slot}>
                <p className="mb-1.5 text-xs font-semibold text-slate-500">{g.name}</p>
                <div className="grid grid-cols-10 gap-1 lg:grid-cols-6">
                  {g.idx.map((i, n) => {
                    const done = answers[test.items[i].id] !== undefined;
                    return (
                      <button
                        key={i}
                        onClick={() => setCur(i)}
                        className={`aspect-square rounded-md text-[11px] font-bold transition ${i === cur ? 'bg-indigo-600 text-white ring-2 ring-indigo-300' : done ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}
                        aria-label={`${i + 1}-savol`}
                      >
                        {n + 1}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          {test.plan.some((p) => p.covered > 0) && (
            <div className="mt-4 space-y-1 rounded-lg bg-emerald-50 p-2.5 text-xs text-emerald-800">
              {test.plan.filter((p) => p.covered > 0).map((p) => (
                <p key={p.slot} className="flex items-start gap-1.5">
                  <Icon name="award" size={14} className="mt-0.5 shrink-0" />
                  <span>{p.name}: sertifikat ({p.certPercent}%) tufayli {p.skip ? "to'liq ball berilgan" : `${p.covered} ta savol hisobga olingan, qolgan ${p.count - p.covered} tasini yechasiz`}.</span>
                </p>
              ))}
            </div>
          )}
        </aside>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur safe-bottom">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <button className="btn btn-ghost" disabled={cur === 0} onClick={() => setCur((c) => Math.max(0, c - 1))}>
            <Icon name="left" size={16} /> Oldingi
          </button>
          <span className="text-sm font-semibold text-slate-500">{cur + 1} / {total}</span>
          {cur < total - 1 ? (
            <button className="btn btn-primary" onClick={() => setCur((c) => Math.min(total - 1, c + 1))}>
              Keyingi <Icon name="right" size={16} />
            </button>
          ) : (
            <button className="btn btn-primary" onClick={() => setConfirm(true)}>
              Yakunlash <Icon name="flag" size={16} />
            </button>
          )}
        </div>
      </div>

      {warned && (
        <div role="alertdialog" aria-modal="true" className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/70 p-4">
          <div className="card max-w-sm space-y-3 p-6 text-center">
            <p className="text-lg font-extrabold text-rose-600">Ogohlantirish!</p>
            <p className="text-sm text-slate-700">Siz test oynasidan chiqdingiz. Yana bir marta chiqsangiz, test yopiladi.</p>
            <button className="btn btn-primary" onClick={() => setWarned(false)}>Tushundim</button>
          </div>
        </div>
      )}

      <ConfirmModal
        open={confirm}
        onClose={() => setConfirm(false)}
        onConfirm={() => finish(false)}
        title="Testni yakunlaysizmi?"
        text={
          total - answered > 0
            ? `${total - answered} ta savolga javob bermadingiz. Yakunlangach javoblarni o'zgartirib bo'lmaydi.`
            : "Barcha savollarga javob berildi. Yakunlangach javoblarni o'zgartirib bo'lmaydi."
        }
        confirmText="Ha, yakunlash"
        busy={finishing}
      />
    </div>
  );
}
