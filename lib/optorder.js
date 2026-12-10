import crypto from 'crypto';

// Har bir test savoli uchun barqaror, o'quvchi oldindan bila olmaydigan variant tartibi
export function optionOrder(itemId, n) {
  const key = process.env.AUTH_SECRET || 'dev';
  return [...Array(n).keys()]
    .map((i) => [crypto.createHmac('sha256', key).update(`${itemId}:${i}`).digest('hex'), i])
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map((x) => x[1]);
}
