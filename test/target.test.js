// Uji target mingguan (docs/spec-portofolio-target-mingguan.md §3, §4, §10): is_manager(), RLS, RPC, trigger, v_target,
// tercapai otomatis / ditandai Manager, keputusan akhir minggu (langkah 2b, migrasi 20261201000007).
const {Client}=require('pg');
const c=new Client({host:'localhost',user:'postgres',password:'pg',database:'spb'});
let pass=0,fail=0;const ok=(n,b,x)=>{if(b){pass++;console.log('  ✓',n)}else{fail++;console.log('  ✗',n,x===undefined?'':JSON.stringify(x))}};
async function as(uid,sql,params=[]){await c.query('begin');try{
  if(uid==='anon')await c.query("set local role anon");else{await c.query("set local role authenticated");await c.query("select set_config('request.jwt.claims',$1,true)",[JSON.stringify({sub:uid,role:'authenticated'})])}
  const r=await c.query(sql,params);await c.query('commit');return r}catch(e){await c.query('rollback');throw e}}
const err=async(uid,sql,p)=>{try{await as(uid,sql,p);return ''}catch(e){return e.message}};
const one=async(uid,sql,p)=>(await as(uid,sql,p)).rows[0];
const db=async(sql,p)=>(await c.query(sql,p)).rows;
const iso=d=>d instanceof Date?d.toISOString().slice(0,10):String(d).slice(0,10);
const addD=(d,n)=>{const x=new Date(d+'T00:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
(async()=>{await c.connect();
  const MI=(await db("select minggu_ini()::text d"))[0].d, W=n=>addD(MI,7*n);
  const IW=(await db("select to_char(minggu_ini(),'IW') w"))[0].w;
  const mk=async(email,meta)=>(await db("insert into auth.users(email,raw_user_meta_data) values($1,$2) returning id",[email,meta]))[0].id;
  const U={};
  for(const [k,email,meta,set] of [
    ['mgr','akhmad@x.id',{username:'akhmad.kunio',nama:'Akhmad Kunio'},"peran='superadmin',penerima_eskalasi=true"],
    ['sek','fikri@x.id',{username:'fikri',nama:'Fikri'},"peran='superadmin',layanan=true"],
    ['vp','anita@x.id',{username:'anita.puspitasari',nama:'Anita'},"peran='pimpinan'"],
    ['adm','admin@x.id',{username:'admin.grup',nama:'Admin Grup'},"peran='admin'"],
    ['isna','isna@x.id',{username:'isna',nama:'Isna'},"peran='anggota'"],
    ['tut','tutuko@x.id',{username:'tutuko',nama:'Tutuko'},"peran='anggota'"],
    ['off','nonaktif@x.id',{nama:'Calon'},null]]){U[k]=await mk(email,meta);if(set)await db(`update pengguna set ${set},aktif=true where id=$1`,[U[k]])}
  const tambah=(uid,o={})=>one(uid,`select * from tambah_target(p_program_id=>$1,p_minggu=>$2,p_sasaran=>$3,p_selesai_bila=>$4,p_pic_id=>$5,p_milestone=>$6,p_sumber=>$7)`,
    [o.p||'s12',o.m||MI,o.s??'TOR KKP Hub Lamongan & Subang final diserahkan ke TVV',o.sb??'TOR final terkirim ke TVV lewat nota dinas',o.pic??null,!!o.ms,o.src||'web']);
  const tambahErr=(uid,o)=>tambah(uid,o).then(()=>'',e=>e.message);
  // target & tugas untuk uji evaluasi dibuat lewat service role (tanpa auth.uid), seperti data uji / bot
  const tSvc=async(o)=>{const r=(await db(`insert into target_mingguan(program_id,minggu,sasaran,selesai_bila,pic_id,milestone,asal_id,dibuat_oleh,counterpart,lokasi) values($1,$2,$3,'x',$4,$5,$6,$7,$8,$9) returning id`,
    [o.p||'s12',o.m,o.s||'Target uji',o.pic||U.isna,!!o.ms,o.asal||null,U.mgr,o.cp||'',o.lok||'']))[0];return r.id};
  const tgsSvc=async(o)=>(await db(`insert into tugas(program_id,judul,pic_id,mulai,tenggat,dibuat_oleh,target_id) values($1,$2,$3,$4,$5,$3,$6) returning id`,
    [o.p||'s12',o.j||'Tugas uji',o.pic||U.isna,o.mu||W(-1),o.t||addD(W(-1),4),o.tg]))[0].id;
  const VT=async(id,uid=U.tut)=>one(uid,"select * from v_target where id=$1",[id]);

  console.log('Struktur & is_manager()');
  const st=await db("select (select count(*) from portofolio where not arsip)::int np,(select count(*) from program where not arsip)::int npr,(select string_agg(kode,',' order by urut) from portofolio where not wajib_target) nw,(select count(distinct warna) from portofolio)::int nwarna");
  ok('7 portofolio / 63 project jenis lama + 7 Tanpa project; hanya 7 Pendukung tanpa wajib target; warna berbeda',st[0].np===7&&st[0].npr===70&&st[0].nw==='7'&&st[0].nwarna===7,st[0]);
  ok('roadmap kosong di semua portofolio (bukan acuan, migrasi 20261201000006)',(await db("select count(*)::int n from portofolio where roadmap<>''"))[0].n===0);
  const im=async u=>(await one(u,"select is_manager() m, adalah_manager() a")).m;
  ok('is_manager(): true hanya untuk superadmin + penerima eskalasi',(await im(U.mgr))===true&&(await im(U.sek))===false&&(await im(U.vp))===false&&(await im(U.adm))===false&&(await im(U.isna))===false);
  ok('adalah_manager() lama = is_manager()',(await one(U.sek,"select adalah_manager() a")).a===false&&(await one(U.mgr,"select adalah_manager() a")).a===true);
  await db("update pengguna set aktif=false where id=$1",[U.mgr]);
  ok('tanpa Manager aktif, Super Admin lain tetap bukan Manager (tanpa cadangan lama)',(await im(U.sek))===false);
  await db("update pengguna set aktif=true where id=$1",[U.mgr]);
  ok('anon tidak bisa memanggil is_manager()',!!(await err('anon',"select is_manager()")));

  console.log('Kode target');
  const kd=(await db("select kode_target('1.2','2026-12-28',1) a, kode_target('1.2','2027-01-04',2) b, kode_target('3.2',minggu_ini(),1) c"))[0];
  ok('M53 2026 (28/12/2026), M01 2027 + nomor, minggu ini tanpa tahun',kd.a==='1.2/M53'&&kd.b==='1.2/M01-2 2027'&&kd.c==='3.2/M'+IW,kd);

  console.log('tambah_target');
  const a=await tambah(U.mgr,{pic:U.isna});
  ok('Manager: target minggu ini → berjalan, kode 1.J2/M<minggu>, no 1, dibawa 0×',a.status==='berjalan'&&a.kode==='1.J2/M'+IW&&a.no===1&&a.kali_dibawa===0&&a.pic==='Isna'&&a.dibuat_oleh===U.mgr,a);
  const a2=await tambah(U.mgr,{s:'Draft KKP Hub Subang dibahas internal',m:addD(MI,2)});
  ok('target kedua di program & minggu yang sama → -2; tanggal Rabu dinormalkan ke Senin',a2.kode==='1.J2/M'+IW+'-2'&&iso(a2.minggu)===MI,a2);
  for(const [n,u] of [['anggota',U.isna],['VP',U.vp],['Admin (superadmin tanpa eskalasi)',U.sek],['Admin Grup',U.adm]])
    ok(`${n}: tambah_target ditolak`,/Hanya Manager/.test(await tambahErr(u,{})));
  ok('anggota: insert tabel langsung ditolak (RLS)',!!(await err(U.isna,"insert into target_mingguan(program_id,minggu,sasaran,selesai_bila) values('s12',$1,'x','y')",[MI])));
  ok('Admin (superadmin tanpa eskalasi): insert tabel langsung ditolak',!!(await err(U.sek,"insert into target_mingguan(program_id,minggu,sasaran,selesai_bila) values('s12',$1,'x','y')",[MI])));
  ok('akun nonaktif ditolak',/tidak aktif/.test(await tambahErr(U.off,{})));
  ok('anon tidak bisa memanggil tambah_target',!!(await err('anon',"select tambah_target('s12',current_date,'x','y')")));
  ok('tanpa Outcome ditolak',/Outcome wajib/.test(await tambahErr(U.mgr,{sb:'  '})));
  ok('tanpa nama target ditolak',/Nama target wajib/.test(await tambahErr(U.mgr,{s:''})));
  ok('tanpa "Selesai bila" lewat tabel langsung ditolak',!!(await err(U.mgr,"insert into target_mingguan(program_id,minggu,sasaran,selesai_bila) values('s12',$1,'x','')",[MI])));
  ok('target untuk minggu lalu ditolak',/sudah lewat/.test(await tambahErr(U.mgr,{m:W(-1)})));
  ok('target biasa 8 minggu ke depan diterima',(await tambah(U.mgr,{m:W(8),p:'s13'})).status==='rencana');
  ok('target biasa 9 minggu ke depan ditolak',/maksimal 8 minggu/.test(await tambahErr(U.mgr,{m:W(9)})));
  const ms9=await tambah(U.mgr,{m:W(9),ms:true,p:'s34',s:'Izin lingkungan RDF Plant ke-1 terbit'});
  ok('milestone ◆ 9 minggu ke depan diterima',ms9.milestone&&ms9.status==='rencana');
  ok('milestone 52 minggu diterima, 53 minggu ditolak',(await tambah(U.mgr,{m:W(52),ms:true,p:'s35'})).milestone&&/Milestone maksimal 52/.test(await tambahErr(U.mgr,{m:W(53),ms:true})));
  ok('target minggu bukan Senin lewat tabel ditolak',!!(await err(U.mgr,"insert into target_mingguan(program_id,minggu,sasaran,selesai_bila) values('s12',$1,'x','y')",[addD(MI,1)])));
  ok('program tidak dikenal ditolak',/Program tidak/.test(await tambahErr(U.mgr,{p:'s99'})));
  ok('sumber wa tercatat',(await tambah(U.mgr,{p:'s32',s:'HoA PNRE siap paraf',src:'wa'})).sumber==='wa');

  console.log('Tema, counterpart, lokasi (04/12/2026)');
  const tm=await db("select p.id,p.kode,p.nama from program p where not p.arsip and p.portofolio_id='g1' and p.jenis='jenis_pekerjaan_lama' order by p.urut");
  ok('9 project jenis lama per portofolio (1.J1 Kajian … 1.J9 Persuratan & nota dinas), 70 program aktif',tm.length===9&&tm[0].kode==='1.J1'&&tm[0].nama==='Kajian'&&tm[1].nama==='TOR'&&tm[8].nama==='Persuratan & nota dinas'&&(await db("select count(*)::int n from program where not arsip"))[0].n===70,tm);
  const cp=await one(U.mgr,"select * from tambah_target(p_program_id=>'s22',p_minggu=>$1,p_sasaran=>'TOR KKP Hub Lamongan final',p_selesai_bila=>'TOR disetujui VP',p_counterpart=>' EBTKE, UI ',p_lokasi=>'PLTU Suralaya')",[MI]);
  ok('tambah_target: counterpart & lokasi tersimpan (dirapikan), tampil di v_target; tema di kolom program',cp.counterpart==='EBTKE, UI'&&cp.lokasi==='PLTU Suralaya'&&cp.program==='TOR',cp);
  ok('tambah_target tanpa counterpart/lokasi (pemanggil lama) tetap jalan, isinya kosong',a.counterpart===''&&a.lokasi==='',a);
  const cp2=await one(U.mgr,"select * from ubah_target($1,$2)",[cp.id,{counterpart:'PLN IP',lokasi:''}]);
  ok('ubah_target: counterpart & lokasi bisa diubah/dikosongkan',cp2.counterpart==='PLN IP'&&cp2.lokasi==='',cp2);
  const rwc=await db("select rincian from target_riwayat where target_id=$1 and aksi='diubah' order by pada desc limit 1",[cp.id]);
  ok('perubahan counterpart & lokasi tercatat di riwayat target',rwc.length===1&&!!rwc[0].rincian.counterpart&&!!rwc[0].rincian.lokasi,rwc);
  ok('anggota: ubah counterpart lewat tabel langsung tidak mengubah apa pun',(await as(U.isna,"update target_mingguan set counterpart='x' where id=$1",[cp.id])).rowCount===0);
  await one(U.mgr,"select * from tandai_tercapai($1)",[cp.id]);
  ok('counterpart target yang sudah tercapai tidak bisa diubah (tabel langsung)',/tidak bisa diubah/.test(await db("update target_mingguan set counterpart='y' where id=$1",[cp.id]).then(()=>'',e=>e.message)));
  await one(U.mgr,"select * from batal_tercapai($1)",[cp.id]);
  await one(U.mgr,"select * from hapus_target($1)",[cp.id]);

  console.log('ubah_target');
  const u1=await one(U.mgr,"select * from ubah_target($1,$2)",[a2.id,{sasaran:'Draft KKP Hub Subang disetujui internal',pic_id:U.tut}]);
  ok('Manager: ubah sasaran & PIC',u1.sasaran==='Draft KKP Hub Subang disetujui internal'&&u1.pic_id===U.tut);
  ok('anggota: ubah_target ditolak',/Hanya Manager/.test(await err(U.isna,"select ubah_target($1,$2)",[a2.id,{sasaran:'x'}])));
  ok('Admin (superadmin tanpa eskalasi): ubah tabel langsung tidak mengubah apa pun',(await as(U.sek,"update target_mingguan set sasaran='x' where id=$1",[a2.id])).rowCount===0);
  ok('VP: ubah tabel langsung tidak mengubah apa pun',(await as(U.vp,"update target_mingguan set sasaran='x' where id=$1",[a2.id])).rowCount===0);
  ok('pindah ke 9 minggu ke depan (bukan milestone) ditolak',/maksimal 8 minggu/.test(await err(U.mgr,"select ubah_target($1,$2)",[a2.id,{minggu:W(9)}])));
  ok('field tidak dikenal ditolak',/tidak dikenal/.test(await err(U.mgr,"select ubah_target($1,$2)",[a2.id,{hasil:'tercapai'}])));
  const mv=await one(U.mgr,"select * from ubah_target($1,$2)",[a2.id,{minggu:W(1)}]);
  ok('pindah minggu → nomor dihitung ulang, status rencana',mv.no===1&&mv.status==='rencana'&&iso(mv.minggu)===W(1),mv);

  console.log('Tugas ↔ target');
  const tg1=await one(U.isna,"select * from tambah_tugas(p_judul=>'Finalisasi TOR KKP Lamongan',p_target_id=>$1)",[a.id]);
  ok('anggota: tambah tugas dengan target saja → program ikut target, target_kode di v_tugas',tg1.program_id==='s12'&&tg1.target_id===a.id&&tg1.target_kode===a.kode,tg1);
  ok('tambah tugas: program berbeda dengan target ditolak',/bukan milik program/.test(await err(U.isna,"select tambah_tugas(p_judul=>'x',p_program_id=>'s11',p_target_id=>$1)",[a.id])));
  const tb=await one(U.isna,"select * from tambah_tugas(p_judul=>'Rekap pasokan',p_program_id=>'s11')");
  const t32=(await db("select id from target_mingguan where program_id='s32'"))[0].id;
  ok('tugas program 1.1 tidak bisa ditautkan ke target program 3.2 (ubah_tugas)',/bukan milik program/.test(await err(U.isna,"select ubah_tugas($1,$2)",[tb.id,{target_id:t32,program_id:'s11'}])));
  ok('tugas program 1.1 tidak bisa ditautkan ke target program 3.2 (tabel langsung)',/bukan milik program/.test(await err(U.isna,"update tugas set target_id=$2 where id=$1",[tb.id,t32])));
  const lk=await one(U.isna,"select * from ubah_tugas($1,$2)",[tb.id,{target_id:a.id}]);
  ok('anggota: tautkan tugasnya sendiri ke target → program ikut target',lk.target_id===a.id&&lk.program_id==='s12',lk);
  const rw=(await db("select aksi,rincian from tugas_riwayat where tugas_id=$1 order by pada desc limit 1",[tb.id]))[0];
  ok('penautan tercatat di riwayat tugas (target_diubah)',rw.aksi==='target_diubah'&&!!rw.rincian.target_id,rw);
  ok('anggota lain tidak bisa menautkan tugas orang lain',/tidak berhak/.test(await err(U.tut,"select ubah_tugas($1,$2)",[tg1.id,{target_id:mv.id}])));
  const pg=await one(U.isna,"select * from ubah_tugas($1,$2)",[tb.id,{program_id:'s11'}]);
  ok('program tugas diganti → target dikosongkan',pg.program_id==='s11'&&pg.target_id===null,pg);
  ok('ganti program lewat tabel langsung dengan target lama ditolak',/bukan milik program/.test(await err(U.isna,"update tugas set program_id='s11' where id=$1",[tg1.id])));

  console.log('Tercapai otomatis (trigger tugas)');
  const tutupOk=async(id)=>{await db("update tugas set keadaan='closed',hasil_tutup='selesai',catatan_tutup='Hasil dikirim' where id=$1",[id]);await db("update tugas set review='ok' where id=$1",[id])};
  const A1=await one(U.mgr,"select * from tambah_target(p_program_id=>'s21',p_minggu=>$1,p_sasaran=>'Daftar 5 calon offtaker biochar',p_selesai_bila=>'Daftar 5 perusahaan + PIC')",[MI]);
  ok('tambah_target tanpa PIC → PIC = pembuat (Manager)',A1.pic_id===U.mgr,A1);
  ok('target tanpa tugas: tidak tercapai otomatis',(await VT(A1.id)).hasil===null);
  const at1=(await one(U.isna,"select * from tambah_tugas(p_judul=>'Pemetaan calon offtaker',p_target_id=>$1)",[A1.id])).id;
  const at2=(await one(U.isna,"select * from tambah_tugas(p_judul=>'Kontak awal offtaker',p_target_id=>$1)",[A1.id])).id;
  await as(U.isna,"select tutup_tugas($1,'selesai','Daftar selesai')",[at1]);
  await as(U.mgr,"select review_tugas($1,'ok')",[at1]);
  ok('1 dari 2 tugas oke: belum tercapai',(await VT(A1.id)).hasil===null);
  await as(U.isna,"select tutup_tugas($1,'selesai','Kontak terkirim')",[at2]);
  ok('tugas ditutup tetapi menunggu review: belum tercapai',(await VT(A1.id)).hasil===null);
  await as(U.mgr,"select review_tugas($1,'ok')",[at2]);
  const A1b=await VT(A1.id);
  ok('semua tugas ditutup + oke → tercapai otomatis (status tercapai, dievaluasi_oleh null, tanggal tercapai)',A1b.hasil==='tercapai'&&A1b.status==='tercapai'&&A1b.tercapai_otomatis===true&&A1b.dievaluasi_oleh===null&&!!A1b.dievaluasi_pada&&!!A1b.tercapai_tanggal,A1b);
  const ra=await db("select aksi,oleh,sumber from target_riwayat where target_id=$1 order by pada desc limit 1",[A1.id]);
  ok('riwayat target: tercapai_otomatis, sumber sistem, oleh null',ra[0].aksi==='tercapai_otomatis'&&ra[0].sumber==='sistem'&&ra[0].oleh===null,ra);
  const at3=(await one(U.tut,"select * from tambah_tugas(p_judul=>'Kirim profil biochar ke offtaker',p_target_id=>$1)",[A1.id])).id;
  const A1c=await VT(A1.id);
  ok('tugas baru di target tercapai otomatis → kembali berjalan',A1c.hasil===null&&A1c.status==='berjalan'&&A1c.tercapai_otomatis===false&&A1c.dievaluasi_pada===null,A1c);
  ok('riwayat target: dibuka_lagi (sistem)',(await db("select aksi,sumber from target_riwayat where target_id=$1 order by pada desc limit 1",[A1.id]))[0].aksi==='dibuka_lagi');
  await as(U.tut,"select tutup_tugas($1,'selesai','Profil terkirim')",[at3]);
  await as(U.mgr,"select review_tugas($1,'ok')",[at3]);
  ok('tugas baru ditutup + oke → tercapai otomatis lagi',(await VT(A1.id)).tercapai_otomatis===true);
  await db("update tugas set keadaan='open',review=null where id=$1",[at3]);
  ok('tugas dibuka lagi (dikembalikan) → target otomatis kembali berjalan',(await VT(A1.id)).hasil===null);
  await tutupOk(at3);
  ok('ditutup + oke lagi → tercapai otomatis',(await VT(A1.id)).hasil==='tercapai');
  ok('ubah_target pada target tercapai ditolak',/sudah tercapai atau diputuskan/.test(await err(U.mgr,"select ubah_target($1,$2)",[A1.id,{sasaran:'x'}])));

  console.log('tandai_tercapai / batal_tercapai');
  const B1=await tambah(U.mgr,{p:'s22',s:'Model keuangan biochar disetujui',pic:U.tut});
  const bt1=(await one(U.tut,"select * from tambah_tugas(p_judul=>'Susun model keuangan biochar',p_target_id=>$1)",[B1.id])).id;
  for(const [n,u] of [['fikri (Admin, superadmin tanpa eskalasi)',U.sek],['anggota',U.isna],['VP',U.vp],['Admin Grup',U.adm]]){
    ok(`${n}: tandai_tercapai ditolak`,/Hanya Manager/.test(await err(u,"select tandai_tercapai($1)",[B1.id])));
    ok(`${n}: batal_tercapai ditolak`,/Hanya Manager/.test(await err(u,"select batal_tercapai($1)",[A1.id])));
  }
  ok('anggota: tandai tercapai lewat tabel langsung tidak mengubah apa pun',(await as(U.isna,"update target_mingguan set hasil='tercapai' where id=$1",[B1.id])).rowCount===0);
  const B1b=await one(U.mgr,"select * from tandai_tercapai($1)",[B1.id]);
  ok('Manager: tandai tercapai kapan saja (minggu ini, tugas masih open) → tercapai manual',B1b.hasil==='tercapai'&&B1b.tercapai_otomatis===false&&B1b.dievaluasi_oleh===U.mgr&&B1b.n_open===1,B1b);
  ok('riwayat target: ditandai_tercapai oleh Manager',(await db("select aksi,oleh from target_riwayat where target_id=$1 order by pada desc limit 1",[B1.id]))[0].oleh===U.mgr);
  ok('tandai lagi target yang sudah tercapai ditolak',/sudah tercapai/.test(await err(U.mgr,"select tandai_tercapai($1)",[B1.id])));
  ok('anggota: tugas baru tidak bisa ditautkan ke target yang ditandai tercapai',/belum ditandai tercapai/.test(await err(U.tut,"select tambah_tugas(p_judul=>'x',p_target_id=>$1)",[B1.id])));
  await tgsSvc({p:'s22',tg:B1.id,j:'Tugas susulan (data uji)'});
  ok('tugas baru (service) di target manual: target TIDAK dibuka lagi',(await VT(B1.id)).hasil==='tercapai');
  await tutupOk(bt1);
  ok('tugas manual ditutup + oke: tetap tercapai manual (tidak jadi otomatis)',(await VT(B1.id)).tercapai_otomatis===false);
  const B1c=await one(U.mgr,"select * from batal_tercapai($1)",[B1.id]);
  ok('Manager: batal_tercapai → kembali berjalan',B1c.hasil===null&&B1c.status==='berjalan'&&B1c.dievaluasi_oleh===null,B1c);
  ok('riwayat target: tercapai_dibatalkan',(await db("select aksi from target_riwayat where target_id=$1 order by pada desc limit 1",[B1.id]))[0].aksi==='tercapai_dibatalkan');
  ok('batal pada target yang belum tercapai ditolak',/Hanya target yang tercapai/.test(await err(U.mgr,"select batal_tercapai($1)",[B1.id])));
  const A1d=await one(U.mgr,"select * from batal_tercapai($1)",[A1.id]);
  ok('batal tercapai otomatis: trigger tidak langsung menandai ulang',A1d.hasil===null&&(await VT(A1.id)).hasil===null);
  await db("update tugas set judul='Pemetaan calon offtaker (rev)' where id=$1",[at1]);
  ok('perubahan tugas yang bukan status/review/target: tetap belum tercapai',(await VT(A1.id)).hasil===null);
  const at4=await tgsSvc({p:'s21',tg:A1.id,j:'Rekap kontak offtaker',mu:MI,t:addD(MI,4)});
  await tutupOk(at4);
  ok('perubahan tugas berikutnya (semua oke) → tercapai otomatis lagi',(await VT(A1.id)).tercapai_otomatis===true);

  console.log('putuskan_target (akhir minggu)');
  ok('putuskan sebelum Jumat minggu target ditolak',/mulai Jumat/.test(await err(U.mgr,"select putuskan_target($1,'tidak_tercapai','Mitra mundur')",[mv.id])));
  ok('putuskan target berjalan minggu ini sebelum Jumat ditolak (bawa)',/mulai Jumat/.test(await err(U.mgr,"select putuskan_target($1,'bawa')",[B1.id])));
  const P=await tSvc({m:W(-1),s:'Usulan harga jual Bio-H2 ke PKC disepakati internal',p:'s61',pic:U.isna,cp:'PKC',lok:'Cikampek'});
  const pOpen=await tgsSvc({p:'s61',tg:P,j:'Hitung harga keekonomian Bio-H2'});
  const pOpen2=await tgsSvc({p:'s61',tg:P,j:'Paparan internal harga',pic:U.tut});
  const pClosed=await tgsSvc({p:'s61',tg:P,j:'Kumpulkan data biaya CISRI'});
  await tutupOk(pClosed);
  await db("update tugas set kendala='Menunggu data PKC',terkendala_sejak=now() where id=$1",[pOpen2]);
  const vp0=await VT(P);
  ok('v_target minggu lalu belum tercapai → perlu_keputusan; n_tugas 3, oke 1, open 2, 🚩 1, lewat deadline 2',
    vp0.status==='perlu_keputusan'&&vp0.perlu_keputusan&&vp0.bisa_diputuskan&&vp0.n_tugas===3&&vp0.n_oke===1&&vp0.n_open===2&&vp0.n_kendala===1&&vp0.n_lewat_deadline===2,vp0);
  ok('anggota tidak bisa menautkan tugas ke target minggu lalu',/berjalan atau direncanakan/.test(await err(U.isna,"select tambah_tugas(p_judul=>'x',p_target_id=>$1)",[P])));
  for(const [n,u] of [['anggota',U.isna],['VP',U.vp],['fikri (Admin, superadmin tanpa eskalasi)',U.sek]])
    ok(`${n}: putuskan_target ditolak`,/Hanya Manager/.test(await err(u,"select putuskan_target($1,'bawa')",[P])));
  ok('anggota: putuskan lewat tabel langsung tidak mengubah apa pun',(await as(U.isna,"update target_mingguan set hasil='dibawa' where id=$1",[P])).rowCount===0);
  ok('tidak_tercapai tanpa catatan ditolak',/Catatan wajib/.test(await err(U.mgr,"select putuskan_target($1,'tidak_tercapai',' ')",[P])));
  ok('keputusan tidak dikenal (sebagian) ditolak',/Keputusan harus/.test(await err(U.mgr,"select putuskan_target($1,'sebagian','x')",[P])));
  ok('hasil sebagian tidak bisa disimpan lagi (check)',!!(await db("update target_mingguan set hasil='sebagian',dievaluasi_pada=now(),catatan_evaluasi='x' where id=$1",[P]).then(()=>'',e=>e.message)));
  ok('tidak_tercapai tanpa catatan lewat tabel ditolak (constraint)',!!(await db("update target_mingguan set hasil='tidak_tercapai' where id=$1",[P]).then(()=>'',e=>e.message)));
  const ev=(await as(U.mgr,"select * from putuskan_target($1,'bawa','Harga disepakati, menunggu persetujuan VP')",[P])).rows;
  const [e0,e1]=ev;
  ok('bawa → 2 baris: target lama dibawa, target baru dibawa 1×',ev.length===2&&e0.hasil==='dibawa'&&e0.status==='dibawa'&&e0.dievaluasi_oleh===U.mgr&&e1.kali_dibawa===1&&e1.asal_id===P&&e1.asal_kode===e0.kode,ev);
  ok('target baru: minggu berikutnya (= minggu ini), nama/outcome/PIC/milestone/counterpart/lokasi sama, berjalan',iso(e1.minggu)===MI&&e1.sasaran===e0.sasaran&&e1.selesai_bila===e0.selesai_bila&&e1.pic_id===U.isna&&e1.milestone===false&&e1.status==='berjalan'&&e1.counterpart==='PKC'&&e1.lokasi==='Cikampek',e1);
  const tl=await db("select id,target_id from tugas where id = any($1)",[[pOpen,pOpen2,pClosed]]);
  const tOf=id=>tl.find(r=>r.id===id).target_id;
  ok('bawa memindah tugas open ke target baru; tugas yang ditutup tetap di target lama',tOf(pOpen)===e1.id&&tOf(pOpen2)===e1.id&&tOf(pClosed)===P);
  const rb=await db("select aksi,oleh from tugas_riwayat where tugas_id=$1 and aksi='target_dibawa'",[pOpen]);
  ok('pemindahan tugas tercatat di riwayat (target_dibawa, oleh Manager)',rb.length===1&&rb[0].oleh===U.mgr,rb);
  const tr=(await db("select aksi from target_riwayat where target_id=$1 order by pada",[P])).map(r=>r.aksi);
  const tr1=(await db("select aksi from target_riwayat where target_id=$1",[e1.id])).map(r=>r.aksi);
  ok('riwayat target: dibuat → diputuskan; target baru: dibawa',tr.join()==='dibuat,diputuskan'&&tr1.join()==='dibawa',[tr,tr1]);
  const vp1=await VT(P),vn=await VT(e1.id);
  ok('v_target sesudah dibawa: lama 1 tugas (oke) tetap dibawa (tidak jadi tercapai otomatis), baru 2 open',vp1.hasil==='dibawa'&&vp1.n_tugas===1&&vp1.n_oke===1&&vn.n_open===2&&vn.n_kendala===1,[vp1,vn]);
  ok('target sudah diputuskan: putuskan ulang ditolak',/sudah diputuskan/.test(await err(U.mgr,"select putuskan_target($1,'tidak_tercapai','x')",[P])));
  ok('target sudah diputuskan: tandai tercapai ditolak',/sudah diputuskan/.test(await err(U.mgr,"select tandai_tercapai($1)",[P])));
  ok('target sudah diputuskan: ubah ditolak',/sudah tercapai atau diputuskan/.test(await err(U.mgr,"select ubah_target($1,$2)",[P,{sasaran:'x'}])));
  ok('target sudah diputuskan: ubah hasil lewat tabel ditolak',/sudah diputuskan/.test(await err(U.mgr,"update target_mingguan set hasil='tercapai' where id=$1",[P])));
  ok('target sudah diputuskan: hapus ditolak',/sudah dievaluasi/.test(await err(U.mgr,"select hapus_target($1)",[P])));
  const Q=await tSvc({m:W(-2),s:'TOR KKP Hub final',asal:null});
  const Q2=await tSvc({m:W(-1),s:'TOR KKP Hub final',asal:Q});
  const Q3=await tSvc({m:MI,s:'TOR KKP Hub final',asal:Q2});
  ok('rantai bawa: kali_dibawa = asal + 1 (0 → 1 → 2)',(await VT(Q3)).kali_dibawa===2&&(await VT(Q2)).kali_dibawa===1);
  const R=await tSvc({m:W(-1),p:'s41',s:'Kontrak offtake BioCNG Belawan ditandatangani'});
  const rOpen=await tgsSvc({p:'s41',tg:R});
  const R1=await one(U.mgr,"select * from tandai_tercapai($1)",[R]);
  ok('target minggu lalu ditandai tercapai dengan tugas open: boleh, tugas tetap di target lama',R1.hasil==='tercapai'&&R1.n_open===1&&(await db("select target_id from tugas where id=$1",[rOpen]))[0].target_id===R,R1);
  ok('putuskan target yang sudah tercapai ditolak',/sudah tercapai/.test(await err(U.mgr,"select putuskan_target($1,'tidak_tercapai','x')",[R])));
  const S0=await tSvc({m:W(-3),p:'s41',s:'Uji telat'});
  const es=(await as(U.mgr,"select * from putuskan_target($1,'bawa')",[S0])).rows;
  ok('keputusan terlambat (3 minggu lalu) + bawa → target baru di minggu ini, catatan opsional',iso(es[1].minggu)===MI&&es[0].catatan_evaluasi==='',es[1]);
  const T0=await tSvc({m:W(-1),p:'s42',s:'Uji tidak tercapai'});
  const et=(await as(U.mgr,"select * from putuskan_target($1,'tidak_tercapai','Mitra mundur')",[T0])).rows;
  ok('tidak_tercapai dengan catatan → 1 baris, status tidak_tercapai',et.length===1&&et[0].status==='tidak_tercapai'&&et[0].catatan_evaluasi==='Mitra mundur',et);
  const T1=await tSvc({m:W(-1),p:'s43',s:'Uji pembungkus lama'});
  const ew=(await as(U.mgr,"select * from evaluasi_target($1,'sebagian','Lanjut minggu ini',true)",[T1])).rows;
  ok('evaluasi_target lama (pembungkus): sebagian → dibawa + target baru',ew.length===2&&ew[0].hasil==='dibawa'&&ew[1].kali_dibawa===1,ew.map(r=>r.hasil));

  console.log('PIC target wajib');
  ok('target tanpa PIC lewat tabel langsung ditolak',!!(await db("insert into target_mingguan(program_id,minggu,sasaran,selesai_bila) values('s12',$1,'x','y')",[MI]).then(()=>'',e=>e.message)));
  ok('ubah_target: PIC dikosongkan ditolak',/PIC target wajib/.test(await err(U.mgr,"select ubah_target($1,$2)",[mv.id,{pic_id:null}])));
  ok('tambah_target: PIC nonaktif ditolak',/tidak aktif/.test(await tambahErr(U.mgr,{pic:U.off})));

  console.log('hapus_target');
  ok('target yang sudah punya tugas: hapus ditolak',/sudah punya tugas/.test(await err(U.mgr,"select hapus_target($1)",[a.id])));
  ok('anggota: hapus_target ditolak',/Hanya Manager/.test(await err(U.isna,"select hapus_target($1)",[mv.id])));
  ok('anggota: delete tabel langsung tidak menghapus apa pun',(await as(U.isna,"delete from target_mingguan where id=$1",[mv.id])).rowCount===0);
  ok('Manager: hapus target kosong',(await one(U.mgr,"select hapus_target($1) r",[mv.id])).r===true&&(await db("select 1 from target_mingguan where id=$1",[mv.id])).length===0);
  ok('penghapusan dicatat di log aktivitas',(await db("select 1 from log_aktivitas where aksi like 'menghapus target 1.J2/M%' and pengguna_id=$1",[U.mgr])).length===1);
  ok('target asal yang sudah dibawa tidak bisa dihapus lewat tabel (service)',/dibawa/.test(await db("delete from target_mingguan where id=$1",[Q2]).then(()=>'',e=>e.message)));

  console.log('Baca & hak');
  ok('anggota & VP membaca semua target (termasuk rencana)',(await as(U.isna,"select * from v_target")).rowCount===(await as(U.vp,"select * from v_target where status in ('rencana','berjalan','perlu_keputusan','tercapai','dibawa','tidak_tercapai')")).rowCount&&(await as(U.vp,"select * from v_target where status='rencana'")).rowCount>0);
  ok('akun nonaktif: 0 target terbaca',(await as(U.off,"select * from target_mingguan")).rowCount===0);
  ok('anon: target & v_target ditolak',!!(await err('anon',"select * from target_mingguan"))&&!!(await err('anon',"select * from v_target")));
  ok('riwayat target tidak bisa ditulis atau diubah pengguna',!!(await err(U.mgr,"insert into target_riwayat(target_id,aksi) values($1,'palsu')",[P]))&&!!(await err(U.mgr,"update target_riwayat set aksi='x'")));
  ok('fungsi trigger tidak bisa dipanggil lewat API',!!(await err(U.mgr,"select jaga_target()")));
  console.log(`\n${pass} lulus, ${fail} gagal`);await c.end();process.exit(fail?1:0)})().catch(e=>{console.error(e);process.exit(1)});
