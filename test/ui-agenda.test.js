// Uji terima menu Agenda (spec tampilan §8, mockup agenda-jadwal) di Chrome headless + tangkapan layar.
// Pakai: ./reset.sh && node ui-agenda.test.js [folder_tangkapan_layar]
// Data: seed-mockup.js (akun & target) + seed-mockup-agenda.js (7 agenda mulai hari ini). Jam browser dipatok 09.00 WIB
// hari ini agar "agenda terdekat" pasti Rakor mingguan.
const fs = require('fs');
const { chromium } = require(fs.existsSync('/opt/npm-tools/node_modules/playwright') ? '/opt/npm-tools/node_modules/playwright' : 'playwright');
const { Pool } = require('pg');
const { spawn } = require('child_process');
const { seed } = require('./seed-mockup');
const { seedAgenda } = require('./seed-mockup-agenda');
const pool = new Pool({ host: 'localhost', user: 'postgres', password: 'pg', database: 'spb' });
const sql = async (q, p) => (await pool.query(q, p)).rows;
const SHOT = process.argv[2] || '/tmp';
let pass = 0, fail = 0;
const ok = (n, b, x) => { if (b) { pass++; console.log('  ✓', n); } else { fail++; console.log('  ✗', n, x === undefined ? '' : String(JSON.stringify(x)).slice(0, 300)); } };
const BASE = 'http://localhost:8792';
const HARI3 = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
(async () => {
  const srv = spawn('node', [__dirname + '/ui-server.js'], { stdio: 'inherit', env: { ...process.env, PORT: '8792' } });
  await new Promise((r) => setTimeout(r, 800));
  await seed(pool);
  await seedAgenda(pool);
  const td = (await sql('select hari_ini()::text d'))[0].d,
    add = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10),
    dow = (d) => new Date(d + 'T00:00:00Z').getUTCDay(),
    dm = (d) => d.slice(8, 10) + '/' + d.slice(5, 7);
  const browser = await chromium.launch(fs.existsSync('/usr/bin/google-chrome') ? { executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] } : {});
  const errs = [];
  const login = async (user, vp = { width: 1440, height: 900 }) => {
    const c = await browser.newContext({ viewport: vp });
    const p = await c.newPage();
    await p.clock.setFixedTime(new Date(td + 'T02:00:00Z')); // 09.00 WIB
    p.on('pageerror', (e) => errs.push(user + ': ' + e.message));
    await p.goto(BASE + '/index.html'); await p.fill('#lUser', user); await p.fill('#lPass', 'Rahasia123'); await p.click('#lBtn');
    await p.waitForURL(/dashboard/); await p.goto(BASE + '/dashboard.html#agenda'); await p.waitForSelector('.agg');
    return p;
  };
  const label = (p) => p.textContent('.agnav .pfml');
  const h2 = (p) => p.textContent('#agp h2');

  console.log('Agenda › Jadwal (Manager, 1440 px)');
  let p = await login('akhmad.kunio');
  ok('tab Jadwal · Bulan · Hari di kepala halaman, Jadwal aktif',
    (await p.$$eval('#subnav button', (b) => b.map((x) => x.textContent + (x.getAttribute('aria-pressed') === 'true' ? '*' : '')).join('|'))) === 'Jadwal*|Bulan|Hari');
  const kol = await p.$$eval('.agg > *', (x) => x.map((e) => ({ c: e.className, t: e.querySelector('.agkh span')?.textContent || '', w: e.getBoundingClientRect().width, tr: getComputedStyle(e).transform, sh: getComputedStyle(e).boxShadow })));
  const hari = kol.filter((k) => /agk/.test(k.c));
  ok('kolom paling kiri = hari ini, bergaris (istd)', /istd/.test(hari[0].c) && hari[0].t === dm(td), hari[0]);
  // 4 hari kerja; Sabtu–Minggu kosong jadi strip
  let d = td, kerja = 0, harap = [], akhir = td;
  while (kerja < 4) { if (![0, 6].includes(dow(d))) { kerja++; harap.push(dm(d)); akhir = d; } d = add(d, 1); }
  ok('4 hari kerja (akhir pekan tanpa agenda tidak jadi kolom)', JSON.stringify(hari.map((k) => k.t)) === JSON.stringify(harap), hari.map((k) => k.t));
  const adaWe = harap.length && [...Array(7)].some((_, i) => [0, 6].includes(dow(add(td, i))) && add(td, i) < add(td, 6));
  const strip = kol.filter((k) => /agst/.test(k.c));
  ok('Sabtu–Minggu kosong dirapatkan jadi strip 36 px', !adaWe || (strip.length === 1 && Math.round(strip[0].w) === 36), strip);
  ok('kolom hari ini tidak diperbesar dan tanpa bayangan luar', hari[0].tr === 'none' && Math.abs(hari[0].w - hari[1].w) < 1 && !/rgba/.test(hari[0].sh), hari.slice(0, 2));
  ok('tanpa scroll samping', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector('.agg').scrollWidth <= document.querySelector('.agg').clientWidth));
  ok('label rentang "Kam 03/12 s.d. Sel 08/12/2026"', (await label(p)).trim() === `${HARI3[dow(td)]} ${dm(td)} s.d. ${HARI3[dow(akhir)]} ${dm(akhir)}/${akhir.slice(0, 4)}`, await label(p));
  ok('Ke hari ini nonaktif di hari ini', await p.$eval('[data-nav="0"]', (b) => b.disabled));
  ok('panel rincian: agenda terdekat (Rakor mingguan) terpilih', (await h2(p)) === 'Rakor mingguan SPB Bio' && (await p.$$('.agv.on')).length === 1);
  const pr = await p.textContent('#agp');
  ok('panel: Waktu, Lokasi, Konsumsi, Mitra, Yang hadir dari tim', ['Waktu', 'Lokasi', 'Konsumsi', 'Mitra', 'Yang hadir dari tim', 'Kantor, Cofiring Lt. 7', '8 porsi snack, sudah dikonfirmasi'].every((x) => pr.includes(x)), pr);
  ok('panel: avatar tim 5 orang', (await p.$$('#agp .agpu .av')).length === 5);
  ok('label bentuk + status ruangan di kartu', /Offline\s*Ruangan siap/.test(await p.textContent('.agv.on .agls')));
  await p.screenshot({ path: SHOT + '/agenda-jadwal-1440.png' });
  const url0 = p.url();
  await p.click('.agv:has-text("Harga jual Bio-H2")'); await p.waitForTimeout(150);
  ok('klik kartu → panel berganti tanpa pindah halaman', (await h2(p)) === 'Harga jual Bio-H2 dengan PKC' && p.url() === url0);
  ok('hybrid: label Hybrid + Menunggu ruangan, admin layanan punya Tandai siap & Tidak tersedia',
    /Hybrid\s*Menunggu ruangan/.test(await p.textContent('#agp .agls')) && !!(await p.$('#agp [data-agx="siap"]')) && !!(await p.$('#agp [data-agx="tolak"]')));
  ok('daring: tombol Buka tautan rapat', !!(await p.$('#agp a.btn[href^="https://teams"]')));
  await p.click('[data-nav="-1"]'); await p.waitForTimeout(150);
  ok('‹ menggeser satu hari ke belakang', (await label(p)).includes(`${HARI3[dow(add(td, -1))]} ${dm(add(td, -1))}`), await label(p));
  ok('Ke hari ini aktif setelah digeser', !(await p.$eval('[data-nav="0"]', (b) => b.disabled)));
  ok('panel tetap pada agenda yang dipilih', (await h2(p)) === 'Harga jual Bio-H2 dengan PKC');
  await p.click('[data-nav="0"]'); await p.click('[data-nav="1"]'); await p.waitForTimeout(150);
  ok('› menggeser satu hari ke depan', (await p.$eval('.agk .agkh span', (e) => e.textContent)) !== dm(td) || [5, 6].includes(dow(td)), await label(p));
  await p.click('[data-nav="0"]'); await p.waitForTimeout(100);
  // Batalkan: klik dua kali
  await p.click('.agv:has-text("Koordinasi pasokan")'); await p.click('#agp [data-agx="batal"]');
  ok('Batalkan minta klik kedua', (await p.textContent('#agp [data-agx="batal"]')) === 'Klik lagi untuk membatalkan');
  await p.click('#agp [data-agx="batal"]'); await p.waitForTimeout(700);
  ok('agenda dibatalkan (database) dan hilang dari Jadwal', (await sql("select batal from agenda where judul like 'Koordinasi pasokan%'"))[0].batal && !(await p.$('.agv:has-text("Koordinasi pasokan")')));

  console.log('Bulan & Hari');
  await p.click('#subnav [data-am="bulan"]'); await p.waitForSelector('.mcal');
  ok('Bulan: kalender, tombol Ke bulan ini', (await p.textContent('[data-nav="0"]')) === 'Ke bulan ini' && (await p.$$('.mcal .agc')).length >= 5);
  await p.click(`.mcn[data-day="${add(td, 1)}"]`); await p.waitForSelector('.agg');
  ok('klik tanggal di Bulan → Jadwal mulai tanggal itu', (await p.$eval('.agk .agkh span', (e) => e.textContent)) === dm(add(td, 1)) || [0, 6].includes(dow(add(td, 1))));
  await p.click('[data-nav="0"]');
  await p.click('.agk .agkh'); await p.waitForSelector('.dayv');
  ok('klik nama hari di Jadwal → tab Hari tanggal itu', (await p.$eval('#agDay', (e) => e.value)) === td && /Rakor mingguan/.test(await p.textContent('.dayv')));
  await p.click('.agd'); await p.waitForSelector('#mBox h2');
  ok('Hari: klik agenda membuka rincian', /Rakor mingguan/.test(await p.textContent('#mBox')));
  await p.keyboard.press('Escape');
  await p.context().close();

  console.log('Hanya agenda yang saya hadiri (Fikri)');
  p = await login('fikri');
  await p.check('#agMine'); await p.waitForTimeout(150);
  const jd = await p.$$eval('.agv b', (x) => x.map((e) => e.textContent));
  ok('hanya agenda yang dihadiri', jd.length === 2 && jd.includes('Rakor mingguan SPB Bio') && jd.includes('Harga jual Bio-H2 dengan PKC'), jd);
  ok('bukan admin layanan: tanpa Ubah jadwal / Tandai siap', !(await p.$('#agp [data-agx="ubah"]')) && !(await p.$('#agp [data-agx="siap"]')));
  await p.context().close();

  console.log('HP 390 px');
  p = await login('akhmad.kunio', { width: 390, height: 844 });
  ok('HP: tanpa scroll samping', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  ok('HP: panel rincian tersembunyi sebelum kartu diketuk', !(await p.isVisible('#agp')));
  await p.click('.agv:has-text("Rapat BUM Desa")'); await p.waitForTimeout(150);
  ok('HP: kartu diketuk → lembar dari bawah', (await p.isVisible('#agp.buka')) && (await h2(p)) === 'Rapat BUM Desa Kab. Serang');
  await p.screenshot({ path: SHOT + '/agenda-jadwal-390-lembar.png' });
  await p.click('[data-agtutup]');
  ok('HP: lembar bisa ditutup', !(await p.isVisible('#agp')));
  await p.context().close();

  ok('tanpa error JavaScript', !errs.length, errs);
  await browser.close(); srv.kill(); await pool.end();
  console.log(`\n${pass} lulus, ${fail} gagal`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
