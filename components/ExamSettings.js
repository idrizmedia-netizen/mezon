'use client';
import { useState } from 'react';
import { toast } from '@/components/Toaster';
import { api, useFetch } from '@/lib/client';

export default function ExamSettings() {
  const { data } = useFetch('/api/admin/meta');
  return data ? <Form data={data} /> : null;
}

function Form({ data }) {
  const [from, setFrom] = useState(data.settings.exam_from);
  const [to, setTo] = useState(data.settings.exam_to);
  const [open, setOpen] = useState(data.settings.review_classes);

  const post = async (body, msg) => {
    try {
      await api('/api/admin/meta', { method: 'POST', body });
      toast(msg, 'success');
      return true;
    } catch (e) {
      toast(e.message, 'error');
      return false;
    }
  };
  const flip = async (c) => {
    const classes = open.includes(c) ? open.filter((x) => x !== c) : [...open, c];
    if (await post({ action: 'review_classes', classes }, 'Saqlandi')) setOpen(classes);
  };

  return (
    <div className="card space-y-4 p-4">
      <div>
        <p className="font-bold text-slate-800">Tahlil ochiq sinflar</p>
        <p className="mb-2 text-xs text-slate-500">Yuqoridagi umumiy tugma yoqilgan bo'lsa, hamma sinfga ochiq.</p>
        <div className="flex flex-wrap gap-2">
          {data.classes.map((c) => (
            <button key={c} aria-pressed={open.includes(c)} onClick={() => flip(c)} className={`btn btn-sm ${open.includes(c) ? 'btn-primary' : 'btn-ghost'}`}>{c}</button>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <label className="label">Imtihon ochiladi<input type="datetime-local" className="input" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="label">Yopiladi<input type="datetime-local" className="input" value={to} onChange={(e) => setTo(e.target.value)} /></label>
        <button className="btn btn-primary btn-sm" onClick={() => post({ action: 'exam_window', from, to }, 'Vaqt saqlandi')}>Saqlash</button>
        <button className="btn btn-ghost btn-sm" onClick={async () => { if (await post({ action: 'exam_window' }, 'Vaqt cheklovi olib tashlandi')) { setFrom(''); setTo(''); } }}>Cheklovni olib tashlash</button>
      </div>
      <p className="text-xs text-slate-500">Toshkent vaqti. Bo'sh bo'lsa, vaqt cheklanmaydi. Testga ruxsat ham berilgan bo'lishi kerak.</p>
    </div>
  );
}
