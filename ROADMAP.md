# Roadmap File Integrity Studio

Aplikasi ini mendukung perkuliahan **Keamanan Komputer**, khususnya **Forensik Digital**. Roadmap ini mengurutkan pengembangan berdasarkan ketergantungan antarpekerjaan dan kebutuhan pengajaran, tanpa tanggal target.

## Kondisi saat ini

| Modul | Fungsi | Konsep yang diajarkan |
|---|---|---|
| Beginner Guide | Pengantar dan animasi alur hash | Panjang keluaran tetap, hash vs enkripsi |
| File Hasher & Verifier | MD5, SHA-1, SHA-256, SHA-512 dan pembandingan checksum | Verifikasi integritas |
| Tamper Simulator | Perubahan teks dan selisih bit | Avalanche effect |
| Batch Manifest Inspector | Pemeriksaan banyak file terhadap manifest | Audit integritas |
| MD5 vs SHA Matrix | Tabel perbandingan | Pemilihan algoritma |
| CLI & Code Guide, `scripts/` | Perintah lintas platform, skrip Python dan Bash | Verifikasi di luar browser |
| Encryption Demo | AES-256-GCM dengan PBKDF2 | Kerahasiaan dan deteksi perubahan |

Pada saat roadmap disusun, `npm run build` berhasil, `npm run lint` menghasilkan satu peringatan (`BatchVerifier.tsx`), dan belum ada pengujian otomatis maupun CI. Setelahnya Vitest dan satu tes hash ditambahkan; CI belum ada.

## Prinsip

- File diproses di browser dan tidak diunggah ke server.
- Data kasus untuk praktikum bersifat buatan, bukan data orang atau perkara nyata.
- Fitur forensik adalah **simulasi pembelajaran**, bukan alat pembuktian hukum.
- Setiap modul baru disertai lembar praktikum.

## Cara kerja di setiap tahap

Semua tahap mengikuti framework pengembangan dengan Claude Code yang dirinci di [`CLAUDE.md`](CLAUDE.md): setiap item dikerjakan sebagai satu atau beberapa tugas kecil dengan siklus **Plan → Build → Test → Review → Save**. Kode tidak diubah sebelum rencananya disetujui.

| Tahap roadmap | Penerapan khusus |
|---|---|
| 0: Fondasi | `tester` memakai *test vector* terpublikasi; `security-reviewer` untuk A2 dan A3 |
| 1: Analisis file | `security-reviewer` untuk B2 karena membaca file yang tidak tepercaya |
| 2: Keaslian dan bukti | `security-reviewer` untuk C2 dan B1; review dengan Opus |
| 3: Praktikum | Untuk D1, "Test" berarti setiap langkah lembar praktikum dicoba di aplikasi; D2 mengikuti siklus penuh |

Tahap *Deploy* pada framework belum diterapkan karena target hosting belum ditentukan.

## Tahap 0: Fondasi yang dapat dipercaya

Didahulukan karena mahasiswa mengandalkan hasil yang ditampilkan aplikasi.

### D4. Pengujian otomatis
_Status: selesai._
- Uji hasil MD5 dan SHA terhadap *test vector* baku, termasuk input kosong.
- Uji pembacaan manifest dan perhitungan selisih bit.
- Jalankan lint, build, dan tes otomatis di setiap pull request.

**Selesai jika:** perubahan yang merusak hasil hash membuat CI gagal.

### A1. Koreksi klaim keaslian
_Status: selesai._
- Ganti klaim "100% authenticity" di `HasherIntro.tsx`.
- Jelaskan bahwa hash membuktikan kesamaan isi dengan nilai acuan. Keaslian bergantung pada sumber nilai acuan itu.
- Periksa klaim "guarantees the file is untouched" pada langkah penggunaan.

- Tampilkan algoritma per baris di Batch Verifier dan tandai MD5 serta SHA-1 sebagai lemah, agar PASS-nya tidak terlihat sekuat SHA-256.
- Periksa klaim "verify entire directories": struktur folder tidak diperiksa.

**Selesai jika:** tidak ada teks yang menyamakan kecocokan hash dengan keaslian.

### A2. Hasil Batch Verifier selalu sesuai manifest terbaru
_Status: selesai._
- Sebelumnya `onChange` pada editor manifest memanggil pemeriksaan sebelum teks baru tersimpan di state, sehingga hasil tertinggal satu perubahan.
- Tambahkan contoh file yang **FAIL** pada data demo.

**Selesai jika:** hasil berubah sesuai setiap suntingan dan demo menampilkan PASS, FAIL, dan MISSING.

### A3. Pemrosesan file besar secara bertahap
- `computeFileHashes` memuat seluruh file ke memori untuk SHA-1, SHA-256, dan SHA-512.
- Web Crypto tidak menyediakan hashing bertahap, jadi diperlukan pustaka hashing inkremental (kandidat: `hash-wasm`) yang dijalankan di Web Worker.
- Hentikan pemeriksaan batch yang sudah usang dan hash satu file sekali saja walau disebut di banyak baris.
- Sesuaikan README dengan perilaku yang sebenarnya.

