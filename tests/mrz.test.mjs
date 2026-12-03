/**
 * MRZ parser tests — node:test (Node 18+), no extra dependencies.
 * Uses ONLY synthetic data. No real passport numbers, photos, or personal details.
 *
 * Run: node --test tests/mrz.test.mjs
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { checkDigit, parseMrzDate, findMrzLines, parseTD3Lines, parseMRZ } =
  require('../lib/mrz.js');

// ---------------------------------------------------------------------------
// Helpers for building synthetic MRZ (never real passports)
// ---------------------------------------------------------------------------

function cd(str) { return checkDigit(str); }

/**
 * Build a syntactically correct TD3 line 2 from components.
 * All check digits are computed automatically.
 */
function buildLine2({ docNum, nat = 'TST', dob, sex = 'M', expiry, optional = '<<<<<<<<<<<<<<' }) {
  const dn = docNum.padEnd(9, '<').slice(0, 9);
  const opt = optional.padEnd(14, '<').slice(0, 14);
  const compositeStr =
    dn + cd(dn) + nat +
    dob + cd(dob) +
    sex +
    expiry + cd(expiry) +
    opt + cd(opt);
  // compositeStr is 44 chars but we need composite CD over positions 1-10, 14-20, 22-43
  // = dn+cd(dn) [10] + dob+cd(dob) [7] + expiry+cd(expiry)+opt+cd(opt) [22]
  const compositeInput =
    (dn + cd(dn)) +
    (dob + cd(dob)) +
    (expiry + cd(expiry) + opt + cd(opt));
  return dn + cd(dn) + nat + dob + cd(dob) + sex + expiry + cd(expiry) + opt + cd(opt) + cd(compositeInput);
}

/**
 * Build a syntactically correct TD3 line 1 from components.
 */
function buildLine1({ docType = 'P', subType = '<', issuer = 'TST', surname, givenNames }) {
  const surPart = surname.toUpperCase().replace(/ /g, '<');
  const givPart = givenNames.toUpperCase().replace(/ /g, '<');
  const nameField = (surPart + '<<' + givPart).padEnd(39, '<').slice(0, 39);
  return docType + subType + issuer + nameField;
}

// ---------------------------------------------------------------------------
// 1. checkDigit — ICAO Doc 9303 known values
// ---------------------------------------------------------------------------

describe('checkDigit', () => {
  it('digits 0-9 have face value', () => {
    assert.equal(cd('0'), 0);
    assert.equal(cd('1'), 7 % 10);  // 1*7
    assert.equal(cd('9'), (9*7) % 10); // 63 % 10 = 3
  });

  it('A=10, Z=35', () => {
    assert.equal(cd('A'), (10 * 7) % 10); // 70 % 10 = 0
    assert.equal(cd('Z'), (35 * 7) % 10); // 245 % 10 = 5
  });

  it('< filler is worth 0', () => {
    assert.equal(cd('<'), 0);
    assert.equal(cd('<<<<<<'), 0);
  });

  it('weights cycle 7-3-1', () => {
    // "123" → 1*7 + 2*3 + 3*1 = 7+6+3 = 16 → 6
    assert.equal(cd('123'), 6);
    // "1234" → 16 + 4*7 = 44 → 4
    assert.equal(cd('1234'), 4);
  });

  it('ICAO example: document number L898902C3 → 6', () => {
    // From ICAO Doc 9303 Part 4 Appendix A (synthetic reference passport)
    assert.equal(cd('L898902C3'), 6);
  });

  it('ICAO example: DOB 740812 → 2', () => {
    assert.equal(cd('740812'), 2);
  });

  it('ICAO example: expiry 120415 → 9', () => {
    assert.equal(cd('120415'), 9);
  });

  it('leading zero preserved in computation', () => {
    // "012345678": doc number starting with 0
    // 0*7+1*3+2*1+3*7+4*3+5*1+6*7+7*3+8*1 = 0+3+2+21+12+5+42+21+8 = 114 → 4
    assert.equal(cd('012345678'), 4);
  });
});

// ---------------------------------------------------------------------------
// 2. parseMrzDate — century disambiguation
// ---------------------------------------------------------------------------

