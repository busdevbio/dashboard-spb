-- =====================================================================
-- Dashboard SPB · penyederhanaan tugas (docs/spec-penyederhanaan-tugas.md §1, §5, §7, §11)
-- Langkah 2 (database), 01/12/2026.
--
-- Isi:
--  A. kolom & tabel baru (tidak ada yang di-drop)
--  B. migrasi data sesuai tabel §1 (jumlah tugas sebelum = sesudah)
--  C. trigger penjaga tugas: aturan baru + sinkron dua arah dengan kolom lama
--     (tampilan lama masih memakai kolom `status` sampai langkah 3)
--  D. riwayat perubahan tugas (hanya tambah, ditulis trigger, mencatat sumber web/wa/sistem)
--  E. fungsi RPC untuk web & bot WA
--  F. view v_tugas (kode, status open/closed, kolom Kanban, eskalasi)
--
-- Pemetaan nama kolom spec → database:
--   status            → keadaan ('open'/'closed')   (kolom `status` lama tetap ada untuk tampilan lama)
--   hasil             → hasil_tutup ('selesai'/'tidak_bisa')  (`hasil` lama = teks deliverable)
--   prioritas (ya/tidak) → prioritas = 'tinggi' (ya) / 'sedang' (tidak); di v_tugas berupa boolean
--   kendala_sejak     → terkendala_sejak (lama)
--   pemberi           → dibuat_oleh (lama)
-- =====================================================================

-- =====================================================================
-- A. KOLOM, TABEL, FUNGSI BANTU
-- =====================================================================
alter table public.tugas
  add column keadaan        text not null default 'open' check (keadaan in ('open','closed')),
  add column hasil_tutup    text check (hasil_tutup in ('selesai','tidak_bisa')),
  add column catatan_tutup  text not null default '',
  add column tautan_tutup   text not null default '' check (tautan_tutup = '' or tautan_tutup ~* '^https://\S+$'),
  add column ditutup_pada   timestamptz,
  add column ditutup_oleh   uuid references public.pengguna(id),
  add column review         text check (review in ('menunggu','ok')),
  add column review_catatan text not null default '';
comment on column public.tugas.keadaan is 'Status tugas: open / closed. Menggantikan kolom status lama.';
comment on column public.tugas.hasil_tutup is 'Diisi saat ditutup: selesai / tidak_bisa.';
comment on column public.tugas.catatan_tutup is 'Catatan saat ditutup; wajib bila tidak_bisa.';
comment on column public.tugas.tautan_tutup is 'Link (https) saat ditutup, opsional.';
comment on column public.tugas.review is 'Penilaian Manager: menunggu (otomatis saat ditutup) / ok. Null saat open.';
comment on column public.tugas.review_catatan is 'Catatan review Manager; wajib bila dikembalikan (↩ Belum oke).';
comment on column public.tugas.status is 'LAMA (dipakai tampilan lama sampai langkah 3). Diturunkan otomatis dari keadaan/review/kendala.';

alter table public.tugas_riwayat_tenggat add column sumber public.sumber_data not null default 'web';
alter table public.permintaan add column catatan_putus text not null default '';
comment on column public.permintaan.catatan_putus is 'Keterangan keputusan (mis. ditutup otomatis oleh sistem).';

create table public.tugas_riwayat (
  id        uuid primary key default gen_random_uuid(),
  tugas_id  uuid not null references public.tugas(id) on delete cascade,
  aksi      text not null,
  rincian   jsonb not null default '{}'::jsonb,   -- {kolom: [lama, baru]}
  oleh      uuid references public.pengguna(id),
  sumber    public.sumber_data not null default 'web',
  pada      timestamptz not null default now()
);
create index tugas_riwayat_tugas on public.tugas_riwayat(tugas_id, pada);
comment on table public.tugas_riwayat is 'Riwayat semua perubahan tugas; ditulis trigger, hanya bisa ditambah.';

-- "hari ini" = tanggal Asia/Jakarta
create or replace function public.hari_ini() returns date
language sql stable set search_path = '' as $$ select (now() at time zone 'Asia/Jakarta')::date $$;

-- jumlah hari kerja (Senin–Jumat) setelah a sampai dengan b. Belum memperhitungkan libur nasional.
create or replace function public.hari_kerja_antara(a date, b date) returns int
language sql immutable set search_path = '' as $$
  select count(*)::int from generate_series(a + 1, b, interval '1 day') d where extract(isodow from d) < 6 $$;

-- apakah pengguna p adalah Manager (logika sama dengan adalah_manager())
create or replace function public.adalah_manager_id(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.pengguna x where x.id = p and x.aktif and x.peran = 'superadmin'
    and (x.penerima_eskalasi or not exists (select 1 from public.pengguna q where q.aktif and q.peran = 'superadmin' and q.penerima_eskalasi))) $$;

