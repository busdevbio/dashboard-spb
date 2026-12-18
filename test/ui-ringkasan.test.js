// Uji terima target mingguan langkah 3 (spec target §6–§8): Ringkasan eksekutif tanpa RAG, angka target sama di
// Portofolio · Ringkasan eksekutif · sidebar · Bahan rakor · laporan mingguan, tab Tugas (label & saringan target,
// Daftar per target, Riwayat, Beban kerja, Timeline disembunyikan), Kotak masuk Jumat/Senin dengan tanggal tiruan,
// Pengaturan grup, Aturan. Memakai data dummy §9 (seed-dummy.js) + tangkapan layar.
// Pakai: ./reset.sh && node ui-ringkasan.test.js [folder_tangkapan_layar]
const fs = require('fs');
const { chromium, devices } = require(
  fs.existsSync('/opt/npm-tools/node_modules/playwright') ? '/opt/npm-tools/node_modules/playwright' : 'playwright',
);
const { Pool } = require('pg');
const { spawn } = require('child_process');
const { seed } = require('./seed-dummy');
const pool = new Pool({ host: 'localhost', user: 'postgres', password: 'pg', database: 'spb' });
const sql = async (q, p) => (await pool.query(q, p)).rows;
const SHOT = process.argv[2] || '/tmp';
let pass = 0,
  fail = 0;
const ok = (n, b, x) => {
  if (b) {
    pass++;
    console.log('  ✓', n);
  } else {
    fail++;
    console.log('  ✗', n, x === undefined ? '' : String(JSON.stringify(x)).slice(0, 400));
  }
};
const PORT = '8795',
  BASE = 'http://localhost:' + PORT;
