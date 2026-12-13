// Savollar faylini (Word .docx, Excel .xlsx, matn .txt) tahlil qiladi.
// Brauzerda ishlaydi: fayl serverga yuborilmaydi, rasmlar to'g'ridan-to'g'ri Storage'ga yuklanadi.

const LETTER_IDX = { A: 0, B: 1, C: 2, D: 3, E: 4, F: 5 };
// Kirill harflari: ko'rinishi o'xshash lotin harflariga keltiriladi
const LOOKALIKE = { 'А': 'A', 'В': 'B', 'С': 'C', 'Е': 'E', 'Б': 'B', 'Г': 'D', 'Д': 'D', 'а': 'A', 'в': 'B', 'с': 'C', 'е': 'E', 'б': 'B', 'г': 'D', 'д': 'D' };

const OPTION_RE = /^\s*([*+#✓✔=]?)\s*\(?\s*([A-Fa-fА-ЕЁа-её])\s*[).:]\s*(.*)$/s;
const QUESTION_RE = /^\s*(?:(?:savol|question|вопрос)\s*)?[№#]?\s*(\d{1,4})\s*[.):]\s+(.*)$/is;
const ANSWER_RE = /^(?:togri\s+|to'g'ri\s+|правильный\s+)?(?:javob|answer|ответ|kalit|key)\s*[:=\-–—]?\s*\(?([a-fа-е])\)?\s*[.)]?\s*$/i;
const EXPL_RE = /^(?:izoh|tushuntirish|explanation|пояснение|изох)\s*[:\-–—]\s*(.*)$/i;
const TOPIC_RE = /^(?:mavzu|topic|тема)\s*[:\-–—]\s*(.*)$/i;

const stripApos = (s) => s.replace(/[’‘`ʻʼ´']/g, '');

const CYR_SEQ = { 'А': 0, 'Б': 1, 'В': 2, 'Г': 3, 'Д': 4, 'Е': 5 };

function normLetter(ch) {
  return LOOKALIKE[ch] || ch.toUpperCase();
}

function letterToIndex(letter, labels) {
  const up = letter.toUpperCase();
  // 1) variant belgisi bilan aynan bir xil
  let i = labels.findIndex((l) => l.toUpperCase() === up);
  if (i >= 0) return i;
  // 2) kirill ketma-ketligi: А Б В Г
  if (CYR_SEQ[up] !== undefined) return CYR_SEQ[up];
  // 3) ko'rinishi o'xshash harflar (masalan, kirillcha "С")
  const L = normLetter(letter);
  i = labels.findIndex((l) => normLetter(l) === L);
  if (i >= 0) return i;
  return LETTER_IDX[L] ?? -1;
}

/**
 * lines: [{ text, images: [{blob,type,name}], bold }]
 * Qaytaradi: { questions, warnings }
 */
export function parseLines(lines) {
  const questions = [];
  let cur = null;
  let lastOpt = null;
  let ctx = 'q'; // q | opt | expl

  const finish = () => {
    if (!cur) return;
    cur.warnings = [];
    if (cur.options.length < 2) cur.warnings.push('Variantlar topilmadi');
    if (cur.correct === null || cur.correct < 0) {
      const bolds = cur.options.map((o, i) => (o._bold ? i : -1)).filter((i) => i >= 0);
      if (bolds.length === 1 && bolds.length < cur.options.length) cur.correct = bolds[0];
    }
    if (cur.correct === null || cur.correct < 0 || cur.correct >= cur.options.length) {
      cur.correct = null;
      cur.warnings.push("To'g'ri javob topilmadi");
    }
    if (!cur.text && cur.images.length === 0) cur.warnings.push('Savol matni bo\'sh');
    cur.options.forEach((o) => delete o._bold);
    questions.push(cur);
    cur = null;
    lastOpt = null;
  };

  const startQuestion = (text, images) => {
    finish();
    cur = { text: text.trim(), images: [...images], options: [], labels: [], correct: null, explanation: '', topic: '', warnings: [] };
    ctx = 'q';
  };

  const addOption = (mark, letter, text, images, bold) => {
    if (!cur) return;
    const opt = { text: text.trim(), image: images[0] || null, _bold: !!bold };
    cur.options.push(opt);
    cur.labels.push(letter);
    lastOpt = opt;
    ctx = 'opt';
    if (mark) cur.correct = cur.options.length - 1;
  };

  for (const raw of lines) {
    let text = (raw.text || '').replace(/\s+/g, ' ').trim();
    const images = raw.images || [];
    if (!text && images.length === 0) continue;

    // Bir qatordagi bir nechta variant: "A) 1  B) 2  C) 3  D) 4"
    if (cur && OPTION_RE.test(text) && /\s[B-Db-dБВГ][).]\s/.test(text)) {
      const parts = text.split(/\s+(?=[*+#✓✔=]?\s*\(?[A-FА-ЕB-Db-dБВГ][).]\s)/);
      if (parts.length > 1) {
        parts.forEach((p, i) => {
          const m = OPTION_RE.exec(p);
          if (m) addOption(m[1], m[2], m[3], i === parts.length - 1 ? images : [], raw.bold);
        });
        continue;
      }
    }

    const nt = stripApos(text);
    const ans = ANSWER_RE.exec(nt.toLowerCase()) || ANSWER_RE.exec(nt);
    if (cur && ans) {
      cur.correct = letterToIndex(ans[1], cur.labels);
      continue;
    }
    const ex = EXPL_RE.exec(text);
    if (cur && ex) {
      cur.explanation = ex[1].trim();
      ctx = 'expl';
      continue;
    }
    const tp = TOPIC_RE.exec(text);
    if (cur && tp) {
      cur.topic = tp[1].trim();
      continue;
    }

    const qm = QUESTION_RE.exec(text);
    if (qm) {
      startQuestion(qm[2], images);
      continue;
    }

    const om = OPTION_RE.exec(text);
    if (cur && om) {
      addOption(om[1], om[2], om[3], images, raw.bold);
      continue;
    }

    // Davomi qator
    if (!cur) continue;
    if (ctx === 'opt' && lastOpt) {
      if (text) lastOpt.text = `${lastOpt.text} ${text}`.trim();
      if (images.length && !lastOpt.image) lastOpt.image = images[0];
    } else if (ctx === 'expl') {
      cur.explanation = `${cur.explanation} ${text}`.trim();
    } else {
      if (text) cur.text = `${cur.text}\n${text}`.trim();
      cur.images.push(...images);
    }
  }
  finish();

  questions.forEach((q) => delete q.labels);
  return { questions, warnings: [] };
}

// ---------------------------------------------------------------------------
// Word (.docx)
// ---------------------------------------------------------------------------

function decodeEntities(s) {
  return s
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');
}

function b64ToBlob(b64, type) {
  const bin = atob(b64);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type });
}

const EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp' };

export function htmlToLines(html, images) {
  const out = [];
  let depth = 0;
  let buf = '';
  let marker = null;
  const flush = () => {
    if (buf.replace(/<[^>]*>/g, '').trim() !== '' || /<img\b/i.test(buf)) {
      out.push({ html: buf, marker });
      marker = null;
    }
    buf = '';
  };

  const parts = html.split(/(<\/?(?:ol|ul|li|p|h[1-6]|tr|td|th|table|br)\b[^>]*>)/gi);
  for (const part of parts) {
    const m = /^<(\/?)(ol|ul|li|p|h[1-6]|tr|td|th|table|br)\b/i.exec(part);
    if (!m) {
      buf += part;
      continue;
    }
    const closing = m[1] === '/';
    const tag = m[2].toLowerCase();
    if (tag === 'ol' || tag === 'ul') {
      flush();
      depth = Math.max(0, depth + (closing ? -1 : 1));
      continue;
    }
    if (tag === 'li') {
      flush();
      if (!closing) marker = depth >= 2 ? 'O' : 'Q';
      continue;
    }
    flush();
  }
  flush();

  let qn = 0;
  let on = 0;
  return out
    .map((l) => {
      let h = l.html;
      // rasm belgilari
      const imgs = [];
      h = h.replace(/<img[^>]*src="img:(\d+)"[^>]*>/gi, (_, i) => {
        const im = images[Number(i)];
        if (im) imgs.push(im);
        return '';
      });
      // qalin (bold) ulushi
      const plain = decodeEntities(h.replace(/<[^>]*>/g, '')).trim();
      let boldLen = 0;
      h.replace(/<(strong|b)>([\s\S]*?)<\/\1>/gi, (_, __, inner) => {
        boldLen += inner.replace(/<[^>]*>/g, '').length;
        return '';
      });
      const bold = plain.length > 0 && boldLen / plain.length > 0.6;
      // daraja / indeks
      h = h
        .replace(/<sup>([\s\S]*?)<\/sup>/gi, (_, t) => `^{${t.replace(/<[^>]*>/g, '')}}`)
        .replace(/<sub>([\s\S]*?)<\/sub>/gi, (_, t) => `_{${t.replace(/<[^>]*>/g, '')}}`);
      let text = decodeEntities(h.replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').trim();

      if (l.marker === 'Q') {
        qn += 1;
        on = 0;
        if (!QUESTION_RE.test(text)) text = `${qn}. ${text}`;
      } else if (l.marker === 'O') {
        on += 1;
        if (!OPTION_RE.test(text)) text = `${String.fromCharCode(64 + on)}) ${text}`;
      }
      return { text, images: imgs, bold };
    })
    .filter((l) => l.text || l.images.length);
}

export async function parseDocx(file) {
  const mammoth = (await import('mammoth/mammoth.browser')).default || (await import('mammoth/mammoth.browser'));
  let buf = await file.arrayBuffer();
  const images = [];
  const skipped = { n: 0 };

  // Word tenglamalarini (OMML) `$LaTeX$` matniga aylantiramiz — saytda chiroyli formula bo'lib ko'rinadi
  let mathCount = 0;
  let mathFailed = 0;
  try {
    const { convertDocxMath } = await import('./omml');
    const r = await convertDocxMath(buf);
    buf = r.buffer;
    mathCount = r.count;
    mathFailed = r.failed;
  } catch (e) {
    console.warn('[docx math]', e);
    mathFailed = 1;
  }

  const result = await mammoth.convertToHtml(
    { arrayBuffer: buf },
    {
      convertImage: mammoth.images.imgElement(async (image) => {
        const type = image.contentType;
        const idx = images.length;
        if (!EXT[type]) {
          images.push(null);
          skipped.n += 1;
          return { src: `img:${idx}` };
        }
        const b64 = await image.read('base64');
        images.push({ blob: b64ToBlob(b64, type), type, name: `img-${idx + 1}.${EXT[type]}` });
        return { src: `img:${idx}` };
      }),
    }
  );

  const lines = htmlToLines(result.value, images);
  const parsed = parseLines(lines);
  if (skipped.n) parsed.warnings.push(`${skipped.n} ta rasm formati (EMF/WMF) qo'llab-quvvatlanmaydi — o'tkazib yuborildi. Rasmlarni Word'da PNG/JPG qilib qo'ying.`);
  if (mathCount) parsed.warnings.push(`${mathCount} ta Word formulasi o'qildi va formula ko'rinishida saqlanadi (natijani tekshirib chiqing).`);
  if (mathFailed) parsed.warnings.push("Ba'zi formulalarni o'qib bo'lmadi — ularni qo'lda $...$ ichida yozing yoki rasm (PNG) qiling.");
  return parsed;
}

// ---------------------------------------------------------------------------
// Excel (.xlsx)
// ---------------------------------------------------------------------------

function cellText(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'object') {
    if (Array.isArray(v.richText)) return v.richText.map((r) => r.text).join('');
    if (v.text !== undefined) return String(v.text);
    if (v.result !== undefined) return String(v.result);
    if (v instanceof Date) return v.toISOString();
    return '';
  }
  return String(v);
}

const HEADERS = {
  text: /^(savol|question|вопрос|savol matni|test)$/i,
  A: /^(a|a\)|a variant|variant a|а)$/i,
  B: /^(b|b\)|b variant|variant b|б)$/i,
  C: /^(c|c\)|c variant|variant c|в|с)$/i,
  D: /^(d|d\)|d variant|variant d|г|д)$/i,
  E: /^(e|e\)|e variant|variant e)$/i,
  correct: /^(javob|to'?g'?ri javob|togri javob|answer|correct|ответ|kalit|key)$/i,
  explanation: /^(izoh|tushuntirish|explanation|sharh)$/i,
  topic: /^(mavzu|topic|тема)$/i,
};

export async function parseXlsx(file) {
  const ExcelJS = (await import('exceljs')).default || (await import('exceljs'));
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await file.arrayBuffer());
  const ws = wb.worksheets[0];
  if (!ws) return { questions: [], warnings: ['Excel faylida varaq topilmadi'] };

  // Sarlavha qatori va ustunlarni aniqlash
  let headerRow = 0;
  const col = {};
  ws.eachRow({ includeEmpty: false }, (row, rn) => {
    if (headerRow) return;
    const found = {};
    row.eachCell({ includeEmpty: false }, (cell, cn) => {
      const t = stripApos(cellText(cell.value).trim()).replace(/^'+|'+$/g, '');
      for (const [k, re] of Object.entries(HEADERS)) {
        if (re.test(cellText(cell.value).trim()) || re.test(t)) if (!found[k]) found[k] = cn;
      }
    });
    if (found.text) {
      headerRow = rn;
      Object.assign(col, found);
    }
  });
  if (!headerRow) {
    Object.assign(col, { text: 1, A: 2, B: 3, C: 4, D: 5, correct: 6, explanation: 7, topic: 8 });
  }

  // Rasmlar: katak joylashuvi bo'yicha
  const imgByCell = {};
  let skippedImgs = 0;
  try {
    for (const im of ws.getImages()) {
      const media = wb.getImage(im.imageId);
      if (!media) continue;
      const ext = String(media.extension || '').toLowerCase();
      const type = ext === 'png' ? 'image/png' : ext === 'jpeg' || ext === 'jpg' ? 'image/jpeg' : ext === 'gif' ? 'image/gif' : ext === 'webp' ? 'image/webp' : null;
      if (!type) {
        skippedImgs += 1;
        continue;
      }
      const row = Math.floor(im.range.tl.nativeRow ?? im.range.tl.row) + 1;
      const c = Math.floor(im.range.tl.nativeCol ?? im.range.tl.col) + 1;
      const key = `${row}:${c}`;
      (imgByCell[key] = imgByCell[key] || []).push({
        blob: new Blob([media.buffer], { type }),
        type,
        name: `x-${row}-${c}.${ext === 'jpeg' ? 'jpg' : ext}`,
      });
    }
  } catch {
    /* rasmlar o'qilmasa ham matn bo'yicha davom etamiz */
  }

  const optCols = ['A', 'B', 'C', 'D', 'E'].filter((k) => col[k]);
  const questions = [];
  const start = headerRow ? headerRow + 1 : 1;
  const last = ws.rowCount;

  for (let r = start; r <= last; r++) {
    const row = ws.getRow(r);
    const text = cellText(row.getCell(col.text).value).trim();
    const qImgs = [];
    // savol ustuni yoki variant bo'lmagan ustunlardagi rasmlar savol rasmlari
    for (const [key, arr] of Object.entries(imgByCell)) {
      const [rr, cc] = key.split(':').map(Number);
      if (rr === r && !optCols.some((k) => col[k] === cc)) qImgs.push(...arr);
    }
    const options = optCols.map((k) => {
      const t = cellText(row.getCell(col[k]).value).trim();
      const im = (imgByCell[`${r}:${col[k]}`] || [])[0] || null;
      return { text: t, image: im };
    });
    const nonEmpty = options.filter((o) => o.text || o.image);
    if (!text && qImgs.length === 0 && nonEmpty.length === 0) continue;

    // bo'sh oxirgi variantlarni olib tashlaymiz
    while (options.length && !options[options.length - 1].text && !options[options.length - 1].image) options.pop();

    const rawAns = col.correct ? cellText(row.getCell(col.correct).value).trim() : '';
    let correct = null;
    if (rawAns) {
      const a = stripApos(rawAns).replace(/[.)\s]/g, '');
      if (/^[A-Fa-fА-Еа-е]$/.test(a)) correct = letterToIndex(a, []);
      else if (/^[1-6]$/.test(a)) correct = Number(a) - 1;
      else {
        const byText = options.findIndex((o) => o.text && o.text.toLowerCase() === rawAns.toLowerCase());
        correct = byText >= 0 ? byText : null;
      }
      if (correct !== null && (correct < 0 || correct >= options.length)) correct = null;
    }

    const q = {
      text,
      images: qImgs,
      options,
      correct,
      explanation: col.explanation ? cellText(row.getCell(col.explanation).value).trim() : '',
      topic: col.topic ? cellText(row.getCell(col.topic).value).trim() : '',
      warnings: [],
      row: r,
    };
    if (options.length < 2) q.warnings.push('Variantlar topilmadi');
    if (correct === null) q.warnings.push("To'g'ri javob topilmadi");
    questions.push(q);
  }

  const warnings = [];
  if (skippedImgs) warnings.push(`${skippedImgs} ta rasm formati qo'llab-quvvatlanmaydi — o'tkazib yuborildi.`);
  return { questions, warnings };
}

export async function parseTxt(file) {
  const text = await file.text();
  const lines = text.split(/\r?\n/).map((t) => ({ text: t, images: [], bold: false }));
  return parseLines(lines);
}

export async function parseQuestionFile(file) {
  const name = file.name.toLowerCase();
  if (name.endsWith('.docx')) return parseDocx(file);
  if (name.endsWith('.xlsx')) return parseXlsx(file);
  if (name.endsWith('.txt')) return parseTxt(file);
  throw new Error('Faqat .docx, .xlsx yoki .txt fayllar qo\'llab-quvvatlanadi');
}

export function isValidQuestion(q) {
  return q.correct !== null && q.options.length >= 2 && (q.text || q.images.length > 0);
}

// Excel shablonini hosil qiladi (brauzerda yuklab olish uchun)
export async function buildTemplate() {
  const ExcelJS = (await import('exceljs')).default || (await import('exceljs'));
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Savollar');
  ws.columns = [
    { header: 'Savol', key: 'q', width: 60 },
    { header: 'A', key: 'a', width: 24 },
    { header: 'B', key: 'b', width: 24 },
    { header: 'C', key: 'c', width: 24 },
    { header: 'D', key: 'd', width: 24 },
    { header: "To'g'ri javob", key: 'ans', width: 16 },
    { header: 'Izoh', key: 'e', width: 40 },
    { header: 'Mavzu', key: 't', width: 22 },
  ];
  ws.addRow({ q: "2 + 3 * 4 ifodaning qiymatini toping.", a: '20', b: '14', c: '24', d: '12', ans: 'B', e: "Avval ko'paytirish: 3*4=12, so'ng 2+12=14", t: 'Arifmetika' });
  ws.addRow({ q: "O'zbekistonning poytaxti qaysi shahar?", a: 'Samarqand', b: 'Buxoro', c: 'Toshkent', d: 'Xiva', ans: 'C', e: '', t: 'Geografiya' });
  ws.getRow(1).font = { bold: true };
  ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE0E7FF' } };
  ws.addRow([]);
  ws.addRow(['Eslatma: rasm (chizma) qo\'shish uchun uni kerakli katakka joylashtiring (Insert → Picture → Place in cell / Savol katagi ustiga).']);
  const buf = await wb.xlsx.writeBuffer();
  return new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
