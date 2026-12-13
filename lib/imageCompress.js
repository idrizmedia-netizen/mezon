'use client';
// Rasmlarni yuklashdan oldin kichraytiradi: telefondan olingan 3–8 MB rasm ~100–300 KB ga tushadi,
// shunda yuklash ham, o'quvchi qurilmasida ochilish ham ancha tez bo'ladi.
const MAX_SIDE = 1600; // chizmalar aniq ko'rinishi uchun yetarli
const SKIP_BELOW = 150 * 1024; // kichik fayllarga tegmaymiz
const COMPRESSIBLE = new Set(['image/png', 'image/jpeg', 'image/webp']);

async function decode(blob) {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(blob);
    } catch {
      /* quyida Image bilan urinib ko'ramiz */
    }
  }
  const url = URL.createObjectURL(blob);
  try {
    return await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = url;
    });
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

const toBlob = (canvas, type, q) => new Promise((resolve) => canvas.toBlob(resolve, type, q));

/** file: { blob, name, type } -> shu shaklda (kichraytirilgan bo'lsa yangi blob/type/name) */
export async function compressImage(file) {
  try {
    if (!COMPRESSIBLE.has(file.type) || typeof document === 'undefined') return file;
    const src = await decode(file.blob);
    const w0 = src.width, h0 = src.height;
    const scale = Math.min(1, MAX_SIDE / Math.max(w0, h0));
    if (scale === 1 && file.blob.size < SKIP_BELOW) return file;

    const w = Math.round(w0 * scale), h = Math.round(h0 * scale);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (file.type !== 'image/png') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h); }
    ctx.drawImage(src, 0, 0, w, h);
    if (src.close) src.close();

    // WebP — eng kichik; brauzer qo'llamasa (Safari) JPEG
    let out = await toBlob(canvas, 'image/webp', 0.86);
    if (!out || out.type !== 'image/webp') {
      if (file.type === 'image/png') return file; // shaffoflikni yo'qotmaslik uchun
      out = await toBlob(canvas, 'image/jpeg', 0.85);
    }
    if (!out || out.size >= file.blob.size) return file;
    const ext = out.type === 'image/webp' ? 'webp' : 'jpg';
    return { ...file, blob: out, type: out.type, name: file.name.replace(/\.[^.]+$/, '') + '.' + ext };
  } catch {
    return file; // xato bo'lsa — asl faylni yuklaymiz
  }
}
