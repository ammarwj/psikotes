import { e } from './html.js';
import { DIGIT } from './tes/ist/index.js';

const ZONA = 'Asia/Jakarta';
const tanggal = (iso) =>
  new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: ZONA });
const tanggalPendek = (iso) =>
  new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: ZONA });
const jam = (iso) => new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: ZONA });

// Waktu mulai dan selesai hanya untuk pengelola, tidak ikut di lembar hasil.
const saat = (iso) => `${tanggalPendek(iso)}, ${jam(iso)}`;
const waktu = ({ mulai, selesai }) =>
  `${mulai ? `<span>Mulai ${saat(mulai)}</span>` : ''}${selesai ? `<span>Selesai ${saat(selesai)}</span>` : ''}`;

function kerangka(judul, isi, { kelas = '', skrip = '' } = {}) {
  return `<!DOCTYPE html>
<html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><meta name="referrer" content="same-origin">
<title>${e(judul)}</title><link rel="icon" href="/ikon.svg"><link rel="stylesheet" href="/gaya.css"></head>
<body class="${kelas}">${isi}${skrip ? `<script src="/${skrip}" defer></script>` : ''}</body></html>`;
}

export const pesan = (judul, teks) =>
  kerangka(judul, `<main class="sempit"><h1>${e(judul)}</h1><p>${e(teks)}</p></main>`);

const bulat = (keadaan = '', isi = '') => `<span class="bulat ${keadaan}" aria-hidden="true">${isi}</span>`;

export const terkirim = () =>
  kerangka(
    'Jawaban sudah terkirim',
    `<main class="sempit">${bulat('isi', '✓')}<h1>Jawaban sudah terkirim</h1><p>Terima kasih sudah menyelesaikan tes ini. Anda boleh menutup halaman ini.</p></main>`,
  );

export function sandi({ baru, kode = '', galat = '' }) {
  const judul = baru ? 'Buat kata sandi' : 'Masuk';
  return kerangka(
    judul,
    `<main class="sempit"><h1>${judul}</h1>
    <p>${baru ? 'Kata sandi ini melindungi data dan hasil tes peserta. Minimal 10 karakter.' : 'Halaman ini khusus untuk pengelola tes.'}</p>
    <form method="post">${baru ? `<input type="hidden" name="kode" value="${e(kode)}">` : ''}
    <label for="sandi">Kata sandi</label>
    <input id="sandi" name="sandi" type="password" required autofocus ${baru ? 'minlength="10" autocomplete="new-password"' : 'autocomplete="current-password"'}>
    ${galat ? `<p class="galat" role="alert">${e(galat)}</p>` : ''}
    <button>${baru ? 'Simpan kata sandi' : 'Masuk'}</button></form></main>`,
  );
}

// Halaman pertama peserta: satu link untuk semua orang.
export function masukTes({ email = '', kode = '', galat = '' } = {}) {
  return kerangka(
    'Masuk tes',
    `<main class="sempit"><h1>Masuk tes</h1><p>Isi email Anda dan kode dari penyelenggara.</p>
    <form method="post" action="/masuk">
    <label for="email">Email</label>
    <input id="email" name="email" type="email" required maxlength="200" autocomplete="email" value="${e(email)}"${email ? '' : ' autofocus'}>
    <label for="kode">Kode tes</label>
    <input id="kode" name="kode" class="kode" required maxlength="40" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${e(kode)}"${email ? ' autofocus' : ''}>
    ${galat ? `<p class="galat" role="alert">${e(galat)}</p>` : ''}
    <button class="utama">Masuk</button></form>
    <p class="bawah">Tes Anda terputus? Masuk lagi dengan email dan kode yang sama untuk melanjutkan.</p></main>`,
  );
}

export function isiIdentitas({ acara, email, nama = '', galat = '' }) {
  return kerangka(
    'Data peserta',
    `<main class="sempit"><h1>${e(acara.nama)}</h1><p>Anda masuk sebagai <strong>${e(email)}</strong>. Lengkapi data berikut sebelum mulai.</p>
    <form method="post" action="/daftar"><input type="hidden" name="email" value="${e(email)}"><input type="hidden" name="kode" value="${e(acara.kode)}">
    <label for="nama">Nama lengkap</label>
    <input id="nama" name="nama" required maxlength="100" autocomplete="name" autofocus value="${e(nama)}">
    <label for="pendidikan">Pendidikan terakhir</label>
    <input id="pendidikan" name="pendidikan" maxlength="100" placeholder="Boleh dikosongkan">
    ${galat ? `<p class="galat" role="alert">${e(galat)}</p>` : ''}
    <p class="catatan">Nama, email, dan jawaban Anda disimpan untuk tes ini dan hanya bisa dilihat penyelenggara.</p>
    <button class="utama">Lanjut ke petunjuk</button></form>
    <p class="bawah"><a href="/">Ganti email</a></p></main>`,
  );
}

