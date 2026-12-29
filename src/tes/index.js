// Daftar tes. Setiap tes punya:
//   nama, rilis, jawabanAwal, kemajuan(sesi), hasil(sesi) -> { gambar, tabel, lampiran? }
//   terjawab?(sesi): jumlah soal terjawab, untuk tes yang punya `soal`
//   lampiran: daftar { judul, catatan, gambar } atau { judul, catatan, isi } untuk isi selebar halaman
// Tes satu bagian (PAPI) punya `soal`; tes berwaktu per bagian (IST) punya `subtes`.
import { readFileSync } from 'node:fs';
import { hitungSkor } from './papi/skor.js';
import { SUBTES } from './ist/index.js';
import { hasilIst } from './ist/hasil.js';
import { daftarJawaban } from './papi/jawaban.js';
import { rekapPapi } from './papi/rekap.js';
import { rodaPapi, ASPEK, KELOMPOK } from './papi/roda.js';

export const TES = {
  papi: {
    nama: 'PAPI Kostick',
    rilis: true,
    petunjuk:
      'Pilihlah satu pernyataan dari setiap pasangan yang Anda rasakan paling mendekati gambaran diri Anda, atau yang paling menunjukkan perasaan Anda.',
    soal: JSON.parse(readFileSync(new URL('./papi/soal.json', import.meta.url), 'utf8')),
    jawabanAwal: '-'.repeat(90),
    terjawab: (sesi) => sesi.jawaban.replaceAll('-', '').length,
    kemajuan(sesi) {
      const terjawab = this.terjawab(sesi);
      if (terjawab === 90) return 'Semua terjawab, belum dikirim';
      return terjawab ? `Mengerjakan, ${terjawab} dari 90` : 'Belum mulai';
    },
    hasil(sesi) {
      const skor = hitungSkor(sesi.jawaban);
      const label = Object.fromEntries(ASPEK.map(([k, l]) => [k, l.join(' ')]));
      const tabel = KELOMPOK.map(
        ([nama, anggota]) =>
          `<tbody><tr><th colspan="3" scope="rowgroup">${nama}</th></tr>${[...anggota]
            .map((k) => `<tr><td>${k}</td><td>${label[k]}</td><td>${skor[k]}</td></tr>`)
            .join('')}</tbody>`,
      ).join('');
      return {
        gambar: rodaPapi(skor),
        tabel: `<table class="skor">${tabel}</table>`,
        lampiran: [
          {
            judul: 'Jawaban PAPI Kostick',
            catatan:
              'Lingkaran menandai jawaban peserta: panah mendatar untuk a, panah miring untuk b. Setiap panah mengarah ke kotak aspeknya, dan jumlah lingkaran di jalur itu adalah skornya.',
            gambar: rekapPapi(sesi.jawaban, skor),
          },
          {
            judul: 'Pilihan peserta',
            catatan: 'Pernyataan yang dipilih peserta dicetak tebal dengan huruf berlatar biru.',
            isi: daftarJawaban(TES.papi.soal, sesi.jawaban),
          },
        ],
      };
    },
  },
  ist: {
    nama: 'IST (belum lengkap)',
    rilis: false,
    subtes: SUBTES,
    jawabanAwal: '{}',
    kemajuan(sesi) {
      if (!sesi.bagian && !sesi.batas) return 'Belum mulai';
      return `${sesi.batas ? 'Mengerjakan' : 'Menunggu mulai'} ${SUBTES[sesi.bagian].id}`;
    },
    hasil: hasilIst,
  },
};

// Tes yang bisa dipilih untuk peserta baru. TES_DRAF=1 ikut menampilkan tes yang belum dirilis.
// Sesi lama dari tes yang belum dirilis tetap bisa dibuka karena tesnya tetap terdaftar di TES.
export const tesTersedia = () => Object.keys(TES).filter((id) => TES[id].rilis || process.env.TES_DRAF === '1');