-- =====================================================================
-- B. MIGRASI DATA (trigger lama tidak memeriksa apa pun saat auth.uid() kosong)
-- =====================================================================
do $$
declare n0 int; n1 int;
begin
  select count(*) into n0 from public.tugas;

  -- catatan: "Terkait: …" di awal, alasan terlambat (kendala tugas yang tidak terkendala), checklist di akhir
  update public.tugas t set catatan = concat_ws(E'\n',
      case when trim(t.terkait) <> '' then 'Terkait: ' || trim(t.terkait) end,
      nullif(t.catatan, ''),
      case when t.status in ('todo','run') and trim(t.kendala) <> '' then
        'Alasan terlambat: ' || trim(t.kendala) || case when trim(t.dukungan) <> '' then ' · Butuh: ' || trim(t.dukungan) else '' end end,
      (select string_agg(case when c.selesai then '- [x] ' else '- [ ] ' end || c.teks, E'\n' order by c.urut)
         from public.tugas_checklist c where c.tugas_id = t.id))
  where trim(t.terkait) <> '' or exists (select 1 from public.tugas_checklist c where c.tugas_id = t.id)
     or (t.status in ('todo','run') and trim(t.kendala) <> '');

  -- Belum dimulai / On progress → open, tanpa kendala
  update public.tugas set keadaan = 'open', kendala = '', dukungan = '', terkendala_sejak = null
  where status in ('todo','run');

  -- Terkendala → open + kendala (+ " · Butuh: " dukungan) + sejak
  update public.tugas set keadaan = 'open',
    kendala = coalesce(nullif(trim(kendala), ''), 'Terkendala') || case when trim(dukungan) <> '' then ' · Butuh: ' || trim(dukungan) else '' end,
    dukungan = '',
    terkendala_sejak = coalesce(terkendala_sejak, diubah_pada)
  where status = 'block';

  -- Menunggu review → closed + selesai + menunggu
  update public.tugas set keadaan = 'closed', hasil_tutup = 'selesai', review = 'menunggu',
    catatan_tutup = concat_ws(E'\n', nullif(trim(hasil), ''), nullif(trim(kesimpulan), '')),
    tautan_tutup = tautan,
    ditutup_pada = coalesce(diajukan_pada, diubah_pada), ditutup_oleh = coalesce(pic_id, diubah_oleh)
  where status = 'review';

  -- Selesai → closed + selesai + ok
  update public.tugas set keadaan = 'closed', hasil_tutup = 'selesai', review = 'ok',
    catatan_tutup = concat_ws(E'\n', nullif(trim(hasil), ''), nullif(trim(kesimpulan), '')),
    tautan_tutup = tautan,
    ditutup_pada = coalesce(diajukan_pada, selesai_pada, diubah_pada), ditutup_oleh = coalesce(pic_id, diubah_oleh),
    direview_pada = coalesce(direview_pada, selesai_pada, diubah_pada)
  where status = 'done';

  -- Dibatalkan → closed + tidak_bisa + ok (alasan → catatan_tutup)
  update public.tugas set keadaan = 'closed', hasil_tutup = 'tidak_bisa', review = 'ok',
    catatan_tutup = alasan_batal,
    ditutup_pada = coalesce(dibatalkan_pada, diubah_pada), ditutup_oleh = coalesce(dibatalkan_oleh, diubah_oleh),
    direview_oleh = coalesce(direview_oleh, dibatalkan_oleh), direview_pada = coalesce(direview_pada, dibatalkan_pada, diubah_pada)
  where status = 'batal';

  -- persetujuan durasi yang menunggu dianggap disetujui; tugas diberikan yang belum diterima dianggap diterima
  update public.tugas set durasi_status = 'disetujui', durasi_pada = now() where durasi_status = 'menunggu';
  update public.tugas set diterima_pada = now() where ditugaskan_oleh is not null and diterima_pada is null;

  -- permintaan perpanjangan/pembatalan yang menunggu ditutup otomatis (pengalihan PIC tetap)
  update public.permintaan set status = 'ditolak', diputus_pada = now(), sumber = 'sistem',
    catatan_putus = 'dihapus oleh penyederhanaan 01/12/2026'
  where status = 'menunggu' and jenis in ('perpanjangan','batal');

  select count(*) into n1 from public.tugas;
  if n0 <> n1 then raise exception 'Jumlah tugas berubah saat migrasi: % → %', n0, n1; end if;
  raise notice 'Migrasi penyederhanaan tugas: % tugas', n1;
end $$;

alter table public.tugas
  add constraint tugas_tutup_konsisten check (
    (keadaan = 'open' and hasil_tutup is null and review is null) or
    (keadaan = 'closed' and hasil_tutup is not null and review is not null)),
  add constraint tugas_tidak_bisa_alasan check (hasil_tutup is distinct from 'tidak_bisa' or length(trim(catatan_tutup)) > 0);
create index tugas_keadaan on public.tugas(keadaan, review);

-- =====================================================================
-- C. TRIGGER PENJAGA TUGAS (menggantikan versi skema awal)
-- =====================================================================
create or replace function public.jaga_tugas() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  saya    uuid := auth.uid();
  r       public.peran := public.peran_saya();
  mgr     boolean := public.adalah_manager();
  hi      date := public.hari_ini();
  lama    boolean := false;  -- perubahan datang dari tampilan lama (kolom status)
  ok_lama boolean := false;  -- tampilan lama: Manager menandai selesai/batal = sudah oke
  tutup   boolean;
  buka    boolean;
