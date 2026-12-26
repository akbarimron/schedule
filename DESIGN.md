# Schedule, arah desain

Design Read: alat harian pribadi (tracker per jam, keuangan, jadwal kuliah, todo) untuk satu mahasiswa yang membukanya belasan kali sehari di HP dan laptop, dengan bahasa editorial krem, tinta, dan ember.

Dial: ENERGY 2 / RHYTHM 3 / MOTION 2

## Bahasa visual
Warna krem, tinta, putih, dan satu aksen ember. Huruf Outfit yang menebal saat judul masuk. Satu kurva gerak `cubic-bezier(0.05, 0.7, 0.1, 1)`. Satu garis tebal yang perannya berubah di tiap halaman.

## Motif: satu garis, lima peran
| Tempat | Garisnya menjadi |
| --- | --- |
| Navigasi | garis ember yang bergeser ke halaman aktif |
| Hari ini | hari Anda, 24 jam dari kiri ke kanan |
| Habit | 24 jam yang diisi warna kegiatan |
| Planner | uang Anda, bagian yang sudah punya tujuan diberi arsir |
| College | garis "sekarang" yang turun di jadwal minggu |
| Todolist | garis yang mencoret tugas selesai |

## Token
| Token | Terang | Gelap | Alasan |
| --- | --- | --- | --- |
| canvas | #fbf9f5 | #14100c | dasar halaman |
| ice | #f3ede3 | #1d1813 | bidang kedua, memisahkan tanpa garis |
| surface | #ffffff | #231d17 | tempat data dibaca |
| mist | #e2d8c9 | #3a3128 | garis pemisah halus |
| edge | #8a7d6c | #867865 | batas kotak isian, minimal 3 banding 1 |
| ink | #1b1611 | #f6efe4 | judul dan angka |
| body | #554c42 | #cdbfae | teks |
| hint | #6a6055 | #ab9d8c | keterangan |
| ember | #d23c07 | #ff6a35 | satu aksen, hanya untuk garis motif, aksi utama, dan "sekarang" |
| board | #11694a | #4fbf93 | hijau papan tulis, untuk uang aman dan selesai |

Dasar tiap halaman berbeda dalam satu keluarga: Habit ember, Planner hijau papan, College tinta, Todolist kertas. Alasannya supaya Anda tahu sedang di mana tanpa membaca judul.

Grafik memakai empat warna urut tetap, lolos uji buta warna di kedua tema:
terang #d23c07, #1f7a57, #c48a12, #3a6fb0; gelap #f0602c, #2fa57a, #c9922a, #5f8fd6.

## Keputusan dan alasannya
- Bagian dalam satu halaman (misalnya Ringkas, Transaksi, Kewajiban) selalu berada tepat di bawah navigasi dan ikut menempel, jadi letaknya sama di semua halaman dan tidak ikut hilang saat digulir.
- Di jadwal College, garis "sekarang" lewat di belakang kotak kegiatan supaya judulnya terbaca. Kegiatan yang sedang berjalan diberi bingkai tebal.
- Tidak ada sidebar dan deretan kartu angka. Tiap halaman dibuka oleh satu hal yang paling sering dicari: jam sekarang, uang bebas, atau tugas berikutnya.
- Navigasi atas berupa tab teks besar di laptop dan bilah bawah di HP, karena jumlah tujuannya cuma lima.
- Outfit dipakai karena bentuknya bulat dan tebalnya bisa diatur halus, jadi judul bisa menebal saat masuk. Angka memakai lebar tetap supaya kolom uang lurus.
- Radius: 4 px untuk sel, 10 px untuk kontrol, 18 px untuk panel. Lingkaran penuh hanya untuk centang.
- Bayangan hanya untuk lapisan yang benar-benar melayang: menu, lembar isian, kartu yang sedang diseret.
- Ikon digambar sendiri dengan garis tebal 2,4 px supaya seirama dengan motif garis. Ikon hanya dipakai kalau artinya jelas, sisanya teks.
- Gerak punya tugas: garis motif memandu mata ke halaman aktif, sel terisi mengikuti arah usapan, tugas selesai dicoret lalu turun. Tidak ada gerak berulang tanpa henti. Setelan "kurangi gerak" di HP dan laptop dihormati.
- Ikon aplikasi berupa huruf S dari Outfit di atas ember. Ini penanda sementara, bukan logo.

## Geser, kursi, popup, dan arsip
- Semua yang bisa digeser memakai satu gerakan yang sama. Baris terangkat mengikuti kursor, tempat kosong bergaris putus menunjukkan tujuan, baris lain bergeser memberi ruang, lalu baris mendarat di tempatnya. Tujuan yang bisa menerima diberi warna ember muda. Selalu ada jalan lain lewat menu atau papan ketik.
- Memilih jam berupa denah kursi karena yang dicari adalah tempat kosong, dan itu lebih cepat dilihat daripada diketik. Kursi terisi memakai warna kategorinya dan tetap bisa dipindah. Jumlah menit per kursi dan jam buka tutupnya diatur sendiri.
- Mengetuk tugas atau acara membuka popup di dekatnya, tidak menutup halaman. Dari situ bisa buka lengkap atau belah layar. Pilihan bawaannya ada di Setelan. Belah layar hanya ada di layar lebar.
- Tugas selesai tetap terlihat sampai diarsipkan sendiri. Yang diarsipkan menjadi baris pudar bergaris putus, bisa dibuka lagi. Teksnya tetap lolos kontras, yang memudar hanya hiasannya.
- Pemberitahuan muncul di dalam lembar yang sedang terbuka, di atas tombolnya, supaya Urungkan selalu bisa ditekan.
- Menu tidak pernah lebih tinggi dari layar. Sisanya digulir di dalam menu.
- Tempat parkir ada supaya Anda boleh ragu. Jadwal yang diparkir tetap ingat asalnya, tidak dihitung sebagai jam terisi, dan ikut terlihat saat pindah minggu. Di layar lebar letaknya tetap di atas daftar tugas, di layar kecil menjadi bilah di atas menu bawah.
- Tujuan bergaris putus hanya muncul saat ada yang digeser. Kartu di tangan mengecil di atas tujuan supaya tulisannya terbaca.
- Bendera di kotak jadwal berarti tugasnya penting atau didahulukan. Rinciannya tertulis di daftar, karena kotak jadwal terlalu sempit untuk banyak tag.

## Terpasang sebagai aplikasi
- Halaman dibuka dari simpanan perangkat dulu, lalu versi baru diambil di belakang. Versi baru dipakai saat itu juga hanya kalau Anda baru membuka dan belum mengetik apa pun.

## Durasi
Tekan 120 ms, buka kartu 240 ms, lembar isian 340 ms, ganti halaman 420 ms. Keluar selalu lebih cepat daripada masuk.
