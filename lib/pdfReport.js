// O'quvchilar PDF hisoboti: rangli diagrammalar va reyting jadvali.
// Brauzerda ishlaydi (jsPDF dinamik yuklanadi); shrift /fonts/ papkasidan olinadi.
import { levelOf } from './recommend';
import { MAX_TOTAL_TENTHS } from './dtm';

const C = {
  indigo: '#4f46e5', violet: '#7c3aed', ink: '#0f172a', text: '#334155', muted: '#94a3b8', line: '#e2e8f0', soft: '#f8fafc',
  emerald: '#10b981', teal: '#14b8a6', amber: '#f59e0b', orange: '#f97316', rose: '#f43f5e', sky: '#0ea5e9', white: '#ffffff',
};
const LEVEL_COLOR = { excellent: C.emerald, good: C.teal, average: C.amber, fair: C.orange, low: C.rose };
const LEVELS = [
  { key: 'excellent', label: "A'lo · 85%+" },
  { key: 'good', label: 'Yaxshi · 70–84%' },
  { key: 'average', label: "O'rta · 50–69%" },
  { key: 'fair', label: 'Qoniqarli · 30–49%' },
  { key: 'low', label: 'Past · 0–29%' },
];
const BUCKETS = [
  { label: '0–30', from: 0, to: 300 }, { label: '30–60', from: 300, to: 600 }, { label: '60–90', from: 600, to: 900 },
  { label: '90–120', from: 900, to: 1200 }, { label: '120–150', from: 1200, to: 1500 }, { label: '150–180', from: 1500, to: 1800 },
  { label: '180–189', from: 1800, to: 1891 },
];

