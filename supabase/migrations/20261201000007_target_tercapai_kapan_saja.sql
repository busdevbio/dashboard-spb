-- =====================================================================
-- Dashboard SPB · target mingguan langkah 2b: revisi aturan target (01/12/2026)
-- docs/spec-portofolio-target-mingguan.md §1.6, §3, §4 (revisi).
--
--  A. kolom: hasil = tercapai / dibawa / tidak_tercapai / null ('sebagian' → 'dibawa');
--     catatan wajib hanya untuk tidak_tercapai; pic_id wajib; tercapai_otomatis
--  B. trigger penjaga target (transisi hasil baru) + riwayat target (aksi baru, sumber 'sistem')
--  C. tercapai otomatis: trigger di tugas menghitung ulang target terkait
--  D. view v_target: status rencana / berjalan / perlu_keputusan / tercapai / dibawa / tidak_tercapai
--  E. RPC: tandai_tercapai, batal_tercapai, putuskan_target; tambah_target (PIC default pembuat),
--     ubah_target (PIC wajib); evaluasi_target lama jadi pembungkus sementara (drop di langkah 4)
--  F. hak eksekusi
--
-- Aturan (spec §1.6 revisi):
--  * Target tercapai KAPAN SAJA: otomatis saat semua tugas tertaut (≥ 1) ditutup dan dinilai oke, atau ditandai
--    Manager (tandai_tercapai; bisa dibatalkan dengan batal_tercapai).
--  * Target tercapai otomatis kembali berjalan bila mendapat tugas baru / tugasnya dibuka lagi. Target yang ditandai
--    manual tidak diubah oleh trigger. Setelah batal_tercapai, trigger baru menandai ulang pada perubahan tugas berikutnya.
--  * Keputusan akhir minggu (mulai Jumat minggu target, Asia/Jakarta) hanya untuk target yang belum tercapai:
--    bawa ke minggu berikutnya (hasil 'dibawa') atau tidak tercapai (catatan wajib).
-- =====================================================================

-- =====================================================================
-- A. KOLOM
-- =====================================================================
alter table public.target_mingguan add column tercapai_otomatis boolean not null default false;
comment on column public.target_mingguan.tercapai_otomatis is
  'true bila hasil tercapai diisi sistem (semua tugas tertaut ditutup dan dinilai oke); false bila ditandai Manager.';

-- data lama: 'sebagian' → 'dibawa'; PIC kosong → pembuat (production 01/12/2026: 0 target). Trigger dilewati.
alter table public.target_mingguan disable trigger trg_jaga_target;
alter table public.target_mingguan disable trigger trg_riwayat_target;
alter table public.target_mingguan drop constraint if exists target_mingguan_hasil_check;
alter table public.target_mingguan drop constraint if exists target_catatan_evaluasi;
update public.target_mingguan set hasil = 'dibawa' where hasil = 'sebagian';
update public.target_mingguan set pic_id = dibuat_oleh where pic_id is null;
alter table public.target_mingguan enable trigger trg_jaga_target;
alter table public.target_mingguan enable trigger trg_riwayat_target;

alter table public.target_mingguan
  add constraint target_mingguan_hasil_check check (hasil in ('tercapai','dibawa','tidak_tercapai')),
  add constraint target_catatan_evaluasi check (hasil is distinct from 'tidak_tercapai' or length(trim(catatan_evaluasi)) > 0),
  add constraint target_otomatis_tercapai check (not tercapai_otomatis or hasil = 'tercapai');
alter table public.target_mingguan alter column pic_id set not null;

comment on column public.target_mingguan.hasil is
  'tercapai (otomatis atau ditandai Manager, kapan saja) / dibawa (keputusan akhir minggu: dibawa ke minggu berikutnya) / tidak_tercapai (keputusan akhir minggu, catatan wajib) / null = belum diputuskan.';
