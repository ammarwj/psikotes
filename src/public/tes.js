const { soal, jawaban: awal, url } = JSON.parse(document.getElementById('data').textContent);
const $ = (id) => document.getElementById(id);
const jawaban = [...awal];
const pilihan = [...document.querySelectorAll('[data-pilih]')];
let posisi = Math.max(0, jawaban.indexOf('-'));
let jeda = false;
let memperbaiki = false; // sedang mengubah satu jawaban yang dipilih dari lembar jawaban

const buat = (tag, atribut) => Object.assign(document.createElement(tag), atribut);
const titik = soal.map(() => $('titik').appendChild(buat('i', {})));
const baris = soal.map((s, i) => {
  const tombol = buat('button', { type: 'button' });
  const bulatan = ['a', 'b'].map((h) => buat('span', { className: 'bulat', textContent: h }));
  tombol.append(buat('span', { className: 'no', textContent: s.no }), ...bulatan);
  tombol.addEventListener('click', () => {
    if (jeda) return;
    memperbaiki = true;
    posisi = i;
    tampilSoal();
    window.scrollTo(0, 0);
  });
  $('lembar').appendChild(buat('li', {})).append(tombol);
  return { tombol, bulatan };
});

function gambarLembar() {
  const kini = $('kerja').hidden ? -1 : posisi;
  jawaban.forEach((j, i) => {
    titik[i].className = `${j === '-' ? '' : 'isi'}${i === kini ? ' kini' : ''}`;
    const { tombol, bulatan } = baris[i];
    bulatan.forEach((b) => b.classList.toggle('isi', b.textContent === j));
    tombol.disabled = j === '-' && i !== kini;
    tombol.setAttribute('aria-label', `Soal ${soal[i].no}, ${j === '-' ? 'belum dijawab' : `jawaban ${j}`}`);
    if (i === kini) tombol.setAttribute('aria-current', 'true');
    else tombol.removeAttribute('aria-current');
  });
  $('titik').setAttribute('aria-valuenow', jawaban.filter((j) => j !== '-').length);
}
const pertamaKosong = () => (jawaban.includes('-') ? jawaban.indexOf('-') : soal.length);

function tampil(bagian) {
  for (const id of ['awal', 'kerja', 'akhir']) $(id).hidden = id !== bagian;
  document.querySelector('main').dataset.bagian = bagian;
}

function tampilSoal() {
  if (posisi >= soal.length) {
    tampil('akhir');
    gambarLembar();
    $('akhir').querySelector('h1').focus();
    return;
  }
  tampil('kerja');
  $('nomor').textContent = `${posisi + 1} dari ${soal.length}`;
  $('mundur').disabled = posisi === 0;
  $('lanjut').disabled = jawaban[posisi] === '-';
  gambarLembar();
  for (const p of pilihan) {
    p.querySelector('.teks').textContent = soal[posisi][p.dataset.pilih];
    p.setAttribute('aria-pressed', String(jawaban[posisi] === p.dataset.pilih));
  }
  $('tanya').focus({ preventScroll: true });
}

// Selalu kirim seluruh jawaban, satu per satu, supaya koneksi putus tidak menghilangkan apa pun.
let menyimpan = false;
let perluSimpan = false;
async function simpan() {
  perluSimpan = true;
  if (menyimpan) return;
  menyimpan = true;
  while (perluSimpan) {
    perluSimpan = false;
    try {
      const r = await fetch(`${url}/simpan`, { method: 'POST', body: jawaban.join('') });
      if (r.status === 409) return location.reload();
      if (!r.ok) throw new Error(r.status);
      $('simpan').textContent = '';
      $('tersimpan').textContent = 'Tersimpan';
    } catch {
      $('tersimpan').textContent = '';
      $('simpan').textContent = 'Jawaban belum tersimpan. Periksa koneksi internet dan jangan tutup halaman ini.';
      perluSimpan = true;
      await new Promise((lanjut) => setTimeout(lanjut, 3000));
    }
  }
  menyimpan = false;
}

function pilih(huruf) {
  if (jeda) return;
  jeda = true;
  jawaban[posisi] = huruf;
  for (const p of pilihan) p.setAttribute('aria-pressed', String(p.dataset.pilih === huruf));
  gambarLembar();
  simpan();
  setTimeout(() => {
    jeda = false;
    // Setelah memperbaiki satu jawaban, kembali ke soal yang belum dijawab atau ke halaman akhir.
    posisi = memperbaiki ? pertamaKosong() : posisi + 1;
    memperbaiki = false;
    tampilSoal();
  }, 220);
}

for (const p of pilihan) p.addEventListener('click', () => pilih(p.dataset.pilih));
$('mulai').addEventListener('click', () => {
  if (!jawaban.includes('-')) posisi = soal.length;
  tampilSoal();
});
const mundur = () => {
  if (jeda || posisi === 0) return;
  posisi--;
  tampilSoal();
};
const maju = () => {
  if (jeda || posisi >= soal.length || jawaban[posisi] === '-') return;
  posisi = memperbaiki ? pertamaKosong() : posisi + 1;
  memperbaiki = false;
  tampilSoal();
};
$('mundur').addEventListener('click', mundur);
$('lanjut').addEventListener('click', maju);
document.addEventListener('keydown', (ev) => {
  if ($('kerja').hidden || ev.repeat || ev.ctrlKey || ev.metaKey || ev.altKey) return;
  const tombol = ev.key.toLowerCase();
  if (tombol === 'a' || tombol === 'b') pilih(tombol);
  else if (ev.key === 'ArrowLeft') mundur();
  else if (ev.key === 'ArrowRight') maju();
});
$('periksa').addEventListener('click', mundur);
$('kirim').addEventListener('click', async () => {
  $('kirim').disabled = true;
  try {
    const r = await fetch(`${url}/selesai`, { method: 'POST', body: jawaban.join('') });
    if (!r.ok && r.status !== 409) throw new Error(r.status);
    location.reload();
  } catch {
    $('simpan').textContent = 'Jawaban belum terkirim. Periksa koneksi internet, lalu tekan Kirim jawaban lagi.';
    $('kirim').disabled = false;
  }
});
