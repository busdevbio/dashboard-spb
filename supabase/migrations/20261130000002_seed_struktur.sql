-- =====================================================================
-- Dashboard SPB · data awal struktur (4 portofolio, 22 program, tautan, pengaturan)
-- Jalankan sekali setelah 20261130000001_skema_awal.sql.
-- Tidak berisi tugas atau data pengguna. Program owner diisi lewat menu Portofolio & program.
-- =====================================================================
insert into public.portofolio (id, kode, nama, warna, deskripsi, urut) values
 ('g1','1','Pasokan Cofiring PLTU PLN Group','#1f6fd1','Menjamin pasokan biomassa untuk cofiring PLTU: dari perencanaan, pengadaan, kontrak, logistik, hingga keberlanjutan.',0),
 ('g2','2','Potensi Beyond kWh','#c9701c','Pengembangan bisnis biomassa di luar penjualan listrik: produk, pasar, dan kemitraan baru.',1),
 ('g3','3','Kajian & Strategis','#7a4fc0','Rencana strategis, kajian kelayakan, kajian pasar dan regulasi, inovasi, serta data dan analitik.',2),
 ('g4','4','Administrasi & Kesekretariatan','#0f8b8d','Persuratan, persekot, manajemen risiko, agenda dan notulen VP, serta pelaporan unit.',3);

insert into public.program (id, portofolio_id, kode, nama, deskripsi, urut) values
 ('s11','g1','1.1','Perencanaan operasional pasokan (day to day)','Kebutuhan dan target cofiring per PLTU, proyeksi bulanan',0),
 ('s12','g1','1.2','TOR & pengadaan pasokan','TOR, HPS, proses pengadaan hingga penetapan pemasok',1),
 ('s13','g1','1.3','Kontrak & performa pemasok','Realisasi vs komitmen, harga, kontrak yang akan berakhir',2),
 ('s14','g1','1.4','Logistik, hub & stockpile','Main hub, stockpile, trucking, pelabuhan',3),
 ('s15','g1','1.5','Pengembangan sumber & keberlanjutan pasokan','Sumber baru, BUM Desa, sampah ke biomassa, sertifikasi',4),
 ('s16','g1','1.6','Kepatuhan, KPI & audit','KPI, waiver, tindak lanjut temuan audit',5),
 ('s21','g2','2.1','Penjualan biomassa non-PLN & ekspor','Industri, ekspor, sertifikat GGL',0),
 ('s22','g2','2.2','BioCNG / biometana','BioCNG pembangkit, CBG dari POME',1),
 ('s23','g2','2.3','Bio-hidrogen & amonia hijau','Bio-H2 untuk pupuk dan gas industri, hidrogen co-firing',2),
 ('s24','g2','2.4','Biochar & kredit karbon','Biochar, karbon',3),
 ('s25','g2','2.5','Syngas & gasifikasi','Syngas untuk PLTD dan industri',4),
 ('s26','g2','2.6','Kemitraan & pengembangan pasar','Pipeline offtaker, MoU, NDA',5),
 ('s31','g3','3.1','Rencana strategis & RKAP unit','RJPP, RKAP, KPI unit, arah jangka menengah',0),
 ('s32','g3','3.2','Kajian kelayakan & investasi','FS, KKP, tindak lanjut TVV',1),
 ('s33','g3','3.3','Kajian pasar, harga & regulasi','Harga keekonomian, regulasi EBT',2),
 ('s34','g3','3.4','Inovasi & riset','Innovation Gateway, riset terapan',3),
 ('s35','g3','3.5','Data & analitik','Dashboard dan basis data pasokan',4),
 ('s41','g4','4.1','Persuratan & nota dinas','Nota dinas, surat keluar-masuk, disposisi',0),
 ('s42','g4','4.2','Persekot & pertanggungjawaban','Uang muka kegiatan dan pertanggungjawabannya',1),
 ('s43','g4','4.3','Manajemen risiko','Risk register dan laporan risiko unit',2),
 ('s44','g4','4.4','Agenda, rapat & notulen VP','Undangan, ruangan, konsumsi, notulen rakor',3),
 ('s45','g4','4.5','Pelaporan unit & lainnya','Laporan berkala dan administrasi lain',4);

-- Tautan internal (mis. SharePoint) sengaja tidak ditulis di sini karena repo ini publik.
-- Tambahkan lewat dashboard: Pengaturan → Aturan & hak akses → Tautan penting.
insert into public.tautan (nama, url, keterangan, urut) values
 ('Bioenergy Dashboard PLTU PLN Group 2026','https://bioenergi-plnepi.bio/','Pasokan dan realisasi cofiring per PLTU',0),
 ('Kalkulator Tarif Trucking Biomassa','https://yogadwiw-lgtm.github.io/kalkulator-trisakti/','Estimasi biaya angkut biomassa',1);

insert into public.pengaturan (kunci, nilai) values
 ('folder_dokumen', '{"folderNama":"BUSDEV BIO milik Bu Anita (Anita Puspita Sari''s files › BUSDEV BIO)","folderUrl":""}');
