const { soal, jawaban, bagian, jenis, sisa, url } = JSON.parse(document.getElementById('data').textContent);
const $ = (id) => document.getElementById(id);
const pilihan = [...document.querySelectorAll('[data-pilih]')];
const digit = [...document.querySelectorAll('[data-digit]')];
const habis = performance.now() + sisa;
let posisi = Math.max(0, jawaban.indexOf(''));
let jeda = false;
let ditutup = false;

const nomor = soal.map((s, i) => {
  const b = Object.assign(document.createElement('button'), { type: 'button', textContent: s.no });
  b.addEventListener('click', () => buka(i));
  $('peta').append(b);
  return b;
});

function gambarPeta() {
  nomor.forEach((b, i) => {
    b.classList.toggle('terisi', jawaban[i] !== '');
    b.setAttribute('aria-label', `Soal ${soal[i].no}, ${jawaban[i] ? 'sudah dijawab' : 'belum dijawab'}`);
    if (i === posisi) b.setAttribute('aria-current', 'true');
    else b.removeAttribute('aria-current');
  });
}

function buka(i) {
  if (jeda || ditutup) return;
  const akhir = i >= soal.length;
  $('kerja').hidden = akhir;
  $('akhir').hidden = !akhir;
  if (akhir) {
    const kosong = jawaban.filter((j) => j === '').length;
    $('judul-akhir').textContent = kosong ? `Masih ada ${kosong} soal yang belum dijawab` : 'Semua soal sudah dijawab';
    $('judul-akhir').focus();
    return;
  }
  posisi = i;
  $('nomor').textContent = `Soal ${soal[i].no}`;
  $('tanya').textContent = soal[i].teks;
  pilihan.forEach((p, n) => {
    p.querySelector('.teks').textContent = soal[i].opsi[n];
    p.setAttribute('aria-pressed', String(jawaban[i] === p.dataset.pilih));
  });
  for (const d of digit) d.setAttribute('aria-pressed', String(jawaban[i].includes(d.dataset.digit)));
  if (jenis === 'teks') $('isian').value = jawaban[i];
  $('mundur').disabled = i === 0;
  $('lanjut').textContent = i === soal.length - 1 ? 'Akhiri subtes' : 'Berikutnya';
  gambarPeta();
  $(jenis === 'teks' ? 'isian' : 'tanya').focus({ preventScroll: true });
}

const kirim = (aksi) => fetch(`${url}/${aksi}`, { method: 'POST', body: JSON.stringify({ bagian, jawaban }) });
const tunggu = (ms) => new Promise((lanjut) => setTimeout(lanjut, ms));

let menyimpan = false;
let perluSimpan = false;
async function simpan() {
  perluSimpan = true;
  if (menyimpan) return;
  menyimpan = true;
  while (perluSimpan && !ditutup) {
    perluSimpan = false;
    try {
      const r = await kirim('simpan');
      if (r.status === 409 && !ditutup) return location.reload();
      if (!r.ok) throw new Error(r.status);
      $('simpan').textContent = '';
    } catch {
      $('simpan').textContent = 'Jawaban belum tersimpan. Periksa koneksi internet dan jangan tutup halaman ini.';
      perluSimpan = true;
      await tunggu(2000);
    }
  }
  menyimpan = false;
}

async function tutup() {
  if (ditutup) return;
  ditutup = true;
  for (const b of document.querySelectorAll('button, input')) b.disabled = true;
  for (;;) {
    try {
      const r = await kirim('selesai');
      if (r.ok || r.status === 409) return location.reload();
    } catch {
      // Koneksi terputus: coba lagi di bawah.
    }
    $('simpan').textContent = 'Jawaban belum terkirim. Periksa koneksi internet dan jangan tutup halaman ini.';
    await tunggu(2000);
  }
}

for (const p of pilihan) {
  p.addEventListener('click', () => {
    if (jeda || ditutup) return;
    jawaban[posisi] = p.dataset.pilih;
    for (const q of pilihan) q.setAttribute('aria-pressed', String(q === p));
    gambarPeta();
    simpan();
    jeda = true;
    setTimeout(() => {
      jeda = false;
      buka(posisi + 1);
    }, 220);
  });
}
for (const d of digit) {
  d.addEventListener('click', () => {
    if (ditutup) return;
    d.setAttribute('aria-pressed', String(d.getAttribute('aria-pressed') !== 'true'));
    jawaban[posisi] = digit.filter((x) => x.getAttribute('aria-pressed') === 'true').map((x) => x.dataset.digit).join('');
    gambarPeta();
    simpan();
  });
}
if (jenis === 'teks') {
  let tunda;
  $('isian').addEventListener('input', () => {
    jawaban[posisi] = $('isian').value.trim();
    gambarPeta();
    clearTimeout(tunda);
    tunda = setTimeout(simpan, 500);
  });
  $('isian').addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter' && !ev.isComposing) buka(posisi + 1);
  });
}
$('mundur').addEventListener('click', () => buka(posisi - 1));
$('lanjut').addEventListener('click', () => buka(posisi + 1));
$('periksa').addEventListener('click', () => buka(Math.max(0, jawaban.indexOf(''))));
$('kirim').addEventListener('click', tutup);

function detik() {
  const s = Math.max(0, Math.ceil((habis - performance.now()) / 1000));
  const teks = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  $('waktu').textContent = teks;
  $('waktu-akhir').textContent = teks;
  $('waktu').classList.toggle('mepet', s <= 60);
  if (s === 0) tutup();
  else setTimeout(detik, 250);
}
buka(posisi);
detik();
