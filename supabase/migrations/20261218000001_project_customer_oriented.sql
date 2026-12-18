-- =====================================================================
-- Dashboard SPB · Project customer oriented, tahap A (18/12/2026, docs/spec-customer-oriented.md §3–§4)
--  Project (tabel program) = inisiatif dengan stakeholder dan lokasi, memakai template tahap. Setiap tahap
--  template = satu TARGET KUNCI (◆); tahap project = urutan tertinggi target kunci yang tercapai. Target lain =
--  TARGET PENDUKUNG (aturan target mingguan yang ada). Jenis pekerjaan (9 project lama) turun menjadi label
--  activity (tugas.jenis_pekerjaan).
--
--  HANYA MENAMBAH (langkah 1). Tampilan lama tetap jalan: kolom baru berdefault, project lama tetap bisa dipakai
--  sampai dipetakan (langkah 3), dan pembuatan program lewat tampilan lama tetap menjadi project jenis lama.
--
--  A. template tahap (+ seed, PERLU DISAHKAN MANAGER), stakeholder, lokasi, pg_trgm
--  B. program: jenis, template_id, pic_id, status, alasan_status, dibuat_oleh; project lama → kode N.J1–N.J9;
--     project "N.0 Tanpa project" per portofolio; program_stakeholder, program_lokasi, program_riwayat
--  C. target_mingguan: jenis (kunci/pendukung), template_milestone_id, urutan_tahap, menuju_id, bukti_url;
--     minggu boleh null hanya untuk target kunci
--  D. tugas.jenis_pekerjaan (+ isi data lama, tebakan dari judul)
--  E. trigger penjaga (target kunci, status project, Tanpa project, isi project)
--  F. view v_target, v_tugas (kolom baru di akhir), v_project, v_riwayat_stakeholder
--  G. RPC project, stakeholder, lokasi, template, jadwalkan_target_kunci, tandai_tercapai (+ bukti),
--     putuskan_target (kunci), tambah_tugas / ubah_tugas (+ jenis_pekerjaan)
--  H. RLS & hak
-- =====================================================================

create schema if not exists extensions;
create extension if not exists pg_trgm with schema extensions;
grant usage on schema extensions to authenticated;   -- di Supabase sudah ada; perlu untuk database uji

-- =====================================================================
-- A. TEMPLATE TAHAP, STAKEHOLDER, LOKASI
-- =====================================================================
create table public.template_tahap (
  id     text primary key check (id ~ '^[a-z0-9_]{2,30}$'),
  nama   text not null check (length(trim(nama)) between 1 and 60),
  urut   int  not null default 0,
  aktif  boolean not null default true
);
comment on table public.template_tahap is 'Template tahap project: komersial (offtake), fasilitas (pengembangan fasilitas), internal (tanpa tahap). Diubah Manager.';

create table public.template_milestone (
  id            uuid primary key default gen_random_uuid(),
  template_id   text not null references public.template_tahap(id),
  urutan        int  not null check (urutan between 1 and 30),
  nama          text not null check (length(trim(nama)) between 1 and 120),
  outcome_baku  text not null check (length(trim(outcome_baku)) between 1 and 500),
  bukti_wajib   boolean not null default true,
  bukti_ket     text not null default '' check (length(bukti_ket) <= 200),
  aktif         boolean not null default true,
  diubah_oleh   uuid references public.pengguna(id),
  diubah_pada   timestamptz not null default now(),
  constraint template_milestone_urutan unique (template_id, urutan) deferrable initially deferred
);
comment on table public.template_milestone is 'Tahap (milestone ◆) per template. Membuat project = satu target kunci per tahap aktif. Mengubah tahap hanya berlaku untuk project baru (target kunci menyimpan salinan nama & outcome).';
comment on column public.template_milestone.bukti_wajib is 'true = target kunci tahap ini wajib punya bukti_url saat ditandai tercapai.';
comment on column public.template_milestone.bukti_ket is 'Jenis bukti yang diharapkan (mis. berita acara TVV).';

-- Seed: CONTOH dari prompt 18/12/2026, perlu disahkan Manager (status sah di pengaturan.template_tahap_disahkan).
insert into public.template_tahap (id, nama, urut) values
  ('komersial', 'Komersial / offtake', 1), ('fasilitas', 'Pengembangan fasilitas', 2), ('internal', 'Internal / kajian', 3);
insert into public.template_milestone (template_id, urutan, nama, outcome_baku, bukti_wajib, bukti_ket) values
  ('komersial', 1, 'Prospek teridentifikasi',          'Calon mitra/offtaker, kebutuhan, dan PIC mitra tercatat',            false, ''),
  ('komersial', 2, 'Kajian/FS selesai',                 'Kajian/FS final disetujui internal',                                 true,  'Dokumen kajian/FS final'),
  ('komersial', 3, 'MoU/HoA ditandatangani',            'MoU/HoA ditandatangani kedua pihak',                                 true,  'MoU/HoA bertanda tangan'),
  ('komersial', 4, 'Kesepakatan komersial',             'Harga, volume, dan skema komersial disepakati',                     true,  'Notulen/term sheet yang disepakati'),
  ('komersial', 5, 'Kontrak ditandatangani',            'Kontrak ditandatangani kedua pihak',                                 true,  'Kontrak bertanda tangan'),
  ('komersial', 6, 'Persiapan selesai (izin, pengadaan)', 'Izin dan pengadaan yang dibutuhkan untuk mulai pasok selesai',     true,  'Izin/dokumen pengadaan'),
  ('komersial', 7, 'Pengiriman perdana/COD',            'Pengiriman perdana diterima atau COD tercapai',                      true,  'Berita acara pengiriman perdana/COD'),
  ('komersial', 8, 'Operasi rutin',                     'Pasokan/operasi berjalan rutin sesuai kontrak',                     true,  'Laporan realisasi bulanan'),
  ('fasilitas', 1, 'Usulan disetujui',                  'Usulan pengembangan fasilitas disetujui VP',                         true,  'Nota dinas disetujui VP'),
  ('fasilitas', 2, 'KKP/TVV selesai',                   'KKP/TVV selesai dan hasilnya diterima',                              true,  'Berita acara TVV'),
  ('fasilitas', 3, 'Persetujuan investasi',             'Investasi disetujui sesuai kewenangan',                              true,  'Surat persetujuan investasi'),
  ('fasilitas', 4, 'Kontrak pengadaan ditandatangani',  'Kontrak pengadaan/EPC ditandatangani',                               true,  'Kontrak bertanda tangan'),
  ('fasilitas', 5, 'Konstruksi selesai',                'Konstruksi selesai dan diserahterimakan',                            true,  'BAST'),
  ('fasilitas', 6, 'Operasi perdana',                   'Fasilitas beroperasi perdana',                                       true,  'Berita acara operasi perdana');

create table public.stakeholder (
  id           uuid primary key default gen_random_uuid(),
  nama         text not null check (length(trim(nama)) between 2 and 120),
  alias        text[] not null default '{}',
  jenis        text not null check (jenis in ('pln_group','bumn_bumd','swasta','pemerintah_regulator',
                                              'akademisi_konsultan','bumdesa_koperasi_kelompok')),
  digabung_ke  uuid references public.stakeholder(id),
  dibuat_oleh  uuid references public.pengguna(id),
  dibuat_pada  timestamptz not null default now(),
  diubah_pada  timestamptz not null default now(),
  check (digabung_ke is distinct from id)
);
comment on table public.stakeholder is 'Master stakeholder (customer, offtaker, mitra). Diubah Manager; duplikat digabung (digabung_ke) dan tidak ditawarkan lagi.';
create unique index stakeholder_nama_aktif on public.stakeholder (lower(trim(nama))) where digabung_ke is null;
create index stakeholder_nama_trgm on public.stakeholder using gin (lower(nama) extensions.gin_trgm_ops);

create table public.lokasi (
  id           uuid primary key default gen_random_uuid(),
  nama         text not null check (length(trim(nama)) between 2 and 120),
  jenis        text not null check (jenis in ('pembangkit','kawasan_kabupaten','fasilitas_pihak_lain','lainnya')),
  digabung_ke  uuid references public.lokasi(id),
  dibuat_oleh  uuid references public.pengguna(id),
  dibuat_pada  timestamptz not null default now(),
  diubah_pada  timestamptz not null default now(),
  check (digabung_ke is distinct from id)
);
comment on table public.lokasi is 'Master lokasi (pembangkit, kawasan/kabupaten, fasilitas pihak lain). Tanpa kota/provinsi. Diubah Manager; duplikat digabung.';
create unique index lokasi_nama_aktif on public.lokasi (lower(trim(nama))) where digabung_ke is null;
create index lokasi_nama_trgm on public.lokasi using gin (lower(nama) extensions.gin_trgm_ops);

-- =====================================================================
-- B. PROGRAM = PROJECT
-- =====================================================================
alter table public.program
  add column jenis          text not null default 'jenis_pekerjaan_lama'
                            check (jenis in ('inisiatif','jenis_pekerjaan_lama','tanpa_project')),
  add column template_id    text references public.template_tahap(id),
  add column pic_id         uuid references public.pengguna(id),
  add column status         text not null default 'aktif' check (status in ('aktif','ditunda','dihentikan')),
  add column alasan_status  text not null default '' check (length(alasan_status) <= 500),
  add column dibuat_oleh    uuid references public.pengguna(id),
  add constraint program_alasan_status check (status = 'aktif' or length(trim(alasan_status)) > 0),
  add constraint program_inisiatif_lengkap check (jenis <> 'inisiatif' or (template_id is not null and pic_id is not null));
comment on column public.program.jenis is
  'inisiatif = project customer oriented (stakeholder, lokasi, template tahap); jenis_pekerjaan_lama = 9 project jenis pekerjaan (04/12/2026), dipetakan lalu diarsipkan; tanpa_project = N.0 Tanpa project per portofolio. Bawaan jenis_pekerjaan_lama selama transisi agar tampilan lama tetap bisa menambah program; project baru lewat RPC tambah_project.';
comment on column public.program.pic_id is 'PIC project (inisiatif). pj_id lama tidak dipakai.';
comment on column public.program.status is 'aktif / ditunda / dihentikan. Selain aktif: tidak bisa diberi target atau activity baru; alasan_status wajib.';

