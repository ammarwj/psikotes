// Lembar rekapan jawaban PAPI, mengikuti lembar "Jawaban PAPI Kostick".
// Panah mendatar = jawaban a, panah miring = jawaban b. Arah panah menunjuk ke kotak aspeknya:
// aspek di baris atas dicapai lewat kiri/atas, aspek di baris bawah lewat kanan/bawah.
import { ASPEK_PER_OPSI } from './skor.js';

export const ATAS = 'GLITVSRDCE';
export const BAWAH = 'NAPXBOZKFW';
const SUBTOTAL = [3, 3, 4]; // pengelompokan jumlah di atas dan di bawah kotak

const DX = 92;
const DY = 84;
const kolom = (i) => 150 + i * DX; // i = 0 untuk nomor 81-90, 8 untuk nomor 1-10
const baris = (r) => 158 + (r - 1) * DY; // r = 1-10
const TINTA = '#1c2733';
const PENA = '#2440b0';
const PUDAR = '#8996a3';

const teks = (x, y, isi, ukuran, warna = TINTA, tebal = 400) =>
  `<text x="${x}" y="${y}" text-anchor="middle" font-size="${ukuran}" font-weight="${tebal}" fill="${warna}">${isi}</text>`;

function kotak(x, y, isi, lebar = 40) {
  return `<rect x="${x - lebar / 2}" y="${y}" width="${lebar}" height="36" fill="#fff" stroke="${TINTA}" stroke-width="1.5"/>${teks(x, y + 26, isi, 22, PENA, 700)}`;
}

function panah(x, y, derajat, dipilih, opsi) {
  const warna = dipilih ? PENA : PUDAR;
  return `<g data-opsi="${opsi}"${dipilih ? ' data-dipilih="ya"' : ''}>${
    dipilih ? `<circle cx="${x}" cy="${y}" r="15" fill="#fff" stroke="${PENA}" stroke-width="2.2"/>` : ''
  }<g transform="translate(${x} ${y}) rotate(${derajat})"><path d="M-10 0H4" stroke="${warna}" stroke-width="2"/><path d="M11 0L2 -4.5V4.5Z" fill="${warna}"/></g></g>`;
}

function subtotal(huruf, skor, posisi, y, arah) {
  let mulai = 0;
  return SUBTOTAL.map((n) => {
    const anggota = [...huruf].slice(mulai, mulai + n);
    const x1 = posisi(mulai) - 20;
    const x2 = posisi(mulai + n - 1) + 20;
    mulai += n;
    const jumlah = anggota.reduce((a, k) => a + skor[k], 0);
    return `<path d="M${x1} ${y + 5 * arah}V${y}H${x2}V${y + 5 * arah}" fill="none" stroke="${PUDAR}"/>${teks((x1 + x2) / 2, arah > 0 ? y - 7 : y + 20, jumlah, 17, PENA, 700)}`;
  }).join('');
}

export function rekapPapi(jawaban, skor) {
  const s = [];
  const miring = (Math.atan2(DY, DX) * 180) / Math.PI;
  const atas = baris(1) - DY / 2; // sisi bawah kotak atas
  const bawah = baris(11); // sisi atas kotak bawah
  const xAtas = (i) => kolom(i);
  const xBawah = (i) => kolom(i) - DX / 2;
  const belok = kolom(8) + DX * 1.5; // jalur bawah berbelok di sini menuju jawaban b di baris berikutnya
  const kanan = belok + 34; // sisi kanan bingkai

  // Garis bantu dari jawaban ke kotak aspek.
  const jalur = (aspek, d) =>
    s.push(`<path data-jalur="${aspek}" d="${d}" fill="none" stroke="#c3ccd5" stroke-width="1.3" stroke-dasharray="1.5 5" stroke-linecap="round"/>`);
  for (let r = 1; r <= 9; r++) jalur(ATAS[r - 1], `M${kolom(9 - r)} ${baris(r)}L${kolom(0) - DX / 2} ${baris(r)}L${xAtas(r - 1)} ${atas}`);
  jalur('E', `M${kolom(0)} ${baris(9) + DY / 2}L${xAtas(9)} ${atas}`);
  jalur('N', `M${kolom(8)} ${baris(2) + DY / 2}L${xBawah(0)} ${bawah}`);
  for (let r = 2; r <= 9; r++) jalur(BAWAH[r - 1], `M${kolom(10 - r)} ${baris(r)}L${belok} ${baris(r)}L${xBawah(r - 1)} ${bawah}`);
  jalur('W', `M${kolom(0)} ${baris(10)}L${xBawah(9)} ${baris(10)}L${xBawah(9)} ${bawah}`);

  // Bingkai dan garis pemisah aspek atas dan bawah.
  const tepi = DY * 0.7;
  s.push(
    `<path d="M${kolom(0) - DX} ${baris(10) + tepi}L${kolom(9)} ${baris(1) + tepi - DY}" stroke="${TINTA}" stroke-width="1.8"/>`,
    `<path d="M${kolom(0) - DX} ${atas}V${baris(10) + tepi}M${kolom(9)} ${baris(1) + tepi - DY}H${kanan}V${bawah}" fill="none" stroke="${TINTA}" stroke-width="1.8"/>`,
  );

  for (let no = 1; no <= 90; no++) {
    const i = 8 - Math.floor((no - 1) / 10);
    const r = ((no - 1) % 10) + 1;
    const [x, y] = [kolom(i), baris(r)];
    const keAtas = (opsi) => ATAS.includes(ASPEK_PER_OPSI.get(opsi));
    s.push(
      panah(x, y, keAtas(`${no}a`) ? 180 : 0, jawaban[no - 1] === 'a', `${no}a`),
      panah(x, y + DY / 2, keAtas(`${no}b`) ? -miring : 180 - miring, jawaban[no - 1] === 'b', `${no}b`),
      // Nomor di sebelah kiri supaya tidak tertutup lingkaran jawaban.
      teks(x - 24, y + 25, no, 14),
    );
  }

  const jumlah = (huruf) => [...huruf].reduce((a, k) => a + skor[k], 0);
  [...ATAS].forEach((k, i) => s.push(teks(xAtas(i), atas - 45, k, 22, TINTA, 700), kotak(xAtas(i), atas - 36, skor[k])));
  [...BAWAH].forEach((k, i) => s.push(kotak(xBawah(i), bawah, skor[k]), teks(xBawah(i), bawah + 60, k, 22, TINTA, 700)));
  s.push(
    teks(kolom(0) - DX + 16, atas - 45, 'Total', 18),
    kotak(kolom(0) - DX + 16, atas - 36, jumlah(ATAS), 52),
    kotak(kanan - 26, bawah, jumlah(BAWAH), 52),
    teks(kanan - 26, bawah + 58, 'Total', 18),
    subtotal(ATAS, skor, xAtas, atas - 74, 1),
    subtotal(BAWAH, skor, xBawah, bawah + 74, -1),
  );
  return `<svg class="roda" viewBox="30 5 1050 1105" role="img" aria-label="Rekapan jawaban PAPI Kostick">${s.join('')}</svg>`;
}
