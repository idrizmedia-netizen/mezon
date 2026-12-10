'use client';
import { useState } from 'react';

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

export default function RichText({ text, className = '' }) {
  const lines = String(text || '').split('\n');
  return (
    <div className={className}>
      {lines.map((l, i) => (
        <p key={i} className="whitespace-pre-wrap break-words">
          {inline(l, i)}
        </p>
      ))}
    </div>
  );
}

// Bosilganda kattalashadigan rasm (chizmalarni telefonda ham aniq ko'rish uchun)
export function QImage({ src, className = '', alt = 'Savol rasmi' }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        loading="lazy"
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
