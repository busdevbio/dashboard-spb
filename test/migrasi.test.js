// Uji migrasi data penyederhanaan tugas (spec §1): isi data model lama, jalankan migrasi, periksa pemetaan.
// Menjalankan ./reset.sh sendiri (berhenti sebelum migrasi 20261201000001), lalu menerapkan migrasi itu.
const { execSync } = require('child_process');
const path = require('path');
const { Client } = require('pg');
const MIG = '20261201000001';
const FILE = path.join(__dirname, '..', 'supabase', 'migrations', `${MIG}_penyederhanaan_tugas.sql`);
let pass = 0, fail = 0;
const ok = (n, b, x) => { if (b) { pass++; console.log('  ✓', n); } else { fail++; console.log('  ✗', n, x === undefined ? '' : JSON.stringify(x)); } };
(async () => {
  execSync(`${__dirname}/reset.sh ${MIG}`, { stdio: 'inherit' });
  const c = new Client({ host: 'localhost', user: 'postgres', password: 'pg', database: 'spb' });
  await c.connect();
  const q = async (s, p) => (await c.query(s, p)).rows;
  const mk = async (email, nama, set) => { const id = (await q("insert into auth.users(email,raw_user_meta_data) values($1,$2) returning id", [email, { nama }]))[0].id; await q(`update pengguna set ${set},aktif=true where id=$1`, [id]); return id; };
  const mgr = await mk('akhmad@x.id', 'Akhmad', "peran='superadmin',penerima_eskalasi=true");
  const isna = await mk('isna@x.id', 'Isna', "peran='anggota'");
  const T = {};
  const ins = async (k, o) => { T[k] = (await q(`insert into tugas(program_id,judul,status,prioritas,pic_id,mulai,tenggat,terkait,tautan,catatan,kendala,dukungan,terkendala_sejak,hasil,kesimpulan,
      ditugaskan_oleh,diterima_pada,durasi_status,diajukan_pada,selesai_pada,alasan_batal,dibatalkan_oleh,dibatalkan_pada,dibuat_oleh)
    values('s13',$1,$2,$3,$4,'2026-11-20','2026-11-28',$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21) returning id`,
    [k, o.st, o.pr || 'sedang', o.pic || isna, o.terkait || '', o.tautan || '', o.catatan || '', o.kendala || '', o.dukungan || '', o.sejak || null, o.hasil || '', o.kes || '',
     o.asg || null, o.terima || null, o.durasi || null, o.diajukan || null, o.selesai || null, o.alasan || null, o.alasan ? mgr : null, o.alasan ? '2026-11-25T03:00:00Z' : null, o.asg || isna]))[0].id; };
  await ins('todo', { st: 'todo', terkait: 'PLTU Jeranjang', catatan: 'Cek ulang HPS' });
  await ins('run_telat', { st: 'run', kendala: 'Data terlambat dari pemasok', dukungan: 'Pak Tutuko' });
  await ins('block', { st: 'block', kendala: 'Mitra belum kirim dokumen', dukungan: 'Manager', sejak: '2026-11-21T02:00:00Z' });
  await ins('block_tanpa_butuh', { st: 'block', kendala: 'Menunggu tanda tangan', sejak: '2026-11-22T02:00:00Z' });
  await ins('review', { st: 'review', hasil: 'Draft TOR', kes: 'Siap dibahas', tautan: 'https://contoh.id/tor', diajukan: '2026-11-27T04:00:00Z' });
  await ins('done', { st: 'done', pr: 'tinggi', hasil: 'Laporan realisasi', tautan: 'https://contoh.id/lap', selesai: '2026-11-26T04:00:00Z' });
  await ins('batal', { st: 'batal', alasan: 'Digabung ke 1.3-1' });
  await ins('rendah', { st: 'run', pr: 'rendah' });
  await ins('belum_diterima', { st: 'todo', asg: mgr, durasi: 'menunggu' });
  await q("insert into tugas_checklist(tugas_id,urut,teks,selesai) values($1,0,'Kumpulkan data',true),($1,1,'Susun rekap',false)", [T.todo]);
  const P = {};
  P.ext = (await q("insert into permintaan(jenis,tugas_id,diajukan_oleh,ke_tanggal,alasan) values('perpanjangan',$1,$2,'2026-12-10','data') returning id", [T.todo, isna]))[0].id;
  P.batal = (await q("insert into permintaan(jenis,tugas_id,diajukan_oleh,alasan) values('batal',$1,$2,'tidak relevan') returning id", [T.run_telat, isna]))[0].id;
  P.pic = (await q("insert into permintaan(jenis,tugas_id,diajukan_oleh,ke_pic,alasan) values('pic',$1,$2,$3,'cuti') returning id", [T.block, isna, mgr]))[0].id;
  P.lama = (await q("insert into permintaan(jenis,tugas_id,diajukan_oleh,ke_tanggal,status,diputus_oleh,diputus_pada) values('perpanjangan',$1,$2,'2026-12-05','disetujui',$3,now()) returning id", [T.todo, isna, mgr]))[0].id;
  const n0 = +(await q('select count(*) n from tugas'))[0].n;
  const statusLama = Object.fromEntries((await q('select id,status from tugas')).map(r => [r.id, r.status]));

  console.log('Menerapkan migrasi', MIG);
  execSync(`su postgres -c "psql -q -d spb -v ON_ERROR_STOP=1 -f ${FILE}"`, { stdio: 'pipe' });
  const n1 = +(await q('select count(*) n from tugas'))[0].n;
  ok(`jumlah tugas sebelum = sesudah migrasi (${n0} = ${n1})`, n0 === n1 && n0 === 9);
  const R = async k => (await q('select * from tugas where id=$1', [T[k]]))[0];
  const V = async k => (await q('select * from v_tugas where id=$1', [T[k]]))[0];
  ok('kolom status lama tidak berubah (tampilan lama tetap jalan)', (await q('select id,status from tugas')).every(r => statusLama[r.id] === r.status));

  let t = await R('todo');
  ok('Belum dimulai → open', t.keadaan === 'open' && t.hasil_tutup === null && t.review === null);
  ok('Terkait di awal catatan, checklist di akhir', t.catatan === 'Terkait: PLTU Jeranjang\nCek ulang HPS\n- [x] Kumpulkan data\n- [ ] Susun rekap', t.catatan);
  ok('data lama tetap disimpan (terkait, checklist)', t.terkait === 'PLTU Jeranjang' && +(await q('select count(*) n from tugas_checklist where tugas_id=$1', [T.todo]))[0].n === 2);
  t = await R('run_telat');
  ok('On progress dengan alasan terlambat → open, alasan pindah ke catatan, bukan kendala', t.keadaan === 'open' && t.kendala === '' && t.catatan === 'Alasan terlambat: Data terlambat dari pemasok · Butuh: Pak Tutuko', t);
  t = await R('block');
  ok('Terkendala → open + kendala " · Butuh: " + kendala_sejak tetap', t.keadaan === 'open' && t.kendala === 'Mitra belum kirim dokumen · Butuh: Manager' && t.terkendala_sejak.toISOString() === '2026-11-21T02:00:00.000Z', t);
  ok('Terkendala tanpa dukungan → kendala apa adanya', (await R('block_tanpa_butuh')).kendala === 'Menunggu tanda tangan');
  ok('v_tugas: ada_kendala untuk tugas terkendala', (await V('block')).ada_kendala === true && (await V('run_telat')).ada_kendala === false);
  t = await R('review');
  ok('Menunggu review → closed + selesai + menunggu (hasil → catatan_tutup, tautan → tautan_tutup)', t.keadaan === 'closed' && t.hasil_tutup === 'selesai' && t.review === 'menunggu' && t.catatan_tutup === 'Draft TOR\nSiap dibahas' && t.tautan_tutup === 'https://contoh.id/tor' && t.ditutup_pada.toISOString() === '2026-11-27T04:00:00.000Z', t);
  t = await R('done');
  ok('Selesai → closed + selesai + ok', t.keadaan === 'closed' && t.hasil_tutup === 'selesai' && t.review === 'ok' && t.catatan_tutup === 'Laporan realisasi' && t.tautan_tutup === 'https://contoh.id/lap');
  t = await R('batal');
  ok('Dibatalkan → closed + tidak_bisa + ok (alasan → catatan_tutup)', t.keadaan === 'closed' && t.hasil_tutup === 'tidak_bisa' && t.review === 'ok' && t.catatan_tutup === 'Digabung ke 1.3-1' && t.ditutup_oleh === mgr);
  ok('Prioritas Tinggi → prioritas ya; Sedang/Rendah → tidak', (await V('done')).prioritas === true && (await V('rendah')).prioritas === false && (await V('todo')).prioritas === false);
  t = await R('belum_diterima');
  ok('tugas diberikan yang belum diterima → dianggap diterima', !!t.diterima_pada);
  ok('persetujuan durasi menunggu → disetujui', t.durasi_status === 'disetujui');
  const p = Object.fromEntries((await q('select id,status,catatan_putus from permintaan')).map(r => [r.id, r]));
  ok('permintaan perpanjangan menunggu → ditutup dengan keterangan', p[P.ext].status === 'ditolak' && p[P.ext].catatan_putus === 'dihapus oleh penyederhanaan 01/12/2026');
  ok('permintaan pembatalan menunggu → ditutup dengan keterangan', p[P.batal].status === 'ditolak' && /penyederhanaan/.test(p[P.batal].catatan_putus));
  ok('permintaan pengalihan PIC menunggu → tetap menunggu', p[P.pic].status === 'menunggu' && p[P.pic].catatan_putus === '');
  ok('permintaan yang sudah diputus tidak disentuh', p[P.lama].status === 'disetujui' && p[P.lama].catatan_putus === '');
  const kol = Object.fromEntries((await q('select judul,kolom from v_tugas')).map(r => [r.judul, r.kolom]));
  ok('v_tugas.kolom sesuai', kol.todo === 'on_progress' && kol.review === 'menunggu_review' && kol.done === 'selesai' && kol.batal === 'selesai', kol);
  ok('migrasi tidak menulis riwayat palsu', +(await q('select count(*) n from tugas_riwayat'))[0].n === 0);
  console.log(`\n${pass} lulus, ${fail} gagal`); await c.end(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