comment on column public.target_mingguan.catatan_evaluasi is 'Catatan keputusan; wajib bila tidak_tercapai.';
comment on column public.target_mingguan.pic_id is 'PIC utama target; wajib (tambah_target memakai pembuat bila kosong).';
comment on column public.target_mingguan.dievaluasi_oleh is 'Yang menandai tercapai / memutuskan; null bila tercapai otomatis.';
comment on column public.target_mingguan.dievaluasi_pada is 'Waktu tercapai / diputuskan.';

-- =====================================================================
-- B. TRIGGER PENJAGA & RIWAYAT TARGET
-- =====================================================================
-- app.target_otomatis = '1' hanya dipasang oleh _hitung_target (security definer) saat sistem menandai/membuka
-- target. Pengguna biasa tidak bisa memakainya untuk melewati aturan karena RLS target tetap is_manager().
create or replace function public.jaga_target() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  saya uuid := auth.uid();
  oto  boolean := coalesce(current_setting('app.target_otomatis', true), '') = '1';
  mi   date := public.minggu_ini();
  isi  boolean;   -- isi target (bukan hasil) berubah
begin
  if saya is not null and not oto and not public.is_manager() then
    raise exception 'Hanya Manager yang bisa membuat, mengubah, atau memutuskan target';
  end if;

  if tg_op = 'INSERT' then
    if new.hasil is not null or new.tercapai_otomatis then raise exception 'Target baru belum bisa tercapai atau diputuskan'; end if;
    if new.pic_id is null then raise exception 'PIC target wajib diisi'; end if;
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
    new.diubah_oleh := saya;
    new.diubah_pada := now();
    return new;
  end if;

  -- UPDATE
  if (new.dibuat_oleh, new.dibuat_pada, new.asal_id, new.kali_dibawa)
     is distinct from (old.dibuat_oleh, old.dibuat_pada, old.asal_id, old.kali_dibawa) then
    raise exception 'Pembuat dan asal target tidak bisa diubah';
  end if;
  isi := (new.program_id, new.minggu, new.sasaran, new.selesai_bila, new.pic_id, new.milestone)
         is distinct from (old.program_id, old.minggu, old.sasaran, old.selesai_bila, old.pic_id, old.milestone);
  if oto and isi then raise exception 'Sistem hanya mengubah hasil target'; end if;
  if isi then
    if old.hasil is not null then raise exception 'Target yang sudah tercapai atau diputuskan tidak bisa diubah'; end if;
    if new.hasil is not null then raise exception 'Ubah target dan keputusan dilakukan terpisah'; end if;
    if new.pic_id is null then raise exception 'PIC target wajib diisi'; end if;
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

  -- hasil: null → tercapai (kapan saja) · null → dibawa / tidak_tercapai (mulai Jumat) · tercapai → null (batal / dibuka lagi)
  if new.hasil is distinct from old.hasil then
    if old.hasil is null then
      if new.hasil <> 'tercapai' and saya is not null and not oto and public.hari_ini() < new.minggu + 4 then
        raise exception 'Keputusan bawa / tidak tercapai baru bisa mulai Jumat minggu target (%)', to_char(new.minggu + 4, 'DD/MM/YYYY');
      end if;
      new.tercapai_otomatis := oto and new.hasil = 'tercapai';
      new.catatan_evaluasi := trim(new.catatan_evaluasi);
      new.dievaluasi_oleh := case when oto then null else coalesce(saya, new.dievaluasi_oleh) end;
      new.dievaluasi_pada := now();
    elsif old.hasil = 'tercapai' and new.hasil is null then
      if oto and not old.tercapai_otomatis then raise exception 'Target yang ditandai Manager tidak dibuka lagi oleh sistem'; end if;
      new.tercapai_otomatis := false;
      new.catatan_evaluasi := '';
      new.dievaluasi_oleh := null;
      new.dievaluasi_pada := null;
    elsif old.hasil = 'tercapai' then
      raise exception 'Target sudah tercapai; batalkan dulu sebelum memutuskan lain';
    else
      raise exception 'Target sudah diputuskan (%) dan tidak bisa diubah', old.hasil;
    end if;
  elsif old.hasil is not null then
    if (new.catatan_evaluasi, new.tercapai_otomatis, new.dievaluasi_oleh, new.dievaluasi_pada)
       is distinct from (old.catatan_evaluasi, old.tercapai_otomatis, old.dievaluasi_oleh, old.dievaluasi_pada) then
      raise exception 'Target yang sudah tercapai atau diputuskan tidak bisa diubah';
    end if;
  else
    new.tercapai_otomatis := false;
    new.dievaluasi_oleh := null;
    new.dievaluasi_pada := null;
  end if;

  if saya is not null and not oto then new.diubah_oleh := saya; end if;
  new.diubah_pada := now();
  return new;
