-- =====================================================================
-- Dashboard SPB · Manager = is_manager() + struktur portofolio roadmap bioenergi (01/12/2026)
-- docs/spec-portofolio-target-mingguan.md §2, §11 langkah 1.
--
-- Isi:
--  A. is_manager(): Manager = pengguna aktif, peran superadmin, penerima_eskalasi = true.
--     Tanpa cadangan lama ("bila tidak ada penerima eskalasi, semua Super Admin = Manager").
--     adalah_manager() dan adalah_manager_id() mengikuti definisi yang sama, sehingga semua
--     aturan lama "hanya Manager" (milestone, rebaseline, review, buka kembali, keputusan permintaan)
--     memakai satu definisi.
--  B. kolom portofolio.roadmap dan portofolio.wajib_target.
--  C. struktur 7 portofolio / 35 program (roadmap Bioenergy & New Energy, Danantara).
--     Pola id tetap g1…g7 dan s11…s75 (id = kode tanpa titik). Ditulis sebagai upsert agar aman
--     juga untuk database yang sudah berisi data: id lama dipakai ulang, program lama yang tidak ada
--     di struktur baru (s16, s26) dihapus bila tidak dipakai, atau diarsipkan bila sudah dipakai.
--     Migrasi seed lama (20261130000002) tidak diubah; instalasi baru menjalankan keduanya berurutan.
-- =====================================================================

-- =====================================================================
-- A. MANAGER
-- =====================================================================
create or replace function public.is_manager() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.pengguna p
                 where p.id = auth.uid() and p.aktif and p.peran = 'superadmin' and p.penerima_eskalasi) $$;
comment on function public.is_manager() is 'Manager = pengguna aktif dengan peran superadmin dan penerima_eskalasi = true (pemanggil).';

create or replace function public.adalah_manager() returns boolean
language sql stable security definer set search_path = public as $$ select public.is_manager() $$;
comment on function public.adalah_manager() is 'Nama lama, sama dengan is_manager().';

create or replace function public.adalah_manager_id(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.pengguna x
                 where x.id = p and x.aktif and x.peran = 'superadmin' and x.penerima_eskalasi) $$;
comment on function public.adalah_manager_id(uuid) is 'Apakah pengguna p Manager (definisi sama dengan is_manager()).';

revoke execute on function public.is_manager() from anon, public;
grant execute on function public.is_manager() to authenticated;

-- =====================================================================
-- B. KOLOM PORTOFOLIO
-- =====================================================================
alter table public.portofolio
  add column roadmap      text    not null default '',
  add column wajib_target boolean not null default true;
comment on column public.portofolio.roadmap is 'Sasaran roadmap per tahun (teks ringkas, tampil di header portofolio).';
comment on column public.portofolio.wajib_target is 'false = portofolio pendukung, tidak wajib punya target mingguan.';

