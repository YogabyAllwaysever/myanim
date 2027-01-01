import { spawn } from 'node:child_process';
import { openEntryStream } from './zip.js';
import path from 'node:path';
import fs from 'node:fs';

/**
 * Render video dari ZIP entry list.
 * @param {object} opts
 * @param {object} opts.zip       - Objek yauzl yang masih terbuka
 * @param {Array}  opts.entries   - Entry hasil sorting
 * @param {string} opts.fps       - FPS efektif (mis. '0.2')
 * @param {string} opts.resolution- '1920x1080'
 * @param {string} opts.fit       - 'letterbox' | 'crop' | 'stretch'
 * @param {string} opts.bitrate   - '18M'
 * @param {string} opts.crf       - '18' (opsional)
 * @param {string} opts.cwd       - Root direktori proyek
 */
export async function renderVideo({ zip, entries, fps, resolution, fit, bitrate, crf, cwd }) {
  const buildDir = path.join(cwd, 'builds');
  const tmpDir = path.join(cwd, 'tmp');
  if (!fs.existsSync(buildDir)) fs.mkdirSync(buildDir, { recursive: true });
  if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true });

  const timestamp = formatTimestamp(new Date());
  const outputPath = path.join(buildDir, `MA_${timestamp}.mp4`);

  // Bangun video filter berdasarkan mode fit
  const filter = buildScaleFilter(resolution, fit);

  // Argumen FFmpeg
  const args = [
    '-y',                         // overwrite
    '-f', 'image2pipe',
    '-framerate', String(fps),    // 0.2 = 1 frame per 5 detik
    '-i', '-',                    // baca dari stdin
    '-vf', filter,
    '-c:v', 'libx264',
    '-b:v', bitrate,
    '-maxrate', bitrate,
    '-bufsize', `${parseInt(bitrate) * 2}M`,
    '-r', '30',                   // output standard supaya kompatibel
    '-pix_fmt', 'yuv420p',
    outputPath,
  ];

  // Kalau pakai CRF, override bitrate mode
  if (crf) {
    const idxBv = args.indexOf('-b:v');
    args.splice(idxBv, 2);        // hapus -b:v <val>
    const idxMax = args.indexOf('-maxrate');
    args.splice(idxMax, 2);
    const idxBuf = args.indexOf('-bufsize');
    args.splice(idxBuf, 2);
    args.splice(args.indexOf('-c:v') + 2, 0, '-crf', String(crf));
  }

  console.log(`▸ Menyalurkan ${entries.length} frame ke FFmpeg...`);
  console.log(`  Output: ${path.relative(cwd, outputPath)}`);

  const ffmpeg = spawn('ffmpeg', args, { stdio: ['pipe', 'ignore', 'pipe'] });

  // Tangkap stderr FFmpeg untuk debugging jika gagal
  let ffmpegErr = '';
  ffmpeg.stderr.on('data', (chunk) => { ffmpegErr += chunk.toString(); });

  let done = 0;
  const total = entries.length;

  for (const entry of entries) {
    const stream = await openEntryStream(zip, entry);
    await pipeWithBackpressure(stream, ffmpeg.stdin);
    done++;
    printProgress(done, total);
  }

  ffmpeg.stdin.end();

  return new Promise((resolve, reject) => {
    ffmpeg.on('close', (code) => {
      process.stdout.write('\n');
      if (code === 0) {
        resolve(outputPath);
      } else {
        reject(new Error(`FFmpeg keluar dengan kode ${code}.\n${ffmpegErr.split('\n').slice(-5).join('\n')}`));
      }
    });
    ffmpeg.on('error', reject);
  });
}

/**
 * Pipe stream ke writable dengan backpressure.
 * Tanpa ini, RAM bisa meledak kalau ZIP besar.
 */
function pipeWithBackpressure(readable, writable) {
  return new Promise((resolve, reject) => {
    readable.on('data', (chunk) => {
      if (!writable.write(chunk)) {
        readable.pause();
        writable.once('drain', () => readable.resume());
      }
    });
    readable.on('end', resolve);
    readable.on('error', reject);
    writable.on('error', reject);
  });
}

function buildScaleFilter(resolution, fit) {
  const [w, h] = resolution.split('x').map(Number);
  const base = `scale=${w}:${h}`;
  if (fit === 'stretch') return base;
  if (fit === 'crop') return `${base}:force_original_aspect_ratio=increase,crop=${w}:${h}`;
  // default: letterbox
  return `${base}:force_original_aspect_ratio=decrease,pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2:color=black`;
}

function printProgress(done, total) {
  const pct = Math.floor((done / total) * 100);
  const bar = '█'.repeat(Math.floor(pct / 4)) + '░'.repeat(25 - Math.floor(pct / 4));
  process.stdout.write(`\r  frame ${done}/${total}  ${bar}  ${pct}%`);
}

function formatTimestamp(d) {
  const pad = (n) => String(n).padStart(2, '0');
  return (
    d.getFullYear() +
    pad(d.getMonth() + 1) +
    pad(d.getDate()) + '_' +
    pad(d.getHours()) +
    pad(d.getMinutes()) +
    pad(d.getSeconds())
  );
}