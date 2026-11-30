-- =====================================================================
-- Bootstrap Super Admin pertama (jalankan SEKALI, setelah skema + seed)
--
-- Login dashboard memakai USERNAME + password. Supabase tetap butuh alamat email,
-- jadi buat akun dengan alamat internal:  <username>@plnepi.co.id
-- (alamat ini tidak dipakai mengirim email; bagian sebelum @ otomatis menjadi username).
--
-- 1) Supabase Dashboard → Authentication → Users → Add user → Create new user
--    Email: mis. akhmad.kunio@plnepi.co.id · Password: bebas · centang "Auto Confirm User".
-- 2) Ganti nilai di bawah, lalu jalankan di SQL Editor.
-- Akun berikutnya (anggota tim, Super Admin lain) dibuat dari dashboard: Pengaturan → Pengguna.
-- Akun-akun itu otomatis memakai domain yang sama dengan Super Admin pembuatnya.
-- =====================================================================
update public.pengguna set
  nama                 = 'Akhmad Kunio',
  jabatan              = 'Manager Renstra Bio',
  peran                = 'superadmin',
  penerima_eskalasi    = true,                       -- true = Manager (menyetujui pengecualian, menerima eskalasi)
  aktif                = true,
  wajib_ganti_password = false
where username = 'akhmad.kunio';                     -- = bagian sebelum @ pada email langkah 1

select username, nama, peran, penerima_eskalasi, aktif from public.pengguna;
