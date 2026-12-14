'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Icon from '@/components/Icon';
import { Badge, Bar, ConfirmModal, Empty, ErrorBox, Modal, PageHeader, PageLoader, Spinner, StatTile, Toggle, toneForPercent } from '@/components/ui';
import { toast } from '@/components/Toaster';
import { api, fmtDate, fmtScore, useFetch } from '@/lib/client';

const STATUS = { pending: ['amber', 'Kutilmoqda'], approved: ['emerald', 'Tasdiqlangan'], rejected: ['rose', 'Rad etilgan'] };

export default function StudentDetail({ id, base = '/admin' }) {
  const router = useRouter();
  const { data, error, loading, reload } = useFetch(`/api/admin/students/${id}`);
  const [busy, setBusy] = useState(false);
  const [edit, setEdit] = useState(null);
  const [pwd, setPwd] = useState(null);
  const [confirmDel, setConfirmDel] = useState(false);
  const [open, setOpen] = useState(null);

  if (loading) return <PageLoader />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;

  const { student: s, attempts, certificates, subjects } = data;
  const finished = attempts.filter((a) => a.status === 'finished');
  const best = finished.reduce((m, a) => Math.max(m, a.total_tenths || 0), 0);
  const left = Math.max(0, s.max_attempts - attempts.length);

  const patch = async (body, msg) => {
    setBusy(true);
    try {
      const r = await api(`/api/admin/students/${id}`, { method: 'PATCH', body });
      if (msg) toast(msg, 'success');
      await reload();
      return r;
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const resetPassword = async () => {
    const r = await patch({ reset_password: true });
    if (r?.password) setPwd(r.password);
  };

  const remove = async () => {
    try {
      await api(`/api/admin/students/${id}`, { method: 'DELETE' });
      toast("O'quvchi o'chirildi", 'success');
      router.replace(`${base}${base === '/admin' ? '/students' : ''}`);
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  return (
    <div className="space-y-5">
      <Link href={`${base}${base === '/admin' ? '/students' : ''}`} className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 hover:underline">
        <Icon name="left" size={16} /> O'quvchilar
      </Link>

      <PageHeader title={s.full_name} subtitle={[s.grade && `${s.grade}-sinf`, s.school, s.phone, `login: ${s.login}`].filter(Boolean).join(' · ')}>
        <button className="btn btn-ghost" onClick={() => setEdit({ full_name: s.full_name, phone: s.phone || '', school: s.school || '', grade: s.grade || '' })}><Icon name="edit" size={16} /> Tahrirlash</button>
        <button className="btn btn-ghost" disabled={busy} onClick={resetPassword}><Icon name="key" size={16} /> Yangi parol</button>
        <button className="btn btn-ghost text-rose-600" onClick={() => setConfirmDel(true)}><Icon name="trash" size={16} /></button>
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile icon="flag" label="Urinishlar" value={`${attempts.length} / ${s.max_attempts}`} hint={`qolgan: ${left}`} tone="indigo" />
        <StatTile icon="star" label="Eng yuqori ball" value={finished.length ? fmtScore(best) : '—'} hint="189 dan" tone="emerald" />
        <StatTile icon="check" label="Tugallangan" value={finished.length} tone="teal" />
        <StatTile icon="award" label="Sertifikatlar" value={certificates.length} tone="amber" />
      </div>

      <div className="card space-y-4 p-5">
        <h2 className="text-base font-bold text-slate-900">Test ruxsati</h2>
        <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
          <label className="flex items-center gap-3 text-sm font-semibold text-slate-700">
            <Toggle checked={s.allowed} disabled={busy} label="Testga ruxsat" onChange={(v) => patch({ allowed: v }, v ? 'Ruxsat berildi' : 'Ruxsat olindi')} /> Testga ruxsat
          </label>
          <label className="flex items-center gap-3 text-sm font-semibold text-slate-700">
            <Toggle checked={s.active} disabled={busy} label="Faol" onChange={(v) => patch({ active: v }, v ? 'Hisob faollashtirildi' : 'Hisob o\'chirildi (kira olmaydi)')} /> Hisob faol
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-indigo-50/60 p-3">
          <span className="mr-auto text-sm text-slate-700">Qolgan urinish: <b>{left}</b>. Urinish qo'shsangiz ruxsat ham avtomatik yoqiladi; kamaytirganda ishlatilgan urinishlardan pastga tushmaydi.</span>
          <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => patch({ add_attempts: 1 }, 'Qayta urinishga ruxsat berildi (+1)')}><Icon name="refresh" size={14} /> Qayta urinish (+1)</button>
          <button className="btn btn-ghost btn-sm" disabled={busy || left <= 0} onClick={() => patch({ add_attempts: -1 }, 'Urinish kamaytirildi (−1)')}>− Urinishni kamaytirish</button>
          <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => patch({ add_attempts: 3 }, '+3 urinish qo\'shildi')}>+3</button>
        </div>
      </div>

      {subjects.length > 0 && (
        <div className="card p-5">
          <h2 className="mb-4 text-base font-bold text-slate-900">Fanlar bo'yicha o'zlashtirish</h2>
          <div className="space-y-3">
            {subjects.map((x) => (
              <div key={`${x.name}${x.kind}`}>
                <div className="mb-1 flex justify-between text-sm"><span className="font-semibold text-slate-700">{x.name} <span className="text-xs font-normal text-slate-400">{x.kind === 'mandatory' ? 'majburiy' : 'asosiy'}</span></span><span className="font-bold">{x.accuracy}% <span className="font-normal text-slate-400">({x.correct}/{x.asked})</span></span></div>
                <Bar value={x.accuracy} tone={toneForPercent(x.accuracy)} />
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="card overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-4"><h2 className="text-base font-bold text-slate-900">Urinishlar tarixi</h2></div>
        {attempts.length === 0 ? <Empty icon="flag" title="Hali test topshirmagan" /> : (
          <div className="divide-y divide-slate-100">
            {attempts.map((a) => (
              <div key={a.id}>
                <button className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left hover:bg-slate-50" onClick={() => setOpen(open === a.id ? null : a.id)}>
                  <div>
                    <p className="text-sm font-semibold text-slate-800">{fmtDate(a.finished_at || a.started_at)}</p>
                    <p className="text-xs text-slate-400">{a.slots ? a.slots.filter((x) => x.slot === 'a1' || x.slot === 'a2').map((x) => x.name).join(' + ') : ''}</p>
                  </div>
                  {a.status === 'finished' ? <span className="text-lg font-extrabold text-indigo-700">{fmtScore(a.total_tenths)} <span className="text-xs font-normal text-slate-400">/ 189</span></span> : <Badge tone="amber">Jarayonda</Badge>}
                </button>
                {open === a.id && a.slots && (
                  <div className="overflow-x-auto bg-slate-50/60 px-5 pb-4">
                    <table className="w-full min-w-[460px] text-sm">
                      <thead><tr><th className="th !px-2">Fan</th><th className="th !px-2">To'g'ri</th><th className="th !px-2">Ball</th><th className="th !px-2">Manba</th></tr></thead>
                      <tbody className="divide-y divide-slate-100">
                        {a.slots.map((x) => (
                          <tr key={x.slot}>
                            <td className="td !px-2 font-semibold">{x.name}</td>
                            <td className="td !px-2">{x.skip ? '—' : `${x.correct} / ${x.asked}`}{x.covered > 0 && !x.skip && <span className="ml-1 text-[11px] text-teal-600">(+{x.covered} sertifikatdan)</span>}</td>
                            <td className="td !px-2 font-bold">{fmtScore(x.scoreTenths)} <span className="font-normal text-slate-400">/ {fmtScore(x.maxTenths)}</span></td>
                            <td className="td !px-2"><Badge tone={x.source === 'certificate' ? 'amber' : 'indigo'}>{x.source === 'certificate' ? 'sertifikat' : 'test'}</Badge></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {certificates.length > 0 && (
        <div className="card divide-y divide-slate-100">
          <div className="px-5 py-4"><h2 className="text-base font-bold text-slate-900">Sertifikatlar</h2></div>
          {certificates.map((c) => (
            <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
              <p className="text-sm text-slate-700"><b>{c.subject_name}</b> — {c.percent}%<span className="ml-2 text-xs text-slate-400">{fmtDate(c.created_at)}</span></p>
              <div className="flex items-center gap-2"><Badge tone={STATUS[c.status][0]}>{STATUS[c.status][1]}</Badge><a href={c.file_url} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm"><Icon name="eye" size={14} /> Fayl</a></div>
            </div>
          ))}
        </div>
      )}

      <Modal open={!!edit} onClose={() => setEdit(null)} title="Ma'lumotlarni tahrirlash"
        footer={<><button className="btn btn-ghost" onClick={() => setEdit(null)}>Bekor qilish</button>
          <button className="btn btn-primary" disabled={busy || !edit?.full_name?.trim()} onClick={async () => { await patch(edit, 'Saqlandi'); setEdit(null); }}>{busy && <Spinner className="!h-4 !w-4 !border-white/40 !border-t-white" />} Saqlash</button></>}>
        {edit && (
          <div className="space-y-3">
            <div><label className="label">Ism-familiya</label><input className="input" value={edit.full_name} onChange={(e) => setEdit({ ...edit, full_name: e.target.value })} /></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className="label">Sinf</label><input className="input" value={edit.grade} onChange={(e) => setEdit({ ...edit, grade: e.target.value })} /></div>
              <div><label className="label">Telefon</label><input className="input" value={edit.phone} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} /></div>
            </div>
            {base === '/admin' && <div><label className="label">Maktab</label><input className="input" value={edit.school} onChange={(e) => setEdit({ ...edit, school: e.target.value })} /></div>}
          </div>
        )}
      </Modal>

      <Modal open={!!pwd} onClose={() => setPwd(null)} title="Yangi parol"
        footer={<button className="btn btn-primary" onClick={() => setPwd(null)}>Yopish</button>}>
        <p className="mb-2 text-sm text-slate-600">Parol faqat hozir ko'rinadi. O'quvchiga yetkazing:</p>
        <div className="rounded-xl bg-slate-50 p-4 font-mono text-sm">Login: <b>{s.login}</b><br />Parol: <b className="text-indigo-700">{pwd}</b></div>
      </Modal>

      <ConfirmModal open={confirmDel} onClose={() => setConfirmDel(false)} onConfirm={remove} danger title="O'quvchini o'chirish" text={`"${s.full_name}" va uning barcha natijalari butunlay o'chiriladi.`} confirmText="O'chirish" />
    </div>
  );
}
