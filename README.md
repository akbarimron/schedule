# Schedule

Template aplikasi harian untuk satu orang: catatan jam, uang, jadwal kuliah, dan todolist dalam satu tempat. Isinya kosong. Anda yang menentukan kategori, dompet, proyek, dan jadwalnya.

*A single-user daily planner template: hour-by-hour habit tracker, money planner, weekly schedule, and todo list. It starts empty and the interface is in Indonesian. Setup is `npm install`, `npm run setup`, `npm run build`, `npm start`.*

![Halaman Hari ini dengan data contoh](docs/hari-ini.webp)

Gambar di halaman ini memakai data contoh. Repo ini tidak membawa data apa pun.

## Isinya

**Habit.** Satu hari dibagi per setengah jam. Isi dengan mengusap kisi, menyeret potongan jam, atau mengetik "tidur 22-5, kuliah 8-10". Tiap kegiatan punya warna dan poin sendiri, lalu grafiknya memperlihatkan pola tidur, belajar, dan santai.

![Kisi jam selama sebulan](docs/habit-bulan.webp)

**Planner.** Catat uang dengan satu kalimat, misalnya "bakso 10rb bca". Aplikasi menghitung uang yang benar-benar bebas setelah hutang disisihkan, dan berapa yang aman dipakai hari ini.

![Uang bebas dan catatan terakhir](docs/planner.webp)

**College.** Jadwal satu minggu yang bisa diseret. Kegiatan yang belum jelas waktunya bisa diparkir dulu, atau dikembalikan ke daftar tugas.

![Jadwal minggu dan tempat parkir](docs/college.webp)

**Todolist.** Hari ini, mendatang, papan, daftar, dan kalender. Ada proyek, tag, prioritas, pengulangan, dan pencarian. Todolist memakai alamat sendiri dan hanya bisa melihat tugas, bukan uang atau catatan harian.

Semua halaman tersedia dalam tema terang dan gelap, bisa dipakai dengan keyboard, dan tetap terbuka saat luring. Dari Chrome atau peramban sejenisnya, aplikasi ini bisa dipasang di laptop dan HP.

![Tampilan di HP, tema gelap](docs/hp.webp)

## Menjalankan

Butuh Node.js 22.18 atau lebih baru.

```bash
npm install
npm run setup
npm run build
npm start
```

`npm run setup` menanyakan nama dan kata sandi, lalu menampilkan kunci untuk aplikasi autentikator (Google Authenticator, Aegis, dan sejenisnya). Setelah `npm start`, buka <http://schedule.localhost:3007>. Todolist ada di <http://todolist.localhost:3007>.

Data tersimpan di folder `data/` di komputer Anda, dalam satu berkas SQLite. Folder itu tidak ikut ke git. Cadangan dan ekspor ada di halaman Setelan.

## Mulai dari kosong

1. Buka Habit, bagian Atur, lalu buat kegiatan seperti Tidur, Kuliah, dan Makan.
2. Buka Planner, bagian Atur, lalu buat dompet dan kategori.
3. Buat proyek di Todolist, bagian Daftar.
4. Isi minggu Anda di College.

## Asisten AI (boleh dilewati)

Salin `.env.example` menjadi `.env`, lalu isi `AI_KEY`. Bawaannya memakai Gemini, dan layanan lain yang memakai format chat OpenAI bisa dipasang lewat `AI_URL` dan `AI_MODEL`. Ringkasan catatan yang diperlukan dikirim ke layanan itu saat Anda bertanya. Usulan AI selalu menunggu persetujuan Anda sebelum disimpan. Tanpa kunci, bagian lain tetap jalan.

## Susunan kode

| Folder | Isi |
| --- | --- |
| `web/` | Tampilan, React dan CSS biasa |
| `shared/` | Aturan yang dipakai bersama: hitungan uang, skor, pembaca kalimat, tanggal |
| `server/` | Program lokal kecil yang menyimpan data dan memeriksa login |
| `scripts/` | Setup, kompresi hasil build, dan impor dari ekspor |
| `tests/` | Uji otomatis, jalankan dengan `npm test` |

Program di `server/` hanya menerima sambungan dari komputer itu sendiri dan tidak memakai pustaka tambahan. Alasan di balik tampilannya ada di [DESIGN.md](DESIGN.md).

## Lisensi

MIT, lihat [LICENSE](LICENSE).
