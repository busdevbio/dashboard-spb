// Tangkapan layar 1440 px tema terang untuk sesi istilah "activity" & review Terima/Kembalikan
// (docs/spec-dua-manager-tim.md §9 sesi 1). HANYA lokal.
// Pakai: ./reset.sh && node seed-mockup.js && node seed-mockup-tugas.js && node seed-mockup-agenda.js
//        lalu (server di port 8790 menyala: PORT=8790 node ui-server.js) node tangkap-istilah.js <folder>
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { Pool } = require('pg');
const BASE = 'http://localhost:' + (process.env.PORT || 8790);
const OUT = process.argv[2] || '/tmp/tangkap-istilah';
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const pool = new Pool({ host: 'localhost', user: 'postgres', password: 'pg', database: 'spb' });
  // akun Sekretaris VP = Super Admin tanpa penerima eskalasi
  if (!(await pool.query("select 1 from pengguna where username='sekretaris'")).rows.length) {
    const id = (
      await pool.query('insert into auth.users(email,raw_user_meta_data) values($1,$2) returning id', [
        'sekretaris@plnepi.co.id',
        { username: 'sekretaris', nama: 'Sari Wulandari' },
      ])
    ).rows[0].id;
    await pool.query(
      "update pengguna set peran='superadmin',penerima_eskalasi=false,jabatan='Sekretaris VP',aktif=true,wajib_ganti_password=false where id=$1",
      [id],
    );
  }
  await pool.end();
  const browser = await chromium.launch();
  const errs = [];
  const login = async (user) => {
    const c = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 1,
      locale: 'id-ID',
      timezoneId: 'Asia/Jakarta',
    });
    const p = await c.newPage();
    p.on('pageerror', (e) => errs.push(user + ': ' + e.message));
    await p.goto(BASE + '/index.html');
    await p.fill('#lUser', user);
    await p.fill('#lPass', 'Rahasia123');
    await p.click('#lBtn');
    await p.waitForURL(/dashboard\.html/);
    await p.waitForSelector('#app:not([hidden])');
    return p;
  };
  const tunggu = (p) => p.waitForTimeout(500);
  const foto = async (p, nama, full = true) => {
    await tunggu(p);
    await p.screenshot({ path: path.join(OUT, nama + '.png'), fullPage: full });
    console.log('  ' + nama);
  };
  const buka = async (p, hash) => {
    await p.evaluate((h) => (location.hash = h), hash);
    await tunggu(p);
  };
  const tutupPopup = async (p) => {
    await p.keyboard.press('Escape');
    await tunggu(p);
  };

  // ---- Manager ----
  console.log('Manager');
  let p = await login('akhmad.kunio');
  await buka(p, '#kotak');
  await foto(p, 'manager-kotak-masuk');
  await buka(p, '#tugas');
  await p.click('#subnav [data-sl=papan]');
  await foto(p, 'manager-activity-kanban');
  // form activity yang menunggu review: tombol ✓ Terima / ↩ Kembalikan
  const rv = await p.$('.col[data-kol=menunggu_review] .cd');
  if (rv) {
    await rv.click();
    await p.waitForSelector('#tF');
    await foto(p, 'manager-form-activity-review', false);
    await tutupPopup(p);
  }
  await p.click('#tadd');
  await p.waitForSelector('#tF');
  await foto(p, 'manager-form-tambah-activity', false);
  await tutupPopup(p);
  await p.click('#subnav [data-sl=daftar]');
  await foto(p, 'manager-activity-daftar');
  await buka(p, '#riwayat');
  await foto(p, 'manager-activity-riwayat');
  await buka(p, '#tim');
  await foto(p, 'manager-beban-kerja');
  await buka(p, '#program');
  await foto(p, 'manager-portofolio-minggu-ini');
  await buka(p, '#strategis');
  await foto(p, 'manager-ringkasan-eksekutif');
  await buka(p, '#akses');
  await foto(p, 'manager-aturan-hak-akses');
  await buka(p, '#panduan');
  await foto(p, 'manager-panduan');
  await buka(p, '#tugas');
  await p.click('#tcopy');
  await p.waitForTimeout(800);
  await foto(p, 'manager-bahan-rakor', false);
  await tutupPopup(p);
  await buka(p, '#kotak');
  await p.click('[data-lap]');
  await p.waitForTimeout(1200);
  await foto(p, 'manager-laporan-mingguan', false);
  await p.context().close();

  // ---- Anggota ----
  console.log('Anggota');
  p = await login('isna');
  await buka(p, '#kotak');
  await foto(p, 'anggota-kotak-masuk');
  await buka(p, '#tugas');
  await foto(p, 'anggota-activity-kanban');
  await p.context().close();

  // ---- VP ----
  console.log('VP');
  p = await login('anita.puspitasari');
  await buka(p, '#kotak');
  await foto(p, 'vp-kotak-masuk');
  await buka(p, '#strategis');
  await foto(p, 'vp-ringkasan-eksekutif');
  await buka(p, '#tim');
  await foto(p, 'vp-beban-kerja');
  await p.context().close();

  // ---- Sekretaris VP ----
  console.log('Sekretaris');
  p = await login('sekretaris');
  await buka(p, '#kotak');
  await foto(p, 'sekretaris-kotak-masuk');
  await buka(p, '#tugas');
  await foto(p, 'sekretaris-activity-kanban');
  await p.context().close();

  // ---- halaman login ----
  const c = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  p = await c.newPage();
  await p.goto(BASE + '/index.html');
  await foto(p, 'login', false);
  await browser.close();
  if (errs.length) {
    console.log('GALAT:\n' + errs.join('\n'));
    process.exit(1);
  }
})();
