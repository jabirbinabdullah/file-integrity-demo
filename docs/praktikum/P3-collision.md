# Praktikum P3: Collision dan pemilihan algoritma

Mata kuliah: Forensik Digital. Perkiraan waktu: 90 menit.

## Tujuan
Setelah praktikum, mahasiswa dapat:
1. menunjukkan dua file berbeda dengan hash MD5 atau SHA-1 yang sama;
2. membedakan *collision*, *second preimage*, dan *preimage*;
3. menjelaskan mengapa MD5 dan SHA-1 tidak layak untuk bukti baru;
4. memilih algoritma untuk sebuah situasi dan memberi alasannya.

## Persiapan
- Jalankan aplikasi (`npm run dev`), lalu buka tab **MD5 vs SHA Matrix**. Demo ada di bagian atas.
- Demo memutar ulang pasangan yang sudah dipublikasikan. Praktikum ini tidak membuat *collision* baru.
- Sumber contoh: Peter Selinger (MD5) dan serangan SHAttered (SHA-1). Kedua contoh bawaan adalah potongan data, bukan dokumen yang bisa dibuka.

## Istilah

| Serangan | Yang diketahui atau dikuasai penyerang | Keadaan untuk MD5 dan SHA-1 |
|---|---|---|
| *Collision* | menyiapkan **kedua** file | praktis |
| *Second preimage* | satu file sudah ada; mencari file lain dengan hash sama | belum ada serangan praktis |
| *Preimage* | hanya nilai hash; mencari masukan yang menghasilkannya | belum ada serangan praktis |

Pasangan *collision* disusun khusus dengan memanfaatkan kelemahan di dalam satu algoritma, sehingga selisih kedua masukan saling meniadakan saat dihitung. Perubahan biasa tidak disusun begitu, dan algoritma lain tidak terpengaruh.

## Langkah
1. Klik **MD5 collision**. Catat keempat hash file A dan B, jumlah byte yang berbeda, dan offset pertama serta terakhir.
2. Ulangi dengan **SHA-1 collision**.
3. Pada masing-masing pasangan, isi kolom **Append the same text to both files**, lalu klik **Append and compare**. Catat hash mana yang berubah dan mana yang tetap sama antara A dan B.
4. Buat dua file teks Anda sendiri yang berbeda satu huruf. Muat lewat **Choose file A** dan **Choose file B**. Bandingkan hasilnya dengan langkah 1.
5. (Opsional, perlu internet) Unduh kedua PDF dari <https://shattered.io/>. Muat ke demo, lalu buka keduanya di penampil PDF dan bandingkan tampilannya.
6. Verifikasi hasil di luar aplikasi untuk file dari langkah 5 atau langkah 4:
   - Linux: `sha1sum a b` dan `sha256sum a b`
   - macOS: `shasum -a 1 a b` dan `shasum -a 256 a b`
   - Windows: `certutil -hashfile a SHA1` dan `certutil -hashfile a SHA256`

   Ganti `a` dan `b` dengan nama file Anda (misalnya `shattered-1.pdf` dan `shattered-2.pdf`). Di Windows, ulangi perintah untuk `b`.

## Lembar catatan

| Pasangan | Byte berbeda | MD5 A = B? | SHA-1 A = B? | SHA-256 A = B? | SHA-512 A = B? |
|---|---|---|---|---|---|
| MD5 | | | | | |
| SHA-1 | | | | | |
| File sendiri | | | | | |

## Pertanyaan analisis
1. Hanya sedikit byte yang berbeda. Mengapa pada langkah 4 satu huruf saja mengubah semua hash, sedangkan pasangan contoh tetap sama pada satu algoritma?
2. Setelah teks yang sama ditambahkan, apa yang berubah dan apa yang tetap? Apa risikonya bila isi masih ditambahkan di bagian akhir setelah pasangan *collision* dibuat?
3. Tentukan jenis serangannya (*collision*, *second preimage*, atau *preimage*) dan apakah praktis untuk MD5:
   a. Seseorang menyiapkan dua kontrak, meminta satu ditandatangani, lalu menukarnya.
   b. Seseorang ingin mengganti foto bukti milik orang lain tanpa mengubah MD5 yang sudah dicatat.
   c. Seseorang hanya punya sebuah nilai MD5 dan ingin membuat file yang menghasilkan nilai itu.
4. Barang bukti lama hanya dicatat dengan MD5. Apakah catatan itu otomatis tidak berguna? Pertimbangkan siapa yang membuat **file**-nya, bukan hanya siapa yang mencatat hash. Apa yang Anda lakukan sekarang?
5. Algoritma apa yang Anda pakai untuk akuisisi baru? Apakah mencatat MD5 dan SHA-1 sekaligus sudah cukup? Jelaskan.
6. Hash yang sama tidak selalu berarti file yang sama. Pemeriksaan apa lagi yang bisa memastikannya?

## Catatan penanganan bukti
- Catat hash dengan algoritma yang kuat (SHA-256 atau SHA-512) saat akuisisi, beserta waktu dan petugas.
- Mencatat dua hash lemah sekaligus (MD5 dan SHA-1) tidak menjadikannya sekuat SHA-256: gabungan hash seperti ini tidak jauh lebih tahan *collision* daripada yang terkuat di antaranya.
- Kecocokan hash membuktikan kesamaan dengan nilai acuan, bukan keaslian. Keaslian bergantung pada sumber nilai acuan itu.
- Bekerjalah pada salinan. Aplikasi ini simulasi pembelajaran, bukan alat pembuktian hukum.

## Rubrik (100 poin)

| Aspek | Poin | Penilaian penuh bila |
|---|---|---|
| Lembar catatan | 30 | ketiga pasangan lengkap dan benar |
| Konsep serangan | 30 | ketiga istilah dibedakan dengan contoh yang tepat |
| Pemilihan algoritma | 25 | pilihan disertai alasan dan batasannya |
| Penanganan bukti | 15 | membedakan integritas dan keaslian |