-- 9 project jenis pekerjaan lama: kode N.k → N.Jk (project baru memakai N.1, N.2, …)
update public.program set kode = regexp_replace(kode, '^([0-9]+)\.([0-9])$', '\1.J\2')
where kode ~ '^[0-9]+\.[0-9]$';

-- N.0 Tanpa project per portofolio (id sN0)
insert into public.program (id, portofolio_id, kode, nama, deskripsi, urut, arsip, jenis)
select 's' || po.kode || '0', po.id, po.kode || '.0', 'Tanpa project', 'Pekerjaan sekali selesai di luar project', -1, false, 'tanpa_project'
from public.portofolio po
where po.kode ~ '^[1-9]$'
on conflict (id) do nothing;

create table public.program_stakeholder (
  program_id      text not null references public.program(id) on delete cascade,
  stakeholder_id  uuid not null references public.stakeholder(id),
  urutan          int  not null default 1 check (urutan >= 1),
  primary key (program_id, stakeholder_id)
);
comment on table public.program_stakeholder is 'Stakeholder project; urutan 1 = stakeholder utama.';
create index program_stakeholder_sh on public.program_stakeholder(stakeholder_id);

create table public.program_lokasi (
  program_id  text not null references public.program(id) on delete cascade,
  lokasi_id   uuid not null references public.lokasi(id),
  primary key (program_id, lokasi_id)
);
comment on table public.program_lokasi is 'Lokasi project (minimal satu untuk project inisiatif).';
create index program_lokasi_lok on public.program_lokasi(lokasi_id);

create table public.program_riwayat (
  id          uuid primary key default gen_random_uuid(),
  program_id  text not null references public.program(id) on delete cascade,
  aksi        text not null,
  rincian     jsonb not null default '{}',
  oleh        uuid references public.pengguna(id),
  sumber      public.sumber_data not null default 'web',
  pada        timestamptz not null default now()
);
comment on table public.program_riwayat is 'Riwayat project inisiatif (hanya tambah): dibuat, diubah, status, stakeholder/lokasi diubah. Ditulis trigger & RPC.';
create index program_riwayat_prog on public.program_riwayat(program_id, pada);

-- =====================================================================
-- C. TARGET: KUNCI / PENDUKUNG
-- =====================================================================
alter table public.target_mingguan
  add column jenis                  text not null default 'pendukung' check (jenis in ('kunci','pendukung')),
  add column template_milestone_id  uuid references public.template_milestone(id),
  add column urutan_tahap           int,
  add column menuju_id              uuid references public.target_mingguan(id) on delete set null,
  add column bukti_url              text not null default '' check (length(bukti_url) <= 500),
  add constraint target_kunci_lengkap check ((jenis = 'kunci') = (template_milestone_id is not null and urutan_tahap is not null)),
  add constraint target_minggu_kunci check (minggu is not null or jenis = 'kunci'),
  add constraint target_kunci_tidak_dibawa check (jenis = 'pendukung' or (asal_id is null and hasil is distinct from 'dibawa'));
alter table public.target_mingguan alter column minggu drop not null;
create unique index target_kunci_unik on public.target_mingguan(program_id, template_milestone_id) where jenis = 'kunci';
create index target_menuju on public.target_mingguan(menuju_id) where menuju_id is not null;
comment on column public.target_mingguan.jenis is 'kunci = milestone ◆ tahap project (dari template; hanya ditandai Manager, bukti sesuai tahap, tidak tercapai otomatis, tidak dilanjutkan tetapi dijadwalkan ulang); pendukung = target mingguan biasa.';
comment on column public.target_mingguan.minggu is 'Senin minggu target. Null hanya untuk target kunci yang belum dijadwalkan.';
comment on column public.target_mingguan.urutan_tahap is 'Target kunci: salinan template_milestone.urutan saat dibuat.';
comment on column public.target_mingguan.menuju_id is 'Target pendukung: target kunci tujuan (tahap berikutnya yang belum tercapai saat dibuat; target lanjutan menyalin dari asal). Tidak bergeser setelah tahap lulus.';
comment on column public.target_mingguan.bukti_url is 'Link bukti (https) saat target kunci ditandai tercapai; wajib bila tahapnya bukti_wajib.';

-- =====================================================================
-- D. JENIS PEKERJAAN DI ACTIVITY
-- =====================================================================
alter table public.tugas add column jenis_pekerjaan text check (jenis_pekerjaan in (
  'kajian','tor','hoa_mou_pks','kontrak_pengadaan','perizinan','rapat_koordinasi','survei_uji_lapangan',
  'data_pelaporan','persuratan_nota_dinas'));
comment on column public.tugas.jenis_pekerjaan is 'Label jenis pekerjaan (9 pilihan; dulu project). Diisi form; kosong → ditebak dari project lama atau judul.';
create index tugas_jenis_pekerjaan on public.tugas(jenis_pekerjaan);

create or replace function public.jenis_pekerjaan_ke(k int) returns text
language sql immutable set search_path = public as $$
  select (array['kajian','tor','hoa_mou_pks','kontrak_pengadaan','perizinan','rapat_koordinasi',
                'survei_uji_lapangan','data_pelaporan','persuratan_nota_dinas'])[k] $$;
comment on function public.jenis_pekerjaan_ke(int) is 'Jenis pekerjaan ke-k (1–9, urutan project lama N.Jk).';

-- tebakan dari teks: aturan pertama yang cocok menang (sama dengan pemetaan tema 04/12/2026); tidak cocok → null
create or replace function public.tebak_jenis_pekerjaan(t text) returns text
language sql immutable set search_path = public as $$
  select case
    when t ~* '\m(tor|kak|kerangka acuan)\M'                                   then 'tor'
    when t ~* '\m(hoa|mou|pks|term sheet|kesepakatan|perjanjian kerja sama)\M' then 'hoa_mou_pks'
    when t ~* '\m(nota dinas|surat|disposisi)\M'                                then 'persuratan_nota_dinas'
    when t ~* '\m(izin|perizinan|amdal|ukl-upl|tuks)\M'                         then 'perizinan'
    when t ~* '\m(kontrak|pengadaan|tender|amandemen|negosiasi)\M'              then 'kontrak_pengadaan'
    when t ~* '\m(rapat|koordinasi|rakor|paparan|notulen|fgd|workshop|audiensi)\M' then 'rapat_koordinasi'
    when t ~* '\m(survei|kunjungan|site visit|uji bakar|uji coba)\M'            then 'survei_uji_lapangan'
    when t ~* '\m(kajian|studi|analisis|model keuangan|keekonomian|usulan harga|harga jual|fs|kkp|lcoe|regulasi)\M' then 'kajian'
    when t ~* '\m(data|rekap|rekonsiliasi|realisasi|laporan|monitoring)\M'      then 'data_pelaporan'
    end $$;
comment on function public.tebak_jenis_pekerjaan(text) is 'Tebak jenis pekerjaan dari judul activity (kata kunci); null bila tidak cocok.';

-- data lama: jenis pekerjaan = urutan k project lama (id sNk)
alter table public.tugas disable trigger user;
update public.tugas t set jenis_pekerjaan = public.jenis_pekerjaan_ke(substr(t.program_id, 3, 1)::int)
from public.program p
where p.id = t.program_id and p.jenis = 'jenis_pekerjaan_lama' and t.program_id ~ '^s[1-9][1-9]$';
update public.tugas set jenis_pekerjaan = public.tebak_jenis_pekerjaan(judul) where jenis_pekerjaan is null;
alter table public.tugas enable trigger user;

-- =====================================================================
-- E. TRIGGER PENJAGA
-- =====================================================================
-- E1. Target (menggantikan jaga_target 20261201000007): + kunci/pendukung, minggu null, status project,
--     Tanpa project, menuju_id, bukti.
create or replace function public.jaga_target() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  saya uuid := auth.uid();
  oto  boolean := coalesce(current_setting('app.target_otomatis', true), '') = '1';
  mi   date := public.minggu_ini();
  isi  boolean;
  pr   public.program;
  tm   public.template_milestone;
  maks int;