begin
  -- 1) sinkron lama → baru (tampilan lama hanya mengubah kolom status)
  if tg_op = 'UPDATE' and new.status is distinct from old.status
     and (new.keadaan, new.hasil_tutup, new.review) is not distinct from (old.keadaan, old.hasil_tutup, old.review) then
    lama := true;
  elsif tg_op = 'INSERT' and new.keadaan = 'open' and new.status in ('review','done','batal') then
    lama := true;
  end if;
  if lama then
    if new.status in ('todo','run','block') then
      if new.keadaan = 'closed' then
        new.keadaan := 'open';
        if coalesce(trim(new.revisi_teks), '') <> '' then new.review_catatan := new.revisi_teks; end if;
      end if;
    elsif new.status in ('review','done') then
      if new.keadaan = 'open' then
        new.keadaan := 'closed'; new.hasil_tutup := 'selesai';
        new.catatan_tutup := concat_ws(E'\n', nullif(trim(new.hasil), ''), nullif(trim(new.kesimpulan), ''));
        new.tautan_tutup := new.tautan;
      end if;
      ok_lama := new.status = 'done' and (saya is null or mgr);
    elsif new.status = 'batal' then
      if new.keadaan = 'open' then
        new.keadaan := 'closed'; new.hasil_tutup := 'tidak_bisa';
        new.catatan_tutup := coalesce(trim(new.alasan_batal), '');
      end if;
      ok_lama := saya is null or mgr;
    end if;
  end if;

  tutup := new.keadaan = 'closed' and (tg_op = 'INSERT' or old.keadaan = 'open');
  buka  := tg_op = 'UPDATE' and old.keadaan = 'closed' and new.keadaan = 'open';

  -- 2) aturan main (service role / bot / migrasi: diperiksa di lapisannya sendiri)
  if saya is not null then
    if r is null then raise exception 'Akun tidak aktif'; end if;
    if tg_op = 'INSERT' then
      if not (mgr or r in ('pimpinan','admin','anggota')) then
        raise exception 'Role Anda tidak bisa membuat tugas';
      end if;
      if new.pic_id is not null and new.pic_id <> saya and not (mgr or r = 'pimpinan') then
        raise exception 'Penugasan ke orang lain hanya oleh Manager atau VP';
      end if;
      if new.milestone and not mgr then raise exception 'Milestone hanya bisa diisi Manager'; end if;
      if new.keadaan <> 'open' then raise exception 'Tugas baru selalu open'; end if;
      new.dibuat_oleh := saya;
      new.dibuat_pada := coalesce(new.dibuat_pada, now());
    else
      if new.dibuat_oleh is distinct from old.dibuat_oleh or new.dibuat_pada is distinct from old.dibuat_pada then
        raise exception 'Pembuat tugas tidak bisa diubah';
      end if;
      if new.pic_id is distinct from old.pic_id and not (mgr or (r = 'pimpinan' and old.ditugaskan_oleh = saya)) then
        raise exception 'PIC hanya bisa dialihkan oleh Manager (atau VP untuk tugas yang ia berikan)';
      end if;
      if new.milestone is distinct from old.milestone and not mgr then
        raise exception 'Milestone hanya bisa diisi Manager';
      end if;
      if new.tenggat_awal is distinct from old.tenggat_awal and old.tenggat_awal is not null and not mgr then
        raise exception 'Rebaseline hanya oleh Manager';
      end if;
      if buka and not mgr then
        raise exception 'Tugas yang sudah ditutup hanya bisa dikembalikan oleh Manager';
      end if;
      if not tutup and not buka and old.keadaan = 'closed' and not mgr
         and (new.review, new.hasil_tutup) is distinct from (old.review, old.hasil_tutup) then
        raise exception 'Hanya Manager yang bisa menilai tugas';
      end if;
    end if;
  end if;
  if tg_op = 'INSERT' and new.tenggat_awal is null then new.tenggat_awal := new.tenggat; end if;

  -- 3) tutup / kembalikan / nilai
  if tutup then
    new.ditutup_pada := now();
    new.ditutup_oleh := coalesce(saya, new.ditutup_oleh, new.pic_id);
    if ok_lama or public.adalah_manager_id(new.pic_id) then   -- tugas milik Manager langsung oke
      new.review := 'ok'; new.direview_oleh := coalesce(saya, new.pic_id); new.direview_pada := now();
    else
      new.review := 'menunggu'; new.direview_oleh := null; new.direview_pada := null;
    end if;
  elsif buka then
    new.hasil_tutup := null; new.review := null; new.ditutup_pada := null; new.ditutup_oleh := null;
    new.selesai_pada := null;
    new.direview_oleh := coalesce(saya, new.direview_oleh); new.direview_pada := now();
    new.revisi_teks := nullif(trim(new.review_catatan), '');
    new.revisi_oleh := saya; new.revisi_pada := now();
  elsif tg_op = 'UPDATE' and old.keadaan = 'closed' and old.review = 'menunggu' and (new.review = 'ok' or ok_lama) then
    new.review := 'ok'; new.direview_oleh := coalesce(saya, new.direview_oleh); new.direview_pada := now();
  end if;

  -- 4) sinkron baru → lama (kolom status dipakai tampilan lama sampai langkah 3)
  if new.keadaan = 'open' then
    if new.terkendala_sejak is not null and trim(new.kendala) <> '' then
      new.status := 'block';
    elsif new.status not in ('todo','run') then
      new.status := case when new.mulai > hi then 'todo' else 'run' end;
    end if;
  elsif new.review = 'menunggu' then
    new.status := 'review';
    new.diajukan_pada := new.ditutup_pada;
  elsif new.hasil_tutup = 'selesai' then
    new.status := 'done';
    new.selesai_pada := coalesce(new.selesai_pada, new.direview_pada, now());
  else
    if tg_op = 'UPDATE' and old.status <> 'batal' then
      new.status_sebelum_batal := case when old.status in ('todo','run','block') then old.status else 'run' end;
    end if;
    new.status := 'batal';
    new.alasan_batal := coalesce(nullif(trim(new.alasan_batal), ''), new.catatan_tutup);
    new.dibatalkan_oleh := coalesce(new.dibatalkan_oleh, new.direview_oleh);
    new.dibatalkan_pada := coalesce(new.dibatalkan_pada, now());
  end if;

  if saya is not null then
    new.diubah_oleh := saya;
    new.diubah_pada := now();
  end if;
  return new;
