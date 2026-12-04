// Uji terima tampilan HP 390 px semua menu (spec tampilan §9, langkah 5) + tangkapan layar terang & gelap.
// Pakai: ./reset.sh && node ui-hp.test.js [folder_tangkapan_layar]
// Data: seed-mockup.js + seed-mockup-tugas.js + seed-mockup-agenda.js. Jam browser dipatok 09.00 WIB hari ini.
// Syarat tiap layar: halaman tidak bisa digulir ke samping, dan tidak ada elemen yang keluar dari lebar layar kecuali
// di dalam kotak yang bisa digulir sendiri (tabel lebar).
const fs = require('fs');
const { chromium } = require(fs.existsSync('/opt/npm-tools/node_modules/playwright') ? '/opt/npm-tools/node_modules/playwright' : 'playwright');
const { Pool } = require('pg');
const { spawn } = require('child_process');
const { seed } = require('./seed-mockup');
const { seedTugas } = require('./seed-mockup-tugas');
const { seedAgenda } = require('./seed-mockup-agenda');
const pool = new Pool({ host: 'localhost', user: 'postgres', password: 'pg', database: 'spb' });
const sql = async (q, p) => (await pool.query(q, p)).rows;
const SHOT = process.argv[2] || '';
let pass = 0, fail = 0;
const ok = (n, b, x) => { if (b) { pass++; console.log('  ✓', n); } else { fail++; console.log('  ✗', n, x === undefined ? '' : String(JSON.stringify(x)).slice(0, 400)); } };
const BASE = 'http://localhost:8793';
// [nama berkas, hash, tab (selector diklik setelah buka), pengguna]
const LAYAR = [
  ['kotak-masuk', 'kotak'],
  ['arahan', 'catatan'],
  ['tugas-kanban', 'tugas', '[data-sl="papan"]'],
  ['tugas-daftar', 'tugas', '[data-sl="daftar"]'],
  ['tugas-riwayat', 'riwayat'],
  ['tugas-beban-kerja', 'tim'],
  ['agenda-jadwal', 'agenda', '[data-am="jadwal"]'],
  ['agenda-bulan', 'agenda', '[data-am="bulan"]'],
  ['agenda-hari', 'agenda', '[data-am="hari"]'],
  ['portofolio-minggu-ini', 'program', '[data-pm="minggu"]'],
  ['portofolio-peta-target', 'program', '[data-pm="peta"]'],
  ['ringkasan-eksekutif', 'strategis'],
  ['aturan', 'akses'],
  ['portofolio-program', 'grup'],
  ['pengguna', 'pengguna'],
  ['aktivitas', 'aktivitas'],
  ['panduan', 'panduan'],
];
// elemen yang keluar dari layar, kecuali di dalam kotak yang menggulir sendiri
const LUBER = () => {
  const W = document.documentElement.clientWidth, out = [];
  const gulir = (e) => {
    for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (/(auto|scroll|hidden)/.test(s.overflowX) && p.scrollWidth > p.clientWidth + 1) return true;
      if (/(auto|scroll)/.test(s.overflowX)) return true;
    }
    return false;
  };
  document.querySelectorAll('#view *, .vhead *, .top *').forEach((e) => {
    if (!e.offsetParent && getComputedStyle(e).position !== 'fixed') return;
    const r = e.getBoundingClientRect();
    if (r.width && (r.right > W + 1 || r.left < -1) && !gulir(e)) out.push((e.id ? '#' + e.id : '') + '.' + [...e.classList].join('.') + ' ' + e.tagName + ' ' + Math.round(r.left) + '–' + Math.round(r.right));
  });
  return { sw: document.documentElement.scrollWidth, W, out: out.slice(0, 8) };
};
(async () => {
  const srv = spawn('node', [__dirname + '/ui-server.js'], { stdio: 'inherit', env: { ...process.env, PORT: '8793' } });
  await new Promise((r) => setTimeout(r, 800));
  await seed(pool);
  await seedTugas(pool);
  await seedAgenda(pool);
  const td = (await sql('select hari_ini()::text d'))[0].d;
  const browser = await chromium.launch(fs.existsSync('/usr/bin/google-chrome') ? { executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] } : {});
  const errs = [];
  const login = async (user, tema) => {
    const c = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: SHOT ? 2 : 1, isMobile: true, hasTouch: true });
    const p = await c.newPage();
    await p.clock.setFixedTime(new Date(td + 'T02:00:00Z'));
    p.on('pageerror', (e) => errs.push(user + ': ' + e.message));
    await p.addInitScript((t) => localStorage.setItem('spbTema', t), tema);
    await p.goto(BASE + '/index.html'); await p.fill('#lUser', user); await p.fill('#lPass', 'Rahasia123'); await p.click('#lBtn');
    await p.waitForURL(/dashboard/); await p.waitForSelector('#view');
    return p;
  };
  for (const tema of ['terang', 'gelap']) {
    console.log(`Manager, 390 px, tema ${tema}`);
    const p = await login('akhmad.kunio', tema);
    ok('tema ' + tema + ' terpasang', (await p.evaluate(() => document.documentElement.dataset.tema || 'terang')) === tema);
    for (const [nama, hash, tab] of LAYAR) {
      await p.goto(BASE + '/dashboard.html#' + hash); await p.waitForTimeout(250);
      if (tab) { await p.click('#subnav ' + tab); await p.waitForTimeout(250); }
      await p.evaluate(() => scrollTo(0, 0));
      const l = await p.evaluate(LUBER);
      ok(`${nama}: tanpa scroll samping`, l.sw <= l.W && !l.out.length, l);
      // tab kepala halaman tidak saling menimpa
      const tumpuk = await p.$$eval('#subnav:not([hidden]) button', (B) => { const r = B.map((b) => b.getBoundingClientRect()); return r.some((a, i) => r.some((b, j) => i < j && a.top === b.top && a.right > b.left + 1 && b.right > a.left + 1)); });
      if (tumpuk) ok(`${nama}: tab tidak bertumpuk`, false);
      if (nama === 'tugas-kanban') ok('Kanban: 4 kolom bertumpuk selebar layar', await p.$$eval('.board .col', (C) => C.length === 4 && C.every((c) => Math.abs(c.getBoundingClientRect().left - C[0].getBoundingClientRect().left) < 1 && Math.abs(c.getBoundingClientRect().width - C[0].getBoundingClientRect().width) < 1)));
      if (nama === 'tugas-daftar' || nama === 'tugas-riwayat') ok(`${nama}: tabel jadi baris (kepala tabel disembunyikan)`, await p.$eval('table.tbum', (t) => getComputedStyle(t.tHead).display === 'none' && t.getBoundingClientRect().height > 100));
      if (nama === 'portofolio-minggu-ini') {
        const pp = await p.$eval('.pprh', (e) => ({ v: getComputedStyle(e).display !== 'none', t: e.textContent }));
        ok('papan: kalimat ringkas "x dari y activity diterima. n kendala, sisa n hari kerja."', pp.v && /^\d+ dari \d+ activity diterima\. \d+ kendala, (sisa \d+ hari kerja|\d+ perlu keputusan)\.$/.test(pp.t), pp);
        ok('papan: kolom hari ini terangkat', await p.$eval('.ppd.kini', (e) => parseFloat(getComputedStyle(e).marginTop) < 0));
        ok('pemilih minggu selebar layar', await p.$eval('.pfmg', (e) => e.getBoundingClientRect().width > 340));
      }
      if (nama === 'aturan' || nama === 'pengguna') ok(`${nama}: tabel jadi kartu`, await p.$$eval('table.tkr', (T) => T.length > 0 && T.every((t) => getComputedStyle(t.tHead).display === 'none')));
      if (SHOT) await p.screenshot({ path: `${SHOT}/hp-${nama}-${tema}.png`, fullPage: true });
    }
    // menu ☰ terbuka
    await p.goto(BASE + '/dashboard.html#program'); await p.waitForTimeout(250);
    await p.click('#menuBtn'); await p.waitForTimeout(300);
    ok('menu ☰ terbuka sebagai laci', await p.evaluate(() => document.body.classList.contains('sideon')));
    if (SHOT) await p.screenshot({ path: `${SHOT}/hp-menu-${tema}.png` });
    await p.context().close();
  }
  ok('tanpa galat JavaScript', !errs.length, errs);
  console.log(`\n${pass} lulus, ${fail} gagal`);
  await browser.close(); srv.kill(); await pool.end();
  process.exit(fail ? 1 : 0);
})();