const kepala = (judul, kembali = '') =>
  `<header><div>${kembali}<h1>${e(judul)}</h1></div><form method="post" action="/admin/keluar"><button class="sekunder">Keluar</button></form></header>`;

// Satu bulatan per peserta: hitam sudah selesai, separuh sedang mengerjakan, kosong belum mulai.
const deretan = ({ peserta, selesai, berjalan }) =>
  peserta > 40
    ? ''
    : `<div class="titik">${bulat('isi').repeat(selesai)}${bulat('separuh').repeat(berjalan)}${bulat().repeat(peserta - selesai - berjalan)}</div>`;

export function daftarAcara({ acara, lama, tes, tersedia, alamat, isian = {}, galat = '' }) {
  const lokal = /^https?:\/\/(localhost|127\.0\.0\.1)(:|$)/.test(alamat);
  const baris = acara
    .map(
      (a) => `<tr><td><strong><a href="/admin/sesi/${a.id}">${e(a.nama)}</a></strong><span>${e(tes[a.tes].nama)}, ${tanggal(a.dibuat)}</span></td>
      <td><span class="kode">${e(a.kode)}</span></td><td>${a.peserta ? `${deretan(a)}${a.selesai} dari ${a.peserta} selesai` : 'Belum ada peserta'}</td><td>${a.buka ? 'Dibuka' : 'Ditutup'}</td></tr>`,
    )
    .join('');
  return kerangka(
    'Sesi tes',
    `<main class="lebar">${kepala('Sesi tes')}
    <section class="link"><h2>Link untuk semua peserta</h2>
      <div class="baris"><a class="alamat" href="/">${e(alamat.replace(/^https?:\/\//, ''))}</a><button type="button" class="sekunder" data-salin="${e(alamat)}">Salin link</button></div>
      <p>Link ini selalu sama. Kode menentukan sesi yang diikuti peserta.${lokal ? ' <strong>Alamat ini hanya bisa dibuka di komputer ini.</strong>' : ''}</p></section>
    <details class="baru"${acara.length && !galat ? '' : ' open'}><summary>Buat sesi baru</summary>
    <form class="tambah" method="post" action="/admin/sesi">
      <div class="kolom"><div><label for="nama">Nama sesi</label><input id="nama" name="nama" required maxlength="100" placeholder="Rekrutmen Januari" value="${e(isian.nama ?? '')}"></div>
      <div><label for="kode">Kode</label><input id="kode" name="kode" class="kode" maxlength="20" autocomplete="off" placeholder="Otomatis" value="${e(isian.kode ?? '')}" aria-describedby="bantuan"></div>
      ${
        tersedia.length > 1
          ? `<div><label for="tes">Tes</label><select id="tes" name="tes">${tersedia.map((id) => `<option value="${id}">${e(tes[id].nama)}</option>`).join('')}</select></div>`
          : `<input type="hidden" name="tes" value="${tersedia[0]}">`
      }</div>
      <p id="bantuan">Kosongkan kode supaya dibuat otomatis. Kode sendiri terdiri dari 6 sampai 20 huruf atau angka.</p>
      ${galat ? `<p class="galat" role="alert">${e(galat)}</p>` : ''}
      <div><button>Buat sesi</button></div>
    </form></details>
    ${
      baris
        ? `<table class="peserta"><thead><tr><th>Sesi</th><th>Kode</th><th>Peserta</th><th>Status</th></tr></thead><tbody>${baris}</tbody></table>`
        : '<p>Belum ada sesi. Buat sesi di atas, lalu bagikan link dan kodenya ke peserta.</p>'
    }
    ${lama ? `<p class="bawah"><a href="/admin/sesi/lama">Peserta sebelumnya (${lama})</a></p>` : ''}</main>`,
    { skrip: 'admin.js' },
  );
}

