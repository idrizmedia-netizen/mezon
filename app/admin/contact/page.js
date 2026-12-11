'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import Icon from '@/components/Icon';
import { ErrorBox, PageHeader, PageLoader, Spinner } from '@/components/ui';
import { toast } from '@/components/Toaster';
import { api, useFetch } from '@/lib/client';

const FIELDS = [
  ['title', 'Sarlavha', "Biz bilan bog'laning"],
  ['intro', 'Qisqa matn', 'Savol yoki taklif bo\'lsa murojaat qiling', 'textarea'],
  ['phone', 'Telefon', '+998 90 123 45 67'],
  ['phone2', 'Qo\'shimcha telefon', ''],
  ['telegram', 'Telegram', '@mezon_admin'],
  ['instagram', 'Instagram', '@mezon'],
  ['email', 'Email', 'info@example.com'],
  ['address', 'Manzil', "Toshkent sh., ..."],
  ['hours', 'Ish vaqti', 'Du–Ja, 9:00–18:00'],
  ['map_url', 'Xarita havolasi (ixtiyoriy)', 'https://maps.google.com/...'],
];

export default function ContactAdmin() {
  const { data, error, loading, reload } = useFetch('/api/admin/contact');
  const [f, setF] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (data) setF(data.contact); }, [data]);

  if (loading || !f) return error ? <ErrorBox message={error} onRetry={reload} /> : <PageLoader />;

  const save = async () => {
    setBusy(true);
    try {
      await api('/api/admin/contact', { method: 'PUT', body: f });
      toast('Aloqa ma\'lumotlari saqlandi', 'success');
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Aloqa" subtitle="Bu ma'lumotlar saytdagi ochiq «Aloqa» sahifasida, kirish sahifasida va o'quvchi hamda maktab panelida ko'rinadi">
        <Link href="/aloqa" target="_blank" className="btn btn-ghost"><Icon name="eye" size={16} /> Sahifani ko'rish</Link>
        <button className="btn btn-primary" disabled={busy} onClick={save}>{busy && <Spinner className="!h-4 !w-4 !border-white/40 !border-t-white" />} Saqlash</button>
      </PageHeader>
      <div className="card grid gap-4 p-5 sm:grid-cols-2">
        {FIELDS.map(([k, label, ph, type]) => (
          <div key={k} className={type === 'textarea' || k === 'title' || k === 'address' || k === 'map_url' ? 'sm:col-span-2' : ''}>
            <label className="label" htmlFor={k}>{label}</label>
            {type === 'textarea'
              ? <textarea id={k} className="input min-h-[80px]" value={f[k]} placeholder={ph} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
              : <input id={k} className="input" value={f[k]} placeholder={ph} onChange={(e) => setF({ ...f, [k]: e.target.value })} />}
          </div>
        ))}
      </div>
    </div>
  );
}