begin
  if saya is not null and not oto and not public.is_manager() then
    raise exception 'Hanya Manager yang bisa membuat, mengubah, atau memutuskan target';
  end if;

  if tg_op = 'INSERT' then
    if new.hasil is not null or new.tercapai_otomatis then raise exception 'Target baru belum bisa tercapai atau diputuskan'; end if;
    if new.pic_id is null then raise exception 'PIC target wajib diisi'; end if;
    select * into pr from public.program where id = new.program_id and not arsip;
    if not found then raise exception 'Program tidak ditemukan'; end if;
    if pr.jenis = 'tanpa_project' then raise exception 'Activity tanpa project tidak punya target'; end if;
    if new.jenis = 'kunci' then
      if new.asal_id is not null then raise exception 'Target kunci tidak dilanjutkan; jadwalkan ulang'; end if;
      select * into tm from public.template_milestone where id = new.template_milestone_id;
      if not found or tm.template_id is distinct from pr.template_id then
        raise exception 'Tahap bukan bagian dari template project ini';
      end if;
      new.urutan_tahap := tm.urutan;
      new.menuju_id := null;
      new.milestone := true;
    else
      if new.template_milestone_id is not null then raise exception 'Target pendukung tidak menunjuk tahap template'; end if;
      new.urutan_tahap := null;
      if new.minggu is null then raise exception 'Minggu wajib diisi'; end if;
      if new.asal_id is null and pr.status <> 'aktif' then
        raise exception 'Project % sedang %; target baru tidak bisa ditambahkan', pr.kode, pr.status;
      end if;
      if new.asal_id is not null then
        select a.menuju_id into new.menuju_id from public.target_mingguan a where a.id = new.asal_id;
      else
        select k.id into new.menuju_id from public.target_mingguan k
        where k.program_id = new.program_id and k.jenis = 'kunci' and k.hasil is null
        order by k.urutan_tahap limit 1;
      end if;
    end if;
    if saya is not null and new.minggu is not null then
      if new.minggu < mi then raise exception 'Target tidak bisa dibuat untuk minggu yang sudah lewat'; end if;
      maks := case when new.milestone or new.jenis = 'kunci' then 52 else 8 end;
      if new.minggu > mi + maks * 7 then
        raise exception '%', case when maks = 52 then 'Milestone maksimal 52 minggu ke depan'
                                 else 'Target biasa maksimal 8 minggu ke depan (milestone ◆ maksimal 52 minggu)' end;
      end if;
    end if;
    if saya is not null then
      new.dibuat_oleh := saya;
      new.dibuat_pada := now();
    end if;
    if new.asal_id is not null then
      new.kali_dibawa := coalesce((select kali_dibawa from public.target_mingguan where id = new.asal_id), 0) + 1;
    else
      new.kali_dibawa := 0;
    end if;
    if new.minggu is null then
      new.no := 1;
    else
      perform pg_advisory_xact_lock(hashtext('target_no:' || new.program_id || ':' || new.minggu));
      select coalesce(max(no), 0) + 1 into new.no from public.target_mingguan
      where program_id = new.program_id and minggu = new.minggu and id <> new.id;
    end if;
    perform public._cek_tautan(new.bukti_url);
    new.diubah_oleh := saya;
    new.diubah_pada := now();
    return new;
  end if;

  -- UPDATE
  if (new.dibuat_oleh, new.dibuat_pada, new.asal_id, new.kali_dibawa)
     is distinct from (old.dibuat_oleh, old.dibuat_pada, old.asal_id, old.kali_dibawa) then
    raise exception 'Pembuat dan asal target tidak bisa diubah';
  end if;
  -- menuju_id boleh menjadi null (target kunci tujuannya terhapus saat template diganti: on delete set null)
  if saya is not null and ((new.jenis, new.template_milestone_id, new.urutan_tahap)
       is distinct from (old.jenis, old.template_milestone_id, old.urutan_tahap)
     or (new.menuju_id is not null and new.menuju_id is distinct from old.menuju_id)) then
    raise exception 'Jenis target dan tahapnya tidak bisa diubah';
  end if;
  isi := (new.program_id, new.minggu, new.sasaran, new.selesai_bila, new.pic_id, new.milestone)
         is distinct from (old.program_id, old.minggu, old.sasaran, old.selesai_bila, old.pic_id, old.milestone);
  if oto and isi then raise exception 'Sistem hanya mengubah hasil target'; end if;
  if isi then
    if old.hasil is not null then raise exception 'Target yang sudah tercapai atau diputuskan tidak bisa diubah'; end if;
    if new.hasil is not null then raise exception 'Ubah target dan keputusan dilakukan terpisah'; end if;
    if new.pic_id is null then raise exception 'PIC target wajib diisi'; end if;
    if new.jenis = 'pendukung' and new.minggu is null then raise exception 'Minggu wajib diisi'; end if;
    if new.program_id is distinct from old.program_id then
      if new.jenis = 'kunci' and saya is not null then raise exception 'Project target kunci tidak bisa diganti'; end if;
      if exists (select 1 from public.tugas where target_id = new.id) and saya is not null then
        raise exception 'Program target tidak bisa diganti karena sudah ada tugas yang tertaut';
      end if;
      select * into pr from public.program where id = new.program_id and not arsip;
      if not found then raise exception 'Program tidak ditemukan'; end if;
      if pr.jenis = 'tanpa_project' then raise exception 'Activity tanpa project tidak punya target'; end if;
      if saya is not null and pr.status <> 'aktif' then
        raise exception 'Project % sedang %; target baru tidak bisa ditambahkan', pr.kode, pr.status;
      end if;
      if new.jenis = 'pendukung' then
        select k.id into new.menuju_id from public.target_mingguan k
        where k.program_id = new.program_id and k.jenis = 'kunci' and k.hasil is null
        order by k.urutan_tahap limit 1;
      end if;
    end if;
    if saya is not null and new.minggu is not null and (new.minggu, new.milestone) is distinct from (old.minggu, old.milestone) then
      if new.minggu < mi then raise exception 'Target tidak bisa dipindah ke minggu yang sudah lewat'; end if;
      maks := case when new.milestone or new.jenis = 'kunci' then 52 else 8 end;
      if new.minggu > mi + maks * 7 then
        raise exception '%', case when maks = 52 then 'Milestone maksimal 52 minggu ke depan'
                                 else 'Target biasa maksimal 8 minggu ke depan (milestone ◆ maksimal 52 minggu)' end;
      end if;
    end if;
    if (new.program_id, new.minggu) is distinct from (old.program_id, old.minggu) then
      if new.minggu is null then
        new.no := 1;
      else
        perform pg_advisory_xact_lock(hashtext('target_no:' || new.program_id || ':' || new.minggu));
        select coalesce(max(no), 0) + 1 into new.no from public.target_mingguan
        where program_id = new.program_id and minggu = new.minggu and id <> new.id;
      end if;
    end if;
  end if;
  if new.no is distinct from old.no and (new.program_id, new.minggu) is not distinct from (old.program_id, old.minggu) then
    raise exception 'Nomor target diisi otomatis';
  end if;
  new.bukti_url := coalesce(trim(new.bukti_url), '');
  perform public._cek_tautan(new.bukti_url);

  -- hasil: null → tercapai (kapan saja) · null → dibawa / tidak_tercapai (mulai Jumat) · tercapai → null (batal / dibuka lagi)
  if new.hasil is distinct from old.hasil then
    if old.hasil is null then
      if new.jenis = 'kunci' then
        if oto then raise exception 'Target kunci tidak tercapai otomatis; ditandai Manager'; end if;
        if new.hasil = 'dibawa' then raise exception 'Target kunci tidak dilanjutkan; jadwalkan ulang'; end if;
        if new.hasil = 'tidak_tercapai' and new.minggu is null then
          raise exception 'Target kunci belum dijadwalkan; jadwalkan dulu atau biarkan';
        end if;
        if new.hasil = 'tercapai' and saya is not null and new.bukti_url = '' then
          select * into tm from public.template_milestone where id = new.template_milestone_id;
          if tm.bukti_wajib then
            raise exception 'Bukti wajib diisi untuk tahap ini%',
              case when tm.bukti_ket <> '' then ' (' || tm.bukti_ket || ')' else '' end;
          end if;
        end if;
      end if;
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
    if (new.catatan_evaluasi, new.tercapai_otomatis, new.dievaluasi_oleh, new.dievaluasi_pada, new.bukti_url)
       is distinct from (old.catatan_evaluasi, old.tercapai_otomatis, old.dievaluasi_oleh, old.dievaluasi_pada, old.bukti_url) then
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

-- E2. Hapus target: target kunci hanya terhapus saat template project diganti (ubah_project)
create or replace function public.jaga_hapus_target() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_manager() then raise exception 'Hanya Manager yang bisa menghapus target'; end if;
  if old.jenis = 'kunci' and auth.uid() is not null and coalesce(current_setting('app.ganti_template', true), '') <> '1' then
    raise exception 'Target kunci tidak bisa dihapus; ganti template project bila tahapnya salah';
  end if;
  if old.hasil is not null then raise exception 'Target yang sudah dievaluasi tidak bisa dihapus'; end if;
  if exists (select 1 from public.tugas where target_id = old.id) then
    raise exception 'Target yang sudah punya tugas tidak bisa dihapus';
  end if;
  if exists (select 1 from public.target_mingguan where asal_id = old.id) then
    raise exception 'Target ini sudah dibawa ke minggu berikutnya';
  end if;
  return old;
end $$;

-- E3. Riwayat target: + bukti_url, jenis; aksi dijadwalkan_ulang untuk target kunci
create or replace function public.catat_riwayat_target() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  kol text[] := array['program_id','minggu','sasaran','selesai_bila','counterpart','lokasi','manager_id','pic_id','milestone',
                      'hasil','catatan_evaluasi','tercapai_otomatis','bukti_url','menuju_id'];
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
                               'manager_id', new.manager_id, 'jenis', new.jenis,
                               'urutan_tahap', new.urutan_tahap, 'menuju_id', new.menuju_id),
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
    when new.jenis = 'kunci' and ub ? 'minggu' then 'dijadwalkan_ulang'
    else 'diubah' end;
  insert into public.target_riwayat (target_id, aksi, rincian, oleh, sumber)
  values (new.id, a, ub, case when oto then null else auth.uid() end, s);
  return new;
end $$;

