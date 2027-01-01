import yauzl from 'yauzl';
import path from 'node:path';

const IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp', '.bmp']);
const SKIP_DIRS = ['__MACOSX/', '__MACOSX\\'];
const SKIP_FILES = new Set(['.DS_Store', 'Thumbs.db', 'desktop.ini']);

/**
 * Buka ZIP dengan lazyEntries — entry dibaca on-demand,
 * jadi tidak load seluruh ZIP ke memory.
 * autoClose: false supaya ZIP tetap terbuka saat kita
 * streaming entry satu per satu ke FFmpeg.
 */
export function openZip(zipPath) {
  return new Promise((resolve, reject) => {
    yauzl.open(zipPath, { lazyEntries: true, autoClose: false }, (err, zip) => {
      if (err) return reject(err);
      resolve(zip);
    });
  });
}

/**
 * Kumpulkan semua entry gambar (rekursif), skip file non-gambar
 * dan artefak OS.
 */
export function listImageEntries(zip) {
  return new Promise((resolve, reject) => {
    const entries = [];
    zip.on('entry', (entry) => {
      if (!shouldSkip(entry)) entries.push(entry);
      zip.readEntry();
    });
    zip.on('end', () => resolve(entries));
    zip.on('error', reject);
    zip.readEntry();
  });
}

function shouldSkip(entry) {
  const name = entry.fileName;
  if (name.endsWith('/')) return true;               // direktori
  if (SKIP_DIRS.some((p) => name.startsWith(p))) return true;
  const base = path.posix.basename(name);
  if (SKIP_FILES.has(base)) return true;
  const ext = path.posix.extname(name).toLowerCase();
  return !IMAGE_EXT.has(ext);
}

/**
 * Mode sorting:
 *   'natural'   → frame_2.png sebelum frame_10.png (default)
 *   'timestamp' → deteksi YYYYMMDD_HHmmSS di mana pun dalam
 *                 nama file, fallback ke natural sort
 *   'zip'       → sesuai urutan asli di dalam ZIP
 */
export function sortEntries(entries, mode = 'natural') {
  if (mode === 'zip') return [...entries];

  const keyed = entries.map((entry) => ({
    entry,
    name: path.posix.basename(entry.fileName),
  }));

  if (mode === 'timestamp') {
    keyed.sort((a, b) => {
      const ta = extractTimestamp(a.name);
      const tb = extractTimestamp(b.name);
      if (ta && tb) return ta.localeCompare(tb);
      if (ta) return -1;                              // yang punya timestamp duluan
      if (tb) return 1;
      return naturalCompare(a.name, b.name);
    });
  } else {
    keyed.sort((a, b) => naturalCompare(a.name, b.name));
  }

  return keyed.map((x) => x.entry);
}

// Cari pola YYYYMMDD_HHmmSS di mana pun.
// Match: "IMG_20260101_143022.jpg", "20260101_143022.png", "MA_20260101_143022_v2.png"
const TS_RE = /(\d{8})_(\d{6})/;

function extractTimestamp(name) {
  const m = name.match(TS_RE);
  return m ? m[1] + m[2] : null;
}

function naturalCompare(a, b) {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}

/**
 * Buka read stream untuk satu entry. Dipakai untuk streaming
 * frame ke stdin FFmpeg satu per satu, dengan backpressure.
 */
export function openEntryStream(zip, entry) {
  return new Promise((resolve, reject) => {
    zip.openReadStream(entry, (err, stream) => {
      if (err) return reject(err);
      resolve(stream);
    });
  });
}