# Website Ulang Tahun — Dari Mantan "Just Friend"

Website ucapan ulang tahun statis yang **100% siap di-upload ke GitHub Pages**, lengkap dengan galeri foto polaroid, pemutar video, pemutar musik, kue ulang tahun interaktif, surat ucapan, dan **Studio Media**.

---

## Cara Edit Teks Ucapan, Nama & Surat
Semua teks ucapan, nama penerima, nama pengirim, doa kue, dan isi surat **diedit langsung di file `index.html`** (bagian yang diberi tanda komentar `<!-- EDIT TEKS ... -->`). Website tidak menimpa teks HTML kamu, jadi aman saat di-upload ke GitHub Pages.

---

## Cara Menambah Foto, Video, dan Musik Baru

### Cara 1: Permanen untuk GitHub Pages (Paling Direkomendasikan)
1. Masukkan file baru ke folder yang sesuai:
   - **Foto** (`.jpg`, `.png`, `.webp`) → `assets/photos/`
   - **Video** (`.mp4`, `.webm`, `.mov`) → `assets/videos/`
   - **Musik** (`.mp3`, `.m4a`, `.wav`, `.ogg`) → `assets/music/`
2. Klik dua kali file **`update-media.bat`** di folder ini.
   - Script akan otomatis membaca semua foto, video, dan musik baru lalu memperbarui `media.js` (tanpa menghapus caption yang sudah ada!).
3. Upload perubahan ke repository GitHub kamu.

> **Tip GitHub:** Jika kamu pakai repository GitHub **publik** dan langsung mengupload file ke `assets/photos/`, `assets/videos/`, atau `assets/music/` lewat website GitHub, website ini juga otomatis mendeteksi file baru tersebut saat dibuka di `*.github.io`.

### Cara 2: Preview Tambah Foto, Video & Lagu di Browser
1. Buka `index.html` di browser dan klik **`+ Tambah Media`** (atau tekan `Ctrl + E`) untuk menguji tambah foto, video, atau musik dari perangkat.
2. Sebelum link dibagikan atau di-screen record, klik **"Mode Siap Kirim (Sembunyikan Tombol Edit)"** di bagian bawah halaman.

---

## Cara Upload ke GitHub & Aktifkan GitHub Pages

1. Buat repository baru di GitHub (misalnya `happy-birthday`). Pastikan visibilitasnya **Public**.
2. Upload seluruh isi folder `birthday-justfriend` (`index.html`, `styles.css`, `app.js`, `media.js`, `.nojekyll`, dan folder `assets/` beserta isinya) ke branch `main`.
   - **Tip jika upload lewat website GitHub (`uploading an existing file`):** Batas upload sekali kirim di web GitHub adalah **25 MB per file / batch**. Karena total video sekitar 34 MB, upload terlebih dahulu file utama + `assets/photos/`, lalu upload isi `assets/videos/` dalam 2 tahap (`01-ayunan-atas-awan.mp4` diupload terpisah dari `02-kostum-kelinci-couple.mp4` dan `03-perahu-bawah-bulan.mp4`).
3. Buka tab **Settings → Pages** di repository GitHub kamu.
4. Pada bagian **Build and deployment**:
   - **Source:** `Deploy from a branch`
   - **Branch:** `main` dan folder `/ (root)`
   - Klik **Save**.
5. Tunggu ±1–2 menit, link website kamu akan muncul di `https://<username>.github.io/<nama-repo>/`!