-- E4. Tercapai otomatis: target kunci dilewati (hanya ditandai Manager)
create or replace function public._hitung_target(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  g    public.target_mingguan;
  semua_ok boolean;
begin
  if p_id is null then return; end if;
  select * into g from public.target_mingguan where id = p_id for update;
  if not found or g.jenis = 'kunci' then return; end if;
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

-- E5. Activity: project ditunda/dihentikan tidak menerima activity baru; jenis pekerjaan diisi bila kosong
create or replace function public.jaga_project_tugas() returns trigger
language plpgsql security definer set search_path = public as $$
declare pr public.program;
begin
  select * into pr from public.program where id = new.program_id;
  if auth.uid() is not null and found and pr.status <> 'aktif'
     and (tg_op = 'INSERT' or new.program_id is distinct from old.program_id) then
    raise exception 'Project % sedang %; activity baru tidak bisa ditambahkan', pr.kode, pr.status;
  end if;
  if new.jenis_pekerjaan is null and (tg_op = 'INSERT' or new.program_id is distinct from old.program_id
                                       or new.judul is distinct from old.judul) then
    new.jenis_pekerjaan := case when pr.jenis = 'jenis_pekerjaan_lama' and new.program_id ~ '^s[1-9][1-9]$'
                                then public.jenis_pekerjaan_ke(substr(new.program_id, 3, 1)::int)
                                else public.tebak_jenis_pekerjaan(new.judul) end;
  end if;
  return new;
end $$;
create trigger trg_jaga_project_tugas before insert or update of program_id, judul, jenis_pekerjaan on public.tugas
  for each row execute function public.jaga_project_tugas();

-- E6. Project: jenis tetap; template tidak diganti setelah ada target kunci tercapai; riwayat
create or replace function public.jaga_program() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    if auth.uid() is not null and new.jenis is distinct from old.jenis then raise exception 'Jenis project tidak bisa diubah'; end if;
    if new.template_id is distinct from old.template_id and exists (
         select 1 from public.target_mingguan where program_id = new.id and jenis = 'kunci' and hasil = 'tercapai') then
      raise exception 'Template tidak bisa diganti karena sudah ada tahap yang tercapai';
    end if;
  end if;
  if new.status = 'aktif' then new.alasan_status := ''; end if;
  new.alasan_status := trim(new.alasan_status);
  if tg_op = 'INSERT' and auth.uid() is not null then new.dibuat_oleh := auth.uid(); end if;
  return new;
end $$;
create trigger trg_jaga_program before insert or update on public.program
  for each row execute function public.jaga_program();

create or replace function public.catat_riwayat_program() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  kol text[] := array['nama','portofolio_id','kode','pic_id','status','alasan_status','template_id','arsip'];
  k  text; jo jsonb; jn jsonb; ub jsonb := '{}'::jsonb;
  s  public.sumber_data := coalesce(nullif(current_setting('app.sumber', true), ''),
                                    case when auth.uid() is null then 'sistem' else 'web' end)::public.sumber_data;
begin
  if new.jenis <> 'inisiatif' then return new; end if;
  if tg_op = 'INSERT' then
    insert into public.program_riwayat (program_id, aksi, rincian, oleh, sumber)
    values (new.id, 'dibuat', jsonb_build_object('nama', new.nama, 'kode', new.kode, 'template_id', new.template_id,
                                                 'pic_id', new.pic_id), auth.uid(), s);
    return new;
  end if;
  jo := to_jsonb(old); jn := to_jsonb(new);
  foreach k in array kol loop
    if jo -> k is distinct from jn -> k then ub := ub || jsonb_build_object(k, jsonb_build_array(jo -> k, jn -> k)); end if;
  end loop;
  if ub = '{}'::jsonb then return new; end if;
  insert into public.program_riwayat (program_id, aksi, rincian, oleh, sumber)
  values (new.id, case when ub ? 'status' then 'status' else 'diubah' end, ub, auth.uid(), s);
  return new;
end $$;
create trigger trg_riwayat_program after insert or update on public.program
  for each row execute function public.catat_riwayat_program();

-- E7. Project inisiatif wajib ≥ 1 stakeholder dan ≥ 1 lokasi (diperiksa di akhir transaksi)
create or replace function public.cek_isi_project() returns trigger
language plpgsql security definer set search_path = public as $$
declare pid text; pr public.program;
begin
  if tg_table_name = 'program' then pid := new.id; else pid := old.program_id; end if;
  select * into pr from public.program where id = pid;
  if not found or pr.jenis <> 'inisiatif' or pr.arsip then return null; end if;
  if not exists (select 1 from public.program_stakeholder where program_id = pid) then
    raise exception 'Project % wajib punya minimal satu stakeholder', pr.kode;
  end if;
  if not exists (select 1 from public.program_lokasi where program_id = pid) then
    raise exception 'Project % wajib punya minimal satu lokasi', pr.kode;
  end if;
  return null;
end $$;
create constraint trigger trg_cek_isi_project after insert or update on public.program
  deferrable initially deferred for each row execute function public.cek_isi_project();
create constraint trigger trg_cek_isi_project_sh after delete or update on public.program_stakeholder
  deferrable initially deferred for each row execute function public.cek_isi_project();
create constraint trigger trg_cek_isi_project_lok after delete or update on public.program_lokasi
  deferrable initially deferred for each row execute function public.cek_isi_project();

-- E8. Stakeholder / lokasi: hasil gabungan tidak bisa dipilih lagi; diubah_pada
create or replace function public.jaga_pilih_master() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'program_stakeholder' then
    if exists (select 1 from public.stakeholder where id = new.stakeholder_id and digabung_ke is not null) then
      raise exception 'Stakeholder ini sudah digabung; pilih stakeholder hasil gabungan';
    end if;
  elsif exists (select 1 from public.lokasi where id = new.lokasi_id and digabung_ke is not null) then
    raise exception 'Lokasi ini sudah digabung; pilih lokasi hasil gabungan';
  end if;
  return new;
end $$;
create trigger trg_pilih_stakeholder before insert or update on public.program_stakeholder
  for each row execute function public.jaga_pilih_master();
create trigger trg_pilih_lokasi before insert or update on public.program_lokasi
  for each row execute function public.jaga_pilih_master();
create trigger trg_stakeholder_diubah before update on public.stakeholder for each row execute function public.set_diubah_pada();
create trigger trg_lokasi_diubah before update on public.lokasi for each row execute function public.set_diubah_pada();

-- =====================================================================
-- F. VIEW
-- =====================================================================
create or replace function public.kode_target_j(p_program_kode text, p_jenis text, p_urutan int, p_minggu date, p_no int)
returns text language sql stable set search_path = public as $$
  select case when p_jenis = 'kunci' then p_program_kode || '/T' || p_urutan
              else public.kode_target(p_program_kode, p_minggu, p_no) end $$;
comment on function public.kode_target_j is 'Kode target: kunci = <project>/T<urutan tahap> (minggu bisa kosong), pendukung = <project>/M<minggu ISO>.';

create or replace view public.v_target with (security_invoker = true) as
select
  g.id,
  public.kode_target_j(pr.kode, g.jenis, g.urutan_tahap, g.minggu, g.no) as kode,
  po.id as portofolio_id, po.kode as portofolio_kode, po.nama as portofolio, po.wajib_target,
  g.program_id, pr.kode as program_kode, pr.nama as program,
  g.minggu, g.minggu + 4 as jumat,
  extract(isoyear from g.minggu)::int                  as tahun_iso,
  extract(week from g.minggu)::int                     as minggu_iso,
  g.no,
  case when g.hasil is not null then g.hasil
       when g.minggu is null then 'belum_dijadwalkan'
       when g.minggu > w.mi then 'rencana'
       when g.minggu = w.mi then 'berjalan'
       when g.jenis = 'kunci' then 'lewat_rencana'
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
  g.manager_id, mg.nama as manager, mg.tim_id as manager_tim_id,
  g.jenis, g.template_milestone_id, g.urutan_tahap, g.menuju_id,
  public.kode_target_j(pr.kode, mj.jenis, mj.urutan_tahap, mj.minggu, mj.no) as menuju_kode,
  mj.sasaran as menuju_nama,
  g.bukti_url,
  tm.bukti_wajib, tm.bukti_ket,
  pr.jenis as program_jenis
from public.target_mingguan g
cross join (select public.minggu_ini() as mi, public.hari_ini() as d) w
join public.program pr on pr.id = g.program_id
join public.portofolio po on po.id = pr.portofolio_id
left join public.pengguna pic on pic.id = g.pic_id
left join public.pengguna ev on ev.id = g.dievaluasi_oleh
left join public.pengguna mg on mg.id = g.manager_id
left join public.target_mingguan a on a.id = g.asal_id
left join public.program apr on apr.id = a.program_id
left join public.target_mingguan mj on mj.id = g.menuju_id
left join public.template_milestone tm on tm.id = g.template_milestone_id
left join lateral (
  select count(*)::int as n_tugas,
         count(*) filter (where t.keadaan = 'closed' and t.review = 'ok' and t.hasil_tutup = 'selesai')::int as n_oke,
         count(*) filter (where t.keadaan = 'closed' and t.review = 'ok')::int as n_ditutup_oke,
         count(*) filter (where t.keadaan = 'open')::int as n_open,
         count(*) filter (where t.keadaan = 'open' and t.terkendala_sejak is not null and trim(t.kendala) <> '')::int as n_kendala,
         count(*) filter (where t.keadaan = 'open' and t.tenggat < w.d)::int as n_lewat_deadline
  from public.tugas t where t.target_id = g.id) n on true;
comment on column public.v_target.status is 'Diturunkan: hasil bila sudah tercapai/diputuskan; selain itu belum_dijadwalkan (kunci tanpa minggu), rencana, berjalan, lewat_rencana (kunci, minggu lewat), perlu_keputusan (pendukung, minggu lewat).';
comment on column public.v_target.jenis is 'kunci (tahap project, ◆) / pendukung.';
comment on column public.v_target.menuju_kode is 'Target pendukung: kode target kunci tujuan (mis. 1.3/T2).';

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
  case when tg.id is not null then public.kode_target_j(pr.kode, tg.jenis, tg.urutan_tahap, tg.minggu, tg.no) end as target_kode,
  t.jenis_pekerjaan,
  pr.jenis as program_jenis,
  po.id as portofolio_id
from public.tugas t
cross join (select public.hari_ini() as d) h
join public.program pr on pr.id = t.program_id
join public.portofolio po on po.id = pr.portofolio_id
left join public.pengguna pic on pic.id = t.pic_id
left join public.pengguna pb on pb.id = t.dibuat_oleh
left join public.pengguna pg on pg.id = t.ditugaskan_oleh
left join public.target_mingguan tg on tg.id = t.target_id;
comment on column public.v_tugas.program_jenis is 'Jenis project: inisiatif / jenis_pekerjaan_lama / tanpa_project (activity Tanpa project).';

create view public.v_project with (security_invoker = true) as
select
  pr.id, pr.kode, pr.nama, pr.portofolio_id, po.kode as portofolio_kode, po.nama as portofolio,
  pr.status, pr.alasan_status, pr.arsip, pr.urut,
  pr.pic_id, pic.nama as pic, pic.tim_id as pic_tim_id,
  pr.template_id, tt.nama as template,
  su.stakeholder_id as stakeholder_utama_id, su.nama as stakeholder_utama,
  coalesce(sh.daftar, '[]'::jsonb) as stakeholder,
  coalesce(lk.daftar, '[]'::jsonb) as lokasi,
  coalesce(k.tahap_ke, 0)    as tahap_ke,
  coalesce(k.tahap_total, 0) as tahap_total,
  k.tahap_nama,
  nx.id as milestone_berikutnya_id, nx.sasaran as milestone_berikutnya, nx.minggu as milestone_berikutnya_minggu,
  tk.judul as terakhir_judul, tk.ditutup_pada as terakhir_pada,
  w.d - coalesce((tk.ditutup_pada at time zone 'Asia/Jakarta')::date, (pr.dibuat_pada at time zone 'Asia/Jakarta')::date)
    as hari_sejak_gerak,
  coalesce(m.n_target, 0)   as target_minggu_ini,
  coalesce(m.n_tercapai, 0) as target_minggu_ini_tercapai,
  coalesce(o.n_open, 0)     as activity_open,
  coalesce(o.n_kendala, 0)  as activity_kendala,
  pr.dibuat_oleh, pr.dibuat_pada, pr.diubah_pada
from public.program pr
cross join (select public.minggu_ini() as mi, public.hari_ini() as d) w
join public.portofolio po on po.id = pr.portofolio_id
left join public.pengguna pic on pic.id = pr.pic_id
left join public.template_tahap tt on tt.id = pr.template_id
left join lateral (
  select ps.stakeholder_id, s.nama from public.program_stakeholder ps join public.stakeholder s on s.id = ps.stakeholder_id
  where ps.program_id = pr.id order by ps.urutan, s.nama limit 1) su on true
left join lateral (
  select jsonb_agg(jsonb_build_object('id', s.id, 'nama', s.nama, 'jenis', s.jenis, 'urutan', ps.urutan) order by ps.urutan, s.nama) as daftar
  from public.program_stakeholder ps join public.stakeholder s on s.id = ps.stakeholder_id where ps.program_id = pr.id) sh on true
left join lateral (
  select jsonb_agg(jsonb_build_object('id', l.id, 'nama', l.nama, 'jenis', l.jenis) order by l.nama) as daftar
  from public.program_lokasi pl join public.lokasi l on l.id = pl.lokasi_id where pl.program_id = pr.id) lk on true
left join lateral (
  select max(g.urutan_tahap) filter (where g.hasil = 'tercapai') as tahap_ke,
         count(*)::int as tahap_total,
         (array_agg(g.sasaran order by g.urutan_tahap desc) filter (where g.hasil = 'tercapai'))[1] as tahap_nama
  from public.target_mingguan g where g.program_id = pr.id and g.jenis = 'kunci') k on true
left join lateral (
  select g.id, g.sasaran, g.minggu from public.target_mingguan g
  where g.program_id = pr.id and g.jenis = 'kunci' and g.hasil is null order by g.urutan_tahap limit 1) nx on true
left join lateral (
  select t.judul, t.ditutup_pada from public.tugas t
  where t.program_id = pr.id and t.keadaan = 'closed' and t.ditutup_pada is not null
  order by t.ditutup_pada desc limit 1) tk on true
left join lateral (
  select count(*)::int as n_target, count(*) filter (where g.hasil = 'tercapai')::int as n_tercapai
  from public.target_mingguan g where g.program_id = pr.id and g.minggu = w.mi) m on true
left join lateral (
  select count(*)::int as n_open,
         count(*) filter (where t.terkendala_sejak is not null and trim(t.kendala) <> '')::int as n_kendala
  from public.tugas t where t.program_id = pr.id and t.keadaan = 'open') o on true
where pr.jenis = 'inisiatif';
comment on view public.v_project is 'Project inisiatif lengkap untuk "sudah sampai mana": stakeholder (utama = urutan 1), lokasi, tahap_ke/tahap_total (urutan tertinggi target kunci tercapai), milestone berikutnya, terakhir dikerjakan (activity terakhir ditutup), hari_sejak_gerak (dari dibuat bila belum ada), target minggu ini. Mengikuti RLS pemanggil.';

create view public.v_riwayat_stakeholder with (security_invoker = true) as
select
  t.id as tugas_id, pr.kode || '-' || t.no as kode, t.judul, t.jenis_pekerjaan,
  t.ditutup_pada, t.hasil_tutup as hasil, t.catatan_tutup, t.tautan_tutup,
  t.pic_id, pic.nama as pic,
  t.program_id, pr.kode as program_kode, pr.nama as program,
  ps.stakeholder_id, s.nama as stakeholder, (ps.urutan = 1) as stakeholder_utama
from public.tugas t
join public.program pr on pr.id = t.program_id
join public.program_stakeholder ps on ps.program_id = pr.id
join public.stakeholder s on s.id = ps.stakeholder_id
left join public.pengguna pic on pic.id = t.pic_id
where t.keadaan = 'closed' and t.jenis_pekerjaan in ('rapat_koordinasi','persuratan_nota_dinas');
comment on view public.v_riwayat_stakeholder is 'Interaksi dengan stakeholder: activity Rapat & koordinasi / Persuratan & nota dinas yang sudah ditutup, satu baris per stakeholder project.';

-- =====================================================================
-- G. RPC
-- =====================================================================
create or replace function public._hasil_project(p_id text) returns public.v_project
language sql stable set search_path = public as $$ select * from public.v_project where id = p_id $$;

create or replace function public._cek_manager(p_apa text) returns void
language plpgsql stable set search_path = public as $$
begin
  if not public.is_manager() then raise exception 'Hanya Manager yang bisa %', p_apa; end if;
end $$;

-- G1. Stakeholder & lokasi
create or replace function public.cari_stakeholder(p_teks text, p_batas int default 8)
returns table (id uuid, nama text, alias text[], jenis text, skor real, n_project int)
language sql stable set search_path = public as $$
  with q as (select lower(trim(coalesce(p_teks, ''))) as t)
  select s.id, s.nama, s.alias, s.jenis,
         greatest(extensions.similarity(lower(s.nama), q.t), extensions.word_similarity(q.t, lower(s.nama)),
                  coalesce((select max(case when lower(a) = q.t then 1
                                            else greatest(extensions.similarity(lower(a), q.t), extensions.word_similarity(q.t, lower(a))) end)
                            from unnest(s.alias) a), 0),
                  case when position(q.t in lower(s.nama)) > 0 then 0.9 else 0 end)::real as skor,
         (select count(*)::int from public.program_stakeholder ps join public.program p on p.id = ps.program_id
          where ps.stakeholder_id = s.id and not p.arsip) as n_project
  from public.stakeholder s, q
  where s.digabung_ke is null and length(q.t) >= 2
  order by 5 desc, s.nama
  limit greatest(coalesce(p_batas, 8), 1)
$$;
comment on function public.cari_stakeholder is 'Saran stakeholder mirip (nama + alias, pg_trgm). skor 0–1; tampilkan "Sudah ada yang mirip" bila skor ≥ 0,45. Tidak termasuk yang sudah digabung.';

create or replace function public.cari_lokasi(p_teks text, p_batas int default 8)
returns table (id uuid, nama text, jenis text, skor real, n_project int)
language sql stable set search_path = public as $$
  with q as (select lower(trim(coalesce(p_teks, ''))) as t)
  select l.id, l.nama, l.jenis,
         greatest(extensions.similarity(lower(l.nama), q.t), extensions.word_similarity(q.t, lower(l.nama)),
                  case when position(q.t in lower(l.nama)) > 0 then 0.9 else 0 end)::real as skor,
         (select count(*)::int from public.program_lokasi pl join public.program p on p.id = pl.program_id
          where pl.lokasi_id = l.id and not p.arsip) as n_project
  from public.lokasi l, q
  where l.digabung_ke is null and length(q.t) >= 2
  order by 4 desc, l.nama
  limit greatest(coalesce(p_batas, 8), 1)
$$;
comment on function public.cari_lokasi is 'Saran lokasi mirip (pg_trgm). skor 0–1; tampilkan "Sudah ada yang mirip" bila skor ≥ 0,45. Tidak termasuk yang sudah digabung.';

create or replace function public._rapi_alias(a text[]) returns text[]
language sql immutable set search_path = public as $$
  select coalesce(array_agg(distinct x order by x), '{}') from (select trim(v) as x from unnest(coalesce(a, '{}')) v) z where x <> '' $$;

create or replace function public.tambah_stakeholder(p_nama text, p_jenis text, p_alias text[] default '{}', p_sumber text default 'web')
returns public.stakeholder language plpgsql set search_path = public as $$
declare r public.stakeholder;
begin
  perform public._rpc_mulai(p_sumber);
  perform public._cek_manager('menambah stakeholder');
  if coalesce(trim(p_nama), '') = '' then raise exception 'Nama stakeholder wajib diisi'; end if;
  if exists (select 1 from public.stakeholder where lower(trim(nama)) = lower(trim(p_nama)) and digabung_ke is null) then
    raise exception 'Stakeholder "%" sudah ada', trim(p_nama);
  end if;
  insert into public.stakeholder (nama, jenis, alias, dibuat_oleh)
  values (trim(p_nama), p_jenis, public._rapi_alias(p_alias), auth.uid()) returning * into r;
  return r;
end $$;

create or replace function public.ubah_stakeholder(p_id uuid, p_perubahan jsonb, p_sumber text default 'web')
returns public.stakeholder language plpgsql set search_path = public as $$
declare r public.stakeholder; k text;
begin
  perform public._rpc_mulai(p_sumber);
  perform public._cek_manager('mengubah stakeholder');
  for k in select jsonb_object_keys(coalesce(p_perubahan, '{}')) loop
    if k not in ('nama','jenis','alias') then raise exception 'Field tidak dikenal: %', k; end if;
  end loop;
  select * into r from public.stakeholder where id = p_id for update;
  if not found then raise exception 'Stakeholder tidak ditemukan'; end if;
  if r.digabung_ke is not null then raise exception 'Stakeholder ini sudah digabung'; end if;
  if p_perubahan ? 'nama' then r.nama := trim(p_perubahan->>'nama'); end if;
  if p_perubahan ? 'jenis' then r.jenis := p_perubahan->>'jenis'; end if;
  if p_perubahan ? 'alias' then
    r.alias := public._rapi_alias(array(select jsonb_array_elements_text(p_perubahan->'alias')));
  end if;
  if coalesce(r.nama, '') = '' then raise exception 'Nama stakeholder wajib diisi'; end if;
  update public.stakeholder set nama = r.nama, jenis = r.jenis, alias = r.alias where id = p_id returning * into r;
  return r;
end $$;

-- Gabung: semua project p_dari pindah ke p_ke (urutan terkecil dipertahankan), nama lama jadi alias p_ke
create or replace function public.gabung_stakeholder(p_dari uuid, p_ke uuid, p_sumber text default 'web')
returns public.stakeholder language plpgsql set search_path = public as $$
declare d public.stakeholder; r public.stakeholder;
begin
  perform public._rpc_mulai(p_sumber);
  perform public._cek_manager('menggabungkan stakeholder');
  if p_dari = p_ke then raise exception 'Pilih dua stakeholder yang berbeda'; end if;
  select * into d from public.stakeholder where id = p_dari for update;
  select * into r from public.stakeholder where id = p_ke for update;
  if d.id is null or r.id is null then raise exception 'Stakeholder tidak ditemukan'; end if;
  if d.digabung_ke is not null or r.digabung_ke is not null then raise exception 'Stakeholder ini sudah digabung'; end if;
  update public.program_stakeholder k set urutan = least(k.urutan, x.urutan)
  from public.program_stakeholder x where x.program_id = k.program_id and x.stakeholder_id = p_dari and k.stakeholder_id = p_ke;
  delete from public.program_stakeholder x where x.stakeholder_id = p_dari
    and exists (select 1 from public.program_stakeholder k where k.program_id = x.program_id and k.stakeholder_id = p_ke);
  update public.program_stakeholder set stakeholder_id = p_ke where stakeholder_id = p_dari;
  update public.stakeholder set digabung_ke = p_ke where id = p_dari;
  update public.stakeholder set alias = public._rapi_alias(alias || d.nama || d.alias) where id = p_ke returning * into r;
  insert into public.program_riwayat (program_id, aksi, rincian, oleh, sumber)
  select ps.program_id, 'stakeholder_digabung', jsonb_build_object('dari', d.nama, 'ke', r.nama), auth.uid(), p_sumber::public.sumber_data
  from public.program_stakeholder ps where ps.stakeholder_id = p_ke;
  return r;
end $$;

create or replace function public.tambah_lokasi(p_nama text, p_jenis text, p_sumber text default 'web')
returns public.lokasi language plpgsql set search_path = public as $$
declare r public.lokasi;
begin
  perform public._rpc_mulai(p_sumber);
  perform public._cek_manager('menambah lokasi');
  if coalesce(trim(p_nama), '') = '' then raise exception 'Nama lokasi wajib diisi'; end if;
  if exists (select 1 from public.lokasi where lower(trim(nama)) = lower(trim(p_nama)) and digabung_ke is null) then
    raise exception 'Lokasi "%" sudah ada', trim(p_nama);
  end if;
  insert into public.lokasi (nama, jenis, dibuat_oleh) values (trim(p_nama), p_jenis, auth.uid()) returning * into r;
  return r;
end $$;

create or replace function public.ubah_lokasi(p_id uuid, p_perubahan jsonb, p_sumber text default 'web')
returns public.lokasi language plpgsql set search_path = public as $$
declare r public.lokasi; k text;
begin
  perform public._rpc_mulai(p_sumber);
  perform public._cek_manager('mengubah lokasi');
  for k in select jsonb_object_keys(coalesce(p_perubahan, '{}')) loop
    if k not in ('nama','jenis') then raise exception 'Field tidak dikenal: %', k; end if;
  end loop;
  select * into r from public.lokasi where id = p_id for update;
  if not found then raise exception 'Lokasi tidak ditemukan'; end if;
  if r.digabung_ke is not null then raise exception 'Lokasi ini sudah digabung'; end if;
  if p_perubahan ? 'nama' then r.nama := trim(p_perubahan->>'nama'); end if;
  if p_perubahan ? 'jenis' then r.jenis := p_perubahan->>'jenis'; end if;
  if coalesce(r.nama, '') = '' then raise exception 'Nama lokasi wajib diisi'; end if;
  update public.lokasi set nama = r.nama, jenis = r.jenis where id = p_id returning * into r;
  return r;
end $$;

create or replace function public.gabung_lokasi(p_dari uuid, p_ke uuid, p_sumber text default 'web')
returns public.lokasi language plpgsql set search_path = public as $$
declare d public.lokasi; r public.lokasi;
begin
  perform public._rpc_mulai(p_sumber);
  perform public._cek_manager('menggabungkan lokasi');
  if p_dari = p_ke then raise exception 'Pilih dua lokasi yang berbeda'; end if;
  select * into d from public.lokasi where id = p_dari for update;
  select * into r from public.lokasi where id = p_ke for update;
  if d.id is null or r.id is null then raise exception 'Lokasi tidak ditemukan'; end if;
  if d.digabung_ke is not null or r.digabung_ke is not null then raise exception 'Lokasi ini sudah digabung'; end if;
  delete from public.program_lokasi x where x.lokasi_id = p_dari
    and exists (select 1 from public.program_lokasi k where k.program_id = x.program_id and k.lokasi_id = p_ke);
  update public.program_lokasi set lokasi_id = p_ke where lokasi_id = p_dari;
  update public.lokasi set digabung_ke = p_ke where id = p_dari;
  insert into public.program_riwayat (program_id, aksi, rincian, oleh, sumber)
  select pl.program_id, 'lokasi_digabung', jsonb_build_object('dari', d.nama, 'ke', r.nama), auth.uid(), p_sumber::public.sumber_data
  from public.program_lokasi pl where pl.lokasi_id = p_ke;
  return r;
end $$;

-- G2. Project
create or replace function public._isi_stakeholder_lokasi(p_program text, p_stakeholder uuid[], p_lokasi uuid[]) returns void
language plpgsql set search_path = public as $$
declare i int;
begin
  if p_stakeholder is not null then
    if coalesce(array_length(p_stakeholder, 1), 0) = 0 then raise exception 'Stakeholder wajib diisi (minimal satu)'; end if;
    if (select count(distinct x) from unnest(p_stakeholder) x) <> array_length(p_stakeholder, 1) then
      raise exception 'Stakeholder yang sama dipilih dua kali';
    end if;
    delete from public.program_stakeholder where program_id = p_program;
    for i in 1 .. array_length(p_stakeholder, 1) loop
      if not exists (select 1 from public.stakeholder where id = p_stakeholder[i]) then raise exception 'Stakeholder tidak ditemukan'; end if;
      insert into public.program_stakeholder (program_id, stakeholder_id, urutan) values (p_program, p_stakeholder[i], i);
    end loop;
  end if;
  if p_lokasi is not null then
    if coalesce(array_length(p_lokasi, 1), 0) = 0 then raise exception 'Lokasi wajib diisi (minimal satu)'; end if;
    delete from public.program_lokasi where program_id = p_program;
    insert into public.program_lokasi (program_id, lokasi_id)
    select p_program, x from (select distinct x from unnest(p_lokasi) x) z;
    if exists (select 1 from unnest(p_lokasi) x where not exists (select 1 from public.lokasi l where l.id = x)) then
      raise exception 'Lokasi tidak ditemukan';
    end if;
  end if;
end $$;

-- target kunci dari template: satu per tahap aktif; minggu dari p_rencana {"<urutan>": "YYYY-MM-DD" | null}
create or replace function public._buat_target_kunci(p_program text, p_template text, p_rencana jsonb, p_pic uuid, p_manager uuid,
                                                     p_sumber text) returns void
language plpgsql set search_path = public as $$
declare tm public.template_milestone; mg date;
begin
  for tm in select * from public.template_milestone where template_id = p_template and aktif order by urutan loop
    mg := nullif(coalesce(p_rencana, '{}'::jsonb) ->> tm.urutan::text, '')::date;
    insert into public.target_mingguan (program_id, minggu, sasaran, selesai_bila, pic_id, manager_id, sumber,
                                        jenis, template_milestone_id, urutan_tahap)
    values (p_program, case when mg is not null then public.senin(mg) end, tm.nama, tm.outcome_baku, p_pic, p_manager,
            p_sumber::public.sumber_data, 'kunci', tm.id, tm.urutan);
  end loop;
end $$;

create or replace function public.tambah_project(
  p_portofolio_id text, p_nama text, p_stakeholder uuid[], p_lokasi uuid[], p_pic_id uuid, p_template_id text,
  p_rencana jsonb default '{}', p_manager_id uuid default null, p_sumber text default 'web')
returns public.v_project language plpgsql set search_path = public as $$
declare
  po   public.portofolio;
  v_id text;
  v_kode text;
  v_mgr uuid := coalesce(p_manager_id, auth.uid());
begin
  perform public._rpc_mulai(p_sumber);
  perform public._cek_manager('membuat project');
  if coalesce(trim(p_nama), '') = '' then raise exception 'Nama project wajib diisi'; end if;
  select * into po from public.portofolio where id = p_portofolio_id and not arsip;
  if not found then raise exception 'Portofolio wajib dipilih'; end if;
  if p_pic_id is null or not exists (select 1 from public.pengguna where id = p_pic_id and aktif) then
    raise exception 'PIC project wajib diisi (pengguna aktif)';
  end if;
  if not exists (select 1 from public.template_tahap where id = p_template_id and aktif) then
    raise exception 'Template tahap wajib dipilih';
  end if;
  if coalesce(array_length(p_stakeholder, 1), 0) = 0 then raise exception 'Stakeholder wajib diisi (minimal satu)'; end if;
  if coalesce(array_length(p_lokasi, 1), 0) = 0 then raise exception 'Lokasi wajib diisi (minimal satu)'; end if;
  if not public.adalah_manager_id(v_mgr) then raise exception 'Manager penanggung jawab harus Manager aktif'; end if;
  perform pg_advisory_xact_lock(hashtext('project_kode:' || po.id));
  select po.kode || '.' || (coalesce(max(split_part(kode, '.', 2)::int), 0) + 1) into v_kode
  from public.program where portofolio_id = po.id and kode ~ ('^' || po.kode || '\.[0-9]+$');
  v_id := 'p' || substr(md5(gen_random_uuid()::text), 1, 10);
  insert into public.program (id, portofolio_id, kode, nama, deskripsi, urut, arsip, jenis, template_id, pic_id, status)
  values (v_id, po.id, v_kode, trim(p_nama), '',
          coalesce((select max(urut) + 1 from public.program where portofolio_id = po.id), 0),
          false, 'inisiatif', p_template_id, p_pic_id, 'aktif');
  perform public._isi_stakeholder_lokasi(v_id, p_stakeholder, p_lokasi);
  perform public._buat_target_kunci(v_id, p_template_id, p_rencana, p_pic_id, v_mgr, p_sumber);
  return public._hasil_project(v_id);
end $$;
comment on function public.tambah_project is 'Buat project inisiatif (Manager): stakeholder (urutan array; pertama = utama) & lokasi wajib (≥ 1), PIC, template; satu target kunci per tahap template (p_rencana = {"<urutan>": "YYYY-MM-DD"}, kosong = belum dijadwalkan). Kode <portofolio>.<n>.';

create or replace function public.ubah_project(p_id text, p_perubahan jsonb, p_sumber text default 'web')
returns public.v_project language plpgsql set search_path = public as $$
declare
  pr  public.program;
  n   public.program;
  k   text;
  po  public.portofolio;
  ok  boolean;
  sh  uuid[];
  lk  uuid[];
  mgr uuid;
begin
  perform public._rpc_mulai(p_sumber);
  perform public._cek_manager('mengubah project');
  if p_perubahan is null or jsonb_typeof(p_perubahan) <> 'object' then raise exception 'Perubahan harus berupa objek JSON'; end if;
  for k in select jsonb_object_keys(p_perubahan) loop
    if k not in ('nama','portofolio_id','stakeholder','lokasi','pic_id','status','alasan_status','template_id','rencana','urut','arsip') then
      raise exception 'Field tidak dikenal: %', k;
    end if;
  end loop;
  select * into pr from public.program where id = p_id for update;
  if not found or pr.jenis <> 'inisiatif' then raise exception 'Project tidak ditemukan'; end if;
  n := pr;
  if p_perubahan ? 'nama' then n.nama := trim(p_perubahan->>'nama'); end if;
  if p_perubahan ? 'pic_id' then n.pic_id := (p_perubahan->>'pic_id')::uuid; end if;
  if p_perubahan ? 'status' then n.status := p_perubahan->>'status'; end if;
  if p_perubahan ? 'alasan_status' then n.alasan_status := coalesce(trim(p_perubahan->>'alasan_status'), ''); end if;
  if p_perubahan ? 'urut' then n.urut := (p_perubahan->>'urut')::int; end if;
  if p_perubahan ? 'arsip' then n.arsip := coalesce((p_perubahan->>'arsip')::boolean, false); end if;
  if coalesce(n.nama, '') = '' then raise exception 'Nama project wajib diisi'; end if;
  if n.pic_id is null or (n.pic_id is distinct from pr.pic_id and not exists (select 1 from public.pengguna where id = n.pic_id and aktif)) then
    raise exception 'PIC project wajib diisi (pengguna aktif)';
  end if;
  if n.status not in ('aktif','ditunda','dihentikan') then raise exception 'Status harus aktif, ditunda, atau dihentikan'; end if;
  if n.status <> 'aktif' and n.alasan_status = '' then raise exception 'Alasan wajib diisi bila project % ', n.status; end if;
  if n.arsip and not pr.arsip and exists (select 1 from public.target_mingguan where program_id = p_id and hasil is null and jenis = 'pendukung') then
    raise exception 'Project masih punya target pendukung yang belum tercapai atau diputuskan';
  end if;
  if p_perubahan ? 'portofolio_id' and p_perubahan->>'portofolio_id' is distinct from pr.portofolio_id then
    if exists (select 1 from public.tugas where program_id = p_id) then
      raise exception 'Portofolio tidak bisa diganti karena project sudah punya activity';
    end if;
    select * into po from public.portofolio where id = p_perubahan->>'portofolio_id' and not arsip;
    if not found then raise exception 'Portofolio tidak ditemukan'; end if;
    perform pg_advisory_xact_lock(hashtext('project_kode:' || po.id));
    n.portofolio_id := po.id;
    select po.kode || '.' || (coalesce(max(split_part(kode, '.', 2)::int), 0) + 1) into n.kode
    from public.program where portofolio_id = po.id and kode ~ ('^' || po.kode || '\.[0-9]+$');
  end if;
  update public.program set nama = n.nama, pic_id = n.pic_id, status = n.status, alasan_status = n.alasan_status,
    urut = n.urut, arsip = n.arsip, portofolio_id = n.portofolio_id, kode = n.kode
  where id = p_id returning true into ok;
  if ok is null then raise exception 'Anda tidak berhak mengubah project ini'; end if;

  if p_perubahan ? 'stakeholder' or p_perubahan ? 'lokasi' then
    if p_perubahan ? 'stakeholder' then
      sh := array(select (jsonb_array_elements_text(p_perubahan->'stakeholder'))::uuid);
    end if;
    if p_perubahan ? 'lokasi' then
      lk := array(select (jsonb_array_elements_text(p_perubahan->'lokasi'))::uuid);
    end if;
    perform public._isi_stakeholder_lokasi(p_id, case when p_perubahan ? 'stakeholder' then coalesce(sh, '{}') end,
                                                 case when p_perubahan ? 'lokasi' then coalesce(lk, '{}') end);
    insert into public.program_riwayat (program_id, aksi, rincian, oleh, sumber)
    values (p_id, 'stakeholder_lokasi_diubah',
            jsonb_strip_nulls(jsonb_build_object('stakeholder', p_perubahan->'stakeholder', 'lokasi', p_perubahan->'lokasi')),
            auth.uid(), p_sumber::public.sumber_data);
  end if;

  -- ganti template: hanya bila belum ada tahap tercapai dan target kunci lama belum punya activity
  if p_perubahan ? 'template_id' and p_perubahan->>'template_id' is distinct from pr.template_id then
    if not exists (select 1 from public.template_tahap where id = p_perubahan->>'template_id' and aktif) then
      raise exception 'Template tahap tidak ditemukan';
    end if;
    if exists (select 1 from public.target_mingguan where program_id = p_id and jenis = 'kunci' and hasil is not null) then
      raise exception 'Template tidak bisa diganti karena sudah ada tahap yang tercapai atau diputuskan';
    end if;
    if exists (select 1 from public.tugas t join public.target_mingguan g on g.id = t.target_id
               where g.program_id = p_id and g.jenis = 'kunci') then
      raise exception 'Template tidak bisa diganti karena target kunci sudah punya activity';
    end if;
    select coalesce((select manager_id from public.target_mingguan where program_id = p_id and jenis = 'kunci' limit 1), auth.uid())
      into mgr;
    if not public.adalah_manager_id(mgr) then mgr := auth.uid(); end if;
    perform set_config('app.ganti_template', '1', true);
    delete from public.target_mingguan where program_id = p_id and jenis = 'kunci';
    perform set_config('app.ganti_template', '', true);
    update public.program set template_id = p_perubahan->>'template_id' where id = p_id;
    perform public._buat_target_kunci(p_id, p_perubahan->>'template_id', p_perubahan->'rencana', n.pic_id, mgr, p_sumber);
  end if;
  return public._hasil_project(p_id);
end $$;
comment on function public.ubah_project is 'Ubah project inisiatif (Manager); p_perubahan = {nama, portofolio_id (hanya bila belum ada activity; kode berubah), stakeholder [uuid] (urutan; pertama = utama), lokasi [uuid], pic_id, status (aktif/ditunda/dihentikan) + alasan_status (wajib bila bukan aktif), template_id (+ rencana; hanya bila belum ada tahap tercapai), urut, arsip}.';

-- G3. Template tahap (Manager). Mengubah tahap hanya berlaku untuk project baru.
create or replace function public.simpan_template_milestone(
  p_id uuid, p_template_id text, p_nama text, p_outcome_baku text, p_bukti_wajib boolean default true,
  p_bukti_ket text default '', p_aktif boolean default true, p_sumber text default 'web')
returns public.template_milestone language plpgsql set search_path = public as $$
declare r public.template_milestone;
begin
  perform public._rpc_mulai(p_sumber);
  perform public._cek_manager('mengubah template tahap');
  if coalesce(trim(p_nama), '') = '' then raise exception 'Nama tahap wajib diisi'; end if;
  if coalesce(trim(p_outcome_baku), '') = '' then raise exception 'Outcome tahap wajib diisi'; end if;
  if p_id is null then
    if not exists (select 1 from public.template_tahap where id = p_template_id) then raise exception 'Template tidak ditemukan'; end if;
    insert into public.template_milestone (template_id, urutan, nama, outcome_baku, bukti_wajib, bukti_ket, aktif, diubah_oleh)
    values (p_template_id, coalesce((select max(urutan) from public.template_milestone where template_id = p_template_id), 0) + 1,
            trim(p_nama), trim(p_outcome_baku), coalesce(p_bukti_wajib, true), coalesce(trim(p_bukti_ket), ''),
            coalesce(p_aktif, true), auth.uid())
    returning * into r;
  else
    update public.template_milestone set nama = trim(p_nama), outcome_baku = trim(p_outcome_baku),
      bukti_wajib = coalesce(p_bukti_wajib, true), bukti_ket = coalesce(trim(p_bukti_ket), ''), aktif = coalesce(p_aktif, true),
      diubah_oleh = auth.uid(), diubah_pada = now()
    where id = p_id returning * into r;
    if r.id is null then raise exception 'Tahap tidak ditemukan'; end if;
  end if;
  return r;
end $$;
comment on function public.simpan_template_milestone is 'Tambah (p_id null, urutan terakhir) atau ubah tahap template (Manager). Hanya berlaku untuk project yang dibuat sesudahnya.';

create or replace function public.urutkan_template(p_template_id text, p_ids uuid[], p_sumber text default 'web')
returns setof public.template_milestone language plpgsql set search_path = public as $$
declare i int;
begin
  perform public._rpc_mulai(p_sumber);
  perform public._cek_manager('mengubah template tahap');
  if (select count(*) from public.template_milestone where template_id = p_template_id)
     <> coalesce(array_length(p_ids, 1), 0) then
    raise exception 'Urutan harus memuat semua tahap template ini';
  end if;
  for i in 1 .. array_length(p_ids, 1) loop
    update public.template_milestone set urutan = i, diubah_oleh = auth.uid(), diubah_pada = now()
    where id = p_ids[i] and template_id = p_template_id;
  end loop;
  return query select * from public.template_milestone where template_id = p_template_id order by urutan;
end $$;

-- G4. Target kunci
create or replace function public.jadwalkan_target_kunci(p_id uuid, p_minggu date, p_sumber text default 'web')
returns public.v_target language plpgsql set search_path = public as $$
declare g public.target_mingguan; ok boolean;
begin
  perform public._rpc_mulai(p_sumber);
  perform public._cek_manager_target();
  select * into g from public.target_mingguan where id = p_id for update;
  if not found then raise exception 'Target tidak ditemukan'; end if;
  if g.jenis <> 'kunci' then raise exception 'Jadwalkan ulang hanya untuk target kunci; target pendukung dilanjutkan ke minggu berikutnya'; end if;
  if g.hasil is not null then raise exception 'Target yang sudah tercapai atau diputuskan tidak bisa dijadwalkan ulang'; end if;
  update public.target_mingguan set minggu = case when p_minggu is not null then public.senin(p_minggu) end
  where id = p_id returning true into ok;
  if ok is null then raise exception 'Anda tidak berhak mengubah target ini'; end if;
  return public._hasil_target(p_id);
end $$;
comment on function public.jadwalkan_target_kunci is 'Jadwalkan / jadwalkan ulang target kunci (Manager): minggu baru (≤ +52 minggu) atau null = belum dijadwalkan. Baris yang sama; tercatat di target_riwayat (dijadwalkan_ulang).';

drop function public.tandai_tercapai(uuid, text, text);
create function public.tandai_tercapai(p_id uuid, p_catatan text default '', p_sumber text default 'web', p_bukti_url text default null)
returns public.v_target language plpgsql set search_path = public as $$
declare g public.target_mingguan; ok boolean;
begin
  perform public._rpc_mulai(p_sumber);
  perform public._cek_manager_target();
  select * into g from public.target_mingguan where id = p_id for update;
  if not found then raise exception 'Target tidak ditemukan'; end if;
  if g.hasil = 'tercapai' then raise exception 'Target sudah tercapai'; end if;
  if g.hasil is not null then raise exception 'Target sudah diputuskan (%)', replace(g.hasil, '_', ' '); end if;
  update public.target_mingguan set hasil = 'tercapai', catatan_evaluasi = coalesce(trim(p_catatan), ''),
    bukti_url = coalesce(nullif(trim(p_bukti_url), ''), bukti_url)
  where id = p_id returning true into ok;
  if ok is null then raise exception 'Anda tidak berhak mengubah target ini'; end if;
  return public._hasil_target(p_id);
end $$;
comment on function public.tandai_tercapai is 'Manager menandai target tercapai (kapan saja, selama belum tercapai/diputuskan). Target kunci: p_bukti_url (https) wajib bila tahapnya bukti_wajib. Activity open tetap tertaut.';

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
  if g.jenis = 'kunci' and p_keputusan = 'bawa' then
    raise exception 'Target kunci tidak dilanjutkan; jadwalkan ulang ke minggu lain';
  end if;
  if g.minggu is null then raise exception 'Target kunci belum dijadwalkan'; end if;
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
comment on function public.putuskan_target is 'Keputusan akhir minggu (Manager, mulai Jumat) untuk target yang belum tercapai: bawa (target pendukung: target lanjutan minggu berikutnya, activity open ikut pindah) atau tidak_tercapai (catatan wajib). Target kunci: hanya tidak_tercapai; untuk menggeser pakai jadwalkan_target_kunci.';

-- G5. Activity: + jenis_pekerjaan
drop function public.tambah_tugas(text, text, uuid, date, date, boolean, boolean, text, text, uuid, text, uuid);
create function public.tambah_tugas(
  p_judul text, p_program_id text default null, p_pic_id uuid default null, p_mulai date default null, p_tenggat date default null,
  p_prioritas boolean default false, p_milestone boolean default false, p_catatan text default '', p_tautan text default '',
  p_dari_arahan_id uuid default null, p_sumber text default 'web', p_target_id uuid default null,
  p_jenis_pekerjaan text default null)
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
                            ditugaskan_oleh, ditugaskan_pada, diterima_pada, durasi_status, dari_arahan_id, sumber, dibuat_oleh, target_id,
                            jenis_pekerjaan)
  values (v_prog, trim(p_judul), case when v_mulai > public.hari_ini() then 'todo' else 'run' end::public.status_tugas,
          case when p_prioritas then 'tinggi' else 'sedang' end::public.prioritas,
          v_pic, v_mulai, v_tenggat, coalesce(p_milestone, false), coalesce(p_catatan, ''), coalesce(p_tautan, ''),
          case when v_pic <> saya then saya end, case when v_pic <> saya then now() end,
          case when v_pic <> saya then now() end,
          case when v_tenggat - v_mulai > 7 then 'disetujui' end::public.status_keputusan,
          p_dari_arahan_id, p_sumber::public.sumber_data, saya, p_target_id, nullif(trim(p_jenis_pekerjaan), ''))
  returning id into v_id;
  return public._hasil_v(v_id);