end $$;

-- status lama 'batal' kini juga diisi trigger (review_tugas tidak menyebut kolom status),
-- jadi trigger pelepas dependensi tidak boleh bergantung pada "update of status"
drop trigger trg_lepas_dependensi on public.tugas;
create trigger trg_lepas_dependensi after update on public.tugas for each row
  when (new.status = 'batal' and old.status <> 'batal') execute function public.lepas_dependensi_batal();

-- =====================================================================
-- D. RIWAYAT PERUBAHAN TUGAS
-- =====================================================================
create or replace function public.catat_riwayat_tugas() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  kol text[] := array['judul','program_id','pic_id','mulai','tenggat','tenggat_awal','prioritas','milestone','catatan','tautan',
                      'keadaan','kendala','hasil_tutup','catatan_tutup','tautan_tutup','review','review_catatan'];
  k  text;
  jo jsonb;
  jn jsonb;
  ub jsonb := '{}'::jsonb;
  a  text;
  s  public.sumber_data := coalesce(nullif(current_setting('app.sumber', true), ''),
                                    case when auth.uid() is null then 'sistem' else 'web' end)::public.sumber_data;
begin
  if tg_op = 'INSERT' then
    insert into public.tugas_riwayat (tugas_id, aksi, rincian, oleh, sumber)
    values (new.id, 'dibuat', jsonb_build_object('judul', new.judul, 'pic_id', new.pic_id, 'mulai', new.mulai, 'tenggat', new.tenggat),
            coalesce(auth.uid(), new.dibuat_oleh), s);
    return new;
  end if;
  jo := to_jsonb(old); jn := to_jsonb(new);
  foreach k in array kol loop
    if jo -> k is distinct from jn -> k then ub := ub || jsonb_build_object(k, jsonb_build_array(jo -> k, jn -> k)); end if;
  end loop;
  if ub = '{}'::jsonb then return new; end if;
  a := case
    when old.keadaan = 'open' and new.keadaan = 'closed' then 'ditutup'
    when old.keadaan = 'closed' and new.keadaan = 'open' then 'dikembalikan'
    when old.review = 'menunggu' and new.review = 'ok' then 'dinilai_ok'
    when ub ? 'kendala' and trim(new.kendala) <> '' then 'kendala_diisi'
    when ub ? 'kendala' then 'kendala_teratasi'
    when ub ? 'pic_id' then 'pic_dialihkan'
    when ub ? 'tenggat' then 'tenggat_digeser'
    else 'diubah' end;
  insert into public.tugas_riwayat (tugas_id, aksi, rincian, oleh, sumber) values (new.id, a, ub, auth.uid(), s);
  return new;
end $$;
create trigger trg_riwayat_tugas after insert or update on public.tugas for each row execute function public.catat_riwayat_tugas();

alter table public.tugas_riwayat enable row level security;
create policy tugas_riwayat_baca on public.tugas_riwayat for select to authenticated using (public.aktif_saya());
-- tidak ada policy tulis: hanya trigger yang menulis
revoke all on public.tugas_riwayat from anon;
revoke insert, update, delete on public.tugas_riwayat from authenticated;
alter publication supabase_realtime add table public.tugas_riwayat;

