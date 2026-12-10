'use client';
import RichText, { QImage } from '@/components/RichText';
import { Empty, ErrorBox, PageHeader, PageLoader } from '@/components/ui';
import { toast } from '@/components/Toaster';
import { api, useFetch } from '@/lib/client';

export default function AppealsPage() {
  const { data, error, loading, reload } = useFetch('/api/admin/appeals');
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
                  {i === a.question.correct ? '✓ ' : '• '}{o.text}
                  {o.image && <QImage src={o.image} className="max-h-24" />}
                </div>
              ))}
            </div>
          ) : <p className="text-sm text-slate-400">Savol o'chirilgan.</p>}
          <button className="btn btn-primary btn-sm" onClick={() => done(a.id)}>Ko'rib chiqildi</button>
        </div>
      ))}
    </div>
  );
}
