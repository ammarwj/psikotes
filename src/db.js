import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes, randomInt, scryptSync, timingSafeEqual } from 'node:crypto';

// Tanpa huruf dan angka yang mudah tertukar (0/O, 1/I/L).
const HURUF_KODE = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const kodeAcak = () => Array.from({ length: 6 }, () => HURUF_KODE[randomInt(HURUF_KODE.length)]).join('');

export function bukaDb(folder) {
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(join(folder, 'psikotes.db'));
  // acara: satu sesi tes untuk banyak orang, dimasuki dengan kode.
  // sesi: pengerjaan satu peserta. acara NULL berarti dibuat sebelum ada kode.
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS acara (
      id INTEGER PRIMARY KEY,
      nama TEXT NOT NULL,
      tes TEXT NOT NULL,
      kode TEXT NOT NULL UNIQUE,
      buka INTEGER NOT NULL DEFAULT 1,
      dibuat TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sesi (
      token TEXT PRIMARY KEY,
      tes TEXT NOT NULL,
      nama TEXT NOT NULL,
      keterangan TEXT NOT NULL DEFAULT '',
      jawaban TEXT NOT NULL,
      dibuat TEXT NOT NULL,
      selesai TEXT
    );
    CREATE TABLE IF NOT EXISTS pengaturan (kunci TEXT PRIMARY KEY, nilai TEXT NOT NULL);
  `);
  // Kolom untuk tes bersubtes; database lama ditambahi tanpa mengubah isinya.
  const kolom = new Set(db.prepare('PRAGMA table_info(sesi)').all().map((k) => k.name));
  if (!kolom.has('bagian')) db.exec('ALTER TABLE sesi ADD COLUMN bagian INTEGER NOT NULL DEFAULT 0');
  if (!kolom.has('batas')) db.exec('ALTER TABLE sesi ADD COLUMN batas INTEGER');
  if (!kolom.has('nilai')) db.exec('ALTER TABLE sesi ADD COLUMN nilai TEXT');
  if (!kolom.has('mulai')) db.exec('ALTER TABLE sesi ADD COLUMN mulai TEXT');
  if (!kolom.has('acara')) db.exec('ALTER TABLE sesi ADD COLUMN acara INTEGER REFERENCES acara(id)');
  if (!kolom.has('email')) db.exec('ALTER TABLE sesi ADD COLUMN email TEXT');
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS sesi_acara_email ON sesi (acara, email)');
  const q = {
    buatAcara: db.prepare('INSERT INTO acara (nama, tes, kode, dibuat) VALUES (?, ?, ?, ?)'),
    semuaAcara: db.prepare(`
      SELECT acara.*, count(sesi.token) AS peserta, count(sesi.selesai) AS selesai,
        count(CASE WHEN sesi.selesai IS NULL AND (sesi.mulai IS NOT NULL OR sesi.batas IS NOT NULL OR sesi.bagian > 0) THEN 1 END) AS berjalan
      FROM acara LEFT JOIN sesi ON sesi.acara = acara.id GROUP BY acara.id ORDER BY acara.id DESC`),
    acara: db.prepare('SELECT * FROM acara WHERE id = ?'),
    acaraKode: db.prepare('SELECT * FROM acara WHERE kode = ?'),
    bukaAcara: db.prepare('UPDATE acara SET buka = ? WHERE id = ?'),
    hapusAcara: db.prepare('DELETE FROM acara WHERE id = ? AND NOT EXISTS (SELECT 1 FROM sesi WHERE sesi.acara = acara.id)'),
    buat: db.prepare(`
      INSERT INTO sesi (token, tes, nama, keterangan, jawaban, dibuat, acara, email) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (acara, email) DO NOTHING`),
    peserta: db.prepare('SELECT * FROM sesi WHERE acara IS ? ORDER BY dibuat DESC, rowid DESC'),
    pesertaEmail: db.prepare('SELECT * FROM sesi WHERE acara = ? AND email = ?'),
    satu: db.prepare('SELECT * FROM sesi WHERE token = ?'),
    simpan: db.prepare('UPDATE sesi SET jawaban = ?, mulai = COALESCE(mulai, ?) WHERE token = ? AND selesai IS NULL'),
    selesai: db.prepare('UPDATE sesi SET jawaban = ?, selesai = ? WHERE token = ? AND selesai IS NULL'),
    mulai: db.prepare('UPDATE sesi SET batas = ? WHERE token = ? AND bagian = ? AND batas IS NULL AND selesai IS NULL'),
    lanjut: db.prepare('UPDATE sesi SET bagian = bagian + 1, batas = NULL, selesai = ? WHERE token = ? AND bagian = ? AND selesai IS NULL'),
    nilai: db.prepare('UPDATE sesi SET nilai = ? WHERE token = ?'),
    hapus: db.prepare('DELETE FROM sesi WHERE token = ?'),
    baca: db.prepare('SELECT nilai FROM pengaturan WHERE kunci = ?'),
    tulis: db.prepare('INSERT INTO pengaturan (kunci, nilai) VALUES (?, ?)'),
  };
  return {
    // Mengembalikan id, atau null kalau kode pilihan pengelola sudah dipakai.
    buatAcara(nama, tes, kode) {
      for (;;) {
        const k = kode || kodeAcak();
        if (!q.acaraKode.get(k)) return Number(q.buatAcara.run(nama, tes, k, new Date().toISOString()).lastInsertRowid);
        if (kode) return null;
      }
    },
    semuaAcara: () => q.semuaAcara.all(),
    acara: (id) => q.acara.get(id),
    acaraKode: (kode) => q.acaraKode.get(kode),
    bukaAcara: (id, buka) => q.bukaAcara.run(buka ? 1 : 0, id),
    // Hanya menghapus acara yang sudah tidak punya peserta.
    hapusAcara: (id) => q.hapusAcara.run(id).changes > 0,
    // Kalau email sudah terdaftar di acara itu, data lamanya dipertahankan.
    daftarkan(acara, email, jawabanAwal, nama, keterangan) {
      const token = randomBytes(12).toString('base64url');
      q.buat.run(token, acara.tes, nama, keterangan, jawabanAwal, new Date().toISOString(), acara.id, email);
      return q.pesertaEmail.get(acara.id, email);
    },
    // id null: peserta dari skema link pribadi
    peserta: (id) => q.peserta.all(id),
    pesertaEmail: (id, email) => q.pesertaEmail.get(id, email),
    sesi: (token) => q.satu.get(token),
    simpanJawaban: (token, jawaban) => q.simpan.run(jawaban, new Date().toISOString(), token).changes > 0,
    selesaikan: (token, jawaban) => q.selesai.run(jawaban, new Date().toISOString(), token).changes > 0,
    mulaiBagian: (token, bagian, batas) => q.mulai.run(batas, token, bagian),
    // selesai: waktu selesai kalau ini bagian terakhir, selain itu null
    lanjutBagian: (token, bagian, selesai) => q.lanjut.run(selesai, token, bagian),
    simpanNilai: (token, nilai) => q.nilai.run(JSON.stringify(nilai), token),
    hapusSesi: (token) => q.hapus.run(token),
    adaSandi: () => Boolean(q.baca.get('sandi')),
    aturSandi(sandi) {
      const garam = randomBytes(16);
      q.tulis.run('sandi', `${garam.toString('hex')}:${scryptSync(sandi, garam, 64).toString('hex')}`);
    },
    cekSandi(sandi) {
      const [garam, hash] = q.baca.get('sandi').nilai.split(':').map((h) => Buffer.from(h, 'hex'));
      return timingSafeEqual(hash, scryptSync(sandi, garam, 64));
    },
    tutup: () => db.close(),
  };
}
