import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { bukaDb } from './db.js';
import { TES, tesTersedia } from './tes/index.js';
import { SUBTES, jawabanSah } from './tes/ist/index.js';
import * as halaman from './halaman.js';

const PORT = Number(process.env.PORT ?? 3000);
const HOST = process.env.HOST ?? '127.0.0.1';
// Alamat yang dibuka peserta, misalnya https://tes.contoh.com. Kosong: mengikuti alamat yang sedang dibuka.
const ALAMAT = (process.env.ALAMAT ?? '').replace(/\/+$/, '');
const db = bukaDb(process.env.DATA_DIR ?? fileURLToPath(new URL('../data', import.meta.url)));

const UMUR_LOGIN = 12 * 60 * 60 * 1000;
const login = new Map(); // id cookie -> waktu kedaluwarsa
const kodeAwal = randomBytes(9).toString('base64url');
let gagal = 0;
let tungguSampai = 0;

const berkas = Object.fromEntries(
  [['gaya.css', 'text/css'], ['tes.js', 'text/javascript'], ['subtes.js', 'text/javascript'], ['admin.js', 'text/javascript'], ['ikon.svg', 'image/svg+xml']].map(([n, tipe]) => [
    `/${n}`,
    { tipe, isi: readFileSync(new URL(`./public/${n}`, import.meta.url)) },
  ]),
);

function kirim(res, status, isi, tipe = 'text/html', tambahan = {}) {
  res.writeHead(status, {
    'Content-Type': `${tipe}; charset=utf-8`,
    'Cache-Control': 'no-store',
    'Content-Security-Policy': "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    'X-Content-Type-Options': 'nosniff',
    ...tambahan,
  });
  res.end(isi);
}
const alihkan = (res, ke, tambahan = {}) => res.writeHead(303, { Location: ke, ...tambahan }).end();
const tidakAda = (res) =>
  kirim(res, 404, halaman.pesan('Halaman tidak ditemukan', 'Periksa lagi link yang Anda terima, atau minta link baru.'));

async function badan(req) {
  const potongan = [];
  let ukuran = 0;
  for await (const p of req) {
    if ((ukuran += p.length) > 100_000) throw Object.assign(new Error('Terlalu besar'), { status: 413 });
    potongan.push(p);
  }
  return Buffer.concat(potongan).toString('utf8');
}
const formulir = async (req) => new URLSearchParams(await badan(req));

const idLogin = (req) => /(?:^|;\s*)masuk=([\w-]+)/.exec(req.headers.cookie ?? '')?.[1];
const sudahMasuk = (req) => (login.get(idLogin(req)) ?? 0) > Date.now();
function masukkan(req, res) {
  const id = randomBytes(24).toString('base64url');
  login.set(id, Date.now() + UMUR_LOGIN);
  const aman = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
  alihkan(res, '/admin', {
    'Set-Cookie': `masuk=${id}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${UMUR_LOGIN / 1000}${aman}`,
  });
}

// Jawaban yang dikirim tepat saat waktu habis masih diterima selama jeda jaringan ini.
const TENGGANG = 5000;

const tutupBagian = (sesi) =>
  db.lanjutBagian(sesi.token, sesi.bagian, sesi.bagian + 1 >= TES[sesi.tes].subtes.length ? new Date().toISOString() : null);

// Menutup subtes yang waktunya sudah habis, termasuk kalau peserta menutup halamannya.
function segarkan(sesi) {
  if (!sesi || sesi.selesai || !sesi.batas || Date.now() <= sesi.batas + TENGGANG) return sesi;
  tutupBagian(sesi);
  return db.sesi(sesi.token);
}

async function ruteSubtes(req, res, token, aksi) {
  // Badan dibaca dulu supaya sesi yang dipakai adalah keadaan terbaru.
  const isi = req.method === 'POST' ? await badan(req) : '';
  const sesi = segarkan(db.sesi(token));
  if (!sesi) return tidakAda(res);
  const tes = TES[sesi.tes];

  if (req.method === 'GET' && !aksi) {
    if (sesi.selesai) return kirim(res, 200, halaman.terkirim());
    return kirim(res, 200, sesi.batas ? halaman.kerjakanSubtes(sesi, tes, Date.now()) : halaman.petunjukSubtes(sesi, tes));
  }
  if (req.method === 'POST' && aksi === 'mulai') {
    const bagian = Number(new URLSearchParams(isi).get('bagian'));
    if (!sesi.selesai && bagian === sesi.bagian) db.mulaiBagian(token, bagian, Date.now() + tes.subtes[bagian].menit * 60_000);
    return alihkan(res, `/t/${token}`);
  }
  if (req.method === 'POST' && (aksi === 'simpan' || aksi === 'selesai')) {
    let data;
    try {
      data = JSON.parse(isi);
    } catch {
      return kirim(res, 400, 'Data tidak sah', 'text/plain');
    }
    if (sesi.selesai || !sesi.batas || data?.bagian !== sesi.bagian) return kirim(res, 409, 'Subtes sudah ditutup', 'text/plain');
    const sub = tes.subtes[sesi.bagian];
    if (!jawabanSah(sub, data.jawaban)) return kirim(res, 400, 'Data tidak sah', 'text/plain');
    db.simpanJawaban(token, JSON.stringify({ ...JSON.parse(sesi.jawaban), [sub.id]: data.jawaban }));
    if (aksi === 'selesai') tutupBagian(sesi);
    return kirim(res, 200, 'ok', 'text/plain');
  }
  return tidakAda(res);
}

