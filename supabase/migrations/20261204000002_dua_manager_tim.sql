-- =====================================================================
-- Dashboard SPB · Dua Manager dan dua tim (04/12/2026, docs/spec-dua-manager-tim.md §5, sesi 2)
--  * Tabel tim (renstra = Renstra, pengbis = Pengbis); pengguna.tim_id = tim asal (null untuk VP, Sekretaris VP,
--    dan pengguna yang belum diatur). Diubah Super Admin di Pengaturan › Pengguna.
--  * target_mingguan.manager_id = Manager penanggung jawab target (wajib; bawaan pembuat; target dibawa ikut
--    Manager target asal). Hanya Manager aktif (adalah_manager_id: superadmin + penerima_eskalasi + aktif).
--    Dialihkan hanya oleh Manager penanggung jawab saat ini (atau siapa pun Manager bila Manager lama sudah
--    tidak aktif/bukan Manager lagi). Dijaga trigger jaga_manager_target, berlaku juga untuk tulis tabel langsung.
--  * Model Manager TIDAK berubah (is_manager()/adalah_manager()); dua Manager aktif sekaligus sama-sama Manager.
--  * Target lama: manager_id = pembuat bila Manager, selain itu Manager aktif sekarang (yang paling lama), lalu
--    pembuat / PIC sebagai cadangan terakhir.
--
--  A. tabel tim + pengguna.tim_id (+ penjaga: hanya Super Admin)
--  B. target_mingguan.manager_id + isi data lama + trigger
--  C. riwayat target mencatat manager_id
--  D. v_target + manager_id, manager, manager_tim_id (di akhir)
--  E. RPC tambah_target (p_manager_id) dan ubah_target (manager_id)
--  F. RLS & hak
-- =====================================================================

-- =====================================================================
-- A. TIM
-- =====================================================================
create table public.tim (
  id          text primary key check (id ~ '^[a-z0-9_]{2,30}$'),
  nama        text not null unique check (length(trim(nama)) between 1 and 60),
  urut        int  not null default 0,
  dibuat_pada timestamptz not null default now()
);
comment on table public.tim is 'Tim asal pengguna di SPB (Renstra, Pengbis). Menentukan Manager tim asal untuk review, eskalasi, dan notifikasi.';
insert into public.tim (id, nama, urut) values ('renstra', 'Renstra', 1), ('pengbis', 'Pengbis', 2);

alter table public.pengguna add column tim_id text references public.tim(id) on update cascade;
comment on column public.pengguna.tim_id is 'Tim asal (tim.id). Null untuk VP, Sekretaris VP, atau yang belum diatur. Diubah Super Admin.';
create index pengguna_tim on public.pengguna(tim_id) where tim_id is not null;

-- jaga_pengguna lama tidak memeriksa tim_id: tim hanya diubah Super Admin
create or replace function public.jaga_tim_pengguna() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and new.tim_id is distinct from old.tim_id and not public.adalah_superadmin() then
    raise exception 'Tim diubah oleh Super Admin';
  end if;
  return new;
end $$;
create trigger trg_jaga_tim_pengguna before update of tim_id on public.pengguna
  for each row execute function public.jaga_tim_pengguna();

-- =====================================================================
-- B. MANAGER PENANGGUNG JAWAB TARGET
-- =====================================================================
alter table public.target_mingguan add column manager_id uuid references public.pengguna(id);
comment on column public.target_mingguan.manager_id is 'Manager penanggung jawab target (wajib; bawaan pembuat; dibawa ikut target asal). Terpisah dari PIC target. Hanya Manager aktif.';

-- isi target lama (penjaga & riwayat dilewati; isi lain tidak berubah)
alter table public.target_mingguan disable trigger trg_jaga_target;
alter table public.target_mingguan disable trigger trg_riwayat_target;
update public.target_mingguan g set manager_id = coalesce(
  case when public.adalah_manager_id(g.dibuat_oleh) then g.dibuat_oleh end,
  (select p.id from public.pengguna p where p.aktif and p.peran = 'superadmin' and p.penerima_eskalasi
   order by p.dibuat_pada, p.id limit 1),
  g.dibuat_oleh, g.pic_id)
where g.manager_id is null;
set constraints all immediate;
alter table public.target_mingguan enable trigger trg_jaga_target;
alter table public.target_mingguan enable trigger trg_riwayat_target;
alter table public.target_mingguan alter column manager_id set not null;
create index target_manager on public.target_mingguan(manager_id);

