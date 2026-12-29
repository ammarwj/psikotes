// Roda profil PAPI, mengikuti lembar "Pegangan Psikolog".
// Urutan searah jarum jam mulai dari G di puncak, 18 derajat per aspek.
export const ASPEK = [
  ['G', ['role of hard', 'intense worker']],
  ['A', ['need to', 'achieve']],
  ['L', ['leadership', 'role']],
  ['P', ['need to', 'control others']],
  ['I', ['ease in', 'decision making']],
  ['T', ['pace']],
  ['V', ['vigorous', 'type']],
  ['X', ['need to', 'be noticed']],
  ['S', ['social', 'extension']],
  ['B', ['need to', 'belong to groups']],
  ['O', ['need for closeness', 'and affection']],
  ['R', ['theoretical', 'type']],
  ['D', ['interest in', 'working with details']],
  ['C', ['organized', 'type']],
  ['Z', ['need for', 'change']],
  ['E', ['emotional', 'restraint']],
  ['K', ['need to be', 'forceful']],
  ['F', ['need to', 'support authority']],
  ['W', ['need for rules', 'and supervision']],
  ['N', ['need to', 'finish a task']],
];

export const KELOMPOK = [
  ['Work direction', 'NGA'],
  ['Leadership', 'LPI'],
  ['Activity', 'TV'],
  ['Social nature', 'XSBO'],
  ['Work style', 'RDC'],
  ['Temperament', 'ZEK'],
  ['Followership', 'FW'],
];

// Pada lembar aslinya, skala K dan Z terbalik: 0 di luar, 9 di dalam.
const TERBALIK = new Set(['K', 'Z']);

const PUSAT = 500;
const LANGKAH = 18;
const urutan = ASPEK.map(([k]) => k);
const f = (n) => n.toFixed(1);

function titik(r, derajat) {
  const t = (derajat * Math.PI) / 180;
  return [PUSAT + r * Math.sin(t), PUSAT - r * Math.cos(t)];
}
const xy = (r, d) => titik(r, d).map(f).join(' ');
const jariSkor = (aspek, skor) => 92 + 25 * (TERBALIK.has(aspek) ? 9 - skor : skor);

function juring(r1, r2, a1, a2, atribut) {
  return `<path d="M${xy(r1, a1)} A${r1} ${r1} 0 0 1 ${xy(r1, a2)} L${xy(r2, a2)} A${r2} ${r2} 0 0 0 ${xy(r2, a1)} Z" ${atribut}/>`;
}

export function rodaPapi(skor) {
  const s = [];

  for (const [nama, anggota] of KELOMPOK) {
    const a1 = urutan.indexOf(anggota[0]) * LANGKAH - 9 - (anggota[0] === 'N' ? 360 : 0);
    const a2 = a1 + anggota.length * LANGKAH;
    const tengah = (a1 + a2) / 2;
    const bawah = tengah > 100 && tengah < 260;
    const id = `busur-${anggota}`;
    s.push(juring(448, 486, a1 + 0.7, a2 - 0.7, 'fill="#1c2733"'));
    s.push(
      bawah
        ? `<path id="${id}" d="M${xy(474, a2)} A474 474 0 0 0 ${xy(474, a1)}" fill="none"/>`
        : `<path id="${id}" d="M${xy(460, a1)} A460 460 0 0 1 ${xy(460, a2)}" fill="none"/>`,
    );
    s.push(
      `<text font-size="20" font-weight="700" fill="#fff" text-anchor="middle"><textPath href="#${id}" startOffset="50%">${nama}</textPath></text>`,
    );
  }

  ASPEK.forEach(([k, label], i) => {
    const a = i * LANGKAH;
    const putar = a > 90 && a < 270 ? a - 180 : a;
    s.push(juring(342, 442, a - 8.5, a + 8.5, 'fill="#fff" stroke="#1c2733" stroke-width="1.5"'));
    s.push(`<path d="M${xy(386, a - 8.5)} A386 386 0 0 1 ${xy(386, a + 8.5)}" fill="none" stroke="#1c2733"/>`);
    const [hx, hy] = titik(364, a);
    s.push(
      `<text x="${f(hx)}" y="${f(hy)}" dy="10" transform="rotate(${putar} ${f(hx)} ${f(hy)})" text-anchor="middle" font-size="29" font-weight="700" fill="#1c2733">${k}</text>`,
    );
    const [lx, ly] = titik(414, a);
    const baris = label
      .map((t, j) => `<tspan x="${f(lx)}" y="${f(ly + 4 + (j - (label.length - 1) / 2) * 15)}">${t}</tspan>`)
      .join('');
    s.push(
      `<text transform="rotate(${putar} ${f(lx)} ${f(ly)})" text-anchor="middle" font-size="13" fill="#1c2733">${baris}</text>`,
    );
    for (let n = 0; n <= 9; n++) {
      const [x, y] = titik(jariSkor(k, n), a);
      s.push(`<text x="${f(x)}" y="${f(y)}" dy="5" text-anchor="middle" font-size="14" fill="#5b6875">${n}</text>`);
    }
  });

  const profil = ASPEK.map(([k], i) => [k, titik(jariSkor(k, skor[k]), i * LANGKAH)]);
  s.push(
    `<polygon points="${profil.map(([, p]) => p.map(f).join(',')).join(' ')}" fill="none" stroke="#2440b0" stroke-width="2.5" stroke-linejoin="round"/>`,
  );
  for (const [k, [x, y]] of profil) {
    s.push(
      `<g data-aspek="${k}" data-skor="${skor[k]}"><circle cx="${f(x)}" cy="${f(y)}" r="13" fill="#fff" stroke="#2440b0" stroke-width="2.5"/><text x="${f(x)}" y="${f(y)}" dy="6" text-anchor="middle" font-size="17" font-weight="700" fill="#2440b0">${skor[k]}</text></g>`,
    );
  }

  return `<svg class="roda" viewBox="0 0 1000 1000" role="img" aria-label="Roda profil PAPI Kostick">${s.join('')}</svg>`;
}
