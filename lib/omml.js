// Word tenglamalari (OMML) -> LaTeX. Word faylini mammoth'ga berishdan oldin tenglamalar `$...$` matniga aylantiriladi,
// keyin ular saytda KaTeX bilan chiroyli formula sifatida ko'rsatiladi.
import JSZip from 'jszip';

const M = 'http://schemas.openxmlformats.org/officeDocument/2006/math';
const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';

const SYMBOLS = {
  '×': '\\times ', '÷': '\\div ', '±': '\\pm ', '∓': '\\mp ', '·': '\\cdot ', '∙': '\\cdot ', '⋅': '\\cdot ', '∘': '\\circ ', '°': '^{\\circ}',
  '≤': '\\le ', '≥': '\\ge ', '⩽': '\\le ', '⩾': '\\ge ', '≠': '\\ne ', '≈': '\\approx ', '≡': '\\equiv ', '∼': '\\sim ', '≅': '\\cong ', '∝': '\\propto ', '≪': '\\ll ', '≫': '\\gg ',
  '∞': '\\infty ', '→': '\\to ', '←': '\\leftarrow ', '↔': '\\leftrightarrow ', '⇒': '\\Rightarrow ', '⇔': '\\Leftrightarrow ', '⇐': '\\Leftarrow ', '↦': '\\mapsto ',
  '∈': '\\in ', '∉': '\\notin ', '∋': '\\ni ', '⊂': '\\subset ', '⊃': '\\supset ', '⊆': '\\subseteq ', '⊇': '\\supseteq ', '∪': '\\cup ', '∩': '\\cap ', '∅': '\\varnothing ', '∖': '\\setminus ',
  '∀': '\\forall ', '∃': '\\exists ', '∂': '\\partial ', '∇': '\\nabla ', '∆': '\\Delta ', '√': '\\surd ', '…': '\\ldots ', '⋯': '\\cdots ', '⋮': '\\vdots ', '⋱': '\\ddots ',
  '∠': '\\angle ', '⊥': '\\perp ', '∥': '\\parallel ', '∧': '\\wedge ', '∨': '\\vee ', '¬': '\\neg ', '⊕': '\\oplus ', '⊗': '\\otimes ', '∴': '\\therefore ', '∵': '\\because ',
  '∑': '\\sum ', '∏': '\\prod ', '∫': '\\int ', '∬': '\\iint ', '∭': '\\iiint ', '∮': '\\oint ',
  'ℝ': '\\mathbb{R}', 'ℕ': '\\mathbb{N}', 'ℤ': '\\mathbb{Z}', 'ℚ': '\\mathbb{Q}', 'ℂ': '\\mathbb{C}',
  '′': "'", '″': "''", '−': '-', '–': '-', '—': '-', '∕': '/', '⁄': '/', '∣': '|', '‖': '\\|', '⌊': '\\lfloor ', '⌋': '\\rfloor ', '⌈': '\\lceil ', '⌉': '\\rceil ', '⟨': '\\langle ', '⟩': '\\rangle ',
  'α': '\\alpha ', 'β': '\\beta ', 'γ': '\\gamma ', 'δ': '\\delta ', 'ε': '\\varepsilon ', 'ϵ': '\\epsilon ', 'ζ': '\\zeta ', 'η': '\\eta ', 'θ': '\\theta ', 'ϑ': '\\vartheta ', 'ι': '\\iota ', 'κ': '\\kappa ',
  'λ': '\\lambda ', 'μ': '\\mu ', 'ν': '\\nu ', 'ξ': '\\xi ', 'π': '\\pi ', 'ρ': '\\rho ', 'σ': '\\sigma ', 'ς': '\\varsigma ', 'τ': '\\tau ', 'υ': '\\upsilon ', 'φ': '\\varphi ', 'ϕ': '\\phi ', 'χ': '\\chi ',
  'ψ': '\\psi ', 'ω': '\\omega ', 'Γ': '\\Gamma ', 'Δ': '\\Delta ', 'Θ': '\\Theta ', 'Λ': '\\Lambda ', 'Ξ': '\\Xi ', 'Π': '\\Pi ', 'Σ': '\\Sigma ', 'Φ': '\\Phi ', 'Ψ': '\\Psi ', 'Ω': '\\Omega ',
  '%': '\\%', '#': '\\#', '&': '\\&', '$': '\\$', '_': '\\_', '{': '\\{', '}': '\\}', '\\': '\\backslash ', '~': '\\sim ', '^': '\\^{}', ' ': '\\ ', ' ': '\\ ',
};
const FUNCS = new Set(['sin', 'cos', 'tan', 'tg', 'cot', 'ctg', 'sec', 'csc', 'cosec', 'arcsin', 'arccos', 'arctan', 'arctg', 'arcctg', 'sinh', 'cosh', 'tanh', 'log', 'ln', 'lg', 'lim', 'max', 'min', 'exp', 'det', 'gcd', 'sup', 'inf', 'mod']);
const FUNC_TEX = { tg: '\\operatorname{tg}', ctg: '\\operatorname{ctg}', cosec: '\\csc', arctg: '\\operatorname{arctg}', arcctg: '\\operatorname{arcctg}', lg: '\\lg', mod: '\\bmod' };
const NARY = { '∑': '\\sum', '∏': '\\prod', '∫': '\\int', '∬': '\\iint', '∭': '\\iiint', '∮': '\\oint', '⋃': '\\bigcup', '⋂': '\\bigcap', '⋁': '\\bigvee', '⋀': '\\bigwedge' };
const ACCENT = { '̂': 'hat', '̃': 'tilde', '̄': 'bar', '̅': 'bar', '⃗': 'vec', '̇': 'dot', '̈': 'ddot', '̌': 'check', '́': 'acute', '̀': 'grave', '^': 'hat', '~': 'tilde', '¯': 'bar', '→': 'vec', '.': 'dot' };
const DELIM = { '': '.', '{': '\\{', '}': '\\}', '|': '|', '‖': '\\|', '⟨': '\\langle', '⟩': '\\rangle', '⌊': '\\lfloor', '⌋': '\\rfloor', '⌈': '\\lceil', '⌉': '\\rceil', '[': '[', ']': ']', '(': '(', ')': ')', '/': '/' };

