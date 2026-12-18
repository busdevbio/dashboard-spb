// Uji terima tab Tugas (spec penyederhanaan §13) di Chrome headless + tangkapan layar.
// Pakai: ./reset.sh && node ui-tugas.test.js [folder_tangkapan_layar]
const fs = require('fs');
const { chromium } = require(fs.existsSync('/opt/npm-tools/node_modules/playwright') ? '/opt/npm-tools/node_modules/playwright' : 'playwright');
const { Pool } = require('pg');
const { spawn } = require('child_process');
const pool = new Pool({ host: 'localhost', user: 'postgres', password: 'pg', database: 'spb' });
const sql = async (q, p) => (await pool.query(q, p)).rows;
const SHOT = process.argv[2] || '/tmp';
let pass = 0, fail = 0;
const ok = (n, b, x) => { if (b) { pass++; console.log('  ✓', n); } else { fail++; console.log('  ✗', n, x === undefined ? '' : String(JSON.stringify(x)).slice(0, 300)); } };
const BASE = 'http://localhost:8791';
async function rpc(uid, q, p) {
  const c = await pool.connect();
  try {
    await c.query('begin'); await c.query('set local role authenticated');
    await c.query("select set_config('request.jwt.claims',$1,true)", [JSON.stringify({ sub: uid, role: 'authenticated' })]);
    const r = await c.query(q, p); await c.query('commit'); return r.rows[0];
  } catch (e) { await c.query('rollback'); throw e; } finally { c.release(); }
}
(async () => {
  const srv = spawn('node', [__dirname + '/ui-server.js'], { stdio: 'inherit', env: { ...process.env, PORT: '8791' } });
  await new Promise(r => setTimeout(r, 800));
  const td = (await sql("select hari_ini()::text d"))[0].d, add = n => { const x = new Date(td + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  const mk = async (email, meta, set) => { const id = (await sql('insert into auth.users(email,raw_user_meta_data) values($1,$2) returning id', [email, meta]))[0].id; await sql(`update pengguna set ${set},aktif=true,wajib_ganti_password=false where id=$1`, [id]); return id; };
  const mgr = await mk('akhmad.kunio@plnepi.co.id', { username: 'akhmad.kunio', nama: 'Akhmad Kunio' }, "peran='superadmin',penerima_eskalasi=true,jabatan='Manager Renstra Bio'");
  const isna = await mk('isna@plnepi.co.id', { username: 'isna', nama: 'Isna Rahmawati' }, "peran='anggota',jabatan='Officer Renstra Bio'");
  const tut = await mk('tutuko@plnepi.co.id', { username: 'tutuko', nama: 'Tutuko Prasetyo' }, "peran='anggota',jabatan='Officer Pemasaran Bio'");
  // data contoh lewat RPC (sama dengan yang dipakai web)
  const T = async (uid, o) => (await rpc(uid, 'select * from tambah_tugas(p_judul=>$1,p_program_id=>$2,p_pic_id=>$3,p_mulai=>$4,p_tenggat=>$5,p_prioritas=>$6,p_milestone=>$7,p_tautan=>$8)',
    [o.j, o.p, o.pic || uid, o.m || td, o.t || add(7), !!o.pr, !!o.ms, o.l || ''])).id;
  const a1 = await T(mgr, { j: 'Rekap realisasi vs komitmen kontrak pemasok November', p: 's11', pic: isna, pr: true, t: add(5), l: 'https://contoh.sharepoint.com/rekap' });
  const a2 = await T(mgr, { j: 'Kajian harga keekonomian BioCNG untuk PLTD', p: 's22', pic: isna, ms: true, m: add(-10), t: add(-2) });
  const a3 = await T(isna, { j: 'Susun TOR pengadaan cangkang sawit PLTU Jeranjang', p: 's12', m: add(3), t: add(12) });
  // activity yang dicek di bagian anggota harus ber-PIC Isna: anggota hanya melihat activity-nya sendiri (spec dua-manager §3)
  const a4 = await T(isna, { j: 'Draft MoU offtaker biochar dengan mitra industri', p: 's24', t: add(9) });
  await rpc(isna, "select set_kendala($1,'Mitra belum mengirim draft term sheet, butuh dorongan VP')", [a4]);
  const a5 = await T(isna, { j: 'Update risk register unit Q4', p: 's43', m: add(-8), t: add(-1) });
  await rpc(isna, "select tutup_tugas($1,'selesai','Risk register Q4 sudah diperbarui dan dikirim ke fungsi MR','https://contoh.sharepoint.com/risk')", [a5]);
  const a6 = await T(isna, { j: 'Pemetaan sumber sekam padi Jawa Barat', p: 's15', m: add(-12), t: add(-3) });
  await rpc(isna, "select tutup_tugas($1,'tidak_bisa','Data BPS per kabupaten belum dirilis')", [a6]);
  await rpc(mgr, "select review_tugas($1,'ok')", [a6]);

  const browser = await chromium.launch(fs.existsSync('/usr/bin/google-chrome') ? { executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] } : {});
  const errs = [];
  const login = async (user) => {
    const c = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
    const p = await c.newPage();
    p.on('pageerror', e => errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error' && !/fonts\.g|Failed to load resource/.test(m.text())) errs.push(m.text()); });
    await p.goto(BASE + '/index.html'); await p.fill('#lUser', user); await p.fill('#lPass', 'Rahasia123'); await p.click('#lBtn');
    await p.waitForURL(/dashboard\.html/); await p.waitForSelector('#app:not([hidden])');
    return p;
  };
  const kol = async (p, k) => p.textContent(`[data-kol=${k}]`);
  const row = async id => (await sql('select * from tugas where id=$1', [id]))[0];

  console.log('Isna (anggota)');
  let p = await login('isna');
  await p.goto(BASE + '/dashboard.html#tugas'); await p.waitForSelector('.board.b4');
  ok('Kanban 4 kolom: Belum dimulai · On progress · Menunggu review · Selesai', (await p.$$eval('.board.b4 .col .ch h2', x => x.map(e => e.textContent))).join('|') === 'Belum dimulai|On progress|Menunggu review|Selesai');
  ok('sub-tab: Kanban · Daftar · Riwayat (Timeline disembunyikan; Beban kerja hanya Manager/VP)', (await p.$$eval('#subnav button', x => x.map(e => e.textContent))).join('|') === 'Kanban|Daftar|Riwayat');
  ok('mulai besok → Belum dimulai (tanggal mulai di tooltip deadline)', (await kol(p, 'belum_dimulai')).includes('Susun TOR pengadaan') && /mulai \d\d\/\d\d\/\d{4}/.test(await p.$eval(`[data-kol=belum_dimulai] .due`, e => e.title)));
  ok('mulai hari ini → On progress', (await kol(p, 'on_progress')).includes('Rekap realisasi'));
  ok('kartu tertutup: "ditutup dd/mm" (menunggu review), "tidak selesai dd/mm" (selesai)', /ditutup \d\d\/\d\d/.test(await kol(p, 'menunggu_review')) && /tidak selesai \d\d\/\d\d/.test(await kol(p, 'selesai')));
  ok('kartu kendala: ikon bendera + kotak teks kendala + garis merah', !!(await p.$('[data-kol=on_progress] .cd.kend h3 svg.flag')) && /Mitra belum mengirim/.test(await p.textContent('[data-kol=on_progress] .cd .kdl')));
  ok('lewat deadline: "lewat n hari" merah, kartu bergaris merah', !!(await p.$('.cd.kend .due.bad')) && /lewat \d+ hari/.test(await p.textContent('.cd.kend .due.bad')));
  ok('kartu tanpa tombol (spec tampilan §7): aksi lewat form tugas', (await p.$$('.cd button, .cd a')).length === 0);
  ok('label Prioritas di kartu; ◆ milestone tugas tidak tampil lagi (milestone = target ◆)', /Prioritas/.test(await p.textContent(`[data-id="${a1}"] .cpri`)) && !(await p.$(`[data-id="${a2}"] .msk`)));
  ok('anggota tidak melihat tombol ✓/↩ review', (await p.$$('[data-rv]')).length === 0);
  const txt = await p.textContent('#view');
  ok('tidak ada sisa tag, checklist, toleransi, perpanjangan, durasi, inisiatif di tab Tugas', !/Tag populer|#[a-z]|checklist|toleransi|Perpanjangan|durasi|inisiatif|Sembunyikan selesai/i.test(txt), txt.match(/Tag populer|#[a-z]+|checklist|toleransi|Perpanjangan|durasi|inisiatif|Sembunyikan selesai/i));

  // form Tambah: judul saja < 30 detik, program ditebak
  const t0 = Date.now();
  await p.click('#tadd'); await p.waitForSelector('#tF');
  ok('form Tambah satu layar tanpa "Rincian lainnya", tanpa Milestone untuk anggota', !(await p.$('#tF details')) && !(await p.$('#fMs')) && !!(await p.$('#fP')));
  ok('default: PIC saya (terkunci), mulai hari ini, deadline +7', (await p.inputValue('#fPic')) === isna && (await p.$eval('#fPic', e => e.disabled)) && (await p.inputValue('#fM0')) === td && (await p.inputValue('#fT')) === add(7));
  await p.fill('#fJ', 'Evaluasi performa pemasok kontrak cangkang');
  ok('jenis pekerjaan ditebak dari judul (Kontrak & pengadaan)', (await p.getAttribute('[data-jk=kontrak_pengadaan]', 'aria-pressed')) === 'true');
  await p.screenshot({ path: SHOT + '/2_form_tambah.png' });
  await p.fill('#fL', 'http://tidak-aman.id/file'); await p.click('#tF button[type=submit]'); await p.waitForTimeout(200);
  ok('link non-https ditolak di web', /https/.test(await p.textContent('#fM')));
  await p.fill('#fL', '');
  await p.fill('#fT', add(-1)); await p.click('#tF button[type=submit]'); await p.waitForTimeout(200);
  ok('deadline < mulai ditolak', /Deadline harus/.test(await p.textContent('#fM')));
  await p.fill('#fT', add(7)); await p.click('#tF button[type=submit]'); await p.waitForSelector('#tF', { state: 'detached' });
  const dt = (Date.now() - t0) / 1000;
  let n1 = (await sql("select * from tugas where judul like 'Evaluasi performa%'"))[0];
  ok(`buat tugas dengan judul saja < 30 detik (${dt.toFixed(1)} s), tersimpan open`, n1 && n1.keadaan === 'open' && n1.jenis_pekerjaan === 'kontrak_pengadaan' && dt < 30, n1);

  // tugas 30 hari
  await p.click('#tadd'); await p.waitForSelector('#tF');
  await p.fill('#fJ', 'Kajian kelayakan hub biomassa Sulawesi'); await p.fill('#fT', add(30)); await p.click('#tF button[type=submit]'); await p.waitForSelector('#tF', { state: 'detached' });
  const n30 = (await sql("select * from tugas where judul like 'Kajian kelayakan hub%'"))[0];
  ok('tugas 30 hari tersimpan tanpa persetujuan Manager', n30 && n30.keadaan === 'open' && n30.durasi_status !== 'menunggu', n30);

  // kendala dari form tugas (klik kartu → Kendala)
  await p.click(`[data-id="${n1.id}"] h3`); await p.waitForSelector('#tF'); await p.click('#fKd2'); await p.waitForSelector('#kF');
  await p.click('#kF button[type=submit]'); await p.waitForTimeout(200);
  ok('kendala kosong ditolak', /wajib/.test(await p.textContent('#kF .fmsg')));
  await p.fill('#kT', 'Data realisasi dari pemasok belum lengkap, butuh bantuan Pak Tutuko'); await p.click('#kF button[type=submit]'); await p.waitForSelector('#kF', { state: 'detached' });
  ok('kendala dari form → bendera + teks kendala di kartu', /Data realisasi/.test(await p.textContent(`[data-id="${n1.id}"] .kdl`)) && !!(await p.$(`[data-id="${n1.id}"] svg.flag`)));
  await p.click(`[data-id="${n1.id}"] h3`); await p.waitForSelector('#tF'); await p.click((await p.$('#fKd2')) ? '#fKd2' : '#fKd'); await p.waitForSelector('#kOk'); await p.click('#kOk'); await p.waitForSelector('#kF', { state: 'detached' });
  ok('"Kendala teratasi" menghapus bendera', !(await p.$(`[data-id="${n1.id}"] .kdl`)));
  const rw = (await sql('select aksi,sumber from tugas_riwayat where tugas_id=$1 order by pada', [n1.id])).map(r => r.aksi + '/' + r.sumber);
  ok('kendala diisi & teratasi tercatat di riwayat (sumber web)', rw.includes('kendala_diisi/web') && rw.includes('kendala_teratasi/web'), rw);

  // geser deadline lewat form Ubah
  await p.click(`[data-id="${n1.id}"] h3`); await p.waitForSelector('#tF');
  ok('form Ubah: tombol Selesaikan, tanpa Batalkan/Ajukan pembatalan', !!(await p.$('#fTutup')) && (await p.textContent('#fTutup')) === 'Selesaikan' && !/Batalkan tugas|pembatalan/i.test(await p.textContent('#tF')));
  await p.fill('#fT', add(20)); await p.click('#tF button[type=submit]'); await p.waitForSelector('#tF', { state: 'detached' });
  n1 = await row(n1.id);
  ok('geser deadline bebas; deadline awal tetap; tercatat', n1.tenggat.toISOString().slice(0, 10) !== n1.tenggat_awal.toISOString().slice(0, 10) && +(await sql('select count(*) n from tugas_riwayat_tenggat where tugas_id=$1', [n1.id]))[0].n === 1);
  await p.click(`[data-id="${n1.id}"] h3`); await p.waitForSelector('#tF');
  ok('form Ubah menampilkan "Deadline awal … (bergeser +13 hari)"', /Deadline awal .* \(bergeser \+13 hari\)/.test(await p.textContent('#tF')));
  await p.click('#tF [data-close]');

  // tutup tugas
  await p.click(`[data-id="${a1}"] h3`); await p.waitForSelector('#tF'); await p.click('#fTutup'); await p.waitForSelector('#xF');
  await p.check('input[name=xH][value=tidak_bisa]'); await p.click('#xF button[type=submit]'); await p.waitForTimeout(200);
  ok('Tutup "Tidak bisa" tanpa catatan → ditolak (web)', /wajib/.test(await p.textContent('#xF .fmsg')) && (await row(a1)).keadaan === 'open');
  await p.check('input[name=xH][value=selesai]'); await p.click('#xF button[type=submit]'); await p.waitForTimeout(200);
  ok('Tutup "Selesai" tanpa catatan → ditolak (web)', /wajib/.test(await p.textContent('#xF .fmsg')) && (await row(a1)).keadaan === 'open');
  await p.fill('#xC', 'Rekap November selesai: 14 dari 17 pemasok memenuhi komitmen volume'); await p.fill('#xL', 'https://contoh.sharepoint.com/rekap-nov');
  await p.screenshot({ path: SHOT + '/3_popup_tutup.png' });
  await p.click('#xF button[type=submit]'); await p.waitForSelector('#xF', { state: 'detached' });
  ok('tugas ditutup → kolom Menunggu review', (await kol(p, 'menunggu_review')).includes('Rekap realisasi') && (await row(a1)).review === 'menunggu');
  ok('aktivitas tercatat tanpa galat simpan (log_aktivitas)', +(await sql('select count(*) n from log_aktivitas where pengguna_id=$1', [isna]))[0].n >= 5 && !/tidak tersimpan/.test(await p.textContent('#toast')));
  await p.goto(BASE + '/dashboard.html#riwayat'); await p.waitForSelector('#rbody table');
  ok('Riwayat berisi semua yang ditutup (termasuk menunggu review)', /Rekap realisasi[\s\S]*Menunggu review/.test(await p.textContent('#rbody')) && (await p.textContent('#rbody')).includes('Pemetaan sumber sekam'));
  ok('Riwayat tanpa bagian "Dibatalkan"', !/Dibatalkan/.test(await p.textContent('#rbody')));
  ok('anggota menilai lewat RPC ditolak', await p.evaluate(async id => { try { await DB.tugas('review_tugas', { p_id: id, p_keputusan: 'ok' }); return false; } catch (e) { return /Hanya Manager/.test(e.message); } }, a1));
  ok('anggota mengisi milestone lewat RPC ditolak', await p.evaluate(async id => { try { await DB.tugas('ubah_tugas', { p_id: id, p_perubahan: { milestone: true } }); return false; } catch (e) { return /Milestone hanya/.test(e.message); } }, n1.id));
  await p.goto(BASE + '/dashboard.html#tim').catch(() => {}); await p.waitForTimeout(300);
  ok('anggota tidak membuka Beban kerja', !/Peta beban/.test(await p.textContent('#view')));

  console.log('Manager');
  p = await login('akhmad.kunio');
  await p.goto(BASE + '/dashboard.html#tugas'); await p.waitForSelector('.board.b4');
  // mulai besok → pindah sendiri saat tanggalnya tiba (tanggal mulai digeser ke hari ini)
  await sql('update tugas set mulai=$2 where id=$1', [a3, td]);
  await p.reload(); await p.waitForSelector('.board.b4');
  ok('tugas Belum dimulai pindah sendiri ke On progress saat tanggal mulai tiba', (await kol(p, 'on_progress')).includes('Susun TOR pengadaan'));
  await p.click(`[data-id="${a1}"] h3`); await p.waitForSelector('#tF');
  ok('Manager melihat tombol ✓/↩ di form tugas yang menunggu review', (await p.$$('#tF [data-fr]')).length === 2);
  await p.click('#tF [data-close]');
  await p.screenshot({ path: SHOT + '/1_kanban.png' });
  await p.click(`[data-id="${a1}"] h3`); await p.waitForSelector('#tF'); await p.click('#tF [data-fr=back]'); await p.waitForSelector('#rF');
  await p.fill('#rC', 'Tambahkan rincian per PLTU dan pemasok yang belum memenuhi komitmen');
  await p.screenshot({ path: SHOT + '/4_review_manager.png' });
  await p.fill('#rC', '');
  await p.click('#rF [data-k=belum_oke]'); await p.waitForTimeout(200);
  ok('↩ tanpa catatan → ditolak', /wajib/.test(await p.textContent('#rF .fmsg')) && (await row(a1)).review === 'menunggu');
  await p.fill('#rC', 'Tambahkan rincian per PLTU'); await p.click('#rF [data-k=belum_oke]'); await p.waitForSelector('#rF', { state: 'detached' });
  ok('↩ dengan catatan → kembali open, catatan tampil di kartu', (await row(a1)).keadaan === 'open' && /Dikembalikan: Tambahkan rincian per PLTU/.test(await p.textContent(`[data-id="${a1}"]`)));
  await p.click(`[data-id="${a5}"] h3`); await p.waitForSelector('#tF'); await p.click('#tF [data-fr=ok]'); await p.waitForSelector('#rF'); await p.click('#rF [data-k=ok]'); await p.waitForSelector('#rF', { state: 'detached' });
  ok('✓ → kolom Selesai, review ok', (await kol(p, 'selesai')).includes('Update risk register') && (await row(a5)).review === 'ok');
  await p.click('#tadd'); await p.waitForSelector('#tF');
  ok('Manager: form tanpa centang Milestone (milestone = target ◆), ada dropdown Untuk target', !(await p.$('#fMs')) && !!(await p.$('#fTg')));
  await p.click('#tF [data-close]');
  // hapus tugas yang sudah ditutup (Manager)
  await p.click(`[data-id="${a6}"] h3`); await p.waitForSelector('#fHapus');
  await p.click('#fHapus'); await p.waitForSelector('#hF');
  await p.click('#hF button[type=submit]'); await p.waitForTimeout(200);
  ok('hapus tanpa alasan ditolak di web', /wajib/.test(await p.textContent('#hF .fmsg')));
  await p.fill('#hA', 'Tugas uji coba');
  await p.screenshot({ path: SHOT + '/7_hapus_tugas.png' });
  await p.click('#hF button[type=submit]'); await p.waitForSelector('#hF', { state: 'detached' });
  ok('Manager menghapus tugas yang sudah ditutup; hilang dari Kanban', !(await row(a6)) && !(await p.$(`[data-id="${a6}"]`)));
  await p.click('#tadd'); await p.waitForSelector('#tF');
  await p.click('#tF [data-close]');
  // rentang Kanban
  const isi = async (k, v) => { await p.fill(`#trng [data-rg=${k}]`, v); await p.dispatchEvent(`#trng [data-rg=${k}]`, 'change'); await p.waitForTimeout(150); };
  await isi('dari', td); await isi('sampai', add(4));
  const dm = (d) => d.slice(8, 10) + '/' + d.slice(5, 7);
  ok('Kanban: rentang Dari–Sampai → keterangan kolom Selesai dd/mm – dd/mm', (await p.textContent('[data-kol=selesai] .chx')) === dm(td) + ' – ' + dm(add(4)));
  await isi('dari', ''); await isi('sampai', '');
  ok('Kanban tanpa rentang: Selesai = 14 hari terakhir', (await p.textContent('[data-kol=selesai] .chx')) === '14 hari terakhir');
  // bar saringan: Saringan lain membuka cari/program/prioritas; centang "paling atas" bawaan aktif
  ok('bar saringan: Saringan lain tertutup, centang paling atas aktif', (await p.$eval('#tfl2', e => e.hidden)) && (await p.isChecked('#tatas')));
  await p.click('#tlain'); await p.waitForTimeout(100);
  ok('Saringan lain dibuka → cari, program, prioritas', !(await p.$eval('#tfl2', e => e.hidden)) && (await p.isVisible('#tq')));
  // saringan per orang diganti saringan tim (spec dua-manager §3): tanpa dropdown PIC
  await p.click('#tlain');
  ok('tanpa dropdown PIC; saringan tim Semua / Renstra / Pengbis', !(await p.$('#tpic')) && (await p.$$('#ttim [data-tim]')).length === 3);
  // Daftar
  await p.click('#subnav [data-sl=daftar]'); await p.waitForSelector('#tbody table');
  ok('Daftar: Kode · Judul · Project · Target · PIC · Mulai · Deadline · ★ · bendera · Kolom', (await p.$$eval('#tbody th', x => x.map(e => e.textContent || (e.querySelector('svg.flag') ? 'bendera' : '')))).join('|') === 'Kode|Judul|Project|Target|PIC|Mulai|Deadline|★|bendera|Kolom');
  // Timeline disembunyikan (target langkah 3): rute lama diarahkan ke Portofolio › Peta target
  await p.goto(BASE + '/dashboard.html#timeline'); await p.waitForTimeout(400);
  ok('rute lama #timeline → Portofolio › Peta target', /#program$/.test(p.url()) && (await p.$eval('#subnav [aria-pressed=true]', e => e.textContent)) === 'Peta target');
  // Beban kerja
  await p.goto(BASE + '/dashboard.html#tim'); await p.waitForSelector('.wlt');
  const bk = await p.textContent('#view');
  ok('Beban kerja: tanpa skor kinerja & inisiatif; ada kolom 🚩 dan peta beban', !/Skor kinerja|inisiatif|Cara menghitung/i.test(bk.replace('Inisiatif sendiri', '')) && /Kendala/.test(bk) && /Peta beban/.test(bk));
  // menu lain tetap terbuka tanpa galat
  for (const v of ['kotak', 'program', 'strategis', 'agenda', 'akses', 'catatan']) { await p.goto(BASE + '/dashboard.html#' + v); await p.waitForTimeout(250); }
  ok('menu lain tetap terbuka tanpa galat JavaScript', errs.length === 0, errs);
  // EN
  await p.evaluate(() => localStorage.setItem('spbLang', 'en')); await p.goto(BASE + '/dashboard.html#tugas'); await p.reload(); await p.waitForSelector('#subnav [data-sl=papan]'); await p.click('#subnav [data-sl=papan]'); await p.waitForSelector('.board.b4');
  const en = await p.textContent('#view');
  ok('EN: teks tab Tugas diterjemahkan', /Not started/.test(en) && /Awaiting review/.test(en) && /Blockers and overdue on top/.test(en) && !/Tutup|Belum dimulai|Menunggu review|Prioritas saja|Semua program|Semua orang|dinilai Manager/.test(en), en.match(/Tutup|Belum dimulai|Menunggu review|Prioritas saja|Semua program|Semua orang|dinilai Manager/));
  ok('tidak ada galat JavaScript', errs.length === 0, errs);
  await browser.close(); srv.kill(); await pool.end();
  console.log(`\n${pass} lulus, ${fail} gagal`); process.exit(fail ? 1 : 0);
})().catch(async e => { console.error(e); process.exit(1); });
