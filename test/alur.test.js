// Alur lengkap lewat HTTP: pengelola membuat sesi, beberapa peserta masuk dengan email dan kode.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';

const folder = mkdtempSync(join(tmpdir(), 'psikotes-'));
const JAWABAN = 'ab'.repeat(45);
let server, alamat, cookie;

const minta = (jalur, isi, header = {}) =>
  fetch(alamat + jalur, {
    redirect: 'manual',
    headers: header,
    ...(isi && { method: 'POST', body: typeof isi === 'string' ? isi : new URLSearchParams(isi) }),
  });
const admin = (jalur, isi) => minta(jalur, isi, { cookie });
const lokasi = (r) => r.headers.get('location');

before(async () => {
  Object.assign(process.env, { DATA_DIR: folder, PORT: '0', HOST: '127.0.0.1' });
  const log = console.log;
  const pesan = new Promise((selesai) => (console.log = selesai));
  ({ server } = await import('../src/server.js'));
  const awal = new URL(/http\S+/.exec(await pesan)[0]);
  console.log = log;
  alamat = `http://127.0.0.1:${awal.port}`;
  const r = await minta('/admin/masuk', { kode: awal.searchParams.get('kode'), sandi: randomBytes(12).toString('hex') });
  cookie = r.headers.get('set-cookie').split(';')[0];
});
after(() => {
  server.close();
  server.closeAllConnections();
  rmSync(folder, { recursive: true, force: true });
});

test('banyak peserta memakai satu link dan satu kode', async () => {
  const sesi = lokasi(await admin('/admin/sesi', { nama: 'Rekrutmen', tes: 'papi', kode: 'abc123' }));
  assert.match(sesi, /^\/admin\/sesi\/\d+$/);
  assert.match(await (await minta('/')).text(), /Kode tes/);

  const link = [];
  for (const [email, nama] of [['satu@contoh.test', 'Orang Satu'], ['dua@contoh.test', 'Orang Dua']]) {
    const langkah1 = await minta('/masuk', { email, kode: ' abc 123 ' });
    assert.equal(langkah1.status, 200);
    assert.match(await langkah1.text(), /Nama lengkap/);
    link.push(lokasi(await minta('/daftar', { email, kode: 'ABC123', nama, pendidikan: 'SMK' })));
  }
  assert.notEqual(link[0], link[1]);

  // Masuk lagi dengan email yang sama (huruf besar pun) melanjutkan tes yang sama.
  assert.equal((await minta(`${link[0]}/simpan`, `ab${'-'.repeat(88)}`)).status, 200);
  assert.equal(lokasi(await minta('/masuk', { email: 'SATU@contoh.test', kode: 'abc123' })), link[0]);
  assert.equal(lokasi(await minta('/daftar', { email: 'satu@contoh.test', kode: 'abc123', nama: 'Nama Lain' })), link[0]);

  assert.equal((await minta(`${link[0]}/selesai`, JAWABAN)).status, 200);
  assert.match(await (await minta(link[0])).text(), /Jawaban sudah terkirim/);
  const daftar = await (await admin(sesi)).text();
  assert.match(daftar, /Orang Satu[^]*Selesai|Selesai[^]*Orang Satu/);
  assert.ok(daftar.includes('dua@contoh.test') && !daftar.includes('Nama Lain'));
  assert.match(daftar, /Mulai \d+ \S+ \d{4}, [\d.]+<\/span><span>Selesai \d+ \S+ \d{4}, [\d.]+</);
  const hasil = await admin(link[0].replace('/t/', '/admin/hasil/'));
  assert.equal(hasil.status, 200);
  // Jam mulai dan selesai hanya ada di daftar peserta, tidak di lembar hasil.
  assert.doesNotMatch(await hasil.text(), /WIB|Mulai|Selesai \d/);
  assert.equal(lokasi(await minta(sesi)), '/admin/masuk');
});

test('email, kode, dan sesi yang ditutup', async () => {
  assert.match(await (await minta('/masuk', { email: 'bukan email', kode: 'ABC123' })).text(), /alamat email yang lengkap/);
  assert.match(await (await minta('/masuk', { email: 'a@b.test', kode: 'SALAH1' })).text(), /Kode tidak ditemukan/);
  assert.match(await (await minta('/daftar', { email: 'a@b.test', kode: 'ABC123', nama: ' ' })).text(), /Nama lengkap perlu diisi/);

  await admin('/admin/sesi/1/tutup', {});
  assert.equal((await minta('/masuk', { email: 'baru@contoh.test', kode: 'ABC123' })).status, 403);
  assert.equal((await minta('/daftar', { email: 'baru@contoh.test', kode: 'ABC123', nama: 'Baru' })).status, 403);
  assert.match(lokasi(await minta('/masuk', { email: 'dua@contoh.test', kode: 'ABC123' })), /^\/t\//);
  await admin('/admin/sesi/1/buka', {});
  assert.equal((await minta('/masuk', { email: 'baru@contoh.test', kode: 'ABC123' })).status, 200);
});

test('kode otomatis, kode ganda, dan email yang sama di sesi lain', async () => {
  assert.match(await (await admin('/admin/sesi', { nama: 'X', tes: 'papi', kode: 'ABC123' })).text(), /sudah dipakai/);
  assert.match(await (await admin('/admin/sesi', { nama: 'X', tes: 'papi', kode: 'abc' })).text(), /6 sampai 20/);
  assert.equal((await admin('/admin/sesi', { nama: 'X', tes: 'ist' })).status, 404);

  const sesi = lokasi(await admin('/admin/sesi', { nama: '<b>Kedua</b>', tes: 'papi', kode: '' }));
  const isi = await (await admin(sesi)).text();
  assert.ok(isi.includes('&lt;b&gt;Kedua') && !isi.includes('<b>Kedua'));
  const kode = /class="kode besar">([A-Z2-9]{6})</.exec(isi)[1];
  const link = lokasi(await minta('/daftar', { email: 'satu@contoh.test', kode, nama: 'Orang Satu' }));
  assert.match(await (await minta(link)).text(), /Halo, Orang Satu/);

  // Sesi yang masih berisi peserta tidak ikut terhapus.
  assert.equal(lokasi(await admin(`${sesi}/hapus`, {})), sesi);
  assert.equal(lokasi(await admin(link.replace('/t/', '/admin/hapus/'), {})), sesi);
  assert.equal(lokasi(await admin(`${sesi}/hapus`, {})), '/admin');
});
