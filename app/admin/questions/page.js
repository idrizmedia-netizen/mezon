'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Icon from '@/components/Icon';
import RichText, { QImage, RichInline } from '@/components/RichText';
import { Badge, ConfirmModal, Empty, ErrorBox, Modal, PageHeader, PageLoader, Spinner } from '@/components/ui';
import { toast } from '@/components/Toaster';
import { api, useFetch } from '@/lib/client';
import { uploadFiles } from '@/lib/supabase-browser';
import { buildTemplate, isValidQuestion, parseQuestionFile } from '@/lib/parser';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

export default function QuestionsPage() {
  const meta = useFetch('/api/admin/meta');
  const [subjectId, setSubjectId] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [list, setList] = useState(null);
  const [err, setErr] = useState('');
  const [sel, setSel] = useState(new Set());
  const [importOpen, setImportOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [confirmDel, setConfirmDel] = useState(false);
  const [dupe, setDupe] = useState(null); // { found }
  const [dupeBusy, setDupeBusy] = useState(false);
  const size = 20;

  const load = useCallback(async () => {
    try {
      const sp = new URLSearchParams({ page, size });
      if (subjectId) sp.set('subject_id', subjectId);
      if (q.trim()) sp.set('q', q.trim());
      setList(await api(`/api/admin/questions?${sp}`));
      setErr('');
    } catch (e) {
      setErr(e.message);
    }
  }, [page, subjectId, q]);

  useEffect(() => {
    const t = setTimeout(load, q ? 300 : 0);
    return () => clearTimeout(t);
  }, [load, q]);

  if (meta.loading) return <PageLoader />;
  if (meta.error) return <ErrorBox message={meta.error} onRetry={meta.reload} />;
  const subjects = meta.data.subjects;
  const label = (s) => `${s.name} (${s.kind === 'main' ? 'asosiy' : 'majburiy'})`;
  const pages = list ? Math.max(1, Math.ceil(list.total / size)) : 1;

  const toggle = (id) => setSel((p) => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const refresh = () => { meta.reload(); load(); };

  const findDupes = async () => {
    setDupeBusy(true);
    try {
      const r = await api('/api/admin/questions/dedupe', { method: 'POST', body: { apply: false } });
      if (r.found === 0) toast("Takroriy savollar topilmadi", 'success');
      else setDupe(r);
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setDupeBusy(false);
    }
  };
  const removeDupes = async () => {
    try {
      const r = await api('/api/admin/questions/dedupe', { method: 'POST', body: { apply: true } });
      toast(`${r.deleted} ta takroriy savol o'chirildi`, 'success');
      setDupe(null);
      refresh();
    } catch (e) {
      toast(e.message, 'error');
      setDupe(null);
    }
  };

  const remove = async () => {
    try {
      await api('/api/admin/questions', { method: 'DELETE', body: { ids: [...sel] } });
      toast("Savollar o'chirildi", 'success');
      setSel(new Set());
      setConfirmDel(false);
      refresh();
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Savollar bazasi" subtitle="Savollarni fayldan yuklang yoki qo'lda qo'shing">
        <button className="btn btn-ghost" onClick={findDupes} disabled={dupeBusy} title="Bir xil savollarni topib, bittasini qoldirib qolganini o'chiradi">{dupeBusy ? <Spinner className="!h-4 !w-4" /> : <Icon name="layers" size={16} />} Dublikatlarni tozalash</button>
        <button className="btn btn-ghost" onClick={() => setEditing({})}><Icon name="plus" size={16} /> Qo'lda qo'shish</button>
        <button className="btn btn-primary" onClick={() => setImportOpen(true)}><Icon name="upload" size={16} /> Fayldan yuklash</button>
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {subjects.filter((s) => s.active).map((s) => {
          const ok = s.questions >= s.need;
          return (
            <button key={s.id} onClick={() => { setSubjectId(String(s.id) === subjectId ? '' : String(s.id)); setPage(1); }} className={`card p-3 text-left transition hover:shadow-soft ${String(s.id) === subjectId ? 'ring-2 ring-indigo-400' : ''}`}>
              <p className="truncate text-sm font-bold text-slate-800">{s.name}</p>
              <p className="text-[11px] text-slate-400">{s.kind === 'main' ? 'Asosiy' : 'Majburiy'}</p>
              <p className={`mt-1 text-lg font-extrabold ${ok ? 'text-emerald-600' : 'text-amber-600'}`}>{s.questions} <span className="text-xs font-semibold text-slate-400">/ kamida {s.need}</span></p>
            </button>
          );
        })}
      </div>

      <div className="card flex flex-wrap items-center gap-3 p-3">
        <select className="input !w-auto min-w-[200px] flex-1 sm:flex-none" value={subjectId} onChange={(e) => { setSubjectId(e.target.value); setPage(1); }}>
          <option value="">Barcha fanlar</option>
          {subjects.map((s) => <option key={s.id} value={s.id}>{label(s)}</option>)}
        </select>
        <div className="relative min-w-[200px] flex-1">
          <Icon name="search" size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input className="input !pl-10" placeholder="Savol matnidan qidirish..." value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
        </div>
        {sel.size > 0 && <button className="btn btn-danger btn-sm" onClick={() => setConfirmDel(true)}><Icon name="trash" size={14} /> {sel.size} tasini o'chirish</button>}
      </div>

      {err ? <ErrorBox message={err} onRetry={load} /> : !list ? <PageLoader /> : list.rows.length === 0 ? (
        <div className="card"><Empty icon="file" title="Savollar yo'q" text="'Fayldan yuklash' orqali Word, Excel yoki matn faylidan savollarni qo'shing." /></div>
      ) : (
        <div className="card divide-y divide-slate-100">
          {list.rows.map((r) => (
            <div key={r.id} className="flex gap-3 px-4 py-4">
              <input type="checkbox" className="mt-1" checked={sel.has(r.id)} onChange={() => toggle(r.id)} aria-label="Tanlash" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="indigo">{r.subjects?.name}</Badge>
                  {r.topic && <Badge tone="slate">{r.topic}</Badge>}
                  {!r.active && <Badge tone="rose">Nofaol</Badge>}
                </div>
                <RichText text={r.text} className="text-sm font-medium text-slate-800" />
                {r.images.length > 0 && <div className="flex flex-wrap gap-2">{r.images.map((u) => <QImage key={u} src={u} className="max-h-28" />)}</div>}
                <ul className="grid gap-1 sm:grid-cols-2">
                  {r.options.map((o, i) => (
                    <li key={i} className={`flex items-start gap-1.5 rounded-lg px-2.5 py-1.5 text-xs ${i === r.correct ? 'bg-emerald-50 font-semibold text-emerald-800' : 'bg-slate-50 text-slate-600'}`}>
                      <b>{LETTERS[i]})</b>
                      <span className="min-w-0 break-words"><RichInline text={o.text} />{o.image && <QImage src={o.image} className="mt-1 max-h-16" />}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button className="btn btn-ghost btn-sm h-fit" onClick={() => setEditing(r)} aria-label="Tahrirlash"><Icon name="edit" size={14} /></button>
            </div>
          ))}
        </div>
      )}

      {list && list.total > size && (
        <div className="flex items-center justify-center gap-3">
          <button className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}><Icon name="left" size={14} /></button>
          <span className="text-sm font-semibold text-slate-600">{page} / {pages} <span className="text-slate-400">({list.total} ta)</span></span>
          <button className="btn btn-ghost btn-sm" disabled={page >= pages} onClick={() => setPage(page + 1)}><Icon name="right" size={14} /></button>
        </div>
      )}

      <ImportModal open={importOpen} onClose={() => setImportOpen(false)} subjects={subjects} defaultSubject={subjectId} onDone={() => { setImportOpen(false); refresh(); }} label={label} />
      <EditModal item={editing} onClose={() => setEditing(null)} subjects={subjects} defaultSubject={subjectId} onDone={() => { setEditing(null); refresh(); }} label={label} />
      <ConfirmModal open={!!dupe} onClose={() => setDupe(null)} onConfirm={removeDupes} danger title="Takroriy savollarni o'chirish" text={`${dupe?.found || 0} ta takroriy savol topildi (bir fanda matni va variantlari bir xil). Eng eskisi qoladi, qolganlari o'chiriladi. Avval o'quvchilar topshirgan natijalar saqlanadi.`} confirmText="O'chirish" />
      <ConfirmModal open={confirmDel} onClose={() => setConfirmDel(false)} onConfirm={remove} danger title="Savollarni o'chirish" text={`${sel.size} ta savol o'chiriladi. Oldingi test natijalari saqlanib qoladi.`} confirmText="O'chirish" />
    </div>
  );
}

// ------------------------------------------------------------------ Fayldan yuklash
function ImportModal({ open, onClose, subjects, defaultSubject, onDone, label }) {
  const [subject, setSubject] = useState('');
  const [parsed, setParsed] = useState(null);
  const [parsing, setParsing] = useState(false);
  const [progress, setProgress] = useState(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);

  useEffect(() => {
    if (open) { setSubject(defaultSubject || ''); setParsed(null); setProgress(null); }
  }, [open, defaultSubject]);

  const onFile = async (f) => {
    if (!f) return;
    setParsing(true);
    setParsed(null);
    try {
      const r = await parseQuestionFile(f);
      setParsed({ ...r, name: f.name });
      if (!r.questions.length) toast('Fayldan savol topilmadi. Namunaviy formatni tekshiring.', 'error');
    } catch (e) {
      toast(e.message || "Faylni o'qib bo'lmadi", 'error');
    } finally {
      setParsing(false);
    }
  };

  const valid = parsed ? parsed.questions.filter(isValidQuestion) : [];
  const invalid = parsed ? parsed.questions.length - valid.length : 0;

  const submit = async () => {
    if (!subject) return toast('Fanni tanlang', 'error');
    if (!valid.length) return toast("Yuklash uchun yaroqli savol yo'q", 'error');
    setBusy(true);
    try {
      // 1) Barcha rasmlarni Storage'ga yuklash
      const files = [];
      const refs = [];
      valid.forEach((qq, qi) => {
        qq.images.forEach((im, k) => { files.push(im); refs.push({ qi, kind: 'q', k }); });
        qq.options.forEach((o, oi) => { if (o.image) { files.push(o.image); refs.push({ qi, kind: 'o', k: oi }); } });
      });
      const urls = files.length ? await uploadFiles(files, (d, t) => setProgress(`Rasmlar yuklanmoqda: ${d}/${t}`)) : [];
      const items = valid.map((qq) => ({ text: qq.text, topic: qq.topic, explanation: qq.explanation, correct: qq.correct, images: [], options: qq.options.map((o) => ({ text: o.text, image: null })) }));
      refs.forEach((r, n) => {
        if (r.kind === 'q') items[r.qi].images.push(urls[n]);
        else items[r.qi].options[r.k].image = urls[n];
      });
      // 2) Savollarni 50 tadan yuborish
      let inserted = 0;
      for (let i = 0; i < items.length; i += 50) {
        setProgress(`Savollar saqlanmoqda: ${Math.min(i + 50, items.length)}/${items.length}`);
        const r = await api('/api/admin/questions', { method: 'POST', body: { subject_id: Number(subject), items: items.slice(i, i + 50) } });
        inserted += r.inserted;
      }
      toast(`${inserted} ta savol yuklandi`, 'success');
      onDone();
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  const template = async () => {
    const blob = await buildTemplate();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'mezon-savollar-namuna.xlsx';
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <Modal
      open={open}
      onClose={busy ? () => {} : onClose}
      wide
      title="Savollarni fayldan yuklash"
      footer={<>
        <button className="btn btn-ghost" onClick={onClose} disabled={busy}>Bekor qilish</button>
        <button className="btn btn-primary" onClick={submit} disabled={busy || !valid.length}>
          {busy ? <Spinner className="!h-4 !w-4 !border-white/40 !border-t-white" /> : <Icon name="upload" size={16} />} {valid.length ? `${valid.length} ta savolni yuklash` : 'Yuklash'}
        </button>
      </>}
    >
      <div className="space-y-4">
        <div>
          <label className="label">Qaysi fanga yuklanadi? *</label>
          <select className="input" value={subject} onChange={(e) => setSubject(e.target.value)}>
            <option value="">Tanlang...</option>
            {subjects.map((s) => <option key={s.id} value={s.id}>{label(s)}</option>)}
          </select>
        </div>

        <div>
          <label className="label">Fayl (.docx, .xlsx yoki .txt)</label>
          <input ref={fileRef} type="file" accept=".docx,.xlsx,.txt" className="input file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:font-semibold file:text-indigo-700" onChange={(e) => onFile(e.target.files?.[0])} />
        </div>

        <details className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600">
          <summary className="cursor-pointer font-semibold text-slate-700">Fayl formati qanday bo'lishi kerak?</summary>
          <div className="mt-2 space-y-2 text-xs leading-relaxed">
            <p><b>Word (.docx) / matn:</b> har bir savol raqam bilan boshlanadi, variantlar A) B) C) D) bilan, to'g'ri javob <code>Javob: B</code> qatorida (yoki to'g'ri variant qalin yoziladi).</p>
            <pre className="overflow-x-auto rounded-lg bg-white p-2 text-[11px]">{`1. Uchburchakning burchaklari yig'indisi necha gradus?
A) 90
B) 180
C) 270
D) 360
Javob: B
Izoh: Har qanday uchburchakda 180°.
Mavzu: Geometriya`}</pre>
            <p><b>Chizmalar:</b> rasmni savol matni yoniga (Word'da PNG/JPG) qo'ying — u avtomatik yuklanadi va test vaqtida ko'rsatiladi. Variant ichidagi rasm ham qo'llab-quvvatlanadi. Daraja: <code>x^{'{2}'}</code>, indeks: <code>H_{'{2}'}O</code>.</p>
            <p><b>Excel (.xlsx):</b> ustunlar — Savol, A, B, C, D, To'g'ri javob, Izoh, Mavzu. Rasmni tegishli katakka joylashtiring.</p>
            <button type="button" className="btn btn-soft btn-sm" onClick={template}><Icon name="download" size={14} /> Excel namunasini yuklab olish</button>
          </div>
        </details>

        {parsing && <div className="flex items-center gap-2 text-sm text-slate-500"><Spinner /> Fayl o'qilmoqda...</div>}

        {parsed && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <Badge tone="emerald">Yaroqli: {valid.length}</Badge>
              {invalid > 0 && <Badge tone="rose">Xatolik bor: {invalid} (yuklanmaydi)</Badge>}
              <Badge tone="slate">{parsed.name}</Badge>
            </div>
            {parsed.warnings.map((w, i) => (
              <p key={i} className="flex items-start gap-2 rounded-lg bg-amber-50 p-2.5 text-xs text-amber-900"><Icon name="alert" size={14} className="mt-0.5 shrink-0" />{w}</p>
            ))}
            <ul className="max-h-72 space-y-2 overflow-y-auto rounded-xl border border-slate-100 p-2">
              {parsed.questions.slice(0, 60).map((qq, i) => {
                const bad = !isValidQuestion(qq);
                return (
                  <li key={i} className={`rounded-lg p-2.5 text-xs ${bad ? 'bg-rose-50' : 'bg-slate-50'}`}>
                    <p className="font-semibold text-slate-800"><span className="text-slate-400">{i + 1}.</span> {qq.text || '(rasmli savol)'}</p>
                    {qq.images.length > 0 && <p className="mt-0.5 flex items-center gap-1 text-indigo-600"><Icon name="image" size={12} /> {qq.images.length} ta rasm</p>}
                    <p className="mt-1 text-slate-500">{qq.options.map((o, k) => `${LETTERS[k]}) ${o.text || '[rasm]'}`).join('  ')}</p>
                    {qq.correct !== null && <p className="mt-0.5 font-semibold text-emerald-700">To'g'ri: {LETTERS[qq.correct]}</p>}
                    {qq.warnings?.map((w) => <p key={w} className="font-semibold text-rose-600">⚠ {w}</p>)}
                  </li>
                );
              })}
              {parsed.questions.length > 60 && <li className="p-2 text-center text-xs text-slate-400">... va yana {parsed.questions.length - 60} ta savol</li>}
            </ul>
          </div>
        )}
        {progress && <p className="flex items-center gap-2 text-sm font-semibold text-indigo-700"><Spinner className="!h-4 !w-4" /> {progress}</p>}
      </div>
    </Modal>
  );
}

// ------------------------------------------------------------------ Qo'lda qo'shish / tahrirlash
function EditModal({ item, onClose, subjects, defaultSubject, onDone, label }) {
  const blank = { subject_id: '', text: '', images: [], options: [{ text: '', image: null }, { text: '', image: null }, { text: '', image: null }, { text: '', image: null }], correct: 0, explanation: '', topic: '' };
  const [f, setF] = useState(blank);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!item) return;
    if (item.id) setF({ ...blank, ...item, subject_id: String(item.subject_id), explanation: item.explanation || '', topic: item.topic || '' });
    else setF({ ...blank, subject_id: defaultSubject || '' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item]);

  const upload = async (files, apply) => {
    if (!files?.length) return;
    setBusy(true);
    try {
      const list = [...files].map((x) => ({ blob: x, name: x.name, type: x.type }));
      apply(await uploadFiles(list));
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const setOpt = (i, patch) => setF((p) => ({ ...p, options: p.options.map((o, k) => (k === i ? { ...o, ...patch } : o)) }));

  const save = async () => {
    if (!f.subject_id) return toast('Fanni tanlang', 'error');
    setBusy(true);
    try {
      const body = { id: item.id, subject_id: Number(f.subject_id), text: f.text, images: f.images, options: f.options, correct: f.correct, explanation: f.explanation, topic: f.topic };
      const r = await api('/api/admin/questions', { method: item.id ? 'PATCH' : 'POST', body });
      toast(r.skipped ? "Saqlandi. Variantlar o'zgargani uchun ballar qayta hisoblanmadi." : r.regraded ? `Saqlandi. ${r.regraded} ta test bali yangilandi.` : 'Saqlandi', 'success');
      onDone();
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={!!item}
      onClose={onClose}
      wide
      title={item?.id ? 'Savolni tahrirlash' : "Yangi savol"}
      footer={<>
        <button className="btn btn-ghost" onClick={onClose}>Bekor qilish</button>
        <button className="btn btn-primary" onClick={save} disabled={busy}>{busy && <Spinner className="!h-4 !w-4 !border-white/40 !border-t-white" />} Saqlash</button>
      </>}
    >
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label">Fan *</label>
            <select className="input" value={f.subject_id} onChange={(e) => setF({ ...f, subject_id: e.target.value })}>
              <option value="">Tanlang...</option>
              {subjects.map((s) => <option key={s.id} value={s.id}>{label(s)}</option>)}
            </select>
          </div>
          <div><label className="label">Mavzu</label><input className="input" value={f.topic} onChange={(e) => setF({ ...f, topic: e.target.value })} placeholder="Masalan: Kvadrat tenglamalar" /></div>
        </div>

        <div>
          <label className="label">Savol matni</label>
          <textarea className="input min-h-[90px]" value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} />
          <p className="mt-1 text-[11px] leading-snug text-slate-400">Formula: <code>$\frac{'{a+b}{2}'}$</code>, <code>$x^2+\sqrt{'{y}'}$</code>, <code>$\sin\alpha\le 1$</code> — dollar belgilari orasiga yozing. Oddiy daraja: <code>x^{'{2}'}</code>, indeks: <code>H_{'{2}'}O</code>.</p>
          {/[$]|\^\{|_\{/.test(f.text) && <div className="mt-2 rounded-lg border border-indigo-100 bg-indigo-50/50 p-2.5 text-sm"><p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-indigo-400">Ko'rinishi</p><RichText text={f.text} /></div>}
        </div>

        <div>
          <label className="label">Chizma / rasm</label>
          <div className="flex flex-wrap items-center gap-2">
            {f.images.map((u) => (
              <div key={u} className="relative">
                <QImage src={u} className="h-20" />
                <button type="button" className="absolute -right-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full bg-rose-600 text-white" onClick={() => setF({ ...f, images: f.images.filter((x) => x !== u) })} aria-label="Rasmni olib tashlash"><Icon name="x" size={12} /></button>
              </div>
            ))}
            <label className="btn btn-soft btn-sm cursor-pointer">
              <Icon name="image" size={14} /> Rasm qo'shish
              <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple className="hidden" onChange={(e) => upload(e.target.files, (urls) => setF((p) => ({ ...p, images: [...p.images, ...urls] })))} />
            </label>
          </div>
        </div>

        <div>
          <label className="label">Variantlar (to'g'ri javobni belgilang)</label>
          <div className="space-y-2">
            {f.options.map((o, i) => (
              <div key={i} className="flex items-start gap-2">
                <button type="button" onClick={() => setF({ ...f, correct: i })} className={`mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-lg text-sm font-extrabold ${f.correct === i ? 'bg-emerald-500 text-white' : 'bg-slate-100 text-slate-500'}`} aria-label={`${LETTERS[i]} to'g'ri javob`}>{LETTERS[i]}</button>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <input className="input" value={o.text} onChange={(e) => setOpt(i, { text: e.target.value })} placeholder={`${LETTERS[i]} variant`} />
                  {/[$]|\^\{|_\{/.test(o.text) && <span className="ml-1 shrink-0 rounded bg-indigo-50 px-2 py-1 text-sm"><RichInline text={o.text} /></span>}
                  <div className="flex items-center gap-2">
                    {o.image && <><QImage src={o.image} className="h-12" /><button type="button" className="text-xs font-semibold text-rose-600" onClick={() => setOpt(i, { image: null })}>olib tashlash</button></>}
                    <label className="cursor-pointer text-xs font-semibold text-indigo-600 hover:underline">
                      {o.image ? 'almashtirish' : '+ rasm'}
                      <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" onChange={(e) => upload(e.target.files, ([u]) => setOpt(i, { image: u }))} />
                    </label>
                  </div>
                </div>
                {f.options.length > 2 && <button type="button" className="mt-1 rounded-lg p-2 text-slate-400 hover:bg-slate-100" onClick={() => setF((p) => ({ ...p, options: p.options.filter((_, k) => k !== i), correct: p.correct === i ? 0 : p.correct > i ? p.correct - 1 : p.correct }))} aria-label="Variantni o'chirish"><Icon name="trash" size={14} /></button>}
              </div>
            ))}
          </div>
          {f.options.length < 6 && <button type="button" className="btn btn-ghost btn-sm mt-2" onClick={() => setF({ ...f, options: [...f.options, { text: '', image: null }] })}><Icon name="plus" size={14} /> Variant qo'shish</button>}
        </div>

        <div><label className="label">Izoh (yechim)</label><textarea className="input min-h-[60px]" value={f.explanation} onChange={(e) => setF({ ...f, explanation: e.target.value })} /></div>
      </div>
    </Modal>
  );
}