end $$;
comment on function public.tambah_tugas is 'Buat activity (web & bot WA); p_target_id opsional (project ikut target); p_jenis_pekerjaan opsional (kosong = ditebak dari project lama/judul). Mengembalikan baris v_tugas.';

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
    if k not in ('judul','program_id','pic_id','mulai','tenggat','tenggat_awal','prioritas','milestone','catatan','tautan','target_id',
                 'jenis_pekerjaan') then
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
  if p_perubahan ? 'jenis_pekerjaan' then n.jenis_pekerjaan := nullif(trim(p_perubahan->>'jenis_pekerjaan'), ''); end if;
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
    target_id = n.target_id, jenis_pekerjaan = n.jenis_pekerjaan,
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
comment on function public.ubah_tugas is 'Ubah activity; p_perubahan = {judul, program_id, pic_id, mulai, tenggat, tenggat_awal, prioritas, milestone, catatan, tautan, target_id, jenis_pekerjaan} (hanya yang berubah). Project diganti tanpa target_id → target dikosongkan.';

-- =====================================================================
-- H. RLS & HAK
-- =====================================================================
-- project ditulis hanya Manager (sebelumnya Super Admin)
drop policy program_tulis on public.program;
create policy program_tulis on public.program for all to authenticated using (public.is_manager()) with check (public.is_manager());