end $$;

create or replace function public.catat_riwayat_target() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  kol text[] := array['program_id','minggu','sasaran','selesai_bila','pic_id','milestone','hasil','catatan_evaluasi','tercapai_otomatis'];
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
                               'milestone', new.milestone, 'asal_id', new.asal_id),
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
-- C. TERCAPAI OTOMATIS
-- =====================================================================
-- Hitung ulang satu target dari tugasnya:
--  * hasil null, ≥ 1 tugas, semua ditutup dan dinilai oke → tercapai (otomatis)
--  * tercapai otomatis, syarat tidak lagi terpenuhi (tugas baru / dibuka lagi / tugas dilepas) → null
--  * tercapai yang ditandai Manager, dibawa, tidak_tercapai: tidak diubah
create or replace function public._hitung_target(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  g    public.target_mingguan;
  semua_ok boolean;
begin
  if p_id is null then return; end if;
  select * into g from public.target_mingguan where id = p_id for update;
  if not found then return; end if;
  if not (g.hasil is null or (g.hasil = 'tercapai' and g.tercapai_otomatis)) then return; end if;
  select count(*) > 0 and bool_and(t.keadaan = 'closed' and t.review = 'ok') into semua_ok
  from public.tugas t where t.target_id = p_id;
  semua_ok := coalesce(semua_ok, false);
  if (g.hasil is null and semua_ok) or (g.hasil is not null and not semua_ok) then
    perform set_config('app.target_otomatis', '1', true);
    begin
      update public.target_mingguan
      set hasil = case when semua_ok then 'tercapai' end, catatan_evaluasi = ''
      where id = p_id;
    exception when others then
      perform set_config('app.target_otomatis', '', true);
      raise;
    end;
    perform set_config('app.target_otomatis', '', true);
  end if;
end $$;
comment on function public._hitung_target is
  'Internal: tandai target tercapai otomatis bila semua tugas tertaut (≥ 1) ditutup & oke; buka lagi target tercapai otomatis bila tidak lagi. Dipanggil trigger tugas.';

create or replace function public.hitung_target_tugas() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform public._hitung_target(new.target_id);
  elsif tg_op = 'DELETE' then
    perform public._hitung_target(old.target_id);
  elsif (new.keadaan, new.review, new.target_id) is distinct from (old.keadaan, old.review, old.target_id) then
    perform public._hitung_target(new.target_id);
    if old.target_id is distinct from new.target_id then perform public._hitung_target(old.target_id); end if;
  end if;
  return null;
end $$;
create trigger trg_hitung_target after insert or update of keadaan, review, target_id or delete on public.tugas
  for each row execute function public.hitung_target_tugas();

-- Penautan tugas: target berjalan/rencana yang belum tercapai/diputuskan, atau tercapai OTOMATIS (tugas baru
-- membuka lagi target itu). Target yang ditandai Manager / dibawa / tidak tercapai tidak bisa menerima tugas baru.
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
     and (tg.minggu < public.minggu_ini() or not (tg.hasil is null or (tg.hasil = 'tercapai' and tg.tercapai_otomatis))) then
    raise exception 'Tugas hanya bisa ditautkan ke target yang sedang berjalan atau direncanakan (belum ditandai tercapai atau diputuskan)';
  end if;
  return new;
end $$;

-- =====================================================================
-- D. VIEW v_target (kolom baru di akhir)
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
  (g.hasil is null and w.d >= g.minggu + 4)            as bisa_diputuskan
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
         count(*) filter (where t.keadaan = 'closed' and t.review = 'ok')::int as n_ditutup_oke,
         count(*) filter (where t.keadaan = 'open')::int as n_open,
         count(*) filter (where t.keadaan = 'open' and t.terkendala_sejak is not null and trim(t.kendala) <> '')::int as n_kendala,
         count(*) filter (where t.keadaan = 'open' and t.tenggat < w.d)::int as n_lewat_deadline
  from public.tugas t where t.target_id = g.id) n on true;
