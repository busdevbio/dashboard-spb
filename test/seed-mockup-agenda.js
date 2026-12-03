// Data dummy agenda untuk gambar perbandingan Agenda › Jadwal (docs/mockup: agenda-jadwal).
// HANYA lokal, JANGAN dijalankan di production. Dijalankan SETELAH seed-mockup.js (dan seed-mockup-tugas.js):
//   ./reset.sh && node seed-mockup.js && node seed-mockup-tugas.js && node seed-mockup-agenda.js
// Isi: semua agenda lama dihapus, lalu 7 agenda seperti mockup mulai hari ini (hari ini, hari kerja berikutnya,
// lalu 2 hari kerja setelah akhir pekan). Tanggal dihitung dari hari_ini(), jadi isinya sama dengan mockup bila
// dijalankan pada Kamis.
const { Pool } = require('pg');

async function seedAgenda(pool) {
  const sql = async (q, p) => (await pool.query(q, p)).rows;
  const u = async (n) => (await sql('select id from pengguna where username=$1', [n]))[0].id;
  const U = { mgr: await u('akhmad.kunio'), isna: await u('isna'), tut: await u('tutuko'), fik: await u('fikri'), vp: await u('anita.puspitasari') };
  const { td } = (await sql('select hari_ini()::text td'))[0];
  // hari kerja ke-n mulai hari ini (0 = hari ini)
  const hk = (n) => {
    let d = new Date(td + 'T00:00:00Z'),
      k = 0;
    while (k < n || [0, 6].includes(d.getUTCDay())) {
      d = new Date(+d + 864e5);
      if (![0, 6].includes(d.getUTCDay())) k++;
    }
    return d.toISOString().slice(0, 10);
  };
  await sql('delete from agenda');
  const ruang = async (nama) => (await sql('select id from ruangan where nama=$1', [nama]))[0].id;
  const ag = async (o) => {
    const id = (
      await sql(
        `insert into agenda(judul,tanggal,jam_mulai,jam_selesai,tempat,dibuat_oleh,minta_ruang,minta_konsumsi,konsumsi_jumlah,konsumsi_jenis,konsumsi_siap,
           layanan_status,layanan_catatan,layanan_oleh,layanan_pada,bentuk,tautan_rapat,lokasi,mitra)
         values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19) returning id`,
        [
          o.j, o.t, o.m, o.s, o.tempat || '', U.mgr, !!o.ruang, !!o.kons, o.kons || 0, o.kons ? 'snack' : '', !!o.kons && o.lay === 'siap',
          o.lay || null, o.cat || '', o.lay === 'siap' ? U.fik : null, o.lay === 'siap' ? new Date(Date.now() - 18 * 36e5) : null,
          o.b, o.url || '', o.luar ? 'luar' : 'kantor', o.mitra || '',
        ],
      )
    )[0].id;
    if (o.ruang && o.lay === 'siap') await sql('insert into agenda_ruangan values($1,$2)', [id, await ruang(o.ruang)]);
    for (const p of o.ps) await sql('insert into agenda_peserta values($1,$2)', [id, U[p]]);
  };
  const t0 = hk(0), t1 = hk(1), t2 = hk(2), t3 = hk(3);
  await ag({ j: 'Rakor mingguan SPB Bio', t: t0, m: '10:00', s: '11:30', b: 'offline', ruang: 'Cofiring', kons: 8, lay: 'siap', cat: 'Kunci ruangan di resepsionis Lt. 7.', ps: ['mgr', 'isna', 'tut', 'fik', 'vp'] });
  await ag({ j: 'Teknis BioCNG dengan POWER-BIO', t: t0, m: '14:00', s: '15:00', b: 'online', url: 'https://zoom.us/j/123456789', mitra: 'PT POWER-BIO', ps: ['mgr', 'tut'] });
  await ag({ j: 'Review KKP Hub dengan Divisi Perencanaan', t: t1, m: '09:00', s: '10:00', b: 'offline', ruang: 'x', lay: 'diajukan', ps: ['mgr', 'isna'] });
  await ag({ j: 'Harga jual Bio-H2 dengan PKC', t: t1, m: '13:30', s: '15:00', b: 'hybrid', ruang: 'x', lay: 'diajukan', url: 'https://teams.microsoft.com/l/meetup-join/abc', mitra: 'PT Pupuk Kujang', ps: ['mgr', 'tut', 'fik'] });
  await ag({ j: 'Rapat BUM Desa Kab. Serang', t: t2, m: '09:00', s: '11:00', b: 'offline', luar: true, tempat: 'Serang', mitra: 'BUM Desa Kab. Serang', ps: ['mgr', 'isna', 'tut'] });
  await ag({ j: 'Koordinasi pasokan cofiring Desember', t: t3, m: '10:00', s: '11:00', b: 'online', url: 'https://zoom.us/j/987654321', ps: ['mgr', 'isna'] });
  await ag({ j: 'Tindak lanjut izin TUKS Sampit', t: t3, m: '14:00', s: '15:00', b: 'offline', ruang: 'Energi Hijau', lay: 'siap', ps: ['isna', 'tut'] });
}
module.exports = { seedAgenda };

if (require.main === module) {
  const pool = new Pool({ host: 'localhost', user: 'postgres', password: 'pg', database: 'spb' });
  seedAgenda(pool)
    .then(async () => {
      console.log('Data mockup Agenda ditambahkan.');
      await pool.end();
    })
    .catch(async (e) => {
      console.error(e);
      await pool.end();
      process.exit(1);
    });
}
