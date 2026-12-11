'use client';
import { useState } from 'react';
import Icon from '@/components/Icon';
import { Badge, ConfirmModal, Empty, ErrorBox, Modal, PageHeader, PageLoader, Spinner, Toggle } from '@/components/ui';
import { toast } from '@/components/Toaster';
import { api, fmtScore, useFetch } from '@/lib/client';

export default function SchoolsPage() {
  const { data, error, loading, reload } = useFetch('/api/admin/schools');
  const [add, setAdd] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', login: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [creds, setCreds] = useState(null);
  const [del, setDel] = useState(null);

  if (loading) return <PageLoader />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;

  const create = async () => {
    setBusy(true);
    try {
      const r = await api('/api/admin/schools', { method: 'POST', body: form });
      setAdd(false);
      setForm({ name: '', phone: '', login: '', password: '' });
      setCreds(r);
      reload();
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };
  const patch = async (body, msg) => {
    try {
      const r = await api('/api/admin/schools', { method: 'PATCH', body });
      if (msg) toast(msg, 'success');
      reload();
      return r;
    } catch (e) {
      toast(e.message, 'error');
    }
  };
  const resetPw = async (sc) => {
    const r = await patch({ id: sc.id, reset_password: true });
    if (r?.password) setCreds({ name: sc.name, login: sc.login, password: r.password });
  };
  const remove = async () => {
    try {
      await api(`/api/admin/schools?id=${del.id}`, { method: 'DELETE' });
      toast("Maktab o'chirildi", 'success');
      setDel(null);
      reload();
    } catch (e) {
      toast(e.message, 'error');
      setDel(null);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Maktablar" subtitle="Har bir maktabga alohida login beriladi — maktab o'z o'quvchilarini qo'shadi va natijalarini ko'radi">
        <button className="btn btn-primary" onClick={() => setAdd(true)}><Icon name="plus" size={16} /> Maktab qo'shish</button>
      </PageHeader>

      <div className="card overflow-hidden">
        {data.schools.length === 0 ? (
          <Empty icon="home" title="Hali maktab qo'shilmagan" text="Maktab qo'shing — unga login va parol yaratiladi. Maktab admini shu bilan kirib, o'z o'quvchilarini boshqaradi." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px]">
              <thead className="border-b border-slate-100 bg-slate-50/70"><tr>
                <th className="th">Maktab</th><th className="th">Login</th><th className="th">O'quvchilar</th><th className="th">Testlar</th><th className="th">O'rtacha ball</th><th className="th">Faol</th><th className="th" />
              </tr></thead>
              <tbody className="divide-y divide-slate-100">
                {data.schools.map((sc) => (
                  <tr key={sc.id} className={sc.active ? '' : 'opacity-50'}>
                    <td className="td"><p className="font-semibold text-slate-800">{sc.name}</p>{sc.phone && <p className="text-xs text-slate-400">{sc.phone}</p>}</td>
                    <td className="td font-mono text-xs text-slate-600">{sc.login}</td>
                    <td className="td">{sc.students}</td>
                    <td className="td">{sc.tests}</td>
                    <td className="td font-bold">{sc.avg === null ? <span className="text-slate-300">—</span> : fmtScore(sc.avg)}</td>
                    <td className="td"><Toggle checked={sc.active} label="Faol" onChange={(v) => patch({ id: sc.id, active: v }, v ? 'Maktab faollashtirildi' : 'Maktab o\'chirib qo\'yildi')} /></td>
                    <td className="td text-right">
                      <div className="flex justify-end gap-1">
                        <button className="btn btn-ghost btn-sm" onClick={() => resetPw(sc)}><Icon name="key" size={14} /> Yangi parol</button>
                        <button className="btn btn-ghost btn-sm text-rose-600" onClick={() => setDel(sc)} aria-label="O'chirish"><Icon name="trash" size={14} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={add} onClose={() => setAdd(false)} title="Maktab qo'shish"
        footer={<><button className="btn btn-ghost" onClick={() => setAdd(false)}>Bekor qilish</button>
          <button className="btn btn-primary" disabled={busy || !form.name.trim()} onClick={create}>{busy && <Spinner className="!h-4 !w-4 !border-white/40 !border-t-white" />} Yaratish</button></>}>
        <div className="space-y-3">
          <div><label className="label">Maktab nomi *</label><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="12-maktab" /></div>
          <div><label className="label">Telefon</label><input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+998 90 123 45 67" /></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label">Login (ixtiyoriy)</label><input className="input" value={form.login} onChange={(e) => setForm({ ...form, login: e.target.value })} placeholder="avtomatik" /></div>
            <div><label className="label">Parol (ixtiyoriy)</label><input className="input" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="avtomatik" /></div>
          </div>
        </div>
      </Modal>

      <Modal open={!!creds} onClose={() => setCreds(null)} title="Maktab uchun kirish ma'lumotlari"
        footer={<>
          <button className="btn btn-ghost" onClick={async () => { try { await navigator.clipboard.writeText(`${creds.name}\nLogin: ${creds.login}\nParol: ${creds.password}`); toast('Nusxa olindi', 'success'); } catch { toast('Nusxa olib bo\'lmadi', 'error'); } }}>Nusxa olish</button>
          <button className="btn btn-primary" onClick={() => setCreds(null)}>Yopish</button></>}>
        <div className="mb-3 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900"><Icon name="alert" size={16} className="mt-0.5 shrink-0" /> Parol faqat hozir ko'rinadi. Saqlab oling va maktabga yetkazing.</div>
        {creds && <div className="rounded-xl bg-slate-50 p-4 font-mono text-sm"><b>{creds.name}</b><br />Login: <b>{creds.login}</b><br />Parol: <b className="text-indigo-700">{creds.password}</b></div>}
      </Modal>

      <ConfirmModal open={!!del} onClose={() => setDel(null)} onConfirm={remove} danger title="Maktabni o'chirish" text={`"${del?.name}" o'chiriladi. Maktabda o'quvchilar bo'lsa, o'chirib bo'lmaydi — faolsizlantiring.`} confirmText="O'chirish" />
    </div>
  );
}