export function detailAcara({ acara, peserta, tes, alamat }) {
  const baris = peserta
    .map((s) => {
      const terjawab = s.selesai ? 0 : (tes[s.tes].terjawab?.(s) ?? 0);
      const status = s.selesai
        ? 'Selesai'
        : `${tes[s.tes].kemajuan(s)}${terjawab ? `<progress max="${tes[s.tes].soal.length}" value="${terjawab}" aria-hidden="true"></progress>` : ''}`;
      return `<tr><td><strong>${e(s.nama)}</strong>${s.email ? `<span>${e(s.email)}</span>` : ''}</td>
      <td${s.keterangan ? '' : ' class="kosong"'}>${e(s.keterangan || '-')}</td><td>${status}</td>
      <td class="waktu${waktu(s) ? '' : ' kosong'}">${waktu(s) || '-'}</td>
      <td><div class="aksi">${s.selesai ? `<a class="tombol" href="/admin/hasil/${s.token}">Lihat hasil</a>` : ''}<details><summary>Hapus</summary><form method="post" action="/admin/hapus/${s.token}"><p>Data dan jawaban ${e(s.nama)} akan hilang permanen.</p><button class="bahaya">Hapus permanen</button></form></details></div></td></tr>`;
    })
    .join('');
  const selesai = peserta.filter((s) => s.selesai).length;
  const belum = peserta.filter((s) => !s.selesai && tes[s.tes].kemajuan(s) === 'Belum mulai').length;
  const ringkasan = `<ul class="ringkas"><li>${bulat('isi')}${selesai} selesai</li><li>${bulat('separuh')}${peserta.length - selesai - belum} mengerjakan</li><li>${bulat()}${belum} belum mulai</li>${selesai < peserta.length ? '<li class="otomatis">Diperbarui otomatis</li>' : ''}</ul>`;
  const undangan = acara && `Silakan kerjakan tes di ${alamat}\nKode: ${acara.kode}\nMasuk dengan email Anda. Kalau terputus, masuk lagi dengan email dan kode yang sama.`;
  const judul = acara ? acara.nama : 'Peserta sebelumnya';
  return kerangka(
    judul,
    `<main class="lebar">${kepala(judul, '<a href="/admin">Semua sesi</a>')}
    ${
      acara
        ? `<section class="link"><p>${e(tes[acara.tes].nama)}. ${acara.buka ? 'Peserta baru bisa masuk dengan kode ini.' : 'Sesi ditutup. Peserta baru tidak bisa masuk, tetapi yang sudah mulai masih bisa menyelesaikan tesnya.'}</p>
      <div class="baris"><span class="kode besar">${e(acara.kode)}</span><button type="button" data-salin="${e(undangan)}">Salin undangan</button>
      <form method="post" action="/admin/sesi/${acara.id}/${acara.buka ? 'tutup' : 'buka'}"><button class="sekunder">${acara.buka ? 'Tutup sesi' : 'Buka lagi'}</button></form>
      ${peserta.length ? '' : `<form method="post" action="/admin/sesi/${acara.id}/hapus"><button class="sekunder">Hapus sesi</button></form>`}</div></section>`
        : ''
    }
    <div id="pantau">${
      baris
        ? `${ringkasan}<table class="peserta"><thead><tr><th>Nama</th><th>Pendidikan</th><th>Status</th><th>Waktu (WIB)</th><th><span class="tersembunyi">Tindakan</span></th></tr></thead><tbody>${baris}</tbody></table>`
        : '<p>Belum ada peserta yang masuk. Salin undangan di atas, lalu kirim ke semua peserta. Nama mereka muncul di sini begitu masuk.</p>'
    }</div></main>`,
    { skrip: 'admin.js' },
  );
}

