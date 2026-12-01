-- =====================================================================
-- Dashboard SPB · target mingguan (01/12/2026)
-- docs/spec-portofolio-target-mingguan.md §3, §4, §11 langkah 1.
--
-- Hierarki: Portofolio → Program → Target mingguan → Tugas.
--  A. fungsi bantu minggu (Senin–Minggu, Asia/Jakarta) dan kode target
--  B. tabel target_mingguan + riwayat target
--  C. trigger penjaga target (aturan juga berlaku untuk tulis tabel langsung)
--  D. tugas.target_id + trigger kecocokan program + riwayat tugas mencatat target
--  E. view v_target, v_tugas (+ target_id, target_kode)
--  F. RPC: tambah_target, ubah_target, hapus_target, evaluasi_target; tambah_tugas & ubah_tugas menerima target
--  G. RLS & hak eksekusi
--
-- Catatan keputusan teknis:
--  * Aturan rentang minggu & batas Jumat hanya diperiksa untuk pengguna login (auth.uid() tidak kosong),
--    sama dengan jaga_tugas: service role / bot / data uji diperiksa di lapisannya sendiri.
--  * Bawa ke minggu berikutnya: target baru di max(minggu + 1, minggu ini), agar evaluasi yang terlambat
--    tidak membuat target di minggu yang sudah lewat.
--  * tugas.milestone tidak di-drop (spec §3); tampilan lama masih memakainya sampai langkah 3.
-- =====================================================================

-- =====================================================================
-- A. FUNGSI BANTU
-- =====================================================================
-- Senin dari minggu tanggal d (ISO: Senin–Minggu)
create or replace function public.senin(d date) returns date
language sql immutable set search_path = '' as $$ select d - (extract(isodow from d)::int - 1) $$;

-- Senin minggu ini (Asia/Jakarta)
create or replace function public.minggu_ini() returns date
language sql stable set search_path = public as $$ select public.senin(public.hari_ini()) $$;

-- Kode target: <kode program>/M<minggu ISO>[-<no> bila no > 1][ <tahun ISO> bila beda dengan tahun ini]
-- Contoh: 1.2/M49, 1.2/M49-2, 1.2/M01 2027.
create or replace function public.kode_target(p_program_kode text, p_minggu date, p_no int) returns text
language sql stable set search_path = public as $$
  select p_program_kode || '/M' || to_char(p_minggu, 'IW')
      || case when p_no > 1 then '-' || p_no else '' end
      || case when to_char(p_minggu, 'IYYY') <> to_char(public.hari_ini(), 'IYYY') then ' ' || to_char(p_minggu, 'IYYY') else '' end $$;

-- =====================================================================
-- B. TABEL
-- =====================================================================
create table public.target_mingguan (
  id                uuid primary key default gen_random_uuid(),
  program_id        text not null references public.program(id),
  minggu            date not null check (extract(isodow from minggu) = 1),
  no                int  not null default 0,
  sasaran           text not null check (length(trim(sasaran)) between 1 and 300),
  selesai_bila      text not null check (length(trim(selesai_bila)) between 1 and 500),
  pic_id            uuid references public.pengguna(id),
  milestone         boolean not null default false,
  hasil             text check (hasil in ('tercapai','sebagian','tidak_tercapai')),
  catatan_evaluasi  text not null default '',
  dievaluasi_oleh   uuid references public.pengguna(id),
  dievaluasi_pada   timestamptz,
  asal_id           uuid references public.target_mingguan(id),
  kali_dibawa       int  not null default 0 check (kali_dibawa >= 0),
  sumber            public.sumber_data not null default 'web',
  dibuat_oleh       uuid references public.pengguna(id),
  dibuat_pada       timestamptz not null default now(),
  diubah_oleh       uuid references public.pengguna(id),
  diubah_pada       timestamptz not null default now(),
  constraint target_catatan_evaluasi check (hasil is null or hasil = 'tercapai' or length(trim(catatan_evaluasi)) > 0),
  constraint target_evaluasi_lengkap check ((hasil is null) = (dievaluasi_pada is null)),
  constraint target_no_unik unique (program_id, minggu, no) deferrable initially deferred
);
create index target_minggu on public.target_mingguan(minggu, program_id);
create index target_asal on public.target_mingguan(asal_id) where asal_id is not null;
comment on table public.target_mingguan is 'Target mingguan per program (hasil yang ingin dicapai Senin–Jumat). Dibuat, diubah, dihapus, dan dievaluasi hanya oleh Manager (is_manager()).';
comment on column public.target_mingguan.minggu is 'Senin minggu target.';
comment on column public.target_mingguan.no is 'Urutan dalam program + minggu yang sama (1, 2, …), diisi otomatis.';
comment on column public.target_mingguan.sasaran is 'Hasil yang ingin dicapai (bukan aktivitas).';
comment on column public.target_mingguan.selesai_bila is 'Definisi selesai; wajib.';
comment on column public.target_mingguan.milestone is 'Target milestone (◆). Boleh direncanakan sampai 52 minggu ke depan.';
comment on column public.target_mingguan.hasil is 'Hasil evaluasi Manager: tercapai / sebagian / tidak_tercapai; null = belum dievaluasi. Tidak dihitung otomatis dari tugas.';
comment on column public.target_mingguan.catatan_evaluasi is 'Wajib bila hasil bukan tercapai.';
comment on column public.target_mingguan.asal_id is 'Target asal bila target ini dibawa dari minggu sebelumnya.';
comment on column public.target_mingguan.kali_dibawa is '0 untuk target baru; kali_dibawa asal + 1 bila dibawa.';

