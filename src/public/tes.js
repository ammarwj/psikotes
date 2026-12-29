const { soal, jawaban: awal, url } = JSON.parse(document.getElementById('data').textContent);
const $ = (id) => document.getElementById(id);
const jawaban = [...awal];
const pilihan = [...document.querySelectorAll('[data-pilih]')];
let posisi = Math.max(0, jawaban.indexOf('-'));
let jeda = false;

function tampil(bagian) {
  for (const id of ['awal', 'kerja', 'akhir']) $(id).hidden = id !== bagian;
}

function tampilSoal() {
  if (posisi >= soal.length) {
    tampil('akhir');
    $('akhir').querySelector('h1').focus();
    return;
  }
  tampil('kerja');
  $('nomor').textContent = `${posisi + 1} dari ${soal.length}`;
  $('progres').value = jawaban.filter((j) => j !== '-').length;
  $('mundur').disabled = posisi === 0;
  for (const p of pilihan) {
    p.textContent = soal[posisi][p.dataset.pilih];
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
    } catch {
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
  simpan();
  setTimeout(() => {
    jeda = false;
    // Lanjut ke soal berikutnya; kalau sedang memperbaiki soal lama, tetap berurutan.
    posisi++;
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
$('mundur').addEventListener('click', mundur);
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
