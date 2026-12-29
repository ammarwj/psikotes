import test from 'node:test';
import assert from 'node:assert/strict';
import { hitungSkor, ASPEK_PER_OPSI } from '../src/tes/papi/skor.js';
import { rodaPapi } from '../src/tes/papi/roda.js';
import { daftarJawaban } from '../src/tes/papi/jawaban.js';
import { rekapPapi, ATAS, BAWAH } from '../src/tes/papi/rekap.js';
import { TES } from '../src/tes/index.js';

// Jawaban contoh tanpa identitas, dengan skor yang dihitung manual oleh psikolog.
const JAWABAN = 'abbaababbaababbaabbababaababbaabbaaaaababbabaaaaababababababababbbabbbabaababbbbaaabbaabab';
const MANUAL = { N: 4, G: 7, A: 5, L: 2, P: 4, I: 5, T: 3, V: 4, X: 3, S: 5, B: 7, O: 5, R: 5, D: 4, C: 6, Z: 8, E: 4, K: 3, F: 2, W: 4 };

test('skor sama dengan hasil manual', () => assert.deepEqual(hitungSkor(JAWABAN), MANUAL));

test('kunci mencakup 180 opsi, 9 per aspek', () => {
  assert.equal(ASPEK_PER_OPSI.size, 180);
  const jumlah = {};
  for (const [opsi, aspek] of ASPEK_PER_OPSI) {
    assert.match(opsi, /^([1-9]|[1-8]\d|90)[ab]$/);
    jumlah[aspek] = (jumlah[aspek] ?? 0) + 1;
  }
  assert.deepEqual(Object.values(jumlah), Array(20).fill(9));
});

test('jawaban tidak lengkap ditolak', () => assert.throws(() => hitungSkor(JAWABAN.replace('a', '-'))));

test('soal lengkap dan berurutan', () => {
  assert.deepEqual(TES.papi.soal.map((s) => s.no), Array.from({ length: 90 }, (_, i) => i + 1));
  assert.ok(TES.papi.soal.every((s) => s.a && s.b));
});

test('rekapan melingkari tepat 90 jawaban dan jumlahnya sama dengan lembar manual', () => {
  const svg = rekapPapi(JAWABAN, MANUAL);
  const dipilih = [...svg.matchAll(/data-opsi="(\w+)" data-dipilih/g)].map((m) => m[1]);
  assert.deepEqual(dipilih, [...JAWABAN].map((j, i) => `${i + 1}${j}`));
  assert.equal([...svg.matchAll(/data-opsi=/g)].length, 180);
  assert.equal([...ATAS, ...BAWAH].sort().join(''), Object.keys(MANUAL).sort().join(''));
  // Total per sisi dan jumlah per kelompok yang ditulis tangan di lembar manual.
  assert.equal([...svg.matchAll(/font-size="22"[^>]*>45</g)].length, 2);
  for (const n of [14, 12, 19, 13, 15, 17]) assert.match(svg, new RegExp(`font-size="17"[^>]*>${n}<`));
});

test('jalur setiap aspek melewati ke-9 panahnya', () => {
  const svg = rekapPapi(JAWABAN, MANUAL);
  const posisi = new Map(
    [...svg.matchAll(/data-opsi="(\w+)".*?translate\(([\d.]+) ([\d.]+)\)/g)].map((m) => [m[1], [Number(m[2]), Number(m[3])]]),
  );
  const jarak = ([x, y], [x1, y1], [x2, y2]) => {
    const t = Math.max(0, Math.min(1, ((x - x1) * (x2 - x1) + (y - y1) * (y2 - y1)) / ((x2 - x1) ** 2 + (y2 - y1) ** 2)));
    return Math.hypot(x - x1 - t * (x2 - x1), y - y1 - t * (y2 - y1));
  };
  const jalur = [...svg.matchAll(/data-jalur="(\w)" d="M([^"]+)"/g)];
  assert.equal(jalur.length, 20);
  for (const [, aspek, d] of jalur) {
    const titik = d.split('L').map((p) => p.split(' ').map(Number));
    const dilewati = [...posisi].filter(([, p]) => titik.slice(1).some((q, i) => jarak(p, titik[i], q) < 1)).map(([o]) => o);
    assert.deepEqual(dilewati.sort(), [...ASPEK_PER_OPSI].filter(([, k]) => k === aspek).map(([o]) => o).sort(), aspek);
  }
});

test('daftar pilihan memuat 90 soal dan menandai pernyataan yang dipilih', () => {
  const html = daftarJawaban(TES.papi.soal, JAWABAN);
  const dipilih = [...html.matchAll(/class="dipilih"><span class="huruf">([ab])<\/span>/g)].map((m) => m[1]);
  assert.equal(dipilih.join(''), JAWABAN);
  assert.equal(html.match(/<li>/g).length, 90);
  assert.equal(html.match(/class="huruf"/g).length, 180);
});

test('arah panah sama dengan lembar rekapan', () => {
  // Pada lembar aslinya, panah a mengarah ke kiri untuk nomor di atas garis pemisah, sisanya ke kanan.
  const svg = rekapPapi(JAWABAN, MANUAL);
  const kiri = [...svg.matchAll(/data-opsi="(\d+)a"[^>]*>(?:<circle[^>]*>)?<g transform="[^"]*rotate\(180\)"/g)].map((m) => Number(m[1]));
  const diAtasGaris = Array.from({ length: 90 }, (_, i) => i + 1).filter((n) => ((n - 1) % 10) + 1 <= Math.floor((n - 1) / 10) + 1);
  assert.deepEqual(kiri, diAtasGaris.filter((n) => n % 10));
});

test('roda menandai setiap skor, dengan skala K dan Z terbalik', () => {
  const svg = rodaPapi(MANUAL);
  for (const [k, v] of Object.entries(MANUAL)) assert.ok(svg.includes(`data-aspek="${k}" data-skor="${v}"`));
  const jarak = (skor, k) => {
    const [, x, y] = new RegExp(`data-aspek="${k}"[^>]*><circle cx="([\\d.]+)" cy="([\\d.]+)"`).exec(rodaPapi({ ...MANUAL, [k]: skor }));
    return Math.hypot(x - 500, y - 500);
  };
  assert.ok(jarak(9, 'G') > jarak(0, 'G'));
  assert.ok(jarak(9, 'K') < jarak(0, 'K'));
  assert.ok(jarak(9, 'Z') < jarak(0, 'Z'));
});
