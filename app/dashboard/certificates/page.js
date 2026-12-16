'use client';
import { useRef, useState } from 'react';
import Icon from '@/components/Icon';
import { Badge, Empty, ErrorBox, PageHeader, PageLoader, Spinner, ConfirmModal } from '@/components/ui';
import { toast } from '@/components/Toaster';
import { api, fmtDate, useFetch } from '@/lib/client';
import { uploadFiles } from '@/lib/supabase-browser';

const STATUS = {
  pending: { tone: 'amber', label: 'Tekshiruvda' },
  approved: { tone: 'emerald', label: 'Tasdiqlangan' },
  rejected: { tone: 'rose', label: 'Rad etilgan' },
};

const BLOCK_OPTS = [
  ['a1', '1-asosiy fan', '93 ball blok'],
  ['a2', '2-asosiy fan', '63 ball blok'],
  ['m', 'Majburiy fan', '11 ball blok'],
];
const BLOCK_LABEL = { a1: '1-asosiy fan', a2: '2-asosiy fan', m: 'Majburiy fan' };

export default function CertificatesPage() {
  const { data, error, loading, reload } = useFetch('/api/student/me');
  const [subject, setSubject] = useState('');
  const [block, setBlock] = useState('');
  const [percent, setPercent] = useState('');
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [del, setDel] = useState(null);
  const inputRef = useRef(null);

  if (loading) return <PageLoader />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;

  // Fan nomlari: takrorlanmaydigan ro'yxat
  const names = [...new Set([...data.mandatory, ...data.mains].map((s) => s.name))].sort((a, b) => a.localeCompare(b, 'uz'));

  const submit = async (e) => {
    e.preventDefault();
    const p = Number(percent);
    if (!subject) return toast('Fanni tanlang', 'error');
    if (!block) return toast('Sertifikat qaysi blok uchunligini tanlang', 'error');
    if (!Number.isFinite(p) || p < 0 || p > 100) return toast('Foiz 0 dan 100 gacha bo\'lishi kerak', 'error');
    if (!file) return toast('Sertifikat faylini tanlang', 'error');
    if (file.size > 10 * 1024 * 1024) return toast('Fayl hajmi 10 MB dan oshmasligi kerak', 'error');
    setBusy(true);
    try {
      const [url] = await uploadFiles([{ blob: file, name: file.name, type: file.type }]);
      await api('/api/student/certificates', { method: 'POST', body: { subject_name: subject, percent: p, file_url: url, block } });
      toast('Sertifikat yuborildi. Admin tasdiqlagach ball hisobga olinadi.', 'success');
      setSubject('');
      setBlock('');
      setPercent('');
      setFile(null);
      if (inputRef.current) inputRef.current.value = '';
      reload();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    try {
      await api(`/api/student/certificates?id=${del}`, { method: 'DELETE' });
      toast("O'chirildi", 'success');
      setDel(null);
      reload();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Sertifikatlar" subtitle="Fan bo'yicha sertifikatingiz foiziga mutanosib ball beriladi." />

      <div className="card flex items-start gap-3 border-indigo-100 bg-indigo-50/60 p-4 text-sm text-indigo-900">
        <Icon name="info" className="mt-0.5 shrink-0" />
        <p>
          Admin tasdiqlagan sertifikat foizi shu fanning maksimal ballidan ulush sifatida hisoblanadi va shu ulushdagi savollar testda <b>chiqmaydi</b>. Masalan, asosiy fanda 70% bo'lsa, savollarning 70% i hisobga olinadi, siz
          qolgan 30% ini yechasiz. <b>Majburiy fanlarda</b> (ona tili, matematika, tarix) tasdiqlangan sertifikat foizi qanday bo'lmasin, fandan <b>to'liq ball</b> beriladi. Foiz <b>{data.threshold}%</b> ga yetsa, fandan <b>to'liq ball</b> beriladi va shu fandan savol chiqmaydi.
        </p>
      </div>

      <form onSubmit={submit} className="card space-y-4 p-5">
        <h2 className="text-lg font-extrabold text-slate-900">Yangi sertifikat yuklash</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label">Fan</label>
            <select className="input" value={subject} onChange={(e) => setSubject(e.target.value)}>
              <option value="">Tanlang...</option>
              {names.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Sertifikatdagi natija (%)</label>
            <input className="input" type="number" inputMode="decimal" min="0" max="100" step="0.1" placeholder="Masalan: 86" value={percent} onChange={(e) => setPercent(e.target.value)} />
          </div>
        </div>
        <div>
          <label className="label">Sertifikat qaysi blok uchun?</label>
          <div className="grid gap-2 sm:grid-cols-3">
            {BLOCK_OPTS.map(([k, l, d]) => (
              <button key={k} type="button" onClick={() => setBlock(k)} className={`rounded-xl border px-3 py-2.5 text-left transition ${block === k ? 'border-indigo-500 bg-indigo-50 ring-1 ring-indigo-300' : 'border-slate-200 hover:bg-slate-50'}`}>
                <span className={`block text-sm font-bold ${block === k ? 'text-indigo-800' : 'text-slate-700'}`}>{l}</span>
                <span className="text-xs text-slate-400">{d}</span>
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="label">Sertifikat fayli (rasm yoki PDF, 10 MB gacha)</label>
          <input ref={inputRef} className="input file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:font-semibold file:text-indigo-700" type="file" accept="image/png,image/jpeg,image/webp,application/pdf" onChange={(e) => setFile(e.target.files?.[0] || null)} />
        </div>
        <button className="btn btn-primary" disabled={busy}>
          {busy ? <Spinner className="!h-4 !w-4 !border-white/40 !border-t-white" /> : <Icon name="upload" size={16} />} Yuborish
        </button>
      </form>

      <div className="card">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-lg font-extrabold text-slate-900">Yuborilgan sertifikatlar</h2>
        </div>
        {data.certs.length === 0 ? (
          <Empty icon="award" title="Sertifikat yo'q" text="Yuklagan sertifikatlaringiz shu yerda ko'rinadi." />
        ) : (
          <ul className="divide-y divide-slate-100">
            {data.certs.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-800">{c.subject_name} — {c.percent}%{c.block ? <span className="ml-2 text-xs font-medium text-indigo-600">· {BLOCK_LABEL[c.block]}</span> : null}</p>
                  <p className="text-xs text-slate-400">{fmtDate(c.created_at)}{c.note ? ` · ${c.note}` : ''}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={STATUS[c.status].tone}>{STATUS[c.status].label}</Badge>
                  {c.status !== 'approved' && (
                    <button className="btn btn-ghost btn-sm text-rose-600" onClick={() => setDel(c.id)} aria-label="O'chirish">
                      <Icon name="trash" size={14} />
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <ConfirmModal open={!!del} onClose={() => setDel(null)} onConfirm={remove} danger title="Sertifikatni o'chirish" text="Bu sertifikat ro'yxatdan o'chiriladi." confirmText="O'chirish" />
    </div>
  );
}