-- Nama trigger trg_manager_target berjalan SETELAH trg_jaga_target (urutan abjad), sehingga dibuat_oleh sudah terisi.
create or replace function public.jaga_manager_target() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  saya uuid := auth.uid();
  m    uuid;
begin
  if tg_op = 'INSERT' then
    if new.manager_id is null and new.asal_id is not null then
      select a.manager_id into m from public.target_mingguan a where a.id = new.asal_id;
      if public.adalah_manager_id(m) then new.manager_id := m; end if;
    end if;
    if new.manager_id is null and public.adalah_manager_id(saya) then new.manager_id := saya; end if;
    if new.manager_id is null and public.adalah_manager_id(new.dibuat_oleh) then new.manager_id := new.dibuat_oleh; end if;
    if new.manager_id is null then raise exception 'Manager penanggung jawab wajib diisi'; end if;
    if not public.adalah_manager_id(new.manager_id) then
      raise exception 'Manager penanggung jawab harus Manager aktif';
    end if;
    return new;
  end if;
  if new.manager_id is not distinct from old.manager_id then return new; end if;
  if old.hasil is not null then raise exception 'Target yang sudah tercapai atau diputuskan tidak bisa diubah'; end if;
  if new.manager_id is null then raise exception 'Manager penanggung jawab wajib diisi'; end if;
  if not public.adalah_manager_id(new.manager_id) then
    raise exception 'Manager penanggung jawab harus Manager aktif';
  end if;
  if saya is not null and saya <> old.manager_id and public.adalah_manager_id(old.manager_id) then
    raise exception 'Manager penanggung jawab hanya bisa dialihkan oleh %',
      (select nama from public.pengguna where id = old.manager_id);
  end if;
  return new;
end $$;
create trigger trg_manager_target before insert or update of manager_id on public.target_mingguan
  for each row execute function public.jaga_manager_target();

-- =====================================================================
-- C. RIWAYAT TARGET (+ manager_id)
-- =====================================================================
create or replace function public.catat_riwayat_target() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  kol text[] := array['program_id','minggu','sasaran','selesai_bila','counterpart','lokasi','manager_id','pic_id','milestone',
                      'hasil','catatan_evaluasi','tercapai_otomatis'];
  k  text;
  jo jsonb;
  jn jsonb;
  ub jsonb := '{}'::jsonb;
  a  text;
  oto boolean := coalesce(current_setting('app.target_otomatis', true), '') = '1';
  s  public.sumber_data := case when oto then 'sistem'
                                else coalesce(nullif(current_setting('app.sumber', true), ''),
                                              case when auth.uid() is null then 'sistem' else 'web' end) end::public.sumber_data;
begin
  if tg_op = 'INSERT' then
    insert into public.target_riwayat (target_id, aksi, rincian, oleh, sumber)
    values (new.id, case when new.asal_id is null then 'dibuat' else 'dibawa' end,
            jsonb_build_object('sasaran', new.sasaran, 'minggu', new.minggu, 'pic_id', new.pic_id,
                               'milestone', new.milestone, 'asal_id', new.asal_id,
                               'counterpart', new.counterpart, 'lokasi', new.lokasi,
                               'manager_id', new.manager_id),
            coalesce(auth.uid(), new.dibuat_oleh), s);
    return new;
  end if;
  jo := to_jsonb(old); jn := to_jsonb(new);
  foreach k in array kol loop
    if jo -> k is distinct from jn -> k then ub := ub || jsonb_build_object(k, jsonb_build_array(jo -> k, jn -> k)); end if;
  end loop;
  if ub = '{}'::jsonb then return new; end if;
  a := case
    when old.hasil is null and new.hasil = 'tercapai' and oto then 'tercapai_otomatis'
    when old.hasil is null and new.hasil = 'tercapai' then 'ditandai_tercapai'
    when old.hasil = 'tercapai' and new.hasil is null and oto then 'dibuka_lagi'
    when old.hasil = 'tercapai' and new.hasil is null then 'tercapai_dibatalkan'
    when old.hasil is null and new.hasil is not null then 'diputuskan'
    else 'diubah' end;
  insert into public.target_riwayat (target_id, aksi, rincian, oleh, sumber)
  values (new.id, a, ub, case when oto then null else auth.uid() end, s);
  return new;