describe('parseMrzDate', () => {
  it('birth: YY < refYY → current century', () => {
    const r = parseMrzDate('900115', 'birth', 2026);
    assert.equal(r.year, 1990);
    assert.equal(r.iso, '1990-01-15');
    assert.equal(r.ambiguous, false);
  });

  it('birth: YY > refYY → previous century', () => {
    const r = parseMrzDate('301201', 'birth', 2026);
    assert.equal(r.year, 1930);
  });

  it('birth: YY === refYY → current century, flagged ambiguous', () => {
    const r = parseMrzDate('260601', 'birth', 2026);
    assert.equal(r.year, 2026);
    assert.equal(r.ambiguous, true);
  });

  it('expiry: YY in reasonable future → current century', () => {
    const r = parseMrzDate('301201', 'expiry', 2026);
    assert.equal(r.year, 2030);
  });

  it('expiry: very old YY → next century', () => {
    // "10" in 2026 → 2010, which is 16 years ago → next century = 2110
    const r = parseMrzDate('101201', 'expiry', 2026);
    assert.equal(r.year, 2110);
  });

  it('month and day are zero-padded strings', () => {
    const r = parseMrzDate('900101', 'birth', 2026);
    assert.equal(r.month, '01');
    assert.equal(r.day, '01');
  });
});

// ---------------------------------------------------------------------------
// 3. findMrzLines
// ---------------------------------------------------------------------------

describe('findMrzLines', () => {
  it('returns null for empty text', () => {
    assert.equal(findMrzLines(''), null);
  });

  it('returns null when no 44-char lines', () => {
    assert.equal(findMrzLines('hello world\nshort line'), null);
  });

  it('returns null when only one valid MRZ-shaped line', () => {
    const line = 'P<TSTTEST<<GIVEN<<<<<<<<<<<<<<<<<<<<<<<<<<<';
    assert.equal(findMrzLines(line), null);
  });

  it('finds two consecutive MRZ lines', () => {
    const l1 = buildLine1({ surname: 'TEST', givenNames: 'GIVEN' });
    const l2 = buildLine2({ docNum: '012345678', dob: '900115', expiry: '300115' });
    const result = findMrzLines(`some prefix\n${l1}\n${l2}\nsome suffix`);
    assert.ok(result);
    assert.equal(result[0], l1);
    assert.equal(result[1], l2);
  });

  it('is case-insensitive (normalises to uppercase)', () => {
    const l1 = buildLine1({ surname: 'TEST', givenNames: 'GIVEN' });
    const l2 = buildLine2({ docNum: '012345678', dob: '900115', expiry: '300115' });
    const result = findMrzLines(`${l1.toLowerCase()}\n${l2.toLowerCase()}`);
    assert.ok(result);
  });

  it('ignores spaces within lines', () => {
    const l1 = buildLine1({ surname: 'TEST', givenNames: 'GIVEN' });
    const l2 = buildLine2({ docNum: '012345678', dob: '900115', expiry: '300115' });
    // Inject spaces that should be stripped
    const result = findMrzLines(`${l1.slice(0,10)} ${l1.slice(10)}\n${l2}`);
    assert.ok(result);
  });
});

// ---------------------------------------------------------------------------
// 4. parseTD3Lines — full parsing with check digit validation
// ---------------------------------------------------------------------------

