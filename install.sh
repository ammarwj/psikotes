#!/bin/sh
# Pemasangan pertama di VPS: aplikasi (Docker), nginx, HTTPS, dan cadangan harian.
# Pakai: ./install.sh [domain]      Aman dijalankan ulang kalau berhenti di tengah.
set -eu
cd "$(dirname "$0")"
DOMAIN=${1:-psikotes.berani.site}

langkah() { printf '\n== %s\n' "$1"; }
berhenti() { printf '\nBerhenti: %s\n' "$1" >&2; exit 1; }
ada() { command -v "$1" >/dev/null 2>&1; }
SUDO=sudo
[ "$(id -u)" = 0 ] && SUDO=

langkah "Memeriksa VPS (belum ada yang diubah)"
printf '%s' "$DOMAIN" | grep -Eq '^[a-z0-9-]+(\.[a-z0-9-]+)+$' || berhenti "domain \"$DOMAIN\" tidak sah."
ada docker && docker compose version >/dev/null 2>&1 || berhenti "Docker dengan Compose belum terpasang."
docker info >/dev/null 2>&1 || berhenti "Docker tidak bisa diakses. Pastikan Docker berjalan, atau jalankan: sudo ./install.sh $DOMAIN"
case "$($SUDO ss -tlnp 'sport = :80')" in
  *docker-proxy*) berhenti "port 80 dipakai container Docker. Ikuti bagian \"Kalau nginx berjalan di container\" di DEPLOY.md." ;;
  *nginx*) ;;
  *) berhenti "nginx tidak berjalan di port 80. Pasang atau nyalakan nginx dulu." ;;
esac
$SUDO nginx -t >/dev/null 2>&1 || berhenti "konfigurasi nginx yang ada sekarang bermasalah. Periksa dengan: sudo nginx -t"
ada certbot || berhenti "Certbot belum terpasang. Di Ubuntu/Debian: sudo apt install certbot python3-certbot-nginx"
getent hosts "$DOMAIN" >/dev/null || berhenti "$DOMAIN belum mengarah ke mana pun. Buat DNS record A ke IP VPS ini, tunggu beberapa menit, lalu coba lagi."

# Port yang sudah tercatat dipakai lagi; kalau belum ada, cari yang kosong.
PORT_VPS=$(sed -n 's/^PORT_VPS=//p' .env 2>/dev/null | tail -1)
if [ -z "$PORT_VPS" ]; then
  PORT_VPS=3007
  while [ -n "$(ss -Htln "sport = :$PORT_VPS")" ]; do PORT_VPS=$((PORT_VPS + 1)); done
fi
echo "Domain $DOMAIN, port $PORT_VPS"

langkah "Menjalankan aplikasi"
{ grep -vE '^(ALAMAT|PORT_VPS)=' .env 2>/dev/null || true; echo "ALAMAT=https://$DOMAIN"; echo "PORT_VPS=$PORT_VPS"; } > .env.baru
mv .env.baru .env
docker compose up -d --build --wait || berhenti "aplikasi gagal berjalan. Periksa dengan: docker compose logs app"

langkah "Memasang nginx"
terpasang() { $SUDO nginx -T 2>/dev/null | grep -E '^[[:space:]]*server_name[[:space:]]' | tr -s ' \t;' '\n' | grep -Fxq "$DOMAIN"; }
if terpasang; then
  echo "$DOMAIN sudah ada di nginx, tidak diubah."
else
  konf=/etc/nginx/conf.d/$DOMAIN.conf
  [ ! -e "$konf" ] || berhenti "$konf sudah ada, tetapi tidak dipakai nginx. Periksa berkas itu dulu."
  sed -e "s/__DOMAIN__/$DOMAIN/; s/__PORT__/$PORT_VPS/" deploy/nginx.conf |
    if [ -e /proc/net/if_inet6 ]; then cat; else grep -vF '[::]'; fi | $SUDO tee "$konf" >/dev/null
  if ! $SUDO nginx -t || ! terpasang; then
    $SUDO rm -f "$konf"
    berhenti "konfigurasi nginx ditolak dan sudah dibatalkan. Aplikasi lain tidak terpengaruh."
  fi
  $SUDO systemctl reload nginx
fi

langkah "Memasang HTTPS"
$SUDO certbot --nginx -d "$DOMAIN" --redirect --keep-until-expiring ||
  berhenti "sertifikat gagal dibuat. Biasanya karena DNS $DOMAIN belum mengarah ke VPS ini atau port 80 tertutup firewall. Setelah diperbaiki, jalankan lagi ./install.sh"

langkah "Menjadwalkan cadangan harian"
if ! ada crontab; then
  echo "crontab tidak tersedia. Jadwalkan ./deploy/cadangkan.sh dengan cara lain."
elif crontab -l 2>/dev/null | grep -Fq "$PWD/deploy/cadangkan.sh"; then
  echo "Sudah terjadwal."
else
  { crontab -l 2>/dev/null || true; echo "0 2 * * * \"$PWD/deploy/cadangkan.sh\" >> \"$PWD/cadangan.log\" 2>&1"; } | crontab -
  echo "Setiap pukul 02.00 waktu VPS, disimpan di $PWD/cadangan"
fi

langkah "Selesai"
if ada curl && ! curl -fsS -o /dev/null --max-time 15 "https://$DOMAIN/"; then
  echo "Perhatian: https://$DOMAIN belum bisa dibuka dari VPS ini. Periksa DNS dan firewall."
fi
# Halaman masuk baru bisa dibuka (200) setelah kata sandi dibuat.
if ada curl && curl -fs -o /dev/null --max-time 15 "http://127.0.0.1:$PORT_VPS/admin/masuk"; then
  echo "Pengelola: https://$DOMAIN/admin"
else
  docker compose logs --no-log-prefix app | grep -E '^(Buat kata sandi|Pengelola)' | tail -1
fi
