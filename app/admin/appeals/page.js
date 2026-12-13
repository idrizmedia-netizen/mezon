'use client';
import RichText, { QImage, RichInline } from '@/components/RichText';
import { useState } from 'react';
import Icon from '@/components/Icon';
import { ConfirmModal, Empty, ErrorBox, PageHeader, PageLoader } from '@/components/ui';
import { toast } from '@/components/Toaster';
import { api, useFetch } from '@/lib/client';

export default function AppealsPage() {
  const { data, error, loading, reload } = useFetch('/api/admin/appeals');
  const [del, setDel] = useState(null);
  if (loading) return <PageLoader />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;

  const done = async (id) => {
    try {
      await api('/api/admin/appeals', { method: 'PATCH', body: { id } });
      reload();
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  const removeQuestion = async () => {
    try {
      await api(`/api/admin/appeals?id=${del.id}`, { method: 'DELETE' });
      toast("Savol bazadan o'chirildi", 'success');
    } catch (e) {
      toast(e.message, 'error');
    }
    setDel(null);
    reload();
  };

  return (
    <div className="space-y-4">
      <PageHeader title="E'tirozlar" subtitle="O'quvchilar savollarga bildirgan e'tirozlar" />
      {!data.appeals.length && <div className="card"><Empty icon="check" title="Yangi e'tiroz yo'q" /></div>}
      {data.appeals.map((a) => (
        <div key={a.id} className="card space-y-3 p-4">
          <p className="text-sm font-bold text-slate-800">{a.students?.full_name} ({a.students?.grade})</p>
          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{a.text}</p>
          {a.question ? (
            <div className="space-y-2 text-sm">
              <RichText text={a.question.text} className="font-medium" />
              {a.question.images.map((u) => <QImage key={u} src={u} className="max-h-40" />)}
              {a.question.options.map((o, i) => (
                <div key={i} className={i === a.question.correct ? 'font-bold text-emerald-700' : 'text-slate-600'}>
                  {i === a.question.correct ? '✓ ' : '• '}<RichInline text={o.text} />
                  {o.image && <QImage src={o.image} className="max-h-24" />}
                </div>
              ))}
            </div>
          ) : <p className="text-sm text-slate-400">Savol o'chirilgan.</p>}
          <div className="flex flex-wrap gap-2">
            <button className="btn btn-primary btn-sm" onClick={() => done(a.id)}>Ko'rib chiqildi</button>
            {a.question && <button className="btn btn-danger btn-sm" onClick={() => setDel(a)}><Icon name="trash" size={14} /> Savolni bazadan o'chirish</button>}
          </div>
        </div>
      ))}
      <ConfirmModal open={!!del} onClose={() => setDel(null)} onConfirm={removeQuestion} danger title="Savolni bazadan o'chirish" text="Savol butunlay o'chiriladi va unga tushgan barcha e'tirozlar yopiladi. Davom etayotgan testlardan ham olib tashlanadi. Tugallangan natijalardagi ballar o'zgarmaydi." confirmText="O'chirish" />
    </div>
  );
}
