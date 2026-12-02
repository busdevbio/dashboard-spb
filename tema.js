// Dashboard SPB — tema tampilan terang/gelap.
// Dimuat di <head> (sebelum style.css dipakai) agar halaman tidak berkedip saat tema terang dipilih.
// Pilihan disimpan per browser di localStorage 'spbTema' ('terang' | 'gelap'); bawaan gelap.
(function () {
  let t = 'gelap';
  try {
    if (localStorage.getItem('spbTema') === 'terang') t = 'terang';
  } catch (e) {}
  document.documentElement.dataset.tema = t;
  window.temaAktif = () => document.documentElement.dataset.tema;
  window.setTema = (x) => {
    const v = x === 'terang' ? 'terang' : 'gelap';
    document.documentElement.dataset.tema = v;
    try {
      localStorage.setItem('spbTema', v);
    } catch (e) {}
  };
})();
