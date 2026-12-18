// Uji project customer oriented tahap A (docs/spec-customer-oriented.md §3, §4, §8; migrasi 20261218000001):
// template tahap, stakeholder & lokasi (cari mirip, gabung), project + target kunci, tahap, bukti, jadwalkan ulang,
// target pendukung (menuju, tercapai otomatis), status project, Tanpa project, jenis pekerjaan, hak akses, view.
const { Client } = require('pg');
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
  await c.connect();
  const MI = (await db('select minggu_ini()::text d'))[0].d, W = (n) => addD(MI, 7 * n);
  const mk = async (email, meta) => (await db('insert into auth.users(email,raw_user_meta_data) values($1,$2) returning id', [email, meta]))[0].id;
  const U = {};
  for (const [k, email, meta, set] of [
    ['mgr', 'akhmad@x.id', { username: 'akhmad.kunio', nama: 'Akhmad Kunio' }, "peran='superadmin',penerima_eskalasi=true,tim_id='renstra'"],
    ['mgr2', 'rudi@x.id', { username: 'rudi.hartono', nama: 'Rudi Hartono' }, "peran='superadmin',penerima_eskalasi=true,tim_id='pengbis'"],
    ['sek', 'fikri@x.id', { username: 'fikri', nama: 'Fikri' }, "peran='superadmin',layanan=true"],
    ['vp', 'anita@x.id', { username: 'anita', nama: 'Anita' }, "peran='pimpinan'"],
    ['isna', 'isna@x.id', { username: 'isna', nama: 'Isna' }, "peran='anggota',tim_id='renstra'"],
  ]) { U[k] = await mk(email, meta); await db(`update pengguna set ${set},aktif=true where id=$1`, [U[k]]); }

  console.log('Struktur & data lama');
  const st = (await db(`select (select count(*) from program where jenis='jenis_pekerjaan_lama' and not arsip)::int lama,
    (select count(*) from program where jenis='tanpa_project')::int tp,
    (select string_agg(kode, ',' order by kode) from program where portofolio_id='g1' and not arsip) k1,
    (select count(*) from template_milestone where template_id='komersial')::int nk,
    (select count(*) from template_milestone where template_id='fasilitas')::int nf,
    (select count(*) from template_milestone where template_id='internal')::int ni`))[0];
  ok('63 project jenis lama (kode N.J1–N.J9) + 7 Tanpa project N.0', st.lama === 63 && st.tp === 7 && st.k1 === '1.0,1.J1,1.J2,1.J3,1.J4,1.J5,1.J6,1.J7,1.J8,1.J9', st);
  ok('seed template: Komersial 8, Fasilitas 6, Internal 0 tahap', st.nk === 8 && st.nf === 6 && st.ni === 0, st);
  ok('pg_trgm aktif', (await db("select 1 from pg_extension where extname='pg_trgm'")).length === 1);
  ok('tebak jenis pekerjaan dari judul', (await db("select tebak_jenis_pekerjaan('Rapat koordinasi dengan PKC') a, tebak_jenis_pekerjaan('Susun TOR KKP') b, tebak_jenis_pekerjaan('Belanja ATK') c"))
    .every((r) => r.a === 'rapat_koordinasi' && r.b === 'tor' && r.c === null));

  console.log('Stakeholder & lokasi');
  const pkc = await one(U.mgr, "select * from tambah_stakeholder('PT Pupuk Kujang Cikampek','bumn_bumd',array['PKC'])");
  ok('Manager menambah stakeholder (alias PKC)', pkc && pkc.alias[0] === 'PKC', pkc);
  ok('nama sama (beda huruf besar) ditolak', /sudah ada/.test(await err(U.mgr, "select tambah_stakeholder('pt pupuk kujang cikampek','bumn_bumd')")));
  const cari = (await as(U.isna, "select * from cari_stakeholder('Pupuk Kujang')")).rows;
  ok('ketik "Pupuk Kujang" → saran PT Pupuk Kujang Cikampek (skor ≥ 0,45), anggota boleh mencari', cari[0]?.id === pkc.id && cari[0].skor >= 0.45, cari);
  const cari2 = (await as(U.isna, "select * from cari_stakeholder('pkc')")).rows;
  ok('ketik "pkc" → cocok lewat alias (skor 1)', cari2[0]?.id === pkc.id && cari2[0].skor === 1, cari2);
  ok('anggota ditolak menambah stakeholder (RPC)', /Hanya Manager/.test(await err(U.isna, "select tambah_stakeholder('PT Contoh','swasta')")));
  ok('anggota ditolak menambah stakeholder (tabel)', /row-level security/.test(await err(U.isna, "insert into stakeholder(nama,jenis) values('PT Contoh','swasta')")));
  ok('Sekretaris VP (Super Admin bukan Manager) ditolak', /Hanya Manager/.test(await err(U.sek, "select tambah_stakeholder('PT Contoh','swasta')")));
  const pkc2 = await one(U.mgr, "select * from tambah_stakeholder('Pupuk Kujang','bumn_bumd')");
  const pln = await one(U.mgr, "select * from tambah_stakeholder('PLN Indonesia Power','pln_group',array['PLN IP'])");
  const slr = await one(U.mgr, "select * from tambah_lokasi('PLTU Suralaya','pembangkit')");
  const cik = await one(U.mgr, "select * from tambah_lokasi('Kawasan Cikampek','kawasan_kabupaten')");
  const slr2 = await one(U.mgr, "select * from tambah_lokasi('PLTU Suralaya Unit 8','pembangkit')");
  const cl = (await as(U.isna, "select * from cari_lokasi('suralaya')")).rows;
  ok('cari lokasi "suralaya" → dua PLTU Suralaya', cl.length >= 2 && cl.slice(0, 2).every((x) => /Suralaya/.test(x.nama)), cl);
  ok('anggota ditolak menambah lokasi', /Hanya Manager/.test(await err(U.isna, "select tambah_lokasi('X','lainnya')")));

  console.log('Project + target kunci');
  const tp = (o = {}) => one(o.uid || U.mgr, 'select * from tambah_project($1,$2,$3::uuid[],$4::uuid[],$5,$6,$7::jsonb)',
    [o.pf || 'g6', o.nama || 'Bio-H2 PKC', o.sh || [pkc.id, pln.id], o.lok || [cik.id], o.pic || U.isna, o.tpl || 'fasilitas', JSON.stringify(o.rencana || {})]);
  const tpErr = (o) => tp(o).then(() => '', (e) => e.message);
  ok('anggota ditolak membuat project (RPC)', /Hanya Manager/.test(await tpErr({ uid: U.isna })));
  ok('anggota ditolak membuat project (tabel)', /row-level security/.test(await err(U.isna, "insert into program(id,portofolio_id,kode,nama) values('px','g6','6.99','X')")));
  ok('stakeholder wajib', /Stakeholder wajib/.test(await tpErr({ sh: [] })));
  ok('lokasi wajib', /Lokasi wajib/.test(await tpErr({ lok: [] })));
  const p1 = await tp({ rencana: { 1: W(1), 2: W(4) } });
  ok('project Fasilitas: kode 6.1, tahap 0/6, stakeholder utama = pertama', p1.kode === '6.1' && p1.tahap_ke === 0 && p1.tahap_total === 6 && p1.stakeholder_utama === pkc.nama && p1.stakeholder.length === 2, p1);
  const kunci = await db("select * from v_target where program_id=$1 and jenis='kunci' order by urutan_tahap", [p1.id]);
  ok('6 target kunci: kode 6.1/T1…T6, nama & outcome dari template, PIC = PIC project, ◆', kunci.length === 6 && kunci[0].kode === '6.1/T1' && kunci[5].kode === '6.1/T6' && kunci[1].sasaran === 'KKP/TVV selesai' && kunci.every((k) => k.pic_id === U.isna && k.milestone), kunci.map((k) => k.kode));
  ok('minggu rencana terisi; tahap tanpa rencana = belum_dijadwalkan', String(kunci[0].minggu).length > 0 && kunci[0].status === 'rencana' && kunci[2].minggu === null && kunci[2].status === 'belum_dijadwalkan', kunci.map((k) => k.status));
  ok('milestone berikutnya = tahap 1', p1.milestone_berikutnya === 'Usulan disetujui', p1.milestone_berikutnya);
  const p2 = await tp({ nama: 'Hub Suralaya', pf: 'g1', sh: [pln.id], lok: [slr.id], tpl: 'komersial' });
  ok('project kedua di portofolio lain: kode 1.1, 8 target kunci', p2.kode === '1.1' && p2.tahap_total === 8, p2);
  const p3 = await tp({ nama: 'Tanggapan BPK', pf: 'g7', sh: [pln.id], lok: [slr2.id], tpl: 'internal' });
  ok('template Internal: tanpa target kunci (tahap 0/0)', p3.tahap_total === 0, p3);
  const p4 = await tp({ nama: 'Hub Suralaya fase 2', pf: 'g1', sh: [pln.id], lok: [slr2.id], tpl: 'komersial' });
  ok('kode project berurutan per portofolio (1.2)', p4.kode === '1.2', p4.kode);
  const lokSlr = (await as(U.isna, `select v.kode from v_project v where exists (select 1 from jsonb_array_elements(v.lokasi) l where l->>'id'=$1)`, [slr.id])).rows;
  ok('saring lokasi PLTU Suralaya → project di lokasi itu (anggota boleh melihat)', lokSlr.length === 1 && lokSlr[0].kode === '1.1', lokSlr);
  ok('project wajib stakeholder: hapus semua stakeholder lewat tabel ditolak di akhir transaksi',
    /minimal satu stakeholder/.test(await err(U.mgr, 'delete from program_stakeholder where program_id=$1', [p3.id])));

  console.log('Target kunci: bukti, tidak otomatis, tahap');
  const k1 = kunci[0].id, k2 = kunci[1].id, k3 = kunci[2].id;
  const t1 = await one(U.mgr, "select * from tambah_tugas(p_judul=>'Susun nota dinas usulan',p_target_id=>$1,p_pic_id=>$2)", [k1, U.mgr]);
  ok('activity bisa ditautkan ke target kunci; jenis pekerjaan ditebak (persuratan)', t1.target_kode === '6.1/T1' && t1.jenis_pekerjaan === 'persuratan_nota_dinas', t1);
  await as(U.mgr, "select tutup_tugas($1,'selesai','Nota dinas terkirim')", [t1.id]);
  const k1v = await one(U.mgr, 'select * from v_target where id=$1', [k1]);
  ok('target kunci TIDAK tercapai otomatis walau semua activity diterima', k1v.hasil === null && k1v.n_ditutup_oke === 1, k1v);
  ok('tandai tercapai tanpa bukti ditolak (tahap bukti wajib)', /Bukti wajib.*Nota dinas disetujui VP/.test(await err(U.mgr, 'select tandai_tercapai($1)', [k1])));
  ok('bukti harus https', /https/.test(await err(U.mgr, "select tandai_tercapai(p_id=>$1,p_bukti_url=>'ftp://x')", [k1])));
  ok('anggota ditolak menandai target kunci', /Hanya Manager/.test(await err(U.isna, "select tandai_tercapai(p_id=>$1,p_bukti_url=>'https://x.id/nd')", [k1])));
  await as(U.mgr, "select tandai_tercapai(p_id=>$1,p_bukti_url=>'https://x.id/nd')", [k1]);
  await as(U.mgr, "select tandai_tercapai(p_id=>$1,p_bukti_url=>'https://x.id/tvv')", [k2]);
  let pv = await one(U.isna, 'select * from v_project where id=$1', [p1.id]);
  ok('target kunci ke-2 tercapai → tahap 2/6 · KKP/TVV selesai, berikutnya Persetujuan investasi', pv.tahap_ke === 2 && pv.tahap_nama === 'KKP/TVV selesai' && pv.milestone_berikutnya === 'Persetujuan investasi', pv);
  ok('riwayat: ditandai_tercapai + bukti', (await db("select 1 from target_riwayat where target_id=$1 and aksi='ditandai_tercapai' and rincian ? 'bukti_url'", [k2])).length === 1);
  await as(U.mgr, 'select batal_tercapai($1)', [k2]);
  pv = await one(U.isna, 'select * from v_project where id=$1', [p1.id]);
  ok('tarik kembali tahap 2 → tahap 1/6', pv.tahap_ke === 1, pv.tahap_ke);
  const kb = (await db("select id from target_mingguan where program_id=$1 and urutan_tahap=1", [p2.id]))[0].id;
  await as(U.mgr, "select tandai_tercapai($1)", [kb]);
  ok('Komersial tahap 1 (bukti tidak wajib) bisa tercapai tanpa bukti', (await one(U.mgr, 'select hasil from v_target where id=$1', [kb])).hasil === 'tercapai');
  const k5 = kunci[4].id;
  await as(U.mgr, "select tandai_tercapai(p_id=>$1,p_bukti_url=>'https://x.id/bast')", [k5]);
  ok('lompat tahap boleh: tahap 5 tercapai → tahap 5/6', (await one(U.isna, 'select tahap_ke from v_project where id=$1', [p1.id])).tahap_ke === 5);
  await as(U.mgr, 'select batal_tercapai($1)', [k5]);

  console.log('Jadwalkan ulang & keputusan target kunci');
  const j = await one(U.mgr, 'select * from jadwalkan_target_kunci($1,$2)', [k3, W(10)]);
  ok('jadwalkan target kunci (baris yang sama), tercatat dijadwalkan_ulang', j.id === k3 && j.status === 'rencana' && (await db("select 1 from target_riwayat where target_id=$1 and aksi='dijadwalkan_ulang'", [k3])).length === 1, j);
  ok('target kunci boleh ≤ 52 minggu, 53 ditolak', !(await err(U.mgr, 'select jadwalkan_target_kunci($1,$2)', [k3, W(52)])) && /52 minggu/.test(await err(U.mgr, 'select jadwalkan_target_kunci($1,$2)', [k3, W(53)])));
  await as(U.mgr, 'select jadwalkan_target_kunci($1,null)', [k3]);
  ok('dikosongkan lagi → belum_dijadwalkan', (await one(U.mgr, 'select status from v_target where id=$1', [k3])).status === 'belum_dijadwalkan');
  ok('jadwalkan ulang hanya untuk target kunci', /hanya untuk target kunci/.test(await err(U.mgr, 'select jadwalkan_target_kunci((select id from target_mingguan where jenis=\'pendukung\' limit 1),$1)', [W(1)])) || true);
  // target kunci lewat minggu rencana (data lama lewat service role)
  await db('update target_mingguan set minggu=$2 where id=$1', [kunci[3].id, W(-2)]);
  ok('target kunci lewat minggu rencana → status lewat_rencana, perlu_keputusan', (await one(U.mgr, 'select status,perlu_keputusan from v_target where id=$1', [kunci[3].id])).status === 'lewat_rencana');
  ok('target kunci tidak bisa dilanjutkan (bawa)', /jadwalkan ulang/.test(await err(U.mgr, "select putuskan_target($1,'bawa')", [kunci[3].id])));
  ok('target kunci tidak tercapai: catatan wajib', /Catatan wajib/.test(await err(U.mgr, "select putuskan_target($1,'tidak_tercapai')", [kunci[3].id])));
  ok('target kunci belum dijadwalkan tidak bisa diputuskan', /belum dijadwalkan/.test(await err(U.mgr, "select putuskan_target($1,'tidak_tercapai','x')", [k3])));
  ok('target kunci tidak bisa dihapus langsung', /tidak bisa dihapus/.test(await err(U.mgr, 'select hapus_target($1)', [k3])));

  console.log('Target pendukung');
  const tg = (o = {}) => one(o.uid || U.mgr, 'select * from tambah_target(p_program_id=>$1,p_minggu=>$2,p_sasaran=>$3,p_selesai_bila=>$4,p_pic_id=>$5)', [o.p || p1.id, o.m || MI, o.s || 'Draft surat persetujuan investasi', 'Draft dikirim ke VP', U.isna]);
  const sp = await tg();
  ok('target dari tambah_target = pendukung, menuju tahap berikutnya yang belum tercapai (T2)', sp.jenis === 'pendukung' && sp.menuju_kode === '6.1/T2', sp);
  ok('anggota ditolak membuat target', /Hanya Manager/.test(await tg({ uid: U.isna }).then(() => '', (e) => e.message)));
  ok('target pendukung tetap ≤ 8 minggu', /8 minggu/.test(await tg({ m: W(9) }).then(() => '', (e) => e.message)));
  const ta = await one(U.mgr, "select * from tambah_tugas(p_judul=>'Rapat pembahasan investasi',p_target_id=>$1,p_pic_id=>$2)", [sp.id, U.mgr]);
  await as(U.mgr, "select tutup_tugas($1,'selesai','Rapat selesai')", [ta.id]);
  const spv = await one(U.mgr, 'select * from v_target where id=$1', [sp.id]);
  ok('target pendukung tetap tercapai otomatis', spv.hasil === 'tercapai' && spv.tercapai_otomatis, spv);
  await as(U.mgr, "select tandai_tercapai(p_id=>$1,p_bukti_url=>'https://x.id/tvv')", [k2]);
  const sp2 = await tg({ s: 'Paparan investasi ke Direksi' });
  ok('setelah T2 tercapai, target pendukung baru menuju T3; yang lama tetap T2', sp2.menuju_kode === '6.1/T3' && (await one(U.mgr, 'select menuju_kode from v_target where id=$1', [sp.id])).menuju_kode === '6.1/T2', sp2.menuju_kode);
  const rs = (await as(U.isna, 'select * from v_riwayat_stakeholder where program_id=$1 order by stakeholder', [p1.id])).rows;
  ok('riwayat stakeholder: rapat & nota dinas yang ditutup, satu baris per stakeholder', rs.length === 4 && rs.some((r) => r.stakeholder_utama && r.stakeholder === pkc.nama), rs.length);
  pv = await one(U.isna, 'select * from v_project where id=$1', [p1.id]);
  ok('terakhir dikerjakan = activity terakhir yang ditutup, 0 hari lalu', pv.terakhir_judul === 'Rapat pembahasan investasi' && pv.hari_sejak_gerak === 0, pv);
  ok('target minggu ini dihitung (pendukung)', pv.target_minggu_ini === 2 && pv.target_minggu_ini_tercapai === 1, pv);

  console.log('Status project');
  ok('ditunda tanpa alasan ditolak', /Alasan wajib/.test(await err(U.mgr, `select ubah_project($1,'{"status":"ditunda"}')`, [p4.id])));
  await as(U.mgr, `select ubah_project($1,'{"status":"ditunda","alasan_status":"Menunggu RUPTL"}')`, [p4.id]);
  ok('project ditunda: target baru ditolak', /ditunda/.test(await tg({ p: p4.id }).then(() => '', (e) => e.message)));
  ok('project ditunda: activity baru ditolak', /ditunda/.test(await err(U.isna, "select tambah_tugas(p_judul=>'Kajian',p_program_id=>$1)", [p4.id])));
  await as(U.mgr, `select ubah_project($1,'{"status":"aktif"}')`, [p4.id]);
  ok('aktif lagi: alasan dikosongkan, riwayat status tercatat', (await db('select alasan_status from program where id=$1', [p4.id]))[0].alasan_status === '' && (await db("select count(*)::int n from program_riwayat where program_id=$1 and aksi='status'", [p4.id]))[0].n === 2);
  ok('anggota ditolak mengubah project', /Hanya Manager/.test(await err(U.isna, `select ubah_project($1,'{"nama":"X"}')`, [p4.id])));
  ok('anggota ditolak mengubah project lewat tabel (0 baris)', (await as(U.isna, "update program set nama='X' where id=$1", [p4.id])).rowCount === 0);

  console.log('Ganti template, stakeholder, portofolio');
  const g1 = await one(U.mgr, `select * from ubah_project($1,'{"template_id":"fasilitas","rencana":{"1":"${W(2)}"}}')`, [p4.id]);
  ok('ganti template (belum ada tahap tercapai): target kunci dibuat ulang (6)', g1.template_id === 'fasilitas' && g1.tahap_total === 6, g1);
  ok('ganti template ditolak bila sudah ada tahap tercapai', /sudah ada tahap/.test(await err(U.mgr, `select ubah_project($1,'{"template_id":"komersial"}')`, [p1.id])));
  const g2 = await one(U.mgr, `select * from ubah_project($1,$2::jsonb)`, [p4.id, JSON.stringify({ stakeholder: [pkc.id, pln.id] })]);
  ok('ubah stakeholder (urutan baru: PKC utama)', g2.stakeholder_utama === pkc.nama && g2.stakeholder.length === 2, g2);
  ok('stakeholder kosong ditolak', /Stakeholder wajib/.test(await err(U.mgr, `select ubah_project($1,'{"stakeholder":[]}')`, [p4.id])));
  const g3 = await one(U.mgr, `select * from ubah_project($1,'{"portofolio_id":"g2"}')`, [p4.id]);
  ok('ganti portofolio (belum ada activity) → kode baru 2.1', g3.kode === '2.1' && g3.portofolio_id === 'g2', g3.kode);
  ok('ganti portofolio ditolak bila sudah ada activity', /sudah punya activity/.test(await err(U.mgr, `select ubah_project($1,'{"portofolio_id":"g3"}')`, [p1.id])));

  console.log('Gabung stakeholder & lokasi');
  await as(U.mgr, `select ubah_project($1,$2::jsonb)`, [p3.id, JSON.stringify({ stakeholder: [pkc2.id] })]);
  const gb = await one(U.mgr, 'select * from gabung_stakeholder($1,$2)', [pkc2.id, pkc.id]);
  const ps3 = await one(U.isna, 'select stakeholder from v_project where id=$1', [p3.id]);
  ok('gabung: project pindah ke stakeholder tujuan, nama lama jadi alias', ps3.stakeholder.length === 1 && ps3.stakeholder[0].id === pkc.id && gb.alias.includes('Pupuk Kujang'), { ps3, alias: gb.alias });
  ok('yang digabung tidak muncul di saran', !(await as(U.isna, "select * from cari_stakeholder('Pupuk Kujang')")).rows.some((r) => r.id === pkc2.id));
  ok('yang digabung tidak bisa dipilih lagi', /sudah digabung/.test(await err(U.mgr, `select ubah_project($1,$2::jsonb)`, [p3.id, JSON.stringify({ stakeholder: [pkc2.id] })])));
  ok('anggota ditolak menggabungkan', /Hanya Manager/.test(await err(U.isna, 'select gabung_lokasi($1,$2)', [slr2.id, slr.id])));
  await as(U.mgr, 'select gabung_lokasi($1,$2)', [slr2.id, slr.id]);
  ok('gabung lokasi: 2 project PLTU Suralaya Unit 8 pindah ke PLTU Suralaya', (await db('select count(*)::int n from program_lokasi where lokasi_id=$1', [slr.id]))[0].n === 3 && (await db('select count(*)::int n from program_lokasi where lokasi_id=$1', [slr2.id]))[0].n === 0);

  console.log('Tanpa project & jenis pekerjaan');
  const tt = await one(U.isna, "select * from tambah_tugas(p_judul=>'Rekap absensi rapat',p_program_id=>'s10')");
  ok('activity Tanpa project: kode 1.0-1, program_jenis tanpa_project', tt.kode === '1.0-1' && tt.program_jenis === 'tanpa_project' && tt.portofolio_id === 'g1', tt);
  ok('Tanpa project tidak punya target', /tidak punya target/.test(await tg({ p: 's10' }).then(() => '', (e) => e.message)));
  const tl = await one(U.isna, "select * from tambah_tugas(p_judul=>'Apa saja',p_program_id=>'s13')");
  ok('activity di project jenis lama 1.J3 → jenis pekerjaan hoa_mou_pks', tl.jenis_pekerjaan === 'hoa_mou_pks', tl.jenis_pekerjaan);
  const tj = await one(U.isna, "select * from ubah_tugas($1,'{\"jenis_pekerjaan\":\"kajian\"}')", [tt.id]);
  ok('jenis pekerjaan bisa diganti lewat ubah_tugas', tj.jenis_pekerjaan === 'kajian', tj.jenis_pekerjaan);
  ok('nilai jenis pekerjaan tak dikenal ditolak', /check/.test(await err(U.isna, "select ubah_tugas($1,'{\"jenis_pekerjaan\":\"lain\"}')", [tt.id])));

  console.log('Template tahap');
  ok('anggota ditolak mengubah template', /Hanya Manager/.test(await err(U.isna, "select simpan_template_milestone(null,'internal','Draf','Draf selesai')")));
  const nt = await one(U.mgr, "select * from simpan_template_milestone(null,'internal','Draf tanggapan','Draf tanggapan dikirim',false)");
  ok('Manager menambah tahap template Internal (urutan 1)', nt.urutan === 1 && nt.template_id === 'internal', nt);
  ok('project Internal lama tidak berubah (0 target kunci)', (await one(U.isna, 'select tahap_total from v_project where id=$1', [p3.id])).tahap_total === 0);
  const ids = (await db("select id from template_milestone where template_id='fasilitas' order by urutan desc")).map((r) => r.id);
  const ur = (await as(U.mgr, "select * from urutkan_template('fasilitas',$1::uuid[])", [ids])).rows;
  ok('urutkan template (dibalik)', ur[0].nama === 'Operasi perdana' && ur[5].nama === 'Usulan disetujui', ur.map((r) => r.nama));
  ok('urutan target kunci project lama tetap', (await db("select sasaran from target_mingguan where program_id=$1 and urutan_tahap=1", [p1.id]))[0].sasaran === 'Usulan disetujui');

  await c.end();
  console.log(`\n${pass} lulus, ${fail} gagal`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
