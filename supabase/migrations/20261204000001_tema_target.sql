-- =====================================================================
-- Dashboard SPB · Tema menggantikan program + isian target baru (04/12/2026)
-- Keputusan pengguna 04/12/2026 (docs/spec-tema-target.md):
--  * Lapisan di bawah portofolio = TEMA (jenis pekerjaan), bukan lagi program proyek.
--    Hierarki: Portofolio → Tema → Target mingguan → Tugas. Tabel `program` tetap dipakai (kolom & RPC tidak
--    berganti nama); isinya kini tema. Identitas proyek (Belawan, Gedebage, …) dicatat di Counterpart + Lokasi.
--  * 9 tema per portofolio, kode N.1–N.9 (id sN1–sN9): Kajian · TOR · HoA/MoU/PKS · Kontrak & pengadaan ·
--    Perizinan · Rapat & koordinasi · Survei & uji lapangan · Data & pelaporan · Persuratan & nota dinas.
--    Manager bisa mengubah/mengarsipkan di Pengaturan › Portofolio & tema.
--  * Target: Nama target (kolom sasaran), Outcome (kolom selesai_bila, wajib), Counterpart & Lokasi (baru, opsional,
--    teks bebas; boleh lebih dari satu dipisah koma).
--
--  A. kolom counterpart, lokasi + salin dari target asal saat dibawa
--  B. 35 program lama → 63 tema (id s11–s15, s21–s25, … dipakai ulang; s16–s19, … baru)
--  C. data lama dipetakan ke tema dari teks (target: sasaran + selesai bila; tugas: ikut target, atau dari judul);
--     nomor target dan nomor tugas diurutkan ulang per tema (kode tugas berubah, mis. 1.2-1 → 1.2-3)
--  D. riwayat target mencatat counterpart & lokasi
--  E. v_target + kolom counterpart, lokasi
--  F. RPC tambah_target (p_counterpart, p_lokasi) dan ubah_target (counterpart, lokasi); pesan Nama target/Outcome
--  G. hak eksekusi
-- =====================================================================

-- =====================================================================
-- A. KOLOM
-- =====================================================================
alter table public.target_mingguan
  add column counterpart text not null default '' check (length(counterpart) <= 300),
  add column lokasi      text not null default '' check (length(lokasi) <= 300);
comment on column public.target_mingguan.counterpart is 'Pihak mitra/lawan kerja (mis. EBTKE, UI, PLN IP); teks bebas, boleh lebih dari satu dipisah koma. Opsional.';
comment on column public.target_mingguan.lokasi is 'Lokasi pekerjaan (mis. PLTU Suralaya); teks bebas, boleh lebih dari satu dipisah koma. Opsional.';
comment on column public.target_mingguan.sasaran is 'Nama target (tampilan: "Nama target").';
comment on column public.target_mingguan.selesai_bila is 'Outcome: hasil yang bisa dicek saat target dinyatakan tercapai (tampilan: "Outcome"; dulu "Selesai bila"). Wajib.';

-- target dibawa ke minggu berikutnya: counterpart & lokasi ikut (putuskan_target hanya menyalin kolom lama)
create or replace function public.salin_asal_target() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.asal_id is not null and new.counterpart = '' and new.lokasi = '' then
    select a.counterpart, a.lokasi into new.counterpart, new.lokasi from public.target_mingguan a where a.id = new.asal_id;
    new.counterpart := coalesce(new.counterpart, '');
    new.lokasi := coalesce(new.lokasi, '');
  end if;
  return new;
end $$;
create trigger trg_salin_asal_target before insert on public.target_mingguan
  for each row execute function public.salin_asal_target();