comment on view public.v_target is 'Target mingguan lengkap: kode (mis. 1.2/M49), status (rencana/berjalan/perlu_keputusan/tercapai/dibawa/tidak_tercapai), PIC, dibawa n×, tercapai otomatis, progres tugas. Mengikuti RLS pemanggil. Dipakai web, bot WA, dan laporan.';
comment on column public.v_target.status is 'Diturunkan: hasil bila sudah tercapai/diputuskan; selain itu rencana (minggu > minggu ini), berjalan (minggu ini), perlu_keputusan (minggu sudah lewat).';
comment on column public.v_target.n_oke is 'Tugas tertaut yang ditutup Selesai dan dinilai oke.';
comment on column public.v_target.n_ditutup_oke is 'Tugas tertaut yang ditutup (Selesai atau Tidak bisa) dan dinilai oke; syarat tercapai otomatis = n_ditutup_oke = n_tugas ≥ 1.';
comment on column public.v_target.tercapai_tanggal is 'Tanggal tercapai (WIB), null bila belum tercapai.';
comment on column public.v_target.bisa_diputuskan is 'true bila belum tercapai/diputuskan dan sudah Jumat minggu target atau sesudahnya (putuskan_target boleh).';

-- =====================================================================
-- E. RPC (security invoker: RLS + trigger penjaga tetap berlaku)
-- =====================================================================
create or replace function public._cek_manager_target() returns void
language plpgsql stable set search_path = public as $$
begin
  if not public.is_manager() then raise exception 'Hanya Manager yang bisa membuat, mengubah, atau memutuskan target'; end if;
end $$;

-- tambah_target: PIC kosong → pembuat (Manager)
create or replace function public.tambah_target(
  p_program_id text, p_minggu date, p_sasaran text, p_selesai_bila text,
  p_pic_id uuid default null, p_milestone boolean default false, p_sumber text default 'web')
returns public.v_target language plpgsql set search_path = public as $$
declare v_id uuid; v_pic uuid := coalesce(p_pic_id, auth.uid());
begin
  perform public._rpc_mulai(p_sumber);
  perform public._cek_manager_target();
  if coalesce(trim(p_sasaran), '') = '' then raise exception 'Sasaran wajib diisi'; end if;
  if coalesce(trim(p_selesai_bila), '') = '' then raise exception '"Selesai bila" wajib diisi'; end if;
  if p_minggu is null then raise exception 'Minggu wajib diisi'; end if;
  if v_pic is null then raise exception 'PIC target wajib diisi'; end if;
  if not exists (select 1 from public.pengguna where id = v_pic and aktif) then
    raise exception 'PIC tidak ditemukan atau tidak aktif';
  end if;
  insert into public.target_mingguan (program_id, minggu, sasaran, selesai_bila, pic_id, milestone, sumber)
  values (p_program_id, public.senin(p_minggu), trim(p_sasaran), trim(p_selesai_bila), v_pic,
          coalesce(p_milestone, false), p_sumber::public.sumber_data)
  returning id into v_id;
  return public._hasil_target(v_id);
end $$;
comment on function public.tambah_target is 'Buat target mingguan (Manager). Minggu ≥ minggu ini, ≤ +8 minggu (milestone +52). Sasaran & "selesai bila" wajib; PIC wajib (kosong = pembuat).';

