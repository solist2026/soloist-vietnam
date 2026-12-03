'use client';
/**
 * OCR experiment page — /ocr-test
 *
 * EXPERIMENT ONLY — not part of the live visa service.
 * Does NOT send images, text, or any form data to any server or analytics.
 * All OCR runs locally in the browser via Tesseract.js (WASM).
 * Does not use or call /api/submit-visa or any other API route.
 *
 * Run after: node scripts/setup-tesseract.mjs
 */
import { useState, useRef, useCallback } from 'react';
import { parseMRZ } from '@/lib/mrz';

const MAX_FILE_BYTES    = 5 * 1024 * 1024; // 5 MB
const MAX_DIMENSION_PX  = 5000;            // pixels per side
const MAX_MEGAPIXELS    = 25;              // total pixels
const SUPPORTED_TYPES   = new Set(['image/jpeg', 'image/png']);
const SUPPORTED_LABEL   = 'JPEG או PNG';

function loadAndCheckDimensions(file) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      if (img.width > MAX_DIMENSION_PX || img.height > MAX_DIMENSION_PX) {
        resolve(`תמונה גדולה מדי: ${img.width}×${img.height}px. מקסימום ${MAX_DIMENSION_PX}px לכל צלע.`);
      } else if ((img.width * img.height) > MAX_MEGAPIXELS * 1_000_000) {
        resolve(`תמונה גדולה מדי: ${(img.width * img.height / 1_000_000).toFixed(1)}MP. מקסימום ${MAX_MEGAPIXELS}MP.`);
      } else {
        resolve(null);
      }
    };
    img.onerror = () => { URL.revokeObjectURL(url); resolve('לא ניתן לפענח את התמונה.'); };
    img.src = url;
  });
}

const TESSERACT_CONFIG = {
  workerPath: '/tesseract/worker.min.js',
  langPath:   '/tesseract/lang',
  corePath:   '/tesseract/core',
  gzip:       true,
  cacheMethod: 'none', // no IndexedDB caching during this experiment
};

// ---------------------------------------------------------------------------
// Field definitions
// ---------------------------------------------------------------------------

const FIELD_DEFS = [
  { key: 'surname',        label: 'שם משפחה (כבדרכון)',  hint: 'אותיות לטיניות גדולות' },
  { key: 'givenNames',     label: 'שמות פרטיים',          hint: 'כפי שמופיע בדרכון' },
  { key: 'documentNumber', label: 'מספר דרכון',           hint: 'כולל אפסים מובילים' },
  { key: 'issuingState',   label: 'מדינה מנפיקה (קוד)',   hint: 'ISR = ישראל' },
  { key: 'nationality',    label: 'אזרחות (קוד)',          hint: 'ISR = ישראל' },
  { key: 'dateOfBirth',    label: 'תאריך לידה',           hint: 'YYYY-MM-DD' },
  { key: 'sex',            label: 'מין',                  hint: 'M / F / unspecified' },
  { key: 'expiryDate',     label: 'תאריך פקיעה',          hint: 'YYYY-MM-DD' },
];

function emptyFields() {
  return Object.fromEntries(FIELD_DEFS.map(f => [f.key, '']));
}

