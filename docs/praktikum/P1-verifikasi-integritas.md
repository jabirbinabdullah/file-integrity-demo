# Praktikum P1: Verifikasi integritas dan *avalanche effect*

Mata kuliah: Keamanan Komputer dan Forensik Digital. Perkiraan waktu: 90 menit.

## Tujuan
Setelah praktikum, mahasiswa dapat:
1. menghitung hash file dan mencocokkannya dengan nilai acuan;
2. menunjukkan *avalanche effect* dengan angka;
3. memeriksa banyak file terhadap manifest dan menafsirkan PASS, MISMATCH, dan MISSING;
4. menjelaskan mengapa hash yang cocok belum membuktikan keaslian.

## Persiapan
- Jalankan aplikasi (`npm run dev`), lalu buka lewat `localhost`.
- Diperlukan `sha256sum` dan `md5sum`. Di Windows, gunakan Git Bash.
- Buat folder kosong bernama `p1`, lalu jalankan semua perintah dari folder itu. Semua isinya data buatan. Jangan memakai data asli.
- Buat tiga file kasus:
  ```
  printf 'Jadwal ujian: Senin 08.00\nRuang: A-101\n' > pengumuman.txt
  printf 'item,jumlah\nkursi,40\nmeja,20\n' > inventaris.csv
  printf 'port=443\nlogin_admin=tidak\n' > server.conf
  ```
- **Jangan pindah tab di dalam aplikasi** sebelum hasilnya dicatat. Isian dan hasil akan hilang.

## Bagian 1: Menghitung dan mencocokkan hash
1. Buka tab **File Hasher & Verifier**. Pilih `pengumuman.txt`. Catat keempat hash.
2. Jalankan `sha256sum pengumuman.txt` dan `md5sum pengumuman.txt`. Bandingkan dengan aplikasi.
3. Tempel SHA-256 dari terminal ke **Paste Expected Checksum** (hash saja, tanpa nama file). Catat hasilnya.
4. Buat salinan bernama lain, lalu pilih salinan itu. Nilai acuan tetap ada di kotak. Catat hasilnya.
   ```
   cp pengumuman.txt salinan.txt
   ```
5. Ubah satu karakter pada salinan, lalu pilih lagi. Catat hasil dan SHA-256 barunya.
   ```
   sed 's/08\.00/09.00/' pengumuman.txt > salinan.txt
   ```
6. Pilih kembali `pengumuman.txt`. Ganti nilai acuan dengan MD5-nya. Catat keterangan tambahan yang muncul.

## Bagian 2: *Avalanche effect*
1. Buka tab **Tamper Simulator & Avalanche**. Pastikan **SHA256** terpilih.
2. Klik tiap tombol perubahan berikut satu per satu, lalu catat **Bits Flipped** dan **Avalanche Ratio**: **Change $1M to $9M**, **Add Trailing Space**, **Capitalization Flip**, dan **Insert Invisible Character**.
3. Pada perubahan terakhir, bandingkan tampilan teks asli dan teks yang diubah. Apakah perbedaannya terlihat?
4. Ulangi langkah 2 untuk **MD5** dan **SHA512**.
5. Klik **Reset Original Text**. Lalu ubah sendiri satu karakter di kotak teks, dan catat angkanya.

| Perubahan | MD5 (bit / %) | SHA-256 (bit / %) | SHA-512 (bit / %) |
|---|---|---|---|
| $1M menjadi $9M | | | |
| Spasi di akhir | | | |
| Huruf besar menjadi kecil | | | |
| Karakter tak terlihat | | | |
| Suntingan sendiri | | | |

## Bagian 3: Memeriksa banyak file dengan manifest
1. Buat manifest, lalu tampilkan isinya:
   ```
   sha256sum pengumuman.txt inventaris.csv server.conf > SHA256SUMS
   cat SHA256SUMS
   ```
2. Buka tab **Batch Manifest Inspector**. Hapus isi kotak manifest, lalu tempel isi `SHA256SUMS`. Pilih ketiga file sekaligus. Catat status tiap file.
3. Ubah satu file, buat satu file tambahan, lalu klik **Clear files**. Pilih `pengumuman.txt`, `server.conf`, dan `catatan.txt` saja (`inventaris.csv` sengaja tidak dipilih). Catat status dan peringatan.
   ```
   printf 'port=443\nlogin_admin=ya\n' > server.conf
   printf 'file tambahan\n' > catatan.txt
   ```
4. B berperan sebagai penyerang yang juga bisa mengganti manifest. Buat ulang manifest dari file yang sudah diubah:
   ```
   sha256sum pengumuman.txt inventaris.csv server.conf > SHA256SUMS
   cat SHA256SUMS
   ```
5. Tempel manifest baru, klik **Clear files**, lalu pilih ketiga file kasus. Catat status `server.conf`.

## Lembar catatan

| Percobaan | Hasil | Apa yang terbukti | Apa yang tidak terbukti |
|---|---|---|---|
| Hash aplikasi dan terminal dibandingkan | | | |
| Salinan bernama lain | | | |
| Salinan diubah satu karakter | | | |
| Nilai acuan MD5 | | | |
| Manifest awal | | | |
| File diubah, hilang, dan tambahan | | | |
| Manifest diganti penyerang | | | |

## Pertanyaan analisis
1. Mengapa hash salinan bernama lain sama dengan hash aslinya? Apa artinya bagi pencatatan barang bukti?
2. Berapa persen bit yang berubah pada umumnya? Apakah besarnya perubahan hash menunjukkan besarnya perubahan isi? Jelaskan dengan angka Anda.
3. Apa bedanya MISMATCH dan MISSING? Mengapa file di luar manifest perlu diperhatikan?
4. Pada Bagian 3 langkah 5, mengapa file yang sudah diubah bisa PASS? Dari mana sebaiknya nilai acuan diperoleh?
5. Mengapa MD5 tidak layak sebagai nilai acuan untuk bukti baru, walaupun hasilnya cocok?
6. Aplikasi mencocokkan file berdasarkan nama saja. Sebutkan satu hal yang tidak ikut diperiksa.

## Catatan penanganan bukti
- Hash yang cocok membuktikan isi sama dengan isi saat nilai acuan dibuat. Keaslian bergantung pada sumber nilai acuan itu.
- Pada kasus nyata, catat hash saat akuisisi dan simpan terpisah dari bukti.
- Aplikasi ini simulasi pembelajaran, bukan alat pembuktian hukum.

## Rubrik (100 poin)

| Aspek | Poin | Penilaian penuh bila |
|---|---|---|
| Catatan percobaan | 30 | semua percobaan lengkap, "terbukti" dan "tidak terbukti" dipisahkan |
| *Avalanche effect* | 20 | tabel lengkap dan kesimpulan didukung angka |
| Manifest | 25 | PASS, MISMATCH, MISSING, dan file di luar manifest ditafsirkan dengan benar |
| Batas hash | 25 | menjelaskan penggantian nilai acuan dan kelemahan MD5 |
