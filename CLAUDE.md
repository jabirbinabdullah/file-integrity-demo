# Project: File Integrity Studio

## Tentang proyek
Aplikasi web pembelajaran untuk kuliah Keamanan Komputer dan Forensik Digital.
Urutan pengembangan ada di `ROADMAP.md`.

## Alat
- TypeScript, React, Vite
- Pengujian: Vitest
- Lint: oxlint
- CLI: Python dan Bash (`scripts/`)

## Siklus per tugas
Kerjakan satu item roadmap (atau bagiannya) dalam satu siklus.

| Tahap | Peran | Model | Pembantu | Hasil |
|---|---|---|---|---|
| Sebelum fitur | System analyst | Opus | chat utama | daftar kebutuhan dan kriteria selesai |
| Plan | System architect | Opus | agen Plan bawaan | rencana dan daftar file, disetujui dulu |
| Build | Software engineer | Sonnet | agen Explore | perubahan sekecil mungkin |
| Test | QA engineer | Sonnet | agen `tester` | hasil tes dalam bahasa sederhana |
| Review | Code reviewer | Sonnet (Opus untuk data/file) | `/code-review` | temuan diperbaiki |
| Review data/file | Security engineer | Opus | agen `security-reviewer` | celah keamanan diperiksa |
| Save | - | Haiku | skill `/commit` | satu commit |
| Deploy | DevOps engineer | Sonnet | belum ada: target hosting belum ditentukan | - |

Model awal sesi: `opusplan` (diatur di `.claude/settings.json`).

## Aturan untuk Claude
- Jelaskan rencana sebelum mengubah kode, lalu tunggu persetujuan.
- Kerjakan satu tugas kecil dalam satu waktu.
- Jalankan tes setelah setiap perubahan.
- Gunakan bahasa sederhana.
- Jangan menaruh kata sandi atau kunci di kode. Simpan di `.env`, di luar Git.
- Jangan memasukkan kata sandi, API key, atau data pribadi ke prompt.
- Jalankan `security-reviewer` untuk kode tentang login, data pengguna, atau unggah file.
- Jika tes gagal, perbaiki penyebabnya. Jangan hapus tesnya.
- File pengguna diproses di browser dan tidak diunggah ke server.

## Checklist per tugas
- [ ] Git bersih sebelum mulai
- [ ] Rencana diminta dan disetujui
- [ ] Model sesuai tahap
- [ ] Tugas cukup kecil untuk selesai sekali jalan
- [ ] Tes dijalankan dan lulus
- [ ] Kode direview
- [ ] Ringkasan perubahan dibaca
- [ ] Sudah di-commit

## Cara menjalankan
- Aplikasi: `npm run dev`
- Tes: `npm test`
- Lint dan build: `npm run lint && npm run build`