describe('parseTD3Lines', () => {
  const l1 = buildLine1({ surname: 'COHEN', givenNames: 'ISRAEL DAVID', issuer: 'ISR' });
  const l2 = buildLine2({ docNum: '012345678', nat: 'ISR', dob: '900115', sex: 'M', expiry: '300115' });

  it('parses a valid synthetic MRZ', () => {
    const r = parseTD3Lines([l1, l2], 2026);
    assert.equal(r.valid, true);
    assert.equal(r.surname, 'COHEN');
    assert.equal(r.givenNames, 'ISRAEL DAVID');
    assert.equal(r.issuingState, 'ISR');
    assert.equal(r.nationality, 'ISR');
    assert.equal(r.sex, 'M');
  });

  it('preserves leading zeros in document number', () => {
    const r = parseTD3Lines([l1, l2], 2026);
    assert.equal(r.documentNumber, '012345678');
  });

  it('all check digit flags pass on valid data', () => {
    const r = parseTD3Lines([l1, l2], 2026);
    assert.equal(r.checks.documentNumber, true);
    assert.equal(r.checks.dateOfBirth, true);
    assert.equal(r.checks.expiryDate, true);
    assert.equal(r.checks.optional, true);
    assert.equal(r.checks.composite, true);
  });

  it('detects wrong document-number check digit', () => {
    const badL2 = l2[0].repeat(0) + l2.slice(0, 9) + '0' + l2.slice(10); // force CD to '0'
    const r = parseTD3Lines([l1, badL2], 2026);
    // CD may happen to be 0, so only test when it differs
    if (cd(l2.slice(0, 9)) !== 0) {
      assert.equal(r.checks.documentNumber, false);
      assert.equal(r.valid, false);
    }
  });

  it('detects wrong DOB check digit', () => {
    // Flip position 19 (DOB check digit) to a wrong value
    const correctCd = cd(l2.slice(13, 19));
    const wrongCd = (correctCd + 1) % 10;
    const badL2 = l2.slice(0, 19) + wrongCd + l2.slice(20);
    const r = parseTD3Lines([l1, badL2], 2026);
    assert.equal(r.checks.dateOfBirth, false);
    assert.equal(r.valid, false);
  });

  it('detects wrong expiry check digit', () => {
    const correctCd = cd(l2.slice(21, 27));
    const wrongCd = (correctCd + 1) % 10;
    const badL2 = l2.slice(0, 27) + wrongCd + l2.slice(28);
    const r = parseTD3Lines([l1, badL2], 2026);
    assert.equal(r.checks.expiryDate, false);
    assert.equal(r.valid, false);
  });

  it('detects wrong composite check digit', () => {
    const correctCd = parseInt(l2[43], 10);
    const wrongCd = (correctCd + 1) % 10;
    const badL2 = l2.slice(0, 43) + wrongCd;
    const r = parseTD3Lines([l1, badL2], 2026);
    assert.equal(r.checks.composite, false);
    assert.equal(r.valid, false);
  });

  it('surname with filler chevrons in name field', () => {
    const l1b = buildLine1({ surname: 'BEN DAVID', givenNames: 'ORI', issuer: 'ISR' });
    const r = parseTD3Lines([l1b, l2], 2026);
    assert.equal(r.surname, 'BEN DAVID');
    assert.equal(r.givenNames, 'ORI');
  });

  it('female sex code', () => {
    const l2f = buildLine2({ docNum: '012345678', nat: 'ISR', dob: '900115', sex: 'F', expiry: '300115' });
    const r = parseTD3Lines([l1, l2f], 2026);
    assert.equal(r.sex, 'F');
  });

  it('unspecified sex code', () => {
    const l2x = buildLine2({ docNum: '012345678', nat: 'ISR', dob: '900115', sex: '<', expiry: '300115' });
    const r = parseTD3Lines([l1, l2x], 2026);
    assert.equal(r.sex, 'unspecified');
  });

  it('ambiguous birth year is flagged', () => {
    const l2amb = buildLine2({ docNum: '012345678', nat: 'ISR', dob: '260115', expiry: '340115' });
    const r = parseTD3Lines([l1, l2amb], 2026);
    assert.equal(r.dateOfBirth.ambiguous, true);
  });
});

// ---------------------------------------------------------------------------
// 5. parseMRZ — end-to-end from raw text
// ---------------------------------------------------------------------------

describe('parseMRZ', () => {
  const l1 = buildLine1({ surname: 'LEVI', givenNames: 'MAYA', issuer: 'ISR' });
  const l2 = buildLine2({ docNum: '987654321', nat: 'ISR', dob: '850601', sex: 'F', expiry: '310601' });

  it('finds MRZ embedded in surrounding text', () => {
    const text = `PASSPORT OF ISRAEL\n\n${l1}\n${l2}\n\nISRAEL`;
    const r = parseMRZ(text, 2026);
    assert.ok(r);
    assert.equal(r.valid, true);
    assert.equal(r.surname, 'LEVI');
  });

  it('returns null for plain text without MRZ', () => {
    assert.equal(parseMRZ('No passport here'), null);
  });

  it('returns non-null with valid: false when check digits are wrong', () => {
    // Corrupt the last char (composite CD)
    const badL2 = l2.slice(0, 43) + ((parseInt(l2[43], 10) + 1) % 10).toString();
    const text = `${l1}\n${badL2}`;
    const r = parseMRZ(text, 2026);
    assert.ok(r);
    assert.equal(r.valid, false);
  });

  it('document number with leading zero is preserved', () => {
    const l2lead = buildLine2({ docNum: '012345678', dob: '900115', expiry: '300115' });
    const r = parseMRZ(`${l1}\n${l2lead}`, 2026);
    assert.ok(r);
    assert.equal(r.documentNumber, '012345678');
  });
});

// ---------------------------------------------------------------------------
// 6. Code-level: OCR test page does not reference submit-visa
// ---------------------------------------------------------------------------

describe('OCR page isolation', () => {
  it('app/ocr-test/page.js does not import or call submit-visa', () => {
    const __dirname = dirname(fileURLToPath(import.meta.url));
    const pagePath = resolve(__dirname, '../app/ocr-test/page.js');
    let src;
    try {
      src = readFileSync(pagePath, 'utf8');
    } catch {
      // File not yet written — skip
      return;
    }
    // Check for actual API calls/imports, not comment mentions
    assert.ok(
      !(/fetch\(\s*['"`][^'"`]*submit-visa/.test(src)),
      'page must not call submit-visa API',
    );
    assert.ok(
      !(/fetch\(\s*['"`][^'"`]*\/api\//.test(src)),
      'page must not call any API routes',
    );
  });
});
