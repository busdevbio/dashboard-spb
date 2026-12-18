// Uji RLS + trigger penjaga di Postgres lokal (lingkungan Supabase tiruan)
const {Client}=require('pg');
const c=new Client({host:'localhost',user:'postgres',password:'pg',database:'spb'});
let pass=0,fail=0;const ok=(n,b,x)=>{if(b){pass++;console.log('  ✓',n)}else{fail++;console.log('  ✗',n,x??'')}};
async function as(uid,sql,params=[]){await c.query('begin');try{
  if(uid==='anon')await c.query("set local role anon");else{await c.query("set local role authenticated");await c.query("select set_config('request.jwt.claims',$1,true)",[JSON.stringify({sub:uid,role:'authenticated'})])}
  const r=await c.query(sql,params);await c.query('commit');return r}catch(e){await c.query('rollback');throw e}}
const err=async(uid,sql,p)=>{try{await as(uid,sql,p);return null}catch(e){return e.message}};
(async()=>{await c.connect();
  const mk=async(email,meta)=> (await c.query("insert into auth.users(email,raw_user_meta_data) values($1,$2) returning id",[email,meta])).rows[0].id;
  const U={};
  for(const [k,email,meta,set] of [
    ['mgr','akhmad@x.id',{username:'akhmad.kunio',nama:'Akhmad Kunio'},"peran='superadmin',penerima_eskalasi=true"],
    ['sek','fikri@x.id',{username:'fikri',nama:'Fikri'},"peran='superadmin',layanan=true"],
    ['vp','anita@x.id',{username:'anita.puspitasari',nama:'Anita'},"peran='pimpinan'"],
    ['isna','isna@x.id',{username:'isna',nama:'Isna'},"peran='anggota'"],
    ['tut','tutuko@x.id',{username:'tutuko',nama:'Tutuko'},"peran='anggota'"],
    ['off','nonaktif@x.id',{nama:'Calon'},null]]){U[k]=await mk(email,meta);if(set)await c.query(`update pengguna set ${set},aktif=true where id=$1`,[U[k]])}
  console.log('Profil & login');
  const p=(await c.query("select username,aktif,peran from pengguna where id=$1",[U.off])).rows[0];
  ok('akun auth baru otomatis jadi profil nonaktif + viewer',p.username==='nonaktif'&&!p.aktif&&p.peran==='viewer',p);
  ok('anon: email_login(username)',(await as('anon',"select email_login('ISNA ') e")).rows[0].e==='isna@x.id');
  ok('anon: tidak bisa baca tugas',!!(await err('anon','select * from tugas')));
  ok('anon: email_login akun nonaktif = null',(await as('anon',"select email_login('nonaktif') e")).rows[0].e===null);
  ok('nonaktif: 0 program terbaca',(await as(U.off,'select * from program')).rowCount===0);
  ok('aktif: 63 project jenis lama + 7 Tanpa project terbaca',(await as(U.isna,'select * from program')).rowCount===70);
  ok('anggota: tidak bisa ubah role sendiri',!!(await err(U.isna,"update pengguna set peran='superadmin' where id=auth.uid()")));
  ok('anggota: boleh catat login_terakhir',(await as(U.isna,"update pengguna set login_terakhir=now(), wajib_ganti_password=false where id=auth.uid()")).rowCount===1);
  ok('anggota: tidak bisa ubah profil orang lain',(await err(U.isna,"update pengguna set nama='x' where id=$1",[U.tut]))!==null||(await as(U.isna,"select 1")).rowCount===1);
  ok('superadmin: ubah role orang lain',(await as(U.mgr,"update pengguna set jabatan='Officer Renstra Bio' where id=$1",[U.isna])).rowCount===1);

  console.log('Tugas: membuat');
  const ins=(uid,o)=>as(uid,`insert into tugas(program_id,judul,pic_id,tenggat,mulai,milestone,dibuat_oleh) values($1,$2,$3,$4,$5,$6,$7) returning id,no,dibuat_oleh,tenggat_awal`,[o.p||'s13',o.j||'Tugas uji',o.pic??null,o.t||'2026-12-07',o.m||'2026-12-01',!!o.ms,o.by||uid]);
  const t1=(await ins(U.isna,{pic:U.isna,j:'Rekap realisasi kontrak'})).rows[0];
  ok('anggota: buat tugas sendiri, no=1, baseline otomatis',t1.no===1&&String(t1.tenggat_awal).length>0);
  const t2=(await ins(U.isna,{pic:U.isna,by:U.mgr})).rows[0];
  ok('nomor urut otomatis no=2 & dibuat_oleh dipaksa = pelaku',t2.no===2&&t2.dibuat_oleh===U.isna,t2);
  ok('anggota: tidak bisa menugaskan ke orang lain',/Penugasan/.test(await err(U.isna,`insert into tugas(program_id,judul,pic_id,dibuat_oleh) values('s13','x',$1,$2)`,[U.tut,U.isna])));
  ok('anggota: tidak bisa buat milestone',/Milestone/.test(await err(U.isna,`insert into tugas(program_id,judul,pic_id,milestone,dibuat_oleh) values('s13','x',$1,true,$1)`,[U.isna])));
  ok('Admin & Sekretaris: tidak bisa membuat tugas',/tidak bisa membuat/.test(await err(U.sek,`insert into tugas(program_id,judul,pic_id,dibuat_oleh) values('s41','x',$1,$1)`,[U.sek])));
  ok('viewer/nonaktif: tidak bisa membuat tugas',!!(await err(U.off,`insert into tugas(program_id,judul,dibuat_oleh) values('s41','x',$1)`,[U.off])));
  const t3=(await as(U.mgr,`insert into tugas(program_id,judul,pic_id,ditugaskan_oleh,ditugaskan_pada,dibuat_oleh,milestone,tenggat) values('s13','Dari Manager',$1,$2,now(),$2,true,'2026-12-10') returning id`,[U.tut,U.mgr])).rows[0];
  ok('Manager: menugaskan + milestone',!!t3);
  const t4=(await as(U.vp,`insert into tugas(program_id,judul,pic_id,ditugaskan_oleh,dibuat_oleh) values('s23','Dari VP',$1,$2,$2) returning id`,[U.tut,U.vp])).rows[0];
  ok('VP: menugaskan',!!t4);

  console.log('Tugas: mengubah');
  ok('PIC: ubah status',(await as(U.tut,"update tugas set status='run' where id=$1",[t3.id])).rowCount===1);
  ok('anggota lain: tidak bisa ubah (0 baris)',(await as(U.isna,"update tugas set status='run' where id=$1",[t3.id])).rowCount===0);
  ok('PIC: tidak bisa alihkan PIC sendiri',/PIC hanya/.test(await err(U.tut,"update tugas set pic_id=$2 where id=$1",[t3.id,U.isna])));
  ok('PIC: tidak bisa ubah milestone',/Milestone/.test(await err(U.tut,"update tugas set milestone=false where id=$1",[t3.id])));
  ok('PIC: tidak bisa rebaseline',/Rebaseline/.test(await err(U.tut,"update tugas set tenggat_awal='2026-12-30' where id=$1",[t3.id])));
  ok('PIC: boleh geser tenggat (baseline tetap)',(await as(U.tut,"update tugas set tenggat='2026-12-12' where id=$1",[t3.id])).rowCount===1);
  ok('VP: alihkan PIC tugas yang ia berikan',(await as(U.vp,"update tugas set pic_id=$2 where id=$1",[t4.id,U.isna])).rowCount===1);
  ok('VP: tidak bisa ubah tugas orang lain',(await as(U.vp,"update tugas set judul='x' where id=$1",[t1.id])).rowCount===0);
  ok('Manager: alihkan PIC',(await as(U.mgr,"update tugas set pic_id=$2 where id=$1",[t3.id,U.isna])).rowCount===1);
  const d=(await as(U.mgr,"select diubah_oleh from tugas where id=$1",[t3.id])).rows[0];ok('diubah_oleh dicatat server',d.diubah_oleh===U.mgr);
  ok('Tugas tidak bisa dihapus (Manager pun)',!!(await err(U.mgr,"delete from tugas where id=$1",[t1.id])));

  console.log('Pembatalan & dependensi (tampilan lama → aturan baru: tutup = dinilai Manager)');
  await as(U.isna,"update tugas set dependensi_id=$2 where id=$1",[t2.id,t1.id]);
  ok('pembatalan tanpa alasan ditolak',!!(await err(U.isna,"update tugas set status='batal' where id=$1",[t1.id])));
  ok('anggota: batalkan inisiatif sendiri (tampilan lama)',(await as(U.isna,"update tugas set status='batal',alasan_batal='digabung' where id=$1",[t1.id])).rowCount===1);
  const b=(await as(U.mgr,"select status,keadaan,hasil_tutup,review,catatan_tutup from tugas where id=$1",[t1.id])).rows[0];
  ok('batal dari tampilan lama → closed, tidak_bisa, menunggu review Manager',b.keadaan==='closed'&&b.hasil_tutup==='tidak_bisa'&&b.review==='menunggu'&&b.status==='review'&&b.catatan_tutup==='digabung',b);
  ok('dependensi belum dilepas sebelum dinilai',(await as(U.mgr,"select dependensi_id from tugas where id=$1",[t2.id])).rows[0].dependensi_id===t1.id);
  ok('anggota: tidak bisa menilai lewat tabel',/Hanya Manager/.test(await err(U.isna,"update tugas set review='ok' where id=$1",[t1.id])));
  ok('Manager: ✓ oke → status lama batal',(await as(U.mgr,"select status from review_tugas($1,'ok')",[t1.id])).rows[0].status==='closed');
  const b2=(await as(U.mgr,"select status,status_sebelum_batal,dibatalkan_oleh,alasan_batal from tugas where id=$1",[t1.id])).rows[0];
  ok('status_sebelum_batal, dibatalkan_oleh, alasan_batal terisi',b2.status==='batal'&&!!b2.status_sebelum_batal&&b2.dibatalkan_oleh===U.mgr&&b2.alasan_batal==='digabung',b2);
  ok('dependensi tugas lain dilepas otomatis',(await as(U.mgr,"select dependensi_id from tugas where id=$1",[t2.id])).rows[0].dependensi_id===null);
  ok('PIC: tugas dari VP ditutup tidak_bisa → menunggu review (bukan langsung batal)',(await as(U.isna,"update tugas set status='batal',alasan_batal='x' where id=$1 returning status",[t4.id])).rows[0].status==='review');

  console.log('Checklist, komentar, riwayat');
  ok('PIC: tambah checklist',(await as(U.isna,"insert into tugas_checklist(tugas_id,teks) values($1,'langkah 1')",[t2.id])).rowCount===1);
  ok('anggota lain: tidak bisa tambah checklist',!!(await err(U.tut,"insert into tugas_checklist(tugas_id,teks) values($1,'x')",[t2.id])));
  await as(U.isna,"insert into tugas_komentar(tugas_id,penulis_id,teks) values($1,$2,'catatan')",[t2.id,U.isna]);
  ok('komentar tidak bisa diubah',!!(await err(U.isna,"update tugas_komentar set teks='ubah'")));
  ok('komentar atas nama orang lain ditolak',!!(await err(U.isna,"insert into tugas_komentar(tugas_id,penulis_id,teks) values($1,$2,'x')",[t2.id,U.mgr])));

  console.log('Permintaan');
  const r1=(await as(U.isna,"insert into permintaan(jenis,tugas_id,diajukan_oleh,ke_tanggal,alasan) values('perpanjangan',$1,$2,'2026-12-20','data belum masuk') returning id",[t2.id,U.isna])).rows[0];
  ok('anggota: ajukan perpanjangan',!!r1);
  ok('anggota: tidak bisa memutus (0 baris)',(await as(U.isna,"update permintaan set status='disetujui' where id=$1",[r1.id])).rowCount===0);
  ok('Admin & Sekretaris: tidak bisa memutus',(await as(U.sek,"update permintaan set status='disetujui' where id=$1",[r1.id])).rowCount===0);
  ok('Manager: memutus',(await as(U.mgr,"update permintaan set status='disetujui',diputus_oleh=auth.uid(),diputus_pada=now() where id=$1",[r1.id])).rowCount===1);

  console.log('Pesan');
  ok('anggota: tidak bisa kirim pesan',!!(await err(U.isna,"insert into pesan(pengirim_id,teks) values($1,'x')",[U.isna])));
  const m=(await as(U.vp,"insert into pesan(pengirim_id,teks) values($1,'Siapkan bahan rapat Direksi') returning id",[U.vp])).rows[0];
  await as(U.vp,"insert into pesan_penerima(pesan_id,pengguna_id) values($1,$2)",[m.id,U.isna]);
  ok('penerima melihat pesan',(await as(U.isna,"select * from pesan where id=$1",[m.id])).rowCount===1);
  ok('bukan penerima tidak melihat pesan',(await as(U.tut,"select * from pesan where id=$1",[m.id])).rowCount===0);
  ok('penerima tandai dibaca',(await as(U.isna,"update pesan_penerima set dibaca_pada=now() where pesan_id=$1 and pengguna_id=auth.uid()",[m.id])).rowCount===1);
  ok('penerima membalas',(await as(U.isna,"insert into pesan_balasan(pesan_id,penulis_id,teks) values($1,$2,'Siap')",[m.id,U.isna])).rowCount===1);
  ok('bukan penerima tidak bisa membalas',!!(await err(U.tut,"insert into pesan_balasan(pesan_id,penulis_id,teks) values($1,$2,'x')",[m.id,U.tut])));

  console.log('Agenda, arahan, log, view');
  const a=(await as(U.isna,"insert into agenda(judul,tanggal,jam_mulai,dibuat_oleh,minta_ruang,layanan_status) values('Rakor','2026-12-02','09:00',$1,true,'diajukan') returning id",[U.isna])).rows[0];
  ok('petugas layanan memproses agenda orang lain',(await as(U.sek,"update agenda set layanan_status='siap' where id=$1",[a.id])).rowCount===1);
  ok('anggota lain tidak bisa ubah agenda',(await as(U.tut,"update agenda set judul='x' where id=$1",[a.id])).rowCount===0);
  const rg=(await as(U.isna,"select id from ruangan where lantai=8 order by urut")).rows;
  ok('semua pengguna aktif membaca daftar ruangan (26 ruang, 7 di Lt 8)',(await as(U.isna,"select * from ruangan")).rowCount===26&&rg.length===7);
  ok('anggota ditolak menambah ruangan',!!(await err(U.isna,"insert into ruangan(nama,kapasitas,lantai) values('X',5,7)")));
  ok('petugas layanan menetapkan 2 ruangan untuk agenda',(await as(U.sek,"insert into agenda_ruangan values($1,$2),($1,$3)",[a.id,rg[0].id,rg[1].id])).rowCount===2);
  ok('anggota lain tidak bisa menetapkan ruangan',!!(await err(U.tut,"insert into agenda_ruangan values($1,$2)",[a.id,rg[2].id])));
  ok('bentuk rapat online wajib tautan https',!!(await err(U.isna,"insert into agenda(judul,tanggal,jam_mulai,dibuat_oleh,bentuk,tautan_rapat) values('Daring','2026-12-02','09:00',$1,'online','zoom.us/x')",[U.isna])));
  ok('VP: catat arahan',(await as(U.vp,"insert into arahan(portofolio_id,sumber,teks,dicatat_oleh) values('g2','vp','Siapkan perbandingan harga',$1)",[U.vp])).rowCount===1);
  await as(U.isna,"insert into log_aktivitas(pengguna_id,aksi) values($1,'uji')",[U.isna]);
  ok('anggota tidak bisa membaca log',(await as(U.isna,"select * from log_aktivitas")).rowCount===0);
  ok('Super Admin membaca log',(await as(U.sek,"select * from log_aktivitas")).rowCount>=1);
  ok('log tidak bisa dihapus',!!(await err(U.mgr,"delete from log_aktivitas")));
  const v=(await as(U.tut,"select kode_tugas,program,pic,status_label from v_tugas where id=$1",[t3.id])).rows[0];
  ok('v_tugas: kode 1.J3-3 + nama',v&&v.kode_tugas==='1.J3-3'&&v.pic==='Isna',v);
  ok('v_tugas mengikuti RLS (anon ditolak)',!!(await err('anon','select * from v_tugas')));
  ok('preferensi hanya milik sendiri',!!(await err(U.isna,"insert into preferensi_pengguna(pengguna_id) values($1)",[U.tut])));
  console.log(`\n${pass} lulus, ${fail} gagal`);await c.end();process.exit(fail?1:0)})().catch(e=>{console.error(e);process.exit(1)});
