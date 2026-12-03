// Tambahan data dummy untuk gambar perbandingan Tugas › Kanban dan Kotak masuk (docs/mockup: tugas-kanban, kotak-masuk).
// HANYA lokal, JANGAN dijalankan di production. Dijalankan SETELAH seed-mockup.js:
//   ./reset.sh && node seed-mockup.js && node seed-mockup-tugas.js   (lalu PORT=8790 node ui-server.js)
// Isi: tugas di luar target dihapus (agar kolom On progress seperti mockup), 3 tugas Belum dimulai, Prioritas,
// arahan VP, permintaan pengalihan PIC, 2 agenda hari ini (satu ruangan siap oleh Fikri, satu online).
const { Pool } = require('pg');

async function seedTugas(pool) {
  const sql = async (q, p) => (await pool.query(q, p)).rows;
  const u = async (n) => (await sql('select id from pengguna where username=$1', [n]))[0].id;
  const U = { mgr: await u('akhmad.kunio'), isna: await u('isna'), tut: await u('tutuko'), fik: await u('fikri'), vp: await u('anita.puspitasari') };
  const { mi, td } = (await sql('select minggu_ini()::text mi, hari_ini()::text td'))[0];
  const H = (n) => new Date(Date.parse(mi + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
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
  // tugas di luar target dari seed-mockup dihapus langsung (trigger dimatikan sementara; hanya data lokal)
  await sql('set session_replication_role = replica');
  await sql('delete from tugas_riwayat where tugas_id in (select id from tugas where target_id is null)');
  await sql('delete from tugas where target_id is null');
  await sql('set session_replication_role = origin');
  const tugas = (uid, j, p, m, t) =>
    as(uid, 'select * from tambah_tugas(p_judul=>$1,p_program_id=>$2,p_pic_id=>$3,p_mulai=>$4,p_tenggat=>$5,p_prioritas=>false)', [j, p, uid, m, t]);
  await tugas(U.isna, 'Rekap kebutuhan lahan jembatan timbang', 's12', H(4), H(8));
  await tugas(U.tut, 'Kontak pemasok cangkang untuk uji karbonisasi', 's21', H(4), H(9));
  await tugas(U.fik, 'Rapikan daftar ruangan lantai 5', 's74', H(4), H(7));
  await sql("update tugas set prioritas='tinggi' where judul in ('Survei lokasi TUKS Sampit','Lengkapi TVV KKP hub','Draf nota dinas usulan harga')");
  // arahan VP (dicatat kemarin), belum dijadikan tugas
  await sql(
    "insert into arahan(portofolio_id,sumber,teks,tanggal,dicatat_oleh,dibuat_pada) values('g6','vp','Siapkan bahan paparan Bio-H2 untuk rapat Direksi',$1::date - 1,$2, now() - interval '20 hours')",
    [td, U.vp],
  );
  // pengalihan PIC: Tutuko meminta Skenario pengumpulan kotoran dialihkan ke Isna
  const sk = (await sql("select id from tugas where judul like 'Skenario pengumpulan%'"))[0].id;
  await sql(
    "insert into permintaan(jenis,tugas_id,diajukan_oleh,dari_pic,ke_pic,alasan) values('pic',$1,$2,$2,$3,'data kandang dipegang Isna')",
    [sk, U.tut, U.isna],
  );
  // agenda hari ini: rakor (ruangan siap, ditandai Fikri) dan rapat online
  const r5 = (await sql('select id from ruangan order by lantai desc, urut limit 1'))[0].id;
  const ag = async (o) =>
    (
      await sql(
        `insert into agenda(judul,tanggal,jam_mulai,jam_selesai,tempat,dibuat_oleh,minta_ruang,minta_konsumsi,konsumsi_jumlah,layanan_status,layanan_oleh,layanan_pada,bentuk,tautan_rapat,lokasi)
         values($1,$2,$3,$4,'',$5,$6,$6,$7,$8,$9,$10,$11,$12,'kantor') returning id`,
        [o.j, td, o.m, o.s, U.mgr, !!o.ruang, o.ruang ? 8 : 0, o.ruang ? 'siap' : null, o.ruang ? U.fik : null, o.ruang ? new Date(Date.now() - 18 * 36e5) : null, o.b, o.url || ''],
      )
    )[0].id;
  const a1 = await ag({ j: 'Rakor mingguan SPB Bio', m: '10:00', s: '11:30', ruang: true, b: 'offline' });
  await sql('insert into agenda_ruangan(agenda_id,ruangan_id) values($1,$2)', [a1, r5]);
  const a2 = await ag({ j: 'Pembahasan teknis BioCNG dengan POWER-BIO', m: '14:00', s: '15:00', b: 'online', url: 'https://meet.example.com/biocng' });
  for (const a of [a1, a2]) for (const p of [U.mgr, U.isna, U.tut]) await sql('insert into agenda_peserta values($1,$2)', [a, p]);
}
module.exports = { seedTugas };

if (require.main === module) {
  const pool = new Pool({ host: 'localhost', user: 'postgres', password: 'pg', database: 'spb' });
  seedTugas(pool)
    .then(async () => {
      console.log('Data mockup Tugas & Kotak masuk ditambahkan.');
      await pool.end();
    })
    .catch(async (e) => {
      console.error(e);
      await pool.end();
      process.exit(1);
    });
}
