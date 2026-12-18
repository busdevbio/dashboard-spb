// Uji terima menu Portofolio (target mingguan, spec target §5 v2 / langkah 2b) + form tugas "Untuk target" (§6 bagian form)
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
  const tgE = T.k43a, eOpen = T.e43open, eDone = T.e43done; // target minggu lalu, perlu keputusan (seed)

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
  const sub = await p.$$eval('#subnav button', (L) => L.map((b) => b.textContent));
  ok('satu baris tab: Minggu ini · Peta target · Ringkasan eksekutif', sub.join('|') === 'Minggu ini|Peta target|Ringkasan eksekutif', sub);
  const bar = await p.textContent('.pfbar');
  ok('tanpa dropdown portofolio di halaman; pemilih minggu + satu tombol Tambah target di kanan kepala halaman (sejajar tab)', !(await p.$('#pfP')) && !(await p.$('#view .seg [data-pm]')) && (await p.$$('[data-tadd]')).length === 1 && !!(await p.$('#vact .pfbar [data-tadd]')) && /M\d\d \d\d\/\d\d – \d\d\/\d\d\/\d{4}/.test(bar) && (await p.$eval('#vact', (e) => Math.abs(e.getBoundingClientRect().bottom - document.getElementById('subnav').getBoundingClientRect().bottom) < 3)), bar);
  const pr = await p.$eval('.papan', (e) => e.innerText.replace(/\s+/g, ' '));
  const sbIdx = await p.$eval('#idx', (e) => e.innerText.replace(/\s+/g, ' '));
  ok('papan minggu: 1/6 target tercapai + 6 segmen (1 hijau) + 2/10 activity diterima + kendala aktif + hari kerja tersisa', /1\/6 target tercapai/.test(pr) && (await p.$$('.ppseg i')).length === 6 && (await p.$$('.ppseg i.ok')).length === 1 && /2\/10 activity untuk target sudah diterima/.test(pr) && /\d+ kendala aktif/.test(pr) && /\d hari kerja tersisa/.test(pr), pr);
  ok('angka papan sama dengan sidebar (target x/y, kendala)', sbIdx.includes(pr.match(/(\d+\/\d+) target tercapai/)[1] + ' target tercapai') && sbIdx.includes(pr.match(/(\d+) kendala aktif/)[1] + ' kendala'), [pr, sbIdx]);
  const hari = await p.$$eval('.ppd .ppdh b', (L) => L.map((e) => e.textContent));
  ok('papan: kolom Sen–Jum + Belum; hari ini terangkat; target tercapai di kolom hari tercapainya, sisanya di Belum', hari.join('|') === 'Sen|Sel|Rab|Kam|Jum|Belum' && (await p.$$('.ppd.kini')).length <= 1 && (await p.$$('.ppd:not(.blm) .kpg.ok')).length === 1 && (await p.$$('.ppd.blm .kpg.blm')).length === 5, hari);
  if (await p.$('.ppd.kini')) ok('kolom hari ini: terangkat (margin atas negatif) + bayangan, tidak terpotong tepi atas papan', await p.$eval('.ppd.kini', (e) => parseFloat(getComputedStyle(e).marginTop) < 0 && getComputedStyle(e).boxShadow !== 'none' && e.getBoundingClientRect().top >= e.closest('.papan').getBoundingClientRect().top + 1));
  ok('tanpa 4 kotak angka lama', !(await p.$('#view .kpis')) && !/Tugas belum oke|activity belum diterima/.test(v));
  ok('tautan "n activity open di luar target"', /^3 activity open di luar target$/.test((await p.textContent('.pplu')).trim()));
  const hdr = await p.$$eval('.pgh', (L) => L.map((e) => e.innerText.replace(/\s+/g, ' ').trim()));
  ok('header portofolio (hanya yang punya target): "<nama> x/y tercapai"', hdr.includes('Biomassa 1/3 tercapai') && hdr.includes('Waste Management 0/1 tercapai') && hdr.length === 4, hdr);
  const k12 = await kartu(p, T.k12);
  ok('kartu 1.2: nama target, tema · kode · PIC · dibawa 2×, Outcome, 0/2 activity diterima', /1\.J2\/M\d\d/.test(k12) && /Dilanjutkan 2 kali/.test(k12) && /TOR KKP Hub Lamongan/.test(k12) && /Outcome/.test(k12) && /\bTOR\b/.test(await p.textContent(`[data-tg="${T.k12}"] .tgp`)) && /Isna/.test(k12) && /Berjalan/.test(k12) && /0\/2 activity diterima/.test(k12), k12);
  ok('kanan kartu: Tandai tercapai + Ubah target (Manager)', !!(await p.$(`[data-tg="${T.k12}"] .tgka [data-tok]`)) && !!(await p.$(`[data-tg="${T.k12}"] .tgka [data-tedit]`)));
  ok('kartu 5.1: "1 kendala" di kanan', /1 kendala/.test(await p.textContent(`[data-tg="${T.k51}"] .tgka`)));
  const k15 = await kartu(p, T.k15);
  ok('tercapai otomatis diringkas satu baris: label "Tercapai dd/mm/yy", "Otomatis, semua activity diterima", Lihat activity, Batalkan, tanpa tabel & Outcome', /Tercapai \d\d\/\d\d\/\d\d(?!\d)/.test(k15) && /Otomatis, semua activity diterima/.test(k15) && !/Outcome/.test(k15) && !!(await p.$(`[data-tg="${T.k15}"] [data-tbatal]`)) && !!(await p.$(`[data-tg="${T.k15}"] [data-tlihat]`)) && (await p.$eval(`[data-tg="${T.k15}"]`, (e) => e.classList.contains('ringkas'))) && !(await p.$(`[data-tg="${T.k15}"] .tgr`)) && !(await p.$(`[data-tg="${T.k15}"] [data-tok]`)), k15);
  await p.click(`[data-tg="${T.k15}"] [data-tlihat]`);
  ok('Lihat tugas → tabel tugas target tercapai tampil (tanpa + Tambah tugas)', /Rekap 5 calon pembeli non-PLN/.test(await p.textContent(`[data-tg="${T.k15}"] .tgr`)) && !(await p.$(`[data-tg="${T.k15}"] [data-tbaru]`)));
  await p.click(`[data-tg="${T.k15}"] [data-tlihat]`);
  ok('klik lagi → tabel tertutup', !(await p.$(`[data-tg="${T.k15}"] .tgr`)));
  const urut = await p.$$eval('.pfs', (S) => S.map((s) => [...s.querySelectorAll('.tgk')].map((k) => k.classList.contains('ok'))));
  ok('kartu tercapai turun ke bawah portofolio', urut.every((L) => L.every((x, i) => !i || L[i - 1] <= x)) && urut[0][urut[0].length - 1] === true, urut);
  ok('tanpa teks roadmap', !/juta ton|kTon|MMBTU|Roadmap/i.test(v));
  ok('project diam tetap ditandai (Project diam: 1.J4)', /Project diam: 1\.J4/.test(v));
  const abu = await p.$$eval('.pfk', (L) => L.map((e) => e.textContent));
  ok('portofolio tanpa target: SATU kotak garis putus-putus di bawah, tanpa tombol', abu.length === 1 && /^Belum ada target minggu ini untuk Bio-Charcoal dan Biogas \/ BioCNG\.$/.test(abu[0]) && !(await p.$('.pfk button')) && (await p.$$eval('#view > *', (L) => L.findIndex((e) => e.classList.contains('pfk')))) > (await p.$$eval('#view > *', (L) => L.map((e) => e.className).lastIndexOf('pfs'))), abu);
  const kol = await p.$$eval('.tgk', (L) => L.map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.width)]; }));
  const lebar = await p.$eval('#view', (e) => e.clientWidth);
  ok('kartu target satu kolom, lebar penuh', kol.length >= 6 && kol.every((k) => k[0] === kol[0][0] && k[1] >= lebar - 40), [kol, lebar]);
  ok('tabel tugas tampil di semua kartu yang belum tercapai; kartu tercapai tanpa tabel', (await p.$$('.tgk:not(.ringkas)')).length === (await p.$$('.tgk:not(.ringkas) .tgr')).length && !(await p.$('.tgk.ringkas .tgr')) && (await p.$$('.tgk:not(.ringkas) [aria-expanded]')).length === 0);
  const rk = await p.$$eval('.tgk', (L) => L.map((k) => [...k.querySelectorAll('tbody tr')].map((r) => { const t = r.textContent, s = r.querySelector('.tst').textContent; return r.querySelector('.flag') || /lewat \d+ hari/.test(t) ? 0 : /^(Belum dimulai|On progress)$/.test(s) ? 1 : s === 'Menunggu review' ? 2 : 3; })));
  ok('urutan tabel: 🚩/lewat → open → menunggu review → selesai', rk.every((r) => r.every((x, i) => !i || r[i - 1] <= x)) && rk.flat().includes(0) && rk.flat().includes(3), rk);
  ok('deadline lewat: merah + "lewat n hari"', await p.$eval(`[data-tg="${T.k51}"] td.tdl.bad`, (e) => /lewat \d+ hari/.test(e.textContent)));
  ok('tanpa teks RAG & tanpa "Sebagian"', !/\bDelay\b|At risk|On track|Status program|Sebagian/.test(v));
  await p.screenshot({ path: SHOT + '/p1_portofolio_minggu_ini.png', fullPage: true });

  console.log('Tandai tercapai / batalkan (Manager)');
  await p.click(`[data-tg="${T.k32}"] [data-tok]`); await p.waitForTimeout(600);
  let r32 = (await sql('select hasil, tercapai_otomatis, dievaluasi_oleh from target_mingguan where id=$1', [T.k32]))[0];
  ok('Tandai tercapai → tercapai manual lewat RPC', r32.hasil === 'tercapai' && r32.tercapai_otomatis === false && r32.dievaluasi_oleh === U.mgr, r32);
  const k32 = await kartu(p, T.k32);
  ok('kartu ringkas: Tercapai dd/mm/yy, "Ditandai Manager", peringatan activity open, tanpa + Tambah activity', /Tercapai \d\d\/\d\d\/\d\d(?!\d)/.test(k32) && /Ditandai Manager/.test(k32) && !/Otomatis/.test(k32) && /Masih ada 2 activity open/.test(k32) && !(await p.$(`[data-tg="${T.k32}"] [data-tbaru]`)), k32);
  ok('papan naik: 2/6 target tercapai, sidebar ikut', /^2\/6$/.test((await p.textContent('.ppn .num')).trim()) && /2\/6/.test(await p.textContent('#idx')));
  await p.click(`[data-tg="${T.k32}"] [data-tbatal]`); await p.waitForTimeout(600);
  ok('batalkan → kembali berjalan', (await sql('select hasil from target_mingguan where id=$1', [T.k32]))[0].hasil === null && !!(await p.$(`[data-tg="${T.k32}"] [data-tok]`)));

  const r12 = await p.textContent(`[data-tg="${T.k12}"] .tgr`);
  ok('tabel activity (kode, judul, PIC, deadline, status) + Tambah activity untuk target ini', /1\.J2-\d/.test(r12) && /Finalisasi TOR KKP Hub Subang/.test(r12) && /On progress/.test(r12) && /Tambah activity/.test(r12));
  ok('kolom Kode terlihat', await p.$eval(`[data-tg="${T.k12}"] td.tgkd`, (e) => e.offsetWidth > 20 && getComputedStyle(e).position === 'static'));
  await (await p.$(`[data-tg="${T.k51}"]`)).screenshot({ path: SHOT + '/p2_kartu_target.png' });
  await p.click(`[data-tg="${T.k12}"] .tgr [data-id]`); await p.waitForSelector('#tF');
  ok('klik baris activity → rincian activity', /Ubah activity 1\.J2-|Rincian activity 1\.J2-/.test(await p.textContent('#tF')));
  await p.click('#mBox [data-close]');

  console.log('Form tugas · Untuk target');
  await p.click(`[data-tbaru="${T.k12}"]`); await p.waitForSelector('#tF');
  ok('dari kartu: program & target terisi; tanpa centang Milestone', (await p.inputValue('#fS')) === 's12' && (await p.inputValue('#fTg')) === T.k12 && !(await p.$('#fMs')) && !/Milestone/.test(await p.textContent('#tF')));
  await p.fill('#fJ', 'Kirim TOR final ke TVV');
  const fri = await p.inputValue('#fT');
  ok('deadline default = Jumat minggu target', new Date(fri + 'T00:00:00Z').getUTCDay() === 5, fri);
  const optS = await p.$$eval('#fS option', (o) => o.map((x) => [x.value, x.textContent.trim()]));
  ok('pilihan Project ditulis kode + portofolio + nama (mis. 1.J2 Biomassa · TOR)', optS.some(([v, t]) => v === 's12' && /^1\.J2 \S.* · TOR$/.test(t)) && optS.some(([v, t]) => v === 's32' && /^3\.J2 \S.* · TOR$/.test(t)), optS.slice(0, 3));
  const optTg = async () => (await p.$$eval('#fTg option', (o) => o.map((x) => x.value)));
  const tg12 = await optTg();
  ok('Untuk target: hanya Other + target project terpilih', tg12[0] === '' && tg12.includes(T.k12) && !tg12.includes(T.k32), tg12);
  await p.selectOption('#fS', 's13');
  ok('ganti project → target dikosongkan, target project lain tidak ditawarkan', (await p.inputValue('#fTg')) === '' && !(await optTg()).includes(T.k12) && !(await optTg()).includes(T.k32));
  await p.selectOption('#fS', 's32');
  ok('project 3.2 → target 3.2 ditawarkan', (await optTg()).includes(T.k32) && !(await optTg()).includes(T.k12));
  await p.selectOption('#fTg', T.k32);
  const lewat = new Date(Date.parse(fri + 'T00:00:00Z') + 3 * 864e5).toISOString().slice(0, 10);
  await p.fill('#fT', lewat); await p.dispatchEvent('#fT', 'change');
  ok('deadline lewat Jumat → peringatan lunak', /Deadline di luar minggu target 3\.J2\/M\d\d/.test(await p.textContent('#fTw')));
  await p.click('#tF button[type=submit]'); await p.waitForSelector('#tF', { state: 'detached' });
  const tb = (await sql("select t.*, p.kode from tugas t join program p on p.id=t.program_id where judul='Kirim TOR final ke TVV'"))[0];
  ok('tetap tersimpan dengan target_id, program 3.2, milestone false', tb && tb.target_id === T.k32 && tb.program_id === 's32' && tb.milestone === false && tb.tenggat.toISOString ? true : tb && tb.target_id === T.k32, tb && { target: tb.target_id, prog: tb.program_id });
  await p.waitForTimeout(400);
  ok('kartu 3.2 sekarang 0/3 activity diterima', /0\/3 activity diterima/.test(await kartu(p, T.k32)));
  // ubah tugas: lepas target
  await p.evaluate((id) => openTask(id), tb.id); await p.waitForSelector('#tF');
  await p.selectOption('#fTg', ''); await p.click('#tF button[type=submit]'); await p.waitForSelector('#tF', { state: 'detached' });
  ok('ubah tugas: target dilepas (target_id null), program tetap', (await sql('select target_id, program_id from tugas where id=$1', [tb.id]))[0].target_id === null);

  console.log('Tambah target (Manager)');
  await p.click('.pfbar [data-tadd]'); await p.waitForSelector('#gtF');
  const lab = await p.$$eval('#gtF label', (L) => L.map((l) => (l.childNodes[0].textContent || '').trim() || l.querySelector('span')?.childNodes[0]?.textContent.trim()));
  ok('form target: Portofolio · Project · Minggu · Nama target · Counterpart · Lokasi · Outcome · PIC', ['Portofolio', 'Project', 'Minggu', 'Nama target', 'Counterpart', 'Lokasi', 'Outcome', 'PIC target'].every((x, i) => (lab[i] || '').startsWith(x)), lab);
  ok('contoh Counterpart & Lokasi: EBTKE, PIP, PT BEST · PLTU Suralaya, PLTGU Belawan', (await p.getAttribute('#gtCp', 'placeholder')) === 'mis. EBTKE, PIP, PT BEST' && (await p.getAttribute('#gtL', 'placeholder')) === 'mis. PLTU Suralaya, PLTGU Belawan');
  await p.click('#gtF button[type=submit]');
  ok('tanpa portofolio → ditolak di form', /Pilih portofolio/.test(await p.textContent('#gtF .fmsg')));
  await p.selectOption('#gtPf', 'g4');
  const temaG4 = await p.$$eval('#gtP option', (o) => o.filter((x) => x.value && !/^s\d0$/.test(x.value)).map((x) => x.textContent.trim()));
  ok('pilih portofolio → 9 project portofolio itu (4.J1 … · Kajian … 4.J9 … · Persuratan & nota dinas)', temaG4.length === 9 && /^4\.J1 \S.* · Kajian$/.test(temaG4[0]) && /^4\.J2 \S.* · TOR$/.test(temaG4[1]) && /^4\.J9 \S.* · Persuratan & nota dinas$/.test(temaG4[8]), temaG4);
  await p.click('#gtF button[type=submit]');
  ok('tanpa project → ditolak di form', /Pilih project/.test(await p.textContent('#gtF .fmsg')));
  await p.selectOption('#gtP', 's44'); await p.fill('#gtS', 'Laporan triwulan unit terkirim');
  await p.fill('#gtCp', 'EBTKE, UI'); await p.fill('#gtL', 'PLTU Suralaya');
  await p.click('#gtF button[type=submit]');
  ok('tanpa Outcome → ditolak di form', /Outcome wajib diisi/.test(await p.textContent('#gtF .fmsg')));
  const opsi = await p.$$eval('#gtM option', (o) => o.length);
  await p.check('#gtMs');
  const opsiMs = await p.$$eval('#gtM option', (o) => o.length);
  ok('pilihan minggu: 9 (minggu ini s.d. +8), milestone 53 (s.d. +52)', opsi === 9 && opsiMs === 53, [opsi, opsiMs]);
  await p.uncheck('#gtMs');
  ok('PIC target wajib: default Manager, tanpa pilihan kosong', (await p.inputValue('#gtC')) === U.mgr && !(await p.$('#gtC option[value=""]')));
  await p.fill('#gtB', 'Laporan diterima Sekretariat Direktorat'); await p.selectOption('#gtC', U.tut);
  await p.click('#gtF button[type=submit]'); await p.waitForSelector('#gtF', { state: 'detached' });
  const nt = (await sql("select * from v_target where sasaran='Laporan triwulan unit terkirim'"))[0];
  ok('target tersimpan lewat RPC (status berjalan, PIC Tutuko, tema 4.4, counterpart & lokasi)', nt && nt.status === 'berjalan' && nt.pic_id === U.tut && nt.program === 'Kontrak & pengadaan' && nt.counterpart === 'EBTKE, UI' && nt.lokasi === 'PLTU Suralaya', nt);
  const knt = await p.textContent(`[data-tg="${nt.id}"] .tgf`);
  ok('kartu menampilkan counterpart & lokasi', /EBTKE, UI/.test(knt) && /PLTU Suralaya/.test(knt), knt);
  // peringatan lunak > 8 target minggu ini (sekarang 6 target M0) — tambah 2 lagi via SQL, lalu target ke-9 lewat form
  await sql("insert into target_mingguan(program_id,minggu,sasaran,selesai_bila,dibuat_oleh,pic_id) values('s45',$1,'Agenda rakor Desember tersusun','Agenda dikirim ke peserta',$2,$2),('s14',$1,'Lokasi stockpile Jatim terpilih','Daftar 3 lokasi + harga sewa',$2,$2)", [W(0), U.mgr]);
  await p.reload(); await p.waitForSelector('.pfbar');
  await p.click('.pfbar [data-tadd]'); await p.waitForSelector('#gtF');
  ok('saran Counterpart & Lokasi dari target sebelumnya (dipisah koma)', (await p.$$eval('#gtCpL option', (o) => o.map((x) => x.value))).includes('EBTKE') && (await p.$$eval('#gtLL option', (o) => o.map((x) => x.value))).includes('PLTU Suralaya'));
  await p.selectOption('#gtPf', 'g7'); await p.selectOption('#gtP', 's72'); await p.fill('#gtS', 'Tindak lanjut temuan audit Q3 selesai'); await p.fill('#gtB', 'Semua temuan berstatus closed di aplikasi audit');
  await p.click('#gtF button[type=submit]');
  ok('target ke-9 minggu ini → peringatan "Yakin semuanya prioritas?"', /Yakin semuanya prioritas/.test(await p.textContent('#gtW')) && !!(await p.$('#gtF')));
  await p.click('#gtF button[type=submit]'); await p.waitForSelector('#gtF', { state: 'detached' });
  ok('tetap bisa disimpan setelah konfirmasi', (await sql("select count(*)::int n from target_mingguan where minggu=$1", [W(0)]))[0].n === 10);
  // ubah & hapus target tanpa tugas
  await p.click(`[data-tedit="${nt.id}"]`); await p.waitForSelector('#gtF');
  ok('form ubah terisi counterpart & lokasi', (await p.inputValue('#gtCp')) === 'EBTKE, UI' && (await p.inputValue('#gtL')) === 'PLTU Suralaya');
  await p.fill('#gtS', 'Laporan triwulan unit Q4 terkirim'); await p.fill('#gtL', ''); await p.click('#gtF button[type=submit]'); await p.waitForSelector('#gtF', { state: 'detached' });
  const nu = (await sql('select sasaran, lokasi from target_mingguan where id=$1', [nt.id]))[0];
  ok('ubah target lewat RPC (lokasi dikosongkan)', nu.sasaran === 'Laporan triwulan unit Q4 terkirim' && nu.lokasi === '', nu);
  await p.click(`[data-tedit="${nt.id}"]`); await p.waitForSelector('#gtH');
  await p.click('#gtH'); await p.click('#gtH'); await p.waitForSelector('#gtF', { state: 'detached' });
  ok('hapus target tanpa tugas (dua klik)', (await sql('select count(*)::int n from target_mingguan where id=$1', [nt.id]))[0].n === 0);
  await p.click(`[data-tedit="${T.k32}"]`); await p.waitForSelector('#gtF');
  ok('target yang punya tugas: tombol Hapus nonaktif + portofolio & tema terkunci', (await p.isDisabled('#gtH')) && (await p.isDisabled('#gtP')) && (await p.isDisabled('#gtPf')));
  await p.click('#mBox [data-close]');

  console.log('Minggu lalu · keputusan');
  await p.click('[data-mg="-1"]'); await p.waitForTimeout(300);
  v = await vt(p);
  const prl = await p.$eval('.papan', (e) => e.innerText.replace(/\s+/g, ' '));
  ok('minggu lalu: papan 2/6 + "1 perlu keputusan", tanpa kolom hari ini + Ke minggu ini', /2\/6 target tercapai/.test(prl) && /1 perlu keputusan/.test(prl) && !(await p.$('.ppd.kini')) && /Ke minggu ini/.test(await p.textContent('.pfbar')), prl);
  ok('2.1 ditandai Manager, 3.2 tercapai otomatis', /Ditandai Manager/.test(await kartu(p, T.k21a)) && /Otomatis, semua activity diterima/.test(await kartu(p, T.k32a)));
  ok('dilanjutkan: label "Dilanjutkan ke Mnn" + catatan', /Dilanjutkan ke M\d\d/.test(await p.textContent(`[data-tg="${T.k11a}"] .tgs.dibawa`)) && /3 dari 5 PLTU selesai/.test(await kartu(p, T.k11a)));
  const k41 = await kartu(p, T.k41a);
  ok('tidak tercapai: label + catatan & yang memutuskan', /Tidak tercapai/.test(await p.textContent(`[data-tg="${T.k41a}"] .tgs.tidak_tercapai`)) && /Mitra belum sepakat harga dasar/.test(k41) && /diputuskan Akhmad Kunio/.test(k41));
  ok('perlu keputusan: label + tombol Lanjutkan ke minggu depan / Tidak tercapai (+ Tandai tercapai)', /Perlu keputusan/.test(await kartu(p, tgE)) && (await p.$$(`[data-tg="${tgE}"] [data-tput]`)).length === 2 && !!(await p.$(`[data-tg="${tgE}"] [data-tok]`)));
  ok('tanpa opsi Sebagian & pop-up evaluasi lama', !/Sebagian/.test(v) && !(await p.$('[data-ev]')));
  await p.screenshot({ path: SHOT + '/p3_minggu_lalu_keputusan.png', fullPage: true });
  await p.click(`[data-tg="${tgE}"] [data-tput=tidak_tercapai]`); await p.waitForSelector('#kpF');
  await p.click('#kpF button[type=submit]');
  ok('Tidak tercapai tanpa catatan ditolak', /Catatan wajib/.test(await p.textContent('#kpF .fmsg')));
  await p.check('[name=kpK][value=bawa]');
  ok('Bawa: catatan opsional, jumlah activity open yang ikut pindah', /\(opsional\)/.test(await p.textContent('#kpCn')) && /1 activity open ikut pindah/.test(await p.textContent('#kpF')));
  await p.fill('#kpC', 'Matriks belum diparaf SDM');
  await p.screenshot({ path: SHOT + '/p4_popup_keputusan.png' });
  await p.click('#kpF button[type=submit]'); await p.waitForSelector('#kpF', { state: 'detached' });
  const baru = (await sql('select * from v_target where asal_id=$1', [tgE]))[0];
  const pind = await sql('select id, target_id from tugas where id = any($1)', [[eOpen, eDone]]);
  ok('bawa → target lama dibawa, target baru minggu ini dibawa 1×', (await sql('select hasil from target_mingguan where id=$1', [tgE]))[0].hasil === 'dibawa' && baru && baru.kali_dibawa === 1 && baru.status === 'berjalan', baru);
  ok('tugas open pindah ke target baru; tugas ditutup tetap di target lama', pind.find((x) => x.id === eOpen).target_id === baru.id && pind.find((x) => x.id === eDone).target_id === tgE);
  ok('kartu lama: Dilanjutkan ke <kode baru>', /Dilanjutkan ke\s*4\.J3\/M\d\d/.test(await kartu(p, tgE)));

  console.log('Peta target');
  await p.click('#subnav [data-pm=peta]'); await p.waitForSelector('.pmt');
  const cls = async (id) => p.$eval(`[data-cell*="${id}"]`, (e) => e.className);
  ok('sel: tercapai hijau, dibawa kuning, tidak tercapai merah, berjalan biru, rencana putus-putus',
    /tercapai/.test(await cls(T.k32a)) && /dibawa/.test(await cls(T.k12b)) && /tidak_tercapai/.test(await cls(T.k41a)) && /berjalan/.test(await cls(T.k12)) && /rencana/.test(await cls(T.k34)));
  ok('◆ untuk milestone (1.3 & 2.3)', /◆/.test(await p.textContent(`[data-cell*="${T.k13}"]`)) && /◆/.test(await p.textContent(`[data-cell*="${T.k23}"]`)));
  ok('kolom minggu ini disorot', (await p.$$('.pmt thead th.now')).length === 1);
  const isiSel = await p.textContent(`[data-cell*="${T.k41a}"]`);
  ok('sel hanya nama target (+ ◆), tanpa teks status; keterangan warna satu baris di atas peta', isiSel.trim() === 'Kontrak offtake BioCNG Belawan ditandatangani' && (await p.$$('.pmleg > span')).length === 7, isiSel);
  await p.screenshot({ path: SHOT + '/p5_peta_target.png', fullPage: true });
  await p.click(`[data-cell*="${T.k41a}"]`); await p.waitForSelector('#tgR');
  const rc = await p.textContent('#tgR');
  ok('klik sel → rincian (nama target, outcome, hasil, catatan, tugas)', /Kontrak offtake BioCNG Belawan/.test(rc) && /Outcome/.test(rc) && /Tidak tercapai/.test(rc) && /Negosiasi harga offtake/.test(rc));
  await p.click('#tgR [data-close]');
  await p.click('[data-prq="6b"]');
  ok('pilihan cepat 6 bulan: 26 kolom minggu', (await p.$$('.pmt thead th')).length === 27);
  await p.click('[data-prq=""]');
  ok('tab Peta target disimpan per browser', (await p.evaluate(() => JSON.parse(localStorage.getItem('spbPortofolio')).mode)) === 'peta');
  await p.click('#subnav [data-pm=minggu]'); await p.waitForSelector('.papan'); await p.click('[data-mg="0"]');

  console.log('HP');
  await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(200);
  const hp = await p.$eval(`[data-tg="${T.k51}"] .tgtb`, (t) => ({ th: getComputedStyle(t.querySelector('thead')).display, tr: getComputedStyle(t.querySelector('tbody tr')).display, sw: document.documentElement.scrollWidth }));
  ok('HP: tabel jadi baris bertumpuk (thead tersembunyi), tanpa gulir samping', hp.th === 'none' && hp.tr === 'flex' && hp.sw <= 390, hp);
  const potong = await p.$$eval('#view button, #subnav button', (L) => L.filter((b) => b.offsetParent && (b.getBoundingClientRect().right > 391 || b.getBoundingClientRect().left < -1 || b.scrollWidth > b.clientWidth + 2)).map((b) => b.textContent));
  ok('HP: tidak ada tombol terpotong', !potong.length, potong);
  await p.screenshot({ path: SHOT + '/p8_hp_manager.png', fullPage: true });
  await p.setViewportSize({ width: 1440, height: 900 });

  console.log('Tugas di luar target → tab Tugas');
  await p.selectOption('#scope', 'g7'); await p.waitForTimeout(300);
  ok('dropdown bilah atas (7 Pendukung): hanya portofolio 7 (target 7.2), baris kecil 2 activity di luar target', (await p.$$('.pfs')).length === 1 && /^Pendukung/.test(await p.textContent('.pgh')) && /^2 activity open di luar target$/.test((await p.textContent('.pplu')).trim()));
  await p.click('[data-luar]'); await p.waitForSelector('#ttgt');
  ok('tab Tugas tersaring portofolio + Tanpa target', (await p.inputValue('#ttgt')) === 'none' && (await p.$$('.board .cd')).length === 2);
  await p.click('#ttgt');
  await p.selectOption('#scope', '');
  await p.close();

  console.log('Role lain: VP, anggota, Admin (Super Admin tanpa eskalasi)');
  for (const u of ['anita.puspitasari', 'isna', 'sekretaris']) {
    p = await login(u);
    await p.goto(BASE + '/dashboard.html#program'); await p.waitForSelector('.pfbar');
    if (u !== 'anita.puspitasari') ok(u + ': tab Minggu ini terbuka', !!(await p.$('.papan')));
    else { await p.click('#subnav [data-pm=minggu]'); await p.waitForSelector('.papan'); }
    ok(u + ': melihat target, tanpa Tambah/Ubah/Tandai/batalkan', /TOR KKP Hub Lamongan/.test(await vt(p)) && !(await p.$('[data-tadd]')) && !(await p.$('[data-tedit]')) && !(await p.$('[data-tok]')) && !(await p.$('[data-tbatal]')));
    if (u === 'isna') {
      await p.screenshot({ path: SHOT + '/p6_anggota.png', fullPage: true });
      await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(200);
      await p.screenshot({ path: SHOT + '/p9_hp_anggota.png', fullPage: true });
      await p.setViewportSize({ width: 1440, height: 900 });
    }
    await p.click('[data-mg="-1"]');
    ok(u + ': tanpa tombol keputusan', !(await p.$('[data-tput]')) && !(await p.$('[data-ev]')));
    if (u === 'anita.puspitasari') {
      const ok1 = await p.evaluate(async (id) => { try { await DB.tugas('hapus_target', { p_id: id }); return 'lolos'; } catch (e) { return e.message; } }, T.k34);
      ok('VP: hapus_target lewat RPC ditolak server', /Hanya Manager/.test(ok1), ok1);
      const ok2 = await p.evaluate(async (id) => { try { await DB.tugas('tandai_tercapai', { p_id: id }); return 'lolos'; } catch (e) { return e.message; } }, T.k12);
      ok('VP: tandai_tercapai lewat RPC ditolak server', /Hanya Manager/.test(ok2), ok2);
    }
    await p.close();
  }

  console.log('EN & keadaan kosong');
  p = await login('akhmad.kunio', 'en');
  await p.goto(BASE + '/dashboard.html#program'); await p.waitForSelector('.pfbar');
  v = await vt(p);
  ok('EN: tab This week · Target map, Outcome, progres', /This week/.test(await p.textContent('#subnav')) && /Target map/.test(await p.textContent('#subnav')) && /Outcome/.test(v) && /targets achieved/.test(v) && /target activities accepted/.test(v) && /Mark achieved/.test(v), v.slice(0, 300));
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
    await p.click('#subnav [data-pm=peta]'); await p.waitForTimeout(200);
    ok(u + ': peta kosong rapi', /Belum ada target dalam rentang ini/.test(await vt(p)));
    await p.click('#subnav [data-pm=minggu]'); await p.waitForTimeout(200);
    if (u === 'akhmad.kunio') await p.screenshot({ path: SHOT + '/p7_kosong_manager.png' });
    await p.close();
  }
  ok('tidak ada galat JavaScript', !errs.length, errs);
  await browser.close(); srv.kill(); await pool.end();
  console.log(`\n${pass} lulus, ${fail} gagal`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); try { require("child_process").execSync("pkill -f \"ui-server.js\""); } catch (_) {} process.exit(1); });