const kids = (n) => Array.from(n.childNodes).filter((c) => c.nodeType === 1);
const ln = (n) => n.localName || String(n.nodeName).split(':').pop();
const child = (n, name) => kids(n).find((c) => ln(c) === name);
const attr = (n, name) => {
  if (!n) return null;
  return n.getAttributeNS?.(M, name) ?? n.getAttribute?.(`m:${name}`) ?? null;
};
const val = (n) => (n ? attr(n, 'val') : null);

function textToTex(s, plain) {
  let out = '';
  for (const ch of s) out += SYMBOLS[ch] !== undefined ? SYMBOLS[ch] : ch;
  return plain ? `\\mathrm{${out}}` : out;
}

function run(r) {
  const rpr = child(r, 'rPr');
  const sty = val(rpr && child(rpr, 'sty'));
  const nor = val(rpr && child(rpr, 'nor'));
  let s = '';
  for (const c of kids(r)) if (ln(c) === 't') s += c.textContent;
  if (!s) return '';
  const trimmed = s.trim();
  if (FUNCS.has(trimmed)) return FUNC_TEX[trimmed] ? `${FUNC_TEX[trimmed]} ` : `\\${trimmed} `;
  if (nor === '1' || nor === 'on' || nor === 'true') return `\\text{${s.replace(/[\\{}$%&#_^~]/g, ' ')}}`;
  if (sty === 'p' && /^[A-Za-z]+$/.test(trimmed)) return `\\mathrm{${trimmed}}`;
  if (sty === 'b' || sty === 'bi') return `\\mathbf{${textToTex(s)}}`;
  return textToTex(s);
}

