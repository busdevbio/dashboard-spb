-- Dashboard SPB · agenda: bentuk rapat (offline/online/hybrid), mitra, tautan rapat, lokasi,
-- daftar ruangan kantor per lantai, dan penetapan ruangan oleh admin layanan (30/11/2026).
-- Hanya menambah kolom/tabel; kolom lama (tempat, ruang_nama) tetap dipakai.

-- =====================================================================
-- RUANGAN: daftar ruang rapat kantor (Lt 7, 8, 9)
-- =====================================================================
create table public.ruangan (
  id         uuid primary key default gen_random_uuid(),
  nama       text not null check (length(trim(nama)) > 0),
  kapasitas  int  not null check (kapasitas between 1 and 500),
  lantai     int  not null check (lantai between 1 and 99),
  area       text not null default '',
  urut       int  not null default 0,
  aktif      boolean not null default true
);
comment on table public.ruangan is 'Daftar ruang rapat kantor. Dipilih admin layanan saat menandai permintaan ruangan siap.';
create index ruangan_lantai on public.ruangan(lantai, urut);

-- =====================================================================
-- AGENDA: kolom baru
-- =====================================================================
alter table public.agenda
  add column mitra          text    not null default '',
  add column bentuk         text    not null default 'offline' check (bentuk in ('offline','online','hybrid')),
  add column tautan_rapat   text    not null default '' check (tautan_rapat = '' or tautan_rapat ~* '^https://\S+$'),
  add column lokasi         text    not null default 'kantor' check (lokasi in ('kantor','luar')),
  add column konsumsi_siap  boolean not null default false;
comment on column public.agenda.mitra is 'Nama mitra/pihak luar yang ikut rapat (kosong = internal).';
comment on column public.agenda.bentuk is 'offline, online, atau hybrid.';
comment on column public.agenda.tautan_rapat is 'Tautan rapat daring (Zoom/Teams/Meet) untuk bentuk online dan hybrid.';
comment on column public.agenda.lokasi is 'kantor = ruangan ditetapkan admin layanan; luar = alamat/tempat ditulis di kolom tempat.';
comment on column public.agenda.konsumsi_siap is 'Admin layanan sudah mengonfirmasi konsumsi.';

-- ruangan yang ditetapkan admin untuk agenda (boleh lebih dari satu)
create table public.agenda_ruangan (
  agenda_id   uuid not null references public.agenda(id) on delete cascade,
  ruangan_id  uuid not null references public.ruangan(id),
  primary key (agenda_id, ruangan_id)
);
create index agenda_ruangan_ruang on public.agenda_ruangan(ruangan_id);

-- =====================================================================
-- RLS
-- =====================================================================
alter table public.ruangan        enable row level security;
alter table public.agenda_ruangan enable row level security;
create policy ruangan_baca  on public.ruangan for select to authenticated using (public.aktif_saya());
create policy ruangan_tulis on public.ruangan for all to authenticated using (public.adalah_superadmin()) with check (public.adalah_superadmin());
create policy agenda_ruangan_baca  on public.agenda_ruangan for select to authenticated using (public.aktif_saya());
create policy agenda_ruangan_tulis on public.agenda_ruangan for all to authenticated
  using (public.boleh_ubah_agenda(agenda_id)) with check (public.boleh_ubah_agenda(agenda_id));
revoke all on public.ruangan, public.agenda_ruangan from anon;
revoke delete on public.ruangan from authenticated;  -- ruangan tidak dihapus, cukup aktif = false

alter publication supabase_realtime add table public.ruangan, public.agenda_ruangan;

-- =====================================================================
-- DATA AWAL RUANGAN
-- =====================================================================
insert into public.ruangan (nama, kapasitas, lantai, area, urut) values
 ('Peat',            20, 7, 'Fasum',                 1),
 ('Wellnes',          4, 7, 'Area DITHCA',           2),
 ('Umum',             4, 7, 'Area DITHCA',           3),
 ('Energi Hijau',     6, 7, 'Area Biomassa',         4),
 ('Sinergi',          6, 7, 'Area Biomassa',         5),
 ('Cofiring',        10, 7, 'Area Biomassa',         6),
 ('LNG',             10, 7, 'Area Folding',          7),
 ('MHCA',            16, 7, 'Area Folding',          8),
 ('Portofolio',      10, 7, 'Area Renko MEP',        9),
 ('MA',               6, 7, '',                     10),
 ('Antrasit',        20, 8, 'Area Direksi',          1),
 ('GBM',             10, 8, 'Area Direksi',          2),
 ('Biomasa',          8, 8, 'Area Direksi',          3),
 ('Inovasi',          8, 8, 'Lobby Staf · folding',  4),
 ('Capital',         10, 8, 'Lobby Staf · folding',  5),
 ('CSR',             12, 8, 'Lobby Staf',            6),
 ('Batubara',        14, 8, 'Direktorat Batubara',   7),
 ('Energi Primer',   20, 9, 'Ruang Rapat Transit',   1),
 ('Energi Primer 1', 12, 9, 'Ruang Rapat Folding',   2),
 ('Energi Primer 2', 12, 9, 'Ruang Rapat Folding',   3),
 ('Energi Primer 3', 10, 9, 'Ruang Rapat Folding',   4),
 ('Energi Primer 4',  8, 9, 'Ruang Rapat Folding',   5),
 ('Energi Primer 5', 16, 9, 'Ruang Rapat Folding',   6),
 ('Energi Primer 6', 10, 9, 'Ruang Rapat Folding',   7),
 ('Energi Primer 7', 10, 9, 'Ruang Rapat Folding',   8),
 ('Energi Primer 8', 10, 9, 'Ruang Rapat Folding',   9);
