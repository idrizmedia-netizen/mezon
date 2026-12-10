'use client';
import { useEffect, useState } from 'react';
import Icon from '@/components/Icon';
import { Badge, Empty, ErrorBox, Modal, PageHeader, PageLoader } from '@/components/ui';
import { toast } from '@/components/Toaster';
import { api, fmtDate, useFetch } from '@/lib/client';

const TABS = [['pending', 'Kutilmoqda'], ['approved', 'Tasdiqlangan'], ['rejected', 'Rad etilgan']];

export default function AdminCertificates() {
  const [status, setStatus] = useState('pending');
  const { data, error, loading, reload } = useFetch(`/api/admin/certificates?status=${status}`);
  const [review, setReview] = useState(null);
  const [percent, setPercent] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (review) { setPercent(String(review.percent)); setNote(review.note || ''); }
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
                <p className="text-sm text-slate-600">{c.subject_name} — <b>{c.percent}%</b></p>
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
              <p className="text-sm"><b>{review.students?.full_name}</b><br /><span className="text-slate-500">Fan: {review.subject_name}</span></p>
              <div><label className="label">Tasdiqlanadigan foiz (%)</label><input className="input" type="number" min="0" max="100" step="0.1" value={percent} onChange={(e) => setPercent(e.target.value)} /></div>
              <div><label className="label">Izoh (o'quvchiga ko'rinadi)</label><input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ixtiyoriy" /></div>
              <p className="rounded-lg bg-indigo-50 p-2.5 text-xs text-indigo-900">Foiz fan maksimal ballining ulushi sifatida hisoblanadi. 100% bo'lsa fandan to'liq ball beriladi va savol chiqmaydi.</p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
