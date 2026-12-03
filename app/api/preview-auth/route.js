/**
 * Validates the preview password and sets an httpOnly access cookie.
 * Called by the /preview-login form via a standard POST.
 */
import { NextResponse } from 'next/server';

export async function POST(request) {
  const previewSecret = process.env.PREVIEW_SECRET;
  if (!previewSecret) {
    return NextResponse.redirect(new URL('/', request.url));
  }

  let secret, from;
  try {
    const form = await request.formData();
    secret = form.get('secret') || '';
    from   = form.get('from')   || '/';
  } catch {
    return Response.json({ error: 'bad request' }, { status: 400 });
  }

  if (secret !== previewSecret) {
    const url = new URL('/preview-login', request.url);
    url.searchParams.set('error', '1');
    url.searchParams.set('from', from);
    return NextResponse.redirect(url, 303);
  }

  // Correct password → set cookie and redirect to original destination
  const dest = new URL(from.startsWith('/') ? from : '/', request.url);
  const response = NextResponse.redirect(dest, 303);
  response.cookies.set('pvt_ok', previewSecret, {
    path: '/',
    maxAge: 86400,
    httpOnly: true,
    sameSite: 'lax',
    secure: true,
  });
  return response;
}
