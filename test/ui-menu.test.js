// Uji terima menu lain (spec penyederhanaan §8, §9, §13): Kotak masuk, eskalasi, review, pengalihan PIC,
// Arahan/Kirim pesan → tugas, RAG, Program, Ringkasan eksekutif, Bahan rakor, laporan mingguan, Aturan & hak akses,
// pemindaian sisa istilah lama (ID & EN) + tangkapan layar.
// Pakai: ./reset.sh && node ui-menu.test.js [folder_tangkapan_layar]
const fs = require('fs');
const { chromium } = require(fs.existsSync('/opt/npm-tools/node_modules/playwright') ? '/opt/npm-tools/node_modules/playwright' : 'playwright');
const { Pool } = require('pg');
const { spawn } = require('child_process');
const pool = new Pool({ host: 'localhost', user: 'postgres', password: 'pg', database: 'spb' });
const sql = async (q, p) => (await pool.query(q, p)).rows;
const SHOT = process.argv[2] || '/tmp';
let pass = 0, fail = 0;
const ok = (n, b, x) => { if (b) { pass++; console.log('  ✓', n); } else { fail++; console.log('  ✗', n, x === undefined ? '' : String(JSON.stringify(x)).slice(0, 400)); } };
const BASE = 'http://localhost:8793';
async function rpc(uid, q, p) {
  const c = await pool.connect();
  try {
    await c.query('begin'); await c.query('set local role authenticated');
    await c.query("select set_config('request.jwt.claims',$1,true)", [JSON.stringify({ sub: uid, role: 'authenticated' })]);
    const r = await c.query(q, p); await c.query('commit'); return r.rows[0];
  } catch (e) { await c.query('rollback'); throw e; } finally { c.release(); }
}
// istilah fitur yang sudah dihapus (spec 01/12/2026)
// "inisiatif sendiri" (Beban kerja, spec dua-manager §4) bukan fitur skor inisiatif lama
const LAMA_ID = /\b(tag|tagar|dependensi|prasyarat|checklist|skor|toleransi|durasi|perpanjangan|pembatalan|dibatalkan|terkendala|inisiatif(?! sendiri)|diterima otomatis|terima tugas)\b/i;
const LAMA_EN = /\b(tags?|dependenc(y|ies)|prerequisite|checklist|score|grace period|duration|extension|cancell?ation|cancelled|blocked|initiatives?|auto-accepted|accept task)\b/i;
(async () => {
  const srv = spawn('node', [__dirname + '/ui-server.js'], { stdio: 'inherit', env: { ...process.env, PORT: '8793' } });
  await new Promise(r => setTimeout(r, 800));
  const td = (await sql("select hari_ini()::text d"))[0].d, add = n => { const x = new Date(td + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  const mk = async (email, meta, set) => { const id = (await sql('insert into auth.users(email,raw_user_meta_data) values($1,$2) returning id', [email, meta]))[0].id; await sql(`update pengguna set ${set},aktif=true,wajib_ganti_password=false where id=$1`, [id]); return id; };
  const mgr = await mk('akhmad.kunio@plnepi.co.id', { username: 'akhmad.kunio', nama: 'Akhmad Kunio' }, "peran='superadmin',penerima_eskalasi=true,jabatan='Manager Renstra Bio'");
  const isna = await mk('isna@plnepi.co.id', { username: 'isna', nama: 'Isna Rahmawati' }, "peran='anggota',jabatan='Officer Renstra Bio'");
  const tut = await mk('tutuko@plnepi.co.id', { username: 'tutuko', nama: 'Tutuko Prasetyo' }, "peran='anggota',jabatan='Officer Pemasaran Bio'");
  const vp = await mk('anita@plnepi.co.id', { username: 'anita.puspitasari', nama: 'Anita Puspitasari' }, "peran='pimpinan',jabatan='VP SPB Bio'");
  const T = async (uid, o) => (await rpc(uid, 'select * from tambah_tugas(p_judul=>$1,p_program_id=>$2,p_pic_id=>$3,p_mulai=>$4,p_tenggat=>$5,p_prioritas=>$6,p_milestone=>$7,p_tautan=>$8)',
    [o.j, o.p, o.pic || uid, o.m || td, o.t || add(7), !!o.pr, !!o.ms, o.l || ''])).id;
  // --- data contoh ---
  const tLate5 = await T(mgr, { j: 'Kajian harga keekonomian BioCNG untuk PLTD', p: 's22', pic: tut, ms: true, m: add(-20), t: add(-5) });
  const tLate2 = await T(mgr, { j: 'Rekap realisasi vs komitmen kontrak pemasok November', p: 's13', pic: isna, pr: true, m: add(-10), t: add(-2) });
  const tKd = await T(tut, { j: 'Draft MoU offtaker biochar dengan mitra industri', p: 's24', m: add(-15), t: add(10) });
  await rpc(tut, "select set_kendala($1,'Mitra belum mengirim draft term sheet, butuh dorongan VP')", [tKd]);
  await sql("update tugas set terkendala_sejak = now() - interval '14 days' where id=$1", [tKd]);
  const tSoon = await T(isna, { j: 'Susun TOR pengadaan cangkang sawit PLTU Jeranjang', p: 's12', t: add(2) });
  const tRv1 = await T(isna, { j: 'Update risk register unit Q4', p: 's43', m: add(-8), t: add(-1) });
  await rpc(isna, "select tutup_tugas($1,'selesai','Risk register Q4 sudah diperbarui dan dikirim ke fungsi MR','https://contoh.sharepoint.com/risk')", [tRv1]);
  await sql("update tugas set ditutup_pada = now() - interval '6 days' where id=$1", [tRv1]);
  const tRv2 = await T(tut, { j: 'Pemetaan sumber sekam padi Jawa Barat', p: 's15', m: add(-12), t: add(-3) });
  await rpc(tut, "select tutup_tugas($1,'tidak_bisa','Data BPS per kabupaten belum dirilis')", [tRv2]);
  const tOk = await T(isna, { j: 'Notulen rakor mingguan pasokan', p: 's44', m: add(-3), t: add(-1) });
  await rpc(isna, "select tutup_tugas($1,'selesai','Notulen terkirim ke peserta')", [tOk]);
  await rpc(mgr, "select review_tugas($1,'ok')", [tOk]);
  await rpc(mgr, "select ubah_tugas($1,$2)", [tSoon, { judul: 'Susun TOR dan HPS pengadaan cangkang sawit PLTU Jeranjang' }]);
  const tVp = await T(vp, { j: 'Siapkan bahan paparan Bio-H2 untuk Direksi', p: 's61', pic: tut, t: add(6) });
  await rpc(isna, "select ubah_tugas($1,$2)", [tSoon, { catatan: 'HPS dari fungsi pengadaan' }]);
  await rpc(tut, "select ubah_tugas($1,$2)", [tVp, { judul: 'Siapkan bahan paparan Bio-H2 untuk rapat Direksi' }]);
  await sql("insert into arahan(portofolio_id,sumber,teks,tanggal,dicatat_oleh) values('g6','vp','Bandingkan harga Bio-H2 terhadap hidrogen grey untuk pupuk',current_date,$1)", [vp]);
  await sql("insert into agenda(judul,tanggal,jam_mulai,dibuat_oleh) values('Rakor mingguan Bidang SPB Bio',$1,'09:00',$2)", [add(1), mgr]);

  const browser = await chromium.launch(fs.existsSync('/usr/bin/google-chrome') ? { executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] } : {});
  const errs = [];
  const login = async (user, lang) => {
    const c = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
    const p = await c.newPage();
    p.on('pageerror', e => errs.push(user + ': ' + e.message));
    p.on('console', m => { if (m.type() === 'error' && !/fonts\.g|Failed to load resource/.test(m.text())) errs.push(user + ': ' + m.text()); });
    if (lang) await p.addInitScript(l => localStorage.setItem('spbLang', l), lang);
    await p.goto(BASE + '/index.html'); await p.fill('#lUser', user); await p.fill('#lPass', 'Rahasia123'); await p.click('#lBtn');
    await p.waitForURL(/dashboard\.html/); await p.waitForSelector('#app:not([hidden])');
    return p;
  };
  // Kotak masuk (spec tampilan §7): panel 1 = Perlu keputusan/tindakan Anda (dulu tab Persetujuan + Perlu tindakan), panel 2 = Info
  const tab = async (p, k) => { await p.waitForSelector('.kmg'); return p.textContent(k === 'info' ? '#view .kmp:nth-of-type(2)' : '#view .kmp:nth-of-type(1)').catch(() => ''); };
  const viewTxt = async (p) => p.textContent('#view');

  console.log('Kotak masuk Manager');
  let p = await login('akhmad.kunio');
  await p.goto(BASE + '/dashboard.html#kotak'); await p.waitForSelector('.kmg');
  ok('Kotak masuk: panel Perlu keputusan Anda + Info, kanan Agenda hari ini + Deadline sampai Jumat', (await p.$$eval('#view h2', x => x.map(e => e.textContent))).join('|') === 'Perlu keputusan Anda|Info|Agenda hari ini|Deadline sampai Jumat');
  ok('subjudul jumlah yang menunggu keputusan', /^\d+ hal menunggu keputusan Anda, yang paling lama di atas\.$/.test(await p.textContent('#vsub')));
  let acc = await tab(p, 'acc');
  ok('Persetujuan: tugas yang ditutup menunggu review (Selesai & Tidak bisa)', /Update risk register/.test(acc) && /Pemetaan sumber sekam/.test(acc));
  ok('review tertunda > 1 hari kerja ditandai', /Review tertunda \d+ hari kerja[\s\S]*Update risk register/.test(acc), acc.slice(0, 300));
  ok('tombol Terima / Kembalikan, tanpa "Terima semua"', (await p.$$('[data-a=rvok]')).length === 2 && /Terima/.test(await p.textContent('[data-a=rvok]')) && /Kembalikan/.test(await p.textContent('[data-a=rvback]')) && (await p.$$('[data-a=rvback]')).length === 2 && !/Terima semua/.test(await viewTxt(p)));
  await p.screenshot({ path: SHOT + '/1_kotak_manager.png' });
  let act = await tab(p, 'act');
  ok('Eskalasi: lewat deadline > 3 hari', /Eskalasi, lewat deadline 5 hari[\s\S]*Kajian harga keekonomian/.test(act), act.slice(0, 300));
  ok('Eskalasi: kendala > 5 hari kerja', /Eskalasi, kendala \d+ hari kerja[\s\S]*Draft MoU offtaker/.test(act));
  ok('lewat deadline 2 hari tidak dieskalasi ke Manager', !/Rekap realisasi vs komitmen/.test(act));
  ok('arahan belum jadi activity tampil dengan "Jadikan activity"', /Bandingkan harga Bio-H2/.test(act) && (await p.$$('[data-a=nmk]')).length === 1);
  // ↩ dari Kotak masuk
  await p.click(`[data-a=rvback][data-r="${tRv2}"]`); await p.waitForSelector('#rF');
  await p.fill('#rC', 'Pakai data Dinas Pertanian provinsi sebagai pengganti'); await p.click('#rF [data-k=belum_oke]'); await p.waitForSelector('#rF', { state: 'detached' });
  ok('↩ dari Kotak masuk → tugas kembali open dengan catatan', (await sql('select keadaan,review_catatan from tugas where id=$1', [tRv2]))[0].keadaan === 'open');
  await p.click(`[data-a=rvok][data-r="${tRv1}"]`); await p.waitForSelector('#rF'); await p.click('#rF [data-k=ok]'); await p.waitForSelector('#rF', { state: 'detached' });
  ok('✓ dari Kotak masuk → diterima', (await sql('select review from tugas where id=$1', [tRv1]))[0].review === 'ok');
  // Arahan → Jadikan tugas: prioritas ya, tanpa tag
  await p.click('[data-a=nmk]'); await p.waitForSelector('#tF');
  ok('Arahan → Jadikan tugas: prioritas tercentang, program ditebak (6.1), tanpa input tag', (await p.isChecked('#fP')) && (await p.inputValue('#fS')) === 's61' && !/#|Tag/.test(await p.textContent('#tF')), await p.inputValue('#fS'));
  await p.click('#tF button[type=submit]'); await p.waitForSelector('#tF', { state: 'detached' });
  const tAr = (await sql("select * from tugas where judul like 'Bandingkan harga Bio-H2%'"))[0];
  ok('tugas dari arahan tersimpan (prioritas, dari_arahan_id)', tAr && tAr.prioritas === 'tinggi' && !!tAr.dari_arahan_id, tAr);
  // Kirim pesan → Jadikan juga tugas
  await p.click('[data-cmp]'); await p.waitForSelector('#cF');
  ok('Kirim pesan: tanpa input tag', !(await p.$('#cG')) && !/Tag/.test(await p.textContent('#cF')));
  await p.check(`.cTo[value="${isna}"]`); await p.fill('#cT', 'Tolong siapkan rekap harga cangkang sawit untuk rakor Senin');
  await p.check('#cTask'); await p.selectOption('#cS', 's13'); await p.click('#cF button[type=submit]'); await p.waitForTimeout(1500);
  const tPs = (await sql("select * from tugas where catatan like 'Dari pesan%'"))[0];
  ok('Kirim pesan → tugas lewat RPC: PIC Isna, prioritas ya', tPs && tPs.pic_id === isna && tPs.prioritas === 'tinggi' && tPs.sumber === 'web', tPs);

  // Portofolio tanpa RAG (Ringkasan eksekutif masih memakai RAG sampai target langkah 3)
  await p.goto(BASE + '/dashboard.html#program'); await p.waitForSelector('.pfbar');
  const pf = await viewTxt(p);
  ok('Portofolio: tanpa teks RAG (Delay/At risk/On track/Status program)', !/\bDelay\b|At risk|On track|Status program/.test(pf), pf.slice(0, 300));
  ok('Portofolio: keadaan kosong untuk Manager (Buat target pertama minggu ini)', /Buat target pertama minggu ini/.test(pf) && !!(await p.$('[data-tadd]')));
  const idx = await p.textContent('#idx');
  ok('sidebar: Minggu ini Mnn, 4 kotak (target x/y tercapai · activity open · kendala · lewat deadline), tanpa RAG', /^Minggu iniM\d\d\d+\/\d+target tercapai\d+activity open\d+kendala\d+lewat deadline$/.test(idx) && !/Delay|At risk|On track|Status program/.test(idx), idx);
  await p.goto(BASE + '/dashboard.html#strategis'); await p.waitForSelector('.kpis');
  const rs = await viewTxt(p);
  ok('Ringkasan eksekutif: tanpa RAG; target, milestone ◆ 90 hari, capaian; tanpa "menunggu prasyarat"', !/Program delay|At risk|On track/.test(rs) && /Target M\d\d: /.test(rs) && /Milestone ◆ 90 hari/.test(rs) && /Capaian 30 hari/.test(rs) && !/prasyarat/.test(rs));

  // Bahan rakor
  await p.goto(BASE + '/dashboard.html#tugas'); await p.waitForSelector('#tcopy');
  await p.click('#tcopy'); await p.waitForSelector('#rkBody');
  const rk = await p.textContent('#rkBody');
  ok('Bahan rakor per portofolio: Selesai & diterima 7 hari · 🚩 Kendala · Lewat deadline · Deadline 7 hari', /Selesai & diterima 7 hari terakhir/.test(rk) && /🚩 Kendala/.test(rk) && /Lewat deadline/.test(rk) && /Deadline 7 hari ke depan/.test(rk));
  ok('Bahan rakor: Keputusan dibutuhkan (review) · Arahan · Agenda 7 hari', /Keputusan dibutuhkan/.test(rk) && /Arahan belum ditindaklanjuti/.test(rk) && /Rakor mingguan Bidang SPB Bio/.test(rk));
  ok('Bahan rakor: header portofolio angka fakta (activity open · 🚩 · lewat), tanpa delay/at risk', /\d+ project · \d+ activity open · 🚩 \d+ · lewat \d+/.test(rk) && !/delay|at risk/i.test(rk));
  await p.screenshot({ path: SHOT + '/2_bahan_rakor.png' });
  await p.click('#mBox [data-close]');

  // Laporan mingguan
  await p.evaluate(() => openLap()); await p.waitForSelector('#lpV .sl');
  const nSl = (await p.$$('#lpV .sl')).length;
  ok('Laporan mingguan maks. 4 slide (orang)', nSl === 4, nSl);
  await p.selectOption('#lpU', '*'); await p.waitForTimeout(200);
  ok('Laporan mingguan maks. 4 slide (tim)', (await p.$$('#lpV .sl')).length === 4);
  const lp = await p.textContent('#lpV');
  ok('laporan: Ringkasan · Selesai minggu ini · Kendala & lewat deadline · Rencana minggu depan; tanpa nilai/skor/inisiatif', /Ringkasan/.test(lp) && /Selesai minggu ini/.test(lp) && /Kendala & lewat deadline/.test(lp) && /Rencana minggu depan/.test(lp) && !/[Nn]ilai|[Ss]kor|[Ii]nisiatif|[Mm]atriks/.test(lp));
  await p.click('#mBox [data-close]');
  await p.evaluate(() => { const d = document.createElement('div'); d.id = 'lapuji'; d.style.cssText = 'position:absolute;left:0;top:0;z-index:99'; const m0 = monday(today()); d.innerHTML = lapSlides(workers().map((u) => u.id), m0, addDays(m0, 6)); document.body.appendChild(d); });
  await (await p.$('#lapuji .sl')).screenshot({ path: SHOT + '/3_laporan_mingguan.png' });
  await p.evaluate(() => document.getElementById('lapuji').remove());

  // Aturan & hak akses
  await p.goto(BASE + '/dashboard.html#akses'); await p.waitForSelector('.gold');
  const ak = await viewTxt(p);
  ok('Aturan: tiga aturan emas sesuai spec', /Satu activity, satu PIC, satu deadline/.test(ak) && /Ada kendala\? Tandai kendala/.test(ak) && /Selesai atau tidak bisa\? Tutup dengan catatan, Manager menilai/.test(ak));

  console.log('Isna (anggota)');
  const q = await login('isna');
  await q.goto(BASE + '/dashboard.html#kotak'); await q.waitForSelector('.kmg');
  const qa = await tab(q, 'act');
  ok('PIC: Lewat deadline ≤ 3 hari', /Lewat deadline 2 hari[\s\S]*Rekap realisasi/.test(qa), qa.slice(0, 200));
  const qi = await tab(q, 'info');
  ok('PIC: Activity baru dari Manager (info, tanpa tombol Terima)', /Activity baru dari Akhmad Kunio: /.test(qi) && /Tolong siapkan rekap harga|Rekap realisasi/.test(qi) && !(await q.$('[data-a=tterima]')));
  ok('PIC: Activity Anda diterima', /Activity Anda diterima: [^\n]*(Notulen rakor|Update risk register)/.test(qi), qi);
  ok('PIC: Deadline dekat (3 hari ke depan)', /Deadline dekat: [\s\S]*Susun TOR/.test(qi));
  ok('anggota: judul panel "Perlu tindakan Anda"; tanpa panel Activity saya / skor kinerja', /Perlu tindakan Anda/.test(await viewTxt(q)) && !/Tugas saya|Activity saya|Kinerja saya|Yang sedang dikerjakan Manager|Nilai minggu|Skor/.test(await viewTxt(q)));
  // ajukan pengalihan PIC
  await q.goto(BASE + '/dashboard.html#tugas'); await q.waitForSelector('.board');
  await q.click(`[data-id="${tLate2}"] h3`); await q.waitForSelector('#fAlih'); await q.click('#fAlih'); await q.waitForSelector('#aF');
  await q.selectOption('#aP', tut); await q.fill('#aW', 'Beban kerja penuh sampai pertengahan Desember'); await q.click('#aF button[type=submit]'); await q.waitForTimeout(700);
  ok('permintaan pengalihan PIC tersimpan', (await sql("select * from permintaan where jenis='pic' and status='menunggu'")).length === 1);

  console.log('Manager memutus pengalihan PIC; Tutuko & VP');
  await p.goto(BASE + '/dashboard.html#kotak'); await p.reload(); await p.waitForSelector('.kmg');
  await tab(p, 'acc');
  await p.click('[data-a=rok]'); await p.waitForTimeout(1200);
  ok('pengalihan PIC disetujui → PIC berubah lewat RPC, permintaan disetujui', (await sql('select pic_id from tugas where id=$1', [tLate2]))[0].pic_id === tut && (await sql("select status from permintaan where jenis='pic'"))[0].status === 'disetujui');
  const r = await login('tutuko');
  await r.goto(BASE + '/dashboard.html#kotak'); await r.waitForSelector('.kmg');
  const ra = await tab(r, 'act');
  ok('PIC: ↩ Dikembalikan + catatan Manager', /[Dd]ikembalikan[\s\S]*Pakai data Dinas Pertanian/.test(ra), ra.slice(0, 200));
  const vpP = await login('anita.puspitasari');
  await vpP.goto(BASE + '/dashboard.html#kotak'); await vpP.waitForSelector('.kmg');
  ok('pemberi tugas (VP): Judul tugas diubah', /mengubah judul[\s\S]*Siapkan bahan paparan Bio-H2 untuk rapat Direksi/.test(await tab(vpP, 'info')));

  console.log('Tampilan: tanpa teks keterangan, Panduan, pop-up, tema terang/gelap');
  await p.goto(BASE + '/dashboard.html#program'); await p.waitForTimeout(300);
  ok('tidak ada subjudul keterangan di bawah judul menu (selain jumlah di Kotak masuk)', await p.$eval('#vsub', e => e.hidden && !e.textContent));
  await p.goto(BASE + '/dashboard.html#agenda'); await p.waitForTimeout(300);
  ok('Agenda tanpa panel Cara kerja dan catatan keterangan', !/Cara kerja|Semua agenda tim tampil/.test(await p.textContent('#view')));
  await p.goto(BASE + '/dashboard.html#program'); await p.waitForTimeout(300);
  ok('Portofolio tanpa Cara membaca', !/Cara membaca/.test(await p.textContent('#view')));
  await p.goto(BASE + '/dashboard.html#panduan'); await p.waitForSelector('.pdn');
  const pdn = await p.textContent('#view');
  ok('Pengaturan › Panduan berisi keterangan menu yang dipindah', /Target mingguan per project: hasil/.test(pdn) && /Cara|Tim yang hadir mendapat pengingat/.test(pdn) && /Peta target/.test(pdn) && /Tiga aturan emas/.test(pdn) && /Panduan/.test(await p.textContent('#subnav')), pdn.slice(0, 200));
  await p.screenshot({ path: SHOT + '/7_panduan.png' });
  ok('tema bawaan terang (latar #F3F6F9)', (await p.getAttribute('html', 'data-tema')) === 'terang' && (await p.evaluate(() => getComputedStyle(document.body).backgroundColor)) === 'rgb(243, 246, 249)');
  await p.click('#temaBtn'); await p.waitForTimeout(150);
  ok('tombol tema → gelap, tersimpan di browser', (await p.getAttribute('html', 'data-tema')) === 'gelap' && (await p.evaluate(() => localStorage.getItem('spbTema'))) === 'gelap');
  await p.reload(); await p.waitForSelector('#app:not([hidden])');
  ok('tema gelap tetap setelah muat ulang (latar #0F1820)', (await p.getAttribute('html', 'data-tema')) === 'gelap' && (await p.evaluate(() => getComputedStyle(document.body).backgroundColor)) === 'rgb(15, 24, 32)');
  await p.click('#temaBtn'); await p.waitForTimeout(150);
  await p.goto(BASE + '/dashboard.html#tugas'); await p.waitForSelector('#tadd'); await p.click('#tadd'); await p.waitForSelector('#ov:not([hidden]) #tF');
  const dlgW = await p.evaluate(() => { const d = getComputedStyle(document.getElementById('mBox')), b = getComputedStyle(document.body); return [d.backgroundColor, b.backgroundColor, d.borderTopWidth, getComputedStyle(document.getElementById('ov')).backgroundColor]; });
  ok('pop-up terang: permukaan beda dari latar halaman, bergaris tepi, latar belakang diredupkan', dlgW[0] !== dlgW[1] && dlgW[2] === '1px' && /rgba\(/.test(dlgW[3]), dlgW);
  await p.screenshot({ path: SHOT + '/8_popup_terang.png' });
  await p.click('#tF [data-close]');
  await p.click('#temaBtn'); await p.waitForTimeout(150);
  await p.click('#tadd'); await p.waitForSelector('#ov:not([hidden]) #tF');
  const dlgG = await p.evaluate(() => [getComputedStyle(document.getElementById('mBox')).backgroundColor, getComputedStyle(document.body).backgroundColor]);
  ok('pop-up gelap: permukaan beda dari latar halaman', dlgG[0] !== dlgG[1], dlgG);
  await p.screenshot({ path: SHOT + '/9_popup_gelap.png' });
  await p.click('#tF [data-close]');

  console.log('Pindai istilah lama di semua menu (ID & EN)');
  const VIEWS = ['kotak', 'catatan', 'tugas', 'timeline', 'riwayat', 'tim', 'agenda', 'strategis', 'program', 'grup', 'pengguna', 'aktivitas', 'akses', 'panduan'];
  const scan = async (pg, RE) => {
    const hit = [];
    for (const v of VIEWS) {
      await pg.goto(BASE + '/dashboard.html#' + v); await pg.waitForTimeout(350);
      const tx = (await pg.textContent('main')).replace(/\s+/g, ' ');
      const m = tx.match(RE); if (m) hit.push(v + ': …' + tx.slice(Math.max(0, m.index - 60), m.index + 40) + '…');
    }
    return hit;
  };
  ok('ID: tidak ada sisa tag/dependensi/checklist/skor/toleransi/durasi/perpanjangan/pembatalan/status lama', (await scan(p, LAMA_ID)).length === 0, await scan(p, LAMA_ID));
  // istilah dua Manager sesi 1 (spec dua-manager-tim §8): "tugas" → activity, "Sudah oke/Belum oke" → Terima/Kembalikan
  const scanApp = async (pg, RE) => {
    const hit = [];
    for (const v of VIEWS) {
      await pg.goto(BASE + '/dashboard.html#' + v); await pg.waitForTimeout(350);
      const tx = (await pg.textContent('#app')).replace(/\s+/g, ' ');
      const m = tx.match(RE); if (m) hit.push(v + ': …' + tx.slice(Math.max(0, m.index - 60), m.index + 40) + '…');
    }
    return hit;
  };
  const ISTILAH_ID = /\b(tugas|tugasnya|oke)\b(?! \(\+ tugas_riwayat)/i, ISTILAH_EN = /\b(tasks?|approved|not yet ok)\b/i;
  ok('ID: tidak ada sisa "tugas" / "oke" di teks tampilan semua menu', (await scanApp(p, ISTILAH_ID)).length === 0, await scanApp(p, ISTILAH_ID));
  const pe = await login('akhmad.kunio', 'en');
  ok('EN: tidak ada sisa istilah lama', (await scan(pe, LAMA_EN)).length === 0, await scan(pe, LAMA_EN));
  ok('EN: tidak ada sisa "task" / "approved" di teks tampilan semua menu', (await scanApp(pe, ISTILAH_EN)).length === 0, await scanApp(pe, ISTILAH_EN));
  ok('tidak ada galat JavaScript', errs.length === 0, errs);
  await browser.close(); srv.kill(); await pool.end();
  console.log(`\n${pass} lulus, ${fail} gagal`); process.exit(fail ? 1 : 0);
})().catch(async e => { console.error(e); process.exit(1); });