const arg = (n) => `{${n ? conv(n) : ''}}`;

function conv(n) {
  let out = '';
  for (const c of kids(n)) out += one(c);
  return out;
}

function one(n) {
  const name = ln(n);
  if (/Pr$/.test(name)) return '';
  switch (name) {
    case 'r': return run(n);
    case 'f': {
      const type = val(child(child(n, 'fPr') || n, 'type'));
      const num = conv(child(n, 'num') || n), den = conv(child(n, 'den') || n);
      if (type === 'lin') return `{${num}}/{${den}}`;
      if (type === 'noBar') return `\\binom{${num}}{${den}}`;
      return `\\frac{${num}}{${den}}`;
    }
    case 'sSup': return `{${conv(child(n, 'e') || n)}}^${arg(child(n, 'sup'))}`;
    case 'sSub': return `{${conv(child(n, 'e') || n)}}_${arg(child(n, 'sub'))}`;
    case 'sSubSup': return `{${conv(child(n, 'e') || n)}}_${arg(child(n, 'sub'))}^${arg(child(n, 'sup'))}`;
    case 'sPre': return `{}_${arg(child(n, 'sub'))}^${arg(child(n, 'sup'))}{${conv(child(n, 'e') || n)}}`;
    case 'rad': {
      const pr = child(n, 'radPr');
      const hide = val(pr && child(pr, 'degHide'));
      const deg = child(n, 'deg') ? conv(child(n, 'deg')).trim() : '';
      const e = conv(child(n, 'e') || n);
      return deg && hide !== '1' && hide !== 'on' ? `\\sqrt[${deg}]{${e}}` : `\\sqrt{${e}}`;
    }
    case 'd': {
      const pr = child(n, 'dPr');
      const beg = pr && child(pr, 'begChr') ? val(child(pr, 'begChr')) ?? '' : '(';
      const end = pr && child(pr, 'endChr') ? val(child(pr, 'endChr')) ?? '' : ')';
      const sepN = pr && child(pr, 'sepChr');
      const sep = sepN ? val(sepN) ?? '' : '|';
      const parts = kids(n).filter((c) => ln(c) === 'e').map(conv);
      const L = DELIM[beg] ?? beg, R = DELIM[end] ?? end;
      const sepTex = sep === '|' ? '\\mid ' : sep === ',' ? ',\\ ' : sep === ';' ? ';\\ ' : sep;
      return `\\left${L} ${parts.join(sepTex)} \\right${R}`;
    }
    case 'nary': {
      const pr = child(n, 'naryPr');
      const chrN = pr && child(pr, 'chr');
      const chr = chrN ? val(chrN) : '∫';
      const op = NARY[chr] || (chr ? textToTex(chr) : '\\int');
      const subHide = val(pr && child(pr, 'subHide')), supHide = val(pr && child(pr, 'supHide'));
      const sub = child(n, 'sub') ? conv(child(n, 'sub')) : '', sup = child(n, 'sup') ? conv(child(n, 'sup')) : '';
      let s = op;
      if (sub && subHide !== '1' && subHide !== 'on') s += `_{${sub}}`;
      if (sup && supHide !== '1' && supHide !== 'on') s += `^{${sup}}`;
      return `${s} ${conv(child(n, 'e') || n)}`;
    }
    case 'func': return `${conv(child(n, 'fName') || n)}${' '}${conv(child(n, 'e') || n)}`;
    case 'acc': {
      const chrN = child(n, 'accPr') && child(child(n, 'accPr'), 'chr');
      const cmd = ACCENT[chrN ? val(chrN) : '̂'] || 'hat';
      return `\\${cmd}{${conv(child(n, 'e') || n)}}`;
    }
    case 'bar': {
      const pos = val(child(n, 'barPr') && child(child(n, 'barPr'), 'pos'));
      return pos === 'bot' ? `\\underline{${conv(child(n, 'e') || n)}}` : `\\overline{${conv(child(n, 'e') || n)}}`;
    }
    case 'limLow': {
      const e = conv(child(n, 'e') || n), lim = conv(child(n, 'lim') || n);
      return /^\\(lim|max|min|sup|inf)\s*$/.test(e.trim()) ? `${e.trim()}_{${lim}}` : `\\underset{${lim}}{${e}}`;
    }
    case 'limUpp': return `\\overset{${conv(child(n, 'lim') || n)}}{${conv(child(n, 'e') || n)}}`;
    case 'groupChr': {
      const pos = val(child(n, 'groupChrPr') && child(child(n, 'groupChrPr'), 'pos'));
      return pos === 'top' ? `\\overbrace{${conv(child(n, 'e') || n)}}` : `\\underbrace{${conv(child(n, 'e') || n)}}`;
    }
    case 'm': {
      const rows = kids(n).filter((c) => ln(c) === 'mr').map((mr) => kids(mr).filter((c) => ln(c) === 'e').map(conv).join(' & '));
      return `\\begin{matrix} ${rows.join(' \\\\ ')} \\end{matrix}`;
    }
    case 'eqArr': {
      const rows = kids(n).filter((c) => ln(c) === 'e').map(conv);
      return `\\begin{aligned} ${rows.join(' \\\\ ')} \\end{aligned}`;
    }
    case 'box': case 'borderBox': case 'phant': case 'e': case 'num': case 'den': case 'sub': case 'sup': case 'deg': case 'lim': case 'fName':
    default:
      return conv(n);
  }
}

