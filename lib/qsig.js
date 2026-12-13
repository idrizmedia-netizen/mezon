// Savolning "barmoq izi": bir xil savol bir necha marta yuklangan bo'lsa, ularni bir deb hisoblash uchun.
// Matn va variantlar matni normallashtiriladi (variantlar tartibi ahamiyatsiz). Matn bo'sh bo'lsa — rasm manzili.
const n = (s) => String(s ?? '').toLowerCase().replace(/[ʻʼ’‘`´]/g, "'").replace(/\s+/g, ' ').trim();

export function questionSig(q) {
  const text = n(q.text) || (q.images || []).join('|');
  const opts = (q.options || []).map((o) => n(o.text) || o.image || '').sort();
  return `${text}##${opts.join('||')}`;
}
