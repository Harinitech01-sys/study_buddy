import { NextResponse, type NextRequest } from 'next/server';
import { verifyToken } from '@/lib/auth/session';

export async function updateSession(request: NextRequest) {
  const token = request.cookies.get('study_session')?.value;
  const user = token ? await verifyToken(token) : null;

  const { pathname } = request.nextUrl;

  const protectedRoutes = [
    '/dashboard',
    '/calendar',
    '/reminders',
    '/timer',
    '/tracker',
    '/settings',
    '/profile',
  ];

  const isProtectedRoute = protectedRoutes.some((route) =>
    pathname.startsWith(route)
  );

  const authRoutes = ['/login', '/signup'];
  const isAuthRoute = authRoutes.some((route) => pathname.startsWith(route));

  // Root route '/' redirects to dashboard if authenticated, or login if unauthenticated
  if (pathname === '/') {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = user ? '/dashboard' : '/login';
    return NextResponse.redirect(redirectUrl);
  }

  // Unauthenticated user attempting to access protected route -> Redirect to /login
  if (!user && isProtectedRoute) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = '/login';
    return NextResponse.redirect(redirectUrl);
  }

  // Authenticated user attempting to access auth page -> Redirect to /dashboard
  if (user && isAuthRoute) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = '/dashboard';
    return NextResponse.redirect(redirectUrl);
  }

  return NextResponse.next();
}