-- ubah_target: hanya sebelum tercapai/diputuskan; PIC tidak boleh dikosongkan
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
  if g.hasil is not null then raise exception 'Target yang sudah tercapai atau diputuskan tidak bisa diubah'; end if;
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
  if n.pic_id is null then raise exception 'PIC target wajib diisi'; end if;
  if n.pic_id is distinct from g.pic_id and not exists (select 1 from public.pengguna where id = n.pic_id and aktif) then
    raise exception 'PIC tidak ditemukan atau tidak aktif';
  end if;
  update public.target_mingguan set program_id = n.program_id, minggu = n.minggu, sasaran = n.sasaran,
    selesai_bila = n.selesai_bila, pic_id = n.pic_id, milestone = n.milestone
  where id = p_id;
  return public._hasil_target(p_id);
end $$;
comment on function public.ubah_target is 'Ubah target sebelum tercapai/diputuskan (Manager); p_perubahan = {program_id, minggu, sasaran, selesai_bila, pic_id, milestone}. PIC wajib.';

-- tandai_tercapai: Manager, kapan saja, selama target belum tercapai / diputuskan
create or replace function public.tandai_tercapai(p_id uuid, p_catatan text default '', p_sumber text default 'web')
returns public.v_target language plpgsql set search_path = public as $$
declare g public.target_mingguan; ok boolean;
begin
  perform public._rpc_mulai(p_sumber);
  perform public._cek_manager_target();
  select * into g from public.target_mingguan where id = p_id for update;
  if not found then raise exception 'Target tidak ditemukan'; end if;
  if g.hasil = 'tercapai' then raise exception 'Target sudah tercapai'; end if;
  if g.hasil is not null then raise exception 'Target sudah diputuskan (%)', replace(g.hasil, '_', ' '); end if;
  update public.target_mingguan set hasil = 'tercapai', catatan_evaluasi = coalesce(trim(p_catatan), '')
  where id = p_id returning true into ok;
  if ok is null then raise exception 'Anda tidak berhak mengubah target ini'; end if;
  return public._hasil_target(p_id);
end $$;
comment on function public.tandai_tercapai is 'Manager menandai target tercapai (kapan saja, selama belum tercapai/diputuskan). Tugas open tetap tertaut.';

-- batal_tercapai: Manager; tercapai (manual atau otomatis) → belum tercapai. Trigger baru menandai ulang
-- pada perubahan tugas berikutnya.
create or replace function public.batal_tercapai(p_id uuid, p_sumber text default 'web')
returns public.v_target language plpgsql set search_path = public as $$
declare g public.target_mingguan; ok boolean;
begin
  perform public._rpc_mulai(p_sumber);
  perform public._cek_manager_target();
  select * into g from public.target_mingguan where id = p_id for update;
  if not found then raise exception 'Target tidak ditemukan'; end if;
  if g.hasil is distinct from 'tercapai' then raise exception 'Hanya target yang tercapai yang bisa dibatalkan'; end if;
  update public.target_mingguan set hasil = null where id = p_id returning true into ok;
  if ok is null then raise exception 'Anda tidak berhak mengubah target ini'; end if;
  return public._hasil_target(p_id);
end $$;
comment on function public.batal_tercapai is 'Manager membatalkan status tercapai (manual atau otomatis); target kembali berjalan/perlu keputusan.';

-- putuskan_target: Manager, mulai Jumat minggu target, hanya target yang belum tercapai.
--  'bawa'           → hasil 'dibawa' + target baru di max(minggu + 1, minggu ini) (sasaran, selesai bila, PIC, milestone
--                     sama; asal_id; kali_dibawa + 1); tugas open ikut pindah. Catatan opsional.
--  'tidak_tercapai' → hasil 'tidak_tercapai'; catatan wajib.
-- Mengembalikan target yang diputuskan, lalu target baru (bila dibawa).
create or replace function public.putuskan_target(p_id uuid, p_keputusan text, p_catatan text default '', p_sumber text default 'web')
returns setof public.v_target language plpgsql set search_path = public as $$
declare
  g    public.target_mingguan;
  v_id uuid;
  ok   boolean;