end $$;

-- =====================================================================
-- D. VIEW v_target (+ manager_id, manager, manager_tim_id di akhir)
-- =====================================================================
create or replace view public.v_target with (security_invoker = true) as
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
       else 'perlu_keputusan' end                      as status,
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
  g.sumber, g.dibuat_oleh, g.dibuat_pada, g.diubah_oleh, g.diubah_pada,
  g.tercapai_otomatis,
  case when g.hasil = 'tercapai' then (g.dievaluasi_pada at time zone 'Asia/Jakarta')::date end as tercapai_tanggal,
  coalesce(n.n_ditutup_oke, 0)    as n_ditutup_oke,
  (g.hasil is null and g.minggu < w.mi)                as perlu_keputusan,
  (g.hasil is null and w.d >= g.minggu + 4)            as bisa_diputuskan,
  g.counterpart, g.lokasi,
  g.manager_id, mg.nama as manager, mg.tim_id as manager_tim_id
from public.target_mingguan g
cross join (select public.minggu_ini() as mi, public.hari_ini() as d) w
join public.program pr on pr.id = g.program_id
join public.portofolio po on po.id = pr.portofolio_id
left join public.pengguna pic on pic.id = g.pic_id
left join public.pengguna ev on ev.id = g.dievaluasi_oleh
left join public.pengguna mg on mg.id = g.manager_id
left join public.target_mingguan a on a.id = g.asal_id
left join public.program apr on apr.id = a.program_id
left join lateral (
  select count(*)::int as n_tugas,
         count(*) filter (where t.keadaan = 'closed' and t.review = 'ok' and t.hasil_tutup = 'selesai')::int as n_oke,
         count(*) filter (where t.keadaan = 'closed' and t.review = 'ok')::int as n_ditutup_oke,
         count(*) filter (where t.keadaan = 'open')::int as n_open,
         count(*) filter (where t.keadaan = 'open' and t.terkendala_sejak is not null and trim(t.kendala) <> '')::int as n_kendala,
         count(*) filter (where t.keadaan = 'open' and t.tenggat < w.d)::int as n_lewat_deadline
  from public.tugas t where t.target_id = g.id) n on true;
comment on column public.v_target.manager_id is 'Manager penanggung jawab target.';

-- =====================================================================
-- E. RPC
-- =====================================================================
drop function public.tambah_target(text, date, text, text, uuid, boolean, text, text, text);
create function public.tambah_target(
  p_program_id text, p_minggu date, p_sasaran text, p_selesai_bila text,
  p_pic_id uuid default null, p_milestone boolean default false, p_sumber text default 'web',
  p_counterpart text default '', p_lokasi text default '', p_manager_id uuid default null)
returns public.v_target language plpgsql set search_path = public as $$
declare v_id uuid; v_pic uuid := coalesce(p_pic_id, auth.uid()); v_mgr uuid := coalesce(p_manager_id, auth.uid());
begin
  perform public._rpc_mulai(p_sumber);
  perform public._cek_manager_target();
  if p_program_id is null then raise exception 'Project wajib dipilih'; end if;
  if coalesce(trim(p_sasaran), '') = '' then raise exception 'Nama target wajib diisi'; end if;
  if coalesce(trim(p_selesai_bila), '') = '' then raise exception 'Outcome wajib diisi'; end if;
  if p_minggu is null then raise exception 'Minggu wajib diisi'; end if;
  if v_pic is null then raise exception 'PIC target wajib diisi'; end if;
  if not exists (select 1 from public.pengguna where id = v_pic and aktif) then
    raise exception 'PIC tidak ditemukan atau tidak aktif';
  end if;
  if not public.adalah_manager_id(v_mgr) then raise exception 'Manager penanggung jawab harus Manager aktif'; end if;
  insert into public.target_mingguan (program_id, minggu, sasaran, selesai_bila, pic_id, milestone, sumber, counterpart, lokasi, manager_id)
  values (p_program_id, public.senin(p_minggu), trim(p_sasaran), trim(p_selesai_bila), v_pic,
          coalesce(p_milestone, false), p_sumber::public.sumber_data,
          coalesce(trim(p_counterpart), ''), coalesce(trim(p_lokasi), ''), v_mgr)
  returning id into v_id;
  return public._hasil_target(v_id);
