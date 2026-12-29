// Daftar ke-90 soal dengan pilihan peserta ditandai.
import { e } from '../../html.js';

export function daftarJawaban(soal, jawaban) {
  const pernyataan = (s, huruf, dipilih) =>
    `<p${dipilih ? ' class="dipilih"' : ''}><span class="huruf">${huruf}</span><span>${e(s[huruf])}${dipilih ? '<span class="tersembunyi"> (dipilih)</span>' : ''}</span></p>`;
  return `<ol class="jawaban">${soal
    .map((s, i) => `<li><span class="no">${s.no}</span><div>${['a', 'b'].map((h) => pernyataan(s, h, jawaban[i] === h)).join('')}</div></li>`)
    .join('')}</ol>`;
}
