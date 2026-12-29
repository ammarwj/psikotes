# Memasang di VPS

Aplikasi berjalan di Docker dan hanya membuka port lokal di VPS. Nginx meneruskan `psikotes.berani.site` ke port itu, jadi aplikasi lain di VPS tidak terganggu.

## Yang dibutuhkan

- DNS record `A` untuk `psikotes` di domain `berani.site`, isinya IP VPS
- Docker dengan Compose
- Nginx yang terpasang langsung di VPS. Kalau nginx berjalan di Docker, lihat [bagian ini](#kalau-nginx-berjalan-di-container)
- Certbot dengan plugin nginx. Di Ubuntu/Debian: `sudo apt install certbot python3-certbot-nginx`

## Pemasangan pertama

Semua perintah dijalankan di VPS.

**1. Beri VPS akses baca ke repositori.** Repositori ini harus **privat** karena soal dan kunci tes ada di dalamnya, jadi VPS butuh *deploy key*:

```sh
ssh-keygen -t ed25519 -f ~/.ssh/psikotes -N "" -C "vps psikotes"
cat ~/.ssh/psikotes.pub
```

Salin hasilnya ke GitHub: repositori `psikotes` > **Settings** > **Deploy keys** > **Add deploy key**. Biarkan *Allow write access* tidak dicentang.

**2. Ambil kodenya** ke `/opt/psikotes`.

```sh
sudo mkdir -p /opt/psikotes
sudo chown "$USER" /opt/psikotes
git clone -c core.sshCommand="ssh -i ~/.ssh/psikotes -o IdentitiesOnly=yes" git@github.com:ammarwj/psikotes.git /opt/psikotes
```

Kunci itu hanya dipakai untuk project ini, jadi akses Git aplikasi lain di VPS tidak berubah.

**3. Pasang.**

```sh
cd /opt/psikotes
./install.sh
```

Skrip ini:

1. memeriksa Docker, nginx, Certbot, dan DNS sebelum mengubah apa pun
2. mencari port kosong mulai dari 3007, lalu menjalankan aplikasi
3. menambahkan satu berkas nginx, dan membatalkannya kalau ditolak nginx
4. memasang HTTPS. Certbot mungkin menanyakan email dan persetujuan
5. menjadwalkan cadangan harian lewat cron

Kalau berhenti di tengah, perbaiki masalah yang disebutkan, lalu jalankan lagi.

**4. Buka link yang tampil di akhir** untuk membuat kata sandi pengelola.

Setelah itu peserta membuka <https://psikotes.berani.site>, dan pengelola membuka <https://psikotes.berani.site/admin>.

## Memperbarui

**1. Di laptop**, kirim perubahan ke Git:

```sh
git add -A
git commit -m "Jelaskan perubahannya"
git push
```

**2. Di VPS:**

```sh
cd /opt/psikotes
./update.sh
```

Skrip ini mencadangkan database, mengambil kode terbaru dari Git, lalu menjalankan versi baru. Kalau versi baru gagal berjalan, versi lama dijalankan lagi.

Lakukan saat tidak ada tes. Aplikasi berhenti beberapa detik dan pengelola perlu masuk lagi. Jawaban yang sudah tersimpan tidak hilang.

Jangan mengubah kode langsung di VPS, karena `git pull` bisa menolaknya.

## Perawatan

Semua perintah dijalankan di `/opt/psikotes`.

| Keperluan | Perintah |
|---|---|
| Status | `docker compose ps` |
| Log | `docker compose logs -f app` |
| Mulai ulang | `docker compose restart` |
| Cadangkan sekarang | `./deploy/cadangkan.sh` |

> **Jangan jalankan `docker compose down -v`.** Opsi `-v` menghapus database.

**Cadangan** tersimpan di `cadangan/`, 14 yang terakhir. Salin secara berkala ke luar VPS, karena cadangan ini ikut hilang kalau VPS rusak. Isinya data pribadi peserta, jadi simpan di tempat yang aman. Peserta yang dihapus di aplikasi masih ada di cadangan lama sampai cadangan itu terganti.

### Memulihkan cadangan

Seluruh isi database diganti, termasuk kata sandi pengelola.

```sh
./deploy/cadangkan.sh
docker compose down
docker compose run --rm -T app sh -c 'rm -f /data/psikotes.db*; cat > /data/psikotes.db' < cadangan/NAMA_BERKAS.db
docker compose up -d
```

### Memindahkan data dari laptop

Di laptop, dari folder project (ganti `USER@IP_VPS` dengan login VPS):

```sh
sqlite3 data/psikotes.db ".backup 'pindahan.db'"
ssh USER@IP_VPS 'mkdir -p /opt/psikotes/cadangan'
scp pindahan.db USER@IP_VPS:/opt/psikotes/cadangan/
rm pindahan.db
```

Lalu di VPS, ikuti [Memulihkan cadangan](#memulihkan-cadangan) dengan `cadangan/pindahan.db`. Hapus berkas itu setelah berhasil.

### Lupa kata sandi

```sh
docker compose exec app node -e "new (require('node:sqlite').DatabaseSync)('/data/psikotes.db').exec(\"DELETE FROM pengaturan WHERE kunci = 'sandi'\")"
docker compose restart
docker compose logs app
```

Buka link paling bawah di log. Data peserta tidak terpengaruh.

## Kalau nginx berjalan di container

`install.sh` akan berhenti dan memberi tahu kalau port 80 dipakai container. Pasang secara manual:

1. Cari nama jaringan nginx: `docker inspect NAMA_CONTAINER_NGINX --format '{{json .NetworkSettings.Networks}}'`
2. Buat `compose.override.yml` di `/opt/psikotes`:

   ```yaml
   services:
     app:
       networks: [default, proxy]
   networks:
     proxy:
       external: true
       name: NAMA_JARINGAN
   ```

3. Buat `.env` berisi `ALAMAT=https://psikotes.berani.site`. Kalau port 3007 sudah dipakai, tambahkan `PORT_VPS=` dengan port lain.
4. Jalankan `docker compose up -d --build`.
5. Salin isi `deploy/nginx.conf` ke konfigurasi nginx tersebut. Ganti `__DOMAIN__` dengan `psikotes.berani.site` dan alamat `proxy_pass` dengan `http://psikotes:3000`. Sertifikat HTTPS mengikuti cara yang sudah dipakai nginx itu.
6. Jadwalkan `deploy/cadangkan.sh` lewat `crontab -e`.

`update.sh` tetap bisa dipakai seperti biasa.
