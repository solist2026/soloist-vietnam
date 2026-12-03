'use strict';

/**
 * ICAO Doc 9303 TD3 MRZ parser.
 * No external dependencies. Pure functions — safe in browser and Node.
 *
 * TD3 format: 2 lines × 44 characters.
 * Supported document types: P (passport) and I (ID/travel doc).
 * Does NOT verify document authenticity — only structural / check-digit validity.
 */

// ---------------------------------------------------------------------------
// Core algorithm
// ---------------------------------------------------------------------------

const WEIGHT = [7, 3, 1];

/**
 * ICAO check digit for a string.
 * Characters: 0-9 → face value, A-Z → 10-35, '<' → 0.
 * Returns a single digit 0-9.
 * @param {string} str
 * @returns {number}
 */
function checkDigit(str) {
  let sum = 0;
  for (let i = 0; i < str.length; i++) {
    const c = str[i];
    let val;
    if (c >= '0' && c <= '9') val = c.charCodeAt(0) - 48;
    else if (c >= 'A' && c <= 'Z') val = c.charCodeAt(0) - 55; // A=10
    else val = 0; // '<' and unrecognised
    sum += val * WEIGHT[i % 3];
  }
  return sum % 10;
}

// ---------------------------------------------------------------------------
// Name parsing
// ---------------------------------------------------------------------------

/**
 * Parse surname and given names from the 39-char name field (line 1, cols 6-44).
 * Names are separated by '<<'; spaces within a name part are '<'.
 * @param {string} field - 39 characters
 * @returns {{ surname: string, givenNames: string }}
 */
function parseNames(field) {
  const sep = field.indexOf('<<');
  if (sep === -1) {
    return { surname: field.replace(/</g, ' ').trim(), givenNames: '' };
  }
  const surname = field.slice(0, sep).replace(/</g, ' ').trim();
  const givenNames = field.slice(sep + 2).replace(/</g, ' ').replace(/\s+/g, ' ').trim();
  return { surname, givenNames };
}

// ---------------------------------------------------------------------------
// Date parsing (century disambiguation)
// ---------------------------------------------------------------------------

/**
 * Parse a 6-digit YYMMDD date from MRZ with century disambiguation.
 *
 * Birth dates: if YY > current 2-digit year → previous century.
 * Expiry dates: if the full year would be more than 10 years in the past → next century.
 * When the result is genuinely ambiguous (birth year equals current year) the
 * `ambiguous` flag is set so callers can ask for confirmation.
 *
 * @param {string} yymmdd - e.g. "900115"
 * @param {'birth'|'expiry'} type
 * @param {number} referenceYear - 4-digit year (default: current year)
 * @returns {{ iso: string, year: number, month: string, day: string, ambiguous: boolean, raw: string }}
 */
function parseMrzDate(yymmdd, type, referenceYear) {
  const refYear = referenceYear || new Date().getFullYear();
  const yy = parseInt(yymmdd.slice(0, 2), 10);
  const mm = yymmdd.slice(2, 4);
  const dd = yymmdd.slice(4, 6);
  const century = Math.floor(refYear / 100);
  const refYY = refYear % 100;

  let year;
  let ambiguous = false;

  if (type === 'birth') {
    if (yy > refYY) {
      year = (century - 1) * 100 + yy;
    } else if (yy === refYY) {
      year = century * 100 + yy;
      ambiguous = true; // born exactly this year — confirm with user
    } else {
      year = century * 100 + yy;
    }
    if (refYear - year > 120) ambiguous = true; // implausibly old
  } else {
    year = century * 100 + yy;
    // If expiry would be more than 10 years in the past, assume next century
    if (year < refYear - 10) {
      year = (century + 1) * 100 + yy;
    }
  }

  return {
    iso: `${year}-${mm}-${dd}`,
    year,
    month: mm,
    day: dd,
    ambiguous,
    raw: yymmdd,
  };
}

// ---------------------------------------------------------------------------
// MRZ line detection
// ---------------------------------------------------------------------------

/**
 * Find a valid TD3 MRZ pair in raw OCR text.
 * Returns [line1, line2] where each is exactly 44 uppercase chars [A-Z0-9<],
 * or null if not found.
 * Does not validate check digits here — that's done in parseTD3Lines.
 * @param {string} text
 * @returns {string[]|null}
 */
