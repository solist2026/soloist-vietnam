/**
 * Preview access protection.
 * Active only when the PREVIEW_SECRET environment variable is set.
 * Without it the middleware is a no-op (local dev, production).
 *
 * Setup:
 *  1. Set PREVIEW_SECRET=<random-string> in Vercel → Preview environment variables.
 *  2. Share that string with testers (e.g. send via WhatsApp).
 *  3. Testers visit /preview-login and enter the secret once.
 *     A cookie is set for 24 h so they don't have to re-enter on every visit.
 */
import { NextResponse } from 'next/server';

// Paths that must remain accessible without authentication
const PUBLIC_PREFIXES = [
  '/preview-login',
  '/api/preview-auth',
  '/_next/',
  '/favicon.ico',
  '/tesseract/',
];

export function proxy(request) {
  const previewSecret = process.env.PREVIEW_SECRET;

  // No secret configured → no protection
  if (!previewSecret) return NextResponse.next();

  const { pathname } = request.nextUrl;

  // Always allow public paths
  if (PUBLIC_PREFIXES.some(p => pathname.startsWith(p))) {
    return NextResponse.next();
  }

  // Check access cookie
  const cookie = request.cookies.get('pvt_ok')?.value;
  if (cookie === previewSecret) return NextResponse.next();

  // Redirect to login page, remembering the original destination
  const loginUrl = new URL('/preview-login', request.url);
  loginUrl.searchParams.set('from', pathname);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  // Run on all routes except static assets
  matcher: ['/((?!_next/static|_next/image).*)'],
};
