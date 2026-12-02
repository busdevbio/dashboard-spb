-- Dashboard SPB · ISI DATA DEMO (target, tugas, agenda, arahan, pesan) — bisa dijalankan di produksi.
-- Jalankan sekali di Supabase SQL Editor (atau lewat MCP). Bersihkan dengan scripts/demo/bersihkan.sql.
--
-- Penanda: semua baris demo memakai id berawalan de300000-0000-4000-8000- dan akun demo ber-username demo.*
-- (email @demo.invalid, tanpa password: tidak bisa login kecuali Super Admin me-reset password-nya).
-- Tanggal dihitung dari minggu_ini() / hari_ini() (WIB), jadi isinya tetap masuk akal kapan pun dijalankan.
-- Manager (penerima eskalasi) dan admin layanan memakai akun nyata yang sudah ada; datanya sendiri tidak diubah.
-- Ditolak bila data demo masih ada (bersihkan dulu).

create or replace function pg_temp.d(n int) returns uuid language sql immutable as
$$ select ('de300000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;

-- tugas demo: insert langsung sebagai service (trigger jaga_tugas tidak memeriksa aturan login)
create or replace function pg_temp.tg(p_n int, p_prog text, p_judul text, p_pic uuid, p_mulai date, p_tenggat date,
  p_target int default null, p_prio boolean default false, p_oleh uuid default null, p_dibuat timestamptz default null)
returns uuid language plpgsql as $$
declare w timestamptz := coalesce(p_dibuat, least(now(), (p_mulai::timestamp + time '08:00') at time zone 'Asia/Jakarta'));
begin
  insert into public.tugas (id, program_id, judul, pic_id, mulai, tenggat, target_id, prioritas, dibuat_oleh, dibuat_pada, diubah_pada,
                            ditugaskan_oleh, ditugaskan_pada)
  values (pg_temp.d(p_n), p_prog, p_judul, p_pic, p_mulai, p_tenggat,
          case when p_target is null then null else pg_temp.d(p_target) end,
          case when p_prio then 'tinggi' else 'sedang' end::public.prioritas, coalesce(p_oleh, p_pic), w, w,
          case when p_oleh is not null and p_oleh <> p_pic then p_oleh end,
          case when p_oleh is not null and p_oleh <> p_pic then w end);
  return pg_temp.d(p_n);
end $$;

-- tutup tugas demo: hasil selesai/tidak_bisa, catatan wajib; ok = sudah dinilai Manager; p_tgl = tanggal ditutup
create or replace function pg_temp.tutup(p_n int, p_catatan text, p_tgl date, p_ok boolean, p_mgr uuid, p_hasil text default 'selesai')
returns void language plpgsql as $$
declare w timestamptz := least(now() - interval '5 minutes', (p_tgl::timestamp + time '15:30') at time zone 'Asia/Jakarta');
begin
  update public.tugas set keadaan = 'closed', hasil_tutup = p_hasil, catatan_tutup = p_catatan where id = pg_temp.d(p_n);
  if p_ok then update public.tugas set review = 'ok', direview_oleh = p_mgr where id = pg_temp.d(p_n); end if;
  update public.tugas set ditutup_pada = w, diubah_pada = w,
         selesai_pada = case when p_ok and p_hasil = 'selesai' then w + interval '1 minute' end,
         direview_pada = case when p_ok then w + interval '1 minute' end,
         diajukan_pada = case when not p_ok then w end
  where id = pg_temp.d(p_n);
end $$;

-- target demo (tanpa keputusan); p_asal = target minggu sebelumnya bila dibawa
create or replace function pg_temp.tgt(p_n int, p_prog text, p_minggu date, p_sasaran text, p_sb text, p_pic uuid, p_mgr uuid,
  p_ms boolean default false, p_asal int default null)
returns void language plpgsql as $$
begin
  insert into public.target_mingguan (id, program_id, minggu, sasaran, selesai_bila, pic_id, milestone, asal_id, dibuat_oleh, dibuat_pada)
  values (pg_temp.d(p_n), p_prog, p_minggu, p_sasaran, p_sb, p_pic, p_ms,
          case when p_asal is null then null else pg_temp.d(p_asal) end, p_mgr,
          least(now(), ((p_minggu - 3)::timestamp + time '16:00') at time zone 'Asia/Jakarta'));
end $$;

-- keputusan/penandaan target demo (dibawa / tidak_tercapai / tercapai oleh Manager)
create or replace function pg_temp.putus(p_n int, p_hasil text, p_catatan text, p_mgr uuid)
returns void language plpgsql as $$
begin
  update public.target_mingguan set hasil = p_hasil, catatan_evaluasi = coalesce(p_catatan, ''), dievaluasi_oleh = p_mgr
  where id = pg_temp.d(p_n);
end $$;

-- akun demo (auth.users → trigger membuat baris pengguna)
create or replace function pg_temp.akun(p_n int, p_u text, p_nama text, p_peran text, p_jabatan text) returns uuid language plpgsql as $$
declare v uuid := pg_temp.d(p_n);
begin
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data,
                          raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token,
                          email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', v, 'authenticated', 'authenticated', p_u || '@demo.invalid', '', now(),
          '{"provider":"email","providers":["email"]}', jsonb_build_object('username', p_u, 'nama', p_nama), now(), now(), '', '', '', '');
  insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
  values (v::text, v, jsonb_build_object('sub', v::text, 'email', p_u || '@demo.invalid'), 'email', now(), now());
  update public.pengguna set username = p_u, peran = p_peran::public.peran, jabatan = p_jabatan, aktif = true,
         wajib_ganti_password = false
  where id = v;
  return v;