-- =====================================================================
-- C. STRUKTUR 7 PORTOFOLIO / 35 PROGRAM
-- Angka roadmap diambil dari foto slide "Bioenergy & New Energy Business Development Roadmap"
-- (01/12/2026); perlu dicocokkan dengan dokumen sumber sebelum dipakai di luar tim.
-- Nama program = contoh awal; bisa diubah Manager lewat Pengaturan grup.
-- =====================================================================
insert into public.portofolio (id, kode, nama, warna, deskripsi, roadmap, wajib_target, urut, arsip) values
 ('g1','1','Biomassa','#1f6fd1',
  'Pasokan biomassa untuk cofiring PLTU PLN Group, hub, ekosistem BUM Desa, logistik, dan pasar non-PLN.',
  '2026: 3,7 juta ton (innovative revenue 200 kTon) · 2027: 4,5 juta ton (480 kTon)', true, 0, false),
 ('g2','2','Bio-Charcoal','#8a5a2b',
  'Biochar: pasar, model keuangan, teknologi pirolisis, bahan baku, dan sertifikasi karbon.',
  '2026: 0,8 kTon · 2027: 4 kTon', true, 1, false),
 ('g3','3','Waste Management','#0f8b8d',
  'Sampah menjadi bahan bakar (RDF/BBJP): TPS3R, TPS, kemitraan pemda, RDF Plant, uji bakar di PLTU.',
  '2026: 5,4 kTon · 2027: 18 kTon, konstruksi RDF Plant ke-1', true, 2, false),
 ('g4','4','Biogas / BioCNG','#2e9e4f',
  'Biogas dan BioCNG/biometana dari POME dan limbah organik.',
  '2026: 1.000 MMBTU · 2027: 2.000 MMBTU, konstruksi Biogas Plant ke-1', true, 3, false),
 ('g5','5','De-dieselization','#c9701c',
  'Substitusi BBM PLTD dengan bioenergi (gasifier/syngas).',
  '2026: pasok 1 unit PLTD · 2027: 1 MW (~750 kg/jam), 4 unit', true, 4, false),
 ('g6','6','Bio-Hydrogen / Green Ammonia','#7a4fc0',
  'Bio-hidrogen, amonia hijau, dan hydrogen blending.',
  '2026: studi pasokan amonia & blending H2 · 2027: uji amonia < 3%, blending H2 < 5%', true, 5, false),
 ('g7','7','Pendukung','#6b7280',
  'Renstra, kepatuhan, kajian, persuratan, agenda, dan layanan VP. Tidak wajib punya target mingguan.',
  '', false, 6, false)
on conflict (id) do update set kode = excluded.kode, nama = excluded.nama, warna = excluded.warna,
  deskripsi = excluded.deskripsi, roadmap = excluded.roadmap, wajib_target = excluded.wajib_target,
  urut = excluded.urut, arsip = false;