end $$;
comment on function public.tambah_target is 'Buat target mingguan (Manager). p_program_id = project; p_sasaran = nama target; p_selesai_bila = outcome (wajib); counterpart & lokasi opsional; p_manager_id = Manager penanggung jawab (kosong = pembuat). Minggu ≥ minggu ini, ≤ +8 minggu (milestone +52). PIC wajib (kosong = pembuat).';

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
    if k not in ('program_id','minggu','sasaran','selesai_bila','pic_id','milestone','counterpart','lokasi','manager_id') then
      raise exception 'Field tidak dikenal: %', k;
    end if;
  end loop;
  select * into g from public.target_mingguan where id = p_id for update;
  if not found then raise exception 'Target tidak ditemukan'; end if;
  if g.hasil is not null then raise exception 'Target yang sudah tercapai atau diputuskan tidak bisa diubah'; end if;
  n := g;
  if p_perubahan ? 'program_id' then n.program_id := p_perubahan->>'program_id'; end if;
  if p_perubahan ? 'minggu' then n.minggu := public.senin((p_perubahan->>'minggu')::date); end if;
  if p_perubahan ? 'sasaran' then n.sasaran := trim(p_perubahan->>'sasaran'); end if;
  if p_perubahan ? 'selesai_bila' then n.selesai_bila := trim(p_perubahan->>'selesai_bila'); end if;
  if p_perubahan ? 'pic_id' then n.pic_id := (p_perubahan->>'pic_id')::uuid; end if;
  if p_perubahan ? 'milestone' then n.milestone := coalesce((p_perubahan->>'milestone')::boolean, false); end if;
  if p_perubahan ? 'counterpart' then n.counterpart := coalesce(trim(p_perubahan->>'counterpart'), ''); end if;
  if p_perubahan ? 'lokasi' then n.lokasi := coalesce(trim(p_perubahan->>'lokasi'), ''); end if;
  if p_perubahan ? 'manager_id' then n.manager_id := (p_perubahan->>'manager_id')::uuid; end if;
  if n.program_id is null then raise exception 'Project wajib dipilih'; end if;
  if coalesce(n.sasaran, '') = '' then raise exception 'Nama target wajib diisi'; end if;
  if coalesce(n.selesai_bila, '') = '' then raise exception 'Outcome wajib diisi'; end if;
  if n.minggu is null then raise exception 'Minggu wajib diisi'; end if;
  if n.pic_id is null then raise exception 'PIC target wajib diisi'; end if;
  if n.manager_id is null then raise exception 'Manager penanggung jawab wajib diisi'; end if;
  if n.pic_id is distinct from g.pic_id and not exists (select 1 from public.pengguna where id = n.pic_id and aktif) then
    raise exception 'PIC tidak ditemukan atau tidak aktif';
  end if;
  update public.target_mingguan set program_id = n.program_id, minggu = n.minggu, sasaran = n.sasaran,
    selesai_bila = n.selesai_bila, pic_id = n.pic_id, milestone = n.milestone,
    counterpart = n.counterpart, lokasi = n.lokasi, manager_id = n.manager_id
  where id = p_id;
  return public._hasil_target(p_id);
end $$;
comment on function public.ubah_target is 'Ubah target sebelum tercapai/diputuskan (Manager); p_perubahan = {program_id (project), minggu, sasaran (nama target), selesai_bila (outcome), pic_id, milestone, counterpart, lokasi, manager_id}. manager_id hanya dialihkan oleh Manager penanggung jawab saat ini.';

-- =====================================================================
-- F. RLS & HAK
-- =====================================================================
alter table public.tim enable row level security;
create policy tim_baca  on public.tim for select to authenticated using (public.aktif_saya());
create policy tim_tulis on public.tim for all to authenticated using (public.adalah_superadmin()) with check (public.adalah_superadmin());
revoke all on public.tim from anon;
alter publication supabase_realtime add table public.tim;

revoke execute on function public.jaga_tim_pengguna(), public.jaga_manager_target() from anon, public, authenticated;
revoke execute on function public.tambah_target(text, date, text, text, uuid, boolean, text, text, text, uuid) from anon, public;
grant execute on function public.tambah_target(text, date, text, text, uuid, boolean, text, text, text, uuid) to authenticated;