function findMrzLines(text) {
  const MRZ_LINE_RE = /^[A-Z0-9<]{44}$/;
  const lines = text
    .split(/\r?\n/)
    .map(l => l.replace(/\s+/g, '').toUpperCase())
    .filter(l => MRZ_LINE_RE.test(l));

  for (let i = 0; i < lines.length - 1; i++) {
    const l1 = lines[i];
    const l2 = lines[i + 1];

    // Line 1: document type must be a letter; positions 3-5 (issuing state) must be letters/<
    if (!/^[A-Z]/.test(l1)) continue;
    // Line 2: check digit positions (10, 20, 28) must be digits
    if (!/^\d$/.test(l2[9]) || !/^\d$/.test(l2[19]) || !/^\d$/.test(l2[27])) continue;

    return [l1, l2];
  }
  return null;
}

// ---------------------------------------------------------------------------
// TD3 parsing
// ---------------------------------------------------------------------------

/**
 * Parse a TD3 MRZ line pair into a structured result.
 *
 * @param {string[]} lines - [line1, line2], each exactly 44 chars
 * @param {number} [referenceYear] - override current year (useful in tests)
 * @returns {object}
 */
function parseTD3Lines(lines, referenceYear) {
  const [l1, l2] = lines;

  // Line 2 fields (0-indexed)
  const docNumber    = l2.slice(0, 9);    // positions 1-9
  const docCd        = parseInt(l2[9], 10); // position 10
  const nationality  = l2.slice(10, 13);  // positions 11-13
  const dob          = l2.slice(13, 19);  // positions 14-19
  const dobCd        = parseInt(l2[19], 10); // position 20
  const sex          = l2[20];             // position 21
  const expiry       = l2.slice(21, 27);  // positions 22-27
  const expCd        = parseInt(l2[27], 10); // position 28
  const optional     = l2.slice(28, 42);  // positions 29-42
  const optCd        = parseInt(l2[42], 10); // position 43
  const compositeCd  = parseInt(l2[43], 10); // position 44

  // Composite covers: doc+CD (1-10) + DOB+CD (14-20) + expiry+CD (22-28) + optional+CD (29-43)
  const compositeStr = l2.slice(0, 10) + l2.slice(13, 20) + l2.slice(21, 43);

  const checks = {
    documentNumber: checkDigit(docNumber)   === docCd,
    dateOfBirth:    checkDigit(dob)         === dobCd,
    expiryDate:     checkDigit(expiry)      === expCd,
    optional:       checkDigit(optional)    === optCd,
    composite:      checkDigit(compositeStr) === compositeCd,
  };

  // Line 1 fields
  const { surname, givenNames } = parseNames(l1.slice(5));
  const issuingState = l1.slice(2, 5).replace(/</g, '');
  const docType      = l1[0];

  const dobParsed    = parseMrzDate(dob,    'birth',  referenceYear);
  const expiryParsed = parseMrzDate(expiry, 'expiry', referenceYear);

  let sexNorm = 'unspecified';
  if (sex === 'M') sexNorm = 'M';
  else if (sex === 'F') sexNorm = 'F';

  return {
    valid:          Object.values(checks).every(Boolean),
    checks,
    documentType:   docType,
    issuingState,
    surname,
    givenNames,
    // Keep as string — leading zeros must be preserved
    documentNumber: docNumber.replace(/</g, ''),
    nationality:    nationality.replace(/</g, ''),
    dateOfBirth:    dobParsed,
    sex:            sexNorm,
    expiryDate:     expiryParsed,
    rawLines:       { line1: l1, line2: l2 },
  };
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Extract and parse a TD3 MRZ from raw OCR text.
 * Returns null if no valid MRZ structure is found.
 * A non-null result with `valid: false` means lines were found but check digits failed.
 *
 * @param {string} text - raw OCR output
 * @param {number} [referenceYear] - override current year (for testing)
 * @returns {object|null}
 */
function parseMRZ(text, referenceYear) {
  const lines = findMrzLines(text);
  if (!lines) return null;
  return parseTD3Lines(lines, referenceYear);
}

module.exports = { parseMRZ, parseTD3Lines, checkDigit, parseMrzDate, findMrzLines };
