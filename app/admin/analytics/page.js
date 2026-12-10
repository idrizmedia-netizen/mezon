'use client';
import { useState } from 'react';
import { Empty, ErrorBox, PageHeader, PageLoader } from '@/components/ui';
import { useFetch } from '@/lib/client';

export default function AnalyticsPage() {
  const { data, error, loading, reload } = useFetch('/api/admin/analytics');
  const [dir, setDir] = useState('');
  if (loading) return <PageLoader />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  const dirs = [...new Set(data.results.map((r) => r.direction))].sort();
  const rows = data.results.filter((r) => !dir || r.direction === dir);

  const download = async () => {
    const ExcelJS = (await import('exceljs')).default;
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Natijalar');
    ws.columns = ['Ism-familiya', 'Sinf', "Yo'nalish", 'Ball', 'Boshqa oynaga o\'tish'].map((header, i) => ({ header, width: i === 0 || i === 2 ? 40 : 18 }));
    [...rows].sort((a, b) => b.score - a.score).forEach((r) => ws.addRow([r.name, r.grade, r.direction, r.score, r.switches]));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([await wb.xlsx.writeBuffer()]));
    a.download = 'mezon-yonalish-hisoboti.xlsx';
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Statistika" subtitle="Qiyin savollar, yo'nalishlar va nazorat" />
      <div className="card p-4">
        <h2 className="mb-2 font-extrabold">Eng qiyin savollar</h2>
        {!data.hard.length && <Empty icon="info" title="Hali ma'lumot yetarli emas" />}
        {data.hard.map((h) => (
          <div key={h.id} className="flex gap-3 border-t border-slate-100 py-2 text-sm">
            <b className="w-12 shrink-0 text-rose-600">{Math.round((h.wrong / h.total) * 100)}%</b>
            <div>
              <p>{h.q?.text || "(o'chirilgan yoki rasmli savol)"}</p>
              <p className="text-xs text-slate-500">{h.q?.subjects?.name} {h.q?.topic ? `, ${h.q.topic}` : ''} ({h.wrong}/{h.total} xato)</p>
            </div>
          </div>
        ))}
      </div>
      <div className="card p-4">
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <select className="input !w-auto" value={dir} onChange={(e) => setDir(e.target.value)} aria-label="Yo'nalish">
            <option value="">Barcha yo'nalishlar</option>
            {dirs.map((d) => <option key={d}>{d}</option>)}
          </select>
          <button className="btn btn-ghost" onClick={download} disabled={!rows.length}>Excel hisobot</button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead><tr>{["O'quvchi", 'Sinf', 'Ball', "Boshqa oynaga o'tish"].map((t) => <th key={t} className="th">{t}</th>)}</tr></thead>
            <tbody className="divide-y divide-slate-100">
              {rows.slice(0, 200).map((r) => (
                <tr key={r.id}><td className="td">{r.name}</td><td className="td">{r.grade}</td><td className="td">{r.score}</td><td className={`td ${r.switches ? 'font-bold text-amber-700' : ''}`}>{r.switches}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
