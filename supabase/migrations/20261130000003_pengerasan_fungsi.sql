-- Pengerasan sesuai Supabase Security Advisor (30/11/2026)
-- Catatan peringatan yang sengaja dibiarkan:
--  * email_login bisa dipanggil anon: memang diperlukan untuk login dengan username.
--  * fungsi bantu hak akses (peran_saya, adalah_manager, boleh_*) bisa dipanggil pengguna login:
--    dipakai oleh aturan RLS dan hanya mengembalikan informasi tentang pemanggil sendiri.
alter function public.set_diubah_pada() set search_path = '';
alter function public.tolak_hapus() set search_path = '';
-- fungsi trigger tidak perlu bisa dipanggil lewat API
revoke execute on function public.buat_profil_pengguna(), public.jaga_pengguna(), public.jaga_tugas(),
  public.lepas_dependensi_batal(), public.nomor_tugas(), public.set_diubah_pada(), public.tolak_hapus()
  from authenticated, anon, public;