**Selesai jika:** file 4 GB dapat di-hash tanpa dimuat utuh ke memori, dan hasilnya sama dengan `sha256sum`.

### A4. Hasil Batch Verifier tidak menyesatkan untuk forensik
_Status: selesai._
Ditemukan saat review D4.
- File yang gagal dibaca tampil sebagai **ERROR**, bukan MISMATCH.
- Format hash yang tidak didukung juga tampil sebagai **ERROR**.
- Spasi di dalam nama file pada manifest dipertahankan.
- Pencocokan nama file membedakan huruf besar dan kecil.
- Daftar file termuat ditampilkan, bisa dikosongkan, dan nama kembar diberi peringatan.
- Baris manifest yang dilewati dan file di luar manifest diberitahukan.
- Ada tanda saat pemeriksaan sedang berjalan.

**Selesai jika:** logika kasus-kasus di atas diuji, dan file yang gagal dibaca atau berformat hash tidak didukung tidak dilaporkan berubah.

**Batasan:** algoritma ditebak dari panjang hash, sehingga manifest BLAKE2 atau SHA-3 tampil MISMATCH.

## Tahap 1: Analisis file dan kelemahan algoritma

### B2. Magic number dan penampil hex
- Tampilkan byte awal file dalam hex dan ASCII.
- Kenali tipe file dari *signature* (misalnya PDF, PNG, JPEG, ZIP, EXE).
- Beri peringatan jika ekstensi tidak sesuai dengan isi.

**Tujuan belajar:** mahasiswa dapat mendeteksi file yang ekstensinya dipalsukan dan menjelaskan batas metode *signature* (misalnya DOCX juga berawalan ZIP).

### C1. Demo collision MD5 dan SHA-1
- Sediakan dua file berbeda dengan hash lemah yang sama, lalu tunjukkan SHA-256 yang berbeda.
- Gunakan pasangan contoh yang sudah dipublikasikan (misalnya SHAttered untuk SHA-1). Periksa izin penggunaannya dan verifikasi hash-nya lewat tes.

**Tujuan belajar:** mahasiswa dapat membedakan *collision* dari *preimage* dan menjelaskan mengapa MD5 dan SHA-1 tidak layak untuk bukti baru.

## Tahap 2: Keaslian dan penanganan bukti

### C2. HMAC dan tanda tangan digital
- HMAC: integritas dengan kunci bersama.
- Tanda tangan digital: buat pasangan kunci, tanda tangani, verifikasi, lalu ubah file.
- Gunakan Web Crypto. Kunci hanya untuk demo.

**Tujuan belajar:** mahasiswa dapat membandingkan hash, HMAC, dan tanda tangan digital, termasuk soal *non-repudiation*.

### B1. Simulasi chain of custody
- Catat identitas kasus, nama petugas, nama file, ukuran, hash, dan waktu saat akuisisi.
- Catat setiap serah terima dan verifikasi ulang.
- Ekspor dan impor laporan. Laporan dapat ditandatangani dengan hasil C2.

**Tujuan belajar:** mahasiswa dapat menyusun catatan penanganan bukti dan menjelaskan mengapa log yang dapat disunting tidak cukup sebagai jaminan.

**Bergantung pada:** A3 untuk file besar, C2 untuk penandatanganan.

## Tahap 3: Praktikum dan evaluasi

### D1. Lembar praktikum
Disusun bersamaan dengan tiap modul, lalu dirapikan di tahap ini. Setiap lembar memuat tujuan, langkah, file kasus, pertanyaan analisis, dan rubrik singkat.

| Praktikum | Modul | Prasyarat tahap |
|---|---|---|
| P1. Verifikasi integritas dan avalanche effect | Hasher, Tamper, Batch | 0 |
| P2. Identifikasi file yang menyamar | B2 | 1 |
| P3. Collision dan pemilihan algoritma | C1 | 1 |
| P4. Integritas dan keaslian | C2 | 2 |
| P5. Penanganan barang bukti | B1 | 2 |

### D2. Tantangan "temukan file yang dimanipulasi"
- Skenario kasus yang menggabungkan manifest, *signature* file, dan tanda tangan digital.
- Umpan balik beserta penjelasan setelah jawaban dikirim.
- Ditujukan untuk latihan. Karena semuanya berjalan di browser, kunci jawaban dapat dibaca mahasiswa, sehingga tidak cocok untuk ujian bernilai.

**Bergantung pada:** B2, C1, C2.

## Ringkasan urutan

| Tahap | Item | Hasil |
|---|---|---|
| 0 | D4, A1, A2, A3, A4 | Hasil aplikasi teruji dan penjelasannya tepat |
| 1 | B2, C1 | Analisis file dan kelemahan algoritma |
| 2 | C2, B1 | Keaslian dan penanganan bukti |
| 3 | D1, D2 | Paket praktikum dan latihan |
