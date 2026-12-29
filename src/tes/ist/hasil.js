import { e } from '../../html.js';
import { SUBTES, URUTAN_LEMBAR, hitungRw } from './index.js';

function tabelNilaiGe(s, isi, nilai, token) {
  const pilihan = (n) =>
    ['', '0', '1', '2'].map((v) => `<option value="${v}"${v === String(n ?? '') ? ' selected' : ''}>${v || '-'}</option>`).join('');
  return `<form class="nilai" method="post" action="/admin/nilai/${e(token)}"><table class="skor periksa ge"><caption>Jawaban ${s.id}, dinilai manual</caption>
    <thead><tr><th>No.</th><th>Soal</th><th>Jawaban</th><th>Nilai</th></tr></thead><tbody>${s.soal
      .map(
        (q, i) =>
          `<tr><td>${q.no}</td><td>${e(q.teks)}</td><td>${isi[i] ? e(isi[i]) : 'kosong'}</td><td><select name="n${i}" aria-label="Nilai nomor ${q.no}">${pilihan(nilai?.[i] ?? (isi[i] ? null : 0))}</select></td></tr>`,
      )
      .join('')}</tbody></table><button>Simpan nilai GE</button></form>`;
}

function tabelJawaban(s, isi) {
  return `<table class="skor periksa"><caption>Jawaban ${s.id}${s.jenis === 'angka' ? ' (urutan angka diabaikan)' : ''}</caption><thead><tr><th>No.</th><th>Jawaban</th><th>Kunci</th><th>Nilai</th></tr></thead><tbody>${s.soal
    .map((q, i) => `<tr><td>${q.no}</td><td>${isi[i] ? e(isi[i]) : 'kosong'}</td><td>${s.kunci[i]}</td><td>${isi[i] === s.kunci[i] ? 1 : 0}</td></tr>`)
    .join('')}</tbody></table>`;
}

export function hasilIst(sesi) {
  const jawaban = JSON.parse(sesi.jawaban);
  const nilaiGe = JSON.parse(sesi.nilai ?? 'null');
  // Sesi lama bisa selesai sebelum subtes berikutnya ditambahkan; itu bukan RW 0.
  const dikerjakan = SUBTES.slice(0, sesi.bagian);
  const rw = Object.fromEntries(dikerjakan.filter((s) => s.kunci).map((s) => [s.id, hitungRw(s, jawaban[s.id])]));
  const adaGe = dikerjakan.some((s) => s.id === 'GE');

  const catatan = ['SW dan IQ belum dihitung karena tabel norma belum dimasukkan.'];
  if (adaGe) {
    catatan.unshift(
      nilaiGe
        ? `Jumlah nilai GE ${nilaiGe.reduce((a, b) => a + b, 0)}, belum diubah ke RW karena tabel konversinya belum dimasukkan.`
        : 'Jawaban GE belum dinilai.',
    );
  }
  const baris = URUTAN_LEMBAR.map((id) => `<tr><td>${id}</td><td>${rw[id] ?? '-'}</td><td>-</td></tr>`).join('');
  return {
    tabel: `<table class="skor ist"><thead><tr><th>Subtes</th><th>RW</th><th>SW</th></tr></thead><tbody>${baris}<tr><td>JML</td><td>-</td><td>-</td></tr></tbody></table>
      ${catatan.map((c) => `<p class="catatan">${c}</p>`).join('')}`,
    gambar: `<div class="rincian">${dikerjakan
      .map((s) => (s.kunci ? tabelJawaban(s, jawaban[s.id] ?? []) : tabelNilaiGe(s, jawaban[s.id] ?? [], nilaiGe, sesi.token)))
      .join('')}</div>`,
  };
}