async function rutePeserta(req, res, token, aksi) {
  const sesi = db.sesi(token);
  if (!sesi) return tidakAda(res);
  const tes = TES[sesi.tes];
  if (tes.subtes) return ruteSubtes(req, res, token, aksi);

  if (req.method === 'GET' && !aksi) {
    return kirim(
      res,
      200,
      sesi.selesai
        ? halaman.terkirim()
        : halaman.kerjakan(sesi, tes),
    );
  }
  if (req.method === 'POST' && (aksi === 'simpan' || aksi === 'selesai')) {
    const jawaban = await badan(req);
    const pola = aksi === 'selesai' ? /^[ab]+$/ : /^[ab-]+$/;
    if (jawaban.length !== tes.soal.length || !pola.test(jawaban)) return kirim(res, 400, 'Jawaban tidak lengkap', 'text/plain');
    const berhasil = aksi === 'selesai' ? db.selesaikan(token, jawaban) : db.simpanJawaban(token, jawaban);
    return kirim(res, berhasil ? 200 : 409, berhasil ? 'ok' : 'Tes sudah selesai', 'text/plain');
  }
  return tidakAda(res);
}

async function ruteSandi(req, res, url) {
  const baru = !db.adaSandi();
  const data = req.method === 'POST' ? await formulir(req) : url.searchParams;
  const kode = data.get('kode') ?? '';
  if (baru && kode !== kodeAwal) {
    return kirim(res, 403, halaman.pesan('Kata sandi belum dibuat', 'Buka link pengaturan awal yang tampil di terminal server.'));
  }
  if (req.method !== 'POST') return kirim(res, 200, halaman.sandi({ baru, kode }));

  const sandi = data.get('sandi') ?? '';
  if (baru) {
    if (sandi.length < 10) return kirim(res, 400, halaman.sandi({ baru, kode, galat: 'Kata sandi minimal 10 karakter.' }));
    db.aturSandi(sandi);
    return masukkan(req, res);
  }
  if (Date.now() < tungguSampai) {
    return kirim(res, 429, halaman.sandi({ baru, galat: 'Terlalu banyak percobaan. Tunggu satu menit, lalu coba lagi.' }));
  }
  if (!db.cekSandi(sandi)) {
    if (++gagal >= 5) {
      gagal = 0;
      tungguSampai = Date.now() + 60_000;
    }
    return kirim(res, 401, halaman.sandi({ baru, galat: 'Kata sandi salah.' }));
  }
  gagal = 0;
  return masukkan(req, res);
}

const rapikanKode = (kode) => (kode ?? '').replace(/\s/g, '').toUpperCase();
const alamatPublik = (req) => ALAMAT || `${req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http'}://${req.headers.host}`;