-- =====================================================================
-- F. VIEW v_tugas (dibuat sebelum RPC karena RPC mengembalikan baris v_tugas)
-- =====================================================================
drop view public.v_tugas;
create view public.v_tugas with (security_invoker = true) as
select
  t.id,
  pr.kode || '-' || t.no                       as kode,
  pr.kode || '-' || t.no                       as kode_tugas,       -- nama lama, tetap untuk kompatibilitas
  t.judul,
  t.keadaan                                    as status,
  case when t.keadaan = 'open' then case when t.mulai > h.d then 'belum_dimulai' else 'on_progress' end
       when t.review = 'menunggu' then 'menunggu_review' else 'selesai' end as kolom,
  case when t.keadaan = 'open' then case when t.mulai > h.d then 'Belum dimulai' else 'On progress' end
       when t.review = 'menunggu' then 'Menunggu review' else 'Selesai' end as kolom_label,
  t.status                                     as status_lama,
  case t.status when 'todo' then 'Belum dimulai' when 'run' then 'On progress' when 'block' then 'Terkendala'
                when 'review' then 'Menunggu review' when 'done' then 'Selesai' else 'Dibatalkan' end as status_label,
  (t.prioritas = 'tinggi')                     as prioritas,
  t.milestone,
  po.kode as portofolio_kode, po.nama as portofolio,
  t.program_id, pr.kode as program_kode, pr.nama as program,
  t.pic_id, pic.nama as pic, pic.no_wa as pic_no_wa,
  t.dibuat_oleh as pemberi_id, pb.nama as pemberi,
  t.mulai, t.tenggat, t.tenggat_awal,
  coalesce(t.tenggat - t.tenggat_awal, 0)      as geser_hari,
  t.catatan, t.tautan,
  t.kendala, t.terkendala_sejak                as kendala_sejak,
  (t.keadaan = 'open' and t.terkendala_sejak is not null and trim(t.kendala) <> '') as ada_kendala,
  case when t.keadaan = 'open' and t.terkendala_sejak is not null and trim(t.kendala) <> ''
       then public.hari_kerja_antara((t.terkendala_sejak at time zone 'Asia/Jakarta')::date, h.d) else 0 end as kendala_hari_kerja,
  t.hasil_tutup as hasil, t.catatan_tutup, t.tautan_tutup, t.ditutup_pada, t.ditutup_oleh,
  t.review, t.review_catatan, t.direview_oleh, t.direview_pada,
  (t.keadaan = 'open' and t.tenggat < h.d)     as terlambat,
  case when t.keadaan = 'open' and t.tenggat < h.d then h.d - t.tenggat else 0 end as hari_telat,
  (t.keadaan = 'open' and ((t.tenggat < h.d - 3)
     or (t.terkendala_sejak is not null and trim(t.kendala) <> ''
         and public.hari_kerja_antara((t.terkendala_sejak at time zone 'Asia/Jakarta')::date, h.d) > 5))) as eskalasi,
  case when t.review = 'menunggu' then public.hari_kerja_antara((t.ditutup_pada at time zone 'Asia/Jakarta')::date, h.d) else 0 end as review_hari_kerja,
  (t.review = 'menunggu' and public.hari_kerja_antara((t.ditutup_pada at time zone 'Asia/Jakarta')::date, h.d) > 1) as review_tertunda,
  t.ditugaskan_oleh, pg.nama as ditugaskan_oleh_nama,
  t.dari_arahan_id, t.sumber, t.dibuat_pada, t.diubah_pada
from public.tugas t
cross join (select public.hari_ini() as d) h
join public.program pr on pr.id = t.program_id
join public.portofolio po on po.id = pr.portofolio_id
left join public.pengguna pic on pic.id = t.pic_id
left join public.pengguna pb on pb.id = t.dibuat_oleh
left join public.pengguna pg on pg.id = t.ditugaskan_oleh;
comment on view public.v_tugas is 'Tugas lengkap: kode (mis. 1.3-2), status open/closed, kolom Kanban (belum_dimulai/on_progress/menunggu_review/selesai), kendala, review, eskalasi. Mengikuti RLS pemanggil. Dipakai bot WA, pengingat terjadwal, dan laporan.';
comment on column public.v_tugas.eskalasi is 'Open dan lewat deadline > 3 hari, atau kendala > 5 hari kerja (Senin–Jumat, belum termasuk libur nasional).';
comment on column public.v_tugas.review_tertunda is 'Menunggu review > 1 hari kerja.';
revoke all on public.v_tugas from anon;
grant select on public.v_tugas to authenticated;

-- =====================================================================
-- E. FUNGSI RPC (security invoker: RLS + trigger penjaga tetap berlaku)
-- Semua menerima p_sumber ('web' / 'wa' / 'sistem') dan mengembalikan satu baris v_tugas.
-- =====================================================================
create or replace function public._rpc_mulai(p_sumber text) returns void
language plpgsql set search_path = public as $$
begin
  if auth.uid() is null or not public.aktif_saya() then raise exception 'Akun tidak aktif'; end if;
  if p_sumber is null or p_sumber not in ('web','wa','sistem') then raise exception 'Sumber harus web, wa, atau sistem'; end if;
  perform set_config('app.sumber', p_sumber, true);
end $$;

create or replace function public._cek_tautan(p text) returns void
language plpgsql immutable set search_path = '' as $$
begin
  if coalesce(p, '') <> '' and p !~* '^https://\S+$' then raise exception 'Link harus diawali https://'; end if;
end $$;

create or replace function public._ambil_tugas(p_id uuid) returns public.tugas
language plpgsql set search_path = public as $$
declare t public.tugas;
begin
  -- FOR UPDATE ikut menyaring baris dengan policy UPDATE: tidak ketemu = tidak berhak (atau memang tidak ada)
  select * into t from public.tugas where id = p_id for update;
  if not found then
    if exists (select 1 from public.tugas where id = p_id) then raise exception 'Anda tidak berhak mengubah tugas ini'; end if;
    raise exception 'Tugas tidak ditemukan';
  end if;
  return t;