function fieldsFromParsed(parsed) {
  if (!parsed) return emptyFields();
  return {
    surname:        parsed.surname        || '',
    givenNames:     parsed.givenNames     || '',
    documentNumber: parsed.documentNumber || '',
    issuingState:   parsed.issuingState   || '',
    nationality:    parsed.nationality    || '',
    dateOfBirth:    parsed.dateOfBirth?.iso  || '',
    sex:            parsed.sex            || '',
    expiryDate:     parsed.expiryDate?.iso   || '',
  };
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function CheckBadge({ ok, label }) {
  return (
    <span className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full font-semibold ${ok ? 'bg-green-900/40 text-green-400' : 'bg-red-900/40 text-red-400'}`}>
      {ok ? '✓' : '✗'} {label}
    </span>
  );
}

function ProgressBar({ value }) {
  return (
    <div className="w-full h-2 bg-slate-700 rounded-full overflow-hidden">
      <div
        className="h-full bg-orange-400 transition-all duration-200"
        style={{ width: `${value}%` }}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main page
// ---------------------------------------------------------------------------

export default function OcrTestPage() {
  const [file,       setFile]       = useState(null);
  const [preview,    setPreview]    = useState(null);
  const [status,     setStatus]     = useState('idle'); // idle | loading | scanning | done | error
  const [progress,   setProgress]   = useState(0);
  const [statusMsg,  setStatusMsg]  = useState('');
  const [parsed,     setParsed]     = useState(null);
  const [fields,     setFields]     = useState(emptyFields());
  const [applied,    setApplied]    = useState(false);
  const [typeError,  setTypeError]  = useState('');
  const workerRef = useRef(null);

  // -------------------------------------------------------------------------
  // File selection
  // -------------------------------------------------------------------------

  const handleFileChange = useCallback(async (e) => {
    const f = e.target.files?.[0];
    const inputEl = e.target;
    setTypeError('');
    if (!f) return;

    if (!SUPPORTED_TYPES.has(f.type)) {
      setTypeError(`פורמט "${f.type || 'לא ידוע'}" אינו נתמך. יש להשתמש ב-${SUPPORTED_LABEL}.`);
      inputEl.value = '';
      return;
    }
    if (f.size > MAX_FILE_BYTES) {
      setTypeError(`הקובץ גדול מדי (${(f.size / 1024 / 1024).toFixed(1)} MB). מקסימום: 5 MB.`);
      inputEl.value = '';
      return;
    }

    const dimErr = await loadAndCheckDimensions(f);
    if (dimErr) {
      setTypeError(dimErr);
      inputEl.value = '';
      return;
    }

    if (preview) URL.revokeObjectURL(preview);
    setFile(f);
    setPreview(URL.createObjectURL(f));
    setParsed(null);
    setApplied(false);
    setStatus('idle');
    setProgress(0);
    setStatusMsg('');
    setFields(emptyFields());
  }, [preview]);

  // -------------------------------------------------------------------------
  // OCR scan
  // -------------------------------------------------------------------------

  const handleScan = useCallback(async () => {
    if (!file) return;
    setStatus('loading');
    setProgress(0);
    setStatusMsg('טוען מנוע OCR...');
    setParsed(null);
    setApplied(false);

    let worker = null;
    try {
      const { createWorker } = await import('tesseract.js');

      worker = await createWorker('eng', 1 /* OEM.LSTM_ONLY */, {
        ...TESSERACT_CONFIG,
        logger: (m) => {
          if (m.status === 'loading tesseract core') {
            setStatusMsg('טוען ליבת WASM...');
            setProgress(10);
          } else if (m.status === 'loading language traineddata') {
            setStatusMsg('טוען נתוני שפה...');
            setProgress(25);
          } else if (m.status === 'initializing api') {
            setStatusMsg('מאתחל...');
            setProgress(40);
          } else if (m.status === 'recognizing text') {
            setStatus('scanning');
            setStatusMsg('סורק...');
            setProgress(40 + Math.round(m.progress * 55));
          }
        },
      });

      workerRef.current = worker;

      await worker.setParameters({
        tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789<',
        tessedit_pageseg_mode:   '6', // Single uniform block of text
      });

      const { data } = await worker.recognize(file);

      await worker.terminate();
      workerRef.current = null;
      worker = null;

      setProgress(100);
      setStatusMsg('');
      setStatus('done');

      const result = parseMRZ(data.text);
      setParsed(result);
      setFields(fieldsFromParsed(result));
    } catch (err) {
      console.error('[OCR] error:', err?.message || err);
      setStatus('error');
      setStatusMsg('שגיאה בזיהוי. ניתן להזין ידנית.');
      if (worker) {
        try { await worker.terminate(); } catch { /* ignore */ }
        workerRef.current = null;
      }
    }
  }, [file]);

  // -------------------------------------------------------------------------
  // Field updates
  // -------------------------------------------------------------------------

  const updateField = (key, value) => {
    setFields(prev => ({ ...prev, [key]: value }));
    setApplied(false);
  };

  const handleApply = () => setApplied(true);

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------

  const busy = status === 'loading' || status === 'scanning';

  return (
    <div className="min-h-screen bg-[#0f1923] text-[#f5f0e8] p-4 md:p-8" dir="rtl">
      <div className="max-w-2xl mx-auto">

        {/* Header */}
        <div className="mb-8">
          <div className="inline-block bg-orange-500/20 text-orange-400 text-xs font-bold px-3 py-1 rounded-full mb-3 tracking-widest uppercase">
            ניסוי מקומי בלבד
          </div>
          <h1 className="text-2xl font-bold mb-2">ניסוי Tesseract.js — קריאת MRZ</h1>
          <p className="text-sm text-[#f5f0e8]/50 leading-relaxed">
            כל עיבוד מתבצע בדפדפן בלבד. התמונה לא נשלחת לשרת, למייל, לאנליטיקה
            או לאחסון קבוע. הדף אינו מחובר לשירות הוויזה הפעיל.
          </p>
        </div>

        {/* File upload */}
        <div className="bg-[#1a2535] rounded-2xl p-5 mb-5 border border-[#c9a84c]/10">
          <h2 className="font-bold text-[#c9a84c] mb-3">1. בחירת תמונה</h2>
          <p className="text-xs text-[#f5f0e8]/40 mb-3">
            {SUPPORTED_LABEL} בלבד • עד 5 MB • עד {MAX_DIMENSION_PX.toLocaleString()}px לכל צלע • HEIC ופורמטים אחרים אינם נתמכים
          </p>
          <input
            id="file-input"
            type="file"
            accept="image/jpeg,image/png"
            onChange={handleFileChange}
            disabled={busy}
            className="hidden"
          />
          <label
            htmlFor="file-input"
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm cursor-pointer transition-colors ${busy ? 'opacity-40 cursor-not-allowed' : 'bg-[#c9a84c] text-[#0f1923] hover:bg-[#b8963d]'}`}
          >
            📂 בחר קובץ
          </label>

          {typeError && (
            <p className="mt-2 text-red-400 text-sm">{typeError}</p>
          )}

          {file && (
            <p className="mt-2 text-xs text-[#f5f0e8]/50">
              נבחר: <span className="text-[#f5f0e8]/80">{file.name}</span>
              {' '}({(file.size / 1024).toFixed(0)} KB)
            </p>
          )}
        </div>

        {/* Preview */}
        {preview && (
          <div className="mb-5">
            <img
              src={preview}
              alt="תצוגה מקדימה"
              className="rounded-xl max-h-64 object-contain border border-[#c9a84c]/20 bg-black/20"
            />
          </div>
        )}

        {/* Scan button */}
        {file && (
          <div className="mb-5">
            <button
              onClick={handleScan}
              disabled={busy}
              className="bg-orange-500 hover:bg-orange-600 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold px-7 py-3 rounded-xl transition-colors text-sm"
            >
              {busy ? '...סורק' : '🔍 סרוק MRZ'}
            </button>
          </div>
        )}

        {/* Progress */}
        {busy && (
          <div className="mb-5">
            <ProgressBar value={progress} />
            <p className="text-xs text-[#f5f0e8]/50 mt-1">{statusMsg}</p>
          </div>
        )}

        {/* Error */}
        {status === 'error' && (
          <div className="bg-red-900/20 border border-red-700/40 rounded-xl p-4 mb-5 text-sm text-red-400">
            {statusMsg || 'שגיאה בזיהוי — הזינו את הפרטים ידנית למטה.'}
          </div>
        )}

        {/* Result */}
        {status === 'done' && (
          <div className="bg-[#1a2535] rounded-2xl p-5 mb-5 border border-[#c9a84c]/10">
            <h2 className="font-bold text-[#c9a84c] mb-3">2. תוצאות זיהוי</h2>

            {parsed === null && (
              <p className="text-sm text-red-400 mb-3">
                לא נמצאו שורות MRZ תקניות בתמונה. ניתן להזין ידנית.
              </p>
            )}

            {parsed && (
              <div className="mb-4">
                <div className="flex items-center gap-2 mb-3">
                  <span className={`font-bold text-sm ${parsed.valid ? 'text-green-400' : 'text-yellow-400'}`}>
                    {parsed.valid ? '✓ ספרות ביקורת: תקינות' : '⚠ ספרות ביקורת: שגיאה'}
                  </span>
                </div>
                {!parsed.valid && (
                  <div className="flex flex-wrap gap-1.5 mb-3">
                    {Object.entries(parsed.checks).map(([k, ok]) => (
                      <CheckBadge key={k} ok={ok} label={k} />
                    ))}
                  </div>
                )}
                {parsed.valid && (
                  <p className="text-xs text-[#f5f0e8]/40 mb-3">
                    אימות ספרות ביקורת אינו הוכחה לאותנטיות הדרכון.
                  </p>
                )}
              </div>
            )}

            {/* Editable fields */}
            <h3 className="font-semibold text-sm mb-3 text-[#f5f0e8]/70">
              {parsed ? 'ערכו ואשרו לפני שימוש' : 'הזינו ידנית'}
            </h3>
            <div className="flex flex-col gap-3">
              {FIELD_DEFS.map(f => (
                <div key={f.key}>
                  {f.key === 'dateOfBirth' && parsed?.dateOfBirth?.ambiguous && (
                    <div className="text-yellow-400 text-xs mb-1">
                      ⚠ שנת הלידה עמומה (שתי המאות אפשריות) — אשרו ידנית
                    </div>
                  )}
                  <label className="text-xs text-[#f5f0e8]/50 block mb-1">{f.label}</label>
                  <input
                    type="text"
                    value={fields[f.key]}
                    onChange={e => updateField(f.key, e.target.value)}
                    placeholder={f.hint}
                    className="w-full bg-[#0f1923] border border-[#c9a84c]/20 rounded-lg px-3 py-2 text-sm text-right focus:outline-none focus:border-[#c9a84c]"
                  />
                </div>
              ))}
            </div>

            <button
              onClick={handleApply}
              className="mt-4 bg-green-700 hover:bg-green-600 text-white font-bold px-6 py-2.5 rounded-xl text-sm transition-colors"
            >
              ✓ אישור הפרטים
            </button>

            {applied && (
              <div className="mt-3 bg-green-900/30 border border-green-700/40 rounded-xl p-4 text-sm text-green-400">
                <p className="font-bold mb-1">הפרטים אושרו (תצוגת ניסוי):</p>
                <pre className="text-xs font-mono whitespace-pre-wrap leading-relaxed text-green-300">
                  {JSON.stringify(fields, null, 2)}
                </pre>
              </div>
            )}
          </div>
        )}

        {/* Manual input fallback (always visible) */}
        {status !== 'done' && status !== 'scanning' && status !== 'loading' && (
          <div className="bg-[#1a2535] rounded-2xl p-5 border border-[#c9a84c]/10">
            <h2 className="font-bold text-[#c9a84c] mb-1">הזנה ידנית</h2>
            <p className="text-xs text-[#f5f0e8]/40 mb-3">
              ניתן להזין ישירות גם ללא סריקה
            </p>
            <div className="flex flex-col gap-3">
              {FIELD_DEFS.map(f => (
                <div key={f.key}>
                  <label className="text-xs text-[#f5f0e8]/50 block mb-1">{f.label}</label>
                  <input
                    type="text"
                    value={fields[f.key]}
                    onChange={e => updateField(f.key, e.target.value)}
                    placeholder={f.hint}
                    className="w-full bg-[#0f1923] border border-[#c9a84c]/20 rounded-lg px-3 py-2 text-sm text-right focus:outline-none focus:border-[#c9a84c]"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        <p className="text-center text-xs text-[#f5f0e8]/20 mt-8">
          ניסוי — feat/ocr-experiment — לא חלק מהשירות הפעיל
        </p>
      </div>
    </div>
  );
}