create table public.target_riwayat (
  id         uuid primary key default gen_random_uuid(),
  target_id  uuid not null references public.target_mingguan(id) on delete cascade,
  aksi       text not null,
  rincian    jsonb not null default '{}'::jsonb,
  oleh       uuid references public.pengguna(id),
  sumber     public.sumber_data not null default 'web',
  pada       timestamptz not null default now()
);
create index target_riwayat_target on public.target_riwayat(target_id, pada);
comment on table public.target_riwayat is 'Riwayat perubahan target mingguan; ditulis trigger, hanya bisa ditambah.';

-- =====================================================================
-- C. TRIGGER PENJAGA TARGET
-- =====================================================================
create or replace function public.jaga_target() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  saya uuid := auth.uid();
  mi   date := public.minggu_ini();
  isi  boolean;   -- isi target (bukan evaluasi) berubah
begin
  if saya is not null and not public.is_manager() then
    raise exception 'Hanya Manager yang bisa membuat, mengubah, atau mengevaluasi target';
  end if;

  if tg_op = 'INSERT' then
    if new.hasil is not null then raise exception 'Target baru belum bisa dievaluasi'; end if;
    if saya is not null then
      if new.minggu < mi then raise exception 'Target tidak bisa dibuat untuk minggu yang sudah lewat'; end if;
      if not new.milestone and new.minggu > mi + 8 * 7 then
        raise exception 'Target biasa maksimal 8 minggu ke depan (milestone ◆ maksimal 52 minggu)';
      end if;
      if new.milestone and new.minggu > mi + 52 * 7 then raise exception 'Milestone maksimal 52 minggu ke depan'; end if;
      new.dibuat_oleh := saya;
      new.dibuat_pada := now();
    end if;
    if not exists (select 1 from public.program where id = new.program_id and not arsip) then
      raise exception 'Program tidak ditemukan';
    end if;
    if new.asal_id is not null then
      new.kali_dibawa := coalesce((select kali_dibawa from public.target_mingguan where id = new.asal_id), 0) + 1;
    else
      new.kali_dibawa := 0;
    end if;
    perform pg_advisory_xact_lock(hashtext('target_no:' || new.program_id || ':' || new.minggu));
    select coalesce(max(no), 0) + 1 into new.no from public.target_mingguan
    where program_id = new.program_id and minggu = new.minggu and id <> new.id;
  else
    if (new.dibuat_oleh, new.dibuat_pada, new.asal_id, new.kali_dibawa)
       is distinct from (old.dibuat_oleh, old.dibuat_pada, old.asal_id, old.kali_dibawa) then
      raise exception 'Pembuat dan asal target tidak bisa diubah';
    end if;
    isi := (new.program_id, new.minggu, new.sasaran, new.selesai_bila, new.pic_id, new.milestone)
           is distinct from (old.program_id, old.minggu, old.sasaran, old.selesai_bila, old.pic_id, old.milestone);
    if old.hasil is not null then
      if isi or (new.hasil, new.catatan_evaluasi) is distinct from (old.hasil, old.catatan_evaluasi) then
        raise exception 'Target yang sudah dievaluasi tidak bisa diubah';
      end if;
    end if;
    if isi then
      if new.hasil is not null then raise exception 'Ubah target dan evaluasi dilakukan terpisah'; end if;
      if new.program_id is distinct from old.program_id then
        if exists (select 1 from public.tugas where target_id = new.id) then
          raise exception 'Program target tidak bisa diganti karena sudah ada tugas yang tertaut';
        end if;
        if not exists (select 1 from public.program where id = new.program_id and not arsip) then
          raise exception 'Program tidak ditemukan';
        end if;
      end if;
      if saya is not null and (new.minggu, new.milestone) is distinct from (old.minggu, old.milestone) then
        if new.minggu < mi then raise exception 'Target tidak bisa dipindah ke minggu yang sudah lewat'; end if;
        if not new.milestone and new.minggu > mi + 8 * 7 then
          raise exception 'Target biasa maksimal 8 minggu ke depan (milestone ◆ maksimal 52 minggu)';
        end if;
        if new.milestone and new.minggu > mi + 52 * 7 then raise exception 'Milestone maksimal 52 minggu ke depan'; end if;
      end if;
      if (new.program_id, new.minggu) is distinct from (old.program_id, old.minggu) then
        perform pg_advisory_xact_lock(hashtext('target_no:' || new.program_id || ':' || new.minggu));
        select coalesce(max(no), 0) + 1 into new.no from public.target_mingguan
        where program_id = new.program_id and minggu = new.minggu and id <> new.id;
      end if;
    end if;
    if new.no is distinct from old.no and (new.program_id, new.minggu) is not distinct from (old.program_id, old.minggu) then
      raise exception 'Nomor target diisi otomatis';
    end if;
    -- evaluasi
    if old.hasil is null and new.hasil is not null then
      if saya is not null and public.hari_ini() < new.minggu + 4 then
        raise exception 'Evaluasi target baru bisa mulai Jumat minggu target (%)', to_char(new.minggu + 4, 'DD/MM/YYYY');
      end if;
      new.catatan_evaluasi := trim(new.catatan_evaluasi);
      new.dievaluasi_oleh := coalesce(saya, new.dievaluasi_oleh);
      new.dievaluasi_pada := now();
    elsif old.hasil is null and new.hasil is null then
      new.dievaluasi_oleh := null; new.dievaluasi_pada := null;
    end if;
  end if;
  if saya is not null then new.diubah_oleh := saya; end if;
  new.diubah_pada := now();
  return new;