end $$;

create or replace function public._hasil_v(p_id uuid) returns public.v_tugas
language sql stable set search_path = public as $$ select * from public.v_tugas where id = p_id $$;

-- tambah_tugas: judul wajib; PIC default pembuat; mulai default hari ini; deadline default mulai + 7
create or replace function public.tambah_tugas(
  p_judul text, p_program_id text, p_pic_id uuid default null, p_mulai date default null, p_tenggat date default null,
  p_prioritas boolean default false, p_milestone boolean default false, p_catatan text default '', p_tautan text default '',
  p_dari_arahan_id uuid default null, p_sumber text default 'web')
returns public.v_tugas language plpgsql set search_path = public as $$
declare
  saya uuid := auth.uid();
  v_pic uuid;
  v_mulai date;
  v_tenggat date;
  v_id uuid;
begin
  perform public._rpc_mulai(p_sumber);
  if coalesce(trim(p_judul), '') = '' then raise exception 'Judul wajib diisi'; end if;
  if not exists (select 1 from public.program where id = p_program_id and not arsip) then raise exception 'Program tidak ditemukan'; end if;
  v_pic := coalesce(p_pic_id, saya);
  v_mulai := coalesce(p_mulai, public.hari_ini());
  v_tenggat := coalesce(p_tenggat, v_mulai + 7);
  if v_tenggat < v_mulai then raise exception 'Deadline harus sama dengan atau setelah tanggal mulai'; end if;
  perform public._cek_tautan(p_tautan);
  if coalesce(p_milestone, false) and not public.adalah_manager() then raise exception 'Milestone hanya bisa diisi Manager'; end if;
  insert into public.tugas (program_id, judul, status, prioritas, pic_id, mulai, tenggat, milestone, catatan, tautan,
                            ditugaskan_oleh, ditugaskan_pada, diterima_pada, durasi_status, dari_arahan_id, sumber, dibuat_oleh)
  values (p_program_id, trim(p_judul), case when v_mulai > public.hari_ini() then 'todo' else 'run' end::public.status_tugas,
          case when p_prioritas then 'tinggi' else 'sedang' end::public.prioritas,
          v_pic, v_mulai, v_tenggat, coalesce(p_milestone, false), coalesce(p_catatan, ''), coalesce(p_tautan, ''),
          case when v_pic <> saya then saya end, case when v_pic <> saya then now() end,
          case when v_pic <> saya then now() end,                       -- tanpa penerimaan tugas
          case when v_tenggat - v_mulai > 7 then 'disetujui' end::public.status_keputusan,  -- tanpa persetujuan durasi
          p_dari_arahan_id, p_sumber::public.sumber_data, saya)
  returning id into v_id;
  return public._hasil_v(v_id);
end $$;

-- ubah_tugas: p_perubahan berisi hanya field yang berubah:
--   judul, program_id, pic_id, mulai, tenggat, tenggat_awal (rebaseline, Manager), prioritas (bool), milestone (bool, Manager), catatan, tautan
create or replace function public.ubah_tugas(p_id uuid, p_perubahan jsonb, p_sumber text default 'web')
returns public.v_tugas language plpgsql set search_path = public as $$
declare
  t  public.tugas;
  n  public.tugas;
  k  text;
  ok boolean;
