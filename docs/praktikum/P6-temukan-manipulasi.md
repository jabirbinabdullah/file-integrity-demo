# Praktikum P6: Temukan file yang dimanipulasi

Mata kuliah: Forensik Digital. Perkiraan waktu: 90 menit. Sebaiknya setelah P2 dan P4.

**Latihan saja.** Jawaban dapat dibaca di kode aplikasi, sehingga tidak cocok untuk ujian bernilai.

## Tujuan
Setelah praktikum, mahasiswa dapat menggabungkan manifest hash, tanda tangan digital, dan pemeriksaan jenis file, lalu menarik kesimpulan sebatas yang didukung bukti.

## Kasus
Anda menerima lima file, dua manifest yang saling berbeda, satu tanda tangan (`manifest.sig`), dan satu kunci publik (`public.pem`). Semua data buatan.

*Fingerprint* kunci publik pengirim, diterima dari dosen secara terpisah (dalam latihan ini jalur terpisah hanya disimulasikan, karena lembar ini disimpan bersama aplikasi):

```
c5904a22b60b68a3e11780fa66ba81ecdd7f4ef71fcdd34611371e3cb407ab85
```

## Langkah
1. Jalankan aplikasi (`npm run dev`), buka tab **Challenge** lewat `localhost`, lalu unduh semua file ke satu folder kosong.
2. Tab **HMAC & Signatures**: pilih salah satu manifest, tempel isi `public.pem`, isi *fingerprint* di atas, muat `manifest.sig`, lalu verifikasi. Ulangi untuk manifest yang lain. Pilih file manifest yang diunduh; jangan mengetik ulang isinya.
3. Tab **Batch Manifest Inspector**: tempel isi manifest, lalu tambahkan kelima file. Lakukan untuk kedua manifest.
4. Tab **File Type Inspector**: periksa setiap file.
5. Catat di tabel, lalu jawab di tab **Challenge** dan baca umpan baliknya.
6. Opsional, di luar aplikasi:
   ```
   openssl dgst -sha256 -sigopt rsa_padding_mode:pss -sigopt rsa_pss_saltlen:32 -verify public.pem -signature manifest.sig NAMA-MANIFEST
   openssl pkey -pubin -in public.pem -outform DER | openssl dgst -sha256
   ```

## Lembar catatan

| File | Manifest 1 | Manifest 2 | Byte awal dan ekstensi | Terbukti | Tidak terbukti |
|---|---|---|---|---|---|
| `transfer-log.csv` | | | | | |
| `site-photo.jpg` | | | | | |
| `report.docx` | | | | | |
| `badge.png` | | | | | |
| `receipt.pdf` | | | | | |

## Pertanyaan analisis
1. Manifest mana yang didukung tanda tangan? Apa yang berubah jika *fingerprint* tidak diperiksa?
2. Mengapa manifest yang semua barisnya lolos belum tentu dapat dipercaya?
3. Apa yang masih diperlukan untuk menyatakan siapa mengubah file, kapan, dan dengan niat apa?
4. Bagaimana Anda melaporkan file yang tidak tercantum di manifest?
5. Langkah penanganan barang bukti apa (lihat P5) yang akan mencegah keraguan pada kasus ini?

## Rubrik (100 poin)

| Aspek | Poin | Penilaian penuh bila |
|---|---|---|
| Lembar catatan | 35 | semua file diperiksa dengan kedua manifest |
| Verifikasi tanda tangan | 25 | *fingerprint* diperiksa dan hasilnya dijelaskan |
| Batas kesimpulan | 30 | "terbukti" dan "tidak terbukti" dipisahkan dengan alasan |
| Saran penanganan | 10 | saran konkret dan relevan |
