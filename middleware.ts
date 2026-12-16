import { NextResponse, type NextRequest } from 'next/server';

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname === '/login' || pathname === '/my-orders') {
    return NextResponse.redirect(new URL('/', req.url));
  }
  if ((pathname.startsWith('/api/auth') && pathname !== '/api/auth/logout') || pathname === '/api/profile') {
    return new NextResponse(null, { status: 404 });
  }
  if (pathname.startsWith('/admin') && pathname !== '/admin/login' && !req.cookies.get('ccw_session')) {
    return NextResponse.redirect(new URL('/admin/login', req.url));
  }
  const response = NextResponse.next();
  if (pathname.startsWith('/admin')) response.headers.set('X-Robots-Tag', 'noindex, nofollow');
  return response;
}

export const config = {
  matcher: ['/login', '/my-orders', '/admin/:path*', '/api/admin/:path*', '/api/auth/:path*', '/api/profile'],
};
