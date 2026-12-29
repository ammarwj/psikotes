#!/bin/sh
# Mengambil kode terbaru dari Git lalu memperbarui aplikasi di VPS.
# Database dicadangkan dulu. Kalau versi baru gagal, versi lama dijalankan lagi.
# Pakai: ./update.sh
set -eu
cd "$(dirname "$0")"

langkah() { printf '\n== %s\n' "$1"; }
berhenti() { printf '\nBerhenti: %s\n' "$1" >&2; exit 1; }
docker info >/dev/null 2>&1 || berhenti "Docker tidak bisa diakses. Coba: sudo ./update.sh"
[ -f .env ] || berhenti "aplikasi belum dipasang. Jalankan ./install.sh dulu."

langkah "Mencadangkan database"
if [ -n "$(docker compose ps -q --status running app)" ]; then
  ./deploy/cadangkan.sh || berhenti "cadangan gagal, jadi pembaruan dibatalkan. Aplikasi tetap berjalan."
else
  echo "Aplikasi sedang tidak berjalan, cadangan dilewati."
fi

langkah "Mengambil kode terbaru dari Git"
if [ -d .git ]; then
  git pull --ff-only || berhenti "git pull gagal. Aplikasi tetap berjalan dengan versi lama. Periksa dengan: git status"
  git log -1 --format='Versi: %h %s (%cd)' --date=format:'%d-%m-%Y %H:%M'
else
  echo "Folder ini bukan hasil git clone, jadi memakai kode yang ada di sini."
fi

langkah "Membangun dan menjalankan versi baru"
lebih_lama=$(docker image ls -q psikotes:sebelumnya)
ada_lama=
if docker image inspect psikotes:latest >/dev/null 2>&1; then
  docker tag psikotes:latest psikotes:sebelumnya
  ada_lama=ya
fi
docker compose build || berhenti "versi baru gagal dibangun. Aplikasi tetap berjalan dengan versi lama."
if ! docker compose up -d --wait; then
  docker compose logs --tail 20 app || true
  [ -n "$ada_lama" ] || berhenti "versi baru gagal berjalan."
  docker tag psikotes:sebelumnya psikotes:latest
  docker compose up -d --no-build --wait || berhenti "versi baru dan versi lama sama-sama gagal. Periksa: docker compose logs app"
  berhenti "versi baru gagal berjalan (log di atas). Versi lama sudah dijalankan lagi."
fi
# Hanya membuang image psikotes yang sudah dua versi di belakang.
[ -z "$lebih_lama" ] || docker image rm "$lebih_lama" >/dev/null 2>&1 || true

langkah "Selesai"
docker compose ps
