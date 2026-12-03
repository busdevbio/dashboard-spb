// Dashboard SPB — tema tampilan terang/gelap.
// Dimuat di <head> (sebelum style.css dipakai) agar halaman tidak berkedip saat tema gelap dipilih.
// Pilihan disimpan per browser di localStorage 'spbTema' ('terang' | 'gelap'); bawaan TERANG (spec tampilan §0).
(function () {
  let t = 'terang';
  try {
    if (localStorage.getItem('spbTema') === 'gelap') t = 'gelap';
  } catch (e) {}
  document.documentElement.dataset.tema = t;
  window.temaAktif = () => document.documentElement.dataset.tema;
  window.setTema = (x) => {
    const v = x === 'gelap' ? 'gelap' : 'terang';
    document.documentElement.dataset.tema = v;
    try {
      localStorage.setItem('spbTema', v);
    } catch (e) {}
  };
})();
