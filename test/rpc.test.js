// Uji fungsi RPC tugas (spec penyederhanaan §5, §7, §11) + view v_tugas + riwayat.
const {Client}=require('pg');
const c=new Client({host:'localhost',user:'postgres',password:'pg',database:'spb'});
let pass=0,fail=0;const ok=(n,b,x)=>{if(b){pass++;console.log('  ✓',n)}else{fail++;console.log('  ✗',n,x===undefined?'':JSON.stringify(x))}};
async function as(uid,sql,params=[]){await c.query('begin');try{
  if(uid==='anon')await c.query("set local role anon");else{await c.query("set local role authenticated");await c.query("select set_config('request.jwt.claims',$1,true)",[JSON.stringify({sub:uid,role:'authenticated'})])}
  const r=await c.query(sql,params);await c.query('commit');return r}catch(e){await c.query('rollback');throw e}}
const err=async(uid,sql,p)=>{try{await as(uid,sql,p);return ''}catch(e){return e.message}};
const one=async(uid,sql,p)=>(await as(uid,sql,p)).rows[0];
const db=async(sql,p)=>(await c.query(sql,p)).rows;
const iso=d=>d.toISOString().slice(0,10);
(async()=>{await c.connect();
  const today=(await db("select hari_ini()::text d"))[0].d, add=n=>(await_add(today,n));
  function await_add(d,n){const x=new Date(d+'T00:00:00Z');x.setUTCDate(x.getUTCDate()+n);return iso(x)}
  const mk=async(email,meta)=>(await db("insert into auth.users(email,raw_user_meta_data) values($1,$2) returning id",[email,meta]))[0].id;
  const U={};
  for(const [k,email,meta,set] of [
    ['mgr','akhmad@x.id',{username:'akhmad.kunio',nama:'Akhmad Kunio'},"peran='superadmin',penerima_eskalasi=true"],
    ['sek','fikri@x.id',{username:'fikri',nama:'Fikri'},"peran='superadmin',layanan=true"],
    ['vp','anita@x.id',{username:'anita.puspitasari',nama:'Anita'},"peran='pimpinan'"],
    ['isna','isna@x.id',{username:'isna',nama:'Isna'},"peran='anggota'"],
    ['tut','tutuko@x.id',{username:'tutuko',nama:'Tutuko'},"peran='anggota'"],
    ['off','nonaktif@x.id',{nama:'Calon'},null]]){U[k]=await mk(email,meta);if(set)await db(`update pengguna set ${set},aktif=true where id=$1`,[U[k]])}
  const tambah=(uid,o={})=>one(uid,`select * from tambah_tugas(p_judul=>$1,p_program_id=>$2,p_pic_id=>$3,p_mulai=>$4,p_tenggat=>$5,p_prioritas=>$6,p_milestone=>$7,p_catatan=>$8,p_tautan=>$9,p_sumber=>$10)`,
    [o.j??'Tugas uji',o.p||'s13',o.pic??null,o.m??null,o.t??null,!!o.pr,!!o.ms,o.c??'',o.l??'',o.s||'web']);
  const tambahErr=(uid,o={})=>tambah(uid,o).then(()=>'',e=>e.message);

  console.log('tambah_tugas');
  const a=await tambah(U.isna,{j:'Rekap realisasi kontrak'});
  ok('judul saja → open, On progress, mulai hari ini, deadline +7, PIC & pemberi = pembuat',
    a.status==='open'&&a.kolom==='on_progress'&&iso(a.mulai)===today&&iso(a.tenggat)===add(7)&&a.pic_id===U.isna&&a.pemberi_id===U.isna&&a.prioritas===false&&a.kode==='1.J3-1',a);
  ok('tenggat_awal = deadline saat dibuat',iso(a.tenggat_awal)===add(7));
  ok('judul kosong ditolak',/Judul wajib/.test(await tambahErr(U.isna,{j:'  '})));
  ok('deadline < mulai ditolak',/Deadline harus/.test(await tambahErr(U.isna,{m:add(3),t:add(1)})));
  ok('link non-https ditolak',/https/.test(await tambahErr(U.isna,{l:'http://contoh.id/a'})));
  ok('program tidak dikenal ditolak',/Program tidak/.test(await tambahErr(U.isna,{p:'s99'})));
  const b30=await tambah(U.isna,{j:'Tugas 30 hari',t:add(30),l:'https://contoh.id/file'});
  ok('tugas 30 hari tersimpan tanpa persetujuan Manager',b30.status==='open'&&(await db("select durasi_status from tugas where id=$1",[b30.id]))[0].durasi_status==='disetujui');
  ok('link https tersimpan',b30.tautan==='https://contoh.id/file');
  const besok=await tambah(U.isna,{j:'Mulai besok',m:add(1)});
  ok('mulai besok → Belum dimulai (status lama todo)',besok.kolom==='belum_dimulai'&&besok.status_lama==='todo',besok);
  ok('anggota: milestone lewat RPC ditolak',/Milestone hanya/.test(await tambahErr(U.isna,{ms:true})));
  ok('anggota: menugaskan orang lain ditolak',/Penugasan/.test(await tambahErr(U.isna,{pic:U.tut})));
  ok('Admin & Sekretaris: tidak bisa membuat tugas',/tidak bisa membuat/.test(await tambahErr(U.sek,{p:'s41'})));
  ok('akun nonaktif ditolak',/tidak aktif/.test(await tambahErr(U.off)));
  ok('anon tidak bisa memanggil RPC',!!(await err('anon',"select tambah_tugas('x','s13')")));
  ok('sumber tidak dikenal ditolak',/Sumber/.test(await tambahErr(U.isna,{s:'sms'})));
  const m=await tambah(U.mgr,{j:'Dari Manager',pic:U.tut,ms:true,pr:true,s:'wa'});
  const mr=(await db("select ditugaskan_oleh,diterima_pada,prioritas from tugas where id=$1",[m.id]))[0];
  ok('Manager: menugaskan + milestone + prioritas; dianggap diterima',m.milestone&&m.prioritas&&m.pic_id===U.tut&&mr.ditugaskan_oleh===U.mgr&&!!mr.diterima_pada&&mr.prioritas==='tinggi',m);
  ok('sumber wa tercatat di tugas & riwayat',m.sumber==='wa'&&(await db("select sumber from tugas_riwayat where tugas_id=$1 and aksi='dibuat'",[m.id]))[0].sumber==='wa');

  console.log('ubah_tugas & geser_tenggat');
  const u1=await one(U.isna,"select * from ubah_tugas($1,$2)",[a.id,{judul:'Rekap realisasi kontrak Q4',prioritas:true,catatan:'lihat folder'}]);
  ok('PIC: ubah judul, prioritas, catatan',u1.judul==='Rekap realisasi kontrak Q4'&&u1.prioritas===true&&u1.catatan==='lihat folder');
  ok('judul lama disimpan (notifikasi pemberi)',(await db("select judul_lama from tugas where id=$1",[a.id]))[0].judul_lama==='Rekap realisasi kontrak');
  ok('anggota: milestone lewat ubah_tugas ditolak',/Milestone hanya/.test(await err(U.isna,"select ubah_tugas($1,$2)",[a.id,{milestone:true}])));
  ok('anggota: milestone lewat tabel langsung ditolak',/Milestone hanya/.test(await err(U.isna,"update tugas set milestone=true where id=$1",[a.id])));
  ok('PIC: alihkan PIC sendiri ditolak',/PIC hanya/.test(await err(U.isna,"select ubah_tugas($1,$2)",[a.id,{pic_id:U.tut}])));
  ok('PIC: rebaseline ditolak',/Rebaseline/.test(await err(U.isna,"select ubah_tugas($1,$2)",[a.id,{tenggat_awal:add(20)}])));
  ok('field tidak dikenal ditolak',/tidak dikenal/.test(await err(U.isna,"select ubah_tugas($1,$2)",[a.id,{status:'closed'}])));
  ok('link non-https ditolak',/https/.test(await err(U.isna,"select ubah_tugas($1,$2)",[a.id,{tautan:'ftp://x'}])));
  ok('anggota lain: tidak berhak',/tidak berhak/.test(await err(U.tut,"select ubah_tugas($1,$2)",[a.id,{judul:'x'}])));
  const g=await one(U.isna,"select * from geser_tenggat($1,$2,'wa')",[a.id,add(20)]);
  ok('geser deadline bebas; deadline awal tetap',iso(g.tenggat)===add(20)&&iso(g.tenggat_awal)===add(7)&&g.geser_hari===13,g);
  const rt=await db("select dari::text,ke::text,oleh,sumber from tugas_riwayat_tenggat where tugas_id=$1",[a.id]);
  ok('pergeseran tercatat di tugas_riwayat_tenggat (+sumber)',rt.length===1&&rt[0].dari===add(7)&&rt[0].ke===add(20)&&rt[0].oleh===U.isna&&rt[0].sumber==='wa',rt);
  ok('geser < mulai ditolak',/Deadline harus/.test(await err(U.isna,"select geser_tenggat($1,$2)",[a.id,add(-1)])));
  await as(U.isna,"select ubah_tugas($1,$2)",[a.id,{tenggat:add(21)}]);
  ok('ubah deadline lewat ubah_tugas juga tercatat',(await db("select count(*)::int n from tugas_riwayat_tenggat where tugas_id=$1",[a.id]))[0].n===2);
  ok('Manager: rebaseline',iso((await one(U.mgr,"select * from ubah_tugas($1,$2)",[a.id,{tenggat_awal:add(21)}])).tenggat_awal)===add(21));
  ok('Manager: milestone lewat ubah_tugas',(await one(U.mgr,"select * from ubah_tugas($1,$2)",[a.id,{milestone:true}])).milestone===true);

  console.log('Kendala');
  ok('kendala kosong ditolak',/Kendala wajib/.test(await err(U.isna,"select set_kendala($1,' ')",[a.id])));
  const k1=await one(U.isna,"select * from set_kendala($1,'Data pemasok belum masuk, butuh bantuan Pak Tutuko')",[a.id]);
  ok('kendala diisi → 🚩, kendala_sejak otomatis, status lama block',k1.ada_kendala&&!!k1.kendala_sejak&&k1.status_lama==='block'&&k1.kolom==='on_progress',k1);
  const k2=await one(U.isna,"select * from set_kendala($1,'Data pemasok sebagian masuk')",[a.id]);
  ok('ubah teks kendala: kendala_sejak tetap',+k2.kendala_sejak===+k1.kendala_sejak&&k2.kendala==='Data pemasok sebagian masuk');
  ok('anggota lain tidak bisa mengisi kendala',/tidak berhak/.test(await err(U.tut,"select set_kendala($1,'x')",[a.id])));
  const k3=await one(U.isna,"select * from hapus_kendala($1)",[a.id]);
  ok('kendala teratasi → kendala & sejak kosong, status lama run',!k3.ada_kendala&&k3.kendala===''&&k3.kendala_sejak===null&&k3.status_lama==='run',k3);
  const ak=(await db("select aksi from tugas_riwayat where tugas_id=$1 order by pada",[a.id])).map(r=>r.aksi);
  ok('kendala diisi & teratasi tercatat di riwayat',ak.includes('kendala_diisi')&&ak.includes('kendala_teratasi'),ak);

  console.log('tutup_tugas & review_tugas');
  ok('tutup tidak_bisa tanpa catatan ditolak',/wajib/.test(await err(U.isna,"select tutup_tugas($1,'tidak_bisa','  ')",[a.id])));
  ok('tutup selesai tanpa catatan ditolak',/wajib/.test(await err(U.isna,"select tutup_tugas($1,'selesai',' ')",[a.id])));
  ok('tutup lewat tabel langsung tanpa catatan ditolak',/wajib/.test(await err(U.isna,"update tugas set keadaan='closed',hasil_tutup='selesai',catatan_tutup='' where id=$1",[a.id])));
  ok('hasil tidak dikenal ditolak',/Hasil harus/.test(await err(U.isna,"select tutup_tugas($1,'batal','x')",[a.id])));
  ok('link tutup non-https ditolak',/https/.test(await err(U.isna,"select tutup_tugas($1,'selesai','x','http://x')",[a.id])));
  ok('anggota lain tidak bisa menutup',/tidak berhak/.test(await err(U.tut,"select tutup_tugas($1,'selesai','x')",[a.id])));
  const t1=await one(U.isna,"select * from tutup_tugas($1,'selesai','Rekap selesai','https://contoh.id/rekap')",[a.id]);
  ok('ditutup → closed, Menunggu review, review=menunggu, status lama review',t1.status==='closed'&&t1.kolom==='menunggu_review'&&t1.review==='menunggu'&&t1.hasil==='selesai'&&t1.ditutup_oleh===U.isna&&t1.status_lama==='review',t1);
  ok('tutup lagi ditolak',/sudah ditutup/.test(await err(U.isna,"select tutup_tugas($1,'selesai','x')",[a.id])));
  ok('kendala pada tugas closed ditolak',/sudah ditutup/.test(await err(U.isna,"select set_kendala($1,'x')",[a.id])));
  ok('PIC: ubah tugas closed ditolak',/sudah ditutup/.test(await err(U.isna,"select ubah_tugas($1,$2)",[a.id,{judul:'x'}])));
  ok('anggota: menilai lewat RPC ditolak',/Hanya Manager/.test(await err(U.isna,"select review_tugas($1,'ok')",[a.id])));
  ok('VP: menilai lewat RPC ditolak',/Hanya Manager/.test(await err(U.vp,"select review_tugas($1,'ok')",[a.id])));
  ok('Admin & Sekretaris (Super Admin non-Manager): menilai ditolak',/Hanya Manager/.test(await err(U.sek,"select review_tugas($1,'ok')",[a.id])));
  ok('anggota: menilai lewat tabel langsung ditolak',/Hanya Manager/.test(await err(U.isna,"update tugas set review='ok' where id=$1",[a.id])));
  ok('anggota: membuka kembali lewat tabel ditolak',/hanya bisa dikembalikan oleh Manager/.test(await err(U.isna,"update tugas set keadaan='open',hasil_tutup=null,review=null where id=$1",[a.id])));
  ok('anggota: status lama dikembalikan ke run ditolak',/hanya bisa dikembalikan oleh Manager/.test(await err(U.isna,"update tugas set status='run' where id=$1",[a.id])));
  ok('↩ tanpa catatan ditolak',/Catatan review wajib/.test(await err(U.mgr,"select review_tugas($1,'belum_oke','')",[a.id])));
  const r1=await one(U.mgr,"select * from review_tugas($1,'belum_oke','Tambahkan rekap per PLTU')",[a.id]);
  const r1t=(await db("select revisi_teks,hasil_tutup,ditutup_pada from tugas where id=$1",[a.id]))[0];
  ok('↩ dengan catatan → open, review & hasil kosong, catatan ↩ tersimpan',r1.status==='open'&&r1.review===null&&r1.hasil===null&&r1.review_catatan==='Tambahkan rekap per PLTU'&&r1.kolom==='on_progress',r1);
  ok('catatan ↩ juga di kolom lama revisi_teks (tampilan lama)',r1t.revisi_teks==='Tambahkan rekap per PLTU'&&r1t.ditutup_pada===null,r1t);
  await as(U.isna,"select tutup_tugas($1,'tidak_bisa','Data PLTU tidak tersedia')",[a.id]);
  ok('↩ hanya untuk tugas yang menunggu review',/tidak sedang menunggu/.test(await err(U.mgr,"select review_tugas($1,'ok')",[besok.id])));
  const r2=await one(U.mgr,"select * from review_tugas($1,'ok')",[a.id]);
  ok('✓ oke (tidak bisa) → kolom Selesai, direview Manager, status lama batal',r2.kolom==='selesai'&&r2.review==='ok'&&r2.hasil==='tidak_bisa'&&r2.direview_oleh===U.mgr&&r2.status_lama==='batal',r2);
  ok('nilai dua kali ditolak',/tidak sedang menunggu/.test(await err(U.mgr,"select review_tugas($1,'ok')",[a.id])));
  const ar=(await db("select aksi,oleh from tugas_riwayat where tugas_id=$1 order by pada",[a.id])).map(r=>r.aksi);
  ok('riwayat: ditutup → dikembalikan → ditutup → dinilai_ok',ar.join(',').endsWith('ditutup,dikembalikan,ditutup,dinilai_ok'),ar);
  const sel=await one(U.isna,"select * from tutup_tugas($1,'selesai','Ok')",[b30.id]);
  await as(U.mgr,"select review_tugas($1,'ok')",[b30.id]);
  ok('✓ oke (selesai) → status lama done + selesai_pada',(await db("select status,selesai_pada from tugas where id=$1",[b30.id]))[0].status==='done'&&sel.review==='menunggu');
  const own=await tambah(U.mgr,{j:'Tugas Manager sendiri',p:'s31'});
  const ow=await one(U.mgr,"select * from tutup_tugas($1,'selesai','Selesai')",[own.id]);
  ok('tugas milik Manager langsung oke saat ditutup',ow.review==='ok'&&ow.kolom==='selesai'&&ow.direview_oleh===U.mgr,ow);
  const vpT=await tambah(U.vp,{j:'Dari VP',p:'s23',pic:U.isna});
  ok('tugas dari VP ditutup PIC → dinilai Manager (menunggu)',(await one(U.isna,"select * from tutup_tugas($1,'selesai','Selesai')",[vpT.id])).review==='menunggu');
  ok('Manager menilai tugas dari VP',(await one(U.mgr,"select * from review_tugas($1,'ok')",[vpT.id])).review==='ok');

  console.log('v_tugas: eskalasi & pengingat (hari ini = Asia/Jakarta)');
  ok('hari_kerja_antara Jumat 27/11 → Senin 07/12/2026 = 6',(await db("select hari_kerja_antara('2026-11-27','2026-12-07') n"))[0].n===6);
  const e1=await tambah(U.isna,{j:'Lewat 2 hari',m:add(-10),t:add(-2)});
  const e2=await tambah(U.isna,{j:'Lewat 4 hari',m:add(-10),t:add(-4)});
  const e3=await tambah(U.isna,{j:'Kendala lama',m:add(-20),t:add(10)});
  await as(U.isna,"select set_kendala($1,'Menunggu tanda tangan mitra')",[e3.id]);
  await db("update tugas set terkendala_sejak=now()-interval '14 days' where id=$1",[e3.id]);
  const V=async id=>one(U.tut,"select * from v_tugas where id=$1",[id]);
  const v1=await V(e1.id),v2=await V(e2.id),v3=await V(e3.id);
  ok('lewat deadline 2 hari: terlambat, belum eskalasi',v1.terlambat&&v1.hari_telat===2&&!v1.eskalasi,v1);
  ok('lewat deadline 4 hari: eskalasi ke Manager',v2.eskalasi&&v2.hari_telat===4);
  ok('kendala 14 hari kalender (> 5 hari kerja): eskalasi',v3.eskalasi&&v3.kendala_hari_kerja>5,v3);
  const rv=await tambah(U.isna,{j:'Review tertunda'});await as(U.isna,"select tutup_tugas($1,'selesai','Selesai')",[rv.id]);
  ok('baru ditutup: review belum tertunda',!(await V(rv.id)).review_tertunda);
  await db("update tugas set ditutup_pada=now()-interval '7 days' where id=$1",[rv.id]);
  ok('belum dinilai > 1 hari kerja: review_tertunda',(await V(rv.id)).review_tertunda);
  ok('v_tugas mengikuti RLS (anon ditolak)',!!(await err('anon','select * from v_tugas')));

  console.log('Riwayat & tabel');
  ok('anggota membaca riwayat tugas',(await as(U.tut,"select * from tugas_riwayat")).rowCount>0);
  ok('riwayat tidak bisa ditulis langsung',!!(await err(U.isna,"insert into tugas_riwayat(tugas_id,aksi) values($1,'palsu')",[e1.id])));
  ok('riwayat tidak bisa diubah',(await err(U.mgr,"update tugas_riwayat set aksi='x'"))!=='' );
  ok('riwayat mencatat pelaku dari server',(await db("select oleh from tugas_riwayat where tugas_id=$1 and aksi='dinilai_ok'",[a.id]))[0].oleh===U.mgr);
  ok('tugas baru tidak bisa langsung closed (tabel)',/selalu open/.test(await err(U.isna,"insert into tugas(program_id,judul,pic_id,dibuat_oleh,keadaan,hasil_tutup,review) values('s13','x',$1,$1,'closed','selesai','ok')",[U.isna])));
  ok('tugas tidak bisa dihapus',!!(await err(U.mgr,"delete from tugas where id=$1",[e1.id])));

  console.log('hapus_tugas (tugas closed, Super Admin/Manager, alasan wajib)');
  const nT=async()=>(await db("select count(*)::int n from tugas"))[0].n;
  ok('anggota menghapus tugas closed ditolak',/Hanya Manager atau Super Admin/.test(await err(U.isna,"select hapus_tugas($1,'uji')",[b30.id])));
  ok('VP menghapus tugas closed ditolak',/Hanya Manager atau Super Admin/.test(await err(U.vp,"select hapus_tugas($1,'uji')",[b30.id])));
  ok('Manager menghapus tugas open ditolak',/sudah ditutup/.test(await err(U.mgr,"select hapus_tugas($1,'uji')",[e1.id])));
  ok('alasan kosong ditolak',/Alasan menghapus wajib/.test(await err(U.mgr,"select hapus_tugas($1,'  ')",[b30.id])));
  await db("insert into permintaan(jenis,tugas_id,diajukan_oleh,ke_pic,alasan,status) values('pic',$1,$2,$3,'uji','ditolak')",[b30.id,U.isna,U.tut]);
  const n0=await nT();
  ok('Manager menghapus tugas closed',(await one(U.mgr,"select hapus_tugas($1,'tugas uji coba') r",[b30.id])).r===true);
  ok('tugas, riwayat, riwayat tenggat, dan permintaan ikut terhapus',(await nT())===n0-1&&(await db("select count(*)::int n from tugas_riwayat where tugas_id=$1",[b30.id]))[0].n===0&&(await db("select count(*)::int n from permintaan where tugas_id=$1",[b30.id]))[0].n===0);
  const lg=(await db("select * from log_aktivitas where aksi like 'menghapus tugas%' order by dibuat_pada desc limit 1"))[0];
  ok('penghapusan dicatat di log aktivitas (kode, alasan, pelaku)',lg&&/menghapus tugas 1\.J3-\d+ .*alasan: tugas uji coba/.test(lg.aksi)&&lg.pengguna_id===U.mgr&&lg.judul==='Tugas 30 hari',lg);
  ok('Admin & Sekretaris (Super Admin) boleh menghapus tugas closed',(await one(U.sek,"select hapus_tugas($1,'uji') r",[rv.id])).r===true);
  ok('hapus lewat tabel langsung tetap ditolak',!!(await err(U.mgr,"delete from tugas where id=$1",[a.id])));
  ok('anon tidak bisa memanggil hapus_tugas',!!(await err('anon',"select hapus_tugas($1,'x')",[a.id])));
  console.log(`\n${pass} lulus, ${fail} gagal`);await c.end();process.exit(fail?1:0)})().catch(e=>{console.error(e);process.exit(1)});
