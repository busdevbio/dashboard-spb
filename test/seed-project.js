// Data dummy project customer oriented (spec customer oriented langkah 2): stakeholder, lokasi, 3 project.
// HANYA lokal, JANGAN dijalankan di production. Dijalankan SETELAH seed-mockup.js (dan seed-mockup-tugas.js):
//   ./reset.sh && node seed-mockup.js && node seed-mockup-tugas.js && node seed-project.js
// Isi sengaja memuat pasangan mirip ("Pupuk Kujang" & "PT Pupuk Kujang Cikampek", "PLTU Suralaya" &
// "PLTU Suralaya Unit 8") untuk menguji tanda "Mirip" dan Gabungkan.
const { Pool } = require('pg');

async function seedProject(pool) {
  const u = async (n) => (await pool.query('select id from pengguna where username=$1', [n])).rows[0].id;
  const mgr = await u('akhmad.kunio'),
    isna = await u('isna'),
    tut = await u('tutuko');
  // jalankan sebagai Manager (RPC memeriksa auth.uid())
  const as = async (q, p) => {
    const c = await pool.connect();
    try {
      await c.query('begin');
      await c.query('set local role authenticated');
      await c.query("select set_config('request.jwt.claims',$1,true)", [JSON.stringify({ sub: mgr, role: 'authenticated' })]);
      const r = await c.query(q, p);
      await c.query('commit');
      return r.rows[0];
    } catch (e) {
      await c.query('rollback');
      throw e;
    } finally {
      c.release();
    }
  };
  const sh = (n, j, a = []) => as('select * from tambah_stakeholder($1,$2,$3::text[])', [n, j, a]);
  const lk = (n, j) => as('select * from tambah_lokasi($1,$2)', [n, j]);
  const pkc = await sh('PT Pupuk Kujang Cikampek', 'bumn_bumd', ['PKC']);
  await sh('Pupuk Kujang', 'bumn_bumd');
  const ip = await sh('PLN Indonesia Power', 'pln_group', ['PLN IP']);
  const best = await sh('PT BEST', 'swasta');
  const ebtke = await sh('Ditjen EBTKE', 'pemerintah_regulator', ['EBTKE']);
  const slr = await lk('PLTU Suralaya', 'pembangkit');
  await lk('PLTU Suralaya Unit 8', 'pembangkit');
  const cik = await lk('Kawasan Cikampek', 'kawasan_kabupaten');
  const blw = await lk('PLTGU Belawan', 'pembangkit');
  const { mi } = await as("select (date_trunc('week', hari_ini()))::date::text mi");
  const mg = (n) => new Date(Date.parse(mi + 'T00:00:00Z') + n * 7 * 864e5).toISOString().slice(0, 10);
  const tp = (pf, nama, s, l, pic, tpl, rencana) =>
    as('select * from tambah_project($1,$2,$3::uuid[],$4::uuid[],$5,$6,$7::jsonb)', [pf, nama, s, l, pic, tpl, JSON.stringify(rencana)]);
  await tp('g6', 'Bio-H2 PKC Cikampek', [pkc.id, ip.id], [cik.id], isna, 'fasilitas', { 1: mg(1), 2: mg(4) });
  await tp('g4', 'BioCNG Belawan', [best.id, ip.id], [blw.id], tut, 'komersial', { 1: mg(0), 2: mg(3), 3: mg(8) });
  await tp('g1', 'Cofiring PLTU Suralaya', [ip.id, ebtke.id], [slr.id], isna, 'internal', {});
}
module.exports = { seedProject };

if (require.main === module) {
  const pool = new Pool({ host: 'localhost', user: 'postgres', password: 'pg', database: 'spb' });
  seedProject(pool)
    .then(async () => {
      console.log('Data dummy project ditambahkan.');
      await pool.end();
    })
    .catch(async (e) => {
      console.error(e);
      await pool.end();
      process.exit(1);
    });
}
