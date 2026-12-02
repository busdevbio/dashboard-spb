-- Dashboard SPB · BERSIHKAN DATA DEMO — kebalikan scripts/demo/isi.sql. Aman dijalankan berulang.
-- Menghapus:
--   1) semua baris ber-id de300000-0000-4000-8000-… (akun, target, tugas, agenda, arahan, pesan, permintaan);
--   2) data yang dibuat SELAMA demo dan menyangkut data demo: tugas/target dengan PIC/pembuat akun demo atau tertaut
--      ke target demo, target yang dibawa dari target demo, agenda/arahan/pesan buatan akun demo, permintaan atas
--      tugas demo, log aktivitas akun demo atau berjudul data demo, dan penanda "tunda" Kotak masuk untuk data demo.
-- Data nyata yang tidak menyangkut data demo tidak disentuh. Bila masih ada sisa, seluruh skrip dibatalkan.

do $$
declare
  pre constant text := 'de300000-0000-4000-8000-%';
  n_akun int; n_target int; n_tugas int; n_agenda int;
begin
  create temp table _u on commit drop as
    select id from public.pengguna where id::text like pre or username like 'demo.%';

  -- target demo + turunannya (dibawa dari target demo), termasuk yang dibuat selama demo
  create temp table _g on commit drop as
    with recursive g as (
      select id from public.target_mingguan
      where id::text like pre or pic_id in (select id from _u) or dibuat_oleh in (select id from _u)
         or diubah_oleh in (select id from _u) or dievaluasi_oleh in (select id from _u)
      union
      select t.id from public.target_mingguan t join g on t.asal_id = g.id
    ) select id from g;

  create temp table _t on commit drop as
    select id from public.tugas
    where id::text like pre or target_id in (select id from _g)
       or pic_id in (select id from _u) or dibuat_oleh in (select id from _u) or diubah_oleh in (select id from _u)
       or ditugaskan_oleh in (select id from _u) or ditutup_oleh in (select id from _u) or direview_oleh in (select id from _u)
       or revisi_oleh in (select id from _u) or dibatalkan_oleh in (select id from _u) or judul_diubah_oleh in (select id from _u)
       or durasi_oleh in (select id from _u);

  create temp table _a on commit drop as
    select id from public.agenda where id::text like pre or dibuat_oleh in (select id from _u) or layanan_oleh in (select id from _u);
  create temp table _r on commit drop as
    select id from public.arahan where id::text like pre or dicatat_oleh in (select id from _u) or selesai_oleh in (select id from _u);
  create temp table _p on commit drop as
    select id from public.pesan where id::text like pre or pengirim_id in (select id from _u);

  -- judul untuk membersihkan log aktivitas yang menyebut data demo
  create temp table _judul on commit drop as
    select judul j from public.tugas where id in (select id from _t)
    union select sasaran from public.target_mingguan where id in (select id from _g)
    union select judul from public.agenda where id in (select id from _a)
    union select left(teks, 160) from public.arahan where id in (select id from _r);
  create temp table _ids on commit drop as
    select id::text i from _u union all select id::text from _g union all select id::text from _t
    union all select id::text from _a union all select id::text from _r union all select id::text from _p;

  select count(*) into n_akun from _u; select count(*) into n_target from _g;
  select count(*) into n_tugas from _t; select count(*) into n_agenda from _a;

  -- 1) permintaan & tugas (riwayat, riwayat tenggat, checklist, komentar, dilihat ikut terhapus lewat cascade)
  delete from public.permintaan where id::text like pre or tugas_id in (select id from _t)
    or diajukan_oleh in (select id from _u) or dari_pic in (select id from _u) or ke_pic in (select id from _u)
    or diputus_oleh in (select id from _u);
  update public.tugas set dari_arahan_id = null where dari_arahan_id in (select id from _r) and id not in (select id from _t);
  delete from public.tugas where id in (select id from _t);
  delete from public.tugas_riwayat where oleh in (select id from _u);
  delete from public.tugas_riwayat_tenggat where oleh in (select id from _u) or disetujui_oleh in (select id from _u);
  delete from public.tugas_komentar where penulis_id in (select id from _u);

  -- 2) target: penjaga hapus (target yang sudah diputuskan tidak bisa dihapus) dilewati hanya untuk target demo
  alter table public.target_mingguan disable trigger trg_jaga_hapus_target;
  delete from public.target_mingguan where id in (select id from _g);
  alter table public.target_mingguan enable trigger trg_jaga_hapus_target;
  delete from public.target_riwayat where oleh in (select id from _u);

  -- 3) agenda, arahan, pesan
  delete from public.agenda where id in (select id from _a);
  delete from public.arahan where id in (select id from _r);
  delete from public.pesan_balasan where id::text like pre or penulis_id in (select id from _u);
  delete from public.pesan where id in (select id from _p);

  -- 4) log aktivitas & penanda tunda Kotak masuk
  delete from public.log_aktivitas where pengguna_id in (select id from _u) or judul in (select j from _judul);
  update public.preferensi_pengguna p
  set tunda = coalesce((select jsonb_object_agg(k, v) from jsonb_each(p.tunda) e(k, v)
                        where not exists (select 1 from _ids where position(i in e.k) > 0)), '{}'::jsonb)
  where exists (select 1 from jsonb_object_keys(p.tunda) k, _ids where position(i in k) > 0);

  -- 5) akun demo (pengguna, peserta agenda, penerima pesan, preferensi ikut terhapus lewat cascade)
  update public.portofolio set pj_id = null where pj_id in (select id from _u);
  update public.program set pj_id = null where pj_id in (select id from _u);
  delete from auth.identities where user_id in (select id from _u);
  delete from auth.users where id in (select id from _u);

  -- periksa: tidak boleh ada sisa
  if exists (select 1 from public.pengguna where id::text like pre or username like 'demo.%')
     or exists (select 1 from public.target_mingguan where id::text like pre)
     or exists (select 1 from public.tugas where id::text like pre)
     or exists (select 1 from public.agenda where id::text like pre)
     or exists (select 1 from public.arahan where id::text like pre)
     or exists (select 1 from public.pesan where id::text like pre)
     or exists (select 1 from auth.users where id::text like pre) then
    raise exception 'Masih ada sisa data demo; pembersihan dibatalkan.';
  end if;
  raise notice 'Data demo dibersihkan: % akun, % target, % tugas, % agenda.', n_akun, n_target, n_tugas, n_agenda;
end $$;

select 'Data demo bersih' as hasil,
  (select count(*) from public.pengguna) pengguna, (select count(*) from public.target_mingguan) target,
  (select count(*) from public.tugas) tugas, (select count(*) from public.agenda) agenda;