alter table public.template_tahap enable row level security;
alter table public.template_milestone enable row level security;
alter table public.stakeholder enable row level security;
alter table public.lokasi enable row level security;
alter table public.program_stakeholder enable row level security;
alter table public.program_lokasi enable row level security;
alter table public.program_riwayat enable row level security;
create policy template_tahap_baca      on public.template_tahap      for select to authenticated using (public.aktif_saya());
create policy template_tahap_tulis     on public.template_tahap      for all    to authenticated using (public.is_manager()) with check (public.is_manager());
create policy template_milestone_baca  on public.template_milestone  for select to authenticated using (public.aktif_saya());
create policy template_milestone_tulis on public.template_milestone  for all    to authenticated using (public.is_manager()) with check (public.is_manager());
create policy stakeholder_baca         on public.stakeholder         for select to authenticated using (public.aktif_saya());
create policy stakeholder_tulis        on public.stakeholder         for all    to authenticated using (public.is_manager()) with check (public.is_manager());
create policy lokasi_baca              on public.lokasi              for select to authenticated using (public.aktif_saya());
create policy lokasi_tulis             on public.lokasi              for all    to authenticated using (public.is_manager()) with check (public.is_manager());
create policy program_stakeholder_baca  on public.program_stakeholder for select to authenticated using (public.aktif_saya());
create policy program_stakeholder_tulis on public.program_stakeholder for all    to authenticated using (public.is_manager()) with check (public.is_manager());
create policy program_lokasi_baca       on public.program_lokasi      for select to authenticated using (public.aktif_saya());
create policy program_lokasi_tulis      on public.program_lokasi      for all    to authenticated using (public.is_manager()) with check (public.is_manager());
create policy program_riwayat_baca      on public.program_riwayat     for select to authenticated using (public.aktif_saya());
create policy program_riwayat_tambah    on public.program_riwayat     for insert to authenticated with check (public.is_manager());
revoke all on public.template_tahap, public.template_milestone, public.stakeholder, public.lokasi,
  public.program_stakeholder, public.program_lokasi, public.program_riwayat from anon;
