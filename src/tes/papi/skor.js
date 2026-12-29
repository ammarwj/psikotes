// Kunci PAPI: setiap opsi (a/b) dari 90 soal menyumbang 1 poin ke tepat satu aspek.
// Tiap aspek punya 9 opsi, jadi skornya 0-9 dan jumlah ke-20 skor selalu 90.
const KUNCI = {
  G: '1a 11a 21a 31a 41a 51a 61a 71a 81a',
  L: '12a 22a 32a 42a 52a 62a 72a 82a 81b',
  I: '23a 33a 43a 53a 63a 73a 83a 71b 82b',
  T: '34a 44a 54a 64a 74a 84a 61b 72b 83b',
  V: '45a 55a 65a 75a 85a 51b 62b 73b 84b',
  S: '56a 66a 76a 86a 41b 52b 63b 74b 85b',
  R: '67a 77a 87a 31b 42b 53b 64b 75b 86b',
  D: '78a 88a 21b 32b 43b 54b 65b 76b 87b',
  C: '89a 11b 22b 33b 44b 55b 66b 77b 88b',
  E: '1b 12b 23b 34b 45b 56b 67b 78b 89b',
  N: '2b 13b 24b 35b 46b 57b 68b 79b 90b',
  A: '2a 3b 14b 25b 36b 47b 58b 69b 80b',
  P: '3a 13a 4b 15b 26b 37b 48b 59b 70b',
  X: '4a 14a 24a 5b 16b 27b 38b 49b 60b',
  B: '5a 15a 25a 35a 6b 17b 28b 39b 50b',
  O: '6a 16a 26a 36a 46a 7b 18b 29b 40b',
  Z: '7a 17a 27a 37a 47a 57a 8b 19b 30b',
  K: '8a 18a 28a 38a 48a 58a 68a 9b 20b',
  F: '9a 19a 29a 39a 49a 59a 69a 79a 10b',
  W: '10a 20a 30a 40a 50a 60a 70a 80a 90a',
};

export const ASPEK_PER_OPSI = new Map(
  Object.entries(KUNCI).flatMap(([aspek, opsi]) => opsi.split(' ').map((o) => [o, aspek])),
);

export function hitungSkor(jawaban) {
  if (!/^[ab]{90}$/.test(jawaban)) throw new Error('Skor PAPI butuh 90 jawaban lengkap');
  const skor = Object.fromEntries(Object.keys(KUNCI).map((k) => [k, 0]));
  [...jawaban].forEach((pilihan, i) => skor[ASPEK_PER_OPSI.get(`${i + 1}${pilihan}`)]++);
  return skor;
}
