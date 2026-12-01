// Data dummy target mingguan (spec target §9) — HANYA untuk uji lokal, JANGAN dijalankan di production.
// Minggu dihitung relatif terhadap minggu ini (minggu_ini() di server), sehingga data tetap masuk akal kapan pun uji dijalankan:
//   M-2 & M-1 (sudah dievaluasi: tercapai, sebagian + dibawa, tidak tercapai), M0 (berjalan), M+1 & M+2 (rencana, 2 milestone ◆).
// Pakai sendiri:  ./reset.sh && node seed-dummy.js      (lalu buka dashboard lewat ui-server.js; password semua akun: Rahasia123)
// Dipakai juga oleh ui-portofolio.test.js:  const { seed } = require('./seed-dummy');
const { Pool } = require('pg');

async function seed(pool) {
  const sql = async (q, p) => (await pool.query(q, p)).rows;
  // sebagai pengguna login (RLS + trigger berlaku)
  const as = async (uid, q, p) => {
    const c = await pool.connect();
    try {
      await c.query('begin');
      await c.query('set local role authenticated');
      await c.query("select set_config('request.jwt.claims',$1,true)", [JSON.stringify({ sub: uid, role: 'authenticated' })]);
      const r = await c.query(q, p);
      await c.query('commit');
      return r.rows;
    } catch (e) {
      await c.query('rollback');
      throw e;
    } finally {
      c.release();
    }
  };
  const mk = async (u, nama, set) => {
    const id = (await sql('insert into auth.users(email,raw_user_meta_data) values($1,$2) returning id', [u + '@plnepi.co.id', { username: u, nama }]))[0].id;
    await sql(`update pengguna set ${set},aktif=true,wajib_ganti_password=false where id=$1`, [id]);
    return id;
  };
  const U = {
    mgr: await mk('akhmad.kunio', 'Akhmad Kunio', "peran='superadmin',penerima_eskalasi=true,jabatan='Manager Renstra Bio'"),
    adm: await mk('sekretaris', 'Sari Sekretaris', "peran='superadmin',penerima_eskalasi=false,layanan=true,jabatan='Admin & Sekretaris VP'"),
    isna: await mk('isna', 'Isna Rahmawati', "peran='anggota',jabatan='Officer Renstra Bio'"),
    tut: await mk('tutuko', 'Tutuko Prasetyo', "peran='anggota',jabatan='Officer Pemasaran Bio'"),
    dimas: await mk('dimas', 'Dimas Aryo', "peran='anggota',jabatan='Officer Pengembangan Bio'"),
    vp: await mk('anita.puspitasari', 'Anita Puspitasari', "peran='pimpinan',jabatan='VP SPB Bio'"),
  };
  const r0 = (await sql("select minggu_ini()::text mi, hari_ini()::text td"))[0];
  const MI = r0.mi,
    TD = r0.td;
  const W = (n) => {
    const x = new Date(MI + 'T00:00:00Z');
    x.setUTCDate(x.getUTCDate() + 7 * n);
    return x.toISOString().slice(0, 10);
  };
  const D = (n) => {
    const x = new Date(TD + 'T00:00:00Z');
    x.setUTCDate(x.getUTCDate() + n);
    return x.toISOString().slice(0, 10);
  };
  const fri = (n) => {
    const x = new Date(W(n) + 'T00:00:00Z');
    x.setUTCDate(x.getUTCDate() + 4);
    return x.toISOString().slice(0, 10);
  };
  // target lewat tabel langsung (tanpa login = data uji, aturan minggu tidak diperiksa)
  const tgLangsung = async (prog, n, sasaran, sb, pic, asal) =>
    (await sql('insert into target_mingguan(program_id,minggu,sasaran,selesai_bila,pic_id,asal_id,dibuat_oleh) values($1,$2,$3,$4,$5,$6,$7) returning id', [prog, W(n), sasaran, sb, pic, asal || null, U.mgr]))[0].id;
  const evLangsung = (id, hasil, cat) =>
    sql("update target_mingguan set hasil=$2, catatan_evaluasi=$3, dievaluasi_oleh=$4 where id=$1", [id, hasil, cat || '', U.mgr]);
  // target lewat RPC sebagai Manager
  const tg = async (prog, n, sasaran, sb, pic, ms) =>
    (await as(U.mgr, 'select * from tambah_target(p_program_id=>$1,p_minggu=>$2,p_sasaran=>$3,p_selesai_bila=>$4,p_pic_id=>$5,p_milestone=>$6)', [prog, W(n), sasaran, sb, pic, !!ms]))[0].id;
  // tugas lewat RPC; target lama (minggu lewat) ditautkan lewat tabel langsung
  const tugas = async (uid, o) => {
    const id = (await as(uid, 'select * from tambah_tugas(p_judul=>$1,p_program_id=>$2,p_pic_id=>$3,p_mulai=>$4,p_tenggat=>$5,p_prioritas=>$6)', [o.j, o.p, o.pic || uid, o.m || D(-1), o.t || D(3), !!o.pr]))[0].id;
    if (o.tg) await sql('update tugas set target_id=$2 where id=$1', [id, o.tg]);
    return id;
  };
  const tutup = async (uid, id, ok, hasil) => {
    await as(uid, 'select tutup_tugas($1,$2,$3)', [id, hasil || 'selesai', 'Hasil sudah diserahkan dan dicek']);
    if (ok) await as(U.mgr, "select review_tugas($1,'ok')", [id]);
  };
  const T = {};

  // ---- 1.2: dibawa 2× (M-2 sebagian → M-1 sebagian → M0 berjalan) ----
  const sas12 = 'TOR KKP Hub Lamongan & Subang final diserahkan ke TVV',
    sb12 = 'TOR final (PDF bertanda tangan) terkirim ke TVV dan diterima';
  T.k12a = await tgLangsung('s12', -2, sas12, sb12, U.isna);
  const a1 = await tugas(U.isna, { j: 'Draft TOR KKP Hub Lamongan', p: 's12', m: D(-13), t: D(-9), tg: T.k12a });
  await tutup(U.isna, a1, true);
  await evLangsung(T.k12a, 'sebagian', 'Draft Lamongan selesai, Subang menunggu data lahan');
  T.k12b = await tgLangsung('s12', -1, sas12, sb12, U.isna, T.k12a);
  const a2 = await tugas(U.isna, { j: 'Kumpulkan data lahan Hub Subang', p: 's12', m: D(-7), t: D(-3), tg: T.k12b });
  await tutup(U.isna, a2, true);
  await evLangsung(T.k12b, 'sebagian', 'Data lahan Subang masuk Jumat sore; review legal belum');
  T.k12 = await tgLangsung('s12', 0, sas12, sb12, U.isna, T.k12b);
  await tugas(U.isna, { j: 'Finalisasi TOR KKP Hub Subang', p: 's12', t: D(2), tg: T.k12, pr: true });
  await tugas(U.mgr, { j: 'Review legal TOR KKP Hub Lamongan & Subang', p: 's12', pic: U.dimas, t: D(3), tg: T.k12 });

  // ---- M-1: 1.1 sebagian + dibawa (RPC), 4.1 tidak tercapai, 3.2 & 2.1 tercapai ----
  T.k11a = await tgLangsung('s11', -1, 'Realisasi pasokan November direkonsiliasi dengan 5 PLTU', 'Berita acara rekonsiliasi 5 PLTU ditandatangani', U.tut);
  const b1 = await tugas(U.tut, { j: 'Rekonsiliasi volume PLTU Pacitan & Rembang', p: 's11', m: D(-8), t: D(-4), tg: T.k11a });
  await tutup(U.tut, b1, true);
  T.b2 = await tugas(U.tut, { j: 'Rekonsiliasi volume PLTU Jeranjang, Ropa, Bolok', p: 's11', m: D(-8), t: D(1), tg: T.k11a });
  T.k41a = await tgLangsung('s41', -1, 'Kontrak offtake BioCNG Belawan ditandatangani', 'Kontrak bertanda tangan kedua pihak', U.dimas);
  const c1 = await tugas(U.dimas, { j: 'Negosiasi harga offtake BioCNG Belawan', p: 's41', m: D(-9), t: D(-5), tg: T.k41a });
  await as(U.dimas, "select set_kendala($1,'Mitra minta harga dasar MMBTU dinaikkan, butuh keputusan VP')", [c1]);
  await sql("update tugas set terkendala_sejak = now() - interval '9 days' where id=$1", [c1]);
  T.k32a = await tgLangsung('s32', -1, 'Data volume sampah TPS Gedebage terverifikasi', 'Data timbangan 30 hari diterima dari DLH', U.tut);
  const d1 = await tugas(U.tut, { j: 'Minta data timbangan TPS Gedebage ke DLH', p: 's32', m: D(-8), t: D(-5), tg: T.k32a });
  await tutup(U.tut, d1, true);
  T.k21a = await tgLangsung('s21', -1, 'Daftar 5 calon offtaker biochar dengan kontak PIC', 'Daftar 5 perusahaan + PIC + kebutuhan volume', U.isna);
  const e1 = await tugas(U.isna, { j: 'Pemetaan calon offtaker biochar sektor pertanian', p: 's21', m: D(-8), t: D(-5), tg: T.k21a });
  await tutup(U.isna, e1, true);
  const e2 = await tugas(U.isna, { j: 'Kontak awal 5 calon offtaker biochar', p: 's21', m: D(-8), t: D(-4), tg: T.k21a });
  await tutup(U.isna, e2, false);
  await evLangsung(T.k32a, 'tercapai', '');
  await evLangsung(T.k21a, 'tercapai', 'Satu tugas masih menunggu review');
  await evLangsung(T.k41a, 'tidak_tercapai', 'Mitra belum sepakat harga dasar; diputuskan di rakor VP');
  // evaluasi lewat RPC sebagai Manager: sebagian + bawa → target baru minggu ini, tugas open ikut pindah
  const ev = await as(U.mgr, "select * from evaluasi_target($1,'sebagian','3 dari 5 PLTU selesai; 2 menunggu data',true)", [T.k11a]);
  T.k11 = ev[1].id;

  // ---- M0 (berjalan) ----
  T.k32 = await tg('s32', 0, 'HoA PNRE siap paraf', 'Draft HoA final disetujui legal dan dikirim ke PNRE', U.tut);
  await tugas(U.tut, { j: 'Susun draft HoA offtake RDF dengan PNRE', p: 's32', t: D(1), tg: T.k32 });
  await tugas(U.mgr, { j: 'Review legal draft HoA PNRE', p: 's32', pic: U.dimas, t: D(3), tg: T.k32 });
  T.k61 = await tg('s61', 0, 'Usulan harga jual Bio-H2 ke PKC disepakati internal', 'Nota dinas usulan harga ditandatangani VP', U.isna);
  const f1 = await tugas(U.isna, { j: 'Hitung harga keekonomian Bio-H2 (Rp/kg, franco PKC)', p: 's61', m: D(-1), t: D(1), tg: T.k61, pr: true });
  await tutup(U.isna, f1, true);
  await tugas(U.isna, { j: 'Draft nota dinas usulan harga Bio-H2', p: 's61', t: D(3), tg: T.k61 });
  T.k51 = await tg('s51', 0, 'Daftar 10 PLTD kandidat dengan konsumsi BBM terverifikasi', 'Tabel 10 PLTD + konsumsi BBM 12 bulan dari UIW', U.dimas);
  const g1 = await tugas(U.dimas, { j: 'Minta data konsumsi BBM PLTD ke 3 UIW', p: 's51', m: D(-6), t: D(-1), tg: T.k51 });
  await as(U.dimas, "select set_kendala($1,'UIW NTT belum membalas surat, butuh dorongan Manager')", [g1]);
  await tugas(U.dimas, { j: 'Seleksi 10 PLTD kandidat de-dieselization', p: 's51', t: D(3), tg: T.k51 });

  // ---- rencana (M+1, M+2), 2 milestone ◆ ----
  T.k13 = await tg('s13', 1, 'MoU ekosistem biomassa dengan 3 BUM Desa siap tanda tangan', 'Draft MoU disetujui 3 BUM Desa dan legal', U.isna, true);
  T.k34 = await tg('s34', 1, 'TOR FS RDF Plant ke-1 final', 'TOR disetujui Manager dan dikirim ke pengadaan', U.tut);
  T.k23 = await tg('s23', 2, 'Mitra pirolisis pilot biochar terpilih', 'Berita acara pemilihan mitra ditandatangani', U.dimas, true);
  await tugas(U.isna, { j: 'Siapkan draft MoU BUM Desa', p: 's13', m: W(1), t: fri(1), tg: T.k13 });

  // ---- tugas di luar target + program diam ----
  await tugas(U.isna, { j: 'Notulen rakor mingguan pasokan', p: 's74', t: D(2) });
  await tugas(U.tut, { j: 'Rekap harga cangkang sawit bulanan', p: 's73', t: D(5) });
  T.diam = await tugas(U.dimas, { j: 'Pemetaan lokasi stockpile Jawa Timur', p: 's14', m: D(-30), t: D(10) });
  await sql("set session_replication_role = replica");
  await sql("update tugas set dibuat_pada = now() - interval '20 days', diubah_pada = now() - interval '20 days' where id=$1", [T.diam]);
  await sql("set session_replication_role = origin");
  return { U, T, MI, TD, W, D };
}
module.exports = { seed };

if (require.main === module) {
  const pool = new Pool({ host: 'localhost', user: 'postgres', password: 'pg', database: 'spb' });
  seed(pool)
    .then(async (r) => {
      const n = (await pool.query('select count(*)::int n from target_mingguan')).rows[0].n,
        t = (await pool.query('select count(*)::int n from tugas')).rows[0].n;
      console.log(`Data dummy: ${n} target, ${t} tugas (minggu ini ${r.MI}). Akun: akhmad.kunio (Manager), sekretaris, isna, tutuko, dimas, anita.puspitasari; password Rahasia123.`);
      await pool.end();
    })
    .catch(async (e) => {
      console.error(e);
      await pool.end();
      process.exit(1);
    });
}
