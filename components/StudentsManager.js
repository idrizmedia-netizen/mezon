'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import ExcelStudents from '@/components/ExcelStudents';
import Icon from '@/components/Icon';
import { Badge, ConfirmModal, Empty, ErrorBox, Modal, PageHeader, PageLoader, Spinner, Toggle } from '@/components/ui';
import { toast } from '@/components/Toaster';
import { api, fmtScore, useFetch } from '@/lib/client';
import { downloadStudentsPdf } from '@/lib/pdfReport';

export default function StudentsManager({ base = '/admin', isAdmin = true }) {
  const { data, error, loading, reload } = useFetch('/api/admin/students');
  const [q, setQ] = useState('');
  const [cls, setCls] = useState('');
  const [newCls, setNewCls] = useState('');
  const [sel, setSel] = useState(new Set());
  const [addOpen, setAddOpen] = useState(false);
  const [created, setCreated] = useState(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [confirmDel, setConfirmDel] = useState(null);
  const [schoolF, setSchoolF] = useState('');
  const [pdfBusy, setPdfBusy] = useState(false);
  const href = (id) => `${base}/students/${id}`;

  const list = useMemo(() => {
    const s = (data?.students || []).filter((x) => !cls || x.grade === cls).filter((x) => !schoolF || String(x.school_id || '') === schoolF).filter((x) => !q.trim() || `${x.full_name} ${x.login} ${x.school || ''}`.toLowerCase().includes(q.trim().toLowerCase()));
    return s;
  }, [data, q, cls, schoolF]);

  if (loading) return <PageLoader />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;

  const allowedCount = data.students.filter((s) => s.allowed && s.active).length;
  const allSel = list.length > 0 && list.every((s) => sel.has(s.id));
  const toggleAll = () => setSel(allSel ? new Set() : new Set(list.map((s) => s.id)));
  const toggleOne = (id) => setSel((p) => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n; });

  const patch = async (ids, body, msg) => {
    try {
      await api('/api/admin/students', { method: 'PATCH', body: { ids, ...body } });
      toast(msg, 'success');
      reload();
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  const bulk = async (body, msg) => {
    setBulkBusy(true);
    await patch([...sel], body, msg);
    setBulkBusy(false);
    setSel(new Set());
  };

  const classes = [...new Set(data.students.map((s) => s.grade))].sort();

  // Ko'rinib turgan ro'yxat (sinf va qidiruv bo'yicha) eng yaxshi ball tartibida
  const report = async () => {
    const ExcelJS = (await import('exceljs')).default;
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Reyting');
    ws.columns = ["O'rin", 'Ism-familiya', 'Sinf', 'Maktab', 'Login', 'Eng yaxshi', 'Oxirgi', "O'rtacha", 'Testlar'].map((header, i) => ({ header, width: i === 1 ? 32 : 14 }));
    const num = (t) => (t === null || t === undefined ? '' : t / 10);
    [...list]
      .sort((a, b) => (b.best ?? -1) - (a.best ?? -1))
      .forEach((s, i) => ws.addRow([s.best === null ? '' : i + 1, s.full_name, s.grade, s.school || '', s.login, num(s.best), num(s.last), num(s.avg), s.finished]));
    ws.getRow(1).font = { bold: true };
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([await wb.xlsx.writeBuffer()]));
    a.download = `mezon-hisobot-${cls || 'barcha'}.xlsx`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const retake = async (ids, msg) => {
    await patch(ids, { add_attempts: 1 }, msg);
  };

  const pdf = async () => {
    setPdfBusy(true);
    try {
      const filtered = !!(cls || q.trim() || schoolF);
      const sName = schoolF ? data.schools.find((x) => String(x.id) === schoolF)?.name : '';
      await downloadStudentsPdf(
        {
          students: list,
          subjects: data.subjects,
          title: "O'quvchilar hisoboti",
          subtitle: [cls ? `${cls} sinf` : 'Barcha sinflar', sName, `${list.length} ta o'quvchi`].filter(Boolean).join(' · '),
          subjectsNote: filtered ? "Fanlar bo'yicha ko'rsatkich filtrga qaramay barcha o'quvchilar bo'yicha hisoblangan" : undefined,
        },
        `mezon-hisobot-${cls || 'barcha'}.pdf`
      );
    } catch (e) {
      toast(e.message || 'PDF yaratib bo\'lmadi', 'error');
    } finally {
      setPdfBusy(false);
    }
  };

  const remove = async () => {
    try {
      await api(`/api/admin/students/${confirmDel.id}`, { method: 'DELETE' });
      toast("O'quvchi o'chirildi", 'success');
      setConfirmDel(null);
      reload();
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader title="O'quvchilar" subtitle={`Jami ${data.students.length} ta · testga ruxsat berilgan: ${allowedCount} ta`}>
        <button className="btn btn-primary" onClick={() => setAddOpen(true)}><Icon name="plus" size={16} /> O'quvchi qo'shish</button>
      </PageHeader>

      <div className="card flex flex-wrap items-center gap-3 p-3">
        <select className="input !w-auto" value={cls} onChange={(e) => { setCls(e.target.value); setSel(new Set()); }} aria-label="Sinf">
          <option value="">Barcha sinflar</option>
          {classes.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        {isAdmin && data.schools?.length > 0 && (
          <select className="input !w-auto" value={schoolF} onChange={(e) => { setSchoolF(e.target.value); setSel(new Set()); }} aria-label="Maktab">
            <option value="">Barcha maktablar</option>
            {data.schools.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
        )}
        <button className="btn btn-ghost" onClick={report} disabled={!list.length}><Icon name="download" size={16} /> Excel hisobot</button>
        <button className="btn btn-primary" onClick={pdf} disabled={!list.length || pdfBusy}>{pdfBusy ? <Spinner className="!h-4 !w-4 !border-white/40 !border-t-white" /> : <Icon name="file" size={16} />} PDF hisobot</button>
        <div className="relative min-w-[200px] flex-1">
          <Icon name="search" size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input className="input !pl-10" placeholder="Ism, login yoki maktab bo'yicha qidirish..." value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>

      {sel.size > 0 && (
        <div className="card sticky top-2 z-20 flex flex-wrap items-center gap-2 border-indigo-200 bg-indigo-50 p-3">
          <span className="mr-auto text-sm font-bold text-indigo-900">{sel.size} ta tanlandi</span>
          <button className="btn btn-primary btn-sm" disabled={bulkBusy} onClick={() => bulk({ allowed: true }, 'Testga ruxsat berildi')}><Icon name="check" size={14} /> Ruxsat berish</button>
          <button className="btn btn-soft btn-sm" disabled={bulkBusy} onClick={() => bulk({ add_attempts: 1 }, "Qayta urinishga ruxsat berildi (+1)")}><Icon name="refresh" size={14} /> Qayta urinish (+1)</button>
          <button className="btn btn-ghost btn-sm" disabled={bulkBusy} onClick={() => bulk({ add_attempts: -1 }, "Urinish kamaytirildi (−1)")}>Urinishni kamaytirish (−1)</button>
          <button className="btn btn-ghost btn-sm" disabled={bulkBusy} onClick={() => bulk({ allowed: false }, 'Ruxsat olib tashlandi')}><Icon name="lock" size={14} /> Ruxsatni olish</button>
          <input className="input !w-28" value={newCls} onChange={(e) => setNewCls(e.target.value)} placeholder="11-A" aria-label="Yangi sinf" />
          <button className="btn btn-ghost btn-sm" disabled={bulkBusy || !newCls.trim()} onClick={() => bulk({ grade: newCls }, 'Sinf belgilandi')}>Sinfga qo'shish</button>
          <button className="btn btn-ghost btn-sm" disabled={bulkBusy} onClick={() => setSel(new Set())}>Bekor qilish</button>
        </div>
      )}

      <div className="card overflow-hidden">
        {list.length === 0 ? (
          <Empty icon="users" title="O'quvchi topilmadi" text="Yangi o'quvchi qo'shing — tizim avtomatik login va parol yaratadi." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px]">
              <thead className="border-b border-slate-100 bg-slate-50/70">
                <tr>
                  <th className="th w-10"><input type="checkbox" checked={allSel} onChange={toggleAll} aria-label="Hammasini tanlash" /></th>
                  <th className="th">O'quvchi</th>
                  <th className="th">Login</th>
                  <th className="th">Urinish</th>
                  <th className="th">Oxirgi / Eng yaxshi</th>
                  <th className="th">Ruxsat</th>
                  <th className="th" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {list.map((s) => (
                  <tr key={s.id} className={`${sel.has(s.id) ? 'bg-indigo-50/40' : ''} ${s.active ? '' : 'opacity-50'}`}>
                    <td className="td"><input type="checkbox" checked={sel.has(s.id)} onChange={() => toggleOne(s.id)} aria-label="Tanlash" /></td>
                    <td className="td">
                      <Link href={href(s.id)} className="font-semibold text-slate-800 hover:text-indigo-600">{s.full_name}</Link>
                      <p className="text-xs text-slate-400">{[s.grade, s.school, s.phone].filter(Boolean).join(' · ') || '—'}</p>
                    </td>
                    <td className="td font-mono text-xs text-slate-600">{s.login}</td>
                    <td className="td text-slate-600">{s.used} / {s.max_attempts}{s.used >= s.max_attempts && <span className="ml-1.5 badge bg-amber-50 text-amber-700">tugagan</span>}</td>
                    <td className="td">
                      {s.finished ? (
                        <span className="font-bold text-slate-700">{fmtScore(s.last)} <span className="font-normal text-slate-400">/ {fmtScore(s.best)}</span></span>
                      ) : <span className="text-slate-300">—</span>}
                    </td>
                    <td className="td"><Toggle checked={s.allowed} label="Testga ruxsat" onChange={(v) => patch([s.id], { allowed: v }, v ? 'Ruxsat berildi' : 'Ruxsat olindi')} /></td>
                    <td className="td text-right">
                      <div className="flex justify-end gap-1">
                        <button className="btn btn-ghost btn-sm" title="Urinishni kamaytirish (−1)" disabled={s.used >= s.max_attempts} onClick={() => patch([s.id], { add_attempts: -1 }, `${s.full_name}: urinish kamaytirildi`)} aria-label="Urinishni kamaytirish">−1</button>
                        <button className="btn btn-soft btn-sm" title="Qayta urinishga ruxsat (+1)" onClick={() => retake([s.id], `${s.full_name}: qayta urinishga ruxsat berildi`)} aria-label="Qayta urinish"><Icon name="refresh" size={14} /></button>
                        <Link href={href(s.id)} className="btn btn-ghost btn-sm" aria-label="Batafsil"><Icon name="eye" size={14} /></Link>
                        <button className="btn btn-ghost btn-sm text-rose-600" onClick={() => setConfirmDel(s)} aria-label="O'chirish"><Icon name="trash" size={14} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <AddStudents isAdmin={isAdmin} schools={data.schools || []} open={addOpen} onClose={() => setAddOpen(false)} onDone={(c) => { setAddOpen(false); setCreated(c); reload(); }} />
      <Credentials list={created} onClose={() => setCreated(null)} />
      <ConfirmModal open={!!confirmDel} onClose={() => setConfirmDel(null)} onConfirm={remove} danger title="O'quvchini o'chirish" text={`"${confirmDel?.full_name}" va uning barcha natijalari butunlay o'chiriladi. Bu amalni qaytarib bo'lmaydi.`} confirmText="O'chirish" />
    </div>
  );
}

function AddStudents({ open, onClose, onDone, isAdmin, schools }) {
  const [schoolId, setSchoolId] = useState('');
  const [mode, setMode] = useState('one');
  const [name, setName] = useState('');
  const [school, setSchool] = useState('');
  const [grade, setGrade] = useState('');
  const [phone, setPhone] = useState('');
  const [bulk, setBulk] = useState('');
  const [rows, setRows] = useState([]);
  const [attempts, setAttempts] = useState(1);
  const [allowed, setAllowed] = useState(true);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const students =
      mode === 'excel'
        ? rows
        : mode === 'one'
        ? [{ full_name: name, school, phone }]
        : bulk.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
            const [full_name, school, phone] = l.split(/[,;\t]/).map((x) => x.trim());
            return { full_name, school, phone };
          });
    if (!students.length || students.some((s) => !s.full_name)) return toast('Ism-familiyani kiriting', 'error');
    setBusy(true);
    try {
      const r = await api('/api/admin/students', { method: 'POST', body: { students: students.map((s) => ({ ...s, grade: s.grade || grade })), max_attempts: attempts, allowed, school_id: schoolId || undefined } });
      setName(''); setSchool(''); setPhone(''); setBulk(''); setRows([]);
      onDone(r.created);
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="O'quvchi qo'shish"
      footer={<>
        <button className="btn btn-ghost" onClick={onClose}>Bekor qilish</button>
        <button className="btn btn-primary" disabled={busy} onClick={submit}>{busy && <Spinner className="!h-4 !w-4 !border-white/40 !border-t-white" />} Yaratish</button>
      </>}
    >
      <div className="space-y-4">
        <div className="inline-flex rounded-xl bg-slate-100 p-1 text-sm font-semibold">
          {[['one', 'Bitta'], ['many', "Ko'pchilik (ro'yxat)"], ['excel', 'Excel']].map(([k, l]) => (
            <button key={k} onClick={() => setMode(k)} className={`rounded-lg px-4 py-1.5 ${mode === k ? 'bg-white text-indigo-700 shadow' : 'text-slate-500'}`}>{l}</button>
          ))}
        </div>

        {isAdmin && schools.length > 0 && (
          <div><label className="label">Maktab (ixtiyoriy)</label>
            <select className="input" value={schoolId} onChange={(e) => setSchoolId(e.target.value)}>
              <option value="">— Maktabsiz —</option>
              {schools.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
          </div>
        )}
        <div><label className="label">Sinf</label><input className="input" value={grade} onChange={(e) => setGrade(e.target.value)} placeholder="11-A" /></div>

        {mode === 'excel' ? <ExcelStudents rows={rows} onRows={setRows} /> : mode === 'one' ? (
          <>
            <div><label className="label">Ism-familiya *</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Aliyev Vali" /></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className={!isAdmin || schoolId ? 'hidden' : ''}><label className="label">Maktab</label><input className="input" value={school} onChange={(e) => setSchool(e.target.value)} placeholder="12-maktab" /></div>
              <div><label className="label">Telefon</label><input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+998 90 123 45 67" /></div>
            </div>
          </>
        ) : (
          <div>
            <label className="label">Har qatorga bitta o'quvchi</label>
            <textarea className="input min-h-[160px] font-mono text-xs" value={bulk} onChange={(e) => setBulk(e.target.value)} placeholder={'Aliyev Vali, 12-maktab, +998901234567\nKarimova Zilola, 5-maktab\nTo\'xtayev Sanjar'} />
            <p className="mt-1 text-xs text-slate-400">Format: Ism-familiya, maktab, telefon (maktab va telefon ixtiyoriy). Bir vaqtda 200 tagacha.</p>
          </div>
        )}

        <div className="grid items-end gap-3 sm:grid-cols-2">
          <div><label className="label">Urinishlar soni</label><input className="input" type="number" min="1" max="50" value={attempts} onChange={(e) => setAttempts(e.target.value)} /></div>
          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-slate-700">
            <input type="checkbox" checked={allowed} onChange={(e) => setAllowed(e.target.checked)} /> Darhol testga ruxsat berish
          </label>
        </div>
        <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-500">Login va parol avtomatik yaratiladi va yaratilgandan so'ng <b>bir marta</b> ko'rsatiladi. Parollar bazada shifrlangan holda saqlanadi.</p>
      </div>
    </Modal>
  );
}

function Credentials({ list, onClose }) {
  const copyAll = async () => {
    const text = list.map((c) => `${c.full_name}\nLogin: ${c.login}\nParol: ${c.password}`).join('\n\n');
    try {
      await navigator.clipboard.writeText(text);
      toast('Nusxa olindi', 'success');
    } catch {
      toast('Nusxa olib bo\'lmadi', 'error');
    }
  };
  const csv = () => {
    const rows = ['Ism-familiya;Login;Parol', ...list.map((c) => `${c.full_name};${c.login};${c.password}`)].join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + rows], { type: 'text/csv;charset=utf-8' }));
    a.download = 'mezon-login-parol.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  };
  return (
    <Modal
      open={!!list}
      onClose={onClose}
      wide
      title="Login va parollar tayyor"
      footer={<>
        <button className="btn btn-ghost" onClick={copyAll}>Nusxa olish</button>
        <button className="btn btn-ghost" onClick={csv}><Icon name="download" size={16} /> CSV</button>
        <button className="btn btn-ghost" onClick={() => window.print()}><Icon name="printer" size={16} /> Chop etish</button>
        <button className="btn btn-primary" onClick={onClose}>Yopish</button>
      </>}
    >
      <div className="mb-3 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
        <Icon name="alert" size={16} className="mt-0.5 shrink-0" /> Parollar faqat hozir ko'rinadi. Saqlab oling va o'quvchilarga yetkazing. Yo'qotilsa, o'quvchi sahifasidan yangi parol yaratish mumkin.
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr><th className="th">Ism-familiya</th><th className="th">Login</th><th className="th">Parol</th></tr></thead>
          <tbody className="divide-y divide-slate-100">
            {(list || []).map((c) => (
              <tr key={c.id}><td className="td font-semibold">{c.full_name}</td><td className="td font-mono">{c.login}</td><td className="td font-mono font-bold text-indigo-700">{c.password}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </Modal>
  );
}
