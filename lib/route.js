import { NextResponse } from 'next/server';
import { getSession } from './auth';

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
    this.publicMessage = message;
  }
}

export const ok = (data, init) => NextResponse.json(data, init);
export const fail = (message, status = 400) => NextResponse.json({ error: message }, { status });

// Barcha API yo'llari shu o'ramdan o'tadi: sessiya, rol tekshiruvi va xatolarni ushlash.
export function route(handler, roles) {
  return async (req, ctx) => {
    try {
      const session = await getSession();
      if (roles) {
        const allowed = Array.isArray(roles) ? roles : [roles];
        if (!session || !allowed.includes(session.role)) {
          return fail('Ruxsat yo\'q. Qaytadan kiring.', 401);
        }
      }
      return await handler(req, ctx, session);
    } catch (e) {
      if (e instanceof HttpError) return fail(e.publicMessage, e.status);
      console.error('[API xato]', e);
      return fail('Serverda xatolik yuz berdi. Birozdan so\'ng qayta urinib ko\'ring.', 500);
    }
  };
}

export async function readJson(req) {
  try {
    return await req.json();
  } catch {
    return {};
  }
}

export function must(cond, status, message) {
  if (!cond) throw new HttpError(status, message);
}

export function sbCheck({ error }, message = 'Ma\'lumotlar bazasi xatosi') {
  if (error) {
    console.error('[Supabase]', error);
    throw new HttpError(500, message);
  }
}