end $$;

do $$
declare
  mi  date := public.minggu_ini();
  hi  date := public.hari_ini();
  m   uuid;   -- Manager nyata
  lay uuid;   -- admin layanan nyata (bila tidak ada: Manager)
  vp uuid; rina uuid; bagus uuid; dewi uuid; hendra uuid;
  r1 uuid; r2 uuid;
begin
  if exists (select 1 from public.pengguna where id = pg_temp.d(1) or username like 'demo.%') then
    raise exception 'Data demo sudah ada. Jalankan scripts/demo/bersihkan.sql dulu.';
  end if;
  select id into m from public.pengguna where aktif and peran = 'superadmin' and penerima_eskalasi order by dibuat_pada limit 1;
  if m is null then raise exception 'Belum ada Manager (Super Admin penerima eskalasi).'; end if;
  select id into lay from public.pengguna where aktif and layanan and id <> m order by dibuat_pada limit 1;
  lay := coalesce(lay, m);

  vp     := pg_temp.akun(1, 'demo.vp', 'Ratna Kusumawardani', 'pimpinan', 'VP SPB Bio');
  rina   := pg_temp.akun(2, 'demo.rina', 'Rina Wulandari', 'anggota', 'Officer Renstra Bio');
  bagus  := pg_temp.akun(3, 'demo.bagus', 'Bagus Pratama', 'anggota', 'Officer Pemasaran Bio');
  dewi   := pg_temp.akun(4, 'demo.dewi', 'Dewi Anggraini', 'anggota', 'Officer Pengembangan Bio');
  hendra := pg_temp.akun(5, 'demo.hendra', 'Hendra Saputra', 'anggota', 'Analis Bisnis Bio');

  -- ===== target & tugas =====
  -- 1.2 dibawa 2×: M-2 → M-1 → minggu ini
  perform pg_temp.tgt(101, 's12', mi - 14, 'TOR KKP Hub Lamongan & Subang final diserahkan ke TVV', 'TOR final (PDF bertanda tangan) terkirim ke TVV dan diterima', rina, m);
  perform pg_temp.tg(201, 's12', 'Draft TOR KKP Hub Lamongan', rina, hi - 16, hi - 12, 101);
  perform pg_temp.putus(101, 'dibawa', 'Draft Lamongan selesai; Subang menunggu data lahan', m);
  perform pg_temp.tutup(201, 'Draft TOR Lamongan selesai, dikirim ke Manager untuk review', hi - 12, true, m);
  perform pg_temp.tgt(102, 's12', mi - 7, 'TOR KKP Hub Lamongan & Subang final diserahkan ke TVV', 'TOR final (PDF bertanda tangan) terkirim ke TVV dan diterima', rina, m, false, 101);
  perform pg_temp.tg(202, 's12', 'Kumpulkan data lahan calon Hub Subang', rina, hi - 9, hi - 5, 102);
  perform pg_temp.putus(102, 'dibawa', 'Data lahan masuk Jumat sore; review legal belum', m);
  perform pg_temp.tutup(202, 'Data lahan 3 lokasi calon hub masuk dari Pemkab Subang', hi - 5, true, m);
  perform pg_temp.tgt(103, 's12', mi, 'TOR KKP Hub Lamongan & Subang final diserahkan ke TVV', 'TOR final (PDF bertanda tangan) terkirim ke TVV dan diterima', rina, m, false, 102);
  perform pg_temp.tg(203, 's12', 'Finalisasi TOR KKP Hub Subang', rina, hi - 2, hi + 2, 103, true);
  perform pg_temp.tg(204, 's12', 'Review legal TOR KKP Hub Lamongan & Subang', hendra, hi - 1, hi + 3, 103, false, m);

  -- 1.1 minggu lalu dibawa → minggu ini (tugas open ikut pindah)
  perform pg_temp.tgt(104, 's11', mi - 7, 'Realisasi pasokan November direkonsiliasi dengan 5 PLTU', 'Berita acara rekonsiliasi 5 PLTU ditandatangani', bagus, m);
  perform pg_temp.tg(205, 's11', 'Rekonsiliasi volume PLTU Pacitan & Rembang', bagus, hi - 9, hi - 5, 104);
  perform pg_temp.tutup(205, 'BA rekonsiliasi Pacitan & Rembang ditandatangani, selisih volume 0,4%', hi - 5, true, m);
  perform pg_temp.tg(206, 's11', 'Rekonsiliasi volume PLTU Jeranjang, Ropa & Bolok', bagus, hi - 9, hi + 1, 104);
  perform pg_temp.putus(104, 'dibawa', '3 dari 5 PLTU selesai; 2 menunggu data UIW', m);
  perform pg_temp.tgt(105, 's11', mi, 'Realisasi pasokan November direkonsiliasi dengan 5 PLTU', 'Berita acara rekonsiliasi 5 PLTU ditandatangani', bagus, m, false, 104);
  update public.tugas set target_id = pg_temp.d(105) where id = pg_temp.d(206);

  -- 4.1 minggu lalu tidak tercapai; tugasnya terkendala dan lewat deadline (eskalasi)
  perform pg_temp.tgt(106, 's41', mi - 7, 'Kontrak offtake BioCNG Belawan ditandatangani', 'Kontrak bertanda tangan kedua pihak', dewi, m);
  perform pg_temp.tg(207, 's41', 'Negosiasi harga offtake BioCNG Belawan', dewi, hi - 12, hi - 5, 106, true);
  update public.tugas set kendala = 'Mitra minta harga dasar per MMBTU dinaikkan; butuh arahan VP',
         terkendala_sejak = now() - interval '9 days' where id = pg_temp.d(207);
  perform pg_temp.putus(106, 'tidak_tercapai', 'Mitra belum sepakat harga dasar; dibahas di rakor VP', m);

  -- 3.2 minggu lalu tercapai otomatis (◆ milestone)
  perform pg_temp.tgt(107, 's32', mi - 7, 'Data volume sampah TPS Gedebage terverifikasi', 'Data timbangan 30 hari diterima dari DLH Kota Bandung', bagus, m, true);
  perform pg_temp.tg(208, 's32', 'Minta data timbangan 30 hari ke DLH Kota Bandung', bagus, hi - 9, hi - 6, 107);
  perform pg_temp.tutup(208, 'Data timbangan Oktober–November diterima, rata-rata 412 ton/hari', hi - 6, true, m);

  -- 2.1 minggu lalu ditandai tercapai Manager (satu tugas masih menunggu review)
  perform pg_temp.tgt(108, 's21', mi - 7, 'Daftar 5 calon offtaker biochar beserta PIC', 'Daftar 5 perusahaan + PIC + kebutuhan volume', rina, m);
  perform pg_temp.tg(209, 's21', 'Pemetaan calon offtaker biochar sektor perkebunan', rina, hi - 9, hi - 6, 108);
  perform pg_temp.tutup(209, 'Daftar 8 perusahaan perkebunan potensial', hi - 6, true, m);
  perform pg_temp.tg(210, 's21', 'Kontak awal 5 calon offtaker biochar', rina, hi - 8, hi - 4, 108);
  perform pg_temp.tutup(210, '5 perusahaan sudah dihubungi, 3 minta sampel', hi - 1, false, m);
  perform pg_temp.putus(108, 'tercapai', '', m);

  -- 4.3 minggu lalu perlu keputusan
  perform pg_temp.tgt(109, 's43', mi - 7, 'Kesepakatan pasokan POME dengan 2 PKS di Sumatera Utara', 'Term sheet pasokan POME disetujui 2 PKS', dewi, m);
  perform pg_temp.tg(211, 's43', 'Kunjungan teknis PKS mitra di Labuhanbatu', dewi, hi - 9, hi - 4, 109);
  perform pg_temp.tg(212, 's43', 'Draf term sheet pasokan POME', dewi, hi - 9, hi - 5, 109);
  perform pg_temp.tutup(212, 'Draf term sheet v1 terkirim ke 2 PKS', hi - 2, false, m);

  -- minggu ini (berjalan)
  perform pg_temp.tgt(110, 's32', mi, 'HoA offtake RDF dengan PNRE siap paraf', 'Draft HoA final disetujui legal dan dikirim ke PNRE', bagus, m);
  perform pg_temp.tg(213, 's32', 'Susun draft HoA offtake RDF dengan PNRE', bagus, hi - 2, hi + 1, 110, true);
  perform pg_temp.tg(214, 's32', 'Review legal draft HoA PNRE', hendra, hi - 1, hi + 3, 110, false, m);
  perform pg_temp.tgt(111, 's61', mi, 'Usulan harga jual Bio-H2 ke PKC disepakati internal', 'Nota dinas usulan harga ditandatangani VP', rina, m);
  perform pg_temp.tg(215, 's61', 'Hitung harga keekonomian Bio-H2 (Rp/kg, franco PKC)', rina, hi - 2, hi, 111, true);
  perform pg_temp.tutup(215, 'Harga keekonomian dihitung untuk 3 skenario kapasitas; asumsi kurs dicantumkan', hi, true, m);
  perform pg_temp.tg(216, 's61', 'Draft nota dinas usulan harga Bio-H2', rina, hi, hi + 3, 111);
  perform pg_temp.tgt(112, 's51', mi, '10 PLTD kandidat dengan konsumsi BBM terverifikasi', 'Tabel 10 PLTD + konsumsi BBM 12 bulan dari UIW', dewi, m);
  perform pg_temp.tg(217, 's51', 'Minta data konsumsi BBM PLTD ke 3 UIW', dewi, hi - 7, hi - 1, 112);
  update public.tugas set kendala = 'UIW NTT belum membalas surat; perlu dorongan Manager',
         terkendala_sejak = now() - interval '2 days' where id = pg_temp.d(217);
  perform pg_temp.tg(218, 's51', 'Seleksi 10 PLTD kandidat de-dieselization', dewi, hi, hi + 3, 112);
  perform pg_temp.tgt(113, 's15', mi, 'Data 5 calon pembeli biomassa non-PLN terkumpul', 'Daftar 5 pembeli + volume + harga FOB', bagus, m);
  perform pg_temp.tg(219, 's15', 'Rekap 5 calon pembeli non-PLN (volume & harga FOB)', bagus, hi - 2, hi, 113);
  perform pg_temp.tutup(219, 'Rekap 5 pembeli lengkap dengan volume dan indikasi harga FOB', hi, true, m);
  perform pg_temp.tgt(114, 's22', mi, 'Model keuangan biochar versi 1 (IRR, NPV) selesai', 'Model Excel v1 dengan 3 skenario harga diterima Manager', hendra, m);
  perform pg_temp.tg(220, 's22', 'Kumpulkan asumsi CAPEX & OPEX pirolisis', hendra, hi - 2, hi - 1, 114);
  perform pg_temp.tutup(220, 'Asumsi CAPEX/OPEX dari 2 penyedia teknologi terkumpul', hi - 1, true, m);
  perform pg_temp.tg(221, 's22', 'Susun model keuangan biochar v1', hendra, hi - 1, hi + 2, 114, true);
  perform pg_temp.tgt(115, 's63', mi, 'Data feedstock biomassa Jambi untuk gasifikasi terkumpul', 'Data potensi cangkang & pelepah sawit per kecamatan', dewi, m);
  perform pg_temp.tg(222, 's63', 'Survei ketersediaan cangkang & pelepah sawit di Muaro Jambi', dewi, hi - 1, hi + 2, 115);

  -- rencana minggu depan dan milestone ◆
  perform pg_temp.tgt(116, 's34', mi + 7, 'TOR FS RDF Plant ke-1 final', 'TOR disetujui Manager dan dikirim ke pengadaan', bagus, m);
  perform pg_temp.tg(223, 's34', 'Draft TOR FS RDF Plant ke-1', bagus, mi + 7, mi + 11, 116);
  perform pg_temp.tgt(117, 's33', mi + 7, 'MoU kemitraan pengolahan sampah dengan Pemkot Bandung siap tanda tangan', 'Draft MoU disetujui Pemkot dan legal', rina, m, true);
  perform pg_temp.tgt(118, 's23', mi + 14, 'Mitra pirolisis pilot biochar terpilih', 'Berita acara pemilihan mitra ditandatangani', dewi, m, true);
  perform pg_temp.tgt(119, 's52', mi + 42, 'Kontrak pasokan bioenergi PLTD unit-1 ditandatangani', 'Kontrak pasokan bertanda tangan', dewi, m, true);

  -- tugas di luar target, riwayat, dan program diam
  perform pg_temp.tg(224, 's74', 'Notulen rakor mingguan pasokan', rina, hi - 2, hi + 2);
  perform pg_temp.tg(225, 's73', 'Rekap harga cangkang sawit bulanan (Rp/ton franco PLTU)', bagus, hi - 1, hi + 5);
  perform pg_temp.tg(232, 's71', 'Finalisasi usulan RKAP 2027 Bidang SPB Bio', m, hi - 3, hi + 2, null, true);
  perform pg_temp.tg(226, 's14', 'Pemetaan lokasi stockpile Jawa Timur', dewi, hi - 30, hi + 10, null, false, null, now() - interval '20 days');
  perform pg_temp.tg(227, 's74', 'Draft nota dinas laporan realisasi cofiring November', hendra, hi - 6, hi - 3);
  perform pg_temp.tutup(227, 'Nota dinas terkirim ke VP', hi - 3, true, m);
  perform pg_temp.tg(229, 's73', 'Kajian regulasi Permen ESDM terkait cofiring biomassa', hendra, hi - 20, hi - 12);
  perform pg_temp.tutup(229, 'Ringkasan kajian 4 halaman; 2 pasal perlu konfirmasi ke Ditjen Gatrik', hi - 10, true, m);
  perform pg_temp.tg(230, 's11', 'Rekap realisasi cofiring Oktober per PLTU', bagus, hi - 26, hi - 21);
  perform pg_temp.tutup(230, 'Rekap 43 PLTU selesai', hi - 21, true, m);
  perform pg_temp.tg(231, 's35', 'Koordinasi jadwal uji bakar RDF di PLTU', bagus, hi - 10, hi - 6);
  perform pg_temp.tutup(231, 'Jadwal uji bakar ditunda unit pembangkit ke Januari', hi - 6, true, m, 'tidak_bisa');

  -- arahan (VP, Direksi, rakor) + tugas dari arahan
  insert into public.arahan (id, portofolio_id, sumber, teks, tanggal, dicatat_oleh, dibuat_pada) values
    (pg_temp.d(451), 'g3', 'vp', 'Percepat finalisasi HoA RDF dengan PNRE sebelum akhir Desember.', hi - 2, vp, now() - interval '2 days'),
    (pg_temp.d(452), 'g6', 'direksi', 'Siapkan bahan paparan Bio-H2 untuk rapat Direksi bulan ini.', hi - 3, m, now() - interval '3 days');
  insert into public.arahan (id, portofolio_id, sumber, teks, tanggal, dicatat_oleh, selesai, selesai_oleh, selesai_pada, dibuat_pada) values
    (pg_temp.d(453), 'g1', 'rakor', 'Evaluasi realisasi cofiring Q4 per PLTU dan siapkan usulan perbaikan pasokan.', hi - 9, m, true, m, now() - interval '4 days', now() - interval '9 days');
  perform pg_temp.tg(228, 's61', 'Siapkan bahan paparan Bio-H2 untuk rapat Direksi', rina, hi - 2, hi + 4, null, true, m);
  update public.tugas set dari_arahan_id = pg_temp.d(452) where id = pg_temp.d(228);

  -- permintaan pengalihan PIC menunggu keputusan Manager
  insert into public.permintaan (id, jenis, tugas_id, diajukan_oleh, dari_pic, ke_pic, alasan, diajukan_pada)
  values (pg_temp.d(501), 'pic', pg_temp.d(214), hendra, hendra, bagus, 'Beban kerja penuh dengan model keuangan biochar sampai pertengahan Desember', now() - interval '5 hours');

  -- pesan VP ke tim + balasan
  insert into public.pesan (id, pengirim_id, teks, dibuat_pada)
  values (pg_temp.d(471), vp, 'Mohon progres BioCNG Belawan dan HoA PNRE disiapkan untuk rakor Jumat.', now() - interval '1 day');
  insert into public.pesan_penerima (pesan_id, pengguna_id, dibaca_pada) values
    (pg_temp.d(471), m, now() - interval '20 hours'), (pg_temp.d(471), dewi, now() - interval '18 hours'),
    (pg_temp.d(471), bagus, null);
  insert into public.pesan_balasan (id, pesan_id, penulis_id, teks, dibuat_pada)
  values (pg_temp.d(491), pg_temp.d(471), dewi, 'Siap Bu, ringkasan negosiasi harga Belawan saya kirim Kamis.', now() - interval '17 hours');

  -- ===== agenda =====
  select id into r1 from public.ruangan where aktif order by lantai, urut, nama limit 1;
  select id into r2 from public.ruangan where aktif order by lantai, urut, nama offset 1 limit 1;
  insert into public.agenda (id, judul, tanggal, jam_mulai, jam_selesai, tempat, dibuat_oleh, bentuk, lokasi, mitra, tautan_rapat,
                             minta_ruang, ruang_nama, minta_konsumsi, konsumsi_jumlah, konsumsi_jenis, layanan_status, layanan_oleh,
                             layanan_pada, konsumsi_siap, dibuat_pada) values
    (pg_temp.d(401), 'Rakor mingguan Bidang SPB Bio', mi, '09:00', '10:30', '', m, 'offline', 'kantor', '', '',
     true, coalesce((select nama from public.ruangan where id = r1), ''), true, 8, 'Snack', 'siap', lay, now() - interval '3 days', true, now() - interval '5 days'),
    (pg_temp.d(402), 'Rapat koordinasi HoA offtake RDF dengan PNRE', hi + 1, '10:00', '11:30', '', bagus, 'hybrid', 'kantor', 'PT PNRE',
     'https://teams.microsoft.com/l/meetup-join/demo-dashboard-spb', true, coalesce((select nama from public.ruangan where id = r2), ''),
     true, 10, 'Snack', 'siap', lay, now() - interval '1 day', true, now() - interval '2 days'),
    (pg_temp.d(403), 'Kunjungan lapangan TPS Gedebage', hi + 2, '08:00', '12:00', 'TPS Gedebage, Kota Bandung', bagus, 'offline', 'luar',
     'DLH Kota Bandung', '', false, '', false, 0, '', null, null, null, false, now() - interval '2 days'),
    (pg_temp.d(404), 'Paparan Bio-H2 ke Direksi (gladi)', mi + 4, '13:30', '15:00', '', rina, 'offline', 'kantor', '', '',
     true, '', true, 15, 'Snack + kopi', 'diajukan', null, null, false, now() - interval '3 hours'),
    (pg_temp.d(405), 'Rapat teknis gasifikasi biomassa Sei Gelam', hi + 1, '14:00', '15:00', '', dewi, 'online', 'kantor',
     'Konsultan gasifikasi', 'https://teams.microsoft.com/l/meetup-join/demo-sei-gelam', false, '', false, 0, '', null, null, null, false, now() - interval '1 day'),
    (pg_temp.d(406), 'Review model keuangan biochar', hi, '15:30', '16:30', 'Ruang kerja Bidang SPB Bio', hendra, 'offline', 'kantor', '', '',
     false, '', false, 0, '', null, null, null, false, now() - interval '1 day'),
    (pg_temp.d(407), 'Rakor mingguan Bidang SPB Bio', mi + 7, '09:00', '10:30', '', m, 'offline', 'kantor', '', '',
     true, '', true, 8, 'Snack', 'diproses', lay, now() - interval '2 hours', false, now() - interval '1 day'),
    (pg_temp.d(408), 'Negosiasi harga BioCNG Belawan dengan mitra', mi + 9, '10:00', '12:00', '', dewi, 'online', 'kantor',
     'Mitra BioCNG Belawan', 'https://teams.microsoft.com/l/meetup-join/demo-belawan', false, '', false, 0, '', null, null, null, false, now() - interval '1 day');
  insert into public.agenda_peserta (agenda_id, pengguna_id)
  select pg_temp.d(a), u from (values
    (401, m), (401, rina), (401, bagus), (401, dewi), (401, hendra), (401, vp),
    (402, m), (402, bagus), (402, hendra), (403, bagus), (403, rina),
    (404, rina), (404, m), (404, vp), (405, dewi), (405, m), (406, hendra), (406, m), (406, rina),
    (407, m), (407, rina), (407, bagus), (407, dewi), (407, hendra), (407, vp), (408, dewi), (408, m)) x(a, u);
  insert into public.agenda_ruangan (agenda_id, ruangan_id)
  select pg_temp.d(a), r from (values (401, r1), (402, r2)) x(a, r) where r is not null;
end $$;

select 'Data demo terisi' as hasil,
  (select count(*) from public.pengguna where username like 'demo.%') akun,
  (select count(*) from public.target_mingguan where id::text like 'de300000-0000-4000-8000-%') target,
  (select count(*) from public.tugas where id::text like 'de300000-0000-4000-8000-%') tugas,
  (select count(*) from public.agenda where id::text like 'de300000-0000-4000-8000-%') agenda;