-- =====================================================================
-- B. TEMA (tabel program)
-- =====================================================================
create temporary table _tema (k int primary key, nama text, deskripsi text);
insert into _tema values
  (1, 'Kajian',                  'Kajian, studi, analisis, KKP, model keuangan, harga keekonomian, usulan harga, FS, LCOE, regulasi'),
  (2, 'TOR',                     'TOR, kerangka acuan kerja, KAK, spesifikasi teknis'),
  (3, 'HoA/MoU/PKS',             'HoA, MoU, PKS, term sheet, kesepakatan, perjanjian kerja sama, paraf'),
  (4, 'Kontrak & pengadaan',     'Kontrak, pengadaan, tender, PO, amandemen, negosiasi, tanda tangan kontrak'),
  (5, 'Perizinan',               'Izin, perizinan, AMDAL, UKL-UPL, TUKS, persetujuan instansi'),
  (6, 'Rapat & koordinasi',      'Rapat, koordinasi, rakor, paparan, notulen, FGD, workshop, audiensi'),
  (7, 'Survei & uji lapangan',   'Survei, kunjungan, site visit, uji bakar, uji coba, verifikasi lapangan'),
  (8, 'Data & pelaporan',        'Data, rekap, rekonsiliasi, realisasi, laporan, pemetaan, monitoring, KPI'),
  (9, 'Persuratan & nota dinas', 'Nota dinas, surat, persuratan, disposisi, undangan');

-- tema dari teks: aturan pertama yang cocok menang; tidak cocok → Data & pelaporan
create function pg_temp.tema_dari_teks(t text) returns int language sql immutable as $$
  select case
    when t ~* '\m(tor|kak|kerangka acuan)\M'                                   then 2
    when t ~* '\m(hoa|mou|term sheet|kesepakatan|perjanjian kerja sama)\M'      then 3
    when t ~* '\m(nota dinas|surat|disposisi)\M'                                then 9
    when t ~* '\m(izin|perizinan|amdal|ukl-upl|tuks)\M'                         then 5
    when t ~* '\m(kontrak|pengadaan|tender|amandemen|negosiasi)\M'              then 4
    when t ~* '\m(rapat|koordinasi|rakor|paparan|notulen|fgd|workshop)\M'       then 6
    when t ~* '\m(survei|kunjungan|site visit|uji bakar|uji coba)\M'            then 7
    when t ~* '\m(kajian|studi|analisis|model keuangan|keekonomian|usulan harga|harga jual|fs|kkp|lcoe|regulasi)\M' then 1
    else 8 end
$$;

-- kode tema = <kode portofolio>.<k>; id = s<kode portofolio><k> (s11–s15 dst. dipakai ulang agar tautan lama tetap sah)
update public.program set arsip = true where not arsip;   -- bebaskan kode aktif (indeks unik kode where not arsip)
insert into public.program (id, portofolio_id, kode, nama, deskripsi, pj_id, target, urut, arsip)
select 's' || po.kode || t.k, po.id, po.kode || '.' || t.k, t.nama, t.deskripsi, null, null, t.k - 1, false
from public.portofolio po cross join _tema t
where not po.arsip and po.kode ~ '^[1-9]$'
on conflict (id) do update set portofolio_id = excluded.portofolio_id, kode = excluded.kode, nama = excluded.nama,
  deskripsi = excluded.deskripsi, pj_id = null, target = null, urut = excluded.urut, arsip = false;

-- =====================================================================
-- C. DATA LAMA → TEMA (trigger penjaga/riwayat dilewati; isi target & tugas tidak berubah selain tema & nomor)
-- =====================================================================
alter table public.target_mingguan disable trigger trg_jaga_target;
alter table public.target_mingguan disable trigger trg_riwayat_target;
alter table public.tugas disable trigger trg_jaga_tugas;
alter table public.tugas disable trigger trg_nomor_tugas;
alter table public.tugas disable trigger trg_riwayat_tugas;
alter table public.tugas disable trigger trg_hitung_target;
alter table public.tugas disable trigger trg_cek_target_tugas;

