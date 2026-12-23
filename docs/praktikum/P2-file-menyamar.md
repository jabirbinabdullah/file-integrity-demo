# Praktikum P2: Identifikasi file yang menyamar

Mata kuliah: Forensik Digital. Perkiraan waktu: 90 menit.

## Tujuan
Setelah praktikum, mahasiswa dapat:
1. membaca offset, byte heksadesimal, dan ASCII;
2. mengenali *magic number* beberapa format umum;
3. membedakan temuan (apa yang terlihat) dari kesimpulan (apa artinya);
4. menjelaskan batas identifikasi berdasarkan *signature*.

## Persiapan
- Jalankan aplikasi (`npm run dev`), lalu buka tab **File Type Inspector**.
- Semua file kasus adalah data buatan dan tidak dapat dijalankan. Sebagian hanya meniru awal sebuah format.
- Ada karakter Unicode yang tidak terlihat tetapi mengubah arah teks, misalnya U+202E (*right-to-left override*): huruf sesudahnya tampil terbalik. Contoh: nama yang tersimpan sebagai `lagu‹U+202E›3pm.scr` dapat terlihat seperti `lagurcs.mp3`. Aplikasi ini menampilkannya sebagai `\u{202E}` agar terlihat.
- Di Windows, aktifkan tampilan ekstensi file sebelum langkah 4.

## Langkah
1. Klik **Case 1**. Catat nama, ukuran, verdict, offset baris pertama, dan 8 byte pertama. Cocokkan dengan tabel di bawah secara manual.
2. Ulangi untuk **Case 2** sampai **Case 7**. Untuk setiap kasus, isi lembar catatan:

| Kasus | Nama file | Ekstensi | Byte awal (hex) | Format menurut byte | Verdict aplikasi | Peringatan | Kesimpulan Anda |
|---|---|---|---|---|---|---|---|
| 1 | | | | | | | |

3. Pilih satu file milik Anda sendiri yang tidak rahasia. Salin dulu, dan periksa salinannya.
4. Hitung SHA-256 salinan itu di tab **File Hasher & Verifier**. Ubah ekstensi salinan, lalu hitung lagi dan periksa di File Type Inspector. Bandingkan hasilnya. Catat hash sebelum pindah tab, karena hasil di layar terhapus.

## Signature rujukan

| Format | Byte awal (hex) |
|---|---|
| PDF | `25 50 44 46 2d` |
| PNG | `89 50 4e 47 0d 0a 1a 0a` |
| JPEG | `ff d8 ff` |
| GIF | `47 49 46 38 37 61` atau `47 49 46 38 39 61` |
| ZIP (juga DOCX, XLSX, APK) | `50 4b 03 04` |
| OLE2 (Office lama) | `d0 cf 11 e0 a1 b1 1a e1` |
| Program Windows | `4d 5a` |
| Program Linux (ELF) | `7f 45 4c 46` |

## Pertanyaan analisis
1. Kasus mana yang ekstensinya bertentangan dengan isinya? Apakah itu sudah membuktikan niat jahat? Jelaskan.
2. Ada kasus dengan verdict MISMATCH yang punya penjelasan tidak berbahaya. Yang mana, dan mengapa *signature* pendek berisiko?
3. Ada kasus dengan verdict CONSISTENT yang tetap patut dicurigai. Yang mana, dan bagaimana namanya akan terlihat di aplikasi yang mengikuti arah teks?
4. Mengapa DOCX tampil sebagai CONTAINER? Secara konsep (tidak dipraktikkan di aplikasi), apa yang perlu diperiksa untuk memastikan isinya benar dokumen Word, bukan XLSX atau PPTX?
5. Pada langkah 4, apakah SHA-256 berubah setelah ekstensi diubah? Apa artinya bagi pencatatan barang bukti?
6. Aplikasi hanya membaca 4 KB pertama. Sebutkan satu cara menyembunyikan data yang tidak akan terlihat.
7. Kasus mana yang tidak dapat diidentifikasi? Mengapa "tidak dikenal" berbeda dari "aman"?

## Keselamatan dan penanganan bukti
- Jangan membuka atau menjalankan file yang mencurigakan untuk mengetahui tipenya.
- Pada kasus nyata, bekerjalah pada salinan, catat hash sebelum dan sesudah pemeriksaan, dan jangan mengubah nama file asli.
- Aplikasi ini adalah simulasi pembelajaran, bukan alat pembuktian hukum.

## Rubrik (100 poin)

| Aspek | Poin | Penilaian penuh bila |
|---|---|---|
| Lembar catatan | 30 | ketujuh kasus lengkap dan byte dikutip dengan benar |
| Analisis | 40 | temuan dan kesimpulan dipisahkan, dengan alasan |
| Batasan metode | 20 | menyebut *signature* dapat dipalsukan dan hanya awal file yang dibaca |
| Penanganan bukti | 10 | bekerja pada salinan dan mencatat hash |
