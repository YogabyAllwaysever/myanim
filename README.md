# myanim

CLI tool berbasis Node.js untuk membuat animasi *slow-motion* / *slideshow* (format MP4) langsung dari urutan gambar di dalam file `.zip`.

Dibangun dengan sistem **lazy streaming** dan **backpressure handling** ke `stdin` FFmpeg, sehingga hemat RAM meskipun ukuran file ZIP sangat besar—tidak perlu ekstrak ke disk terlebih dahulu.

## ✨ Fitur

- **Zero-Extract Streaming**: Membaca file gambar langsung dari dalam ZIP menggunakan `yauzl` (`lazyEntries`) dan mengalirkannya satu per satu ke FFmpeg.
- **Filter Otomatis**: Mendukung `.png`, `.jpg`, `.jpeg`, `.webp`, dan `.bmp` secara rekursif, sambil otomatis melewati artefak OS seperti `__MACOSX/`, `.DS_Store`, `Thumbs.db`, dan `desktop.ini`.
- **Mode Sorting Fleksibel**:
  - `natural`: Urutan angka alami (`frame_2.png` sebelum `frame_10.png`).
  - `timestamp`: Deteksi pola `YYYYMMDD_HHmmSS` di nama file (fallback ke natural sort).
  - `zip`: Mengikuti urutan asli di dalam arsip ZIP.
- **Custom FPS & Resolusi**: Default `0.2` FPS (1 frame per 5 detik), di-output ke standar `30 fps` (`yuv420p`) agar kompatibel di semua pemutar video.
- **Mode Resize**: `letterbox` (bar hitam), `crop` (tengah), atau `stretch`.
- **Kontrol Kualitas**: Pilihan mode `CRF 18` (kualitas stabil) atau `ABR 18M` (ukuran konsisten).
- **Mode Interaktif & Non-Interaktif**: Nyaman dipakai manual lewat prompt maupun diintegrasikan ke script otomatis (`--no-interactive`).

## 📋 Prasyarat

- **Node.js** versi `>= 18`
- **FFmpeg** sudah terinstal dan tersedia di `PATH` sistem.

Cek instalasi FFmpeg:
```bash
ffmpeg -version
```

## 🚀 Instalasi

Clone repositori ini lalu instal dependensinya:

```bash
npm install
```

Untuk bisa menjalankan perintah `myanim` secara global di terminal:

```bash
npm link
```

## 💻 Cara Penggunaan

### 1. Mode Interaktif (Default)

Cukup arahkan ke file ZIP gambar yang ingin diubah menjadi video:

```bash
myanim path/to/frames.zip
```

Atau tanpa `npm link`:

```bash
npm start -- path/to/frames.zip
```

Kamu akan dipandu melalui beberapa pertanyaan interaktif untuk memilih:
- Mode pengurutan frame (`natural` / `timestamp` / `zip`)
- FPS efektif (default `0.2` = 1 gambar tiap 5 detik)
- Resolusi output (`1920x1080`, `1280x720`, `3840x2160`, atau custom `WxH`)
- Mode resize (`letterbox` / `crop` / `stretch`)
- Mode bitrate (`CRF 18` / `ABR 18M`)

### 2. Mode Non-Interaktif (Automation)

Gunakan flag `--no-interactive` untuk melewati prompt dan langsung merender dengan pengaturan default (`1920x1080`, `letterbox`, `CRF 18`):

```bash
myanim input.zip --no-interactive --sort timestamp --fps 0.5
```

**Opsi Flag:**
| Flag | Nilai | Default | Keterangan |
| :--- | :--- | :--- | :--- |
| `--no-interactive` | - | `false` | Jalankan langsung tanpa prompt |
| `--sort` | `natural` \| `timestamp` \| `zip` | `natural` | Urutan frame |
| `--fps` | angka > 0 | `0.2` | Kecepatan frame input |

## 📂 Output

Hasil render akan otomatis disimpan di dalam folder `./builds/` dengan format nama berbasis waktu:

```text
builds/MA_YYYYMMDD_HHmmSS.mp4
```

## 📄 Lisensi

MIT