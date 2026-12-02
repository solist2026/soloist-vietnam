/**
 * Validates the preview password and sets an httpOnly access cookie.
 * Called by the /preview-login form via a standard POST.
 */
export async function POST(request) {
  const previewSecret = process.env.PREVIEW_SECRET;
  if (!previewSecret) {
    return Response.redirect(new URL('/', request.url));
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
    return Response.redirect(url, 303);
  }

  // Correct password → set cookie and redirect to original destination
  const dest = new URL(from.startsWith('/') ? from : '/', request.url);
  const response = Response.redirect(dest, 303);
  response.headers.set(
    'Set-Cookie',
    `pvt_ok=${previewSecret}; Path=/; Max-Age=86400; HttpOnly; SameSite=Lax; Secure`,
  );
  return response;
}
