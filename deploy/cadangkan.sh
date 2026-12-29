#!/bin/sh
# Mencadangkan database selagi aplikasi berjalan. Menyimpan 14 cadangan terakhir di cadangan/.
set -eu
umask 077
cd "$(dirname "$0")/.."
mkdir -p cadangan
tujuan="cadangan/psikotes-$(date +%Y%m%d-%H%M%S).db"
trap 'rm -f "$tujuan.sebagian"' EXIT

docker compose exec -T app node --disable-warning=ExperimentalWarning -e '
  const fs = require("node:fs");
  const { DatabaseSync } = require("node:sqlite");
  const salinan = "/data/cadangan-sementara.db";
  fs.rmSync(salinan, { force: true });
  new DatabaseSync("/data/psikotes.db").prepare("VACUUM INTO ?").run(salinan);
  const isi = fs.readFileSync(salinan);
  fs.rmSync(salinan);
  process.stdout.write(isi);
' > "$tujuan.sebagian"
[ -s "$tujuan.sebagian" ]
mv "$tujuan.sebagian" "$tujuan"
ls -1t cadangan/psikotes-*.db | tail -n +15 | xargs rm -f
echo "Tersimpan: $tujuan"
