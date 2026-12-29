const cetak = document.getElementById('cetak');
cetak?.addEventListener('click', () => window.print());

// Lembar yang tidak dicentang tetap tampil di layar, tetapi tidak ikut dicetak.
const pilihan = [...document.querySelectorAll('.cetak input')];
const lembar = document.querySelectorAll('.lembar');
function terapkanPilihan() {
  pilihan.forEach((kotak, i) => lembar[i].classList.toggle('tidak-dicetak', !kotak.checked));
  cetak.disabled = !pilihan.some((kotak) => kotak.checked);
}
if (pilihan.length) {
  for (const kotak of pilihan) kotak.addEventListener('change', terapkanPilihan);
  // Browser bisa mengembalikan centang lama saat halaman dibuka lagi.
  window.addEventListener('pageshow', terapkanPilihan);
}

for (const tombol of document.querySelectorAll('[data-salin]')) {
  const label = tombol.textContent;
  tombol.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(tombol.dataset.salin);
      tombol.textContent = 'Tersalin';
      setTimeout(() => (tombol.textContent = label), 2000);
    } catch {
      // Clipboard hanya tersedia di https/localhost; tampilkan teksnya supaya bisa disalin manual.
      const isian = Object.assign(document.createElement('textarea'), { value: tombol.dataset.salin, readOnly: true, rows: 3 });
      isian.setAttribute('aria-label', 'Teks untuk disalin');
      tombol.replaceWith(isian);
      isian.select();
    }
  });
}
