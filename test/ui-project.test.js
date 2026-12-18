// Uji terima Pengaturan project customer oriented (docs/spec-customer-oriented.md §6.1, langkah 2) + tangkapan layar.
// Data: seed-mockup.js + seed-mockup-tugas.js + seed-project.js (HANYA lokal).
// Pakai: ./reset.sh && node ui-project.test.js [folder_tangkapan_layar]
const fs = require('fs');
const path = require('path');
const { chromium } = require(fs.existsSync('/opt/npm-tools/node_modules/playwright') ? '/opt/npm-tools/node_modules/playwright' : 'playwright');
const { Pool } = require('pg');
const { spawn } = require('child_process');
const { seed } = require('./seed-mockup');
const { seedTugas } = require('./seed-mockup-tugas');
const { seedProject } = require('./seed-project');
const pool = new Pool({ host: 'localhost', user: 'postgres', password: 'pg', database: 'spb' });
const sql = async (q, p) => (await pool.query(q, p)).rows;
const SHOT = process.argv[2] || '';
if (SHOT) fs.mkdirSync(SHOT, { recursive: true });
let pass = 0, fail = 0;
const ok = (n, b, x) => { if (b) { pass++; console.log('  ✓', n); } else { fail++; console.log('  ✗', n, x === undefined ? '' : String(JSON.stringify(x)).slice(0, 500)); } };
const PORT = '8796', BASE = 'http://localhost:' + PORT;
(async () => {
  await seed(pool);
  await seedTugas(pool);
  await seedProject(pool);
  const { mi } = (await sql('select minggu_ini()::text mi'))[0];
  const add = (d, n) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  const srv = spawn('node', [__dirname + '/ui-server.js'], { stdio: 'ignore', env: { ...process.env, PORT } });
  await new Promise((r) => setTimeout(r, 800));
  const browser = await chromium.launch();
  const errs = [];
  const login = async (user, o = {}) => {
    const c = await browser.newContext({ viewport: o.hp ? { width: 390, height: 844 } : { width: 1280, height: 900 }, deviceScaleFactor: o.dsf || 1, locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
    if (o.gelap) await c.addInitScript(() => localStorage.setItem('spbTema', 'gelap'));
    const p = await c.newPage();
    p.on('pageerror', (e) => errs.push(user + ': ' + e.message));
    await p.goto(BASE + '/index.html');
    await p.fill('#lUser', user); await p.fill('#lPass', 'Rahasia123'); await p.click('#lBtn');
    await p.waitForURL(/dashboard\.html/); await p.waitForSelector('#app:not([hidden])');
    return p;
  };
  const buka = async (p, h) => { await p.evaluate((x) => (location.hash = x), h); await p.waitForTimeout(400); };
  const foto = async (p, n, full = true) => { if (!SHOT) return; await p.waitForTimeout(300); await p.screenshot({ path: path.join(SHOT, n + '.png'), fullPage: full }); };
  const teks = (p, s) => p.textContent(s).then((x) => x.replace(/\s+/g, ' ').trim());
  const tunggu = (p) => p.waitForTimeout(700);

  console.log('Manager (akhmad.kunio): Pengaturan');
  let p = await login('akhmad.kunio');
  await buka(p, 'grup');
  const tabs = await p.$$eval('#subnav button', (L) => L.map((b) => b.textContent.trim()));
  ok('tab Pengaturan: … Portofolio & project · Stakeholder · Lokasi · Template tahap …', tabs.join('|').includes('Portofolio & project|Stakeholder|Lokasi|Template tahap'), tabs);
  const g = await teks(p, '#view');
  ok('daftar project inisiatif per portofolio (1.1 Cofiring, 4.1 BioCNG, 6.1 Bio-H2)', /1\.1\s*Cofiring PLTU Suralaya/.test(g) && /4\.1\s*BioCNG Belawan/.test(g) && /6\.1\s*Bio-H2 PKC Cikampek/.test(g), g.slice(0, 400));
  ok('baris project: stakeholder utama +n · lokasi · PIC · template · tahap 0/6', /PT Pupuk Kujang Cikampek \+1 · Kawasan Cikampek · PIC Isna Rahmawati · Pengembangan fasilitas · tahap 0\/6/.test(g), g.match(/PT Pupuk[^·]*·[^·]*·[^·]*·[^·]*·[^·]*/)?.[0]);
  ok('N.0 Tanpa project tidak tampil, jenis pekerjaan lama dikelompokkan', !/Tanpa project/.test(g) && /Jenis pekerjaan lama \(dipetakan\) · 9/.test(g));
  await foto(p, 'grup-1280-terang');

  // ---- form tambah project ----
  console.log('Form tambah project');
  await p.click('[data-addsub="g6"]');
  await p.waitForSelector('#pjF');
  ok('portofolio terisi dari tombol + Project portofolio 6', (await p.inputValue('#pjPf')) === 'g6', await p.inputValue('#pjPf'));
  await p.fill('#pjN', 'BioCNG Pupuk Kujang');
  await p.selectOption('#pjP', { label: 'Tutuko Prasetyo' });
  await p.fill('#pjShQ', 'pkc');
  await tunggu(p);
  const saran = await p.$$eval('#pjShS .pjo', (L) => L.map((x) => x.textContent.replace(/\s+/g, ' ').trim()));
  ok('ketik "pkc": saran PT Pupuk Kujang Cikampek (alias) + tombol tambah baru', /PT Pupuk Kujang Cikampek/.test(saran[0] || '') && /\+ Tambah stakeholder baru "pkc"/.test(saran.at(-1)), saran);
  await p.fill('#pjShQ', 'Pupuk Kujang Cikampk');
  await tunggu(p);
  await p.click('#pjShS [data-pbaru]');
  await tunggu(p);
  const mr = await teks(p, '#nbshMr');
  ok('tambah baru "Pupuk Kujang Cikampk": kotak "Sudah ada stakeholder yang mirip" + Pakai ini', /Sudah ada stakeholder yang mirip/.test(mr) && /PT Pupuk Kujang Cikampek/.test(mr) && !!(await p.$('#nbshMr [data-pakai]')), mr);
  await foto(p, 'form-mirip-1280-terang', false);
  await p.click('#nbshMr [data-pakai]');
  await tunggu(p);
  ok('Pakai ini: stakeholder lama dipilih, isian baru ditutup', /Utama\s*PT Pupuk Kujang Cikampek/.test(await teks(p, '#pjShL')) && (await p.$eval('#pjShB', (e) => e.hidden)), await teks(p, '#pjShL'));
  // stakeholder kedua: baru (tanpa yang mirip)
  await p.fill('#pjShQ', 'Pemkab Karawang');
  await tunggu(p);
  await p.click('#pjShS [data-pbaru]');
  await tunggu(p);
  await p.selectOption('#nbshJ', 'pemerintah_regulator');
  await p.click('#nbshS');
  await tunggu(p);
  ok('stakeholder baru disimpan lewat RPC dan langsung dipilih', /Pemkab Karawang/.test(await teks(p, '#pjShL')) && (await sql("select count(*)::int n from stakeholder where nama='Pemkab Karawang'"))[0].n === 1, await teks(p, '#pjShL'));
  // jadikan utama
  await p.click('#pjShL [data-pnaik]');
  await tunggu(p);
  ok('↑ menjadikan Pemkab Karawang stakeholder utama', /^Utama\s*Pemkab Karawang/.test(await teks(p, '#pjShL')), await teks(p, '#pjShL'));
  // lokasi
  await p.fill('#pjLkQ', 'cikampek');
  await tunggu(p);
  await p.click('#pjLkS [data-ppilih]');
  await tunggu(p);
  ok('lokasi dipilih dari saran (Kawasan Cikampek)', /Kawasan Cikampek/.test(await teks(p, '#pjLkL')));
  // validasi
  await p.click('#pjF button[type=submit]');
  await tunggu(p);
  ok('template wajib dipilih', /Pilih template tahap/.test(await teks(p, '#pjM')), await teks(p, '#pjM'));
  await p.click('.tplc:has-text("Komersial")');
  await tunggu(p);
  const nTh = (await p.$$('#pjTh [data-rmg]')).length;
  ok('template Komersial: 8 tahap dengan isian minggu rencana', nTh === 8, nTh);
  await p.fill('#pjTh [data-rmg="u1"]', add(mi, 9));
  await p.fill('#pjTh [data-rmg="u3"]', add(mi, 30));
  await p.dispatchEvent('#pjTh [data-rmg="u3"]', 'change');
  await tunggu(p);
  await foto(p, 'form-tambah-1280-terang', false);
  await p.click('#pjF button[type=submit]');
  await p.waitForTimeout(1200);
  const pj = (await sql("select p.*, (select array_agg(s.nama order by ps.urutan) from program_stakeholder ps join stakeholder s on s.id=ps.stakeholder_id where ps.program_id=p.id) sh from program p where nama='BioCNG Pupuk Kujang'"))[0];
  ok('project tersimpan: 6.2, inisiatif, template komersial, PIC Tutuko', pj && pj.kode === '6.2' && pj.jenis === 'inisiatif' && pj.template_id === 'komersial', pj && [pj.kode, pj.jenis, pj.template_id]);
  ok('urutan stakeholder: Pemkab Karawang (utama), PT Pupuk Kujang Cikampek', pj && JSON.stringify(pj.sh) === JSON.stringify(['Pemkab Karawang', 'PT Pupuk Kujang Cikampek']), pj && pj.sh);
  const kk = pj ? await sql("select urutan_tahap u, minggu::text m from target_mingguan where program_id=$1 and jenis='kunci' order by 1", [pj.id]) : [];
  ok('8 target kunci; tahap 1 & 3 dijadwalkan (Senin minggunya), lainnya kosong', kk.length === 8 && kk[0].m === add(mi, 7) && kk[2].m === add(mi, 28) && kk.filter((x) => x.m).length === 2, kk);
  ok('menu lain tidak rusak oleh target kunci (Portofolio, Kotak masuk, Activity)', await (async () => { for (const h of ['program', 'kotak', 'tugas', 'strategis']) await buka(p, h); return !errs.length; })(), errs);

  // ---- ubah project ----
  console.log('Ubah project');
  await buka(p, 'grup');
  await p.click(`[data-pubah="${pj.id}"]`);
  await p.waitForSelector('#pjF');
  const rmg = await p.$$eval('#pjTh [data-rmg]', (L) => L.map((x) => x.value));
  ok('form ubah: 8 tahap dengan minggu rencana tersimpan (tahap 1 & 3)', rmg.length === 8 && rmg[0] === add(mi, 7) && rmg[2] === add(mi, 28) && !(await p.$('.tplc input:disabled')), rmg);
  await p.selectOption('#pjSt', 'ditunda');
  await p.click('#pjF button[type=submit]');
  await tunggu(p);
  ok('status ditunda tanpa alasan ditolak', /Alasan wajib/.test(await teks(p, '#pjM')), await teks(p, '#pjM'));
  await p.fill('#pjAl', 'Menunggu keputusan offtaker');
  await p.click('#pjF button[type=submit]');
  await p.waitForTimeout(1200);
  const pj2 = (await sql('select status, alasan_status from program where id=$1', [pj.id]))[0];
  ok('status & alasan tersimpan', pj2.status === 'ditunda' && pj2.alasan_status === 'Menunggu keputusan offtaker', pj2);
  ok('baris project ditunda tampil pudar', !!(await p.$(`.prj.pudar:has([data-pubah="${pj.id}"])`)));

  // ---- Stakeholder: mirip & gabung ----
  console.log('Stakeholder & Lokasi');
  await buka(p, 'stakeholder');
  const st = await teks(p, '#view');
  ok('pasangan mirip ditandai: PT Pupuk Kujang Cikampek ↔ Pupuk Kujang', /Mirip: Pupuk Kujang/.test(st) && /Mirip: PT Pupuk Kujang Cikampek/.test(st), st.slice(0, 600));
  await foto(p, 'stakeholder-1280-terang');
  await p.fill('#mQ', 'pln ip');
  await tunggu(p);
  ok('cari alias "pln ip" → PLN Indonesia Power', /PLN Indonesia Power/.test(await teks(p, '.mtbl tbody')) && (await p.$$('.mtbl tbody tr')).length === 1, await teks(p, '.mtbl tbody'));
  await p.fill('#mQ', '');
  await tunggu(p);
  await p.click('[data-mgabung]');
  await p.waitForSelector('#gbF');
  const pilihan = await p.$eval('[name=gbKe]:checked', (e) => e.closest('label').textContent);
  ok('Gabungkan: bawaan mempertahankan yang dipakai lebih banyak project', /Pertahankan PT Pupuk Kujang Cikampek/.test(pilihan), pilihan);
  await p.click('#gbF button[type=submit]');
  await p.waitForTimeout(1200);
  const gb = (await sql("select nama, digabung_ke is not null g, alias from stakeholder where nama in ('Pupuk Kujang','PT Pupuk Kujang Cikampek') order by nama"));
  ok('setelah gabung: Pupuk Kujang digabung, jadi alias PT Pupuk Kujang Cikampek', gb.find((x) => x.nama === 'Pupuk Kujang')?.g && gb.find((x) => x.nama === 'PT Pupuk Kujang Cikampek')?.alias.includes('Pupuk Kujang'), gb);
  ok('yang digabung tidak tampil lagi, tanda Mirip hilang', !/Mirip:/.test(await teks(p, '#view')) && !/^Pupuk Kujang/m.test(await p.$$eval('.mtbl .tb-nama', (L) => L.map((x) => x.textContent).join('\n'))));
  await p.click('.mtbl .tb-nama:has-text("PLN Indonesia Power")');
  await tunggu(p);
  ok('klik nama → daftar project terkait (3 project, stakeholder utama ditandai)', /Project \(3\)/.test(await teks(p, '.modal, #modal, [role=dialog]')) && /stakeholder utama/.test(await teks(p, '.modal, #modal, [role=dialog]')), await teks(p, '.modal, #modal, [role=dialog]').catch(() => ''));
  await p.keyboard.press('Escape');
  await buka(p, 'lokasi');
  ok('Lokasi: PLTU Suralaya ↔ PLTU Suralaya Unit 8 ditandai mirip', /Mirip: PLTU Suralaya Unit 8/.test(await teks(p, '#view')));
  await p.click('[data-mtambah]');
  await p.waitForSelector('#mF');
  await p.fill('#mfN', 'PLTGU Belawan Unit 2');
  await tunggu(p);
  ok('pop-up tambah lokasi: kotak mirip muncul saat mengetik', /Sudah ada lokasi yang mirip/.test(await teks(p, '#mfMr')) && /PLTGU Belawan/.test(await teks(p, '#mfMr')));
  await foto(p, 'lokasi-popup-1280-terang', false);
  await p.selectOption('#mfJ', 'pembangkit');
  await p.click('#mF button[type=submit]');
  await p.waitForTimeout(1000);
  ok('lokasi baru tersimpan (mirip tetap boleh disimpan)', (await sql("select count(*)::int n from lokasi where nama='PLTGU Belawan Unit 2'"))[0].n === 1);
  await foto(p, 'lokasi-1280-terang');

  // ---- Template tahap ----
  console.log('Template tahap');
  await buka(p, 'template');
  ok('label "Perlu disahkan Manager" sebelum disahkan', /Perlu disahkan Manager/.test(await teks(p, '#view')));
  await foto(p, 'template-1280-terang');
  const id5 = (await sql("select id from template_milestone where template_id='komersial' and urutan=5"))[0].id;
  await p.click(`[data-tubah="${id5}"]`);
  await p.waitForSelector('#thF');
  await p.fill('#thN', 'Kontrak jual beli ditandatangani');
  await p.click('#thF button[type=submit]');
  await p.waitForTimeout(1000);
  ok('Ubah tahap 5 Komersial tersimpan', (await sql('select nama from template_milestone where id=$1', [id5]))[0].nama === 'Kontrak jual beli ditandatangani');
  const id3 = (await sql("select id from template_milestone where template_id='komersial' and urutan=3"))[0].id;
  await p.click(`[data-tturun="${id3}"]`);
  await p.waitForTimeout(800);
  const ur = (await sql("select urutan from template_milestone where id=$1", [id3]))[0].urutan;
  ok('↓ memindah tahap 3 ke urutan 4', ur === 4, ur);
  await p.click('button:has-text("Sahkan template")');
  await p.waitForTimeout(1000);
  const sah = (await sql("select nilai from pengaturan where kunci='template_tahap_sah'"))[0];
  ok('Sahkan template: tersimpan di pengaturan, label "Disahkan …"', sah && /Disahkan Akhmad Kunio/.test(await teks(p, '#view')), sah);
  ok('tanpa error JavaScript (Manager)', !errs.length, errs);

  // ---- gelap & HP ----
  if (SHOT) {
    const pg = await login('akhmad.kunio', { gelap: true });
    for (const h of ['grup', 'stakeholder', 'template']) { await buka(pg, h); await foto(pg, h + '-1280-gelap'); }
    await buka(pg, 'grup'); await pg.click(`[data-pubah="${pj.id}"]`); await pg.waitForSelector('#pjF'); await foto(pg, 'form-ubah-1280-gelap', false);
  }
  for (const gelap of [false, true]) {
    const ph = await login('akhmad.kunio', { hp: true, gelap, dsf: SHOT ? 2 : 1 });
    const lebar = [];
    for (const h of ['grup', 'stakeholder', 'lokasi', 'template']) {
      await buka(ph, h);
      const w = await ph.evaluate(() => document.documentElement.scrollWidth);
      if (w > 390) lebar.push(h + ':' + w);
      await foto(ph, `${h}-390-${gelap ? 'gelap' : 'terang'}`);
    }
    await buka(ph, 'grup'); await ph.click('button:has-text("+ Project") >> nth=0'); await ph.waitForSelector('#pjF');
    await ph.click('.tplc:has-text("Komersial")'); await ph.waitForTimeout(300);
    const wf = await ph.evaluate(() => document.documentElement.scrollWidth);
    if (wf > 390) lebar.push('form:' + wf);
    await foto(ph, `form-tambah-390-${gelap ? 'gelap' : 'terang'}`, false);
    ok(`HP 390 px ${gelap ? 'gelap' : 'terang'}: tanpa scroll samping (4 tab + form)`, !lebar.length, lebar);
  }

  // ---- anggota ----
  console.log('Anggota (isna): hanya baca');
  const pa = await login('isna');
  await buka(pa, 'stakeholder');
  ok('anggota: Stakeholder tanpa + Tambah, Ubah, Gabungkan', !(await pa.$('[data-mtambah]')) && !(await pa.$('[data-mubah]')) && !(await pa.$('[data-mgabung]')));
  await buka(pa, 'grup');
  ok('anggota: Portofolio & project tanpa + Project dan Ubah project', !(await pa.$('button:has-text("+ Project")')) && !(await pa.$('[data-pubah]')));
  await buka(pa, 'template');
  ok('anggota: Template tahap tanpa Sahkan/Ubah', !(await pa.$('button:has-text("Sahkan")')) && !(await pa.$('.tpll button')));
  ok('tanpa error JavaScript', !errs.length, errs);

  await browser.close();
  srv.kill();
  await pool.end();
  console.log(`\n${pass} lulus, ${fail} gagal`);
  process.exit(fail ? 1 : 0);
})().catch(async (e) => { console.error(e); process.exit(1); });
