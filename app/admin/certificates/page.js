'use client';
import { useEffect, useState } from 'react';
import Icon from '@/components/Icon';
import { Badge, Empty, ErrorBox, Modal, PageHeader, PageLoader } from '@/components/ui';
import { toast } from '@/components/Toaster';
import { api, fmtDate, useFetch } from '@/lib/client';

// Blok bo'yicha maksimal ballar (DTM): 30 × 3.1, 30 × 2.1, 10 × 1.1
const BLOCKS = [
  { key: 'a1', label: '1-asosiy fan', max: 93 },
  { key: 'a2', label: '2-asosiy fan', max: 63 },
  { key: 'm', label: 'Majburiy fan', max: 11 },
];
const r1 = (n) => Math.round(n * 10) / 10;
// Majburiy fanda sertifikat (foizi qanday bo'lmasin) to'liq ball beradi
const blockPoints = (b, pct) => (b.key === 'm' ? (pct > 0 ? b.max : 0) : r1((b.max * pct) / 100));

const TABS = [['pending', 'Kutilmoqda'], ['approved', 'Tasdiqlangan'], ['rejected', 'Rad etilgan']];

export default function AdminCertificates() {
  const [status, setStatus] = useState('pending');
  const { data, error, loading, reload } = useFetch(`/api/admin/certificates?status=${status}`);
  const [review, setReview] = useState(null);
  const [percent, setPercent] = useState('');
  const [note, setNote] = useState('');
  const [block, setBlock] = useState('a1');
  const [ptxt, setPtxt] = useState(null); // ball maydonida yozilayotgan matn
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (review) {
      setPtxt(null);
      setPercent(String(review.percent));
      setNote(review.note || '');
      const k = data?.kinds?.[String(review.subject_name).trim().toLowerCase()] || [];
      setBlock(review.block || (k.includes('main') ? 'a1' : k.includes('mandatory') ? 'm' : 'a1'));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [review]);

  const decide = async (st) => {
    setBusy(true);
    try {
      await api('/api/admin/certificates', { method: 'PATCH', body: { id: review.id, status: st, percent, note } });
      toast(st === 'approved' ? 'Sertifikat tasdiqlandi' : 'Sertifikat rad etildi', 'success');
      setReview(null);
      reload();
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const cur = BLOCKS.find((b) => b.key === block) || BLOCKS[0];
  const pNum = Math.min(100, Math.max(0, Number(percent) || 0));
  const points = r1((cur.max * pNum) / 100);
  // Ballni yozsa — foiz o'zgaradi (saqlanadigan qiymat har doim foiz)
  const setPoints = (v) => {
    if (v === '') return setPercent('');
    const n = Math.min(cur.max, Math.max(0, Number(v) || 0));
    setPercent(String(Math.round((n / cur.max) * 10000) / 100));
  };

  const isPdf = (u) => /\.pdf($|\?)/i.test(u);

  return (
    <div className="space-y-5">
      <PageHeader title="Sertifikatlar" subtitle="Faylni ochib ko'ring, foizni tekshiring va tasdiqlang" />

      <div className="inline-flex rounded-xl bg-slate-100 p-1 text-sm font-semibold">
        {TABS.map(([k, l]) => <button key={k} onClick={() => setStatus(k)} className={`rounded-lg px-4 py-2 ${status === k ? 'bg-white text-indigo-700 shadow' : 'text-slate-500'}`}>{l}</button>)}
      </div>

      {loading ? <PageLoader /> : error ? <ErrorBox message={error} onRetry={reload} /> : data.certificates.length === 0 ? (
        <div className="card"><Empty icon="award" title="Sertifikat yo'q" /></div>
      ) : (
        <div className="card divide-y divide-slate-100">
          {data.certificates.map((c) => (
            <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
              <div className="min-w-0">
                <p className="font-semibold text-slate-800">{c.students?.full_name || '—'} <span className="font-normal text-slate-400">· {c.students?.login}</span></p>
                <p className="text-sm text-slate-600">{c.subject_name} — <b>{c.percent}%</b>{c.block && <span className="ml-2 rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-bold text-indigo-700">{BLOCKS.find((b) => b.key === c.block)?.label}</span>} <span className="text-slate-400">≈ {r1(93 * c.percent / 100).toFixed(1)} / {r1(63 * c.percent / 100).toFixed(1)} / {blockPoints(BLOCKS[2], c.percent).toFixed(1)} ball</span></p>
                <p className="text-xs text-slate-400">{fmtDate(c.created_at)}{c.note ? ` · ${c.note}` : ''}</p>
              </div>
              <div className="flex items-center gap-2">
                <a href={c.file_url} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm"><Icon name="eye" size={14} /> Fayl</a>
                <button className="btn btn-primary btn-sm" onClick={() => setReview(c)}>{c.status === 'pending' ? "Ko'rib chiqish" : "O'zgartirish"}</button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={!!review} onClose={() => setReview(null)} wide title="Sertifikatni ko'rib chiqish"
        footer={<>
          <button className="btn btn-ghost" onClick={() => setReview(null)}>Yopish</button>
          <button className="btn btn-danger" disabled={busy} onClick={() => decide('rejected')}><Icon name="x" size={16} /> Rad etish</button>
          <button className="btn btn-primary" disabled={busy} onClick={() => decide('approved')}><Icon name="check" size={16} /> Tasdiqlash</button>
        </>}>
        {review && (
          <div className="grid gap-4 md:grid-cols-2">
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
              {isPdf(review.file_url) ? (
                <iframe src={review.file_url} title="Sertifikat" className="h-80 w-full md:h-[420px]" />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={review.file_url} alt="Sertifikat" className="max-h-[420px] w-full object-contain" />
              )}
            </div>
            <div className="space-y-3">
              <p className="text-sm"><b>{review.students?.full_name}</b><br /><span className="text-slate-500">Fan: {review.subject_name}</span>{review.block && <><br /><span className="text-indigo-700">O'quvchi tanlagan blok: <b>{BLOCKS.find((b) => b.key === review.block)?.label}</b></span></>}</p>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="label">Foiz (%)</label><input className="input" type="number" min="0" max="100" step="0.1" value={percent} onChange={(e) => { setPtxt(null); setPercent(e.target.value); }} /></div>
                <div><label className="label">Ball ({cur.label}, {cur.max} dan)</label><input className="input" type="number" min="0" max={cur.max} step="0.1" value={ptxt ?? (percent === '' ? '' : points)} onChange={(e) => { setPtxt(e.target.value); setPoints(e.target.value); }} onBlur={() => setPtxt(null)} /></div>
              </div>
              <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-3">
                <p className="mb-2 text-xs font-bold uppercase tracking-wide text-indigo-800">Bu sertifikat nechta ball beradi</p>
                <div className="space-y-1.5">
                  {BLOCKS.map((b) => {
                    const v = blockPoints(b, pNum);
                    const active = b.key === block;
                    return (
                      <button key={b.key} type="button" onClick={() => setBlock(b.key)} className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition ${active ? 'bg-white shadow ring-1 ring-indigo-300' : 'hover:bg-white/70'}`}>
                        <span className={active ? 'font-bold text-indigo-900' : 'text-slate-600'}>{b.label}</span>
                        <span className="font-mono"><b className="text-indigo-700">{v.toFixed(1)}</b> <span className="text-slate-400">/ {b.max}</span></span>
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 text-[11px] leading-snug text-slate-500">
                  Ballni yoki foizni o'zgartiring — ikkinchisi avtomatik hisoblanadi. {pNum >= 100 ? "100% — fandan to'liq ball beriladi va savol chiqmaydi." : `Asosiy fanda shu foizga mos ${Math.floor((30 * pNum) / 100 + 1e-9)} ta savol hisobga olinadi va testda chiqmaydi. Majburiy fanda sertifikat (eng past darajasi ham) to'liq 11 ball beradi va savol chiqmaydi.`}
                </p>
              </div>
              <div><label className="label">Izoh (o'quvchiga ko'rinadi)</label><input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ixtiyoriy" /></div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