begin
  perform public._rpc_mulai(p_sumber);
  if p_perubahan is null or jsonb_typeof(p_perubahan) <> 'object' then raise exception 'Perubahan harus berupa objek JSON'; end if;
  for k in select jsonb_object_keys(p_perubahan) loop
    if k not in ('judul','program_id','pic_id','mulai','tenggat','tenggat_awal','prioritas','milestone','catatan','tautan') then
      raise exception 'Field tidak dikenal: %', k;
    end if;
  end loop;
  t := public._ambil_tugas(p_id);
  if t.keadaan = 'closed' and not public.adalah_manager() then raise exception 'Tugas sudah ditutup'; end if;
  n := t;
  if p_perubahan ? 'judul' then n.judul := trim(p_perubahan->>'judul'); end if;
  if p_perubahan ? 'program_id' then n.program_id := p_perubahan->>'program_id'; end if;
  if p_perubahan ? 'pic_id' then n.pic_id := (p_perubahan->>'pic_id')::uuid; end if;
  if p_perubahan ? 'mulai' then n.mulai := (p_perubahan->>'mulai')::date; end if;
  if p_perubahan ? 'tenggat' then n.tenggat := (p_perubahan->>'tenggat')::date; end if;
  if p_perubahan ? 'tenggat_awal' then n.tenggat_awal := (p_perubahan->>'tenggat_awal')::date; end if;
  if p_perubahan ? 'prioritas' then
    n.prioritas := case when (p_perubahan->>'prioritas')::boolean then 'tinggi' else 'sedang' end;
  end if;
  if p_perubahan ? 'milestone' then n.milestone := coalesce((p_perubahan->>'milestone')::boolean, false); end if;
  if p_perubahan ? 'catatan' then n.catatan := coalesce(p_perubahan->>'catatan', ''); end if;
  if p_perubahan ? 'tautan' then n.tautan := coalesce(trim(p_perubahan->>'tautan'), ''); end if;

  if coalesce(n.judul, '') = '' then raise exception 'Judul wajib diisi'; end if;
  if n.pic_id is null then raise exception 'PIC wajib diisi'; end if;
  if n.mulai is null or n.tenggat is null then raise exception 'Tanggal mulai dan deadline wajib diisi'; end if;
  if n.tenggat < n.mulai then raise exception 'Deadline harus sama dengan atau setelah tanggal mulai'; end if;
  perform public._cek_tautan(n.tautan);
  if n.milestone is distinct from t.milestone and not public.adalah_manager() then raise exception 'Milestone hanya bisa diisi Manager'; end if;
  if n.program_id is distinct from t.program_id and not exists (select 1 from public.program where id = n.program_id and not arsip) then
    raise exception 'Program tidak ditemukan';
  end if;

  update public.tugas set
    judul = n.judul, program_id = n.program_id, pic_id = n.pic_id, mulai = n.mulai, tenggat = n.tenggat,
    tenggat_awal = n.tenggat_awal, prioritas = n.prioritas, milestone = n.milestone, catatan = n.catatan, tautan = n.tautan,
    judul_lama = case when n.judul is distinct from t.judul then t.judul else judul_lama end,
    judul_diubah_oleh = case when n.judul is distinct from t.judul then auth.uid() else judul_diubah_oleh end,
    judul_diubah_pada = case when n.judul is distinct from t.judul then now() else judul_diubah_pada end
  where id = p_id
  returning true into ok;
  if ok is null then raise exception 'Anda tidak berhak mengubah tugas ini'; end if;
  if n.tenggat is distinct from t.tenggat then
    insert into public.tugas_riwayat_tenggat (tugas_id, dari, ke, oleh, sumber)
    values (p_id, t.tenggat, n.tenggat, auth.uid(), p_sumber::public.sumber_data);
  end if;
  return public._hasil_v(p_id);
end $$;

-- geser_tenggat: bebas, tercatat; tenggat_awal tidak berubah
create or replace function public.geser_tenggat(p_id uuid, p_tenggat date, p_sumber text default 'web')
returns public.v_tugas language plpgsql set search_path = public as $$
declare t public.tugas; ok boolean;
begin
  perform public._rpc_mulai(p_sumber);
  if p_tenggat is null then raise exception 'Deadline wajib diisi'; end if;
  t := public._ambil_tugas(p_id);
  if t.keadaan = 'closed' then raise exception 'Tugas sudah ditutup'; end if;
  if t.mulai is not null and p_tenggat < t.mulai then raise exception 'Deadline harus sama dengan atau setelah tanggal mulai'; end if;
  if p_tenggat is not distinct from t.tenggat then return public._hasil_v(p_id); end if;
  update public.tugas set tenggat = p_tenggat where id = p_id returning true into ok;
  if ok is null then raise exception 'Anda tidak berhak mengubah tugas ini'; end if;
  insert into public.tugas_riwayat_tenggat (tugas_id, dari, ke, oleh, sumber)
  values (p_id, t.tenggat, p_tenggat, auth.uid(), p_sumber::public.sumber_data);
  return public._hasil_v(p_id);
end $$;

-- set_kendala: kendala wajib diisi; kendala_sejak otomatis saat pertama diisi
create or replace function public.set_kendala(p_id uuid, p_kendala text, p_sumber text default 'web')
returns public.v_tugas language plpgsql set search_path = public as $$
declare t public.tugas; ok boolean;
begin
  perform public._rpc_mulai(p_sumber);
  if coalesce(trim(p_kendala), '') = '' then raise exception 'Kendala wajib diisi'; end if;
  t := public._ambil_tugas(p_id);
  if t.keadaan = 'closed' then raise exception 'Tugas sudah ditutup'; end if;
  update public.tugas set kendala = trim(p_kendala), dukungan = '',
    terkendala_sejak = case when t.terkendala_sejak is not null and trim(t.kendala) <> '' then t.terkendala_sejak else now() end
  where id = p_id returning true into ok;
  if ok is null then raise exception 'Anda tidak berhak mengubah tugas ini'; end if;
  return public._hasil_v(p_id);
end $$;

-- hapus_kendala: "Kendala teratasi"
create or replace function public.hapus_kendala(p_id uuid, p_sumber text default 'web')
returns public.v_tugas language plpgsql set search_path = public as $$
declare t public.tugas; ok boolean;
begin
  perform public._rpc_mulai(p_sumber);
  t := public._ambil_tugas(p_id);
  update public.tugas set kendala = '', dukungan = '', terkendala_sejak = null where id = p_id returning true into ok;
  if ok is null then raise exception 'Anda tidak berhak mengubah tugas ini'; end if;
  return public._hasil_v(p_id);
end $$;

-- tutup_tugas: hasil selesai / tidak_bisa; catatan wajib bila tidak_bisa; review otomatis menunggu (oke bila PIC Manager)
create or replace function public.tutup_tugas(p_id uuid, p_hasil text, p_catatan text default '', p_tautan text default '',
                                              p_sumber text default 'web')
