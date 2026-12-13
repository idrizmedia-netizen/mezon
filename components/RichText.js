'use client';
import { useEffect, useState } from 'react';

// Matnda ^{2} daraja va _{2} indeks belgilarini <sup>/<sub> ga aylantiradi.
// Matn React orqali xavfsiz chiqariladi (HTML kiritib bo'lmaydi).
function inline(text, key) {
  const parts = [];
  const re = /(\^|_)\{([^{}]*)\}/g;
  let last = 0;
  let m;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    parts.push(
      m[1] === '^' ? <sup key={`${key}-${i++}`}>{m[2]}</sup> : <sub key={`${key}-${i++}`}>{m[2]}</sub>
    );
    last = re.lastIndex;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

// ---------------------------------------------------------------------------
// Formulalar: $x^2 + \frac{1}{2}$ ko'rinishida yozilgan LaTeX KaTeX bilan chiziladi.
// KaTeX faqat kerak bo'lganda (matnda formula bo'lsa) yuklanadi.
// ---------------------------------------------------------------------------
let katexMod = null;
let katexLoading = null;
function loadKatex() {
  if (!katexLoading) {
    katexLoading = Promise.all([import('katex'), import('katex/dist/katex.min.css')]).then(([m]) => {
      katexMod = m.default || m;
      return katexMod;
    });
  }
  return katexLoading;
}

function Formula({ src }) {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!katexMod) {
      let live = true;
      loadKatex().then(() => live && tick((n) => n + 1)).catch(() => {});
      return () => { live = false; };
    }
  }, []);
  if (!katexMod) return <span className="font-mono text-[0.92em]">{src}</span>;
  let html;
  try {
    html = katexMod.renderToString(src, { throwOnError: false, strict: 'ignore', trust: false, output: 'html' });
  } catch {
    return <span className="font-mono text-[0.92em]">{src}</span>;
  }
  return <span dangerouslySetInnerHTML={{ __html: html }} />;
}

// $...$ bo'laklari (ichi bo'sh joy bilan boshlanmaydi/tugamaydi — "5$ va 6$" kabi oddiy matn formula bo'lib ketmasin)
const MATH_RE = /\$(?!\s)((?:[^$\n\\]|\\.)+?)(?<!\s)\$/g;

function rich(text, key) {
  const parts = [];
  let last = 0;
  let m;
  let i = 0;
  MATH_RE.lastIndex = 0;
  while ((m = MATH_RE.exec(text))) {
    if (m.index > last) parts.push(...inline(text.slice(last, m.index), `${key}-t${i}`));
    parts.push(<Formula key={`${key}-m${i++}`} src={m[1]} />);
    last = MATH_RE.lastIndex;
  }
  if (last < text.length) parts.push(...inline(text.slice(last), `${key}-e`));
  return parts;
}

export default function RichText({ text, className = '' }) {
  const lines = String(text || '').split('\n');
  return (
    <div className={className}>
      {lines.map((l, i) => (
        <p key={i} className="whitespace-pre-wrap break-words">
          {rich(l, i)}
        </p>
      ))}
    </div>
  );
}

// Bir qatorli variant (jadval/ro'yxat ichida)
export function RichInline({ text }) {
  return <span className="break-words">{rich(String(text || ''), 'i')}</span>;
}

// Bosilganda kattalashadigan rasm (chizmalarni telefonda ham aniq ko'rish uchun)
export function QImage({ src, className = '', alt = 'Savol rasmi', eager = false }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        fetchPriority={eager ? 'high' : 'auto'}
        onClick={() => setOpen(true)}
        className={`cursor-zoom-in rounded-lg border border-slate-200 bg-white object-contain ${className}`}
      />
      {open && (
        <div
          className="fixed inset-0 z-[95] flex cursor-zoom-out items-center justify-center bg-slate-900/80 p-3"
          onClick={() => setOpen(false)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={alt} className="max-h-full max-w-full rounded-lg bg-white object-contain" />
        </div>
      )}
    </>
  );
}
