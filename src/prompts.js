import prompts from 'prompts';
import path from 'node:path';
import { listImageEntries, sortEntries } from './zip.js';

export async function askUser({ zip, zipPath }) {
  // Baca entry dulu supaya bisa tampilkan preview
  const entries = await listImageEntries(zip);

  console.log(`\n  ZIP berisi ${entries.length} file gambar.\n`);

  const answers = await prompts([
    {
      type: 'select',
      name: 'sortMode',
      message: 'Urutkan frame berdasarkan:',
      choices: [
        { title: 'Nama file (natural sort)', value: 'natural' },
        { title: 'Timestamp (YYYYMMDD_HHmmSS)', value: 'timestamp' },
        { title: 'Urutan asli di ZIP', value: 'zip' },
      ],
      initial: 0,
    },
    {
      type: 'text',
      name: 'fps',
      message: 'FPS efektif:',
      initial: '0.2',
      validate: (v) => (parseFloat(v) > 0 ? true : 'Harus > 0'),
    },
    {
      type: 'select',
      name: 'resolution',
      message: 'Resolusi output:',
      choices: [
        { title: '1920x1080 (default)', value: '1920x1080' },
        { title: '1280x720', value: '1280x720' },
        { title: '3840x2160 (4K)', value: '3840x2160' },
        { title: 'Custom...', value: 'custom' },
      ],
      initial: 0,
    },
    {
      type: (prev) => (prev === 'custom' ? 'text' : null),
      name: 'resolutionCustom',
      message: 'Resolusi custom (contoh: 1920x1080):',
      validate: (v) => /^\d+x\d+$/.test(v) ? true : 'Format harus WxH',
    },
    {
      type: 'select',
      name: 'fit',
      message: 'Mode resize:',
      choices: [
        { title: 'Letterbox (tambah bar hitam)', value: 'letterbox' },
        { title: 'Crop tengah', value: 'crop' },
        { title: 'Stretch', value: 'stretch' },
      ],
      initial: 0,
    },
    {
      type: 'select',
      name: 'bitrateMode',
      message: 'Mode bitrate:',
      choices: [
        { title: 'CRF 18 + maxrate 18M (kualitas stabil)', value: 'crf' },
        { title: 'ABR 18 Mbps (ukuran konsisten)', value: 'abr' },
      ],
      initial: 0,
    },
  ], { onCancel: () => process.exit(0) });

  const resolution = answers.resolution === 'custom'
    ? answers.resolutionCustom
    : answers.resolution;

  return {
    entries: sortEntries(entries, answers.sortMode),
    fps: answers.fps,
    resolution,
    fit: answers.fit,
    crf: answers.bitrateMode === 'crf' ? '18' : null,
    bitrate: '18M',
  };
}