import { NextResponse } from 'next/server';
import { COOKIE_NAME, verifyToken } from '@/lib/jwt';

export async function middleware(req) {
  const { pathname } = req.nextUrl;
  const token = req.cookies.get(COOKIE_NAME)?.value;
  const session = token ? await verifyToken(token) : null;
  const isApi = pathname.startsWith('/api/');

  const deny = () =>
    isApi
      ? NextResponse.json({ error: 'Kirish talab qilinadi' }, { status: 401 })
      : NextResponse.redirect(new URL(`/login?next=${encodeURIComponent(pathname)}`, req.url));

  // Maktab adminlari faqat o'z o'quvchilari bilan ishlaydi (API'da ham qo'shimcha tekshiriladi)
  const schoolApi = pathname === '/api/admin/students' || pathname.startsWith('/api/admin/students/');

  if (pathname.startsWith('/school')) {
    if (session?.role !== 'school') return deny();
  } else if (pathname.startsWith('/admin') || pathname.startsWith('/api/admin')) {
    const okRole = session?.role === 'admin' || (schoolApi && session?.role === 'school');
    if (!okRole) return deny();
  } else if (
    pathname.startsWith('/dashboard') ||
    pathname.startsWith('/test') ||
    pathname.startsWith('/api/student') ||
    pathname.startsWith('/api/test') ||
    pathname.startsWith('/api/result')
  ) {
    if (!session) return deny();
    if (session.role !== 'student' && !isApi) return NextResponse.redirect(new URL(session.role === 'school' ? '/school' : '/admin', req.url));
  } else if (pathname.startsWith('/api/upload')) {
    if (!session) return deny();
  } else if (pathname === '/login' && session) {
    return NextResponse.redirect(new URL(session.role === 'admin' ? '/admin' : session.role === 'school' ? '/school' : '/dashboard', req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/admin/:path*', '/school/:path*', '/dashboard/:path*', '/test/:path*', '/login', '/api/:path*'],
};
