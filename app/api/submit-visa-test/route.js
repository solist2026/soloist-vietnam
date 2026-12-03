/**
 * TEST submission route — does NOT affect production visa processing.
 * Sends email with [TEST] prefix so it is clearly distinguishable.
 *
 * Security features:
 *  - Server-side magic-byte content-type validation
 *  - Request body size limit (10 MB)
 *  - Per-IP rate limiting (3 requests / 60 s, in-memory)
 *  - HTML output escaping (prevents injection in email body)
 *  - [TEST] prefix in subject line
 *  - Returns requestId for traceability
 *
 * Dev mode (no RESEND_API_KEY): returns simulation:true — UI must display
 * "הדמיה בלבד — לא נשלח מייל" and must NOT show a regular success screen.
 */

// ---------------------------------------------------------------------------
// Rate limit store (in-memory, per serverless instance)
// ---------------------------------------------------------------------------

const RL_MAX    = 3;       // max requests
const RL_WINDOW = 60_000;  // window in ms

const rateLimitStore = new Map();

function checkRateLimit(ip) {
  const now = Date.now();
  const entry = rateLimitStore.get(ip);
  if (!entry || now > entry.resetAt) {
    rateLimitStore.set(ip, { count: 1, resetAt: now + RL_WINDOW });
    return true;
  }
  if (entry.count >= RL_MAX) return false;
  entry.count++;
  return true;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function esc(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
}

/** Always renders a row; shows "—" for empty/missing values. */
function row(label, value) {
  const display = (value !== null && value !== undefined && String(value).trim() !== '')
    ? esc(String(value))
    : '<span style="color:#aaa;font-style:italic">—</span>';
  return `<div class="row"><span class="label">${esc(label)}</span><span class="value">${display}</span></div>`;
}

/** Validate magic bytes of a base64-encoded file. */
function validateMagicBytes(base64, allowPdf) {
  if (!base64 || typeof base64 !== 'string') return false;
  let bytes;
  try {
    bytes = Buffer.from(base64.slice(0, 12), 'base64');
  } catch {
    return false;
  }
  if (bytes[0] === 0xFF && bytes[1] === 0xD8 && bytes[2] === 0xFF) return true; // JPEG
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47) return true; // PNG
  if (allowPdf && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) return true; // PDF
  return false;
}

function randomId() {
  return Math.random().toString(36).slice(2, 10).toUpperCase();
}

// ---------------------------------------------------------------------------
// Field maps
// ---------------------------------------------------------------------------

const visaTypeMap = { single: 'כניסה אחת, $25', multiple: 'כניסות מרובות, $50' };
const processingMap = {
  standard:  'רגיל, 4-5 ימי עסקים',
  fast:      'מהיר, 2 ימי עסקים (+₪79)',
  express:   'אקספרס, 24 שעות (+₪149)',
  emergency: 'חירום, 4-6 שעות (+₪249)',
};
const genderMap  = { male: 'זכר', female: 'נקבה' };
const maritalMap = { single: 'רווק/ה', married: 'נשוי/ה', divorced: 'גרוש/ה', widowed: 'אלמן/ה' };

// ---------------------------------------------------------------------------
// Handler
// ---------------------------------------------------------------------------

const MAX_BODY_BYTES = 10 * 1024 * 1024; // 10 MB