end $$;
create trigger trg_jaga_target before insert or update on public.target_mingguan
  for each row execute function public.jaga_target();

create or replace function public.jaga_hapus_target() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_manager() then raise exception 'Hanya Manager yang bisa menghapus target'; end if;
  if old.hasil is not null then raise exception 'Target yang sudah dievaluasi tidak bisa dihapus'; end if;
  if exists (select 1 from public.tugas where target_id = old.id) then
    raise exception 'Target yang sudah punya tugas tidak bisa dihapus';
  end if;
  if exists (select 1 from public.target_mingguan where asal_id = old.id) then
    raise exception 'Target ini sudah dibawa ke minggu berikutnya';
  end if;
  return old;
end $$;
create trigger trg_jaga_hapus_target before delete on public.target_mingguan
  for each row execute function public.jaga_hapus_target();

create or replace function public.catat_riwayat_target() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  kol text[] := array['program_id','minggu','sasaran','selesai_bila','pic_id','milestone','hasil','catatan_evaluasi'];
  k  text;
  jo jsonb;
  jn jsonb;
  ub jsonb := '{}'::jsonb;
  s  public.sumber_data := coalesce(nullif(current_setting('app.sumber', true), ''),
                                    case when auth.uid() is null then 'sistem' else 'web' end)::public.sumber_data;
begin
  if tg_op = 'INSERT' then
    insert into public.target_riwayat (target_id, aksi, rincian, oleh, sumber)
    values (new.id, case when new.asal_id is null then 'dibuat' else 'dibawa' end,
            jsonb_build_object('sasaran', new.sasaran, 'minggu', new.minggu, 'pic_id', new.pic_id,
                               'milestone', new.milestone, 'asal_id', new.asal_id),
            coalesce(auth.uid(), new.dibuat_oleh), s);
    return new;
  end if;
  jo := to_jsonb(old); jn := to_jsonb(new);
  foreach k in array kol loop
    if jo -> k is distinct from jn -> k then ub := ub || jsonb_build_object(k, jsonb_build_array(jo -> k, jn -> k)); end if;
  end loop;
  if ub = '{}'::jsonb then return new; end if;
  insert into public.target_riwayat (target_id, aksi, rincian, oleh, sumber)
  values (new.id, case when old.hasil is null and new.hasil is not null then 'dievaluasi' else 'diubah' end, ub, auth.uid(), s);
  return new;
