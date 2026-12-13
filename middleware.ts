import { NextResponse, type NextRequest } from 'next/server';

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname === '/login' || pathname === '/my-orders') {
    return NextResponse.redirect(new URL('/', req.url));
  }
  if (
    pathname.startsWith('/admin')
    || pathname.startsWith('/api/admin')
    || pathname.startsWith('/api/auth')
    || pathname === '/api/profile'
  ) {
    return new NextResponse(null, { status: 404 });
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/login', '/my-orders', '/admin/:path*', '/api/admin/:path*', '/api/auth/:path*', '/api/profile'],
};
