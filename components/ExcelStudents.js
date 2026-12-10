'use client';
import { toast } from '@/components/Toaster';

const COLS = ['Ism-familiya', 'Sinf', 'Maktab', 'Telefon', 'Login', 'Parol'];
const KEYS = ['full_name', 'grade', 'school', 'phone', 'login', 'password'];
const HELP = [
  "1. Faqat \"O'quvchilar\" varag'ini to'ldiring, har qatorga bitta o'quvchi.",
  "2. Ism-familiya majburiy. Masalan: Aliyev Vali",
  '3. Sinf: 11-A, 11-B ko\'rinishida.',
  "4. Maktab va telefon ixtiyoriy. Masalan: 12-maktab, +998901234567",
  "5. Login va parolni bo'sh qoldirsangiz, tizim o'zi yaratadi.",
  "6. O'zingiz yozsangiz: login 3-40 ta lotin harfi, raqam, . _ - ; parol kamida 6 belgi.",
  '7. Sarlavha qatorini va ustunlar tartibini o\'zgartirmang. Bir faylda 200 tagacha o\'quvchi.',
];

async function excel() {
  return (await import('exceljs')).default;
}

async function template() {
  const wb = new (await excel()).Workbook();
  const ws = wb.addWorksheet("O'quvchilar");
  ws.columns = COLS.map((header, i) => ({ header, width: i ? 18 : 32, style: { numFmt: '@' } }));
  ws.getRow(1).font = { bold: true };
  const help = wb.addWorksheet("Ko'rsatma");
  help.getColumn(1).width = 90;
  HELP.forEach((t) => help.addRow([t]));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([await wb.xlsx.writeBuffer()]));
  a.download = 'mezon-oquvchilar-namuna.xlsx';
  a.click();
  URL.revokeObjectURL(a.href);
}

export default function ExcelStudents({ rows, onRows }) {
  const read = async (file) => {
    onRows([]);
    if (!file) return;
    try {
      const wb = new (await excel()).Workbook();
      await wb.xlsx.load(await file.arrayBuffer());
      const ws = wb.worksheets[0];
      if (String(ws.getCell('A1').text).trim() !== COLS[0]) return toast('Namuna fayldan foydalaning', 'error');
      const out = [];
      ws.eachRow((row, n) => {
        if (n === 1) return;
        const s = Object.fromEntries(KEYS.map((k, i) => [k, String(row.getCell(i + 1).text || '').trim()]));
        if (Object.values(s).some(Boolean)) out.push(s);
      });
      if (out.length > 200) return toast("200 tadan ko'p. Faylni bo'lib yuklang.", 'error');
      if (out.some((s) => !s.full_name)) return toast("Ism-familiyasi bo'sh qator bor", 'error');
      onRows(out);
    } catch {
      toast("Excel faylni o'qib bo'lmadi", 'error');
    }
  };

  return (
    <div className="space-y-3">
      <button type="button" className="btn btn-soft btn-sm" onClick={template}>Namunani yuklab olish</button>
      <ol className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">{HELP.map((t) => <li key={t}>{t}</li>)}</ol>
      <input type="file" accept=".xlsx" className="input" onChange={(e) => read(e.target.files?.[0])} />
      {rows.length > 0 && <p className="text-sm font-semibold text-emerald-700">{rows.length} ta o'quvchi topildi: {rows.slice(0, 3).map((s) => s.full_name).join(', ')}{rows.length > 3 ? '...' : ''}</p>}
    </div>
  );
}