returns public.v_tugas language plpgsql set search_path = public as $$
declare t public.tugas; ok boolean;
begin
  perform public._rpc_mulai(p_sumber);
  if p_hasil is null or p_hasil not in ('selesai','tidak_bisa') then raise exception 'Hasil harus selesai atau tidak_bisa'; end if;
  if p_hasil = 'tidak_bisa' and coalesce(trim(p_catatan), '') = '' then
    raise exception 'Catatan (alasan) wajib diisi bila tugas tidak bisa diselesaikan';
  end if;
  perform public._cek_tautan(p_tautan);
  t := public._ambil_tugas(p_id);
  if t.keadaan = 'closed' then raise exception 'Tugas sudah ditutup'; end if;
  update public.tugas set keadaan = 'closed', hasil_tutup = p_hasil,
    catatan_tutup = coalesce(trim(p_catatan), ''), tautan_tutup = coalesce(trim(p_tautan), '')
  where id = p_id returning true into ok;
  if ok is null then raise exception 'Anda tidak berhak menutup tugas ini'; end if;
  return public._hasil_v(p_id);
end $$;

-- review_tugas: hanya Manager. ok = final; belum_oke = catatan wajib, tugas kembali open
create or replace function public.review_tugas(p_id uuid, p_keputusan text, p_catatan text default '', p_sumber text default 'web')
returns public.v_tugas language plpgsql set search_path = public as $$
declare t public.tugas; ok boolean;
begin
  perform public._rpc_mulai(p_sumber);
  if not public.adalah_manager() then raise exception 'Hanya Manager yang bisa menilai tugas'; end if;
  if p_keputusan is null or p_keputusan not in ('ok','belum_oke') then raise exception 'Keputusan harus ok atau belum_oke'; end if;
  if p_keputusan = 'belum_oke' and coalesce(trim(p_catatan), '') = '' then
    raise exception 'Catatan review wajib diisi bila tugas dikembalikan';
  end if;
  t := public._ambil_tugas(p_id);
  if t.keadaan <> 'closed' or t.review is distinct from 'menunggu' then raise exception 'Tugas tidak sedang menunggu review'; end if;
  if p_keputusan = 'ok' then
    update public.tugas set review = 'ok',
      review_catatan = coalesce(nullif(trim(p_catatan), ''), review_catatan)
    where id = p_id returning true into ok;
  else
    update public.tugas set keadaan = 'open', review_catatan = trim(p_catatan) where id = p_id returning true into ok;
  end if;
  if ok is null then raise exception 'Anda tidak berhak menilai tugas ini'; end if;
  return public._hasil_v(p_id);
end $$;

comment on function public.tambah_tugas is 'Buat tugas (web & bot WA). Mengembalikan baris v_tugas.';
comment on function public.ubah_tugas is 'Ubah tugas; p_perubahan = {judul, program_id, pic_id, mulai, tenggat, tenggat_awal, prioritas, milestone, catatan, tautan} (hanya yang berubah).';
comment on function public.geser_tenggat is 'Geser deadline (bebas, tercatat di tugas_riwayat_tenggat).';
comment on function public.set_kendala is 'Isi/ubah kendala tugas open (🚩).';
comment on function public.hapus_kendala is 'Kendala teratasi.';
comment on function public.tutup_tugas is 'Tutup tugas: selesai / tidak_bisa (catatan wajib). Review otomatis menunggu.';
comment on function public.review_tugas is 'Penilaian Manager: ok / belum_oke (catatan wajib).';

-- =====================================================================
-- HAK EKSEKUSI
-- =====================================================================
revoke execute on function
  public.hari_ini(), public.hari_kerja_antara(date, date), public.adalah_manager_id(uuid),
  public._rpc_mulai(text), public._cek_tautan(text), public._ambil_tugas(uuid), public._hasil_v(uuid),
  public.tambah_tugas(text, text, uuid, date, date, boolean, boolean, text, text, uuid, text),
  public.ubah_tugas(uuid, jsonb, text), public.geser_tenggat(uuid, date, text),
  public.set_kendala(uuid, text, text), public.hapus_kendala(uuid, text),
  public.tutup_tugas(uuid, text, text, text, text), public.review_tugas(uuid, text, text, text),
  public.jaga_tugas(), public.catat_riwayat_tugas()
  from anon, public;
revoke execute on function public.jaga_tugas(), public.catat_riwayat_tugas() from authenticated;
grant execute on function
  public.hari_ini(), public.hari_kerja_antara(date, date), public.adalah_manager_id(uuid),
  public._rpc_mulai(text), public._cek_tautan(text), public._ambil_tugas(uuid), public._hasil_v(uuid),
  public.tambah_tugas(text, text, uuid, date, date, boolean, boolean, text, text, uuid, text),
  public.ubah_tugas(uuid, jsonb, text), public.geser_tenggat(uuid, date, text),
  public.set_kendala(uuid, text, text), public.hapus_kendala(uuid, text),
  public.tutup_tugas(uuid, text, text, text, text), public.review_tugas(uuid, text, text, text)
  to authenticated;