end $$;
create trigger trg_riwayat_target after insert or update on public.target_mingguan
  for each row execute function public.catat_riwayat_target();

-- =====================================================================
-- D. TUGAS ↔ TARGET
-- =====================================================================
alter table public.tugas add column target_id uuid references public.target_mingguan(id);
create index tugas_target on public.tugas(target_id) where target_id is not null;
comment on column public.tugas.target_id is 'Target mingguan yang dikejar tugas ini (opsional). Program target harus sama dengan program tugas.';
comment on column public.tugas.milestone is 'TIDAK DIPAKAI sejak target mingguan (milestone = target ◆). Jangan di-drop sampai uji coba stabil.';

-- Program target = program tugas. Saat pengguna menautkan (baru/ganti target): target harus berjalan atau rencana.
-- Nama diawali "trg_c" agar berjalan sebelum trg_jaga_tugas (urutan alfabet); tidak bergantung urutan.
create or replace function public.cek_target_tugas() returns trigger
language plpgsql security definer set search_path = public as $$
declare tg public.target_mingguan;
begin
  if new.target_id is null then return new; end if;
  select * into tg from public.target_mingguan where id = new.target_id;
  if not found then raise exception 'Target tidak ditemukan'; end if;
  if tg.program_id <> new.program_id then
    raise exception 'Target % bukan milik program tugas ini', (select public.kode_target(p.kode, tg.minggu, tg.no) from public.program p where p.id = tg.program_id);
  end if;
  if auth.uid() is not null and (tg_op = 'INSERT' or new.target_id is distinct from old.target_id)
     and (tg.hasil is not null or tg.minggu < public.minggu_ini()) then
    raise exception 'Tugas hanya bisa ditautkan ke target yang sedang berjalan atau direncanakan';
  end if;
  return new;
end $$;
create trigger trg_cek_target_tugas before insert or update of target_id, program_id on public.tugas
  for each row execute function public.cek_target_tugas();