export function hasil(s, tes) {
  const { gambar, tabel, lampiran = [] } = tes.hasil(s);
  // Urutan kotak centang sama dengan urutan .lembar di halaman.
  const pilihCetak = lampiran.length
    ? `<fieldset class="cetak"><legend>Yang dicetak</legend>${['Hasil', ...lampiran.map((l) => l.judul)]
        .map((judul) => `<label><input type="checkbox" checked> ${e(judul)}</label>`)
        .join('')}</fieldset>`
    : '';
  const identitas = `<dt>Nama</dt><dd>${e(s.nama)}</dd>${s.keterangan ? `<dt>Pendidikan</dt><dd>${e(s.keterangan)}</dd>` : ''}`;
  return kerangka(
    `${tes.nama} - ${s.nama}`,
    `<nav class="alat"><a href="/admin/sesi/${s.acara ?? 'lama'}">Kembali ke daftar peserta</a>${pilihCetak}<button type="button" id="cetak">Cetak atau simpan PDF</button></nav>
    <main><div class="lembar"><section><h1>${e(tes.nama)}</h1>
    <dl><dt>Tanggal</dt><dd>${tanggal(s.selesai)}</dd>${identitas}</dl>
    ${tabel}</section>${gambar}</div>
    ${lampiran
      .map(
        (l) => `<div class="lembar lampiran${l.isi ? ' penuh' : ''}"><section><h2>${e(l.judul)}</h2>
    <dl>${identitas}<dt>Tanggal</dt><dd>${tanggal(s.selesai)}</dd></dl>
    <p class="catatan">${e(l.catatan)}</p></section>${l.gambar ?? l.isi}</div>`,
      )
      .join('')}</main>`,
    { kelas: `hasil ${s.tes}`, skrip: 'admin.js' },
  );
}

const tombolPilih = (h) => `<button type="button" data-pilih="${h}"><span class="bulat">${h}</span><span class="teks"></span></button>`;

export function kerjakan(s, tes) {
  const data = JSON.stringify({ soal: tes.soal, jawaban: s.jawaban, url: `/t/${s.token}` }).replaceAll('<', '\\u003c');
  const terjawab = tes.terjawab(s);
  const jumlah = tes.soal.length;
  const mulai = !terjawab ? 'Mulai mengerjakan' : terjawab < jumlah ? `Lanjutkan dari soal ${s.jawaban.indexOf('-') + 1}` : 'Periksa dan kirim jawaban';
  return kerangka(
    tes.nama,
    `<main class="tes ujian" data-bagian="awal">
    <section id="awal"><h1>Halo, ${e(s.nama)}</h1><p>${e(tes.petunjuk)}</p>
      <ul class="syarat">
        <li>${bulat('isi')}<span>Ada ${jumlah} pasang pernyataan, dan semuanya perlu dijawab.${terjawab ? ` <strong>${terjawab} sudah Anda jawab.</strong>` : ''}</span></li>
        <li>${bulat('isi')}<span>Tidak ada jawaban benar atau salah, dan tidak ada batas waktu.</span></li>
        <li>${bulat('isi')}<span>Jawaban tersimpan otomatis. Kalau terputus, masuk lagi dengan email dan kode yang sama.</span></li>
      </ul>
      <button type="button" class="utama" id="mulai">${mulai}</button></section>
    <section id="kerja" hidden>
      <div class="maju"><span id="nomor"></span><span id="tersimpan"></span></div>
      <div id="titik" role="progressbar" aria-label="Soal yang sudah dijawab" aria-valuemin="0" aria-valuemax="${jumlah}"></div>
      <h2 id="tanya" tabindex="-1">Mana yang lebih menggambarkan diri Anda?</h2>
      <div class="pilihan" role="group" aria-labelledby="tanya">${tombolPilih('a')}${tombolPilih('b')}</div>
      <div class="maju"><button type="button" class="sekunder" id="mundur">Sebelumnya</button><button type="button" class="sekunder" id="lanjut">Berikutnya</button></div>
      <p class="petunjuk-tombol">Bisa juga dengan keyboard: tekan A atau B untuk menjawab, dan panah kiri untuk kembali.</p>
    </section>
    <section id="akhir" hidden><h1 tabindex="-1">Semua soal sudah dijawab</h1><p>Periksa dulu kalau perlu. Setelah dikirim, jawaban tidak bisa diubah lagi.</p>
      <div class="baris"><button type="button" class="utama" id="kirim">Kirim jawaban</button><button type="button" class="sekunder" id="periksa">Kembali ke soal</button></div></section>
    <aside class="lembar-jawab"><h2>Lembar jawaban Anda</h2><p>Pilih nomor untuk mengubah jawabannya.</p><ol id="lembar"></ol></aside>
    <p id="simpan" class="galat" role="status"></p>
    <noscript><p class="galat">Aktifkan JavaScript di browser untuk mengerjakan tes ini.</p></noscript></main>
    <script type="application/json" id="data">${data}</script>`,
    { skrip: 'tes.js' },
  );
}