export async function POST(request) {
  // --- IP rate limiting ---
  const ip =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    'unknown';

  if (!checkRateLimit(ip)) {
    return Response.json(
      { error: 'יותר מדי בקשות. נסו שנית בעוד דקה.' },
      { status: 429, headers: { 'Retry-After': '60' } },
    );
  }

  // --- Preview secret enforcement (server-side, cannot be bypassed via direct API call) ---
  const previewSecret = (process.env.PREVIEW_SECRET || '').trim();
  if (previewSecret) {
    const pvtOk = request.cookies.get('pvt_ok')?.value;
    if (pvtOk !== previewSecret) {
      return Response.json({ error: 'גישה אסורה' }, { status: 401 });
    }
  }

  // --- Body size guard (content-length header) ---
  const contentLength = parseInt(request.headers.get('content-length') || '0', 10);
  if (contentLength > MAX_BODY_BYTES) {
    return Response.json({ error: 'הבקשה גדולה מדי (מקסימום 10MB)' }, { status: 413 });
  }

  // --- Read and size-check the body ---
  let bodyText;
  try {
    bodyText = await request.text();
  } catch {
    return Response.json({ error: 'שגיאה בקריאת הבקשה' }, { status: 400 });
  }
  if (bodyText.length > MAX_BODY_BYTES) {
    return Response.json({ error: 'הבקשה גדולה מדי (מקסימום 10MB)' }, { status: 413 });
  }

  // --- Parse JSON ---
  let data;
  try {
    data = JSON.parse(bodyText);
  } catch {
    return Response.json({ error: 'פורמט JSON שגוי' }, { status: 400 });
  }

  // --- Required field presence ---
  const required = ['firstNameEn', 'lastNameEn', 'email'];
  for (const f of required) {
    if (!data[f] || typeof data[f] !== 'string' || !data[f].trim()) {
      return Response.json({ error: `שדה חסר: ${f}` }, { status: 422 });
    }
  }

  // --- Attachment magic byte validation ---
  if (data.portraitPhotoBase64) {
    if (!validateMagicBytes(data.portraitPhotoBase64, false)) {
      return Response.json({ error: 'תמונת הפנים אינה JPEG או PNG תקין' }, { status: 422 });
    }
    const sizeBytes = Math.floor((data.portraitPhotoBase64.length * 3) / 4);
    if (sizeBytes > 1 * 1024 * 1024) {
      return Response.json({ error: 'תמונת הפנים גדולה מ-1MB' }, { status: 422 });
    }
  }

  if (data.passportPhotoBase64) {
    if (!validateMagicBytes(data.passportPhotoBase64, true)) {
      return Response.json({ error: 'צילום הדרכון אינו JPEG, PNG או PDF תקין' }, { status: 422 });
    }
    const sizeBytes = Math.floor((data.passportPhotoBase64.length * 3) / 4);
    if (sizeBytes > 2 * 1024 * 1024) {
      return Response.json({ error: 'צילום הדרכון גדול מ-2MB' }, { status: 422 });
    }
  }

  // --- Build request ID ---
  const requestId = randomId();
  const timestamp = new Date().toLocaleString('he-IL', { timeZone: 'Asia/Jerusalem' });

  // --- Build email HTML (all values escaped; empty fields show "—") ---
  const htmlBody = `<!DOCTYPE html>
<html dir="rtl" lang="he">
<head><meta charset="UTF-8"><style>
  body{font-family:Arial,sans-serif;background:#f5f5f5;color:#333;direction:rtl;margin:0;padding:20px}
  .container{max-width:700px;margin:0 auto;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 2px 12px rgba(0,0,0,.1)}
  .test-banner{background:#f59e0b;color:#1a2535;padding:10px 24px;font-weight:bold;text-align:center;font-size:14px}
  .header{background:#1a2535;color:#c9a84c;padding:24px}
  .header h1{margin:0;font-size:22px}
  .header p{margin:4px 0 0;color:rgba(245,240,232,.6);font-size:13px}
  .section{padding:18px 24px;border-bottom:1px solid #eee}
  .section h2{color:#1a2535;font-size:15px;margin:0 0 12px;border-right:4px solid #c9a84c;padding-right:8px}
  .row{display:flex;justify-content:space-between;padding:5px 0;font-size:14px;gap:16px;border-bottom:1px solid #f5f5f5}
  .label{color:#888;flex-shrink:0;min-width:140px}
  .value{font-weight:600;text-align:left;word-break:break-all}
  .total{background:#c9a84c;color:#1a2535;padding:16px 24px;display:flex;justify-content:space-between;align-items:center}
  .footer{padding:12px 24px;font-size:12px;color:#aaa;text-align:center}
</style></head>
<body>
<div class="container">
  <div class="test-banner">⚠️ [TEST] בקשת בדיקה בלבד — לא תטופל ולא תישלח ויזה</div>
  <div class="header">
    <h1>[TEST] בקשת ויזה — סוליסט וייטנאם</h1>
    <p>${esc(timestamp)} | מזהה: ${esc(requestId)}</p>
  </div>

  <div class="section">
    <h2>סוג ויזה ועיבוד</h2>
    ${row('סוג ויזה', visaTypeMap[data.visaType] || data.visaType)}
    ${row('מהירות עיבוד', processingMap[data.processing] || data.processing)}
  </div>

  <div class="section">
    <h2>פרטים אישיים</h2>
    ${row('שם בעברית', [data.firstNameHe, data.lastNameHe].filter(Boolean).join(' '))}
    ${row('שם באנגלית (כבדרכון)', [data.firstNameEn, data.lastNameEn].filter(Boolean).join(' '))}
    ${row('תאריך לידה', data.birthDate)}
    ${row('מין', genderMap[data.gender] || data.gender)}
    ${row('מצב משפחתי', maritalMap[data.maritalStatus] || data.maritalStatus)}
    ${row('עיסוק', data.occupation)}
  </div>

  <div class="section">
    <h2>פרטי דרכון</h2>
    ${row('מספר דרכון', data.passportNumber)}
    ${row('תאריך הוצאה', data.passportIssueDate)}
    ${row('תאריך פקיעה', data.passportExpiry)}
  </div>

  <div class="section">
    <h2>פרטי נסיעה</h2>
    ${row('תאריך כניסה לוייטנאם', data.entryDate)}
    ${row('תאריך יציאה מוייטנאם', data.exitDate)}
    ${row('נמל כניסה', data.entryPort)}
    ${row('שם מלון / הוסטל', data.hotelName)}
    ${row('כתובת מלון', data.hotelAddress)}
  </div>

  <div class="section">
    <h2>פרטי קשר</h2>
    ${row('אימייל', data.email)}
    ${row('טלפון', data.phone)}
    ${row('WhatsApp', data.whatsapp || null)}
    ${row('הערות', data.notes || null)}
  </div>

  <div class="section">
    <h2>מסמכים מצורפים</h2>
    ${row('תמונת פנים', data.portraitPhotoName ? `✅ מצורף: ${data.portraitPhotoName}` : '❌ לא צורף')}
    ${row('צילום דרכון', data.passportPhotoName ? `✅ מצורף: ${data.passportPhotoName}` : '❌ לא צורף')}
  </div>

  <div class="total">
    <span>מזהה בקשת בדיקה</span>
    <span style="font-family:monospace">${esc(requestId)}</span>
  </div>
  <div class="footer">
    בקשה זו נשלחה דרך מסלול TEST בלבד. אין לטפל בה כבקשת ויזה אמיתית.
  </div>
</div>
</body></html>`;

  // --- Attachments ---
  const attachments = [];
  if (data.portraitPhotoBase64 && data.portraitPhotoName) {
    attachments.push({
      filename: `portrait_${data.portraitPhotoName.replace(/[^a-zA-Z0-9._-]/g, '_')}`,
      content:  data.portraitPhotoBase64,
    });
  }
  if (data.passportPhotoBase64 && data.passportPhotoName) {
    attachments.push({
      filename: `passport_${data.passportPhotoName.replace(/[^a-zA-Z0-9._-]/g, '_')}`,
      content:  data.passportPhotoBase64,
    });
  }

  // --- Dev bypass: no API key → simulation, do NOT return regular success ---
  const apiKey    = (process.env.RESEND_API_KEY || '').trim();
  const fromEmail = (process.env.RESEND_FROM_EMAIL || 'onboarding@resend.dev').trim();

  if (!apiKey) {
    console.log('[test] No RESEND_API_KEY — returning simulation (no email sent)');
    return Response.json({
      simulation: true,
      requestId,
    });
  }

  // --- Send via Resend ---
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from:       `Soloist Vietnam TEST <${fromEmail}>`,
        to:         ['soloistour@gmail.com'],
        reply_to:   data.email,
        subject:    `[TEST] ויזה: ${data.firstNameEn} ${data.lastNameEn} | ${visaTypeMap[data.visaType] || data.visaType} | ${requestId}`,
        html:       htmlBody,
        attachments: attachments.length > 0 ? attachments : undefined,
      }),
    });

    if (!res.ok) {
      const errBody = await res.text();
      console.error('[test] Resend error:', res.status, errBody);
      return Response.json({ error: 'שגיאה בשליחת המייל. נסו שנית.' }, { status: 500 });
    }

    // Note: Resend accepting the request does NOT guarantee inbox delivery.
    return Response.json({
      success: true,
      requestId,
      // Separation of concerns: provider accepted != inbox delivery
      providerAccepted: true,
    });
  } catch (error) {
    console.error('[test] submission error:', error?.message || error);
    return Response.json({ error: 'שגיאה בשליחת המייל. נסו שנית.' }, { status: 500 });
  }
}
