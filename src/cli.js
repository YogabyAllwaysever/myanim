import path from 'node:path';
import { openZip, listImageEntries, sortEntries } from './zip.js';
import { askUser } from './prompts.js';
import { renderVideo } from './ffmpeg.js';

export async function main(argv) {
  const zipPath = argv[0];

  if (!zipPath) {
    console.log('myanim — bikin animasi slow-mo dari ZIP gambar');
    console.log('Usage: myanim <input.zip>');
    console.log('       myanim <input.zip> --sort natural|timestamp|zip');
    return;
  }

  const cwd = process.cwd();
  const absZip = path.resolve(zipPath);

  console.log(`\n▸ Membuka ${absZip}...`);
  const zip = await openZip(absZip);

  try {
    let options;

    if (argv.includes('--no-interactive')) {
      // Mode CLI murni (buat automation)
      const sortMode = extractFlag(argv, '--sort') ?? 'natural';
      const entries = sortEntries(await listImageEntries(zip), sortMode);
      options = {
        entries,
        fps: extractFlag(argv, '--fps') ?? '0.2',
        resolution: '1920x1080',
        fit: 'letterbox',
        crf: '18',
        bitrate: '18M',
      };
    } else {
      options = await askUser({ zip, zipPath: absZip });
    }

    const outputPath = await renderVideo({ zip, ...options, cwd });
    console.log(`✓ Selesai: ${path.relative(cwd, outputPath)}\n`);
  } finally {
    zip.close();
  }
}

function extractFlag(argv, flag) {
  const i = argv.indexOf(flag);
  return i >= 0 ? argv[i + 1] : undefined;
}