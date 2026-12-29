import { readFileSync } from 'node:fs';

const baca = (nama) => JSON.parse(readFileSync(new URL(`./${nama}.json`, import.meta.url), 'utf8'));

// Digit jawaban angka ditulis berurutan 1-9 lalu 0; urutan penekanan tidak dinilai.
export const DIGIT = '1234567890';
const angka = (n) => [...DIGIT].filter((d) => String(n).includes(d)).join('');

// Subtes yang sudah siap, sesuai urutan pengerjaan.
//   jenis 'pilihan': satu huruf a-e; 'angka': kumpulan digit; 'teks': isian bebas, dinilai manual (tanpa kunci)
export const SUBTES = [
  {
    id: 'SE',
    jenis: 'pilihan',
    menit: 6,
    petunjuk:
      'Pada setiap kalimat ada satu kata yang hilang. Pilihlah satu dari lima kata yang paling tepat untuk menyempurnakan kalimat itu.',
    kunci: 'ecdddbcaebcddecabbcb',
    ...baca('se'),
  },
  {
    id: 'WA',
    jenis: 'pilihan',
    menit: 6,
    petunjuk:
      'Pada setiap soal ada lima kata. Empat di antaranya memiliki suatu kesamaan. Pilihlah satu kata yang tidak memiliki kesamaan dengan keempat kata lainnya.',
    // Nomor 40 mengikuti Google Form (c). Lembar kunci I.S.T. menandai b; perlu dipastikan ke buku manual.
    kunci: 'bbbccccddaeaabcadbbc',
    ...baca('wa'),
  },
  {
    id: 'AN',
    jenis: 'pilihan',
    menit: 7,
    petunjuk:
      'Antara kata pertama dan kata kedua terdapat suatu hubungan. Pilihlah satu dari lima kata yang mempunyai hubungan yang sama dengan kata ketiga.',
    kunci: 'cedddbdbedccccdcacee',
    ...baca('an'),
  },
  {
    id: 'GE',
    jenis: 'teks',
    menit: 8,
    petunjuk: 'Setiap soal terdiri atas dua kata. Tulislah satu kata yang meliputi pengertian kedua kata itu.',
    ...baca('ge'),
  },
  {
    id: 'RA',
    jenis: 'angka',
    menit: 10,
    petunjuk:
      'Kerjakan soal hitungan berikut. Tekan semua angka yang ada dalam jawabannya. Urutannya tidak penting, dan angka yang muncul dua kali cukup ditekan sekali.',
    // Dihitung dari soalnya (bukan dari lembar kunci): 86 = 93,6 m. Perlu dicocokkan dengan CSV Google Form.
    kunci: [35, 280, 205, 26, 30, 70, 45, 50, 84, 93.6, 19, 6, 75, 90, 120, 17, 24, 5, 48, 3].map(angka),
    ...baca('ra'),
  },
];

// Urutan baris pada tabel RW/SW di lembar I.S.T.
export const URUTAN_LEMBAR = ['SE', 'WA', 'AN', 'GE', 'ME', 'RA', 'ZR', 'FA', 'WU'];

export const hitungRw = (subtes, jawaban = []) =>
  [...subtes.kunci].filter((kunci, i) => jawaban[i] === kunci).length;

const BENTUK = {
  pilihan: (j) => /^[a-e]?$/.test(j),
  angka: (j) => j === angka(j),
  teks: (j) => j.length <= 60,
};

export function jawabanSah(subtes, jawaban) {
  if (!Array.isArray(jawaban) || jawaban.length !== subtes.soal.length) return false;
  return jawaban.every((j) => typeof j === 'string' && BENTUK[subtes.jenis](j));
}
