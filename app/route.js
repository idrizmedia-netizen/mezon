import crypto from 'crypto';
import { db, publicUrl } from '@/lib/supabase';
import { route, readJson, ok, HttpError, must } from '@/lib/route';

export const dynamic = 'force-dynamic';

const TYPES = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
};

// Brauzer fayllarni Supabase Storage'ga to'g'ridan-to'g'ri yuklashi uchun imzolangan manzillar beradi.
// (Vercel so'rov hajmi cheklovi — 4.5 MB — chetlab o'tiladi.)
export const POST = route(async (req, ctx, session) => {
  const { files } = await readJson(req);
  must(Array.isArray(files) && files.length > 0, 400, 'Fayllar ro\'yxati bo\'sh');
  must(files.length <= (session.role === 'admin' ? 20 : 3), 400, 'Bir vaqtda juda ko\'p fayl');

  const month = new Date().toISOString().slice(0, 7);
  const uploads = [];
  for (const f of files) {
    const ext = TYPES[f?.type];
    if (!ext) throw new HttpError(400, `Bu fayl turi qo'llab-quvvatlanmaydi: ${f?.type || 'noma\'lum'}`);
    const folder = session.role === 'admin' ? `q/${month}` : `cert/${session.sid}`;
    const path = `${folder}/${crypto.randomUUID()}.${ext}`;
    const { data, error } = await db().storage.from('media').createSignedUploadUrl(path);
    if (error) {
      console.error('[upload]', error);
      throw new HttpError(500, 'Yuklash manzilini yaratib bo\'lmadi. Supabase Storage sozlamasini tekshiring.');
    }
    uploads.push({ path, token: data.token, publicUrl: publicUrl(path) });
  }
  return ok({ uploads });
}, ['admin', 'student']);