begin
  perform public._rpc_mulai(p_sumber);
  perform public._cek_manager_target();
  if p_keputusan is null or p_keputusan not in ('bawa','tidak_tercapai') then
    raise exception 'Keputusan harus bawa atau tidak_tercapai';
  end if;
  if p_keputusan = 'tidak_tercapai' and coalesce(trim(p_catatan), '') = '' then
    raise exception 'Catatan wajib diisi bila target tidak tercapai';
  end if;
  select * into g from public.target_mingguan where id = p_id for update;
  if not found then raise exception 'Target tidak ditemukan'; end if;
  if g.hasil = 'tercapai' then raise exception 'Target sudah tercapai; tidak perlu diputuskan'; end if;
  if g.hasil is not null then raise exception 'Target sudah diputuskan (%)', replace(g.hasil, '_', ' '); end if;
  if public.hari_ini() < g.minggu + 4 then
    raise exception 'Keputusan bawa / tidak tercapai baru bisa mulai Jumat minggu target (%)', to_char(g.minggu + 4, 'DD/MM/YYYY');
  end if;
  update public.target_mingguan
  set hasil = case when p_keputusan = 'bawa' then 'dibawa' else 'tidak_tercapai' end,
      catatan_evaluasi = coalesce(trim(p_catatan), '')
  where id = p_id returning true into ok;
  if ok is null then raise exception 'Anda tidak berhak memutuskan target ini'; end if;
  return next public._hasil_target(p_id);

  if p_keputusan = 'bawa' then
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
comment on function public.putuskan_target is 'Keputusan akhir minggu (Manager, mulai Jumat) untuk target yang belum tercapai: bawa (target baru minggu berikutnya, tugas open ikut pindah) atau tidak_tercapai (catatan wajib).';

-- evaluasi_target LAMA: pembungkus sementara (web tidak memakainya lagi; drop di target langkah 4).
--  tercapai → tandai_tercapai; sebagian / dibawa → putuskan bawa; tidak_tercapai → putuskan (bawa bila p_bawa).
create or replace function public.evaluasi_target(p_id uuid, p_hasil text, p_catatan text default '',
                                                  p_bawa boolean default false, p_sumber text default 'web')
returns setof public.v_target language plpgsql set search_path = public as $$
begin
  if p_hasil is null or p_hasil not in ('tercapai','sebagian','dibawa','tidak_tercapai') then
    raise exception 'Hasil harus tercapai, dibawa, atau tidak_tercapai';
  end if;
  if p_hasil = 'tercapai' then
    if coalesce(p_bawa, false) then raise exception 'Target yang tercapai tidak perlu dibawa ke minggu berikutnya'; end if;
    return next public.tandai_tercapai(p_id, p_catatan, p_sumber);
    return;
  end if;
  return query select * from public.putuskan_target(p_id,
    case when p_hasil in ('sebagian','dibawa') or coalesce(p_bawa, false) then 'bawa' else 'tidak_tercapai' end,
    p_catatan, p_sumber);
end $$;
comment on function public.evaluasi_target is 'USANG (target langkah 2b): pembungkus tandai_tercapai / putuskan_target. Dihapus di target langkah 4.';

-- =====================================================================
-- F. HAK
-- =====================================================================
revoke execute on function
  public.tandai_tercapai(uuid, text, text), public.batal_tercapai(uuid, text),
  public.putuskan_target(uuid, text, text, text),
  public._hitung_target(uuid), public.hitung_target_tugas()
  from anon, public;
revoke execute on function public._hitung_target(uuid), public.hitung_target_tugas() from authenticated;
grant execute on function
  public.tandai_tercapai(uuid, text, text), public.batal_tercapai(uuid, text),
  public.putuskan_target(uuid, text, text, text)
  to authenticated;
