# Praktikum P4: Integritas dan keaslian

Mata kuliah: Forensik Digital. Perkiraan waktu: 120 menit. Dikerjakan berpasangan (A: pengirim, B: penerima).

## Tujuan
Setelah praktikum, mahasiswa dapat:
1. membandingkan hash, HMAC, dan tanda tangan digital;
2. memverifikasi tanda tangan dan memeriksa *fingerprint* kunci publik;
3. menjelaskan apa yang dibuktikan, dan tidak dibuktikan, oleh hasil verifikasi;
4. menjelaskan syarat *non-repudiation*.

## Persiapan
- Jalankan aplikasi (`npm run dev`) lewat `localhost`, lalu buka tab **HMAC & Signatures**. Web Crypto hanya tersedia di `localhost` atau HTTPS.
- Untuk verifikasi di luar aplikasi diperlukan `openssl`. Di Windows, gunakan Git Bash.
- Buat file teks `bukti.txt` berisi beberapa baris data buatan. Jangan memakai data asli.
- Semua kunci adalah kunci demo. Pasangan kunci hilang saat halaman dimuat ulang. Pindah tab menghapus file terpilih, isian HMAC, tanda tangan yang dimuat, *fingerprint* yang diisi, dan kunci publik orang lain yang ditempel. Pasangan kunci Anda sendiri tetap ada sampai Anda mengklik **Forget keys** (tombol ini hanya menghapus pasangan kunci tanda tangan; di komputer bersama, tutup atau muat ulang semua tab aplikasi setelah semua unduhan disimpan, agar isian kunci HMAC ikut hilang). Pindah tab saat kunci sedang dibuat membatalkan pembuatannya. Mengganti atau menghapus kunci meminta konfirmasi; unduh dulu kunci publik jika masih diperlukan.

## Bagian 1: Hash
1. Di tab **File Hasher & Verifier**, catat SHA-256 `bukti.txt`.
2. Ubah satu huruf pada salinannya, lalu catat SHA-256 salinan itu.

## Bagian 2: HMAC
1. A: pilih `bukti.txt`, klik **Generate key**, lalu **Create tag**.
2. A: kirim file dan tag ke B. Sampaikan kunci lewat saluran lain yang rahasia.
3. B: pilih file, isi kunci dan tag, lalu klik **Verify tag**.
4. B: ubah satu huruf pada file, pilih lagi, dan verifikasi.
5. B: sekarang berperan sebagai penyerang yang memegang kunci. Dengan file yang sudah diubah, klik **Create tag**, lalu verifikasi tag baru itu. Catat hasilnya.

## Bagian 3: Tanda tangan digital
1. A: klik **Generate key pair**, pilih `bukti.txt`, lalu **Sign file**.
2. A: klik **Download my public key** dan **Download signature**. Kirim `public.pem`, `signature.sig`, dan file ke B.
3. A: catat *fingerprint* kunci publik sendiri, lalu bacakan kepada B secara langsung (bukan lewat pesan yang sama).
4. B: pilih file, tempel isi `public.pem` ke kotak kunci publik, klik **Load signature file**, lalu **Verify signature** tanpa mengisi *fingerprint*. Catat kalimat hasilnya.
5. B: isi *fingerprint* dari A. Catat apa yang berubah.
6. B: ubah satu huruf pada file, lalu verifikasi lagi.
7. B: verifikasi di luar aplikasi, sekali dengan file asli dari A dan sekali dengan file yang sudah diubah. Catat kedua hasilnya:
   ```
   openssl dgst -sha256 -sigopt rsa_padding_mode:pss -sigopt rsa_pss_saltlen:32 -verify public.pem -signature signature.sig bukti.txt
   openssl pkey -pubin -in public.pem -outform DER | openssl dgst -sha256
   ```

## Bagian 4: Mengganti kunci publik
1. B berperan sebagai penyerang: ubah file, buat pasangan kunci baru (**Generate key pair**, klik **OK** jika diminta konfirmasi), tandatangani file yang diubah, lalu unduh kunci publik dan tanda tangannya.
2. A berperan sebagai penerima: muat ketiganya dan verifikasi, pertama tanpa *fingerprint*, lalu dengan *fingerprint* asli milik A.

## Lembar catatan

| Percobaan | Hasil di aplikasi | Apa yang terbukti | Apa yang tidak terbukti |
|---|---|---|---|
| HMAC, file asli | | | |
| HMAC, file diubah | | | |
| HMAC, tag dibuat ulang oleh B | | | |
| Tanda tangan, tanpa *fingerprint* | | | |
| Tanda tangan, dengan *fingerprint* cocok | | | |
| `openssl`, file asli dan file diubah | | | |
| Tanda tangan, file diubah | | | |
| Kunci publik diganti | | | |

## Pertanyaan analisis
1. Pada Bagian 1, mengapa hash saja tidak cukup jika penyerang bisa mengganti file sekaligus nilai hash yang tersimpan?
2. B menunjukkan file dan tag yang cocok kepada dosen. Apakah itu membuktikan A yang membuatnya? Jelaskan.
3. Pada Bagian 4, hasil apa yang muncul tanpa *fingerprint*, dan apa yang berubah dengan *fingerprint*? Mengapa *fingerprint* harus dikirim lewat saluran yang dipercaya?
4. A menyangkal pernah menandatangani file. Apa saja yang masih harus dibuktikan selain tanda tangan yang valid?
5. Tanda tangan hanya mencakup isi file. Sebutkan dua informasi penting untuk barang bukti yang tidak terlindungi olehnya, dan usulkan cara melindunginya.
6. Pilih HMAC atau tanda tangan untuk: (a) memeriksa cadangan milik sendiri; (b) laporan forensik yang akan diperiksa pihak lain. Beri alasan.

## Catatan penanganan bukti
- Hasil **VALID** berarti cocok dengan kunci publik itu. Siapa pemilik kuncinya harus dipastikan terpisah.
- Waktu penandatanganan tidak dibuktikan oleh demo ini.
- Aplikasi ini simulasi pembelajaran, bukan alat pembuktian hukum.

## Rubrik (100 poin)

| Aspek | Poin | Penilaian penuh bila |
|---|---|---|
| Lembar catatan | 30 | semua percobaan lengkap, "terbukti" dan "tidak terbukti" dipisahkan |
| Perbandingan mekanisme | 25 | hash, HMAC, dan tanda tangan dibedakan dengan contoh |
| Kunci dan *fingerprint* | 25 | menjelaskan serangan penggantian kunci dan penangkalnya |
| *Non-repudiation* | 20 | menyebut identitas, penjagaan kunci, dan waktu tepercaya |
