# Praktikum P5: Penanganan barang bukti

Mata kuliah: Forensik Digital. Perkiraan waktu: 120 menit. Dikerjakan berpasangan (A: petugas akuisisi, B: penerima).

## Tujuan
Setelah praktikum, mahasiswa dapat:
1. menyusun catatan penanganan bukti: akuisisi, serah terima, dan verifikasi ulang;
2. memeriksa tanda tangan dan *fingerprint* pada laporan yang diterima;
3. menunjukkan mengapa log yang dapat disunting tidak cukup sebagai jaminan;
4. mengusulkan pengaman tambahan.

## Persiapan
- Jalankan aplikasi (`npm run dev`) lewat `localhost`, lalu buka tab **Chain of Custody**. Web Crypto hanya tersedia di `localhost` atau HTTPS.
- Diperlukan `openssl`, `sha256sum`, dan `diff`. Di Windows, gunakan Git Bash.
- Buat file teks `bukti.txt` berisi beberapa baris data buatan. Nama kasus dan petugas juga buatan. Jangan memakai data asli.
- Buat tiga folder: `A`, `B`, dan `palsu`. Pindahkan setiap unduhan ke foldernya, agar file tidak tertukar.
- Untuk menyunting laporan, pakai editor teks yang tidak merapikan format secara otomatis. Simpan sebagai UTF-8 tanpa BOM dengan akhir baris LF.

## Perhatian
- **Jangan memuat ulang halaman.** Catatan dan kunci hilang. Setelah selesai di komputer bersama dan semua unduhan tersimpan, tutup atau muat ulang **setiap** tab aplikasi. Jika A dan B memakai satu komputer, gunakan dua tab atau jendela browser terpisah.
- **Jangan pindah tab di dalam aplikasi** sebelum selesai satu langkah. Isian, kunci publik yang ditempel, *fingerprint* yang diisi, dan tanda tangan yang belum diunduh akan hilang.
- **Import report** hanya menerima tata letak persis seperti yang ditulis aplikasi. BOM, akhir baris CRLF, atau spasi yang berubah membuat laporan ditolak.
- Jika jam komputer A dan B berbeda, bisa muncul peringatan bahwa waktu entri lebih lambat daripada waktu sekarang. Catat bila terjadi.
- Ikuti urutan langkah. Selesaikan entri dan unduh laporan dulu, baru membuat kunci, lalu tunggu **DONE** sebelum menandatangani.

## Bagian 1: A mengakuisisi dan menyerahkan
1. Isi **Case ID** dan **Officer**, klik **Choose evidence file** (pilih `bukti.txt`), lalu **Record acquisition**.
2. Isi nama B pada kotak **Hand over from ... to**, lalu klik **Record handover**.
3. Klik **Download report**. File `custody-report-2.json` ini disebut **versi 1**.
4. Setelah itu, klik **Generate key pair** dan tunggu **DONE**. Lalu klik **Sign file**, **Download signature**, dan **Download my public key**.
5. Ganti nama `signature.sig` menjadi `A-signature.sig` dan `public.pem` menjadi `A-public.pem`.
6. Catat *fingerprint* kunci sendiri (tertulis di bawah kotak kunci publik).
7. Kirim ke B sebagai lampiran: versi 1, `A-signature.sig`, `A-public.pem`, dan `bukti.txt`.

## Bagian 2: A menyampaikan *fingerprint*
A membacakan *fingerprint* kepada B secara langsung, bukan lewat pesan yang membawa file.

## Bagian 3: B menerima dan memverifikasi
1. Simpan semua lampiran di folder `B`. Klik **Import report** dan pilih versi 1. Catat peringatan atau keterangan yang muncul.
2. Buka `A-public.pem` dengan editor teks, lalu tempel seluruh isinya ke kotak **Public key used to verify (PEM)**.
3. Isi **Fingerprint the signer gave you through a trusted channel** dengan *fingerprint* yang dibacakan A.
4. Klik **Load signature file** (pilih `A-signature.sig`), lalu **Verify signature**. Catat hasil dan keterangannya.
5. Isi **Verifying officer** dengan nama B, klik **Choose evidence file** (pilih `bukti.txt`), lalu **Verify file and record**. Catat hasilnya.
6. Klik **Download report**. File `custody-report-3.json` ini disebut **versi 2**. Jangan diubah.

## Bagian 4: B menyunting laporan
1. Salin versi 1 ke folder `palsu`. Semua suntingan dilakukan pada salinan ini. Ubah nilainya saja, jangan merapikan format.
2. Ubah nama petugas akuisisi saja (`officer` pada entri `acquisition`). Simpan, lalu **Import report** salinan itu. Klik **OK** bila diminta mengganti isi halaman. Catat peringatan yang muncul.
3. Kembalikan nama tersebut persis seperti semula. Lalu ubah waktu akuisisi (`at` pada entri `acquisition`) menjadi satu jam lebih awal. Jika jamnya `00`, ubah juga tanggalnya.
4. Simpan, lalu **Import report** lagi. Bandingkan peringatannya dengan sebelumnya.
5. Muat ulang bahan pemeriksaan dari A: tempel `A-public.pem`, isi *fingerprint* A, **Load signature file** (`A-signature.sig`), lalu **Verify signature**. Catat hasilnya.