-- riwayat tugas: tambah kolom target_id
create or replace function public.catat_riwayat_tugas() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  kol text[] := array['judul','program_id','pic_id','mulai','tenggat','tenggat_awal','prioritas','milestone','catatan','tautan',
                      'keadaan','kendala','hasil_tutup','catatan_tutup','tautan_tutup','review','review_catatan','target_id'];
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
    values (new.id, 'dibuat', jsonb_build_object('judul', new.judul, 'pic_id', new.pic_id, 'mulai', new.mulai, 'tenggat', new.tenggat,
                                                 'target_id', new.target_id),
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
    when ub ? 'target_id' and current_setting('app.aksi', true) = 'target_dibawa' then 'target_dibawa'
    when ub ? 'target_id' then 'target_diubah'
    else 'diubah' end;
  insert into public.tugas_riwayat (tugas_id, aksi, rincian, oleh, sumber) values (new.id, a, ub, auth.uid(), s);
  return new;
end $$;

-- =====================================================================
-- E. VIEW
-- =====================================================================
create view public.v_target with (security_invoker = true) as
select
  g.id,
  public.kode_target(pr.kode, g.minggu, g.no)          as kode,
  po.id as portofolio_id, po.kode as portofolio_kode, po.nama as portofolio, po.wajib_target,
  g.program_id, pr.kode as program_kode, pr.nama as program,
  g.minggu, g.minggu + 4 as jumat,
  extract(isoyear from g.minggu)::int                  as tahun_iso,
  extract(week from g.minggu)::int                     as minggu_iso,
  g.no,
  case when g.hasil is not null then g.hasil
       when g.minggu > w.mi then 'rencana'
       when g.minggu = w.mi then 'berjalan'
       else 'menunggu_evaluasi' end                    as status,
  g.sasaran, g.selesai_bila,
  g.pic_id, pic.nama as pic, pic.no_wa as pic_no_wa,
  g.milestone,
  g.hasil, g.catatan_evaluasi, g.dievaluasi_oleh, ev.nama as dievaluasi_oleh_nama, g.dievaluasi_pada,
  g.asal_id, public.kode_target(apr.kode, a.minggu, a.no) as asal_kode,
  g.kali_dibawa,
  coalesce(n.n_tugas, 0)          as n_tugas,
  coalesce(n.n_oke, 0)            as n_oke,
  coalesce(n.n_open, 0)           as n_open,
  coalesce(n.n_kendala, 0)        as n_kendala,
  coalesce(n.n_lewat_deadline, 0) as n_lewat_deadline,
  g.sumber, g.dibuat_oleh, g.dibuat_pada, g.diubah_oleh, g.diubah_pada
from public.target_mingguan g
cross join (select public.minggu_ini() as mi, public.hari_ini() as d) w
join public.program pr on pr.id = g.program_id
join public.portofolio po on po.id = pr.portofolio_id
left join public.pengguna pic on pic.id = g.pic_id
left join public.pengguna ev on ev.id = g.dievaluasi_oleh
left join public.target_mingguan a on a.id = g.asal_id
left join public.program apr on apr.id = a.program_id
left join lateral (
  select count(*)::int as n_tugas,
         count(*) filter (where t.keadaan = 'closed' and t.review = 'ok' and t.hasil_tutup = 'selesai')::int as n_oke,
         count(*) filter (where t.keadaan = 'open')::int as n_open,
         count(*) filter (where t.keadaan = 'open' and t.terkendala_sejak is not null and trim(t.kendala) <> '')::int as n_kendala,
         count(*) filter (where t.keadaan = 'open' and t.tenggat < w.d)::int as n_lewat_deadline
  from public.tugas t where t.target_id = g.id) n on true;
comment on view public.v_target is 'Target mingguan lengkap: kode (mis. 1.2/M49), status (rencana/berjalan/menunggu_evaluasi/tercapai/sebagian/tidak_tercapai), PIC, dibawa n×, progres tugas. Mengikuti RLS pemanggil. Dipakai web, bot WA, dan laporan.';
comment on column public.v_target.status is 'Diturunkan: rencana (minggu > minggu ini), berjalan (minggu ini, belum dievaluasi), menunggu_evaluasi (minggu lalu, belum dievaluasi), atau hasil evaluasi.';
comment on column public.v_target.n_oke is 'Tugas tertaut yang ditutup Selesai dan dinilai oke.';
revoke all on public.v_target from anon;
grant select on public.v_target to authenticated;

-- v_tugas: tambah target_id dan target_kode (kolom baru di akhir)
create or replace view public.v_tugas with (security_invoker = true) as
select
  t.id,
  pr.kode || '-' || t.no                       as kode,
  pr.kode || '-' || t.no                       as kode_tugas,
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
  t.dari_arahan_id, t.sumber, t.dibuat_pada, t.diubah_pada,
  t.target_id,
  case when tg.id is not null then public.kode_target(pr.kode, tg.minggu, tg.no) end as target_kode
from public.tugas t
cross join (select public.hari_ini() as d) h
join public.program pr on pr.id = t.program_id
join public.portofolio po on po.id = pr.portofolio_id
left join public.pengguna pic on pic.id = t.pic_id
left join public.pengguna pb on pb.id = t.dibuat_oleh
left join public.pengguna pg on pg.id = t.ditugaskan_oleh
left join public.target_mingguan tg on tg.id = t.target_id;
comment on column public.v_tugas.target_kode is 'Kode target mingguan yang ditautkan (mis. 1.2/M49), null bila tugas tanpa target.';

-- =====================================================================
-- F. RPC (security invoker: RLS + trigger penjaga tetap berlaku)
-- =====================================================================
create or replace function public._hasil_target(p_id uuid) returns public.v_target
language sql stable set search_path = public as $$ select * from public.v_target where id = p_id $$;

create or replace function public._cek_manager_target() returns void
language plpgsql stable set search_path = public as $$
begin
  if not public.is_manager() then raise exception 'Hanya Manager yang bisa membuat, mengubah, atau mengevaluasi target'; end if;
end $$;

-- tambah_target: minggu = tanggal apa pun di minggu itu (dinormalkan ke Senin)
create or replace function public.tambah_target(
  p_program_id text, p_minggu date, p_sasaran text, p_selesai_bila text,
  p_pic_id uuid default null, p_milestone boolean default false, p_sumber text default 'web')
returns public.v_target language plpgsql set search_path = public as $$
declare v_id uuid;
begin
  perform public._rpc_mulai(p_sumber);
  perform public._cek_manager_target();
  if coalesce(trim(p_sasaran), '') = '' then raise exception 'Sasaran wajib diisi'; end if;
  if coalesce(trim(p_selesai_bila), '') = '' then raise exception '"Selesai bila" wajib diisi'; end if;
  if p_minggu is null then raise exception 'Minggu wajib diisi'; end if;
  if p_pic_id is not null and not exists (select 1 from public.pengguna where id = p_pic_id and aktif) then
    raise exception 'PIC tidak ditemukan atau tidak aktif';
  end if;
  insert into public.target_mingguan (program_id, minggu, sasaran, selesai_bila, pic_id, milestone, sumber)
  values (p_program_id, public.senin(p_minggu), trim(p_sasaran), trim(p_selesai_bila), p_pic_id,
          coalesce(p_milestone, false), p_sumber::public.sumber_data)
  returning id into v_id;
  return public._hasil_target(v_id);
end $$;

-- ubah_target: p_perubahan = {program_id, minggu, sasaran, selesai_bila, pic_id, milestone} (hanya yang berubah)
create or replace function public.ubah_target(p_id uuid, p_perubahan jsonb, p_sumber text default 'web')
returns public.v_target language plpgsql set search_path = public as $$
declare
  g public.target_mingguan;
  n public.target_mingguan;
  k text;
begin
  perform public._rpc_mulai(p_sumber);
  perform public._cek_manager_target();
  if p_perubahan is null or jsonb_typeof(p_perubahan) <> 'object' then raise exception 'Perubahan harus berupa objek JSON'; end if;
  for k in select jsonb_object_keys(p_perubahan) loop
    if k not in ('program_id','minggu','sasaran','selesai_bila','pic_id','milestone') then
      raise exception 'Field tidak dikenal: %', k;
    end if;
  end loop;
  select * into g from public.target_mingguan where id = p_id for update;
  if not found then raise exception 'Target tidak ditemukan'; end if;
  if g.hasil is not null then raise exception 'Target yang sudah dievaluasi tidak bisa diubah'; end if;
  n := g;
  if p_perubahan ? 'program_id' then n.program_id := p_perubahan->>'program_id'; end if;
  if p_perubahan ? 'minggu' then n.minggu := public.senin((p_perubahan->>'minggu')::date); end if;
  if p_perubahan ? 'sasaran' then n.sasaran := trim(p_perubahan->>'sasaran'); end if;
  if p_perubahan ? 'selesai_bila' then n.selesai_bila := trim(p_perubahan->>'selesai_bila'); end if;
  if p_perubahan ? 'pic_id' then n.pic_id := (p_perubahan->>'pic_id')::uuid; end if;
  if p_perubahan ? 'milestone' then n.milestone := coalesce((p_perubahan->>'milestone')::boolean, false); end if;
  if coalesce(n.sasaran, '') = '' then raise exception 'Sasaran wajib diisi'; end if;
  if coalesce(n.selesai_bila, '') = '' then raise exception '"Selesai bila" wajib diisi'; end if;
  if n.minggu is null then raise exception 'Minggu wajib diisi'; end if;
  if n.pic_id is distinct from g.pic_id and n.pic_id is not null
     and not exists (select 1 from public.pengguna where id = n.pic_id and aktif) then
    raise exception 'PIC tidak ditemukan atau tidak aktif';
  end if;
  update public.target_mingguan set program_id = n.program_id, minggu = n.minggu, sasaran = n.sasaran,
    selesai_bila = n.selesai_bila, pic_id = n.pic_id, milestone = n.milestone
  where id = p_id;
  return public._hasil_target(p_id);
end $$;

-- hapus_target: hanya bila belum dievaluasi dan tidak ada tugas tertaut (dicatat di log_aktivitas)
create or replace function public.hapus_target(p_id uuid, p_sumber text default 'web')
returns boolean language plpgsql set search_path = public as $$
declare g public.v_target; n int;
begin
  perform public._rpc_mulai(p_sumber);
  perform public._cek_manager_target();
  select * into g from public.v_target where id = p_id;
  if not found then raise exception 'Target tidak ditemukan'; end if;
  delete from public.target_mingguan where id = p_id;   -- aturan dijaga trg_jaga_hapus_target
  get diagnostics n = row_count;
  if n = 0 then raise exception 'Anda tidak berhak menghapus target ini'; end if;
  insert into public.log_aktivitas (pengguna_id, aksi, judul, sumber)
  values (auth.uid(), 'menghapus target ' || g.kode, left(g.sasaran, 160), p_sumber::public.sumber_data);
  return true;
end $$;

-- evaluasi_target: mulai Jumat minggu target; catatan wajib bila bukan tercapai;
-- p_bawa hanya untuk sebagian/tidak_tercapai → target baru di minggu berikutnya + tugas open ikut pindah.
-- Mengembalikan target yang dievaluasi, lalu target baru (bila dibawa).
create or replace function public.evaluasi_target(p_id uuid, p_hasil text, p_catatan text default '',
                                                  p_bawa boolean default false, p_sumber text default 'web')
returns setof public.v_target language plpgsql set search_path = public as $$
declare
  g    public.target_mingguan;
  v_id uuid;
  ok   boolean;
begin
  perform public._rpc_mulai(p_sumber);
  perform public._cek_manager_target();
  if p_hasil is null or p_hasil not in ('tercapai','sebagian','tidak_tercapai') then
    raise exception 'Hasil harus tercapai, sebagian, atau tidak_tercapai';
  end if;
  if p_hasil <> 'tercapai' and coalesce(trim(p_catatan), '') = '' then
    raise exception 'Catatan evaluasi wajib diisi bila target tidak tercapai penuh';
  end if;
  if coalesce(p_bawa, false) and p_hasil = 'tercapai' then
    raise exception 'Target yang tercapai tidak perlu dibawa ke minggu berikutnya';
  end if;
  select * into g from public.target_mingguan where id = p_id for update;
  if not found then raise exception 'Target tidak ditemukan'; end if;
  if g.hasil is not null then raise exception 'Target sudah dievaluasi'; end if;
  update public.target_mingguan set hasil = p_hasil, catatan_evaluasi = coalesce(trim(p_catatan), '')
  where id = p_id returning true into ok;
  if ok is null then raise exception 'Anda tidak berhak mengevaluasi target ini'; end if;
  return next public._hasil_target(p_id);

  if coalesce(p_bawa, false) then
    insert into public.target_mingguan (program_id, minggu, sasaran, selesai_bila, pic_id, milestone, asal_id, sumber)
    values (g.program_id, greatest(g.minggu + 7, public.minggu_ini()), g.sasaran, g.selesai_bila, g.pic_id, g.milestone,
            g.id, p_sumber::public.sumber_data)
    returning id into v_id;
    perform set_config('app.aksi', 'target_dibawa', true);
    update public.tugas set target_id = v_id where target_id = p_id and keadaan = 'open';
    perform set_config('app.aksi', '', true);
    return next public._hasil_target(v_id);
  end if;
end $$;

-- tambah_tugas: + p_target_id (bila diisi tanpa program, program diambil dari target)
drop function public.tambah_tugas(text, text, uuid, date, date, boolean, boolean, text, text, uuid, text);
create or replace function public.tambah_tugas(
  p_judul text, p_program_id text default null, p_pic_id uuid default null, p_mulai date default null, p_tenggat date default null,
  p_prioritas boolean default false, p_milestone boolean default false, p_catatan text default '', p_tautan text default '',
  p_dari_arahan_id uuid default null, p_sumber text default 'web', p_target_id uuid default null)
returns public.v_tugas language plpgsql set search_path = public as $$
declare
  saya uuid := auth.uid();
  v_prog text := p_program_id;
  v_pic uuid;
  v_mulai date;
  v_tenggat date;
  v_id uuid;
begin
  perform public._rpc_mulai(p_sumber);
  if coalesce(trim(p_judul), '') = '' then raise exception 'Judul wajib diisi'; end if;
  if p_target_id is not null then
    select program_id into v_prog from public.target_mingguan where id = p_target_id;
    if not found then raise exception 'Target tidak ditemukan'; end if;
    if p_program_id is not null and p_program_id <> v_prog then raise exception 'Target bukan milik program yang dipilih'; end if;
  end if;
  if v_prog is null or not exists (select 1 from public.program where id = v_prog and not arsip) then
    raise exception 'Program tidak ditemukan';
  end if;
  v_pic := coalesce(p_pic_id, saya);
  v_mulai := coalesce(p_mulai, public.hari_ini());
  v_tenggat := coalesce(p_tenggat, v_mulai + 7);
  if v_tenggat < v_mulai then raise exception 'Deadline harus sama dengan atau setelah tanggal mulai'; end if;
  perform public._cek_tautan(p_tautan);
  if coalesce(p_milestone, false) and not public.adalah_manager() then raise exception 'Milestone hanya bisa diisi Manager'; end if;
  insert into public.tugas (program_id, judul, status, prioritas, pic_id, mulai, tenggat, milestone, catatan, tautan,
                            ditugaskan_oleh, ditugaskan_pada, diterima_pada, durasi_status, dari_arahan_id, sumber, dibuat_oleh, target_id)
  values (v_prog, trim(p_judul), case when v_mulai > public.hari_ini() then 'todo' else 'run' end::public.status_tugas,
          case when p_prioritas then 'tinggi' else 'sedang' end::public.prioritas,
          v_pic, v_mulai, v_tenggat, coalesce(p_milestone, false), coalesce(p_catatan, ''), coalesce(p_tautan, ''),
          case when v_pic <> saya then saya end, case when v_pic <> saya then now() end,
          case when v_pic <> saya then now() end,
          case when v_tenggat - v_mulai > 7 then 'disetujui' end::public.status_keputusan,
          p_dari_arahan_id, p_sumber::public.sumber_data, saya, p_target_id)
  returning id into v_id;
  return public._hasil_v(v_id);
end $$;
comment on function public.tambah_tugas is 'Buat tugas (web & bot WA); p_target_id opsional (program ikut target). Mengembalikan baris v_tugas.';

-- ubah_tugas: + target_id. Program diganti tanpa target_id → target dikosongkan.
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
    if k not in ('judul','program_id','pic_id','mulai','tenggat','tenggat_awal','prioritas','milestone','catatan','tautan','target_id') then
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
  if p_perubahan ? 'target_id' then
    n.target_id := (p_perubahan->>'target_id')::uuid;
    if n.target_id is not null and not (p_perubahan ? 'program_id') then
      select program_id into n.program_id from public.target_mingguan where id = n.target_id;
      if not found then raise exception 'Target tidak ditemukan'; end if;
    end if;
  elsif n.program_id is distinct from t.program_id then
    n.target_id := null;
  end if;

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
    target_id = n.target_id,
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
comment on function public.ubah_tugas is 'Ubah tugas; p_perubahan = {judul, program_id, pic_id, mulai, tenggat, tenggat_awal, prioritas, milestone, catatan, tautan, target_id} (hanya yang berubah). Program diganti tanpa target_id → target dikosongkan.';

comment on function public.tambah_target is 'Buat target mingguan (Manager). Minggu ≥ minggu ini, ≤ +8 minggu (milestone +52). Sasaran & "selesai bila" wajib.';
comment on function public.ubah_target is 'Ubah target sebelum dievaluasi (Manager); p_perubahan = {program_id, minggu, sasaran, selesai_bila, pic_id, milestone}.';
comment on function public.hapus_target is 'Hapus target (Manager) bila belum dievaluasi dan tidak ada tugas tertaut; dicatat di log_aktivitas.';
comment on function public.evaluasi_target is 'Evaluasi target (Manager, mulai Jumat): tercapai/sebagian/tidak_tercapai; catatan wajib bila bukan tercapai; p_bawa → target baru minggu berikutnya, tugas open ikut pindah.';

-- =====================================================================
-- G. RLS & HAK
-- =====================================================================
alter table public.target_mingguan enable row level security;
alter table public.target_riwayat enable row level security;
create policy target_baca   on public.target_mingguan for select to authenticated using (public.aktif_saya());
create policy target_tambah on public.target_mingguan for insert to authenticated with check (public.is_manager());
create policy target_ubah   on public.target_mingguan for update to authenticated using (public.is_manager()) with check (public.is_manager());
create policy target_hapus  on public.target_mingguan for delete to authenticated using (public.is_manager());
create policy target_riwayat_baca on public.target_riwayat for select to authenticated using (public.aktif_saya());
revoke all on public.target_mingguan, public.target_riwayat from anon;
revoke insert, update, delete on public.target_riwayat from authenticated;
alter publication supabase_realtime add table public.target_mingguan, public.target_riwayat;

revoke execute on function
  public.senin(date), public.minggu_ini(), public.kode_target(text, date, int),
  public._hasil_target(uuid), public._cek_manager_target(),
  public.tambah_target(text, date, text, text, uuid, boolean, text), public.ubah_target(uuid, jsonb, text),
  public.hapus_target(uuid, text), public.evaluasi_target(uuid, text, text, boolean, text),
  public.tambah_tugas(text, text, uuid, date, date, boolean, boolean, text, text, uuid, text, uuid),
  public.jaga_target(), public.jaga_hapus_target(), public.catat_riwayat_target(), public.cek_target_tugas()
  from anon, public;
revoke execute on function public.jaga_target(), public.jaga_hapus_target(), public.catat_riwayat_target(),
  public.cek_target_tugas() from authenticated;
grant execute on function
  public.senin(date), public.minggu_ini(), public.kode_target(text, date, int),
  public._hasil_target(uuid), public._cek_manager_target(),
  public.tambah_target(text, date, text, text, uuid, boolean, text), public.ubah_target(uuid, jsonb, text),
  public.hapus_target(uuid, text), public.evaluasi_target(uuid, text, text, boolean, text),
  public.tambah_tugas(text, text, uuid, date, date, boolean, boolean, text, text, uuid, text, uuid)
  to authenticated;
