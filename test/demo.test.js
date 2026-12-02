// Uji skrip data demo produksi (scripts/demo/isi.sql & bersihkan.sql) di database lokal.
// Meniru produksi: auth.users lengkap + auth.identities, 2 akun nyata (Manager, admin layanan) dengan data nyatanya sendiri.
// Memeriksa: isi berhasil & masuk akal, isi kedua ditolak, aktivitas "selama demo" ikut terbersihkan, data nyata utuh,
// tidak ada sisa, bersihkan bisa diulang. Tangkapan layar demo bila folder diberikan.
// Pakai: ./reset.sh && node demo.test.js [folder]
const fs = require('fs'), path = require('path');
const { Pool } = require('pg');
const { spawn, execFileSync } = require('child_process');
const pool = new Pool({ host: 'localhost', user: 'postgres', password: 'pg', database: 'spb' });
const sql = async (q, p) => (await pool.query(q, p)).rows;
const SHOT = process.argv[2];
let pass = 0, fail = 0;
const ok = (n, b, x) => { if (b) { pass++; console.log('  ✓', n); } else { fail++; console.log('  ✗', n, x === undefined ? '' : String(JSON.stringify(x)).slice(0, 400)); } };
const DIR = path.join(__dirname, '..', 'scripts', 'demo');
const jalankan = (f) => { try { return { out: execFileSync('su', ['postgres', '-c', `psql -q -d spb -v ON_ERROR_STOP=1 -f ${path.join(DIR, f)}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }) }; } catch (e) { return { err: String(e.stderr || e.message) }; } };
const as = async (uid, q, p) => {
  const c = await pool.connect();
  try {
    await c.query('begin'); await c.query('set local role authenticated');
    await c.query("select set_config('request.jwt.claims',$1,true)", [JSON.stringify({ sub: uid, role: 'authenticated' })]);
    const r = await c.query(q, p); await c.query('commit'); return r.rows;
  } catch (e) { await c.query('rollback'); throw e; } finally { c.release(); }
};
// sidik data nyata: semua baris yang bukan demo, per tabel
const TABEL = ['pengguna', 'target_mingguan', 'tugas', 'agenda', 'agenda_peserta', 'arahan', 'pesan', 'pesan_penerima', 'ruangan', 'portofolio', 'program', 'tautan', 'pengaturan'];
const sidik = async () => {
  const o = {};
  // pengguna: tanpa login_terakhir/diubah_pada (berubah karena login untuk tangkapan layar)
  for (const t of TABEL) o[t] = (await sql(`select md5(coalesce(string_agg(x::text, '|' order by x::text), '')) h, count(*)::int n from (select ${t === 'pengguna' ? 'id, username, email, nama, jabatan, peran, penerima_eskalasi, layanan, aktif' : '*'} from public.${t}) x`))[0];
  return o;
};

(async () => {
  console.log('Siapkan database mirip produksi');
  await sql(`alter table auth.users add column if not exists instance_id uuid, add column if not exists aud text, add column if not exists role text,
    add column if not exists encrypted_password text, add column if not exists email_confirmed_at timestamptz, add column if not exists raw_app_meta_data jsonb,
    add column if not exists updated_at timestamptz, add column if not exists confirmation_token text, add column if not exists recovery_token text,
    add column if not exists email_change_token_new text, add column if not exists email_change text`);
  await sql(`create table if not exists auth.identities(id uuid primary key default gen_random_uuid(), provider_id text not null, user_id uuid not null references auth.users on delete cascade,
    identity_data jsonb not null, provider text not null, created_at timestamptz, updated_at timestamptz)`);
  const mk = async (u, nama, set) => {
    const id = (await sql('insert into auth.users(email,raw_user_meta_data) values($1,$2) returning id', [u + '@plnepi.co.id', { username: u, nama }]))[0].id;
    await sql(`update pengguna set ${set},aktif=true,wajib_ganti_password=false where id=$1`, [id]);
    return id;
  };
  const M = await mk('akhmad.kunio', 'Akhmad Kunio', "peran='superadmin',penerima_eskalasi=true,jabatan='Manager Renstra Bio'");
  const F = await mk('fikri', 'Nur Fikri', "peran='superadmin',layanan=true,jabatan='Sekretaris VP SPB Bio'");
  // data nyata seperti produksi: target tercapai + tugas, target rencana, agenda
  const mi = (await sql('select minggu_ini()::text m'))[0].m;
  const gR = (await as(M, "select * from tambah_target(p_program_id=>'s11',p_minggu=>($1::date+7),p_sasaran=>'Target nyata',p_selesai_bila=>'Selesai',p_pic_id=>$2)", [mi, M]))[0].id;
  await as(M, "select * from tambah_target(p_program_id=>'s13',p_minggu=>($1::date+7),p_sasaran=>'Target nyata 2',p_selesai_bila=>'Selesai',p_pic_id=>$2)", [mi, M]);
  const tR = (await as(M, "select * from tambah_tugas(p_judul=>'test',p_program_id=>'s11',p_pic_id=>$1,p_mulai=>hari_ini(),p_tenggat=>hari_ini()+2,p_prioritas=>false)", [M]))[0].id;
  await sql('update tugas set target_id=$2 where id=$1', [tR, gR]);
  await as(M, "select tutup_tugas($1,'selesai','Selesai')", [tR]);
  await sql("insert into agenda(judul,tanggal,jam_mulai,dibuat_oleh) values('Agenda nyata', hari_ini()+1, '09:00', $1)", [F]);
  await sql("insert into log_aktivitas(pengguna_id,aksi,judul) values($1,'menambah tugas','test')", [M]);
  const awal = await sidik();
  const logAwal = (await sql('select count(*)::int n from log_aktivitas'))[0].n;

  console.log('Isi data demo');
  let r = jalankan('isi.sql');
  ok('isi.sql berjalan tanpa galat', !r.err, r.err);
  const n = (await sql(`select (select count(*) from pengguna where username like 'demo.%')::int akun,
    (select count(*) from target_mingguan where id::text like 'de300000-%')::int target, (select count(*) from tugas where id::text like 'de300000-%')::int tugas,
    (select count(*) from agenda where id::text like 'de300000-%')::int agenda, (select count(*) from arahan where id::text like 'de300000-%')::int arahan,
    (select count(*) from agenda_ruangan ar join agenda a on a.id = ar.agenda_id where a.id::text like 'de300000-%')::int ruang,
    (select count(*) from auth.identities where user_id::text like 'de300000-%')::int idn`))[0];
  ok('5 akun demo, 19 target, 32 tugas, 8 agenda, 3 arahan, ruangan & identitas', n.akun === 5 && n.target === 19 && n.tugas === 32 && n.agenda === 8 && n.arahan === 3 && n.ruang === 2 && n.idn === 5, n);
  const st = Object.fromEntries((await sql(`select right(id::text, 3) k, status, tercapai_otomatis o, kode from v_target where id::text like 'de300000-%'`)).map((x) => [x.k, x]));
  ok('status target: dibawa 2×, tidak tercapai, tercapai otomatis, ditandai, perlu keputusan, berjalan, rencana',
    st['101'].status === 'dibawa' && st['102'].status === 'dibawa' && st['103'].status === 'berjalan' && st['106'].status === 'tidak_tercapai' &&
    st['107'].status === 'tercapai' && st['107'].o && st['108'].status === 'tercapai' && !st['108'].o && st['109'].status === 'perlu_keputusan' &&
    st['113'].status === 'tercapai' && st['113'].o && st['110'].status === 'berjalan' && st['116'].status === 'rencana' && st['119'].status === 'rencana', st);
  const t = (await sql(`select count(*) filter (where status='open')::int open, count(*) filter (where review='menunggu')::int rev,
    count(*) filter (where ada_kendala and status='open')::int kd, count(*) filter (where status='open' and tenggat < hari_ini())::int lewat,
    count(*) filter (where eskalasi)::int esk from v_tugas where id::text like 'de300000-%'`))[0];
  ok('tugas: open, menunggu review, kendala, lewat deadline, eskalasi ada', t.open >= 15 && t.rev === 2 && t.kd === 2 && t.lewat >= 2 && t.esk >= 1, t);
  ok('akun demo aktif, email @demo.invalid, tanpa password', (await sql(`select bool_and(aktif and email like '%@demo.invalid') b from pengguna where username like 'demo.%'`))[0].b &&
    (await sql(`select bool_and(encrypted_password = '') b from auth.users where id::text like 'de300000-%'`))[0].b);
  const sesudahIsi = await sidik();
  ok('data nyata tidak berubah oleh isi (selain tabel yang ditambah baris demo)', ['ruangan', 'portofolio', 'program', 'tautan', 'pengaturan'].every((k) => sesudahIsi[k].h === awal[k].h));
  r = jalankan('isi.sql');
  ok('isi.sql kedua ditolak (data demo sudah ada)', !!r.err && /sudah ada/.test(r.err), r.err);

  if (SHOT) {
    console.log('Tangkapan layar demo');
    fs.mkdirSync(SHOT, { recursive: true });
    const srv = spawn('node', [__dirname + '/ui-server.js'], { stdio: 'ignore', env: { ...process.env, PORT: '8795' } });
    await new Promise((res) => setTimeout(res, 800));
    const { chromium } = require(fs.existsSync('/opt/npm-tools/node_modules/playwright') ? '/opt/npm-tools/node_modules/playwright' : 'playwright');
    const b = await chromium.launch(fs.existsSync('/usr/bin/google-chrome') ? { executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] } : {});
    const errs = [];
    for (const [user, tema] of [['akhmad.kunio', 'gelap'], ['fikri', 'terang']]) {
      const c = await b.newContext({ viewport: { width: 1440, height: 900 }, locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
      const p = await c.newPage();
      p.on('pageerror', (e) => errs.push(e.message));
      await p.addInitScript((x) => localStorage.setItem('spbTema', x), tema);
      await p.goto('http://localhost:8795/index.html'); await p.fill('#lUser', user); await p.fill('#lPass', 'Rahasia123'); await p.click('#lBtn');
      await p.waitForSelector('#app:not([hidden])');
      for (const v of user === 'fikri' ? ['kotak', 'agenda'] : ['kotak', 'program', 'strategis', 'tugas', 'tim', 'agenda']) {
        await p.goto('http://localhost:8795/dashboard.html#' + v); await p.waitForTimeout(700);
        await p.screenshot({ path: `${SHOT}/demo_${user}_${v}.png` });
      }
      await c.close();
    }
    ok('tampilan demo tanpa galat JavaScript', errs.length === 0, errs);
    await b.close(); srv.kill();
  }

  console.log('Aktivitas selama demo (Manager memakai data demo)');
  const rina = (await sql("select id from pengguna where username='demo.rina'"))[0].id;
  const tBaru = (await as(M, "select * from tambah_tugas(p_judul=>'Tugas baru saat demo',p_program_id=>'s71',p_pic_id=>$1,p_mulai=>hari_ini(),p_tenggat=>hari_ini()+3,p_prioritas=>false)", [rina]))[0].id;
  await as(M, "select * from putuskan_target($1,'bawa','dibawa saat demo')", ['de300000-0000-4000-8000-000000000109']).catch(() => null);
  await as(M, "select review_tugas('de300000-0000-4000-8000-000000000210','ok')");
  await sql("insert into log_aktivitas(pengguna_id,aksi,judul) values($1,'menilai tugas','Kontak awal 5 calon offtaker biochar')", [M]);
  await sql(`insert into preferensi_pengguna(pengguna_id,tunda) values($1, $2) on conflict (pengguna_id) do update set tunda = excluded.tunda`,
    [M, { ['rv-de300000-0000-4000-8000-000000000212']: '2099-01-01', ['t-' + tBaru]: '2099-01-01', 'nyata-1': '2099-01-01' }]);
  const nTarget = (await sql(`select count(*)::int n from target_mingguan`))[0].n;

  console.log('Bersihkan');
  r = jalankan('bersihkan.sql');
  ok('bersihkan.sql berjalan tanpa galat', !r.err, r.err);
  const sisa = (await sql(`select (select count(*) from pengguna where username like 'demo.%' or id::text like 'de300000-%')::int u,
    (select count(*) from auth.users where id::text like 'de300000-%')::int au, (select count(*) from auth.identities where user_id::text like 'de300000-%')::int idn,
    (select count(*) from target_mingguan where id::text like 'de300000-%')::int g, (select count(*) from tugas where id::text like 'de300000-%' or id=$1)::int t,
    (select count(*) from agenda where id::text like 'de300000-%')::int a, (select count(*) from arahan where id::text like 'de300000-%')::int r,
    (select count(*) from pesan where id::text like 'de300000-%')::int p, (select count(*) from permintaan)::int pm`, [tBaru]))[0];
  ok('tidak ada sisa data demo (termasuk tugas & target yang dibuat saat demo)', Object.values(sisa).every((x) => x === 0), sisa);
  ok('target hasil "bawa" saat demo ikut terhapus', (await sql('select count(*)::int n from target_mingguan'))[0].n === awal.target_mingguan.n, { sebelum: nTarget });
  const akhir = await sidik();
  ok('data nyata utuh persis seperti sebelum demo', TABEL.every((k) => akhir[k].h === awal[k].h && akhir[k].n === awal[k].n), TABEL.filter((k) => akhir[k].h !== awal[k].h));
  ok('log aktivitas nyata tetap, log yang menyebut data demo terhapus', (await sql('select count(*)::int n from log_aktivitas'))[0].n === logAwal);
  ok('tunda Kotak masuk: hanya kunci data demo yang dihapus', JSON.stringify((await sql('select tunda from preferensi_pengguna where pengguna_id=$1', [M]))[0].tunda) === '{"nyata-1":"2099-01-01"}');
  ok('penjaga hapus target aktif lagi', (await sql("select tgenabled from pg_trigger where tgname='trg_jaga_hapus_target'"))[0].tgenabled === 'O');
  r = jalankan('bersihkan.sql');
  ok('bersihkan.sql kedua aman (tidak ada yang dihapus)', !r.err, r.err);
  r = jalankan('isi.sql');
  ok('isi.sql bisa dijalankan lagi setelah dibersihkan', !r.err, r.err);
  r = jalankan('bersihkan.sql');
  ok('dan dibersihkan lagi', !r.err && (await sidik()).tugas.h === awal.tugas.h, r.err);

  await pool.end();
  console.log(`\n${pass} lulus, ${fail} gagal`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
