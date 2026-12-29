# Psikotes

Aplikasi web untuk mengadakan tes psikologi dan langsung mendapatkan lembar hasilnya. Pengelola membagikan satu link dan satu kode ke semua peserta, peserta masuk dengan email dan kode itu, lalu hasilnya siap dibaca psikolog dan dicetak ke A4.

| Tes | Status |
|---|---|
| PAPI Kostick | Tersedia di rilis 1.0 |
| IST | Direncanakan, belum bisa dipilih ([rincian](#rencana-ist)) |

Aplikasi hanya menghitung skor dan menggambar profil. Penafsirannya tetap tugas psikolog.

## Daftar isi

- [Menjalankan](#menjalankan)
- [Alur penggunaan](#alur-penggunaan)
- [Cara PAPI dihitung](#cara-papi-dihitung)
- [Struktur folder](#struktur-folder)
- [Pengaturan](#pengaturan)
- [Data dan keamanan](#data-dan-keamanan)
- [Memasang di server](#memasang-di-server)
- [Pengembangan](#pengembangan)
- [Rencana: IST](#rencana-ist)
- [Hak cipta alat tes](#hak-cipta-alat-tes)

## Menjalankan

Butuh [Node.js](https://nodejs.org) 22.13 atau lebih baru. Tidak ada paket yang perlu dipasang.

```sh
npm start
```

Saat pertama kali dijalankan, terminal menampilkan link untuk membuat kata sandi pengelola (minimal 10 karakter). Setelah itu:

- Pengelola membuka <http://localhost:3000/admin>
- Peserta membuka <http://localhost:3000>

## Alur penggunaan

**Pengelola**

1. Masuk dengan kata sandi di `/admin`.
2. Buat **sesi tes**, misalnya "Rekrutmen Januari". Kodenya bisa diisi sendiri (6 sampai 20 huruf atau angka) atau dibuat otomatis.
3. Klik **Salin undangan**, lalu kirim ke semua peserta. Isinya link dan kode. Linknya selalu sama, dan kode menentukan sesinya.
4. Pantau status setiap peserta di halaman sesi: belum mulai, sedang mengerjakan, atau selesai. Daftarnya diperbarui otomatis, lengkap dengan waktu mulai dan selesai. Waktu itu tidak ikut di lembar hasil.
5. Klik **Lihat hasil**, centang lembar yang ingin dicetak, lalu klik **Cetak atau simpan PDF**.
6. Klik **Tutup sesi** kalau sudah tidak menerima peserta baru. Yang sudah masuk tetap bisa menyelesaikan tesnya.

Peserta yang dibuat sebelum ada kode tes tersimpan di **Peserta sebelumnya**, dan link pribadinya tetap berfungsi.

**Peserta**

1. Buka link, lalu masukkan email dan kode. Yang baru pertama masuk juga mengisi nama dan pendidikan terakhir (boleh dikosongkan).
2. Pilih satu dari dua pernyataan di setiap soal. Semua soal wajib dijawab.
3. Periksa atau ubah jawaban kapan saja lewat lembar jawaban, dengan memilih nomornya.
4. Jawaban tersimpan otomatis. Kalau terputus, masuk lagi dengan email dan kode yang sama, dari perangkat mana pun.
5. Klik **Kirim jawaban**. Setelah itu jawaban tidak bisa diubah, dan peserta tidak melihat hasilnya. Satu email hanya bisa mengerjakan sekali di setiap sesi.

## Cara PAPI dihitung

- Ada 90 soal, masing-masing berisi dua pernyataan (a dan b).
- Setiap pernyataan yang dipilih memberi 1 poin ke satu dari 20 aspek.
- Tiap aspek punya 9 pernyataan, jadi skornya 0 sampai 9 dan jumlah ke-20 skor selalu 90.

Roda profil mengikuti lembar "Pegangan Psikolog": 20 aspek searah jarum jam dengan G di puncak. Skala **K dan Z terbalik** (0 di luar, 9 di dalam). Yang dibalik hanya posisinya di roda, bukan skornya.

Perhitungan ini sudah dicocokkan dengan hasil manual tiga peserta, dan ke-60 skornya sama. Kuncinya ada di `src/tes/papi/skor.js`.

Kuncinya juga sesuai dengan arah panah di lembar rekapan manual.

Lembar hasil PAPI berisi:

1. **Roda profil** beserta tabel 20 skor.
2. **Lampiran rekapan jawaban.** Panah mendatar berarti jawaban a, panah miring berarti b, dan setiap panah mengarah ke kotak aspeknya.
3. **Lampiran pilihan peserta.** Ke-90 soal dengan pernyataan yang dipilih ditandai.

## Struktur folder

```text
psikotes/
├── src/
│   ├── server.js          Server HTTP, rute, dan login pengelola
│   ├── db.js              Database SQLite
│   ├── halaman.js         Semua halaman HTML
│   ├── html.js            Pengaman teks sebelum masuk ke HTML
│   ├── public/            CSS dan JavaScript untuk browser
│   │   ├── gaya.css
│   │   ├── admin.js       Salin undangan, pantau peserta, dan cetak
│   │   ├── tes.js         Pengerjaan PAPI
│   │   └── subtes.js      Pengerjaan tes berwaktu (IST)
│   └── tes/
│       ├── index.js       Daftar tes dan status rilisnya
│       ├── papi/          Soal, kunci, roda, dan rekapan PAPI
│       └── ist/           Draf IST, belum dirilis
├── test/                  Tes otomatis
├── install.sh, update.sh  Memasang dan memperbarui di VPS
├── DEPLOY.md              Panduan VPS
├── deploy/                Konfigurasi nginx dan skrip cadangan
├── Dockerfile, compose.yml
├── data/                  Database (dibuat otomatis, tidak masuk Git)
└── referensi/             Berkas peserta dan bahan tes (tidak masuk Git)
    ├── peserta/           Satu folder per peserta
    └── ist/               Ekspor CSV dari Google Form
```

Aplikasi tidak membaca folder `referensi/`. Isinya hanya bahan untuk mencocokkan hasil.

## Pengaturan

Semuanya opsional dan diatur lewat environment variable.

| Nama | Bawaan | Kegunaan |
|---|---|---|
| `PORT` | `3000` | Port server |
| `HOST` | `127.0.0.1` | Hanya bisa dibuka dari komputer ini. Isi `0.0.0.0` supaya perangkat lain di jaringan yang sama bisa membukanya |
| `ALAMAT` | kosong | Alamat yang dibuka peserta, misalnya `https://psikotes.berani.site`. Kalau kosong, mengikuti alamat yang sedang dibuka |
| `DATA_DIR` | `data/` | Lokasi database |
| `TES_DRAF` | kosong | Isi `1` untuk menampilkan tes yang belum dirilis. Hanya untuk pengembangan |

Contoh supaya peserta di Wi-Fi yang sama bisa mengerjakan dari HP:

```sh
HOST=0.0.0.0 npm start
```

Buka aplikasinya lewat alamat IP komputer, misalnya `http://192.168.1.10:3000`, sebelum menyalin undangan. Link di undangan mengikuti alamat yang sedang dibuka. Koneksi ini tidak terenkripsi, jadi gunakan hanya di jaringan yang dipercaya.

## Data dan keamanan

- Nama, email, jawaban, dan hasil peserta tersimpan di `data/psikotes.db`. Aplikasi tidak mengirim data ke layanan lain.
- Hasil hanya bisa dibuka setelah masuk sebagai pengelola. Kata sandi disimpan dalam bentuk hash.
- Email peserta tidak diverifikasi. Orang yang tahu kode sesi dan email peserta lain bisa membuka tes peserta itu selama belum dikirim. Bagikan kode hanya ke peserta, dan tutup sesi setelah selesai.
- Login berlaku 12 jam dan berakhir saat server dijalankan ulang. Setelah 5 kali salah kata sandi, login dikunci selama 1 menit.
- Menghapus peserta bersifat permanen.

**Mencadangkan database** (aman dilakukan saat server berjalan):

```sh
sqlite3 data/psikotes.db ".backup 'cadangan.db'"
```

**Lupa kata sandi:** hentikan server, jalankan perintah ini, lalu `npm start` lagi. Terminal akan menampilkan link untuk membuat kata sandi baru. Data peserta tidak terpengaruh.

```sh
sqlite3 data/psikotes.db "DELETE FROM pengaturan WHERE kunci = 'sandi'"
```

## Memasang di server

Aplikasi dipasang di VPS dengan Docker dan nginx, di <https://psikotes.berani.site>. Panduannya ada di [DEPLOY.md](DEPLOY.md).

### Sebelum rilis 1.0

- [x] Skor PAPI cocok dengan hasil manual (3 peserta, 60 skor)
- [x] Kunci PAPI sesuai dengan lembar rekapan manual
- [ ] Izin penggunaan PAPI dipastikan
- [ ] Domain dan HTTPS aktif
- [ ] Pencadangan database di VPS berjalan (skripnya sudah diuji, termasuk memulihkan)
- [ ] Peserta diberi tahu data apa yang disimpan dan berapa lama

## Pengembangan

```sh
npm test
```

Tes otomatis memeriksa kunci dan skor terhadap hasil manual, kelengkapan soal, skala K dan Z di roda, serta alur pengelola dan peserta dari membuat sesi sampai hasil.

**Menambah tes baru**

1. Buat folder di `src/tes/` untuk soal, kunci, dan tampilan hasilnya.
2. Daftarkan di `src/tes/index.js` dengan `rilis: false`.
3. Coba dengan `TES_DRAF=1 npm start`.
4. Cocokkan dengan hasil manual dan tambahkan sebagai tes otomatis.
5. Ubah menjadi `rilis: true`.

## Rencana: IST

IST (Intelligenz Struktur Test) akan ditambahkan setelah rilis PAPI. Targetnya sembilan subtes berwaktu dengan lembar hasil berisi RW, SW, dan IQ.

Alur skornya: jawaban benar menjadi **RW**, RW diubah menjadi **SW** lewat tabel norma, lalu SW total diubah menjadi **IQ**.

Drafnya sudah ada di `src/tes/ist/`, tetapi tidak bisa dipilih untuk peserta baru.

| Subtes | Soal | Waktu | Status draf |
|---|---|---|---|
| SE | 1-20 | 6 menit | Selesai, cocok dengan hasil manual 2 peserta |
| WA | 21-40 | 6 menit | Selesai, cocok dengan hasil manual 2 peserta. Kunci nomor 40 perlu dipastikan |
| AN | 41-60 | 7 menit | Selesai, kunci belum dicocokkan dengan Google Form |
| GE | 61-76 | 8 menit | Penilaian manual 0/1/2 selesai, tabel konversi ke RW belum ada |
| RA | 77-96 | 10 menit | Selesai, kunci dihitung dari soal dan belum dicocokkan |
| ZR | 97-116 | 10 menit | Belum dibuat. Soal 100, 104, dan 109 di Google Form perlu dicek |
| FA | 117-136 | 7 menit | Belum dibuat. Perlu gambar dan kunci |
| WU | 137-156 | 9 menit | Belum dibuat. Perlu gambar dan kunci |
| ME | 157-176 | 3 menit menghafal, 6 menit mengerjakan | Belum dibuat. Perlu daftar kata dan kunci |

**Bahan yang masih dibutuhkan**

- [ ] Ekspor CSV Google Form IST 3 sampai 9, untuk mencocokkan kunci
- [ ] Gambar soal dan contoh FA dan WU
- [ ] Daftar kata hafalan ME
- [ ] Soal asli ZR nomor 100, 104, dan 109
- [ ] Kepastian kunci WA nomor 40, karena Google Form dan lembar kunci berbeda
- [ ] Tabel konversi nilai GE ke RW
- [ ] Tabel norma RW ke SW per kelompok umur, dan tabel IQ

**Yang masih perlu dibuat**

- [ ] Subtes ZR, FA, WU, dan ME, termasuk tahap menghafal
- [ ] Tanggal lahir peserta, untuk memilih norma umur
- [ ] Perhitungan SW dan IQ serta grafik profil

## Hak cipta alat tes

PAPI dan IST adalah alat tes yang dilindungi hak cipta. Pastikan izin penggunaannya sebelum aplikasi dipakai. Soal dan kuncinya ikut tersimpan di dalam kode, jadi simpan project ini di repositori **privat**.