-- target: tema dari nama target (bila tidak cocok: dari outcome), di portofolio yang sama; nomor diurutkan ulang per (tema, minggu).
-- Satu UPDATE per tabel agar constraint nomor unik terpenuhi di akhir pernyataan (juga tanpa transaksi).
with b as (
  select g.id, g.minggu, g.dibuat_pada, g.no,
         's' || po.kode || case when pg_temp.tema_dari_teks(g.sasaran) <> 8 then pg_temp.tema_dari_teks(g.sasaran)
                              else pg_temp.tema_dari_teks(g.selesai_bila) end as tema
  from public.target_mingguan g
  join public.program pr on pr.id = g.program_id
  join public.portofolio po on po.id = pr.portofolio_id),
n as (select id, tema, row_number() over (partition by tema, minggu order by dibuat_pada, no, id)::int as no from b)
update public.target_mingguan g set program_id = n.tema, no = n.no
from n where n.id = g.id;

-- tugas: ikut tema targetnya; tanpa target → tema dari judul, di portofolio yang sama; nomor diurutkan ulang per tema
with b as (
  select t.id, t.dibuat_pada, t.no,
         coalesce(g.program_id, 's' || po.kode || pg_temp.tema_dari_teks(t.judul)) as tema
  from public.tugas t
  join public.program pr on pr.id = t.program_id
  join public.portofolio po on po.id = pr.portofolio_id
  left join public.target_mingguan g on g.id = t.target_id),
n as (select id, tema, row_number() over (partition by tema order by dibuat_pada, no, id)::int as no from b)
update public.tugas t set program_id = n.tema, no = n.no
from n where n.id = t.id;

drop table _tema;

-- periksa constraint nomor unik (deferrable) sekarang: ALTER TABLE ditolak selama masih ada pemeriksaan tertunda
set constraints all immediate;

alter table public.target_mingguan enable trigger trg_jaga_target;
alter table public.target_mingguan enable trigger trg_riwayat_target;
alter table public.tugas enable trigger trg_jaga_tugas;
alter table public.tugas enable trigger trg_nomor_tugas;
alter table public.tugas enable trigger trg_riwayat_tugas;
alter table public.tugas enable trigger trg_hitung_target;
alter table public.tugas enable trigger trg_cek_target_tugas;

insert into public.log_aktivitas (pengguna_id, aksi, judul, sumber)
select null, 'mengganti program dengan tema (9 tema per portofolio); target & tugas dipetakan ulang',
       (select count(*) from public.target_mingguan) || ' target, ' || (select count(*) from public.tugas) || ' tugas', 'sistem'
where exists (select 1 from public.target_mingguan) or exists (select 1 from public.tugas);

-- =====================================================================
-- D. RIWAYAT TARGET (+ counterpart, lokasi)
-- =====================================================================
create or replace function public.catat_riwayat_target() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  kol text[] := array['program_id','minggu','sasaran','selesai_bila','counterpart','lokasi','pic_id','milestone',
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
                               'counterpart', new.counterpart, 'lokasi', new.lokasi),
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

-- counterpart & lokasi = isi target: hanya boleh diubah sebelum tercapai/diputuskan (jaga_target tidak memeriksanya)
create or replace function public.jaga_isi_target() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.hasil is not null and (new.counterpart, new.lokasi) is distinct from (old.counterpart, old.lokasi) then
    raise exception 'Target yang sudah tercapai atau diputuskan tidak bisa diubah';
  end if;
  new.counterpart := trim(new.counterpart);
  new.lokasi := trim(new.lokasi);
  return new;
end $$;
create trigger trg_jaga_isi_target before update of counterpart, lokasi on public.target_mingguan
  for each row execute function public.jaga_isi_target();

-- =====================================================================
-- E. VIEW v_target (+ counterpart, lokasi di akhir)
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
  g.counterpart, g.lokasi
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
comment on column public.v_target.program is 'Nama tema (tabel program berisi tema sejak 04/12/2026).';
comment on column public.v_target.sasaran is 'Nama target.';
comment on column public.v_target.selesai_bila is 'Outcome target.';

