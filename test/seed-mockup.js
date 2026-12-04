// Data dummy yang meniru isi mockup docs/mockup (Portofolio › Minggu ini & Peta target) — HANYA untuk uji lokal dan
// gambar perbandingan, JANGAN dijalankan di production. Minggu relatif terhadap minggu ini (M0); hari tercapai
// diatur relatif terhadap Senin minggu ini, jadi paling mirip mockup bila dijalankan hari Kamis.
// Pakai:  ./reset.sh && node seed-mockup.js   (lalu PORT=8790 node ui-server.js; password semua akun Rahasia123)
const { Pool } = require('pg');

async function seed(pool) {
  const sql = async (q, p) => (await pool.query(q, p)).rows;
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
    isna: await mk('isna', 'Isna Rahmawati', "peran='anggota',jabatan='Officer Renstra Bio'"),
    tut: await mk('tutuko', 'Tutuko Prasetyo', "peran='anggota',jabatan='Officer Pemasaran Bio'"),
    fik: await mk('fikri', 'Fikri Hidayat', "peran='anggota',jabatan='Officer Kesekretariatan'"),
    vp: await mk('anita.puspitasari', 'Anita Puspitasari', "peran='pimpinan',jabatan='VP SPB Bio'"),
    // Manager kedua (spec dua-manager-tim): Manager Pengbis
    mgr2: await mk('rudi.hartono', 'Rudi Hartono', "peran='superadmin',penerima_eskalasi=true,jabatan='Manager Pengbis Bio'"),
  };
  // tim asal: Renstra (Manager Akhmad, Isna, Tutuko) dan Pengbis (Manager Rudi + anggota); VP tanpa tim
  for (const [tim, L] of [['renstra',['mgr','isna','tut']],['pengbis',['mgr2','fik']]])
    for (const k of L) await sql('update pengguna set tim_id=$2 where id=$1', [U[k], tim]);
  const r0 = (await sql('select minggu_ini()::text mi, hari_ini()::text td'))[0];
  const MI = r0.mi,
    TD = r0.td;
  const tgl = (a, n) => {
    const x = new Date(a + 'T00:00:00Z');
    x.setUTCDate(x.getUTCDate() + n);
    return x.toISOString().slice(0, 10);
  };
  const W = (n) => tgl(MI, 7 * n);
  const H = (n) => tgl(MI, n); // hari ke-n minggu ini (0 = Senin)
  const tgLangsung = async (prog, n, sasaran, sb, pic, o = {}) =>
    (
      await sql(
        'insert into target_mingguan(program_id,minggu,sasaran,selesai_bila,pic_id,asal_id,milestone,dibuat_oleh) values($1,$2,$3,$4,$5,$6,$7,$8) returning id',
        [prog, W(n), sasaran, sb || sasaran, pic, o.asal || null, !!o.ms, U.mgr],
      )
    )[0].id;
  const hasil = (id, h, hari) =>
    sql("update target_mingguan set hasil=$2, catatan_evaluasi=$3, dievaluasi_oleh=$4, dievaluasi_pada=$5::date + time '10:00' where id=$1", [
      id,
      h,
      h === 'tercapai' ? '' : 'Catatan contoh',
      U.mgr,
      hari,
    ]);
  const tugas = async (uid, o) => {
    const id = (
      await as(uid, 'select * from tambah_tugas(p_judul=>$1,p_program_id=>$2,p_pic_id=>$3,p_mulai=>$4,p_tenggat=>$5,p_prioritas=>$6,p_target_id=>$7)', [
        o.j,
        o.p,
        o.pic || uid,
        o.m || H(0),
        o.t,
        false,
        o.tg || null,
      ])
    )[0].id;
    if (o.ken) await as(o.pic || uid, 'select set_kendala($1,$2)', [id, o.ken]);
    return id;
  };
  const tutup = async (uid, id, ok) => {
    await as(uid, 'select tutup_tugas($1,$2,$3)', [id, 'selesai', 'Hasil sudah diserahkan dan dicek']);
    if (ok && uid !== U.mgr) await as(U.mgr, "select review_tugas($1,'ok')", [id]);
  };
  // tanggal tercapai (dievaluasi_pada) digeser ke hari mockup; trigger dimatikan sementara
  const geserTercapai = async (id, hari) => {
    await sql('set session_replication_role = replica');
    await sql("update target_mingguan set dievaluasi_pada = $2::date + time '10:00' where id=$1", [id, hari]);
    await sql('set session_replication_role = origin');
  };
  const T = {};

  // ---- minggu lalu (Peta target) ----
  const past = [
    ['s11', -3, 'Rekap Oktober', 'tercapai'],
    ['s11', -2, 'Forecast H2', 'tercapai'],
    ['s11', -1, 'Data realisasi', 'tercapai'],
    ['s15', -1, 'Audit GGL pemasok', 'tidak_tercapai'],
    ['s12', -2, 'Draf KKP', 'tercapai'],
    ['s13', -3, 'Daftar BUM Desa', 'tercapai'],
    ['s41', -3, 'Data gas buang', 'dibawa'],
    ['s41', -2, 'Data gas buang', 'tercapai'],
    ['s61', -2, 'Respon PKC', 'tidak_tercapai'],
    ['s61', -1, 'Draf harga', 'tercapai'],
    ['s72', -3, 'Bahan rakor', 'tercapai'],
    ['s72', -2, 'Bahan rakor', 'tercapai'],
    ['s72', -1, 'Bahan rakor', 'tercapai'],
  ];
  for (const [p, n, s, h] of past) {
    const id = await tgLangsung(p, n, s, '', U.isna);
    await hasil(id, h, tgl(W(n), 3));
  }
  T.sampitLalu = await tgLangsung('s14', -1, 'Lokasi Sampit', '', U.isna);
  await hasil(T.sampitLalu, 'dibawa', tgl(W(-1), 4));
  T.kandang = await tgLangsung('s42', -1, 'Survei kandang', '', U.tut); // perlu keputusan

  // ---- minggu ini (M49 di mockup) ----
  T.k14 = await tgLangsung('s14', 0, 'Kesepakatan lokasi stockpile pengganti di Sampit', 'Berita acara survei lokasi ditandatangani Pelindo dan PLN EPI.', U.isna, { asal: T.sampitLalu });
  await tugas(U.isna, { j: 'Survei lokasi TUKS Sampit', p: 's14', t: H(1), tg: T.k14, ken: 'Menunggu jadwal dari Pelindo' });
  const t2 = await tugas(U.tut, { j: 'Kajian biaya sewa lahan stockpile', p: 's14', t: H(3), tg: T.k14 });
  await tutup(U.tut, t2, false);
  await tugas(U.isna, { j: 'Draf berita acara survei', p: 's14', t: H(4), tg: T.k14 });

  T.k12 = await tgLangsung('s12', 0, 'Usulan main hub Suralaya masuk KKP 2027', 'Dokumen KKP lengkap dikirim ke Divisi Perencanaan.', U.mgr, { ms: true });
  await tugas(U.mgr, { j: 'Lengkapi TVV KKP hub', p: 's12', t: H(4), tg: T.k12 });
  const t4 = await tugas(U.isna, { j: 'Kapasitas jembatan timbang 3 PLTU', p: 's12', t: H(2), tg: T.k12 });
  await tutup(U.isna, t4, true);

  // tercapai otomatis / ditandai Manager pada hari tertentu
  const tercapai = async (prog, sas, pic, hari, judul, manual) => {
    const id = await tgLangsung(prog, 0, sas, 'Contoh', pic);
    const L = [];
    for (const j of judul) L.push(await tugas(pic, { j, p: prog, t: H(hari), tg: id }));
    if (manual) await as(U.mgr, 'select tandai_tercapai($1)', [id]);
    for (const t of L) await tutup(pic, t, true);
    await geserTercapai(id, H(hari));
    return id;
  };
  T.k13 = await tercapai('s13', 'Jadwal rapat BUM Desa Kab. Serang disepakati', U.tut, 3, ['Undangan rapat BUM Desa Serang', 'Konfirmasi kehadiran kepala desa']);
  T.k15 = await tercapai('s15', 'Data GGL pemasok Kalimantan diperbarui', U.isna, 2, ['Minta data GGL 3 pemasok', 'Rekap GGL pemasok Kalimantan'], true);
  T.k11 = await tercapai('s11', 'Rekap realisasi cofiring November terkirim ke VP', U.isna, 1, ['Rekap realisasi cofiring 5 PLTU', 'Kirim rekap ke VP']);
  T.k41 = await tercapai('s41', 'Notulen rapat teknis PLTGU Belawan dibagikan', U.tut, 0, ['Notulen rapat teknis Belawan', 'Bagikan notulen ke peserta']);
  T.k72 = await tercapai('s72', 'Bahan rakor M49 siap dibagikan', U.fik, 2, ['Susun bahan rakor', 'Bagikan bahan rakor']);

  T.k42 = await tgLangsung('s42', 0, 'Model keekonomian BioCNG Pangalengan versi 2', 'Model dengan tiga skenario kandang sudah diulas Manager.', U.tut);
  await tugas(U.tut, { j: 'Skenario pengumpulan kotoran terpusat vs tersebar', p: 's42', t: H(4), tg: T.k42, ken: 'Data kandang kelompok 3 belum diterima' });
  const t9 = await tugas(U.tut, { j: 'Data populasi sapi per kelompok peternak', p: 's42', t: H(2), tg: T.k42 });
  await tutup(U.tut, t9, true);

  T.k61 = await tgLangsung('s61', 0, 'Usulan harga jual Bio-H2 ke PKC disetujui VP', 'Nota dinas usulan harga diparaf VP SPB Bio.', U.mgr);
  const t10 = await tugas(U.tut, { j: 'Banding harga H2 abu-abu dan biru', p: 's61', t: H(3), tg: T.k61 });
  await tutup(U.tut, t10, false);
  await tugas(U.mgr, { j: 'Draf nota dinas usulan harga', p: 's61', t: H(4), tg: T.k61 });

  // ---- rencana ----
  const depan = [
    ['s11', 1, 'Forecast Desember'],
    ['s15', 2, 'Audit ulang'],
    ['s14', 1, 'Izin TUKS'],
    ['s12', 3, 'TVV disetujui', true],
    ['s13', 1, 'Rapat Serang'],
    ['s41', 2, 'HoA POWER-BIO', true],
    ['s61', 1, 'Pitch Samator'],
    ['s72', 1, 'Bahan rakor'],
  ];
  for (const [p, n, s, ms] of depan) await tgLangsung(p, n, s, '', U.isna, { ms });

  // ---- tugas di luar target ----
  for (const [j, p, u] of [
    ['Notulen rakor mingguan pasokan', 's74', U.isna],
    ['Rekap harga cangkang sawit bulanan', 's73', U.tut],
    ['Pemetaan lokasi stockpile Jawa Timur', 's14', U.isna],
    ['Surat undangan rapat koordinasi', 's74', U.fik],
  ])
    await tugas(u, { j, p, t: H(8) });
  return { U, T, MI, TD };
}
module.exports = { seed };

if (require.main === module) {
  const pool = new Pool({ host: 'localhost', user: 'postgres', password: 'pg', database: 'spb' });
  seed(pool)
    .then(async (r) => {
      const n = (await pool.query('select count(*)::int n from target_mingguan')).rows[0].n,
        t = (await pool.query('select count(*)::int n from tugas')).rows[0].n;
      console.log(`Data mockup: ${n} target, ${t} tugas (minggu ini ${r.MI}). Akun: akhmad.kunio (Manager), isna, tutuko, fikri, anita.puspitasari; password Rahasia123.`);
      await pool.end();
    })
    .catch(async (e) => {
      console.error(e);
      await pool.end();
      process.exit(1);
    });
}