## Bagian 5: B menandatangani laporan palsu
1. B berperan sebagai penyerang. Dengan laporan palsu dari Bagian 4 masih terbuka, klik **Generate key pair** (klik **OK** jika diminta konfirmasi), tunggu **DONE**, lalu **Sign file**.
2. Klik **Download signature** dan **Download my public key**. Simpan di folder `palsu` sebagai `B-signature.sig` dan `B-public.pem`.
3. B memberikan laporan palsu, `B-signature.sig`, dan `B-public.pem` kepada A.
4. A berperan sebagai pemeriksa: **Import report** laporan palsu (klik **OK**). Kotak kunci publik masih berisi kunci A sendiri, jadi **ganti** dengan isi `B-public.pem`. Klik **Load signature file** (`B-signature.sig`).
5. A klik **Verify signature** tanpa mengisi *fingerprint*. Catat hasilnya.
6. A mengisi *fingerprint* asli milik A (Bagian 1). Catat apa yang berubah.

## Bagian 6: Membandingkan dan memeriksa di luar aplikasi
Kumpulkan salinan file di satu komputer. Jalankan dari folder yang memuat folder `A`, `B`, dan `palsu`; sesuaikan letak file bila berbeda.

1. Hitung hash dan bandingkan isinya:
   ```
   sha256sum B/custody-report-2.json B/custody-report-3.json palsu/custody-report-2.json
   diff B/custody-report-2.json palsu/custody-report-2.json
   diff B/custody-report-2.json B/custody-report-3.json
   grep previousReportSha256 B/custody-report-3.json
   ```
   Cocokkan hash versi 1 dengan `previousReportSha256` di versi 2.
2. Verifikasi tanda tangan A, sekali untuk versi 1, sekali untuk laporan palsu, dan sekali untuk versi 2:
   ```
   openssl dgst -sha256 -sigopt rsa_padding_mode:pss -sigopt rsa_pss_saltlen:32 -verify B/A-public.pem -signature B/A-signature.sig B/custody-report-2.json
   openssl dgst -sha256 -sigopt rsa_padding_mode:pss -sigopt rsa_pss_saltlen:32 -verify B/A-public.pem -signature B/A-signature.sig palsu/custody-report-2.json
   openssl dgst -sha256 -sigopt rsa_padding_mode:pss -sigopt rsa_pss_saltlen:32 -verify B/A-public.pem -signature B/A-signature.sig B/custody-report-3.json
   ```
3. Verifikasi tanda tangan B pada laporan palsu, lalu hitung *fingerprint* kedua kunci:
   ```
   openssl dgst -sha256 -sigopt rsa_padding_mode:pss -sigopt rsa_pss_saltlen:32 -verify palsu/B-public.pem -signature palsu/B-signature.sig palsu/custody-report-2.json
   openssl pkey -pubin -in B/A-public.pem -outform DER | openssl dgst -sha256
   openssl pkey -pubin -in palsu/B-public.pem -outform DER | openssl dgst -sha256
   ```

## Lembar catatan

Untuk setiap baris, catat hasilnya, lalu pisahkan yang terbukti dan yang tidak terbukti.

| Percobaan | Hasil | Apa yang terbukti | Apa yang tidak terbukti |
|---|---|---|---|
| B memverifikasi tanda tangan A pada versi 1 | | | |
| B memverifikasi `bukti.txt` | | | |
| Impor laporan dengan nama petugas diubah | | | |
| Impor laporan dengan waktu akuisisi diubah | | | |
| Tanda tangan A pada laporan palsu | | | |
| Kunci B, tanpa *fingerprint* | | | |
| Kunci B, dengan *fingerprint* A | | | |
| `sha256sum`, `diff`, dan `previousReportSha256` | | | |
| `openssl`: tanda tangan A pada tiga file | | | |
| `openssl`: tanda tangan B dan kedua *fingerprint* | | | |

## Pertanyaan analisis
1. Mengapa laporan yang sudah disunting masih bisa dibaca oleh **Import report**?
2. Apa arti tidak adanya peringatan setelah laporan diimpor?
3. Mengapa hasil **VALID** saja belum cukup?
4. Apakah tanda tangan A melindungi versi 2? Jelaskan.
5. Apa yang dibuktikan oleh `previousReportSha256`, dan bagaimana penyerang dapat menyiasatinya?
6. Pengaman apa yang perlu ditambahkan agar catatan ini lebih dapat dipercaya? Sebutkan juga kelemahan yang ditutup oleh tiap pengaman.

## Catatan penanganan bukti
- Nama diketik dan tidak diperiksa. Waktu diambil dari jam komputer.
- Tanda tangan hanya mencakup file laporan yang ditandatangani. Siapa pemilik kuncinya harus dipastikan terpisah.
- Aplikasi ini simulasi pembelajaran, bukan alat pembuktian hukum.

## Rubrik (100 poin)

| Aspek | Poin | Penilaian penuh bila |
|---|---|---|
| Catatan percobaan | 30 | semua percobaan lengkap, "terbukti" dan "tidak terbukti" dipisahkan |
| Catatan penanganan | 20 | akuisisi, serah terima, dan verifikasi runtut, dan kedua versi laporan disimpan |
| Tanda tangan dan *fingerprint* | 25 | menjelaskan serangan penggantian kunci dan penangkalnya |
| Kelemahan log dan usulan pengaman | 25 | kelemahan dikaitkan dengan hasil percobaan dan tiap usulan menutup kelemahan tertentu |
