import { NextResponse, type NextRequest } from 'next/server';

/**
 * Cheap first gate: /admin/* needs a session cookie.
 * The REAL check (signature, admin allowlist, role) happens on the server in
 * requireAdmin() for every page, server action and route handler.
 */
export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname.startsWith('/admin') && pathname !== '/admin/login') {
    if (!req.cookies.get('ccw_session')) {
      return NextResponse.redirect(new URL('/admin/login', req.url));
    }
  }
  const res = NextResponse.next();
  if (pathname.startsWith('/admin')) res.headers.set('X-Robots-Tag', 'noindex, nofollow');
  return res;
}

export const config = { matcher: ['/admin/:path*'] };