revoke update, delete on public.program_riwayat from authenticated;
alter publication supabase_realtime add table public.template_tahap, public.template_milestone, public.stakeholder, public.lokasi,
  public.program_stakeholder, public.program_lokasi;

revoke execute on function
  public.jaga_project_tugas(), public.jaga_program(), public.catat_riwayat_program(), public.cek_isi_project(),
  public.jaga_pilih_master()
  from anon, public, authenticated;
-- dipanggil RPC security invoker: aturan tetap dijaga RLS + trigger
revoke execute on function public._isi_stakeholder_lokasi(text, uuid[], uuid[]),
  public._buat_target_kunci(text, text, jsonb, uuid, uuid, text) from anon, public;
grant execute on function public._isi_stakeholder_lokasi(text, uuid[], uuid[]),
  public._buat_target_kunci(text, text, jsonb, uuid, uuid, text) to authenticated;
revoke execute on function
  public.cari_stakeholder(text, int), public.cari_lokasi(text, int),
  public.tambah_stakeholder(text, text, text[], text), public.ubah_stakeholder(uuid, jsonb, text), public.gabung_stakeholder(uuid, uuid, text),
  public.tambah_lokasi(text, text, text), public.ubah_lokasi(uuid, jsonb, text), public.gabung_lokasi(uuid, uuid, text),
  public.tambah_project(text, text, uuid[], uuid[], uuid, text, jsonb, uuid, text), public.ubah_project(text, jsonb, text),
  public.simpan_template_milestone(uuid, text, text, text, boolean, text, boolean, text), public.urutkan_template(text, uuid[], text),
  public.jadwalkan_target_kunci(uuid, date, text), public.tandai_tercapai(uuid, text, text, text),
  public.tambah_tugas(text, text, uuid, date, date, boolean, boolean, text, text, uuid, text, uuid, text),
  public._hasil_project(text), public._cek_manager(text), public._rapi_alias(text[]),
  public.kode_target_j(text, text, int, date, int), public.jenis_pekerjaan_ke(int), public.tebak_jenis_pekerjaan(text)
  from anon, public;
grant execute on function
  public.cari_stakeholder(text, int), public.cari_lokasi(text, int),
  public.tambah_stakeholder(text, text, text[], text), public.ubah_stakeholder(uuid, jsonb, text), public.gabung_stakeholder(uuid, uuid, text),
  public.tambah_lokasi(text, text, text), public.ubah_lokasi(uuid, jsonb, text), public.gabung_lokasi(uuid, uuid, text),
  public.tambah_project(text, text, uuid[], uuid[], uuid, text, jsonb, uuid, text), public.ubah_project(text, jsonb, text),
  public.simpan_template_milestone(uuid, text, text, text, boolean, text, boolean, text), public.urutkan_template(text, uuid[], text),
  public.jadwalkan_target_kunci(uuid, date, text), public.tandai_tercapai(uuid, text, text, text),
  public.tambah_tugas(text, text, uuid, date, date, boolean, boolean, text, text, uuid, text, uuid, text),
  public._hasil_project(text), public._cek_manager(text), public._rapi_alias(text[]),
  public.kode_target_j(text, text, int, date, int), public.jenis_pekerjaan_ke(int), public.tebak_jenis_pekerjaan(text)
  to authenticated;
