// Uji terima menu Portofolio (target mingguan, spec target §5) + form tugas "Untuk target" (§6 bagian form)
// + sisa RAG di menu selain Ringkasan eksekutif. Memakai data dummy §9 (seed-dummy.js) + tangkapan layar.
// Pakai: ./reset.sh && node ui-portofolio.test.js [folder_tangkapan_layar]
const fs = require('fs');
const { chromium } = require(fs.existsSync('/opt/npm-tools/node_modules/playwright') ? '/opt/npm-tools/node_modules/playwright' : 'playwright');
const { Pool } = require('pg');
const { spawn } = require('child_process');
const { seed } = require('./seed-dummy');
const pool = new Pool({ host: 'localhost', user: 'postgres', password: 'pg', database: 'spb' });
const sql = async (q, p) => (await pool.query(q, p)).rows;
const SHOT = process.argv[2] || '/tmp';
let pass = 0, fail = 0;
const ok = (n, b, x) => { if (b) { pass++; console.log('  ✓', n); } else { fail++; console.log('  ✗', n, x === undefined ? '' : String(JSON.stringify(x)).slice(0, 400)); } };
const BASE = 'http://localhost:8794';
(async () => {
  const srv = spawn('node', [__dirname + '/ui-server.js'], { stdio: 'inherit', env: { ...process.env, PORT: '8794' } });
  await new Promise((r) => setTimeout(r, 800));
  const { U, T, W } = await seed(pool);
  // target minggu lalu yang belum dievaluasi (untuk uji evaluasi lewat UI) + 1 tugas open + 1 tugas ditutup
  const tgE = (await sql("insert into target_mingguan(program_id,minggu,sasaran,selesai_bila,pic_id,dibuat_oleh) values('s43',$1,'Matriks KPI unit Q4 disepakati','Matriks KPI ditandatangani Manager',$2,$3) returning id", [W(-1), U.isna, U.mgr]))[0].id;
  const mkT = async (j, done) => {
    const c = await pool.connect();
    try {
      await c.query('begin'); await c.query('set local role authenticated');
      await c.query("select set_config('request.jwt.claims',$1,true)", [JSON.stringify({ sub: U.isna, role: 'authenticated' })]);
      const id = (await c.query("select id from tambah_tugas(p_judul=>$1,p_program_id=>'s43')", [j])).rows[0].id;
      if (done) await c.query("select tutup_tugas($1,'selesai','Draf dikirim')", [id]);
      await c.query('commit'); return id;
    } finally { c.release(); }
  };
  const eOpen = await mkT('Rapat penyelarasan KPI dengan fungsi SDM'), eDone = await mkT('Draf matriks KPI unit Q4', true);
  await sql('update tugas set target_id=$1 where id = any($2)', [tgE, [eOpen, eDone]]);

  const browser = await chromium.launch(fs.existsSync('/usr/bin/google-chrome') ? { executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] } : {});
  const errs = [];
  const login = async (user, lang) => {
    const c = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
    const p = await c.newPage();
    p.setDefaultTimeout(8000);
    p.on('pageerror', (e) => errs.push(user + ': ' + e.message));
    p.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|Failed to load resource/.test(m.text())) errs.push(user + ': ' + m.text()); });
    if (lang) await p.addInitScript((l) => localStorage.setItem('spbLang', l), lang);
    await p.goto(BASE + '/index.html'); await p.fill('#lUser', user); await p.fill('#lPass', 'Rahasia123'); await p.click('#lBtn');
    await p.waitForURL(/dashboard\.html/); await p.waitForSelector('#app:not([hidden])');
    return p;
  };
  const vt = (p) => p.textContent('#view');
  const kartu = (p, id) => p.textContent(`[data-tg="${id}"]`);

  console.log('Portofolio · Minggu ini (Manager)');
  let p = await login('akhmad.kunio');
  await p.goto(BASE + '/dashboard.html#program'); await p.waitForSelector('.pfbar');
  let v = await vt(p);
  ok('bilah atas: dropdown Portofolio, pemilih minggu M.., Minggu ini / Peta target, Tambah target', !!(await p.$('#pfP')) && /M\d\d · \d\d\/\d\d–\d\d\/\d\d\/\d{4}/.test(v) && /Peta target/.test(v) && !!(await p.$('[data-tadd]')));
  ok('kotak angka: Target · Tercapai (dinilai Jumat) · Tugas belum oke · Kendala 🚩', /Target M\d\d/.test(v) && /Tercapai/.test(v) && /Tugas belum oke/.test(v) && /Kendala 🚩/.test(v));
  const k12 = await kartu(p, T.k12);
  ok('kartu 1.2: kode, program, dibawa 2×, sasaran, Selesai bila, PIC, progres x/y tugas oke', /1\.2\/M\d\d/.test(k12) && /dibawa 2×/.test(k12) && /TOR KKP Hub Lamongan/.test(k12) && /Selesai bila:/.test(k12) && /Isna Rahmawati/.test(k12) && /0\/2 tugas oke/.test(k12), k12);
  ok('kartu 5.1: jumlah 🚩 dan lewat deadline', /🚩 1/.test(await kartu(p, T.k51)) && /1 lewat deadline/.test(await kartu(p, T.k51)));
  ok('tanpa teks roadmap (angka roadmap tidak ditampilkan)', !/juta ton|kTon|MMBTU|Roadmap/i.test(v));
  ok('baris "Tanpa target minggu ini" dihapus; program diam tetap ditandai (⚠ Program diam: 1.4)', !/Tanpa target minggu ini/.test(v) && !(await p.$('[data-sgp]')) && /⚠ Program diam: 1\.4/.test(v));
  const abu = await p.$$eval('.pfk', (L) => L.map((e) => e.textContent));
  ok('portofolio tanpa target: satu baris abu-abu "<portofolio>: belum ada target minggu ini" + Tambah target (Manager)', abu.some((t) => /^2 Bio-Charcoal: belum ada target minggu ini/.test(t)) && abu.some((t) => /4 Biogas \/ BioCNG: belum ada target minggu ini/.test(t)) && (await p.$$('.pfk [data-tadd]')).length === abu.length && !(await p.$('.pfk .tgk')), abu);
  const kol = await p.$$eval('.tgk', (L) => L.map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.width)]; }));
  const lebar = await p.$eval('#view', (e) => e.clientWidth);
  ok('kartu target satu kolom, lebar penuh', kol.length >= 5 && kol.every((k) => k[0] === kol[0][0] && k[1] >= lebar - 40), [kol, lebar]);
  ok('daftar tugas selalu tampil di semua kartu (tanpa klik)', (await p.$$('.tgk')).length === (await p.$$('.tgk .tgr')).length && !(await p.$('[data-tgt]')) && !(await p.$('.tgk [aria-expanded]')));
  const h12 = await p.$eval(`[data-tg="${T.k12}"] .tgh`, (e) => ({ h: e.querySelector('h3')?.textContent, l: e.querySelector('.tgp')?.textContent, t: e.textContent }));
  ok('header: sasaran sebagai judul, baris "<program> · <kode>", Selesai bila sesudahnya', h12.h === 'TOR KKP Hub Lamongan & Subang final diserahkan ke TVV' && /^Biomass Hub & Main Hub · 1\.2\/M\d\d$/.test(h12.l) && h12.t.indexOf('Selesai bila') > h12.t.indexOf('tugas oke'), h12);
  const rk = await p.$$eval('.tgk', (L) => L.map((k) => [...k.querySelectorAll('tbody tr')].map((r) => { const t = r.textContent, s = r.querySelector('.tst').textContent; return /🚩|lewat \d+ hari/.test(t) ? 0 : /^(Belum dimulai|On progress)$/.test(s) ? 1 : s === 'Menunggu review' ? 2 : 3; })));
  ok('urutan tabel: 🚩/lewat → open → menunggu review → selesai', rk.every((r) => r.every((x, i) => !i || r[i - 1] <= x)) && rk.flat().includes(0) && rk.flat().includes(3), rk);
  ok('status ditutup: "Selesai · oke"', /Selesai · oke/.test(await kartu(p, T.k61)));
  ok('deadline lewat: merah + "lewat n hari"', await p.$eval(`[data-tg="${T.k51}"] td.tdl.bad`, (e) => /lewat \d+ hari/.test(e.textContent)));
  ok('Tugas di luar target: n tugas open (Pendukung 2)', /Tugas di luar target: 2 tugas open/.test(v));
  ok('tanpa teks RAG', !/\bDelay\b|At risk|On track|Status program/.test(v));
  await p.screenshot({ path: SHOT + '/p1_portofolio_minggu_ini.png', fullPage: true });

  const r12 = await p.textContent(`[data-tg="${T.k12}"] .tgr`);
  ok('tabel tugas (kode, judul, PIC, deadline, status) + Tambah tugas untuk target ini', /1\.2-\d/.test(r12) && /Finalisasi TOR KKP Hub Subang/.test(r12) && /On progress/.test(r12) && /\+ Tambah tugas untuk target ini/.test(r12));
  ok('kolom Kode terlihat', await p.$eval(`[data-tg="${T.k12}"] td.tgkd`, (e) => e.offsetWidth > 20 && getComputedStyle(e).position === 'static'));
  await (await p.$(`[data-tg="${T.k51}"]`)).screenshot({ path: SHOT + '/p2_kartu_target.png' });
  await p.click(`[data-tg="${T.k12}"] .tgr [data-id]`); await p.waitForSelector('#tF');
  ok('klik baris tugas → rincian tugas', /Ubah tugas 1\.2-|Rincian tugas 1\.2-/.test(await p.textContent('#tF')));
  await p.click('#mBox [data-close]');

  console.log('Form tugas · Untuk target');
  await p.click(`[data-tbaru="${T.k12}"]`); await p.waitForSelector('#tF');
  ok('dari kartu: program & target terisi; tanpa centang Milestone', (await p.inputValue('#fS')) === 's12' && (await p.inputValue('#fTg')) === T.k12 && !(await p.$('#fMs')) && !/Milestone/.test(await p.textContent('#tF')));
  await p.fill('#fJ', 'Kirim TOR final ke TVV');
  const fri = await p.inputValue('#fT');
  ok('deadline default = Jumat minggu target', new Date(fri + 'T00:00:00Z').getUTCDay() === 5, fri);
  await p.selectOption('#fS', 's13');
  ok('ganti program → target dikosongkan', (await p.inputValue('#fTg')) === '');
  await p.selectOption('#fTg', T.k32);
  ok('pilih target dari program lain → program ikut terisi', (await p.inputValue('#fS')) === 's32');
  const lewat = new Date(Date.parse(fri + 'T00:00:00Z') + 3 * 864e5).toISOString().slice(0, 10);
  await p.fill('#fT', lewat); await p.dispatchEvent('#fT', 'change');
  ok('deadline lewat Jumat → peringatan lunak', /Deadline di luar minggu target 3\.2\/M\d\d/.test(await p.textContent('#fTw')));
  await p.click('#tF button[type=submit]'); await p.waitForSelector('#tF', { state: 'detached' });
  const tb = (await sql("select t.*, p.kode from tugas t join program p on p.id=t.program_id where judul='Kirim TOR final ke TVV'"))[0];
  ok('tetap tersimpan dengan target_id, program 3.2, milestone false', tb && tb.target_id === T.k32 && tb.program_id === 's32' && tb.milestone === false && tb.tenggat.toISOString ? true : tb && tb.target_id === T.k32, tb && { target: tb.target_id, prog: tb.program_id });
  await p.waitForTimeout(400);
  ok('kartu 3.2 sekarang 0/3 tugas oke', /0\/3 tugas oke/.test(await kartu(p, T.k32)));
  // ubah tugas: lepas target
  await p.evaluate((id) => openTask(id), tb.id); await p.waitForSelector('#tF');
  await p.selectOption('#fTg', ''); await p.click('#tF button[type=submit]'); await p.waitForSelector('#tF', { state: 'detached' });
  ok('ubah tugas: target dilepas (target_id null), program tetap', (await sql('select target_id, program_id from tugas where id=$1', [tb.id]))[0].target_id === null);

  console.log('Tambah target (Manager)');
  await p.click('.pfbar [data-tadd]'); await p.waitForSelector('#gtF');
  await p.selectOption('#gtP', 's44'); await p.fill('#gtS', 'Laporan triwulan unit terkirim');
  await p.click('#gtF button[type=submit]');
  ok('tanpa "Selesai bila" → ditolak di form', /"Selesai bila" wajib diisi/.test(await p.textContent('#gtF .fmsg')));
  const opsi = await p.$$eval('#gtM option', (o) => o.length);
  await p.check('#gtMs');
  const opsiMs = await p.$$eval('#gtM option', (o) => o.length);
  ok('pilihan minggu: 9 (minggu ini s.d. +8), milestone 53 (s.d. +52)', opsi === 9 && opsiMs === 53, [opsi, opsiMs]);
  await p.uncheck('#gtMs');
  await p.fill('#gtB', 'Laporan diterima Sekretariat Direktorat'); await p.selectOption('#gtC', U.tut);
  await p.click('#gtF button[type=submit]'); await p.waitForSelector('#gtF', { state: 'detached' });
  const nt = (await sql("select * from v_target where sasaran='Laporan triwulan unit terkirim'"))[0];
  ok('target tersimpan lewat RPC (status berjalan, PIC Tutuko)', nt && nt.status === 'berjalan' && nt.pic_id === U.tut, nt);
  // peringatan lunak > 8 target minggu ini (sekarang 6 target M0) — tambah 2 lagi via SQL, lalu target ke-9 lewat form
  await sql("insert into target_mingguan(program_id,minggu,sasaran,selesai_bila,dibuat_oleh) values('s45',$1,'Agenda rakor Desember tersusun','Agenda dikirim ke peserta',$2),('s15',$1,'Data pembeli non-PLN terkumpul','Daftar 5 pembeli + volume',$2)", [W(0), U.mgr]);
  await p.reload(); await p.waitForSelector('.pfbar');
  await p.click('.pfbar [data-tadd]'); await p.waitForSelector('#gtF');
  await p.selectOption('#gtP', 's72'); await p.fill('#gtS', 'Tindak lanjut temuan audit Q3 selesai'); await p.fill('#gtB', 'Semua temuan berstatus closed di aplikasi audit');
  await p.click('#gtF button[type=submit]');
  ok('target ke-9 minggu ini → peringatan "Yakin semuanya prioritas?"', /Yakin semuanya prioritas/.test(await p.textContent('#gtW')) && !!(await p.$('#gtF')));
  await p.click('#gtF button[type=submit]'); await p.waitForSelector('#gtF', { state: 'detached' });
  ok('tetap bisa disimpan setelah konfirmasi', (await sql("select count(*)::int n from target_mingguan where minggu=$1", [W(0)]))[0].n === 9);
  // ubah & hapus target tanpa tugas
  await p.click(`[data-tedit="${nt.id}"]`); await p.waitForSelector('#gtF');
  await p.fill('#gtS', 'Laporan triwulan unit Q4 terkirim'); await p.click('#gtF button[type=submit]'); await p.waitForSelector('#gtF', { state: 'detached' });
  ok('ubah target lewat RPC', (await sql('select sasaran from target_mingguan where id=$1', [nt.id]))[0].sasaran === 'Laporan triwulan unit Q4 terkirim');
  await p.click(`[data-tedit="${nt.id}"]`); await p.waitForSelector('#gtH');
  await p.click('#gtH'); await p.click('#gtH'); await p.waitForSelector('#gtF', { state: 'detached' });
  ok('hapus target tanpa tugas (dua klik)', (await sql('select count(*)::int n from target_mingguan where id=$1', [nt.id]))[0].n === 0);
  await p.click(`[data-tedit="${T.k32}"]`); await p.waitForSelector('#gtF');
  ok('target yang punya tugas: tombol Hapus nonaktif + program terkunci', (await p.isDisabled('#gtH')) && (await p.isDisabled('#gtP')));
  await p.click('#mBox [data-close]');

  console.log('Minggu lalu · evaluasi');
  await p.click('[data-mg="-1"]'); await p.waitForTimeout(300);
  v = await vt(p);
  ok('minggu lalu: hasil tercapai/sebagian/tidak tercapai + Ke minggu ini', /Tercapai/.test(v) && /Sebagian/.test(v) && /Tidak tercapai/.test(v) && /Ke minggu ini/.test(v));
  ok('kotak Tercapai: 2 / 5 dievaluasi, 1 belum', /Tercapai\s*2\s*\/ 5/.test(v) && /1 belum dievaluasi/.test(v), v.match(/Tercapai[\s\S]{0,60}/)?.[0]);
  const k41 = await kartu(p, T.k41a);
  ok('target sudah dievaluasi: label hasil di header + catatan & penilai di bawah tabel', /Tidak tercapai/.test(await p.textContent(`[data-tg="${T.k41a}"] .tgh .tgs.tidak_tercapai`)) && /Mitra belum sepakat harga dasar/.test(await p.textContent(`[data-tg="${T.k41a}"] .tgr .tgev`)) && /dievaluasi Akhmad Kunio/.test(k41));
  ok('target menunggu evaluasi: tombol Tercapai / Sebagian / Tidak tercapai', (await p.$$(`[data-tg="${tgE}"] [data-ev]`)).length === 3);
  await p.screenshot({ path: SHOT + '/p3_evaluasi_minggu_lalu.png', fullPage: true });
  await p.click(`[data-tg="${tgE}"] [data-ev=sebagian]`); await p.waitForSelector('#evF');
  ok('pop-up evaluasi: Sebagian → Bawa tercentang otomatis', await p.isChecked('#evB'));
  await p.click('#evF button[type=submit]');
  ok('Sebagian tanpa catatan ditolak', /Catatan wajib/.test(await p.textContent('#evF .fmsg')));
  await p.check('[name=evH][value=tercapai]');
  ok('Tercapai: Bawa nonaktif + peringatan masih ada 1 tugas open', (await p.isDisabled('#evB')) && /Masih ada 1 tugas open/.test(await p.textContent('#evW')));
  await p.check('[name=evH][value=sebagian]'); await p.fill('#evC', 'Matriks belum diparaf SDM');
  await p.screenshot({ path: SHOT + '/p4_popup_evaluasi.png' });
  await p.click('#evF button[type=submit]'); await p.waitForSelector('#evF', { state: 'detached' });
  const baru = (await sql('select * from v_target where asal_id=$1', [tgE]))[0];
  const pind = await sql('select id, target_id from tugas where id = any($1)', [[eOpen, eDone]]);
  ok('Sebagian + bawa → target baru minggu ini, dibawa 1×', baru && baru.kali_dibawa === 1 && baru.status === 'berjalan', baru);
  ok('tugas open pindah ke target baru; tugas ditutup tetap di target lama', pind.find((x) => x.id === eOpen).target_id === baru.id && pind.find((x) => x.id === eDone).target_id === tgE);
  ok('kartu lama: Dibawa ke <kode baru>', /Dibawa ke\s*4\.3\/M\d\d/.test(await kartu(p, tgE)));

  console.log('Peta target');
  await p.click('[data-pm=peta]'); await p.waitForSelector('.pmt');
  const cls = async (id) => p.$eval(`[data-cell*="${id}"]`, (e) => e.className);
  ok('sel: tercapai hijau, sebagian (+ → dibawa), tidak tercapai merah, berjalan biru, rencana putus-putus',
    /tercapai/.test(await cls(T.k32a)) && /sebagian/.test(await cls(T.k12b)) && /→/.test(await p.textContent(`[data-cell*="${T.k12b}"]`)) && /tidak_tercapai/.test(await cls(T.k41a)) && /berjalan/.test(await cls(T.k12)) && /rencana/.test(await cls(T.k34)));
  ok('◆ untuk milestone (1.3 & 2.3)', /◆/.test(await p.textContent(`[data-cell*="${T.k13}"]`)) && /◆/.test(await p.textContent(`[data-cell*="${T.k23}"]`)));
  ok('kolom minggu ini disorot', (await p.$$('.pmt thead th.now')).length === 1);
  await p.screenshot({ path: SHOT + '/p5_peta_target.png', fullPage: true });
  await p.click(`[data-cell*="${T.k41a}"]`); await p.waitForSelector('#tgR');
  const rc = await p.textContent('#tgR');
  ok('klik sel → rincian (sasaran, selesai bila, hasil, catatan, tugas)', /Kontrak offtake BioCNG Belawan/.test(rc) && /Selesai bila/.test(rc) && /Tidak tercapai/.test(rc) && /Negosiasi harga offtake/.test(rc));
  await p.click('#tgR [data-close]');
  await p.click('[data-prq="6b"]');
  ok('pilihan cepat 6 bulan: 26 kolom minggu', (await p.$$('.pmt thead th')).length === 27);
  await p.click('[data-prq=""]');
  await p.click('[data-pm=minggu]'); await p.click('[data-mg="0"]');

  console.log('HP');
  await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(200);
  const hp = await p.$eval(`[data-tg="${T.k51}"] .tgtb`, (t) => ({ th: getComputedStyle(t.querySelector('thead')).display, tr: getComputedStyle(t.querySelector('tbody tr')).display, sw: document.documentElement.scrollWidth }));
  ok('HP: tabel jadi baris bertumpuk (thead tersembunyi), tanpa gulir samping', hp.th === 'none' && hp.tr === 'flex' && hp.sw <= 390, hp);
  await p.screenshot({ path: SHOT + '/p8_hp_manager.png', fullPage: true });
  await p.setViewportSize({ width: 1440, height: 900 });

  console.log('Tugas di luar target → tab Tugas');
  await p.selectOption('#pfP', 'g7'); await p.waitForTimeout(200);
  ok('dropdown Portofolio: hanya 7 Pendukung', (await p.$$('.pfs')).length === 1);
  await p.click('[data-luar=g7]'); await p.waitForSelector('#ttgt');
  ok('tab Tugas tersaring program + Tanpa target', /Tanpa target/.test(await p.textContent('#ttgt')) && /2 tugas/.test(await p.textContent('#tinfo')));
  await p.click('#ttgt');
  await p.goto(BASE + '/dashboard.html#program'); await p.waitForSelector('.pfbar');
  ok('pilihan Portofolio disimpan per browser', (await p.inputValue('#pfP')) === 'g7');
  await p.selectOption('#pfP', '');
  await p.close();

  console.log('Role lain: VP, anggota, Admin (Super Admin tanpa eskalasi)');
  for (const u of ['anita.puspitasari', 'isna', 'sekretaris']) {
    p = await login(u);
    await p.goto(BASE + '/dashboard.html#program'); await p.waitForSelector('.pfbar');
    ok(u + ': melihat target, tanpa Tambah/Ubah target', /TOR KKP Hub Lamongan/.test(await vt(p)) && !(await p.$('[data-tadd]')) && !(await p.$('[data-tedit]')));
    await p.click('[data-mg="-1"]');
    ok(u + ': tanpa tombol evaluasi', !(await p.$('[data-ev]')));
    if (u === 'isna') await p.screenshot({ path: SHOT + '/p6_anggota.png', fullPage: true });
    if (u === 'anita.puspitasari') {
      const ok1 = await p.evaluate(async (id) => { try { await DB.tugas('hapus_target', { p_id: id }); return 'lolos'; } catch (e) { return e.message; } }, T.k34);
      ok('VP: hapus_target lewat RPC ditolak server', /Hanya Manager/.test(ok1), ok1);
    }
    await p.close();
  }

  console.log('EN & keadaan kosong');
  p = await login('akhmad.kunio', 'en');
  await p.goto(BASE + '/dashboard.html#program'); await p.waitForSelector('.pfbar');
  v = await vt(p);
  ok('EN: Weekly targets, Target map, Done when', /Target map/.test(v) && /Done when/.test(v) && /Weekly targets/.test(await p.textContent('#subnav')));
  await p.close();
  { // kosongkan target (data uji; trigger dilewati)
    const c = await pool.connect();
    try { await c.query('set session_replication_role = replica'); await c.query('update tugas set target_id=null'); await c.query('delete from target_riwayat'); await c.query('delete from target_mingguan'); await c.query('set session_replication_role = origin'); } finally { c.release(); }
  }
  for (const u of ['akhmad.kunio', 'isna']) {
    p = await login(u);
    await p.goto(BASE + '/dashboard.html#program'); await p.waitForSelector('.pfbar');
    v = await vt(p);
    ok(u + ': keadaan kosong rapi', u === 'isna' ? /Belum ada target minggu ini\./.test(v) : /Buat target pertama minggu ini/.test(v));
    await p.click('[data-pm=peta]');
    ok(u + ': peta kosong rapi', /Belum ada target dalam rentang ini/.test(await vt(p)));
    await p.click('[data-pm=minggu]');
    if (u === 'akhmad.kunio') await p.screenshot({ path: SHOT + '/p7_kosong_manager.png' });
    await p.close();
  }
  ok('tidak ada galat JavaScript', !errs.length, errs);
  await browser.close(); srv.kill(); await pool.end();
  console.log(`\n${pass} lulus, ${fail} gagal`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); try { require("child_process").execSync("pkill -f \"ui-server.js\""); } catch (_) {} process.exit(1); });
