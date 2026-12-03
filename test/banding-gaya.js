// Banding gaya: pastikan perubahan style.css tidak mengubah tampilan.
// Mengambil gaya akhir (computed style) semua elemen di ±40 keadaan (semua menu, tab, pop-up, slide laporan,
// mode cetak) di desktop dan HP, tema terang dan gelap, dengan dua file CSS, lalu membandingkan per elemen.
// Pakai (database berisi data uji):
//   ./reset.sh && node ui-menu.test.js
//   git show HEAD:style.css > /tmp/gaya-lama.css && node banding-gaya.js /tmp/gaya-lama.css ../style.css
// Menu Aktivitas tidak dibandingkan (isinya bertambah setiap putaran). Jalankan dua kali bila hasilnya
// berbeda total: putaran pertama pada database baru menyiapkan satu tugas "menunggu review".
const fs = require('fs');
const { chromium } = require(fs.existsSync('/opt/npm-tools/node_modules/playwright') ? '/opt/npm-tools/node_modules/playwright' : 'playwright');
const { spawn } = require('child_process');
const { Pool } = require('pg');
const CSS_A = fs.readFileSync(process.argv[2], 'utf8'),
  CSS_B = fs.readFileSync(process.argv[3], 'utf8');
const BASE = 'http://localhost:8796';
let TD;
const pool = new Pool({ host: 'localhost', user: 'postgres', password: 'pg', database: 'spb' });
// di halaman: tanda tangan gaya per elemen (+ ::before/::after); properti diurutkan agar urutan deklarasi variabel tidak berpengaruh.
// Variabel CSS (--*) tidak dibandingkan: menghapus/mengganti nama variabel bukan perubahan tampilan, efeknya terukur di properti nyata.
const SIG = () => {
  const out = [], els = document.querySelectorAll('body, body *');
  const h = (s) => { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return (x >>> 0).toString(36); };
  const path = (e) => { const p = []; while (e && e !== document.body) { let i = 0, s = e; while ((s = s.previousElementSibling)) i++; p.unshift(e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + ':' + i); e = e.parentElement; } return p.join('>'); };
  const props = (cs) => { const a = []; for (let i = 0; i < cs.length; i++) if (!cs[i].startsWith('--')) a.push(cs[i] + ':' + cs.getPropertyValue(cs[i])); return a.sort(); };
  els.forEach((e) => {
    const a = props(getComputedStyle(e)), b = getComputedStyle(e, '::before'), c = getComputedStyle(e, '::after');
    out.push([path(e), h(a.join(';')) + h(b.content !== 'none' ? props(b).join(';') : '') + h(c.content !== 'none' ? props(c).join(';') : '')]);
  });
  return out;
};
async function ambilSemua(b, CSS, ids) {
  const res = {};
  for (const [wName, vp, tema] of [
    ['desktop', { width: 1440, height: 900 }, 'terang'],
    ['hp', { width: 390, height: 844 }, 'terang'],
    ['desktop-gelap', { width: 1440, height: 900 }, 'gelap'],
    ['hp-gelap', { width: 390, height: 844 }, 'gelap'],
  ]) {
    const ctx = await b.newContext({ viewport: vp, locale: 'id-ID', timezoneId: 'Asia/Jakarta', reducedMotion: 'reduce' });
    await ctx.route('**/style.css*', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: CSS }));
    await ctx.addInitScript((t) => localStorage.setItem('spbTema', t), tema);
    const p = await ctx.newPage();
    // jam browser dipatok (09.00 WIB hari ini): jam login terakhir dan waktu relatif sama di kedua putaran
    await p.clock.setFixedTime(new Date(TD + 'T02:00:00Z'));
    const snap = async (k) => { await p.waitForTimeout(250); res[wName + '/' + k] = await p.evaluate(SIG); };
    const go = async (v) => { await p.evaluate((v) => { location.hash = v; }, v); await p.waitForTimeout(400); };
    const pop = async (k, js, arg) => { await p.evaluate(js, arg); await p.waitForTimeout(300); await snap(k); await p.evaluate(() => closeM()); };
    const tab = async (sel, k) => { const e = await p.$(sel); if (e) { await e.click(); await snap(k); } };
    await p.goto(BASE + '/index.html'); await p.waitForTimeout(300); await snap('login');
    await p.fill('#lUser', 'akhmad.kunio'); await p.fill('#lPass', 'Rahasia123'); await p.click('#lBtn');
    await p.waitForURL(/dashboard/); await p.waitForSelector('#app:not([hidden])');
    for (const v of ['kotak', 'catatan', 'tugas', 'riwayat', 'tim', 'agenda', 'strategis', 'program', 'grup', 'pengguna', 'akses', 'panduan']) {
      await go(v); await snap(v);
      if (v === 'tugas') { await tab('#subnav [data-sl=daftar]', 'tugas-daftar'); await p.click('#subnav [data-sl=papan]'); }
      if (v === 'agenda') { for (const k of ['bulan', 'hari', 'jadwal']) await tab(`#subnav [data-am=${k}]`, 'agenda-' + k); }
      if (v === 'program') { await tab('#subnav [data-pm=peta]', 'program-peta'); await p.click('#subnav [data-pm=minggu]'); }
    }
    if (vp.width < 900) { await p.click('#menuBtn'); await snap('menu-hp'); await p.click('#sideX'); }
    await go('tugas');
    await pop('m-tambah', () => openTask(null));
    await pop('m-ubah', (id) => openTask(id), ids.op);
    await pop('m-ubah-kendala', (id) => openTask(id), ids.kd);
    await pop('m-kendala', (id) => openKendala(id), ids.kd);
    await pop('m-tutup', (id) => openTutup(id), ids.op);
    await pop('m-review', (id) => openReview(id, 'back'), ids.rv);
    await pop('m-tutup-info', (id) => openTask(id), ids.rv);
    await pop('m-rakor', () => rakor());
    await pop('m-lap', () => openLap());
    await pop('m-pesan', () => { compose(); document.getElementById('cTask').click(); });
    await pop('m-agenda', () => newAgenda());
    await go('pengguna'); await pop('m-user', () => editUser(S.users[1].id));
    await go('grup'); await pop('m-grup', () => editGroup('s13'));
    await pop('m-pw', () => changePw(false));
    await p.evaluate(() => { const d = document.createElement('div'); d.id = 'lapuji'; const m0 = monday(today()); d.innerHTML = lapSlides(workers().map((u) => u.id), m0, addDays(m0, 6)) + lapSlides([me.id], m0, addDays(m0, 6)); document.body.appendChild(d); });
    await snap('slides'); await p.evaluate(() => document.getElementById('lapuji').remove());
    await p.emulateMedia({ media: 'print' });
    await p.evaluate(() => { const m0 = monday(today()); let pr = document.getElementById('prt'); if (!pr) { pr = document.createElement('div'); pr.id = 'prt'; document.body.appendChild(pr); } pr.innerHTML = lapSlides([me.id], m0, addDays(m0, 6)); document.body.classList.add('printslides'); });
    await snap('cetak-slide'); await p.evaluate(() => { document.body.classList.remove('printslides'); document.getElementById('prt').innerHTML = ''; });
    await p.evaluate(() => { rakor(); document.body.classList.add('printing'); }); await snap('cetak-rakor');
    await ctx.close();
  }
  return res;
}
(async () => {
  const srv = spawn('node', [__dirname + '/ui-server.js'], { stdio: 'ignore', env: { ...process.env, PORT: '8796' } });
  await new Promise((r) => setTimeout(r, 800));
  const q = async () => (await pool.query("select (select id::text from tugas where keadaan='open' and terkendala_sejak is not null limit 1) kd, (select id::text from tugas where keadaan='open' order by judul limit 1) op, (select id::text from tugas where review='menunggu' limit 1) rv")).rows[0];
  TD = (await pool.query('select hari_ini()::text d')).rows[0].d;
  let ids = await q();
  if (!ids.rv) { // satu tugas menunggu review untuk pop-up review
    await pool.query("update tugas set keadaan='closed', hasil_tutup='selesai', review='menunggu', ditutup_pada=now(), catatan_tutup='uji gaya' where id=$1", [ids.op]);
    ids = await q();
  }
  const b = await chromium.launch();
  const A = await ambilSemua(b, CSS_A, ids), B = await ambilSemua(b, CSS_B, ids);
  let beda = 0, dicek = 0;
  for (const k of Object.keys(A)) {
    const mb = new Map(B[k] || []);
    for (const [pt, s] of A[k]) {
      if (!mb.has(pt)) continue;
      dicek++;
      if (mb.get(pt) !== s) { if (++beda <= 30) console.log('  berbeda', k, pt || 'body'); }
    }
  }
  console.log(`${Object.keys(A).length} keadaan · ${dicek} elemen dibandingkan · ${beda} berbeda`);
  await b.close(); srv.kill(); await pool.end();
  process.exit(beda ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
