import crypto from 'crypto';

const PASS_CHARS = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function genPassword(len = 8) {
  let out = '';
  for (let i = 0; i < len; i++) out += PASS_CHARS[crypto.randomInt(PASS_CHARS.length)];
  return out;
}

export function genLogin(fullName) {
  const base =
    String(fullName || '')
      .trim()
      .split(/\s+/)[0]
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z]/g, '')
      .slice(0, 8) || 'user';
  return base + String(crypto.randomInt(1000, 10000));
}

export function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

export function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function clientIp(req) {
  const xf = req.headers.get('x-forwarded-for');
  return (xf ? xf.split(',')[0] : req.headers.get('x-real-ip') || 'unknown').trim();
}