const huruf = 'abcde';

export function petunjukSubtes(s, tes) {
  const sub = tes.subtes[s.bagian];
  return kerangka(
    `Subtes ${sub.id}`,
    `<main class="tes"><h1>${s.bagian ? `Subtes berikutnya, ${sub.id}` : `Halo, ${e(s.nama)}`}</h1>
    ${tes.subtes.length > 1 ? `<p>Subtes ${s.bagian + 1} dari ${tes.subtes.length}</p>` : ''}
    <p>${e(sub.petunjuk)}</p>
    ${sub.contoh
      .map(
        (c, n) => `<div class="contoh"><h2>Contoh${sub.contoh.length > 1 ? ` ${n + 1}` : ''}</h2><p>${e(c.teks)}</p>
      ${
        c.opsi
          ? `<ol type="a">${c.opsi.map((o, i) => `<li${huruf[i] === c.kunci ? ' class="benar"' : ''}>${e(o)}</li>`).join('')}</ol>
      <p>Jawaban yang benar adalah ${c.kunci}, ${e(c.opsi[huruf.indexOf(c.kunci)])}. ${e(c.alasan ?? '')}`
          : `<p>Jawabannya <strong class="benar">${e(c.kunci)}</strong>. ${e(c.alasan)}`
      }</p></div>`,
      )
      .join('')}
    <p>Ada ${sub.soal.length} soal dengan waktu <strong>${sub.menit} menit</strong>. Waktu terus berjalan setelah dimulai, walaupun halaman ditutup. Soal boleh dilewati dan dijawab belakangan.</p>
    <form method="post" action="/t/${s.token}/mulai"><input type="hidden" name="bagian" value="${s.bagian}"><button class="utama">Mulai ${sub.menit} menit</button></form></main>`,
  );
}

const ISIAN = {
  pilihan: () =>
    `<div class="pilihan rapat" role="group" aria-labelledby="tanya">${[...huruf].map(tombolPilih).join('')}</div>`,
  angka: () =>
    `<div class="angka" role="group" aria-labelledby="tanya">${[...DIGIT].map((d) => `<button type="button" data-digit="${d}">${d}</button>`).join('')}</div>`,
  teks: () => '<input id="isian" class="isian" type="text" maxlength="60" autocomplete="off" autocapitalize="none" spellcheck="false" aria-labelledby="tanya">',
};

export function kerjakanSubtes(s, tes, sekarang) {
  const sub = tes.subtes[s.bagian];
  const data = JSON.stringify({
    soal: sub.soal,
    jawaban: JSON.parse(s.jawaban)[sub.id] ?? sub.soal.map(() => ''),
    bagian: s.bagian,
    jenis: sub.jenis,
    sisa: Math.max(0, s.batas - sekarang),
    url: `/t/${s.token}`,
  }).replaceAll('<', '\\u003c');
  return kerangka(
    `Subtes ${sub.id}`,
    `<main class="tes"><section id="kerja">
      <div class="maju"><span id="nomor"></span><span id="waktu" role="timer"></span></div>
      <nav id="peta" aria-label="Nomor soal"></nav>
      <h1 id="tanya" class="kalimat" tabindex="-1"></h1>
      ${ISIAN[sub.jenis]()}
      <div class="maju"><button type="button" class="sekunder" id="mundur">Sebelumnya</button><button type="button" class="sekunder" id="lanjut">Berikutnya</button></div>
    </section>
    <section id="akhir" hidden><h1 tabindex="-1" id="judul-akhir"></h1><p>Setelah subtes diakhiri, jawabannya tidak bisa diubah lagi. Sisa waktu <span id="waktu-akhir"></span>.</p>
      <div class="baris"><button type="button" id="kirim">Akhiri subtes ${sub.id}</button><button type="button" class="sekunder" id="periksa">Kembali ke soal</button></div></section>
    <p id="simpan" class="galat" role="status"></p>
    <noscript><p class="galat">Aktifkan JavaScript di browser untuk mengerjakan tes ini.</p></noscript></main>
    <script type="application/json" id="data">${data}</script>`,
    { skrip: 'subtes.js' },
  );
}