const RAG = /\bDelay(ed)?\b|At risk|On track|\bat risk\b|\bon track\b|Status program/;
const addD = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
(async () => {
  const srv = spawn('node', [__dirname + '/ui-server.js'], { stdio: 'inherit', env: { ...process.env, PORT } });
  await new Promise((r) => setTimeout(r, 800));
  const { U, T, MI } = await seed(pool);
  const browser = await chromium.launch(
    fs.existsSync('/usr/bin/google-chrome') ? { executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] } : {},
  );
  const errs = [];
  // o.hp: tampilan HP (390 px); o.waktu: tanggal tiruan (ISO, WIB) untuk Kotak masuk Jumat/Senin
  const login = async (user, o = {}) => {
    const c = await browser.newContext(
      o.hp
        ? { ...devices['iPhone 13'], locale: 'id-ID', timezoneId: 'Asia/Jakarta' }
        : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: 'id-ID', timezoneId: 'Asia/Jakarta' },
    );
    if (o.waktu) await c.clock.setFixedTime(new Date(o.waktu));
    if (o.lang) await c.addInitScript((l) => localStorage.setItem('spbLang', l), o.lang);
    const p = await c.newPage();
    p.setDefaultTimeout(8000);
    p.on('pageerror', (e) => errs.push(user + ': ' + e.message));
    p.on('console', (m) => {
      if (m.type() === 'error' && !/fonts\.g|Failed to load resource/.test(m.text())) errs.push(user + ': ' + m.text());
    });
    await p.goto(BASE + '/index.html');
    await p.fill('#lUser', user);
    await p.fill('#lPass', 'Rahasia123');
    await p.click('#lBtn');
    await p.waitForURL(/dashboard\.html/);
    await p.waitForSelector('#app:not([hidden])');
    return p;
  };
  const buka = async (p, h) => {
    await p.goto(BASE + '/dashboard.html#' + h);
    await p.waitForTimeout(450);
  };
  const vt = (p) => p.textContent('#view');

  // ---- angka acuan dari database ----
  const ang = async (m) =>
    (
      await sql(
        `select count(*)::int y, count(*) filter (where hasil='tercapai')::int tc, count(*) filter (where hasil='dibawa')::int d,
         count(*) filter (where hasil='tidak_tercapai')::int t, count(*) filter (where hasil is null)::int p
         from target_mingguan where minggu=$1`,
        [m],
      )
    )[0];
  const A = await ang(MI),
    AL = await ang(addD(MI, -7));
  const mg = (await sql("select 'M'||to_char($1::date,'IW') w", [MI]))[0].w;

  console.log('Angka target sama di semua menu (Manager)');
  let p = await login('akhmad.kunio');
  await buka(p, 'program');
  const pf = (await p.innerText('.papan')).replace(/\s+/g, ' ');
  ok(`Portofolio (papan minggu): ${A.tc}/${A.y} target tercapai`, pf.includes(`${A.tc}/${A.y} target tercapai`), pf);
  const idx = (await p.innerText('#idx')).replace(/\s+/g, ' ');
  ok(
    'sidebar: "Minggu ini Mnn" lalu kotak "x/y target tercapai" · activity open · kendala · lewat deadline',
    new RegExp(`^Minggu ini M\\d\\d ${A.tc}/${A.y} target tercapai \\d+ activity open \\d+ kendala \\d+ lewat deadline$`).test(idx) &&
      !/Milestone/.test(idx),
    idx,
  );
  await buka(p, 'strategis');
  let v = await vt(p);
  const hl = await p.textContent('.headline');
  ok(
    'Ringkasan: kalimat utama target minggu ini & minggu lalu',
    hl.startsWith(
      `Target ${mg}: ${A.tc} dari ${A.y} tercapai · minggu lalu ${AL.tc} dari ${AL.y} tercapai (${AL.d} dilanjutkan, ${AL.t} tidak tercapai${AL.p ? ', ' + AL.p + ' perlu keputusan' : ''})`,
    ) && /· \d+ activity open · \d+ dieskalasi\.$/.test(hl),
    hl,
  );
  const kp = await p.$$eval('.kpis .kp', (L) => L.map((e) => e.innerText.replace(/\s+/g, ' ')));
  ok(
    'empat kotak: Kendala + ikon bendera (n · x > 5 hari kerja) · Lewat deadline (n · x > 3 hari) · Progres target x/y · Arahan',
    kp.length === 4 &&
      /^Kendala ?\d+ · \d+ > 5 hari kerja/.test(kp[0]) && (await p.$$('.kpis .kp:first-child svg.flag')).length === 1 &&
      /^Lewat deadline \d+ · \d+ > 3 hari/.test(kp[1]) &&
      kp[2].includes(`Progres target minggu ini ${A.tc} / ${A.y} tercapai`) &&
      kp[2].includes(`dilanjutkan ${AL.d} · tidak tercapai ${AL.t} · perlu keputusan ${AL.p}`) &&
      /^Arahan belum ditindaklanjuti/.test(kp[3]),
    kp,
  );
  ok('tanpa RAG di Ringkasan eksekutif', !RAG.test(v) && !(await p.$('.hp, .tile')), v.match(RAG));
  const att = await p.$$eval('.att li', (L) => L.map((e) => e.innerText.replace(/\s+/g, ' ')));
  ok(
    'Perlu perhatian: tidak tercapai minggu lalu (catatan) → perlu keputusan → tugas eskalasi → program diam',
    /^4\.J1\/M\d\d .*Tidak tercapai M\d\d: Mitra belum sepakat/.test(att[0]) &&
      /^4\.J3\/M\d\d .*Perlu keputusan/.test(att[1]) &&
      /Lewat deadline \d+ hari|Kendala \d+ hari kerja/.test(att[2]) &&
      /^1\.J4 .*Project diam/.test(att[att.length - 1]),
    att,
  );
  const peta = await p.$$eval('.ppt-t tbody tr:not(.pmg)', (L) => L.map((r) => r.querySelector('.code').textContent));
  const harus = (
    await sql(
      `select distinct p.kode from program p where exists (select 1 from target_mingguan g where g.program_id=p.id and g.minggu=$1)
       or exists (select 1 from tugas t where t.program_id=p.id and t.keadaan='open')`,
      [MI],
    )
  ).map((r) => r.kode);
  ok(
    'Peta program: hanya program dengan target minggu ini atau tugas open',
    peta.length === harus.length && harus.every((k) => peta.includes(k)),
    [peta, harus],
  );
  ok(
    'Peta project: kolom Project · Target minggu ini · Open · bendera · Lewat · Aktivitas terakhir; status target',
    (await p.$$eval('.ppt-t thead th', (L) => L.map((e) => e.textContent).join('|'))) ===
      'Project|Target minggu ini|Open||Lewat|Aktivitas terakhir' &&
      /Tercapai/.test(await p.textContent('.ppt-t')) &&
      /Berjalan/.test(await p.textContent('.ppt-t')),
  );
  ok(
    'kolom kanan: Milestone ◆ 90 hari ke depan (target milestone) · Capaian 30 hari',
    /Milestone ◆ 90 hari ke depan/.test(v) &&
      /MoU ekosistem biomassa/.test(v) &&
      /Mitra pirolisis pilot/.test(v) &&
      /Capaian 30 hari/.test(v) &&
      /Hitung harga keekonomian Bio-H2/.test(v),
  );
  await p.screenshot({ path: SHOT + '/r1_ringkasan_manager.png', fullPage: true });
  await p.click('.att [data-tg]');
  await p.waitForTimeout(400);
  ok(
    'klik target di Perlu perhatian → Portofolio minggu itu, kartu disorot',
    /#program$/.test(p.url()) && !!(await p.$('.tgk.on')) && /M\d\d/.test(await p.textContent('.pfml')),
  );
  await buka(p, 'strategis');
  await p.click('.att [data-t]');
  await p.waitForTimeout(300);
  ok('klik tugas di Perlu perhatian → rincian tugas', !(await p.$eval('#ov', (e) => e.hidden)));
  await p.keyboard.press('Escape');

  // Bahan rakor: bagian pertama hasil target minggu lalu, lalu target minggu ini
  await p.click('[data-rakor]').catch(async () => {
    await buka(p, 'tugas');
    await p.click('#tcopy');
  });
  await p.waitForSelector('#rkBody');
  const rk = await p.innerText('#rkBody');
  const iL = rk.indexOf('Hasil target minggu lalu'),
    iI = rk.indexOf('Target minggu ini'),
    iP = rk.search(/\d+ project · \d+ activity open/);
  ok('Bahan rakor: Hasil target minggu lalu → Target minggu ini → bagian lama', iL >= 0 && iL < iI && iI < iP, [
    iL,
    iI,
    iP,
  ]);
  ok(
    'Bahan rakor: angka sama (minggu lalu & minggu ini)',
    rk.includes(
      `${AL.tc} dari ${AL.y} target tercapai · ${AL.d} dilanjutkan · ${AL.t} tidak tercapai · ${AL.p} perlu keputusan`,
    ) && rk.includes(`${A.tc} dari ${A.y} target tercapai`),
  );
  ok(
    'Bahan rakor: hasil per target (otomatis/ditandai, dibawa ke, tidak tercapai + catatan, perlu keputusan)',
    /Tercapai otomatis/.test(rk) &&
      /Tercapai, ditandai Akhmad Kunio/.test(rk) &&
      /Dilanjutkan ke 1\.J1\/M\d\d/.test(rk) &&
      /Tidak tercapai; Mitra belum sepakat/.test(rk) &&
      /Perlu keputusan/.test(rk) &&
      /dilanjutkan 2 kali/.test(rk),
    rk.slice(0, 900),
  );
  await p.keyboard.press('Escape');

  // laporan mingguan: slide 1 target tercapai (tim), slide 4 target minggu depan
  await buka(p, 'tim');
  await p.click('[data-lap]');
  await p.waitForSelector('#lpV .sl');
  await p.selectOption('#lpU', '*');
  await p.waitForTimeout(300);
  let sl = await p.$$eval('#lpV .sl', (L) => L.map((e) => e.innerText));
  ok(
    `laporan tim: slide 1 "Target tercapai ${A.tc} dari ${A.y}"`,
    sl[0].includes(`Target tercapai ${A.tc} dari ${A.y}`),
    sl[0].slice(0, 200),
  );
  ok(
    'laporan: slide 4 berisi target minggu depan',
    /Target M\d\d/.test(sl[3]) && /MoU ekosistem biomassa/.test(sl[3]) && /TOR FS RDF Plant/.test(sl[3]),
    sl[3].slice(0, 300),
  );
  await p.selectOption('#lpU', U.isna);
  await p.waitForTimeout(300);
  sl = await p.$$eval('#lpV .sl', (L) => L.map((e) => e.innerText));
  const nIsna = (
    await sql(
      'select count(*)::int n, count(*) filter (where hasil=$3)::int tc from target_mingguan where minggu=$1 and pic_id=$2',
      [MI, U.isna, 'tercapai'],
    )
  )[0];
  ok(
    'laporan per orang: target tempat orang itu menjadi PIC',
    sl[0].includes(`Target tercapai ${nIsna.tc} dari ${nIsna.n}`) && /target dengan PIC Isna/.test(sl[0]),
    sl[0].slice(0, 200),
  );
  await p.keyboard.press('Escape');

  console.log('Tab Tugas: Beban kerja, Timeline disembunyikan (Manager)');
  await buka(p, 'tim');
  ok(
    'Beban kerja: kolom "Di luar target" (% activity open di luar target)',
    (await p.$$eval('.wlt thead th', (L) => L.map((e) => e.textContent))).includes('Di luar target') &&
      /\d+%/.test(await p.textContent('.wlt tbody')),
  );
  const sub = await p.$$eval('#subnav button', (L) => L.map((b) => b.textContent));
  ok(
    'sub-tab Tugas: Kanban · Daftar · Riwayat · Beban kerja (tanpa Timeline)',
    sub.join('|') === 'Kanban|Daftar|Riwayat|Beban kerja',
    sub,
  );
  await buka(p, 'timeline');
  ok(
    'rute lama #timeline → Portofolio › Peta target',
    /#program$/.test(p.url()) &&
      (await p.$eval('#subnav [aria-pressed=true]', (e) => e.textContent)) === 'Peta target' &&
      !!(await p.$('.pmt')),
  );
  // Pengaturan grup: wajib target & urutan program (Manager)
  await buka(p, 'grup');
  ok(
    'Pengaturan grup: centang Wajib target per portofolio + ↑ ↓ urutan program',
    (await p.$$('[data-wajib]')).length === 7 && (await p.$$('[data-naik]')).length >= 35,
  );
  await p.click('.gti:first-child .pjlama > summary');
  const urut0 = await p.$$eval('.gti:first-child .pjlama .sgl .code', (L) => L.map((e) => e.textContent));
  await p.click('[data-turun="s11"]');
  await p.waitForTimeout(700);
  const urut1 = await p.$$eval('.gti:first-child .pjlama .sgl .code', (L) => L.map((e) => e.textContent));
  const db = (await sql("select id, urut from program where portofolio_id='g1' order by urut")).map((r) => r.id);
  ok(
    '↓ 1.J1 → urutan 1.J2, 1.J1, … tersimpan di database (1.0 Tanpa project tidak tampil, tetap paling atas)',
    urut0[0] === '1.J1' && urut1[0] === '1.J2' && urut1[1] === '1.J1' && db[1] === 's12' && db[2] === 's11',
    [urut1, db],
  );
  await p.click('[data-naik="s11"]');
  await p.waitForTimeout(500);
  await p.uncheck('[data-wajib="g2"]');
  await p.waitForTimeout(700);
  ok(
    'wajib target g2 dimatikan → tersimpan',
    (await sql("select wajib_target from portofolio where id='g2'"))[0].wajib_target === false,
  );
  await buka(p, 'program');
  ok(
    'Portofolio: portofolio tidak wajib tidak disebut di baris abu-abu',
    !/Bio-Charcoal/.test((await p.textContent('.pfk').catch(() => '')) || ''),
  );
  await sql("update portofolio set wajib_target=true where id='g2'");
  // Aturan & hak akses
  await buka(p, 'akses');
  v = await vt(p);
  ok(
    'Aturan: aturan target (Manager membuat; tercapai otomatis/manual; keputusan; dibawa; milestone ◆)',
    /Aturan target mingguan/.test(v) &&
      /Hanya Manager/.test(v) &&
      /Tercapai kapan saja/.test(v) &&
      /Keputusan akhir minggu/.test(v) &&
      /Lanjutkan ke minggu depan/.test(v) &&
      /◆ Milestone/.test(v) &&
      /Membuat, mengubah, dan menghapus target mingguan/.test(v),
  );
  await p.context().close();

  console.log('Ringkasan eksekutif (VP) + Perlu perhatian dibawa ≥ 3×');
  await sql('set session_replication_role = replica');
  await sql('update target_mingguan set kali_dibawa=3 where id=$1', [T.k12]);
  await sql('set session_replication_role = origin');
  p = await login('anita.puspitasari');
  await buka(p, 'strategis');
  const att2 = await p.$$eval('.att li', (L) => L.map((e) => e.innerText.replace(/\s+/g, ' ')));
  ok(
    'target dibawa 3× muncul paling atas',
    /^1\.J2\/M\d\d .*Dilanjutkan 3 kali/.test(att2.find((x) => /\/M\d\d/.test(x)) || ''),
    att2,
  );
  ok('VP: Penugasan dari Anda tetap di kolom kanan', /Penugasan dari Anda/.test(await vt(p)));
  ok('VP: tanpa RAG', !RAG.test(await vt(p)));
  await p.screenshot({ path: SHOT + '/r2_ringkasan_vp.png', fullPage: true });
  await p.context().close();
  p = await login('anita.puspitasari', { hp: true });
  await buka(p, 'strategis');
  ok(
    'HP: Ringkasan tanpa gulir samping, peta program bertumpuk',
    (await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)) &&
      (await p.$eval('.ppt-t thead', (e) => getComputedStyle(e).display)) === 'none',
  );
  await p.screenshot({ path: SHOT + '/r3_ringkasan_vp_hp.png', fullPage: true });
  await p.context().close();
  p = await login('akhmad.kunio', { hp: true });
  await buka(p, 'strategis');
  await p.screenshot({ path: SHOT + '/r4_ringkasan_manager_hp.png', fullPage: true });
  await p.context().close();

  console.log('Tab Tugas (anggota)');
  p = await login('isna');
  await buka(p, 'tugas');
  const kartu = await p.$$eval('.cd', (L) =>
    L.map((c) => {
      const cf = c.querySelector('.cf'),
        h = Math.max(...[...cf.children].map((e) => e.getBoundingClientRect().height));
      return {
        id: c.dataset.id,
        tg: c.querySelector('.ctg')?.textContent || '',
        satu: cf.getBoundingClientRect().height <= h + 4,
        ms: !!c.querySelector('.msk'),
      };
    }),
  );
  const tgDb = Object.fromEntries((await sql('select id, target_id from tugas')).map((r) => [r.id, r.target_id]));
  ok(
    'kartu: label kode target (mis. 1.2/M49) hanya pada tugas bertarget, tanpa ◆',
    kartu.every((k) => !!k.tg === !!tgDb[k.id]) &&
      kartu.some((k) => /^1\.J2\/M\d\d$/.test(k.tg)) &&
      kartu.every((k) => !k.ms),
    kartu.filter((k) => !!k.tg !== !!tgDb[k.id]),
  );
  ok(
    'kartu: label target di baris terakhir tanpa menambah baris',
    kartu.filter((k) => k.tg).every((k) => k.satu),
    kartu.filter((k) => k.tg && !k.satu),
  );
  const opt = await p.$$eval('#ttgt option', (L) => L.map((o) => o.textContent));
  ok(
    'dropdown Target: Semua · Target minggu ini · Tanpa target · daftar target minggu ini',
    opt[0] === 'Semua target' &&
      opt[1] === 'Target minggu ini' &&
      opt[2] === 'Tanpa target' &&
      opt.length === 3 + A.y &&
      opt.slice(3).every((x) => new RegExp('/' + mg + '(-\\d)? · ').test(x)),
    opt,
  );
  const n = async () => p.$$eval('.cd', (L) => L.length);
  await p.selectOption('#ttgt', 'none');
  await p.waitForTimeout(200);
  ok('saring Tanpa target → hanya kartu tanpa label', (await n()) > 0 && !(await p.$('.cd .ctg')));
  await p.selectOption('#ttgt', 'mi');
  await p.waitForTimeout(200);
  ok(
    'saring Target minggu ini → semua label /' + mg,
    (await p.$$eval('.cd .ctg', (L) =>
      L.every((e) => e.textContent.includes('/' + (e.textContent.match(/M\d\d/) || [''])[0])),
    )) && (await p.$$eval('.cd .ctg', (L) => L.map((e) => e.textContent))).every((x) => x.includes(mg)),
  );
  await p.selectOption('#ttgt', T.k12);
  await p.waitForTimeout(200);
  // anggota hanya melihat activity dengan PIC dirinya (spec dua-manager §3): 1.2 punya 2 activity, 1 milik Isna
  const nK12 = (await sql("select count(*)::int n from tugas t join pengguna u on u.id=t.pic_id where t.target_id=$1 and u.username='isna'", [T.k12]))[0].n;
  ok('saring satu target (1.2) → activity Isna di target itu (' + nK12 + ')', nK12 >= 1 && (await n()) === nK12);
  await p.screenshot({ path: SHOT + '/r5_tugas_anggota_saring.png' });
  await p.selectOption('#ttgt', '');
  await p.click('[data-sl=daftar]');
  await p.waitForTimeout(250);
  ok(
    'Daftar: kolom Target',
    (await p.$$eval('#tbody thead th', (L) => L.map((e) => e.textContent))).includes('Target'),
  );
  await p.check('#tkel');
  await p.waitForTimeout(250);
  const kel = await p.$$eval('tr.dkel', (L) => L.map((e) => e.innerText.replace(/\s+/g, ' ')));
  ok(
    'Daftar: kelompokkan per target, "Tanpa target" paling bawah',
    kel.length >= 5 && /^Tanpa target/.test(kel[kel.length - 1]) && kel.some((x) => /^1\.J2\/M\d\d TOR KKP/.test(x)),
    kel,
  );
  await p.screenshot({ path: SHOT + '/r6_tugas_daftar_per_target.png', fullPage: true });
  await p.uncheck('#tkel');
  await p.click('[data-sl=papan]');
  await buka(p, 'riwayat');
  ok(
    'Riwayat: kolom Target',
    (await p.$$eval('#rbody table thead th', (L) => L.map((e) => e.textContent))).includes('Target') &&
      /\d\.J?\d\/M\d\d/.test(await p.textContent('#rbody table')),
  );
  await buka(p, 'tugas');
  await p.screenshot({ path: SHOT + '/r7_tugas_anggota.png', fullPage: true });
  await p.context().close();
  p = await login('isna', { hp: true });
  await buka(p, 'tugas');
  ok(
    'HP: tab Tugas tanpa gulir samping halaman',
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
  );
  await p.screenshot({ path: SHOT + '/r8_tugas_anggota_hp.png', fullPage: true });
  await p.context().close();

  console.log('Kotak masuk: PIC target & tugas dipindah');
  p = await login('isna');
  await buka(p, 'kotak');
  let kt = await vt(p);
  ok(
    'PIC target: "Anda PIC target 1.2/M..: TOR KKP…" (target dibawa)',
    /Anda PIC target 1\.J2\/M\d\d: TOR KKP Hub Lamongan/.test(kt),
    kt.slice(0, 600),
  );
  await p.context().close();
  p = await login('tutuko');
  await buka(p, 'kotak');
  kt = await vt(p);
  ok(
    'PIC tugas yang dipindah karena target dibawa: info',
    /Rekonsiliasi volume PLTU Jeranjang.*activity dipindah ke 1\.J1\/M\d\d karena target 1\.J1\/M\d\d dilanjutkan/.test(kt),
    kt.slice(0, 800),
  );
  ok('PIC target tercapai (otomatis): info', /Target 1\.J5\/M\d\d tercapai otomatis/.test(kt));
  await p.context().close();

  console.log('Kotak masuk Manager dengan tanggal tiruan (Jumat / Senin)');
  const jumat = addD(MI, 4),
    seninDepan = addD(MI, 7),
    senin3 = addD(MI, 21);
  p = await login('akhmad.kunio', { waktu: jumat + 'T10:00:00+07:00' });
  await buka(p, 'kotak');
  kt = await vt(p);
  ok(
    `Jumat: "${A.p} target belum tercapai minggu ini"`,
    kt.includes(`${A.p} target belum tercapai minggu ini`) && kt.includes('Lanjutkan ke minggu depan atau tetapkan tidak tercapai.'),
    kt.slice(0, 600),
  );
  ok(
    'Jumat: tetap ada "target minggu lalu perlu diputuskan" (4.3 belum diputuskan)',
    /1 target minggu lalu perlu diputuskan/.test(kt),
  );
  await p.context().close();
  p = await login('akhmad.kunio', { waktu: seninDepan + 'T08:00:00+07:00' });
  await buka(p, 'kotak');
  kt = await vt(p);
  const perlu = (
    await sql('select count(*)::int n from target_mingguan where hasil is null and minggu < $1', [seninDepan])
  )[0].n;
  ok(
    `Senin: "${perlu} target minggu … perlu diputuskan" + "Lanjutkan atau tetapkan"`,
    new RegExp(`${perlu} target minggu (lalu|sebelumnya) perlu diputuskanLanjutkan atau tetapkan tidak tercapai`).test(kt),
    kt.slice(0, 600),
  );
  ok(
    'Senin: tanpa "Jumat" & tanpa "Belum ada target" (M+1 sudah punya target)',
    !/belum tercapai minggu ini/.test(kt) && !/Belum ada target minggu ini/.test(kt),
  );
  await p.click('[data-a=tgmg]');
  await p.waitForTimeout(400);
  ok(
    'klik → Portofolio pada minggu target yang perlu diputuskan',
    /#program$/.test(p.url()) && !!(await p.$('[data-tput]')),
  );
  await p.context().close();
  p = await login('akhmad.kunio', { waktu: senin3 + 'T08:00:00+07:00' });
  await buka(p, 'kotak');
  kt = await vt(p);
  ok(
    'Senin tanpa target: "Belum ada target M.. di portofolio yang wajib punya target"',
    /Belum ada target minggu iniM\d\d \(.+\) di portofolio yang wajib punya target\./.test(kt),
    kt.slice(0, 600),
  );
  ok(
    '… dan target lama tetap "perlu diputuskan" sampai diputuskan',
    /target minggu sebelumnya perlu diputuskan/.test(kt),
  );
  await p.context().close();
  p = await login('isna', { waktu: jumat + 'T10:00:00+07:00' });
  await buka(p, 'kotak');
  kt = await vt(p);
  ok(
    'anggota: tanpa butir keputusan target Manager',
    !/target belum tercapai minggu ini|perlu diputuskan|Belum ada target/.test(kt),
  );
  await p.context().close();

  console.log('Tanpa teks RAG di semua menu dan role (ID & EN)');
  const V = [
    'kotak',
    'catatan',
    'tugas',
    'riwayat',
    'tim',
    'agenda',
    'program',
    'strategis',
    'grup',
    'pengguna',
    'aktivitas',
    'akses',
  ];
  for (const lang of ['id', 'en'])
    for (const u of ['akhmad.kunio', 'sekretaris', 'isna', 'anita.puspitasari']) {
      p = await login(u, { lang });
      const ada = [];
      for (const x of V) {
        await buka(p, x);
        if (RAG.test(await p.textContent('body'))) ada.push(x);
      }
      ok(`${lang} ${u}: tanpa Delay/At risk/On track`, !ada.length, ada);
      await p.context().close();
    }

  console.log('Keadaan kosong (0 target, 0 tugas)');
  {
    const c = await pool.connect();
    try {
      await c.query('set session_replication_role = replica');
      await c.query('delete from tugas_riwayat');
      await c.query('delete from target_riwayat');
      await c.query('delete from tugas');
      await c.query('delete from target_mingguan');
      await c.query('set session_replication_role = origin');
    } finally {
      c.release();
    }
  }
  p = await login('anita.puspitasari');
  await buka(p, 'strategis');
  v = await vt(p);
  ok(
    'Ringkasan kosong tampil rapi',
    /^Target M\d\d: belum ada target · 0 activity open\.$/.test(await p.textContent('.headline')) &&
      /Tidak ada yang perlu perhatian\./.test(v) &&
      /Belum ada project dengan target minggu ini atau activity open\./.test(v),
    await p.textContent('.headline'),
  );
  ok('sidebar kosong: 0/0', /^Minggu ini M\d\d 0\/0 target tercapai/.test((await p.innerText('#idx')).replace(/\s+/g, ' ')));
  await p.context().close();

  ok('tanpa error JS', !errs.length, errs);
  console.log(`\n${pass} lulus, ${fail} gagal`);
  await browser.close();
  srv.kill();
  await pool.end();
  process.exit(fail ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
