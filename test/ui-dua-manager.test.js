// Uji terima dua Manager dan dua tim (docs/spec-dua-manager-tim.md §2, §4; sesi 2): penerima butir Kotak masuk
// (review, eskalasi + tembusan, pengalihan PIC, info penugasan lintas tim, keputusan target, PIC tanpa tim),
// isian Tim di Pengaturan › Pengguna, Manager penanggung jawab di form & rincian target + tangkapan layar.
// Catatan: butir "pengecualian" (durasi > 7 hari, perpanjangan di luar toleransi) tidak ada lagi sejak
// penyederhanaan 01/12/2026, jadi tidak diuji.
// Pakai: ./reset.sh && node ui-dua-manager.test.js [folder_tangkapan_layar]
const fs = require('fs');
const { chromium } = require(fs.existsSync('/opt/npm-tools/node_modules/playwright') ? '/opt/npm-tools/node_modules/playwright' : 'playwright');
const { Pool } = require('pg');
const { spawn } = require('child_process');
const pool = new Pool({ host: 'localhost', user: 'postgres', password: 'pg', database: 'spb' });
const sql = async (q, p) => (await pool.query(q, p)).rows;
const SHOT = process.argv[2] || '/tmp';
let pass = 0, fail = 0;
const ok = (n, b, x) => { if (b) { pass++; console.log('  ✓', n); } else { fail++; console.log('  ✗', n, x === undefined ? '' : String(JSON.stringify(x)).slice(0, 500)); } };
const BASE = 'http://localhost:8794';
async function rpc(uid, q, p) {
  const c = await pool.connect();
  try {
    await c.query('begin'); await c.query('set local role authenticated');
    await c.query("select set_config('request.jwt.claims',$1,true)", [JSON.stringify({ sub: uid, role: 'authenticated' })]);
    const r = await c.query(q, p); await c.query('commit'); return r.rows[0];
  } catch (e) { await c.query('rollback'); throw e; } finally { c.release(); }
}
(async () => {
  const srv = spawn('node', [__dirname + '/ui-server.js'], { stdio: 'inherit', env: { ...process.env, PORT: '8794' } });
  await new Promise((r) => setTimeout(r, 800));
  const { td, mi } = (await sql('select hari_ini()::text td, minggu_ini()::text mi'))[0];
  const add = (d, n) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  const mk = async (u, nama, set, tim) => {
    const id = (await sql('insert into auth.users(email,raw_user_meta_data) values($1,$2) returning id', [u + '@plnepi.co.id', { username: u, nama }]))[0].id;
    await sql(`update pengguna set ${set},aktif=true,wajib_ganti_password=false,tim_id=$2 where id=$1`, [id, tim]);
    return id;
  };
  const U = {
    mgrR: await mk('akhmad.kunio', 'Akhmad Kunio', "peran='superadmin',penerima_eskalasi=true,jabatan='Manager Renstra Bio'", 'renstra'),
    mgrP: await mk('rudi.hartono', 'Rudi Hartono', "peran='superadmin',penerima_eskalasi=true,jabatan='Manager Pengbis Bio'", 'pengbis'),
    isna: await mk('isna', 'Isna Rahmawati', "peran='anggota',jabatan='Officer Renstra Bio'", 'renstra'),
    tut: await mk('tutuko', 'Tutuko Prasetyo', "peran='anggota',jabatan='Officer Renstra Bio'", 'renstra'),
    dimas: await mk('dimas', 'Dimas Aryo', "peran='anggota',jabatan='Officer Pengbis Bio'", 'pengbis'),
    baru: await mk('rina', 'Rina Anggraini', "peran='anggota',jabatan='Officer Bio'", null),
    vp: await mk('anita.puspitasari', 'Anita Puspitasari', "peran='pimpinan',jabatan='VP SPB Bio'", null),
    sek: await mk('fikri', 'Fikri Hidayat', "peran='superadmin',layanan=true,jabatan='Sekretaris VP'", null),
  };
  const T = async (uid, j, pic, o = {}) =>
    (await rpc(uid, 'select * from tambah_tugas(p_judul=>$1,p_program_id=>$2,p_pic_id=>$3,p_mulai=>$4,p_tenggat=>$5,p_target_id=>$6)',
      [j, o.p || 's18', pic, o.m || add(td, -10), o.t || add(td, 5), o.tg || null])).id;
  const tutup = (uid, id, c) => rpc(uid, "select tutup_tugas($1,'selesai',$2)", [id, c || 'Selesai, terkirim']);

  // --- skenario ---
  // 1. penugasan lintas tim: Manager Pengbis → Isna (Renstra), lalu ditutup → review ke Rudi (pemberi)
  const tLintas = await T(U.mgrP, 'Rekap pasokan sekam padi Jawa Barat', U.isna);
  const tLintasRev = await T(U.mgrP, 'Hitung LCOE cofiring PLTU Pacitan', U.isna);
  await tutup(U.isna, tLintasRev, 'LCOE dihitung, terlampir');
  // 2. inisiatif sendiri Isna → Manager tim asal (Akhmad)
  const tSendiri = await T(U.isna, 'Update risk register Q4 Renstra', U.isna);
  await tutup(U.isna, tSendiri, 'Risk register diperbarui');
  // 3. dari VP ke Dimas (Pengbis) → Manager tim asal Dimas (Rudi)
  const tVp = await T(U.vp, 'Bahan paparan Bio-H2 untuk Direksi', U.dimas, { p: 's61' });
  await tutup(U.dimas, tVp, 'Bahan paparan terkirim ke VP');
  // 4. PIC tanpa tim → semua Manager
  const tBaru = await T(U.baru, 'Notulen rapat koordinasi pemasok', U.baru, { p: 's16' });
  await tutup(U.baru, tBaru, 'Notulen terkirim');
  // 5. eskalasi: Akhmad → Dimas (Pengbis), lewat deadline 5 hari → Rudi; tembusan ke Akhmad
  const tEsk = await T(U.mgrR, 'Kajian harga keekonomian BioCNG', U.dimas, { p: 's11', m: add(td, -20), t: add(td, -5) });
  // 6. eskalasi kendala > 5 hari kerja: Tutuko inisiatif sendiri → Akhmad saja
  const tKd = await T(U.tut, 'Draft MoU offtaker biochar', U.tut, { p: 's13', m: add(td, -15), t: add(td, 10) });
  await rpc(U.tut, "select set_kendala($1,'Mitra belum mengirim draft term sheet')", [tKd]);
  await sql("update tugas set terkendala_sejak = now() - interval '14 days' where id=$1", [tKd]);
  // 7. pengalihan PIC: Dimas minta activity dari Akhmad dialihkan → Akhmad (pemberi) + Rudi (tim asal)
  const tAlih = await T(U.mgrR, 'Survei lokasi TUKS Sampit', U.dimas, { p: 's17' });
  await sql("insert into permintaan(jenis,tugas_id,diajukan_oleh,dari_pic,ke_pic,alasan) values('pic',$1,$2,$2,$3,'beban kerja penuh')", [tAlih, U.dimas, U.tut]);
  //    Tutuko minta activity inisiatifnya dialihkan → Akhmad saja
  const tAlih2 = await T(U.tut, 'Rekap data kandang ayam', U.tut, { p: 's18' });
  await sql("insert into permintaan(jenis,tugas_id,diajukan_oleh,dari_pic,ke_pic,alasan) values('pic',$1,$2,$2,$3,'data dipegang Isna')", [tAlih2, U.tut, U.isna]);
  // 8. target minggu lalu belum diputuskan, Manager penanggung jawab Rudi
  await sql("insert into target_mingguan(program_id,minggu,sasaran,selesai_bila,pic_id,dibuat_oleh,manager_id) values('s23',$1,'HoA pasokan cangkang PT BEST','HoA diparaf',$2,$3,$3)", [add(mi, -7), U.dimas, U.mgrP]);
  // target minggu ini: Manager penanggung jawab Akhmad, dibuat Rudi (untuk rincian target)
  const tgIni = (await rpc(U.mgrP, "select * from tambah_target(p_program_id=>'s12',p_minggu=>$1,p_sasaran=>'TOR KKP Hub Lamongan final',p_selesai_bila=>'TOR disetujui VP',p_pic_id=>$2,p_counterpart=>'EBTKE',p_lokasi=>'PLTU Suralaya',p_manager_id=>$3)", [mi, U.isna, U.mgrR])).id;
  await T(U.mgrR, 'Susun draft TOR KKP Hub Lamongan', U.isna, { p: 's12', m: mi, t: add(mi, 4), tg: tgIni });

  const browser = await chromium.launch(fs.existsSync('/usr/bin/google-chrome') ? { executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] } : {});
  const errs = [];
  const login = async (user, lang) => {
    const c = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
    const p = await c.newPage();
    p.on('pageerror', (e) => errs.push(user + ': ' + e.message));
    p.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|Failed to load resource/.test(m.text())) errs.push(user + ': ' + m.text()); });
    if (lang) await p.addInitScript((l) => localStorage.setItem('spbLang', l), lang);
    await p.goto(BASE + '/index.html'); await p.fill('#lUser', user); await p.fill('#lPass', 'Rahasia123'); await p.click('#lBtn');
    await p.waitForURL(/dashboard\.html/); await p.waitForSelector('#app:not([hidden])');
    return p;
  };
  const kotak = async (p) => {
    await p.goto(BASE + '/dashboard.html#kotak'); await p.waitForSelector('.kmg');
    return { act: await p.textContent('#view .kmp:nth-of-type(1)'), info: await p.textContent('#view .kmp:nth-of-type(2)').catch(() => '') };
  };
  const ada = (s, re) => re.test(s);

  console.log('Kotak masuk Manager Renstra (Akhmad)');
  let pR = await login('akhmad.kunio');
  let k = await kotak(pR);
  ok('review: activity inisiatif sendiri anggota Renstra (Isna) → Manager tim asal', ada(k.act, /Update risk register Q4 Renstra/));
  ok('review: activity yang diberikan Manager Pengbis TIDAK ke Akhmad', !ada(k.act, /Hitung LCOE cofiring/));
  ok('review: activity dari VP untuk anggota Pengbis TIDAK ke Akhmad', !ada(k.act, /Bahan paparan Bio-H2/));
  ok('review: PIC tanpa tim → semua Manager (Akhmad)', ada(k.act, /Notulen rapat koordinasi pemasok/));
  ok('eskalasi activity anggota Pengbis TIDAK ke Akhmad (pemberi)', !ada(k.act, /Kajian harga keekonomian BioCNG/));
  ok('tembusan eskalasi ke Akhmad (pemberi) di Info', ada(k.info, /Tembusan eskalasi: 1\.J1-1 Kajian harga keekonomian BioCNG[\s\S]*dieskalasi ke Rudi Hartono/), k.info.slice(0, 600));
  ok('eskalasi kendala > 5 hari kerja anggota Renstra (Tutuko) → Akhmad', ada(k.act, /Eskalasi, kendala \d+ hari kerja[\s\S]*Draft MoU offtaker biochar/));
  ok('pengalihan PIC: activity yang Akhmad berikan ke Dimas → Akhmad (pemberi)', ada(k.act, /Survei lokasi TUKS Sampit/));
  ok('pengalihan PIC: activity inisiatif Tutuko → Akhmad (tim asal)', ada(k.act, /Rekap data kandang ayam/));
  ok('info lintas tim: Manager Rudi Hartono memberi activity ke Isna (anggota Renstra)', ada(k.info, /Manager Rudi Hartono memberi activity ke Isna Rahmawati[\s\S]*Rekap pasokan sekam padi/), k.info.slice(0, 600));
  ok('keputusan target milik Manager Pengbis TIDAK ke Akhmad', !ada(k.act, /target minggu lalu perlu diputuskan/));
  await pR.screenshot({ path: SHOT + '/1_kotak_manager_renstra.png', fullPage: true });

  console.log('Kotak masuk Manager Pengbis (Rudi)');
  let pP = await login('rudi.hartono');
  k = await kotak(pP);
  ok('review: activity yang Rudi berikan ke anggota Renstra → Rudi (pemberi)', ada(k.act, /Hitung LCOE cofiring/));
  ok('review: activity dari VP untuk Dimas (Pengbis) → Rudi (tim asal PIC)', ada(k.act, /Bahan paparan Bio-H2/));
  ok('review: inisiatif anggota Renstra TIDAK ke Rudi', !ada(k.act, /Update risk register Q4 Renstra/));
  ok('review: PIC tanpa tim → semua Manager (Rudi)', ada(k.act, /Notulen rapat koordinasi pemasok/));
  ok('eskalasi lewat deadline activity Dimas → Rudi (tim asal PIC)', ada(k.act, /Eskalasi, lewat deadline 5 hari[\s\S]*Kajian harga keekonomian BioCNG/));
  ok('tanpa tembusan untuk Rudi (Rudi penerima eskalasi)', !ada(k.info, /dieskalasi ke/));
  ok('eskalasi anggota Renstra TIDAK ke Rudi', !ada(k.act, /Draft MoU offtaker biochar/));
  ok('pengalihan PIC activity Dimas → Rudi (tim asal PIC)', ada(k.act, /Survei lokasi TUKS Sampit/));
  ok('pengalihan PIC inisiatif Tutuko TIDAK ke Rudi', !ada(k.act, /Rekap data kandang ayam/));
  ok('info lintas tim: Rudi menerima penugasan Akhmad ke Dimas, bukan penugasannya sendiri', !ada(k.info, /Manager Rudi Hartono memberi activity/) && ada(k.info, /Manager Akhmad Kunio memberi activity ke Dimas Aryo/), k.info.slice(0, 500));
  ok('keputusan target minggu lalu → Rudi (Manager penanggung jawab)', ada(k.act, /1 target minggu lalu perlu diputuskan/));
  await pP.screenshot({ path: SHOT + '/2_kotak_manager_pengbis.png', fullPage: true });

  console.log('Kedua Manager tetap bisa memproses (hak global)');
  await pP.evaluate((id) => openReview(id, 'ok'), tSendiri); await pP.waitForSelector('#rF'); await pP.click('#rF [data-k=ok]'); await pP.waitForSelector('#rF', { state: 'detached' });
  ok('Rudi menilai activity inisiatif anggota Renstra lewat form (bukan dari Kotak masuk)', (await sql('select review from tugas where id=$1', [tSendiri]))[0].review === 'ok');

  console.log('Form & rincian target');
  await pP.goto(BASE + '/dashboard.html#program'); await pP.waitForSelector('.pfbar');
  await pP.evaluate(() => openTarget(null)); await pP.waitForSelector('#gtF');
  const opsi = await pP.$$eval('#gtMg option', (x) => x.map((o) => o.textContent));
  ok('form tambah target: Manager penanggung jawab berisi kedua Manager, bawaan pembuat', opsi.length === 2 && /Akhmad Kunio · Renstra/.test(opsi.join()) && /Rudi Hartono \(saya\) · Pengbis/.test(opsi.join()) && (await pP.inputValue('#gtMg')) === U.mgrP, opsi);
  await pP.selectOption('#gtPf', 'g2'); await pP.selectOption('#gtP', 's24');
  await pP.fill('#gtS', 'Term sheet offtaker biochar disepakati'); await pP.fill('#gtB', 'Term sheet diparaf kedua pihak');
  await pP.selectOption('#gtC', U.tut); await pP.selectOption('#gtMg', U.mgrR);
  await pP.locator('#mBox').screenshot({ path: SHOT + '/3_form_target.png' });
  await pP.click('#gtF button[type=submit]'); await pP.waitForSelector('#gtF', { state: 'detached' });
  const tb = (await sql("select * from v_target where sasaran = 'Term sheet offtaker biochar disepakati'"))[0];
  ok('target tersimpan dengan Manager penanggung jawab Akhmad (dibuat Rudi)', tb && tb.manager_id === U.mgrR && tb.dibuat_oleh === U.mgrP, tb && [tb.manager, tb.dibuat_oleh]);
  await pP.waitForFunction((id) => !!tgById(id), tb.id); await pP.evaluate((id) => openTarget(id), tb.id); await pP.waitForSelector('#gtF');
  ok('form ubah target: Rudi bukan penanggung jawab → isian terkunci + keterangan', (await pP.isDisabled('#gtMg')) && /hanya bisa dialihkan oleh Akhmad Kunio/.test(await pP.textContent('#gtF')));
  await pP.click('#gtF [data-close]');
  await pR.goto(BASE + '/dashboard.html#program'); await pR.reload(); await pR.waitForSelector('.pfbar');
  await pR.waitForFunction((id) => !!tgById(id), tb.id); await pR.evaluate((id) => openTarget(id), tb.id); await pR.waitForSelector('#gtF');
  ok('form ubah target: Akhmad (penanggung jawab) bisa mengalihkan', !(await pR.isDisabled('#gtMg')));
  await pR.selectOption('#gtMg', U.mgrP); await pR.click('#gtF button[type=submit]'); await pR.waitForSelector('#gtF', { state: 'detached' });
  ok('Manager penanggung jawab dialihkan ke Rudi lewat form', (await sql('select manager_id from target_mingguan where id=$1', [tb.id]))[0].manager_id === U.mgrP);
  await pR.evaluate((id) => openTargetRinci([id]), tgIni); await pR.waitForSelector('#tgR');
  const rinci = await pR.textContent('#tgR');
  ok('rincian target: baris Manager penanggung jawab', /Manager penanggung jawab: Akhmad Kunio · Renstra/.test(rinci), rinci.slice(0, 400));
  await pR.locator('#mBox').screenshot({ path: SHOT + '/4_rincian_target.png' });
  await pR.click('#tgR [data-close]');
  await pR.goto(BASE + '/dashboard.html#program'); await pR.waitForSelector('.pfbar');
  await pR.evaluate(() => { PF.mode = 'peta'; render(); }); await pR.waitForTimeout(300);
  ok('sel Peta target tanpa nama/inisial Manager', !/Akhmad|Rudi|Renstra|Pengbis/.test(await pR.textContent('#view').catch(() => '')));

  console.log('Pengaturan › Pengguna');
  await pR.goto(BASE + '/dashboard.html#pengguna'); await pR.waitForSelector('[data-v=pengguna]');
  const tbl = await pR.textContent('[data-v=pengguna]');
  ok('kolom Tim: Renstra / Pengbis / Tanpa tim', /Renstra/.test(tbl) && /Pengbis/.test(tbl) && /Tanpa tim/.test(tbl));
  await pR.screenshot({ path: SHOT + '/5_pengaturan_pengguna.png', fullPage: true });
  await pR.click(`[data-ed="${U.baru}"]`); await pR.waitForSelector('#uF');
  ok('form pengguna: isian Tim (Tanpa tim · Renstra · Pengbis)', (await pR.$$eval('#uT option', (x) => x.map((o) => o.textContent))).join() === 'Tanpa tim,Renstra,Pengbis' && (await pR.inputValue('#uT')) === '');
  await pR.selectOption('#uT', 'pengbis');
  await pR.locator('#mBox').screenshot({ path: SHOT + '/6_form_pengguna_tim.png' });
  await pR.click('#uF button[type=submit]'); await pR.waitForTimeout(1500);
  ok('tim tersimpan per kolom (pengguna.tim_id)', (await sql('select tim_id from pengguna where id=$1', [U.baru]))[0].tim_id === 'pengbis');
  pR = await login('akhmad.kunio');
  k = await kotak(pR);
  ok('setelah Rina masuk Pengbis: review activity-nya tidak lagi ke Akhmad', !ada(k.act, /Notulen rapat koordinasi pemasok/));
  await pR.goto(BASE + '/dashboard.html#pengguna'); await pR.waitForSelector('[data-v=pengguna]');
  await pR.click('[data-add]'); await pR.waitForSelector('#uF');
  await pR.fill('#uN', 'Bayu Saputra'); await pR.fill('#uU', 'bayu'); await pR.selectOption('#uT', 'renstra');
  await pR.click('#uF button[type=submit]'); await pR.waitForSelector('.pwbox', { timeout: 8000 }).catch(async () => console.log('DEBUG', await pR.textContent('#mBox')));
  ok('akun baru dengan Tim Renstra', (await sql("select tim_id from pengguna where username='bayu'"))[0]?.tim_id === 'renstra');
  await pR.click('#mBox [data-close]');

  console.log('Anggota & EN');
  const pI = await login('isna');
  k = await kotak(pI);
  ok('anggota: tidak ada butir Manager (lintas tim / tembusan)', !ada(k.info + k.act, /dieskalasi ke Rudi|Manager Rudi Hartono memberi activity/));
  const pe = await login('akhmad.kunio', 'en');
  await pe.goto(BASE + '/dashboard.html#kotak'); await pe.waitForSelector('.kmg');
  const en = await pe.textContent('#view');
  ok('EN: tembusan & lintas tim diterjemahkan', /Escalation copy: .*escalated to Rudi Hartono/.test(en) && /Manager Rudi Hartono assigned work to Isna Rahmawati/.test(en), en.slice(-900));
  await pe.goto(BASE + '/dashboard.html#akses'); await pe.waitForTimeout(500);
  ok('EN Aturan: Responsible Manager', /responsible Manager/i.test(await pe.textContent('#view')));
  await pR.goto(BASE + '/dashboard.html#akses'); await pR.waitForTimeout(500);
  const ak = await pR.textContent('#view');
  ok('Aturan & hak akses: Manager tim asal PIC, Manager penanggung jawab, kolom Tim', /Manager tim asal PIC/.test(ak) && /Manager penanggung jawab/.test(ak) && /Akhmad Kunio, Rudi Hartono|Rudi Hartono, Akhmad Kunio/.test(ak), [/Manager tim asal PIC/.test(ak), /Manager penanggung jawab/.test(ak), /Akhmad Kunio, Rudi Hartono|Rudi Hartono, Akhmad Kunio/.test(ak)]);
  await pR.goto(BASE + '/dashboard.html#panduan'); await pR.waitForTimeout(500);
  ok('Panduan: dua Manager & Tim', /Dua Manager: butir dikirim ke Manager yang dituju/.test(await pR.textContent('#view')));

  ok('tanpa galat JavaScript', errs.length === 0, errs);
  await browser.close(); srv.kill(); await pool.end();
  console.log(`\n${pass} lulus, ${fail} gagal`);
  process.exit(fail ? 1 : 0);
})().catch(async (e) => { console.error(e); try { require('child_process').execSync('pkill -f "ui-server.js"'); } catch (x) {} process.exit(1); });
