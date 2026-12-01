-- =====================================================================
-- Dashboard SPB · hapus tugas yang sudah ditutup (01/12/2026)
-- Untuk membersihkan tugas uji coba. Hanya Super Admin (termasuk Manager), hanya tugas closed,
-- alasan wajib. Penghapusan dicatat di log_aktivitas karena riwayat tugas ikut terhapus.
-- Hapus lewat tabel langsung tetap ditolak (trigger trg_tolak_hapus_tugas + tanpa hak DELETE).
-- =====================================================================
create or replace function public.hapus_tugas(p_id uuid, p_alasan text, p_sumber text default 'web')
returns boolean
language plpgsql security definer set search_path = public as $$
declare
  t public.tugas;
  kode text;
begin
  if auth.uid() is null or not public.aktif_saya() then raise exception 'Akun tidak aktif'; end if;
  if not public.adalah_superadmin() then raise exception 'Hanya Manager atau Super Admin yang bisa menghapus tugas'; end if;
  if p_sumber is null or p_sumber not in ('web','wa','sistem') then raise exception 'Sumber harus web, wa, atau sistem'; end if;
  if coalesce(trim(p_alasan), '') = '' then raise exception 'Alasan menghapus wajib diisi'; end if;
  select * into t from public.tugas where id = p_id for update;
  if not found then raise exception 'Tugas tidak ditemukan'; end if;
  if t.keadaan <> 'closed' then raise exception 'Hanya tugas yang sudah ditutup yang bisa dihapus'; end if;
  select pr.kode || '-' || t.no into kode from public.program pr where pr.id = t.program_id;
  insert into public.log_aktivitas (pengguna_id, aksi, judul, sumber)
  values (auth.uid(),
          'menghapus tugas ' || kode || ' (PIC ' || coalesce((select nama from public.pengguna where id = t.pic_id), '-') ||
            ', ' || case when t.hasil_tutup = 'tidak_bisa' then 'tidak bisa' else 'selesai' end || ') · alasan: ' || trim(p_alasan),
          left(t.judul, 160), p_sumber::public.sumber_data);
  -- permintaan tidak ber-cascade; riwayat, riwayat tenggat, checklist, komentar, dan tanda dilihat ikut terhapus (cascade)
  delete from public.permintaan where tugas_id = p_id;
  delete from public.tugas where id = p_id;
  return true;
end $$;
comment on function public.hapus_tugas is 'Hapus tugas yang sudah ditutup (Super Admin/Manager, alasan wajib, dicatat di log_aktivitas).';
revoke execute on function public.hapus_tugas(uuid, text, text) from anon, public;
grant execute on function public.hapus_tugas(uuid, text, text) to authenticated;
