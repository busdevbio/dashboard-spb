-- =====================================================================
-- Dashboard SPB · catatan wajib saat menutup tugas (01/12/2026)
-- Sebelumnya catatan hanya wajib bila hasil "tidak_bisa". Kini wajib untuk semua hasil
-- (selesai maupun tidak bisa), agar hasil tugas selalu tercatat. Berlaku untuk semua role.
-- Tugas lama yang sudah ditutup tanpa catatan tidak diubah dan tetap bisa dinilai,
-- karena aturan hanya diperiksa saat tugas berpindah dari open ke closed.
-- =====================================================================

-- 1) RPC tutup_tugas: catatan wajib untuk selesai dan tidak_bisa
create or replace function public.tutup_tugas(p_id uuid, p_hasil text, p_catatan text default '', p_tautan text default '',
                                              p_sumber text default 'web')
returns public.v_tugas language plpgsql set search_path = public as $$
declare t public.tugas; ok boolean;
begin
  perform public._rpc_mulai(p_sumber);
  if p_hasil is null or p_hasil not in ('selesai','tidak_bisa') then raise exception 'Hasil harus selesai atau tidak_bisa'; end if;
  if coalesce(trim(p_catatan), '') = '' then
    raise exception '%', case when p_hasil = 'tidak_bisa'
      then 'Catatan (alasan) wajib diisi bila tugas tidak bisa diselesaikan'
      else 'Catatan (hasil) wajib diisi saat menutup tugas' end;
  end if;
  perform public._cek_tautan(p_tautan);
  t := public._ambil_tugas(p_id);
  if t.keadaan = 'closed' then raise exception 'Tugas sudah ditutup'; end if;
  update public.tugas set keadaan = 'closed', hasil_tutup = p_hasil,
    catatan_tutup = trim(p_catatan), tautan_tutup = coalesce(trim(p_tautan), '')
  where id = p_id returning true into ok;
  if ok is null then raise exception 'Anda tidak berhak menutup tugas ini'; end if;
  return public._hasil_v(p_id);
end $$;
comment on function public.tutup_tugas is 'Tutup tugas: selesai / tidak_bisa (catatan wajib untuk keduanya). Review otomatis menunggu.';

-- 2) Penjaga di tabel (juga untuk tulis tabel langsung). Nama trigger diawali "trg_w" agar
--    berjalan SETELAH trg_jaga_tugas (urutan alfabet), yang mengisi catatan_tutup dari kolom lama.
create or replace function public.wajib_catatan_tutup() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.keadaan = 'closed' and (tg_op = 'INSERT' or old.keadaan = 'open')
     and coalesce(trim(new.catatan_tutup), '') = '' then
    raise exception 'Catatan wajib diisi saat menutup tugas';
  end if;
  return new;
end $$;
create trigger trg_wajib_catatan_tutup before insert or update on public.tugas
  for each row execute function public.wajib_catatan_tutup();

comment on column public.tugas.catatan_tutup is 'Catatan saat ditutup (hasil atau alasan); wajib untuk semua hasil sejak 01/12/2026.';
