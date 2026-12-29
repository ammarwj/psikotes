import test from 'node:test';
import assert from 'node:assert/strict';
import { SUBTES, hitungRw, jawabanSah } from '../src/tes/ist/index.js';
import { TES, tesTersedia } from '../src/tes/index.js';

const SE = SUBTES.find((s) => s.id === 'SE');

test('IST belum ditawarkan di rilis pertama', () => assert.deepEqual(tesTersedia(), ['papi']));

test('RW SE sama dengan lembar manual', () => {
  // Jawaban contoh tanpa identitas; RW dihitung manual oleh psikolog.
  assert.equal(hitungRw(SE, [...'accddbcaebbaaeaaeeae']), 10);
  assert.equal(hitungRw(SE, [...'ecedcccaebbcbeccbbac']), 11);
  assert.equal(hitungRw(SE, undefined), 0);
});

test('RW WA sama dengan lembar manual', () => {
  const WA = SUBTES.find((s) => s.id === 'WA');
  assert.equal(hitungRw(WA, [...'abdcdcceeacdabdebeac']), 8);
  assert.equal(hitungRw(WA, [...'bbdccccdbaeadbcaadac']), 14);
});

test('setiap subtes lengkap', () => {
  for (const s of SUBTES) {
    assert.ok(s.soal.every((q) => q.teks), s.id);
    assert.ok(jawabanSah(s, s.soal.map(() => '')), s.id);
    if (s.jenis !== 'teks') assert.ok(jawabanSah(s, [...s.kunci]) && [...s.kunci].every(Boolean), s.id);
    if (s.jenis === 'pilihan') assert.ok(s.soal.every((q) => q.opsi.length === 5 && q.opsi.every(Boolean)), s.id);
  }
  assert.deepEqual(SUBTES.flatMap((s) => s.soal.map((q) => q.no)), Array.from({ length: 96 }, (_, i) => i + 1));
});

test('jawaban kosong boleh, bentuk lain ditolak', () => {
  assert.ok(jawabanSah(SE, Array(20).fill('')));
  assert.ok(!jawabanSah(SE, Array(19).fill('a')));
  assert.ok(!jawabanSah(SE, Array(20).fill('f')));
  assert.ok(!jawabanSah(SE, 'a'.repeat(20)));
});

test('jawaban angka dinilai dari digitnya, bukan urutannya', () => {
  const RA = SUBTES.find((s) => s.id === 'RA');
  assert.equal(RA.kunci[1], '280');
  assert.equal(RA.kunci[0], '35');
  assert.ok(!jawabanSah(RA, Array(20).fill('53')));
  assert.equal(hitungRw(RA, ['35', '28', ...Array(18).fill('')]), 1);
});

test('jawaban GE dari peserta tidak bisa menyisipkan HTML', () => {
  const GE = ['<script>x</script>', ...Array(15).fill('')];
  const { gambar } = TES.ist.hasil({ token: 't', jawaban: JSON.stringify({ GE }), bagian: 4 });
  assert.ok(!gambar.includes('<script>') && gambar.includes('&lt;script&gt;'));
});

test('hasil tetap bisa dibuat walaupun peserta tidak menjawab', () => {
  const { tabel } = TES.ist.hasil({ token: 't', jawaban: '{}', bagian: SUBTES.length });
  assert.match(tabel, /<td>SE<\/td><td>0<\/td>/);
});

test('subtes yang belum ada saat sesi selesai tidak dinilai 0', () => {
  const { tabel } = TES.ist.hasil({ token: 't', jawaban: '{}', bagian: 1 });
  assert.match(tabel, /<td>SE<\/td><td>0<\/td>/);
  assert.match(tabel, /<td>WA<\/td><td>-<\/td>/);
});
