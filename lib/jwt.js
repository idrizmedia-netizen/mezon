// Edge-xavfsiz (middleware ham ishlatadi): faqat "jose" kutubxonasi.
import { SignJWT, jwtVerify } from 'jose';

export const COOKIE_NAME = 'mezon_session';
export const SESSION_HOURS = 12;

function getKey() {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('AUTH_SECRET sozlanmagan yoki 32 belgidan qisqa');
    }
    return new TextEncoder().encode('dev-only-secret-change-me-dev-only-secret-change-me');
  }
  return new TextEncoder().encode(secret);
}

export async function signToken(payload, hours = SESSION_HOURS) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${hours}h`)
    .sign(getKey());
}

export async function verifyToken(token) {
  try {
    const { payload } = await jwtVerify(token, getKey(), { algorithms: ['HS256'] });
    return payload;
  } catch {
    return null;
  }
}
