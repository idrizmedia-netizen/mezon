'use client';
import { useState } from 'react';
import Icon from '@/components/Icon';
import { Badge, ConfirmModal, Empty, ErrorBox, Modal, PageHeader, PageLoader, Toggle } from '@/components/ui';
import { toast } from '@/components/Toaster';
import { api, useFetch } from '@/lib/client';

export default function SubjectsPage() {
  const { data, error, loading, reload } = useFetch('/api/admin/meta');
  const [subj, setSubj] = useState(null);
  const [dir, setDir] = useState(null);
  const [del, setDel] = useState(null);
  const [settings, setSettings] = useState(null);

  if (loading) return <PageLoader />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;

  const mains = data.subjects.filter((s) => s.kind === 'main');
  const nameOf = (id) => data.subjects.find((s) => s.id === id)?.name || '—';
  const st = settings || data.settings;

  const act = async (body, msg) => {
    try {
      await api('/api/admin/meta', { method: 'POST', body });
      if (msg) toast(msg, 'success');
      reload();
      return true;
    } catch (e) {
      toast(e.message, 'error');
      return false;
    }
  };

  const doDelete = async () => {
    if (await act({ action: del.type === 'subject' ? 'subject_delete' : 'direction_delete', id: del.id }, "O'chirildi")) setDel(null);
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Fan va yo'nalishlar" subtitle="DTM tizimi: 3 ta majburiy + 2 ta asosiy fan = 189 ball" />

      <div className="grid gap-5 lg:grid-cols-2">
        {[['mandatory', 'Majburiy fanlar', '10 ta savol · har biri 1.1 ball (jami 33)'], ['main', 'Asosiy fanlar', '1-fan: 30 ta · 3.1 ball (93) · 2-fan: 30 ta · 2.1 ball (63)']].map(([kind, title, hint]) => (
          <div key={kind} className="card">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
              <div>
                <h2 className="font-extrabold text-slate-900">{title}</h2>
                <p className="text-xs text-slate-400">{hint}</p>
              </div>
              <button className="btn btn-soft btn-sm" onClick={() => setSubj({ kind, name: '', active: true })}><Icon name="plus" size={14} /> Qo'shish</button>
            </div>
            <ul className="divide-y divide-slate-100">
              {data.subjects.filter((s) => s.kind === kind).map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0">
                    <p className={`truncate font-semibold ${s.active ? 'text-slate-800' : 'text-slate-400 line-through'}`}>{s.name}</p>
                    <p className={`text-xs font-semibold ${s.questions >= s.need ? 'text-emerald-600' : 'text-amber-600'}`}>{s.questions} ta savol {s.questions < s.need && `(kamida ${s.need} ta kerak)`}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button className="btn btn-ghost btn-sm" onClick={() => setSubj(s)} aria-label="Tahrirlash"><Icon name="edit" size={14} /></button>
                    <button className="btn btn-ghost btn-sm text-rose-600" onClick={() => setDel({ type: 'subject', id: s.id, name: s.name })} aria-label="O'chirish"><Icon name="trash" size={14} /></button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="card">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="font-extrabold text-slate-900">Ta'lim yo'nalishlari</h2>
            <p className="text-xs text-slate-400">Har bir yo'nalish 2 ta asosiy fan blokidan iborat</p>
          </div>
          <button className="btn btn-primary btn-sm" onClick={() => setDir({ name: '', subject1_id: '', subject2_id: '', active: true })}><Icon name="plus" size={14} /> Yo'nalish qo'shish</button>
        </div>
        {data.directions.length === 0 ? <Empty icon="layers" title="Yo'nalish yo'q" /> : (
          <ul className="divide-y divide-slate-100">
            {data.directions.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-800">{d.name}</p>
                  <p className="text-xs text-slate-500">1-fan: <b>{nameOf(d.subject1_id)}</b> (3.1) · 2-fan: <b>{nameOf(d.subject2_id)}</b> (2.1)</p>
                </div>
                <div className="flex items-center gap-2">
                  {!d.active && <Badge tone="rose">Nofaol</Badge>}
                  <button className="btn btn-ghost btn-sm" onClick={() => setDir(d)}><Icon name="edit" size={14} /></button>
                  <button className="btn btn-ghost btn-sm text-rose-600" onClick={() => setDel({ type: 'direction', id: d.id, name: d.name })}><Icon name="trash" size={14} /></button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="card p-5">
        <h2 className="font-extrabold text-slate-900">Sozlamalar</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label">Sertifikat bo'yicha to'liq ball foizi</label>
            <input className="input" type="number" min="1" max="100" value={st.cert_full_threshold} onChange={(e) => setSettings({ ...st, cert_full_threshold: e.target.value })} />
            <p className="mt-1 text-xs text-slate-400">Sertifikat foizi shu qiymatga yetsa, fandan maksimal ball beriladi va savol chiqmaydi (odatda 100).</p>
          </div>
          <div>
            <label className="label">Bir savolga ajratilgan vaqt (daqiqa)</label>
            <input className="input" type="number" min="0.5" max="10" step="0.5" value={st.minutes_per_question} onChange={(e) => setSettings({ ...st, minutes_per_question: e.target.value })} />
            <p className="mt-1 text-xs text-slate-400">90 ta savol × 2 = 180 daqiqa.</p>
          </div>
        </div>
        <button className="btn btn-primary mt-4" onClick={async () => { if (await act({ action: 'settings_save', ...st }, 'Sozlamalar saqlandi')) setSettings(null); }}>Saqlash</button>
      </div>

      <SubjectModal item={subj} onClose={() => setSubj(null)} onSave={async (v) => { if (await act({ action: 'subject_save', ...v }, 'Saqlandi')) setSubj(null); }} />
      <DirectionModal item={dir} mains={mains} onClose={() => setDir(null)} onSave={async (v) => { if (await act({ action: 'direction_save', ...v }, 'Saqlandi')) setDir(null); }} />
      <ConfirmModal open={!!del} onClose={() => setDel(null)} onConfirm={doDelete} danger title="O'chirishni tasdiqlang" text={`"${del?.name}" o'chiriladi.`} confirmText="O'chirish" />
    </div>
  );
}

function SubjectModal({ item, onClose, onSave }) {
  const [name, setName] = useState('');
  const [active, setActive] = useState(true);
  const [key, setKey] = useState(null);
  if (item && key !== item) { setKey(item); setName(item.name); setActive(item.active !== false); }
  if (!item && key) setKey(null);
  return (
    <Modal open={!!item} onClose={onClose} title={item?.id ? 'Fanni tahrirlash' : `Yangi ${item?.kind === 'main' ? 'asosiy' : 'majburiy'} fan`}
      footer={<><button className="btn btn-ghost" onClick={onClose}>Bekor qilish</button><button className="btn btn-primary" onClick={() => onSave({ id: item.id, kind: item.kind, name, active })}>Saqlash</button></>}>
      <div className="space-y-3">
        <div><label className="label">Fan nomi</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} autoFocus /></div>
        {item?.id && <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">Faol <Toggle checked={active} onChange={setActive} label="Faol" /></label>}
      </div>
    </Modal>
  );
}

function DirectionModal({ item, mains, onClose, onSave }) {
  const [f, setF] = useState({});
  const [key, setKey] = useState(null);
  if (item && key !== item) { setKey(item); setF({ ...item, subject1_id: item.subject1_id || '', subject2_id: item.subject2_id || '' }); }
  if (!item && key) setKey(null);
  return (
    <Modal open={!!item} onClose={onClose} title={item?.id ? "Yo'nalishni tahrirlash" : "Yangi yo'nalish"}
      footer={<><button className="btn btn-ghost" onClick={onClose}>Bekor qilish</button><button className="btn btn-primary" onClick={() => onSave(f)}>Saqlash</button></>}>
      <div className="space-y-3">
        <div><label className="label">Yo'nalish nomi</label><input className="input" value={f.name || ''} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus /></div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label">1-asosiy fan (3.1 ball)</label>
            <select className="input" value={f.subject1_id} onChange={(e) => setF({ ...f, subject1_id: e.target.value })}>
              <option value="">Tanlang...</option>
              {mains.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label">2-asosiy fan (2.1 ball)</label>
            <select className="input" value={f.subject2_id} onChange={(e) => setF({ ...f, subject2_id: e.target.value })}>
              <option value="">Tanlang...</option>
              {mains.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </div>
        </div>
        {item?.id && <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">Faol <Toggle checked={f.active !== false} onChange={(v) => setF({ ...f, active: v })} label="Faol" /></label>}
      </div>
    </Modal>
  );
}