// Pintu masuk peserta: email dan kode, lalu nama untuk yang baru pertama kali masuk.
async function ruteMasuk(req, res, daftar) {
  const data = await formulir(req);
  const email = (data.get('email') ?? '').trim().toLowerCase();
  const kode = rapikanKode(data.get('kode'));
  const tolak = (galat, status = 400) => kirim(res, status, halaman.masukTes({ email, kode, galat }));

  if (email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return tolak('Tulis alamat email yang lengkap, misalnya nama@gmail.com.');
  const acara = db.acaraKode(kode);
  if (!acara) {
    await new Promise((lanjut) => setTimeout(lanjut, 500)); // memperlambat percobaan menebak kode
    return tolak('Kode tidak ditemukan. Periksa lagi kode dari penyelenggara.');
  }
  const terdaftar = db.pesertaEmail(acara.id, email);
  if (terdaftar) return alihkan(res, `/t/${terdaftar.token}`);
  if (!acara.buka) return tolak('Sesi tes ini sudah ditutup. Hubungi penyelenggara.', 403);
  if (!daftar) return kirim(res, 200, halaman.isiIdentitas({ acara, email }));

  const nama = (data.get('nama') ?? '').trim().slice(0, 100);
  if (!nama) return kirim(res, 400, halaman.isiIdentitas({ acara, email, galat: 'Nama lengkap perlu diisi.' }));
  const pendidikan = (data.get('pendidikan') ?? '').trim().slice(0, 100);
  return alihkan(res, `/t/${db.daftarkan(acara, email, TES[acara.tes].jawabanAwal, nama, pendidikan).token}`);
}

const daftarAcara = (req, res, status = 200, tambahan = {}) =>
  kirim(
    res,
    status,
    halaman.daftarAcara({
      acara: db.semuaAcara(),
      lama: db.peserta(null).length,
      tes: TES,
      tersedia: tesTersedia(),
      alamat: alamatPublik(req),
      ...tambahan,
    }),
  );

async function ruteAcara(req, res, id, aksi) {
  if (req.method === 'POST' && !id) {
    const data = await formulir(req);
    const nama = (data.get('nama') ?? '').trim().slice(0, 100);
    const kode = rapikanKode(data.get('kode'));
    const tes = data.get('tes');
    if (!tesTersedia().includes(tes)) return tidakAda(res);
    const tolak = (galat) => daftarAcara(req, res, 400, { isian: { nama, kode }, galat });
    if (!nama) return tolak('Nama sesi perlu diisi.');
    if (kode && !/^[A-Z0-9]{6,20}$/.test(kode)) return tolak('Kode harus 6 sampai 20 huruf atau angka, tanpa tanda baca.');
    const baru = db.buatAcara(nama, tes, kode);
    return baru ? alihkan(res, `/admin/sesi/${baru}`) : tolak('Kode itu sudah dipakai sesi lain. Pilih kode yang berbeda.');
  }
  const acara = /^\d+$/.test(id ?? '') ? db.acara(Number(id)) : null;
  if (!acara && id !== 'lama') return tidakAda(res);
  if (req.method === 'GET' && !aksi) {
    // Menutup dulu subtes yang waktunya habis supaya statusnya terbaru.
    const peserta = db.peserta(acara?.id ?? null).map(segarkan);
    return kirim(res, 200, halaman.detailAcara({ acara, peserta, tes: TES, alamat: alamatPublik(req) }));
  }
  if (req.method === 'POST' && acara) {
    if (aksi === 'buka' || aksi === 'tutup') {
      db.bukaAcara(acara.id, aksi === 'buka');
      return alihkan(res, `/admin/sesi/${acara.id}`);
    }
    if (aksi === 'hapus') return alihkan(res, db.hapusAcara(acara.id) ? '/admin' : `/admin/sesi/${acara.id}`);
  }
  return tidakAda(res);
}

async function ruteAdmin(req, res, url) {
  const [, , aksi, token, sub] = url.pathname.split('/');
  if (aksi === 'masuk') return ruteSandi(req, res, url);
  if (!sudahMasuk(req)) return alihkan(res, '/admin/masuk');
  if (aksi === 'sesi') return ruteAcara(req, res, token, sub);

  if (req.method === 'GET') {
    if (!aksi) return daftarAcara(req, res);
    const sesi = aksi === 'hasil' && token ? segarkan(db.sesi(token)) : null;
    return sesi?.selesai ? kirim(res, 200, halaman.hasil(sesi, TES[sesi.tes])) : tidakAda(res);
  }
  if (req.method === 'POST') {
    if (aksi === 'keluar') {
      login.delete(idLogin(req));
      return alihkan(res, '/admin/masuk');
    }
    if (aksi === 'hapus' && token) {
      const sesi = db.sesi(token);
      if (!sesi) return tidakAda(res);
      db.hapusSesi(token);
      return alihkan(res, `/admin/sesi/${sesi.acara ?? 'lama'}`);
    }
    if (aksi === 'nilai' && token) {
      const data = await formulir(req);
      const sesi = db.sesi(token);
      if (!sesi?.selesai || sesi.tes !== 'ist') return tidakAda(res);
      const nilai = SUBTES.find((s) => s.id === 'GE').soal.map((_, i) => data.get(`n${i}`));
      if (!nilai.every((n) => /^[012]$/.test(n ?? ''))) {
        return kirim(res, 400, halaman.pesan('Nilai GE belum lengkap', 'Kembali ke halaman sebelumnya, lalu isi nilai 0, 1, atau 2 untuk semua nomor.'));
      }
      db.simpanNilai(token, nilai.map(Number));
      return alihkan(res, `/admin/hasil/${token}`);
    }
  }
  return tidakAda(res);
}

export const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://lokal');
    if (berkas[url.pathname]) return kirim(res, 200, berkas[url.pathname].isi, berkas[url.pathname].tipe);
    if (url.pathname === '/') return kirim(res, 200, halaman.masukTes());
    if (url.pathname === '/masuk' || url.pathname === '/daftar') {
      return req.method === 'POST' ? await ruteMasuk(req, res, url.pathname === '/daftar') : alihkan(res, '/');
    }
    const peserta = /^\/t\/([\w-]+)(?:\/(\w+))?$/.exec(url.pathname);
    if (peserta) return await rutePeserta(req, res, peserta[1], peserta[2]);
    if (/^\/admin(\/|$)/.test(url.pathname)) return await ruteAdmin(req, res, url);
    return tidakAda(res);
  } catch (err) {
    if (!err.status) console.error(err);
    if (!res.headersSent) kirim(res, err.status ?? 500, halaman.pesan('Terjadi gangguan', 'Muat ulang halaman, lalu coba lagi.'));
  }
});

server.listen(PORT, HOST, () => {
  const alamat = ALAMAT || `http://localhost:${server.address().port}`;
  console.log(db.adaSandi() ? `Pengelola: ${alamat}/admin\nPeserta:   ${alamat}` : `Buat kata sandi dulu di ${alamat}/admin/masuk?kode=${kodeAwal}`);
});
