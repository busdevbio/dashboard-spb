-- =====================================================================
-- Bootstrap Super Admin pertama (jalankan SEKALI, setelah skema + seed)
-- 1) Supabase Dashboard → Authentication → Users → Add user → Create new user
--    isi email + password, centang "Auto Confirm User".
-- 2) Ganti nilai di bawah, lalu jalankan di SQL Editor.
-- Akun Super Admin lain dan semua anggota tim dibuat dari dashboard (menu Pengguna).
-- =====================================================================
update public.pengguna set
  username             = 'akhmad.kunio',             -- huruf kecil, angka, titik
  nama                 = 'Akhmad Kunio',
  jabatan              = 'Manager Renstra Bio',
  peran                = 'superadmin',
  penerima_eskalasi    = true,                       -- true = Manager (menyetujui pengecualian, menerima eskalasi)
  aktif                = true,
  wajib_ganti_password = false
where email = 'GANTI-DENGAN-EMAIL@plnepi.co.id';

select username, nama, peran, penerima_eskalasi, aktif from public.pengguna;
