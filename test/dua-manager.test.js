// Uji dua Manager dan dua tim (docs/spec-dua-manager-tim.md §2, §5; migrasi 20261204000002):
// tabel tim, pengguna.tim_id, target_mingguan.manager_id (wajib, bawaan pembuat, hanya Manager aktif, dialihkan oleh
// Manager penanggung jawab), RPC target, v_target, riwayat, isi data lama, dan hak Manager global untuk DUA Manager aktif.
// Menjalankan ./reset.sh sendiri (berhenti sebelum migrasi 20261204000002, lalu menerapkannya dalam SATU transaksi
// seperti Supabase apply_migration).
// Pakai: node dua-manager.test.js
const { execSync } = require('child_process');
const path = require('path');
const { Client } = require('pg');
const MIG = '20261204000002';
const FILE = path.join(__dirname, '..', 'supabase', 'migrations', `${MIG}_dua_manager_tim.sql`);
const c = new Client({ host: 'localhost', user: 'postgres', password: 'pg', database: 'spb' });
let pass = 0, fail = 0;
const ok = (n, b, x) => { if (b) { pass++; console.log('  ✓', n); } else { fail++; console.log('  ✗', n, x === undefined ? '' : JSON.stringify(x)); } };
async function as(uid, sql, params = []) {
  await c.query('begin');
  try {
    await c.query('set local role authenticated');
    await c.query("select set_config('request.jwt.claims',$1,true)", [JSON.stringify({ sub: uid, role: 'authenticated' })]);
    const r = await c.query(sql, params);
    await c.query('commit');
    return r;
  } catch (e) { await c.query('rollback'); throw e; }
}
const err = async (uid, sql, p) => { try { await as(uid, sql, p); return ''; } catch (e) { return e.message; } };
const one = async (uid, sql, p) => (await as(uid, sql, p)).rows[0];
const db = async (sql, p) => (await c.query(sql, p)).rows;
const addD = (d, n) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };

(async () => {
  execSync(`${__dirname}/reset.sh ${MIG}`, { stdio: 'ignore' });
  await c.connect();
  const MI = (await db('select minggu_ini()::text d'))[0].d, W = (n) => addD(MI, 7 * n);
  const mk = async (email, meta, set) => {
    const id = (await db('insert into auth.users(email,raw_user_meta_data) values($1,$2) returning id', [email, meta]))[0].id;
    if (set) await db(`update pengguna set ${set},aktif=true where id=$1`, [id]);
    return id;
  };
  const U = {};
  U.mgr = await mk('akhmad@x.id', { username: 'akhmad.kunio', nama: 'Akhmad Kunio' }, "peran='superadmin',penerima_eskalasi=true");
  U.isna = await mk('isna@x.id', { username: 'isna', nama: 'Isna' }, "peran='anggota'");

  console.log('Isi data lama (migrasi dalam satu transaksi)');
  const lama1 = (await db("insert into target_mingguan(program_id,minggu,sasaran,selesai_bila,pic_id,dibuat_oleh) values('s12',$1,'Target lama Manager','x',$2,$3) returning id", [MI, U.isna, U.mgr]))[0].id;
  const lama2 = (await db("insert into target_mingguan(program_id,minggu,sasaran,selesai_bila,pic_id,dibuat_oleh) values('s13',$1,'Target lama tanpa pembuat Manager','x',$2,$2) returning id", [MI, U.isna]))[0].id;
  const nRiw0 = (await db('select count(*)::int n from target_riwayat'))[0].n;
  execSync(`su postgres -c "psql -1 -q -d spb -v ON_ERROR_STOP=1 -f ${FILE}"`, { stdio: 'inherit' });
  const L = await db('select id, manager_id from target_mingguan');
  ok('target lama: manager_id = pembuat bila Manager, selain itu Manager aktif sekarang', L.every((x) => x.manager_id === U.mgr) && L.length === 2, L);
  ok('isi data lama tidak menambah riwayat target', (await db('select count(*)::int n from target_riwayat'))[0].n === nRiw0);
  ok('manager_id NOT NULL', (await db("select is_nullable from information_schema.columns where table_name='target_mingguan' and column_name='manager_id'"))[0].is_nullable === 'NO');
  void lama1; void lama2;

  // pengguna lain: Manager Pengbis, Sekretaris (Super Admin tanpa eskalasi), VP, anggota Pengbis, anggota tanpa tim
  U.mgr2 = await mk('rudi@x.id', { username: 'rudi.hartono', nama: 'Rudi Hartono' }, "peran='superadmin',penerima_eskalasi=true");
  U.sek = await mk('fikri@x.id', { username: 'fikri', nama: 'Fikri' }, "peran='superadmin',layanan=true");
  U.vp = await mk('anita@x.id', { username: 'anita', nama: 'Anita' }, "peran='pimpinan'");
  U.tut = await mk('tutuko@x.id', { username: 'tutuko', nama: 'Tutuko' }, "peran='anggota'");
  U.dim = await mk('dimas@x.id', { username: 'dimas', nama: 'Dimas' }, "peran='anggota'");
  U.baru = await mk('baru@x.id', { username: 'baru', nama: 'Anggota Baru' }, "peran='anggota'");

  console.log('Tabel tim & pengguna.tim_id');
  const T = await db('select id, nama from tim order by urut');
  ok('tim: renstra = Renstra, pengbis = Pengbis', T.map((x) => x.id + '=' + x.nama).join() === 'renstra=Renstra,pengbis=Pengbis', T);
  ok('anggota aktif bisa membaca tim', (await as(U.isna, 'select * from tim')).rowCount === 2);
  ok('anggota tidak bisa menambah tim (RLS)', !!(await err(U.isna, "insert into tim(id,nama) values('x','X')")));
  ok('anggota tidak bisa mengubah tim asalnya sendiri', /Super Admin/.test(await err(U.isna, "update pengguna set tim_id='pengbis' where id=$1", [U.isna])));
  ok('anggota tetap bisa mengubah data login sendiri (wajib ganti password)', (await as(U.isna, 'update pengguna set wajib_ganti_password=false where id=$1', [U.isna])).rowCount === 1);
  for (const [k, t] of [['mgr', 'renstra'], ['isna', 'renstra'], ['tut', 'renstra']])
    await as(U.mgr, 'update pengguna set tim_id=$2 where id=$1', [U[k], t]);
  for (const k of ['mgr2', 'dim']) await as(U.sek, "update pengguna set tim_id='pengbis' where id=$1", [U[k]]);
  ok('Super Admin (Manager & Sekretaris) mengisi tim pengguna', (await db("select count(*)::int n from pengguna where tim_id is not null"))[0].n === 5);
  ok('tim tidak dikenal ditolak (foreign key)', !!(await err(U.mgr, "update pengguna set tim_id='hrd' where id=$1", [U.baru])));
  ok('VP, Sekretaris, anggota baru tanpa tim', (await db('select count(*)::int n from pengguna where tim_id is null and id = any($1)', [[U.vp, U.sek, U.baru]]))[0].n === 3);

  console.log('Dua Manager aktif sekaligus');
  const im = async (u) => (await one(u, 'select is_manager() m, adalah_manager() a')).m;
  ok('is_manager() benar untuk kedua Manager, salah untuk Sekretaris/VP/anggota', (await im(U.mgr)) && (await im(U.mgr2)) && !(await im(U.sek)) && !(await im(U.vp)) && !(await im(U.isna)));

  console.log('target_mingguan.manager_id');
  const tambah = (uid, o = {}) => one(uid, 'select * from tambah_target(p_program_id=>$1,p_minggu=>$2,p_sasaran=>$3,p_selesai_bila=>$4,p_pic_id=>$5,p_manager_id=>$6)',
    [o.p || 's22', o.m || MI, o.s || 'TOR KKP Hub Lamongan final', 'TOR disetujui VP', o.pic || U.isna, o.mgr || null]);
  const tambahErr = (uid, o) => tambah(uid, o).then(() => '', (e) => e.message);
  const a = await tambah(U.mgr2, { pic: U.isna });
  ok('Manager Pengbis membuat target untuk anggota Renstra: manager_id bawaan = pembuat; v_target manager & manager_tim_id', a.manager_id === U.mgr2 && a.manager === 'Rudi Hartono' && a.manager_tim_id === 'pengbis', a);
  const b = await tambah(U.mgr2, { s: 'HoA PNRE siap paraf', p: 's23', mgr: U.mgr });
  ok('Manager penanggung jawab boleh Manager lain (p_manager_id)', b.manager_id === U.mgr && b.manager_tim_id === 'renstra', b);
  for (const [n, u] of [['Sekretaris (Super Admin tanpa eskalasi)', U.sek], ['VP', U.vp], ['anggota', U.isna]])
    ok(`Manager penanggung jawab = ${n} ditolak`, /harus Manager aktif/.test(await tambahErr(U.mgr, { mgr: u })));
  ok('anggota tetap tidak bisa membuat target', /Hanya Manager/.test(await tambahErr(U.isna, {})));
  const d = await one(U.mgr, "insert into target_mingguan(program_id,minggu,sasaran,selesai_bila,pic_id) values('s24',$1,'Langsung','x',$2) returning manager_id", [MI, U.isna]);
  ok('insert tabel langsung tanpa manager_id → pembuat (Manager)', d.manager_id === U.mgr, d);
  ok('insert tabel langsung dengan manager_id bukan Manager ditolak', /harus Manager aktif/.test(await err(U.mgr, "insert into target_mingguan(program_id,minggu,sasaran,selesai_bila,pic_id,manager_id) values('s24',$1,'x','x',$2,$2)", [MI, U.isna])));
  ok('service role: manager_id kosong & pembuat bukan Manager ditolak', /wajib diisi/.test(await db("insert into target_mingguan(program_id,minggu,sasaran,selesai_bila,pic_id,dibuat_oleh) values('s24',$1,'x','x',$2,$2)", [MI, U.isna]).then(() => '', (e) => e.message)));

  console.log('Mengalihkan Manager penanggung jawab');
  ok('Manager bukan penanggung jawab tidak bisa mengalihkan', /hanya bisa dialihkan oleh Rudi Hartono/.test(await err(U.mgr, 'select ubah_target($1,$2)', [a.id, { manager_id: U.mgr }])));
  ok('Manager bukan penanggung jawab tetap bisa mengubah isi target lain', (await one(U.mgr, 'select * from ubah_target($1,$2)', [a.id, { sasaran: 'TOR KKP Hub Lamongan & Subang final' }])).sasaran === 'TOR KKP Hub Lamongan & Subang final');
  ok('dialihkan ke bukan Manager ditolak', /harus Manager aktif/.test(await err(U.mgr2, 'select ubah_target($1,$2)', [a.id, { manager_id: U.sek }])));
  ok('dikosongkan ditolak', /wajib diisi/.test(await err(U.mgr2, 'select ubah_target($1,$2)', [a.id, { manager_id: null }])));
  const a2 = await one(U.mgr2, 'select * from ubah_target($1,$2)', [a.id, { manager_id: U.mgr }]);
  ok('Manager penanggung jawab mengalihkan ke Manager lain', a2.manager_id === U.mgr && a2.manager === 'Akhmad Kunio');
  const rw = (await db("select aksi, rincian from target_riwayat where target_id=$1 and aksi='diubah' and rincian ? 'manager_id' order by pada limit 1", [a.id]))[0];
  ok('pengalihan tercatat di riwayat target', rw && rw.aksi === 'diubah' && rw.rincian.manager_id[1] === U.mgr, rw);
  ok('anggota: ubah manager_id lewat tabel langsung tidak mengubah apa pun (RLS)', (await as(U.isna, 'update target_mingguan set manager_id=$2 where id=$1', [a.id, U.isna])).rowCount === 0);
  await db('update pengguna set aktif=false where id=$1', [U.mgr]);
  ok('Manager penanggung jawab nonaktif: Manager lain boleh mengalihkan', (await one(U.mgr2, 'select * from ubah_target($1,$2)', [a.id, { manager_id: U.mgr2 }])).manager_id === U.mgr2);
  await db('update pengguna set aktif=true where id=$1', [U.mgr]);

  console.log('Target dibawa & tercapai');
  const lalu = (await db("insert into target_mingguan(program_id,minggu,sasaran,selesai_bila,pic_id,dibuat_oleh,manager_id) values('s25',$1,'Target minggu lalu','x',$2,$3,$4) returning id", [W(-1), U.dim, U.mgr2, U.mgr2]))[0].id;
  const bawa = (await as(U.mgr, "select * from putuskan_target($1,'bawa','Menunggu mitra')", [lalu])).rows;
  ok('Manager lain memutuskan bawa; target baru ikut Manager penanggung jawab asal', bawa.length === 2 && bawa[1].manager_id === U.mgr2, bawa.map((x) => x.manager_id));
  await as(U.mgr2, 'select tandai_tercapai($1)', [b.id]);
  ok('target tercapai: Manager penanggung jawab tidak bisa diubah', /sudah tercapai atau diputuskan/.test(await err(U.mgr, 'update target_mingguan set manager_id=$2 where id=$1', [b.id, U.mgr2])));

  console.log('Hak Manager global: review & pengalihan PIC oleh kedua Manager');
  const tg = async (uid, j, pic) => (await one(uid, "select * from tambah_tugas(p_judul=>$1,p_program_id=>'s28',p_pic_id=>$2,p_mulai=>$3,p_tenggat=>$4)", [j, pic, addD(MI, -3), addD(MI, 1)])).id;
  const t1 = await tg(U.mgr2, 'Rekap data pasokan sekam (lintas tim)', U.isna);
  ok('Manager Pengbis memberi activity ke anggota Renstra (lintas tim)', (await db('select ditugaskan_oleh from tugas where id=$1', [t1]))[0].ditugaskan_oleh === U.mgr2);
  await as(U.isna, "select tutup_tugas($1,'selesai','Rekap terkirim')", [t1]);
  ok('activity anggota menunggu review', (await db('select review from tugas where id=$1', [t1]))[0].review === 'menunggu');
  ok('Manager Renstra (bukan pemberi) tetap boleh menilai (hak global)', (await one(U.mgr, "select * from review_tugas($1,'ok')", [t1])).review === 'ok');
  const t2 = await tg(U.mgr2, 'Activity Manager Pengbis sendiri', U.mgr2);
  await as(U.mgr2, "select tutup_tugas($1,'selesai','Beres')", [t2]);
  ok('activity Manager (Manager kedua) langsung diterima tanpa review', (await db('select review from tugas where id=$1', [t2]))[0].review === 'ok');
  const t3 = await tg(U.dim, 'Inisiatif Dimas', U.dim);
  ok('Manager Renstra mengalihkan PIC activity anggota Pengbis (hak global)', (await one(U.mgr, 'select * from ubah_tugas($1,$2)', [t3, { pic_id: U.tut }])).pic_id === U.tut);
  await c.query('begin'); await c.query('set local role anon');
  const an = await c.query('select * from tim').then((r) => r.rowCount, (e) => e.message); await c.query('rollback');
  ok('anon tidak bisa membaca tim', an !== 2, an);
  console.log('Fungsi');
  ok('fungsi trigger tidak bisa dipanggil lewat API', !!(await err(U.mgr, 'select jaga_manager_target()')) && !!(await err(U.mgr, 'select jaga_tim_pengguna()')));

  await c.end();
  console.log(`\n${pass} lulus, ${fail} gagal`);
  process.exit(fail ? 1 : 0);
})().catch(async (e) => { console.error(e); try { await c.end(); } catch (x) {} process.exit(1); });
