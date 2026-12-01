// Uji terima menu lain (spec penyederhanaan §8, §9, §13): Kotak masuk, eskalasi, review, pengalihan PIC,
// Arahan/Kirim pesan → tugas, Portofolio & Ringkasan eksekutif tanpa RAG, Bahan rakor, laporan mingguan, Aturan & hak akses,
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
const LAMA_ID = /\b(tag|tagar|dependensi|prasyarat|checklist|skor|toleransi|durasi|perpanjangan|pembatalan|dibatalkan|terkendala|inisiatif|diterima otomatis|terima tugas)\b/i;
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
  const tVp = await T(vp, { j: 'Siapkan bahan paparan Bio-H2 untuk Direksi', p: 's23', pic: tut, t: add(6) });
  await rpc(isna, "select ubah_tugas($1,$2)", [tSoon, { catatan: 'HPS dari fungsi pengadaan' }]);
  await rpc(tut, "select ubah_tugas($1,$2)", [tVp, { judul: 'Siapkan bahan paparan Bio-H2 untuk rapat Direksi' }]);
  await sql("insert into arahan(portofolio_id,sumber,teks,tanggal,dicatat_oleh) values('g2','vp','Bandingkan harga Bio-H2 terhadap hidrogen grey untuk pupuk',current_date,$1)", [vp]);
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
  const tab = async (p, k) => { await p.click(`[data-kb=${k}]`); await p.waitForTimeout(250); return p.textContent('#view .inbox, #view .dig, #view .empty').catch(() => ''); };
  const viewTxt = async (p) => p.textContent('#view');

  console.log('Kotak masuk Manager');
  let p = await login('akhmad.kunio');
  await p.goto(BASE + '/dashboard.html#kotak'); await p.waitForSelector('[data-kb=acc]');
  let acc = await tab(p, 'acc');
  ok('Persetujuan: tugas yang ditutup menunggu review (Selesai & Tidak bisa)', /Update risk register/.test(acc) && /Pemetaan sumber sekam/.test(acc));
  ok('review tertunda > 1 hari kerja ditandai', /Review tertunda · \d+ hari kerja[\s\S]*Update risk register/.test(acc), acc.slice(0, 300));
  ok('tombol ✓ Sudah oke / ↩ Belum oke, tanpa "Terima semua"', (await p.$$('[data-a=rvok]')).length === 2 && (await p.$$('[data-a=rvback]')).length === 2 && !/Terima semua/.test(await viewTxt(p)));
  await p.screenshot({ path: SHOT + '/1_kotak_manager.png' });
  let act = await tab(p, 'act');
  ok('Eskalasi: lewat deadline > 3 hari', /Eskalasi · lewat deadline 5 hari[\s\S]*Kajian harga keekonomian/.test(act), act.slice(0, 300));
  ok('Eskalasi: kendala > 5 hari kerja', /Eskalasi · kendala \d+ hari kerja[\s\S]*Draft MoU offtaker/.test(act));
  ok('lewat deadline 2 hari tidak dieskalasi ke Manager', !/Rekap realisasi vs komitmen/.test(act));
  ok('arahan belum jadi tugas tampil dengan "Jadikan tugas"', /Bandingkan harga Bio-H2/.test(act) && (await p.$$('[data-a=nmk]')).length === 1);
  // ↩ dari Kotak masuk
  await p.click('[data-kb=acc]'); await p.waitForTimeout(200);
  await p.click(`[data-a=rvback][data-r="${tRv2}"]`); await p.waitForSelector('#rF');
  await p.fill('#rC', 'Pakai data Dinas Pertanian provinsi sebagai pengganti'); await p.click('#rF [data-k=belum_oke]'); await p.waitForSelector('#rF', { state: 'detached' });
  ok('↩ dari Kotak masuk → tugas kembali open dengan catatan', (await sql('select keadaan,review_catatan from tugas where id=$1', [tRv2]))[0].keadaan === 'open');
  await p.click(`[data-a=rvok][data-r="${tRv1}"]`); await p.waitForSelector('#rF'); await p.click('#rF [data-k=ok]'); await p.waitForSelector('#rF', { state: 'detached' });
  ok('✓ dari Kotak masuk → sudah oke', (await sql('select review from tugas where id=$1', [tRv1]))[0].review === 'ok');
  // Arahan → Jadikan tugas: prioritas ya, tanpa tag
  await p.click('[data-kb=act]'); await p.waitForTimeout(200);
  await p.click('[data-a=nmk]'); await p.waitForSelector('#tF');
  ok('Arahan → Jadikan tugas: prioritas tercentang, program ditebak (2.3), tanpa input tag', (await p.isChecked('#fP')) && (await p.inputValue('#fS')) === 's23' && !/#|Tag/.test(await p.textContent('#tF')), await p.inputValue('#fS'));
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

  // Portofolio & Ringkasan eksekutif tanpa RAG (spec 01/12/2026)
  // 3.2: 🚩, lewat 5 hari, open normal, ditutup oke · 3.3: 1 open + 3 ditutup oke · 3.4: diam 15 hari · 3.5: 13 hari
  const aKd = await T(isna, { j: 'Uji sorotan kendala pemasok FS', p: 's32', m: add(-4), t: add(9) });
  await rpc(isna, "select set_kendala($1,'Menunggu data teknis dari mitra')", [aKd]);
  const aLt = await T(isna, { j: 'Uji sorotan lewat deadline FS', p: 's32', m: add(-12), t: add(-5) });
  const aNo = await T(isna, { j: 'Uji sorotan open normal FS', p: 's32', t: add(4) });
  const aOk = await T(isna, { j: 'Uji sorotan ditutup oke FS', p: 's32', m: add(-9), t: add(-2) });
  await rpc(isna, "select tutup_tugas($1,'selesai','Laporan FS tahap 1 sudah dikirim ke Direktur Biomassa untuk persetujuan lanjutan pembangunan')", [aOk]);
  await rpc(mgr, "select review_tugas($1,'ok')", [aOk]);
  await rpc(mgr, "select ubah_tugas($1,$2)", [aOk, { prioritas: true }]).catch(() => {});
  const bOpen = await T(isna, { j: 'Uji satu open kajian harga', p: 's33', t: add(3) });
  const bC = [];
  for (const [i, h] of [[1, 9], [2, 4], [3, 2]]) {
    const id = await T(isna, { j: 'Uji ditutup kajian harga ' + i, p: 's33', m: add(-15), t: add(-h) });
    await rpc(isna, "select tutup_tugas($1,'selesai','Selesai ke-" + i + "')", [id]);
    await rpc(mgr, "select review_tugas($1,'ok')", [id]);
    await sql("update tugas set ditutup_pada = now() - ($2 || ' days')::interval where id=$1", [id, String(h)]);
    bC.push(id);
  }
  const dDiam = await T(isna, { j: 'Uji program diam inovasi', p: 's34', m: add(-20), t: add(20) });
  const dAktif = await T(isna, { j: 'Uji program aktif data', p: 's35', m: add(-20), t: add(20) });
  await sql("set session_replication_role = replica; update tugas set dibuat_pada = now() - interval '15 days', diubah_pada = now() - interval '15 days' where id='" + dDiam + "'; update tugas set dibuat_pada = now() - interval '13 days', diubah_pada = now() - interval '13 days' where id='" + dAktif + "'; set session_replication_role = default;");

  await p.goto(BASE + '/dashboard.html#program'); await p.reload(); await p.waitForSelector('.pc');
  await p.evaluate(() => { localStorage.removeItem('spbPorto'); });
  await p.reload(); await p.waitForSelector('.pc');
  const pc = async (sid) => (await p.$eval(`.pc[data-sg=${sid}]`, (e) => e.innerText)).replace(/\s+/g, ' ');
  const srt = async (sid) => p.$$eval(`.pc[data-sg=${sid}] .srt`, (L) => L.map((e) => e.dataset.t));
  ok('kartu Program: open, 🚩, lewat deadline, milestone berikutnya; tanpa RAG', /tugas open/.test(await pc('s24')) && /🚩 kendala/.test(await pc('s24')) && /lewat deadline/.test(await pc('s24')) && !/Delay|At risk|On track/.test(await viewTxt(p)));
  ok('sorotan 3.2: 🚩 → lewat → open normal; ditutup tidak di sorotan', JSON.stringify(await srt('s32')) === JSON.stringify([aKd, aLt, aNo]), await srt('s32'));
  ok('baris capaian 3.2: tugas ditutup oke + cuplikan catatan ≤ 80 karakter', /Terakhir selesai: Uji sorotan ditutup oke FS \(\d\d\/\d\d\) — Laporan FS tahap 1.{10,78}…/.test(await pc('s32')), await pc('s32'));
  ok('sorotan 3.3: tugas open + 2 ditutup terbaru', JSON.stringify(await srt('s33')) === JSON.stringify([bOpen, bC[2], bC[1]]), await srt('s33'));
  ok('baris sorotan: kode, PIC, status kolom, deadline, lewat n hari', /3\.2-\d+ Uji sorotan lewat deadline FS IR On progress · deadline \d\d\/\d\d · lewat 5 hari/.test(await pc('s32')) && /✓ 3\.3-\d+ Uji ditutup kajian harga 3 IR Selesai · oke/.test(await pc('s33')), await pc('s32'));
  ok('program diam: 15 hari → tanda diam; 13 hari → tidak', /Tidak ada aktivitas sejak \d\d\/\d\d\/\d{4} \(15 hari\)/.test(await pc('s34')) && !/Tidak ada aktivitas/.test(await pc('s35')), await pc('s34'));
  ok('program tanpa tugas tidak dibuat kartu; satu baris "Belum ada tugas"', !(await p.$('.pc[data-sg=s11]')) && /Belum ada tugas: .*1\.1 Perencanaan operasional/.test(await viewTxt(p)));
  ok('urut "Paling perlu perhatian": 3.2 (🚩+lewat 2) sebelum 3.4 (diam) sebelum 3.1/3.3', (await p.$$eval('.pg', (G) => G.map((g) => [...g.querySelectorAll('.pc')].map((c) => c.dataset.sg)).flat())).join(',').includes('s32,s34,s33,s35'), await p.$$eval('.pc', (L) => L.map((c) => c.dataset.sg)));
  await p.click('[data-urut=kode]'); await p.waitForTimeout(150);
  const urutK = await p.$$eval('.pc', (L) => L.map((c) => c.dataset.sg));
  await p.click('[data-sembunyi]'); await p.waitForTimeout(150);
  const nKartu = (await p.$$('.pc')).length;
  await p.reload(); await p.waitForSelector('.pc');
  ok('urut Kode & filter dimatikan tersimpan per browser (kartu kosong tampil)', urutK.join(',').includes('s32,s33,s34,s35') && nKartu === 22 && (await p.$$('.pc')).length === 22 && (await p.getAttribute('[data-urut=kode]', 'aria-pressed')) === 'true', [urutK, nKartu]);
  await p.click('[data-sembunyi]'); await p.click('[data-urut=perhatian]'); await p.waitForTimeout(150);
  ok('panel "Cara membaca kartu program"', /Cara membaca kartu program/.test(await viewTxt(p)) && /Program diam/.test(await viewTxt(p)));
  await p.screenshot({ path: SHOT + '/4_portofolio_manager.png', fullPage: true });
  // angka sama di Portofolio, sidebar, Ringkasan, Bahan rakor
  const num = (s) => s.match(/\d+/g).map(Number);
  const sumPg = (await p.$$eval('.pgh .note', (L) => L.map((e) => e.textContent))).map((s) => num(s).slice(1)).reduce((a, b) => a.map((x, i) => x + b[i]), [0, 0, 0]);
  const side = await p.$$eval('#idx .idxn b', (L) => L.map((e) => +e.textContent));
  await p.goto(BASE + '/dashboard.html#strategis'); await p.waitForSelector('.kpis');
  const rs = (await p.$eval('#view', (e) => e.innerText)).replace(/\s+/g, ' ');
  const kp = await p.$$eval('.kp b', (L) => L.map((e) => parseInt(e.textContent)));
  const ringk = [num(await p.textContent('.headline'))[0], kp[0], kp[1]];
  await p.evaluate(() => rakor()); await p.waitForSelector('#rkBody');
  const sumRk = (await p.$$eval('#rkBody h3 + p.note', (L) => L.map((e) => e.textContent))).map(num).reduce((a, b) => a.map((x, i) => x + b[i]), [0, 0, 0]);
  const rk0 = await p.textContent('#rkBody');
  await p.click('#mBox [data-close]');
  ok('angka open/🚩/lewat sama: Portofolio = sidebar = Ringkasan = Bahan rakor', [side, ringk, sumRk].every((x) => JSON.stringify(x) === JSON.stringify(sumPg)), { sumPg, side, ringk, sumRk });
  ok('Bahan rakor: header portofolio tanpa delay/at risk + bagian Program diam', !/delay|at risk/i.test(rk0) && /Program diam \(> 14 hari\)[\s\S]*3\.4 Inovasi & riset — tidak ada aktivitas sejak/.test(rk0), rk0.slice(0, 400));
  // Ringkasan eksekutif
  ok('Ringkasan: kalimat utama fakta + kotak 🚩/lewat deadline + milestone + arahan', /^\d+ tugas open di \d+ program · 3 dieskalasi · \d+ dari \d+ milestone jatuh tempo tercapai\.$/.test((await p.textContent('.headline')).trim()) && /Kendala 🚩 \d+ · 1 > 5 hari kerja/.test(rs) && /Lewat deadline \d+ · 2 > 3 hari \(dieskalasi\)/.test(rs) && /Milestone jatuh tempo tercapai/.test(rs) && /Arahan belum ditindaklanjuti/.test(rs), [await p.textContent('.headline'), rs.slice(0, 600)]);
  const eskR = await p.$$eval('.att [data-t]', (L) => L.map((e) => e.dataset.t));
  ok('Ringkasan: perlu perhatian per tugas, paling lama dulu (kendala 14 hari → lewat 5 hari)', eskR[0] === tKd && eskR.length === 3 && eskR.includes(tLate5) && eskR.includes(aLt), eskR);
  ok('Ringkasan: program diam di daftar perhatian; 13 hari tidak', /3\.4 Inovasi & riset — tidak ada aktivitas 15 hari/.test(rs) && !/3\.5 Data & analitik — tidak ada aktivitas/.test(rs));
  ok('Ringkasan: peta program berupa tabel Program · Open · 🚩 · Lewat · Aktivitas terakhir + "Belum ada tugas"', (await p.$$('table.peta')).length === 4 && /Program Open 🚩 Lewat Aktivitas terakhir/.test(rs) && /Belum ada tugas: /.test(rs) && !(await p.$('.tile')));
  ok('Ringkasan: capaian 30 hari memuat tugas prioritas yang oke + cuplikan catatan', /Capaian 30 hari terakhir.*Uji sorotan ditutup oke FS.*Laporan FS tahap 1/.test(rs), rs.slice(rs.indexOf('Capaian 30'), rs.indexOf('Capaian 30') + 300));
  ok('Ringkasan: milestone 90 hari tetap', /Milestone 90 hari/.test(rs) && !/prasyarat/.test(rs));
  const eskK = await p.evaluate(() => allMsgs().filter((m) => m.id.startsWith('esk:')).map((m) => m.id.split(':')[1]));
  ok('eskalasi di Ringkasan = butir eskalasi Kotak masuk Manager (isEskalasi)', JSON.stringify([...eskK].sort()) === JSON.stringify([...eskR].sort()), { eskK, eskR });
  await p.screenshot({ path: SHOT + '/5_ringkasan_manager.png', fullPage: true });
  await p.click(`.att [data-t="${tKd}"]`); await p.waitForSelector('#tF');
  ok('Ringkasan: klik butir eskalasi → rincian tugas', /Draft MoU offtaker/.test(await p.inputValue('#fJ')));
  await p.keyboard.press('Escape'); await p.waitForTimeout(150);
  await p.goto(BASE + '/dashboard.html#program'); await p.waitForSelector('.pc');
  await p.click(`.pc[data-sg=s32] .srt[data-t="${aLt}"]`); await p.waitForSelector('#tF');
  ok('Portofolio: klik baris tugas → pop-up rincian tugas', /Uji sorotan lewat deadline FS/.test(await p.inputValue('#fJ')) && /#program/.test(p.url()));
  await p.keyboard.press('Escape'); await p.waitForTimeout(150);
  await p.click('.pc[data-sg=s32] .pcn');
  await p.waitForTimeout(300);
  ok('Portofolio: klik kartu di luar baris → Timeline program', /#timeline/.test(p.url()) && (await p.evaluate(() => scope)) === 's32', p.url());
  await p.evaluate(() => { scope = ''; render(); });

  // Bahan rakor
  await p.goto(BASE + '/dashboard.html#kotak'); await p.waitForSelector('[data-rakor]');
  await p.click('[data-rakor]'); await p.waitForSelector('#rkBody');
  const rk = await p.textContent('#rkBody');
  ok('Bahan rakor per portofolio: Selesai & oke 7 hari · 🚩 Kendala · Lewat deadline · Deadline 7 hari', /Selesai & oke 7 hari terakhir/.test(rk) && /🚩 Kendala/.test(rk) && /Lewat deadline/.test(rk) && /Deadline 7 hari ke depan/.test(rk));
  ok('Bahan rakor: Keputusan dibutuhkan (review) · Arahan · Agenda 7 hari', /Keputusan dibutuhkan/.test(rk) && /Arahan belum ditindaklanjuti/.test(rk) && /Rakor mingguan Bidang SPB Bio/.test(rk));
  await p.screenshot({ path: SHOT + '/2_bahan_rakor.png' });
  await p.click('#mBox [data-close]');

  // Laporan mingguan
  await p.click('[data-new]').catch(() => {}); await p.keyboard.press('Escape');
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
  ok('Aturan: tiga aturan emas sesuai spec', /Satu tugas, satu PIC, satu deadline/.test(ak) && /Ada kendala\? Tandai 🚩/.test(ak) && /Selesai atau tidak bisa\? Tutup dengan catatan, Manager menilai/.test(ak));

  console.log('Isna (anggota)');
  const q = await login('isna');
  await q.goto(BASE + '/dashboard.html#kotak'); await q.waitForSelector('[data-kb=act]');
  const qa = await tab(q, 'act');
  ok('PIC: Lewat deadline ≤ 3 hari', /Lewat deadline 2 hari[\s\S]*Rekap realisasi/.test(qa), qa.slice(0, 200));
  const qi = await tab(q, 'info');
  ok('PIC: Tugas baru dari Manager (info, tanpa tombol Terima)', /Tugas baru diberikan/.test(qi) && /Tolong siapkan rekap harga|Rekap realisasi/.test(qi) && !(await q.$('[data-a=tterima]')));
  ok('PIC: Sudah oke', /Sudah oke[\s\S]*(Notulen rakor|Update risk register)/.test(qi));
  ok('PIC: Deadline 3 hari ke depan', /Deadline 3 hari ke depan[\s\S]*Susun TOR/.test(qi));
  ok('panel kanan "Tugas saya" tanpa skor kinerja', /Tugas saya/.test(await viewTxt(q)) && !/Kinerja saya|Nilai minggu|Skor/.test(await viewTxt(q)));
  // ajukan pengalihan PIC
  await q.goto(BASE + '/dashboard.html#tugas'); await q.waitForSelector('.board');
  await q.click(`[data-id="${tLate2}"] h3`); await q.waitForSelector('#fAlih'); await q.click('#fAlih'); await q.waitForSelector('#aF');
  await q.selectOption('#aP', tut); await q.fill('#aW', 'Beban kerja penuh sampai pertengahan Desember'); await q.click('#aF button[type=submit]'); await q.waitForTimeout(700);
  ok('permintaan pengalihan PIC tersimpan', (await sql("select * from permintaan where jenis='pic' and status='menunggu'")).length === 1);

  console.log('Manager memutus pengalihan PIC; Tutuko & VP');
  await p.goto(BASE + '/dashboard.html#kotak'); await p.reload(); await p.waitForSelector('[data-kb=acc]');
  await tab(p, 'acc');
  await p.click('[data-a=rok]'); await p.waitForTimeout(1200);
  ok('pengalihan PIC disetujui → PIC berubah lewat RPC, permintaan disetujui', (await sql('select pic_id from tugas where id=$1', [tLate2]))[0].pic_id === tut && (await sql("select status from permintaan where jenis='pic'"))[0].status === 'disetujui');
  const r = await login('tutuko');
  await r.goto(BASE + '/dashboard.html#kotak'); await r.waitForSelector('[data-kb=act]');
  const ra = await tab(r, 'act');
  ok('PIC: ↩ Dikembalikan + catatan Manager', /↩ Dikembalikan[\s\S]*Pakai data Dinas Pertanian/.test(ra), ra.slice(0, 200));
  const vpP = await login('anita.puspitasari');
  await vpP.goto(BASE + '/dashboard.html#kotak'); await vpP.waitForSelector('[data-kb=info]');
  ok('pemberi tugas (VP): Judul tugas diubah', /Judul tugas diubah[\s\S]*Siapkan bahan paparan Bio-H2 untuk rapat Direksi/.test(await tab(vpP, 'info')));

  console.log('Tanpa status program (RAG) di semua menu, semua role');
  const RAG = /\b(Delay|At risk|On track|Status program)\b/, RAG_EN = /\b(Delayed|At risk|On track|Program status)\b/;
  const scanBody = async (pg, RE) => {
    const hit = [];
    for (const v of ['kotak', 'catatan', 'tugas', 'timeline', 'riwayat', 'tim', 'agenda', 'strategis', 'program', 'grup', 'pengguna', 'aktivitas', 'akses']) {
      await pg.goto(BASE + '/dashboard.html#' + v); await pg.waitForTimeout(300);
      const tx = await pg.evaluate(() => document.body.innerText);
      const m = tx.match(RE); if (m) hit.push(v + ': …' + tx.slice(Math.max(0, m.index - 60), m.index + 40));
    }
    return hit;
  };
  for (const [nm, pg] of [['Manager', p], ['anggota', q], ['VP', vpP]]) { const h = await scanBody(pg, RAG); ok(nm + ': tidak ada teks Delay/At risk/On track/Status program', h.length === 0, h); }
  for (const [nm, pg] of [['anggota', q], ['vp', vpP]]) {
    await pg.goto(BASE + '/dashboard.html#program'); await pg.waitForSelector('.pc'); await pg.screenshot({ path: SHOT + '/6_portofolio_' + nm + '.png', fullPage: true });
    await pg.goto(BASE + '/dashboard.html#strategis'); await pg.waitForSelector('.kpis'); await pg.screenshot({ path: SHOT + '/7_ringkasan_' + nm + '.png', fullPage: true });
  }
  console.log('Pindai istilah lama di semua menu (ID & EN)');
  const VIEWS = ['kotak', 'catatan', 'tugas', 'timeline', 'riwayat', 'tim', 'agenda', 'strategis', 'program', 'grup', 'pengguna', 'aktivitas', 'akses'];
  const scan = async (pg, RE) => {
    const hit = [];
    for (const v of VIEWS) {
      await pg.goto(BASE + '/dashboard.html#' + v); await pg.waitForTimeout(350);
      const tx = (await pg.textContent('main')).replace(/\s+/g, ' ');
      const m = tx.match(RE); if (m) hit.push(v + ': …' + tx.slice(Math.max(0, m.index - 60), m.index + 40) + '…');
      for (const k of ['acc', 'act', 'info']) if (v === 'kotak') { await pg.click(`[data-kb=${k}]`).catch(() => {}); await pg.waitForTimeout(150); const t2 = await pg.textContent('main'); const m2 = t2.match(RE); if (m2) hit.push('kotak/' + k + ': …' + t2.slice(Math.max(0, m2.index - 60), m2.index + 40)); }
    }
    return hit;
  };
  ok('ID: tidak ada sisa tag/dependensi/checklist/skor/toleransi/durasi/perpanjangan/pembatalan/status lama', (await scan(p, LAMA_ID)).length === 0, await scan(p, LAMA_ID));
  const pe = await login('akhmad.kunio', 'en');
  ok('EN: tidak ada sisa istilah lama', (await scan(pe, LAMA_EN)).length === 0, await scan(pe, LAMA_EN));
  { const h = await scanBody(pe, RAG_EN); ok('EN: tidak ada teks Delayed/At risk/On track/Program status', h.length === 0, h); }
  await pe.goto(BASE + '/dashboard.html#strategis'); await pe.waitForSelector('.kpis'); await pe.screenshot({ path: SHOT + '/8_ringkasan_manager_en.png', fullPage: true });
  await pe.goto(BASE + '/dashboard.html#program'); await pe.waitForSelector('.pc'); await pe.screenshot({ path: SHOT + '/9_portofolio_manager_en.png', fullPage: true });
  ok('tidak ada galat JavaScript', errs.length === 0, errs);
  await browser.close(); srv.kill(); await pool.end();
  console.log(`\n${pass} lulus, ${fail} gagal`); process.exit(fail ? 1 : 0);
})().catch(async e => { console.error(e); process.exit(1); });
