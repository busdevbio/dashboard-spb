// Uji terima saringan tim (docs/spec-dua-manager-tim.md §3 & §4 Beban kerja; sesi 3) + tangkapan layar.
// Data: seed-mockup.js + seed-mockup-tugas.js, lalu tambahan dua tim (target Manager Pengbis, penugasan lintas tim,
// akun Sekretaris VP). HANYA lokal.
// Pakai: ./reset.sh && node ui-saring-tim.test.js [folder_tangkapan_layar]
const fs = require('fs');
const path = require('path');
const { chromium } = require(fs.existsSync('/opt/npm-tools/node_modules/playwright') ? '/opt/npm-tools/node_modules/playwright' : 'playwright');
const { Pool } = require('pg');
const { spawn } = require('child_process');
const { seed } = require('./seed-mockup');
const { seedTugas } = require('./seed-mockup-tugas');
const pool = new Pool({ host: 'localhost', user: 'postgres', password: 'pg', database: 'spb' });
const sql = async (q, p) => (await pool.query(q, p)).rows;
const SHOT = process.argv[2] || '';
if (SHOT) fs.mkdirSync(SHOT, { recursive: true });
let pass = 0, fail = 0;
const ok = (n, b, x) => { if (b) { pass++; console.log('  ✓', n); } else { fail++; console.log('  ✗', n, x === undefined ? '' : String(JSON.stringify(x)).slice(0, 500)); } };
const PORT = '8795', BASE = 'http://localhost:' + PORT;
async function rpc(uid, q, p) {
  const c = await pool.connect();
  try {
    await c.query('begin'); await c.query('set local role authenticated');
    await c.query("select set_config('request.jwt.claims',$1,true)", [JSON.stringify({ sub: uid, role: 'authenticated' })]);
    const r = await c.query(q, p); await c.query('commit'); return r.rows[0];
  } catch (e) { await c.query('rollback'); throw e; } finally { c.release(); }
}
(async () => {
  const { U } = await seed(pool);
  await seedTugas(pool);
  const { td, mi } = (await sql('select hari_ini()::text td, minggu_ini()::text mi'))[0];
  const add = (d, n) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  // Sekretaris VP (Super Admin tanpa eskalasi, tanpa tim)
  const sek = (await sql('insert into auth.users(email,raw_user_meta_data) values($1,$2) returning id', ['sekretaris@plnepi.co.id', { username: 'sekretaris', nama: 'Sari Wulandari' }]))[0].id;
  await sql("update pengguna set peran='superadmin',penerima_eskalasi=false,jabatan='Sekretaris VP',aktif=true,wajib_ganti_password=false where id=$1", [sek]);
  // target portofolio 4 dan 6 dipegang Manager Pengbis (data lokal; trigger dilewati)
  await sql('set session_replication_role = replica');
  await sql("update target_mingguan set manager_id=$1 where program_id like 's4%' or program_id like 's6%'", [U.mgr2]);
  await sql('set session_replication_role = origin');
  // penugasan: Rudi → Fikri (tim sendiri) & Isna (lintas tim), Akhmad → Fikri (lintas tim), Fikri inisiatif sendiri
  const T = async (uid, j, pic, p) =>
    (await rpc(uid, 'select * from tambah_tugas(p_judul=>$1,p_program_id=>$2,p_pic_id=>$3,p_mulai=>$4,p_tenggat=>$5)', [j, p, pic, add(td, -3), add(td, 6)])).id;
  await T(U.mgr2, 'Rekap pasokan kotoran sapi Pangalengan', U.fik, 's42');
  await T(U.mgr2, 'Draft HoA offtaker BioCNG', U.fik, 's43');
  await T(U.mgr2, 'Hitung LCOE cofiring PLTU Pacitan', U.isna, 's61');
  await T(U.mgr, 'Kompilasi data uji karbonisasi', U.fik, 's15');
  await T(U.fik, 'Rapikan arsip nota dinas November', U.fik, 's79');
  const nT = (await sql('select count(*)::int n from target_mingguan where minggu=$1', [mi]))[0].n,
    nTP = (await sql("select count(*)::int n from target_mingguan t join pengguna u on u.id=t.manager_id where minggu=$1 and u.tim_id='pengbis'", [mi]))[0].n;
  console.log(`Target minggu ini: ${nT} (Pengbis ${nTP})`);

  const srv = spawn('node', [__dirname + '/ui-server.js'], { stdio: 'ignore', env: { ...process.env, PORT } });
  await new Promise((r) => setTimeout(r, 800));
  const browser = await chromium.launch();
  const errs = [];
  const login = async (user, o = {}) => {
    const c = await browser.newContext({ viewport: o.hp ? { width: 390, height: 844 } : { width: 1440, height: 900 }, deviceScaleFactor: o.dsf || 1, locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
    if (o.gelap) await c.addInitScript(() => localStorage.setItem('spbTema', 'gelap'));
    const p = await c.newPage();
    p.on('pageerror', (e) => errs.push(user + ': ' + e.message));
    await p.goto(BASE + '/index.html');
    await p.fill('#lUser', user); await p.fill('#lPass', 'Rahasia123'); await p.click('#lBtn');
    await p.waitForURL(/dashboard\.html/); await p.waitForSelector('#app:not([hidden])');
    return p;
  };
  const buka = async (p, h) => { await p.evaluate((x) => (location.hash = x), h); await p.waitForTimeout(400); };
  const tim = (p, sel) => p.$$eval(sel + ' [data-tim]', (L) => L.map((b) => [b.dataset.tim, b.getAttribute('aria-pressed')]));
  const pilih = async (p, sel, v) => { await p.click(`${sel} [data-tim="${v}"]`); await p.waitForTimeout(300); };
  const aktif = async (p, sel) => (await tim(p, sel)).find((x) => x[1] === 'true')?.[0];
  const foto = async (p, n, full = true) => { if (!SHOT) return; await p.waitForTimeout(300); await p.screenshot({ path: path.join(SHOT, n + '.png'), fullPage: full }); };
  const sidebar = (p) => p.textContent('#idx').then((s) => s.replace(/\s+/g, ' ').trim());
  const picKartu = (p) => p.$$eval('#tbody .cd .who', (L) => [...new Set(L.map((e) => e.title))]);

  // ---- Manager Renstra ----
  console.log('Manager Renstra (akhmad.kunio)');
  let p = await login('akhmad.kunio');
  await buka(p, 'program');
  const sb0 = await sidebar(p);
  ok('Portofolio: saringan Semua / Renstra / Pengbis di kepala halaman, bawaan Semua', JSON.stringify(await tim(p, '#vact')) === JSON.stringify([['', 'true'], ['renstra', 'false'], ['pengbis', 'false']]), await tim(p, '#vact'));
  const kartuSemua = (await p.$$('.tgk')).length;
  ok('Semua: semua target minggu ini tampil, papan x/' + nT, kartuSemua === nT && new RegExp('/' + nT + '$').test((await p.textContent('.ppn .num')).trim()), [kartuSemua, await p.textContent('.ppn .num')]);
  await foto(p, '01-portofolio-semua-manager-renstra');
  await pilih(p, '#vact', 'pengbis');
  ok('Pengbis: hanya target dengan Manager penanggung jawab Rudi (' + nTP + ')', (await p.$$('.tgk')).length === nTP && new RegExp('/' + nTP + '$').test((await p.textContent('.ppn .num')).trim()));
  ok('sidebar tidak ikut saringan tim', (await sidebar(p)) === sb0, [sb0, await sidebar(p)]);
  await foto(p, '02-portofolio-pengbis');
  await pilih(p, '#vact', 'renstra');
  ok('Renstra: target Akhmad (' + (nT - nTP) + ')', (await p.$$('.tgk')).length === nT - nTP);
  ok('sidebar tetap sama (Renstra)', (await sidebar(p)) === sb0);
  await p.reload(); await p.waitForSelector('#app:not([hidden])'); await p.waitForTimeout(400);
  ok('pilihan saringan Portofolio disimpan per browser', (await aktif(p, '#vact')) === 'renstra');
  // Peta target
  await p.click('#subnav [data-pm="peta"]'); await p.waitForTimeout(400);
  const selR = (await p.$$('.pmc[data-cell]')).length;
  await pilih(p, '#vact', '');
  const selS = (await p.$$('.pmc[data-cell]')).length;
  await pilih(p, '#vact', 'pengbis');
  const selP = (await p.$$('.pmc[data-cell]')).length;
  ok('Peta target ikut saringan (Renstra + Pengbis = Semua)', selR + selP === selS && selR > 0 && selP > 0, [selR, selP, selS]);
  ok('sel Peta target tidak berubah (tanpa label tim/inisial)', (await p.$$eval('.pmc[data-cell]', (L) => L.every((e) => e.children.length <= 2 && !/Renstra|Pengbis/.test(e.textContent)))));
  await foto(p, '03-peta-target-pengbis');
  await pilih(p, '#vact', '');
  await p.click('#subnav [data-pm="minggu"]'); await p.waitForTimeout(300);
  // Activity
  await buka(p, 'tugas');
  ok('Activity: Manager Renstra bawaan Renstra, tanpa dropdown PIC', (await aktif(p, '#ttim')) === 'renstra' && !(await p.$('#tpic')));
  const picR = await picKartu(p);
  ok('Activity Renstra: hanya PIC tim Renstra', picR.length && picR.every((n) => ['Akhmad Kunio', 'Isna Rahmawati', 'Tutuko Prasetyo'].includes(n)), picR);
  ok('activity lintas tim dari Rudi ke Isna tampil di Renstra', /Hitung LCOE cofiring/.test(await p.textContent('#tbody')));
  await foto(p, '04-activity-manager-renstra');
  await pilih(p, '#ttim', 'pengbis');
  const picP = await picKartu(p);
  ok('Activity Pengbis: hanya PIC tim Pengbis', picP.length && picP.every((n) => ['Rudi Hartono', 'Fikri Hidayat'].includes(n)), picP);
  await pilih(p, '#ttim', '');
  const nSemua = (await p.$$('#tbody .cd')).length;
  await pilih(p, '#ttim', 'renstra');
  ok('sidebar tetap sama di tab Activity', (await sidebar(p)) === sb0);
  // Riwayat ikut saringan tim tab Activity
  await buka(p, 'riwayat');
  ok('Riwayat: saringan tim yang sama (Renstra), tanpa dropdown PIC', (await aktif(p, '#rtim')) === 'renstra' && !(await p.$('#rpic')));
  // Ringkasan eksekutif
  await buka(p, 'strategis');
  ok('Ringkasan: saringan tim bawaan Semua + panel Per tim', (await aktif(p, '#vact')) === '' && !!(await p.$('.rstim')));
  const perTim = await p.$$eval('.rstt tbody tr', (L) => L.map((r) => [...r.children].map((c) => c.textContent.trim()).join(" ")));
  ok('Per tim: baris Renstra & Pengbis (jumlah mentah)', perTim.some((x) => /^Renstra \d+ dari \d+/.test(x)) && perTim.some((x) => /^Pengbis \d+ dari \d+/.test(x)), perTim);
  const h0 = await p.textContent('.headline');
  await foto(p, '05-ringkasan-semua');
  await pilih(p, '#vact', 'pengbis');
  const h1 = await p.textContent('.headline');
  ok('Ringkasan Pengbis: kalimat utama diawali "Tim Pengbis", target ' + nTP, /^Tim Pengbis · Target M\d+: \d+ dari /.test(h1) && h1.includes(' dari ' + nTP + ' tercapai') && !(await p.$('.rstim')), h1);
  ok('Ringkasan Semua: target ' + nT, h0.includes(' dari ' + nT + ' tercapai'), h0);
  await foto(p, '06-ringkasan-pengbis');
  await pilih(p, '#vact', '');
  // Beban kerja
  await buka(p, 'tim');
  const lbl = await p.$$eval('.wlt tbody tr', (L) => L.map((r) => [r.querySelector('b').textContent, r.querySelector('.lbtim')?.textContent || '']));
  ok('Beban kerja: label tim di samping nama (semua anggota dari dua tim)', lbl.some((x) => x[0] === 'Fikri Hidayat' && x[1] === 'Pengbis') && lbl.some((x) => x[0] === 'Isna Rahmawati' && x[1] === 'Renstra'), lbl);
  const leg = await p.$$eval('.wleg span', (L) => L.map((e) => e.textContent));
  ok('legenda: Dari Akhmad (Manager Renstra) · Dari Rudi (Manager Pengbis) · VP / lainnya · Inisiatif sendiri', JSON.stringify(leg) === JSON.stringify(['Dari Akhmad (Manager Renstra)', 'Dari Rudi (Manager Pengbis)', 'Dari VP / lainnya', 'Inisiatif sendiri']), leg);
  const fikBar = await p.$$eval('.wlt tbody tr', (L) => { const r = L.find((x) => x.querySelector('b').textContent === 'Fikri Hidayat'); return [...r.querySelectorAll('.abm i')].map((i) => i.className); });
  ok('batang Fikri dipecah: dari Akhmad, dari Rudi, inisiatif sendiri', ['wm1', 'wm2', 'wms'].every((c) => fikBar.includes(c)), fikBar);
  await foto(p, '07-beban-kerja');
  await p.context().close();

  // ---- Manager Pengbis ----
  console.log('Manager Pengbis (rudi.hartono)');
  p = await login('rudi.hartono');
  await buka(p, 'tugas');
  ok('Activity: Manager Pengbis bawaan Pengbis', (await aktif(p, '#ttim')) === 'pengbis');
  await foto(p, '08-activity-manager-pengbis');
  await buka(p, 'program');
  ok('Portofolio: bawaan Semua juga untuk Manager Pengbis', (await aktif(p, '#vact')) === '');
  await p.context().close();

  // ---- Anggota ----
  console.log('Anggota (isna)');
  p = await login('isna');
  await buka(p, 'tugas');
  const picI = await picKartu(p);
  ok('Activity anggota: hanya activity dengan PIC dirinya, tanpa saringan tim', !(await p.$('#ttim:not([hidden]) [data-tim]')) && picI.length === 1 && picI[0] === 'Isna Rahmawati', picI);
  await foto(p, '09-activity-anggota');
  await buka(p, 'riwayat');
  ok('Riwayat anggota: tanpa saringan tim', !(await p.$('#rtim:not([hidden]) [data-tim]')));
  await buka(p, 'program');
  ok('Portofolio anggota: semua target + saringan tim (bawaan Semua)', (await p.$$('.tgk')).length === nT && (await aktif(p, '#vact')) === '');
  await p.context().close();

  // ---- VP ----
  console.log('VP (anita.puspitasari)');
  p = await login('anita.puspitasari');
  await buka(p, 'strategis');
  ok('Ringkasan VP: saringan bawaan Semua', (await aktif(p, '#vact')) === '');
  await buka(p, 'riwayat');
  ok('Riwayat VP: saringan tim bawaan Semua', (await aktif(p, '#rtim')) === '');
  await buka(p, 'tim');
  ok('Beban kerja VP: label tim tampil', (await p.$$('.lbtim')).length >= 4);
  await p.context().close();

  // ---- Sekretaris VP ----
  console.log('Sekretaris VP (sekretaris)');
  p = await login('sekretaris');
  await buka(p, 'tugas');
  ok('Activity Sekretaris VP: saringan bawaan Semua (semua activity)', (await aktif(p, '#ttim')) === '' && (await p.$$('#tbody .cd')).length === nSemua, [(await p.$$('#tbody .cd')).length, nSemua]);
  await foto(p, '10-activity-sekretaris');
  await p.context().close();

  // ---- tangkapan layar tema gelap 1440 px & HP 390 px ----
  if (SHOT) {
    for (const [o, sfx] of [[{ gelap: true }, 'gelap'], [{ hp: true, dsf: 2 }, 'hp'], [{ hp: true, dsf: 2, gelap: true }, 'hp-gelap']]) {
      p = await login('akhmad.kunio', o);
      for (const [h, n] of [['program', 'portofolio'], ['tugas', 'activity'], ['strategis', 'ringkasan'], ['tim', 'beban-kerja']]) {
        await buka(p, h);
        await foto(p, `${sfx}-${n}`);
      }
      // HP: lebar halaman tidak melebihi layar
      if (o.hp) {
        for (const h of ['program', 'tugas', 'strategis']) {
          await buka(p, h);
          const w = await p.evaluate(() => document.documentElement.scrollWidth);
          ok(`HP ${sfx} #${h}: tanpa scroll samping (${w} px)`, w <= 390, w);
        }
      }
      await p.context().close();
    }
  }
  ok('tanpa galat JavaScript', !errs.length, errs);
  await browser.close();
  srv.kill();
  await pool.end();
  console.log(`\n${pass} lulus, ${fail} gagal`);
  process.exit(fail ? 1 : 0);
})().catch(async (e) => { console.error(e); process.exit(1); });