create temp table _program_baru (id text, portofolio_id text, kode text, nama text, deskripsi text, urut int);
insert into _program_baru values
 ('s11','g1','1.1','Operasional & kontrak pasokan PLN Group','Kebutuhan cofiring per PLTU, realisasi pasokan, kontrak dan performa pemasok, TOR dan pengadaan',0),
 ('s12','g1','1.2','Biomass Hub & Main Hub','Hub, main hub, KKP, kajian lokasi hub',1),
 ('s13','g1','1.3','Ekosistem biomassa BUM Desa','BUM Desa, kemitraan desa, tanaman energi, sumber pasokan baru',2),
 ('s14','g1','1.4','Stockpile & logistik','Stockpile, trucking, pelabuhan, angkutan biomassa',3),
 ('s15','g1','1.5','Innovative revenue (non-PLN & ekspor)','Penjualan biomassa ke industri non-PLN dan ekspor',4),
 ('s21','g2','2.1','Pasar & offtaker biochar','Offtaker, MoU, harga jual biochar',0),
 ('s22','g2','2.2','Model keuangan biochar','Model keuangan, capex, opex, keekonomian biochar',1),
 ('s23','g2','2.3','Teknologi & mitra pirolisis','Teknologi pirolisis, mitra teknologi, kiln',2),
 ('s24','g2','2.4','Pasokan bahan baku','Bahan baku biochar: cangkang, sekam, limbah kayu',3),
 ('s25','g2','2.5','Sertifikasi karbon','Kredit karbon, sertifikasi, metodologi',4),
 ('s31','g3','3.1','BBJP TPS3R Pesanggrahan','BBJP, TPS3R Pesanggrahan',0),
 ('s32','g3','3.2','Offtake TPS Gedebage','TPS Gedebage, offtake, HoA',1),
 ('s33','g3','3.3','Kemitraan pemda','Pemerintah daerah, sampah kota, kerja sama',2),
 ('s34','g3','3.4','FS & izin RDF Plant ke-1','Studi kelayakan, perizinan, RDF Plant',3),
 ('s35','g3','3.5','Uji bakar RDF di PLTU','Uji bakar, cofiring RDF, PLTU',4),
 ('s41','g4','4.1','BioCNG Belawan','BioCNG Belawan',0),
 ('s42','g4','4.2','BioCNG Pangalengan','BioCNG Pangalengan',1),
 ('s43','g4','4.3','Kemitraan feedstock POME','POME, pabrik kelapa sawit, feedstock biogas',2),
 ('s44','g4','4.4','FS & izin Biogas Plant ke-1','Studi kelayakan, perizinan, Biogas Plant',3),
 ('s45','g4','4.5','Skema harga & offtake gas','Harga gas, offtake, BioCNG, biometana',4),
 ('s51','g5','5.1','Pemetaan PLTD kandidat','PLTD kandidat, pemetaan, konsumsi BBM',0),
 ('s52','g5','5.2','Pasokan bioenergi PLTD unit-1','Pasokan bioenergi PLTD',1),
 ('s53','g5','5.3','Teknologi gasifier/syngas','Gasifier, syngas, gasifikasi',2),
 ('s54','g5','5.4','Skema bisnis & tarif','Skema bisnis, tarif, harga keekonomian PLTD',3),
 ('s55','g5','5.5','Uji coba PLTD Sengguruh','Uji coba PLTD Sengguruh',4),
 ('s61','g6','6.1','Bio-H2 CISRI × Pupuk Kujang','Bio-hidrogen, CISRI, Pupuk Kujang, PKC',0),
 ('s62','g6','6.2','Bio-H2 Samator','Bio-hidrogen, Samator, gas industri',1),
 ('s63','g6','6.3','Gasifikasi H2 PLTMG Sei Gelam','Gasifikasi hidrogen, PLTMG Sei Gelam',2),
 ('s64','g6','6.4','Studi pasokan amonia','Amonia hijau, studi pasokan, cofiring amonia',3),
 ('s65','g6','6.5','Studi hydrogen blending','Hydrogen blending, hidrogen',4),
 ('s71','g7','7.1','Renstra & RKAP unit','RJPP, RKAP, rencana strategis unit',0),
 ('s72','g7','7.2','Kepatuhan, KPI & audit','KPI, waiver, temuan audit, manajemen risiko',1),
 ('s73','g7','7.3','Kajian pasar, harga, regulasi & data','Kajian pasar, harga keekonomian, regulasi, data dan analitik',2),
 ('s74','g7','7.4','Persuratan, nota dinas & pelaporan','Nota dinas, surat, persekot, laporan berkala',3),
 ('s75','g7','7.5','Agenda, rapat & layanan VP','Undangan, ruangan, konsumsi, notulen rakor',4);

do $$
declare n_lama int;
begin
  -- program lama yang tidak ada di struktur baru: lepas kodenya dulu agar tidak bentrok
  update public.program p set arsip = true
  where not exists (select 1 from _program_baru b where b.id = p.id) and not p.arsip;

  insert into public.program (id, portofolio_id, kode, nama, deskripsi, urut, arsip)
  select id, portofolio_id, kode, nama, deskripsi, urut, false from _program_baru
  on conflict (id) do update set portofolio_id = excluded.portofolio_id, kode = excluded.kode, nama = excluded.nama,
    deskripsi = excluded.deskripsi, urut = excluded.urut, arsip = false;

  -- program lama tanpa tugas/arahan dihapus; yang sudah dipakai tetap diarsipkan (jejak tetap ada)
  delete from public.program p
  where not exists (select 1 from _program_baru b where b.id = p.id)
    and not exists (select 1 from public.tugas t where t.program_id = p.id);
  select count(*) into n_lama from public.program p where not exists (select 1 from _program_baru b where b.id = p.id);
  if n_lama > 0 then raise notice 'Struktur roadmap: % program lama diarsipkan karena sudah punya tugas', n_lama; end if;

  -- portofolio lama di luar g1…g7 (tidak ada di data awal, berjaga-jaga): arsipkan
  update public.portofolio set arsip = true where id not in ('g1','g2','g3','g4','g5','g6','g7');
end $$;
drop table _program_baru;