export function ommlToLatex(oMath) {
  return conv(oMath).replace(/\s+/g, ' ').replace(/\$/g, '').trim();
}

/**
 * .docx ichidagi tenglamalarni `$LaTeX$` matniga aylantirib, yangi .docx (ArrayBuffer) qaytaradi.
 * dom: { DOMParser, XMLSerializer } — brauzerda globalThis, sinovda xmldom.
 */
export async function convertDocxMath(arrayBuffer, dom = globalThis) {
  const zip = await JSZip.loadAsync(arrayBuffer);
  const file = zip.file('word/document.xml');
  if (!file) return { buffer: arrayBuffer, count: 0, failed: 0 };
  const xml = await file.async('string');
  if (!xml.includes('oMath')) return { buffer: arrayBuffer, count: 0, failed: 0 };

  const doc = new dom.DOMParser().parseFromString(xml, 'application/xml');
  const all = (parent, name) => Array.from(parent.getElementsByTagNameNS(M, name));
  let count = 0, failed = 0;

  const makeRun = (latex) => {
    const r = doc.createElementNS(W, 'w:r');
    const t = doc.createElementNS(W, 'w:t');
    t.setAttribute('xml:space', 'preserve');
    t.appendChild(doc.createTextNode(` $${latex}$ `));
    r.appendChild(t);
    return r;
  };
  const toRuns = (maths) => {
    const runs = [];
    for (const om of maths) {
      let tex = '';
      try { tex = ommlToLatex(om); } catch { tex = ''; }
      if (tex) { runs.push(makeRun(tex)); count += 1; } else failed += 1;
    }
    return runs;
  };

  // 1) alohida qatorli tenglamalar (oMathPara) — ichidagi oMath'lar bilan birga almashtiriladi
  for (const para of all(doc, 'oMathPara')) {
    const runs = toRuns(Array.from(para.childNodes).filter((c) => c.nodeType === 1 && ln(c) === 'oMath'));
    for (const r of runs) para.parentNode.insertBefore(r, para);
    para.parentNode.removeChild(para);
  }
  // 2) qator ichidagi tenglamalar
  for (const om of all(doc, 'oMath')) {
    if (!om.parentNode) continue;
    const runs = toRuns([om]);
    for (const r of runs) om.parentNode.insertBefore(r, om);
    om.parentNode.removeChild(om);
  }

  zip.file('word/document.xml', new dom.XMLSerializer().serializeToString(doc));
  return { buffer: await zip.generateAsync({ type: 'arraybuffer' }), count, failed };
}