-- =====================================================================
-- F. RPC
-- =====================================================================
drop function public.tambah_target(text, date, text, text, uuid, boolean, text);
create function public.tambah_target(
  p_program_id text, p_minggu date, p_sasaran text, p_selesai_bila text,
  p_pic_id uuid default null, p_milestone boolean default false, p_sumber text default 'web',
  p_counterpart text default '', p_lokasi text default '')
returns public.v_target language plpgsql set search_path = public as $$
declare v_id uuid; v_pic uuid := coalesce(p_pic_id, auth.uid());
begin
  perform public._rpc_mulai(p_sumber);
  perform public._cek_manager_target();
  if p_program_id is null then raise exception 'Tema wajib dipilih'; end if;
  if coalesce(trim(p_sasaran), '') = '' then raise exception 'Nama target wajib diisi'; end if;
  if coalesce(trim(p_selesai_bila), '') = '' then raise exception 'Outcome wajib diisi'; end if;
  if p_minggu is null then raise exception 'Minggu wajib diisi'; end if;
  if v_pic is null then raise exception 'PIC target wajib diisi'; end if;
  if not exists (select 1 from public.pengguna where id = v_pic and aktif) then
    raise exception 'PIC tidak ditemukan atau tidak aktif';
  end if;
  insert into public.target_mingguan (program_id, minggu, sasaran, selesai_bila, pic_id, milestone, sumber, counterpart, lokasi)
  values (p_program_id, public.senin(p_minggu), trim(p_sasaran), trim(p_selesai_bila), v_pic,
          coalesce(p_milestone, false), p_sumber::public.sumber_data,
          coalesce(trim(p_counterpart), ''), coalesce(trim(p_lokasi), ''))
  returning id into v_id;
  return public._hasil_target(v_id);
end $$;
comment on function public.tambah_target is 'Buat target mingguan (Manager). p_program_id = tema; p_sasaran = nama target; p_selesai_bila = outcome (wajib); counterpart & lokasi opsional. Minggu ≥ minggu ini, ≤ +8 minggu (milestone +52). PIC wajib (kosong = pembuat).';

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
    if k not in ('program_id','minggu','sasaran','selesai_bila','pic_id','milestone','counterpart','lokasi') then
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
  if n.program_id is null then raise exception 'Tema wajib dipilih'; end if;
  if coalesce(n.sasaran, '') = '' then raise exception 'Nama target wajib diisi'; end if;
  if coalesce(n.selesai_bila, '') = '' then raise exception 'Outcome wajib diisi'; end if;
  if n.minggu is null then raise exception 'Minggu wajib diisi'; end if;
  if n.pic_id is null then raise exception 'PIC target wajib diisi'; end if;
  if n.pic_id is distinct from g.pic_id and not exists (select 1 from public.pengguna where id = n.pic_id and aktif) then
    raise exception 'PIC tidak ditemukan atau tidak aktif';
  end if;
  update public.target_mingguan set program_id = n.program_id, minggu = n.minggu, sasaran = n.sasaran,
    selesai_bila = n.selesai_bila, pic_id = n.pic_id, milestone = n.milestone,
    counterpart = n.counterpart, lokasi = n.lokasi
  where id = p_id;
  return public._hasil_target(p_id);
end $$;
comment on function public.ubah_target is 'Ubah target sebelum tercapai/diputuskan (Manager); p_perubahan = {program_id (tema), minggu, sasaran (nama target), selesai_bila (outcome), pic_id, milestone, counterpart, lokasi}. PIC & outcome wajib.';

-- =====================================================================
-- G. HAK
-- =====================================================================
revoke execute on function public.salin_asal_target(), public.jaga_isi_target() from anon, public, authenticated;
revoke execute on function public.tambah_target(text, date, text, text, uuid, boolean, text, text, text) from anon, public;
grant execute on function public.tambah_target(text, date, text, text, uuid, boolean, text, text, text) to authenticated;
