'use client';
import { createClient } from '@supabase/supabase-js';
import { api } from './client';

let client;
function sb() {
  if (!client) {
    client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return client;
}

/**
 * Fayllarni Supabase Storage'ga yuklaydi.
 * files: [{ blob, name, type }]  ->  ochiq URL'lar ro'yxati (xuddi shu tartibda)
 */
export async function uploadFiles(files, onProgress) {
  const urls = new Array(files.length);
  let done = 0;
  const STEP = 6;
  for (let i = 0; i < files.length; i += STEP) {
    const chunk = files.slice(i, i + STEP);
    const { uploads } = await api('/api/upload', {
      method: 'POST',
      body: { files: chunk.map((f) => ({ name: f.name, type: f.type })) },
    });
    await Promise.all(
      uploads.map(async (u, k) => {
        const { error } = await sb()
          .storage.from('media')
          .uploadToSignedUrl(u.path, u.token, chunk[k].blob, { contentType: chunk[k].type });
        if (error) throw new Error(`Fayl yuklanmadi: ${error.message}`);
        urls[i + k] = u.publicUrl;
        done += 1;
        if (onProgress) onProgress(done, files.length);
      })
    );
  }
  return urls;
}