// Shriftda yo'q belgilar (ʻ, tipografik tirnoqlar) oddiy apostrofga almashtiriladi
const T = (s) => String(s ?? '').replace(/[ʻʼ’‘`´]/g, "'");
const sc = (t) => (t === null || t === undefined ? '—' : (t / 10).toFixed(1));
const toneOfPct = (p) => (p >= 85 ? C.emerald : p >= 70 ? C.teal : p >= 50 ? C.amber : p >= 30 ? C.orange : C.rose);

function toBase64(buf) {
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return typeof btoa === 'function' ? btoa(bin) : Buffer.from(bin, 'binary').toString('base64');
}

async function defaultLoadFont(name) {
  const res = await fetch(`/fonts/${name}`);
  if (!res.ok) throw new Error('PDF shrifti yuklanmadi');
  return toBase64(await res.arrayBuffer());
}

/**
 * opts: { students, subjects, title, subtitle, org, subjectsNote, date }
 * loadFont(name) -> base64 (sinov uchun; brauzerda fetch ishlatiladi)
 */
export async function buildStudentsPdf(opts, loadFont = defaultLoadFont) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  doc.addFileToVFS('Roboto-Regular.ttf', await loadFont('Roboto-Regular.ttf'));
  doc.addFileToVFS('Roboto-Bold.ttf', await loadFont('Roboto-Bold.ttf'));
  doc.addFont('Roboto-Regular.ttf', 'Roboto', 'normal');
  doc.addFont('Roboto-Bold.ttf', 'Roboto', 'bold');

  const W = 210, H = 297, M = 14, CW = W - M * 2;
  const students = opts.students || [];
  const tested = students.filter((s) => s.best !== null && s.best !== undefined);
  const dateStr = opts.date || new Date().toLocaleDateString('uz-UZ', { timeZone: 'Asia/Tashkent', day: '2-digit', month: '2-digit', year: 'numeric' });

  // ---------- yordamchilar ----------
  const fill = (c) => doc.setFillColor(c);
  const stroke = (c) => doc.setDrawColor(c);
  const ink = (c) => doc.setTextColor(c);
  const font = (size, bold = false) => { doc.setFont('Roboto', bold ? 'bold' : 'normal'); doc.setFontSize(size); };
  const text = (s, x, y, o) => doc.text(T(s), x, y, o);
  const fit = (s, maxW) => {
    s = T(s);
    if (doc.getTextWidth(s) <= maxW) return s;
    while (s.length > 1 && doc.getTextWidth(s + '…') > maxW) s = s.slice(0, -1);
    return s + '…';
  };
  const opacity = (o) => doc.setGState(new doc.GState({ opacity: o }));
  const rrect = (x, y, w, h, r, c, style = 'F') => { fill(c); doc.roundedRect(x, y, w, h, r, r, style); };
  const poly = (pts, c) => {
    fill(c);
    const [x0, y0] = pts[0];
    doc.lines(pts.slice(1).map((p, i) => [p[0] - pts[i][0], p[1] - pts[i][1]]), x0, y0, [1, 1], 'F', true);
  };

  let page = 1;
  const footer = () => {
    stroke(C.line); doc.setLineWidth(0.2); doc.line(M, H - 12, W - M, H - 12);
    font(7.5); ink(C.muted);
    text(`Mezon · DTM mock test platformasi${opts.org ? ' · ' + opts.org : ''}`, M, H - 7.5);
    text(`${dateStr}  ·  ${page}-bet`, W - M, H - 7.5, { align: 'right' });
  };

  // ---------- sarlavha bandi ----------
  fill(C.indigo); doc.rect(0, 0, W, 40, 'F');
  fill(C.violet); opacity(0.55); doc.rect(W * 0.55, 0, W * 0.45, 40, 'F'); opacity(1);
  fill(C.white); opacity(0.10); doc.circle(W - 18, 6, 30, 'F'); doc.circle(W * 0.6, 44, 22, 'F'); opacity(1);
  rrect(M, 10, 15, 15, 4, C.white);
  font(15, true); ink(C.indigo); text('M', M + 7.5, 20.6, { align: 'center' });
  font(17, true); ink(C.white); text('Mezon', M + 19, 17.5);
  font(8); opacity(0.85); text('DTM mock test platformasi', M + 19, 22.5); opacity(1);
  font(19, true); text(opts.title || "O'quvchilar hisoboti", W - M, 18, { align: 'right' });
  font(9); ink('#e0e7ff'); text(opts.subtitle || '', W - M, 24.5, { align: 'right' });
  text(dateStr, W - M, 29.5, { align: 'right' });

  // ---------- KPI kartalar ----------
  const totals = tested.map((s) => s.best);
  const avgBest = totals.length ? Math.round(totals.reduce((a, b) => a + b, 0) / totals.length) : null;
  const kpis = [
    { label: "O'QUVCHILAR", value: String(students.length), hint: 'jami', color: C.indigo },
    { label: 'TEST TOPSHIRGAN', value: String(tested.length), hint: students.length ? `${Math.round((tested.length / students.length) * 100)}%` : '', color: C.sky },
    { label: "O'RTACHA BALL", value: avgBest === null ? '—' : sc(avgBest), hint: '189 dan', color: C.emerald },
    { label: 'ENG YUQORI', value: totals.length ? sc(Math.max(...totals)) : '—', hint: '189 dan', color: C.violet },
  ];
  const kw = (CW - 9) / 4;
  kpis.forEach((k, i) => {
    const x = M + i * (kw + 3), y = 47;
    rrect(x, y, kw, 24, 3, C.white); stroke(C.line); doc.setLineWidth(0.25); doc.roundedRect(x, y, kw, 24, 3, 3, 'S');
    rrect(x, y + 4, 1.4, 16, 0.7, k.color);
    font(6.8, true); ink(C.muted); text(k.label, x + 5, y + 7.5);
    font(19, true); ink(C.ink); text(k.value, x + 5, y + 17.5);
    font(7.5); ink(k.color); text(k.hint, x + kw - 4, y + 17.5, { align: 'right' });
  });

  const sectionTitle = (title, x, y, w) => {
    font(10.5, true); ink(C.ink); text(title, x, y);
    fill(C.indigo); doc.rect(x, y + 1.6, 9, 0.9, 'F');
    return y + 6;
  };
  const panel = (x, y, w, h) => { rrect(x, y, w, h, 3, C.white); stroke(C.line); doc.setLineWidth(0.25); doc.roundedRect(x, y, w, h, 3, 3, 'S'); };

  // ---------- Ball taqsimoti (ustunli diagramma) ----------
  const py = 77, ph = 62, lw = 108, rw = CW - lw - 4;
  panel(M, py, lw, ph);
  sectionTitle('Ball taqsimoti', M + 5, py + 8, lw);
  const hist = BUCKETS.map((b) => ({ label: b.label, n: totals.filter((t) => t >= b.from && t < b.to).length, mid: (b.from + b.to) / 2 }));
  const maxN = Math.max(1, ...hist.map((h) => h.n));
  const cx0 = M + 8, cy1 = py + ph - 11, chH = ph - 30, cw = lw - 16, bw = cw / hist.length;
  stroke(C.line); doc.setLineWidth(0.15);
  for (let g = 0; g <= 4; g++) {
    const gy = cy1 - (chH * g) / 4;
    doc.line(cx0, gy, cx0 + cw, gy);
    font(6.5); ink(C.muted); text(String(Math.round((maxN * g) / 4)), cx0 - 1.5, gy + 1, { align: 'right' });
  }
  hist.forEach((h, i) => {
    const bh = (chH * h.n) / maxN, bx = cx0 + i * bw + bw * 0.18;
    const col = toneOfPct((h.mid / MAX_TOTAL_TENTHS) * 100);
    if (h.n > 0) {
      rrect(bx, cy1 - bh, bw * 0.64, bh, 1.2, col);
      font(7.5, true); ink(C.ink); text(String(h.n), bx + bw * 0.32, cy1 - bh - 1.6, { align: 'center' });
    }
    font(6.8); ink(C.text); text(h.label, bx + bw * 0.32, cy1 + 4.5, { align: 'center' });
  });
  font(6.5); ink(C.muted); text("Eng yaxshi natija bo'yicha, ball oralig'i", M + 5, py + ph - 3);

  // ---------- Darajalar (donut) ----------
  const dx = M + lw + 4;
  panel(dx, py, rw, ph);
  sectionTitle('Darajalar', dx + 5, py + 8, rw);
  const counts = LEVELS.map((l) => ({ ...l, n: tested.filter((s) => levelOf(s.best).key === l.key).length }));
  const total = counts.reduce((a, c) => a + c.n, 0);
  const ox = dx + 19, oy = py + 36, R = 16;
  if (total === 0) {
    font(8); ink(C.muted); text("Ma'lumot yo'q", dx + rw / 2, py + 34, { align: 'center' });
  } else {
    let a0 = -Math.PI / 2;
    counts.forEach((c) => {
      if (!c.n) return;
      const a1 = a0 + (c.n / total) * Math.PI * 2;
      const steps = Math.max(2, Math.ceil(((a1 - a0) / (Math.PI * 2)) * 90));
      const pts = [[ox, oy]];
      for (let s = 0; s <= steps; s++) { const a = a0 + ((a1 - a0) * s) / steps; pts.push([ox + R * Math.cos(a), oy + R * Math.sin(a)]); }
      poly(pts, LEVEL_COLOR[c.key]);
      a0 = a1;
    });
    fill(C.white); doc.circle(ox, oy, R * 0.58, 'F');
    font(13, true); ink(C.ink); text(String(total), ox, oy + 1.6, { align: 'center' });
    font(6); ink(C.muted); text("o'quvchi", ox, oy + 5.4, { align: 'center' });
  }
  counts.forEach((c, i) => {
    const ly = py + 17 + i * 8.2, lx = dx + 38;
    rrect(lx, ly - 2.6, 3.4, 3.4, 1, LEVEL_COLOR[c.key]);
    font(7.2); ink(C.text); text(fit(c.label, rw - 54), lx + 5.2, ly);
    font(7.8, true); ink(C.ink); text(String(c.n), dx + rw - 5, ly, { align: 'right' });
  });

  // ---------- Gorizontal ustunlar: fanlar / maktablar ----------
  let y = py + ph + 6;
  const hbars = (title, rows, note) => {
    const rowH = 7.6, h = 12 + rows.length * rowH + (note ? 5 : 2);
    if (y + h > H - 16) { footer(); doc.addPage(); page += 1; y = 16; }
    panel(M, y, CW, h);
    sectionTitle(title, M + 5, y + 8, CW);
    rows.forEach((r, i) => {
      const ry = y + 17 + i * rowH, labW = 62, bx = M + 5 + labW, bwid = CW - labW - 44;
      font(8); ink(C.text); text(fit(r.label, labW - 3), M + 5, ry + 1.2);
      rrect(bx, ry - 2.6, bwid, 4.4, 2.2, '#eef2f7');
      const w = Math.max(2.2, (bwid * r.value) / r.max);
      rrect(bx, ry - 2.6, w, 4.4, 2.2, r.color);
      font(8, true); ink(C.ink); text(r.valueText, M + CW - 5, ry + 1.2, { align: 'right' });
      if (r.tag) { font(6.3); ink(C.muted); text(r.tag, M + CW - 21, ry + 1.2, { align: 'right' }); }
    });
    if (note) { font(6.5); ink(C.muted); text(note, M + 5, y + h - 2.6); }
    y += h + 5;
  };

  const subj = (opts.subjects || []).slice(0, 10);
  if (subj.length) {
    hbars(
      "Fanlar bo'yicha o'zlashtirish",
      subj.map((s) => ({ label: s.name, value: s.accuracy, max: 100, color: toneOfPct(s.accuracy), valueText: `${s.accuracy}%`, tag: s.kind === 'mandatory' ? 'majburiy' : 'asosiy' })),
      opts.subjectsNote || "To'g'ri javoblar ulushi (barcha tugallangan testlar bo'yicha)"
    );
  }

  const bySchool = {};
  for (const s of tested) {
    const k = s.school || '—';
    (bySchool[k] ||= { sum: 0, n: 0 });
    bySchool[k].sum += s.best; bySchool[k].n += 1;
  }
  const schoolRows = Object.entries(bySchool).map(([k, v]) => ({ k, avg: v.sum / v.n, n: v.n })).sort((a, b) => b.avg - a.avg).slice(0, 10);
  if (schoolRows.length >= 2) {
    hbars(
      "Maktablar bo'yicha o'rtacha ball",
      schoolRows.map((r) => ({ label: r.k, value: r.avg, max: MAX_TOTAL_TENTHS, color: toneOfPct((r.avg / MAX_TOTAL_TENTHS) * 100), valueText: sc(Math.round(r.avg)), tag: `${r.n} ta` })),
      "Har bir o'quvchining eng yaxshi natijasi o'rtachasi (189 balldan)"
    );
  }

  // ---------- Reyting jadvali ----------
  const cols = [
    { k: 'rank', x: M + 3, w: 10 }, { k: 'name', x: M + 14, w: 66 }, { k: 'cls', x: M + 82, w: 16 },
    { k: 'best', x: M + 100, w: 38 }, { k: 'last', x: M + 141, w: 13 }, { k: 'avg', x: M + 156, w: 13 }, { k: 'n', x: M + 171, w: 10 },
  ];
  const tableHead = () => {
    rrect(M, y, CW, 8, 2, C.indigo);
    font(7.2, true); ink(C.white);
    text('#', cols[0].x, y + 5.3); text("O'quvchi", cols[1].x, y + 5.3); text('Sinf', cols[2].x, y + 5.3);
    text('Eng yaxshi ball', cols[3].x, y + 5.3); text('Oxirgi', cols[4].x + cols[4].w, y + 5.3, { align: 'right' });
    text("O'rtacha", cols[5].x + cols[5].w, y + 5.3, { align: 'right' }); text('Test', cols[6].x + cols[6].w, y + 5.3, { align: 'right' });
    y += 9.5;
  };
  const sorted = [...students].sort((a, b) => (b.best ?? -1) - (a.best ?? -1) || a.full_name.localeCompare(b.full_name));
  if (y + 30 > H - 16) { footer(); doc.addPage(); page += 1; y = 16; }
  font(10.5, true); ink(C.ink); text('Reyting jadvali', M, y + 3); fill(C.indigo); doc.rect(M, y + 4.6, 9, 0.9, 'F'); y += 9;
  tableHead();
  const rowH = 9.2;
  let rank = 0;
  sorted.forEach((s, i) => {
    if (y + rowH > H - 16) { footer(); doc.addPage(); page += 1; y = 16; tableHead(); }
    const has = s.best !== null && s.best !== undefined;
    if (has) rank += 1;
    if (i % 2 === 0) { fill(C.soft); doc.rect(M, y - 1.6, CW, rowH, 'F'); }
    // o'rin
    if (has && rank <= 3) {
      const mc = ['#f59e0b', '#94a3b8', '#c2763b'][rank - 1];
      fill(mc); doc.circle(cols[0].x + 2.4, y + 2.4, 2.9, 'F');
      font(7.5, true); ink(C.white); text(String(rank), cols[0].x + 2.4, y + 3.3, { align: 'center' });
    } else { font(8); ink(C.muted); text(has ? String(rank) : '—', cols[0].x + 2.4, y + 3.3, { align: 'center' }); }
    font(8.6, true); ink(C.ink); text(fit(s.full_name, cols[1].w), cols[1].x, y + 2.2);
    font(6.6); ink(C.muted); text(fit([s.school, s.login].filter(Boolean).join(' · '), cols[1].w), cols[1].x, y + 5.6);
    font(8); ink(C.text); text(fit(s.grade || '—', cols[2].w), cols[2].x, y + 3.3);
    if (has) {
      const pct = (s.best / MAX_TOTAL_TENTHS) * 100, bwid = cols[3].w - 14;
      rrect(cols[3].x, y + 0.9, bwid, 3.2, 1.6, '#e8edf4');
      rrect(cols[3].x, y + 0.9, Math.max(1.8, (bwid * pct) / 100), 3.2, 1.6, toneOfPct(pct));
      font(8.2, true); ink(C.ink); text(sc(s.best), cols[3].x + cols[3].w, y + 3.3, { align: 'right' });
    } else { font(8); ink(C.muted); text('—', cols[3].x, y + 3.3); }
    font(8); ink(C.text);
    text(sc(s.last), cols[4].x + cols[4].w, y + 3.3, { align: 'right' });
    text(sc(s.avg), cols[5].x + cols[5].w, y + 3.3, { align: 'right' });
    text(String(s.finished || 0), cols[6].x + cols[6].w, y + 3.3, { align: 'right' });
    y += rowH;
  });
  footer();
  return doc;
}

export async function downloadStudentsPdf(opts, fileName = 'mezon-hisobot.pdf') {
  const doc = await buildStudentsPdf(opts);
  doc.save(fileName);
}
