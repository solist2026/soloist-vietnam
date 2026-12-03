/**
 * One-time setup: copies Tesseract.js worker + core WASM files from node_modules
 * to public/tesseract/ and downloads the eng.traineddata.gz language file.
 *
 * Run once: node scripts/setup-tesseract.mjs
 *
 * After running, all OCR scanning works without any CDN calls.
 * public/tesseract/ is in .gitignore — rerun this script after a fresh clone.
 */
import { existsSync, mkdirSync, copyFileSync, readFileSync, unlinkSync } from 'node:fs';
import { createWriteStream } from 'node:fs';
import { createHash } from 'node:crypto';
import { get as httpsGet } from 'node:https';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');

function ensureDir(dir) {
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
}

function copyFile(src, dest) {
  if (!existsSync(src)) {
    console.error(`  ✗ source not found: ${src}`);
    process.exit(1);
  }
  copyFileSync(src, dest);
  console.log(`  ✓ ${dest.replace(root, '').replace(/\\/g, '/')}`);
}

function download(url, dest) {
  return new Promise((resolve, reject) => {
    if (existsSync(dest)) {
      console.log(`  ✓ already exists: ${dest.replace(root, '').replace(/\\/g, '/')}`);
      return resolve();
    }
    console.log(`  ↓ downloading ${url}`);
    const file = createWriteStream(dest);
    function request(urlStr) {
      httpsGet(urlStr, res => {
        if (res.statusCode === 301 || res.statusCode === 302) {
          return request(res.headers.location);
        }
        if (res.statusCode !== 200) {
          return reject(new Error(`HTTP ${res.statusCode} from ${urlStr}`));
        }
        res.pipe(file);
        file.on('finish', () => {
          file.close();
          console.log(`  ✓ ${dest.replace(root, '').replace(/\\/g, '/')}`);
          resolve();
        });
        file.on('error', reject);
      }).on('error', reject);
    }
    request(url);
  });
}

// ---------------------------------------------------------------------------

console.log('\n[1/3] Worker script');
const workerDir = resolve(root, 'public/tesseract');
ensureDir(workerDir);
copyFile(
  resolve(root, 'node_modules/tesseract.js/dist/worker.min.js'),
  resolve(workerDir, 'worker.min.js'),
);

// ---------------------------------------------------------------------------

console.log('\n[2/3] Core WASM files (LSTM engine, SIMD + non-SIMD)');
const coreDir = resolve(root, 'public/tesseract/core');
ensureDir(coreDir);

const coreSrc = resolve(root, 'node_modules/tesseract.js-core');
// SIMD path (modern browsers — preferred)
copyFile(resolve(coreSrc, 'tesseract-core-simd-lstm.wasm.js'),  resolve(coreDir, 'tesseract-core-simd-lstm.wasm.js'));
copyFile(resolve(coreSrc, 'tesseract-core-simd-lstm.wasm'),     resolve(coreDir, 'tesseract-core-simd-lstm.wasm'));
// Non-SIMD fallback
copyFile(resolve(coreSrc, 'tesseract-core-lstm.wasm.js'),       resolve(coreDir, 'tesseract-core-lstm.wasm.js'));
copyFile(resolve(coreSrc, 'tesseract-core-lstm.wasm'),          resolve(coreDir, 'tesseract-core-lstm.wasm'));

// ---------------------------------------------------------------------------

console.log('\n[3/3] Language data (eng, LSTM best_int, gzipped ≈ 2 MB)');
const langDir = resolve(root, 'public/tesseract/lang');
ensureDir(langDir);
// Source: official tesseract.js-data package on jsDelivr CDN.
// This download only happens during developer setup, NOT during OCR scanning.
await download(
  'https://cdn.jsdelivr.net/npm/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz',
  resolve(langDir, 'eng.traineddata.gz'),
);

// ---------------------------------------------------------------------------

console.log('\n[4/4] Verifying language file integrity (SHA-256)');
const EXPECTED_SHA256 = '45b4cb346724ac1774f1c36f42f182b887bcdb28ebe63e6fff90ac41f3fcff91';
const langFilePath = resolve(langDir, 'eng.traineddata.gz');
const fileBytes = readFileSync(langFilePath);
const actualHash = createHash('sha256').update(fileBytes).digest('hex');
if (actualHash !== EXPECTED_SHA256) {
  console.error(`  ✗ SHA-256 mismatch!`);
  console.error(`    expected: ${EXPECTED_SHA256}`);
  console.error(`    actual:   ${actualHash}`);
  try { unlinkSync(langFilePath); } catch { /* ignore */ }
  console.error('  Deleted corrupt file. Rerun to retry download.');
  process.exit(1);
}
console.log(`  ✓ SHA-256 verified`);

// ---------------------------------------------------------------------------

console.log('\n✅  Setup complete. Run: npm run dev\n');
