-- =====================================================================
-- Dashboard SPB · skema database produksi (Supabase / PostgreSQL)
-- Bidang SPB Bio, Direktorat Biomassa, PT PLN Energi Primer Indonesia
--
-- Jalankan SEKALI di Supabase: Dashboard → SQL Editor → tempel file ini → Run.
-- Urutan: (1) file ini, (2) 20261130000002_seed_struktur.sql, (3) bootstrap Super Admin (README).
--
-- Prinsip:
--  * Semua tabel dan kolom memakai bahasa Indonesia, snake_case, sesuai istilah di dashboard.
--  * Tidak ada hapus untuk tugas. Pembatalan = status 'batal' + alasan (jejak tetap ada).
--  * Riwayat (komentar, perubahan tenggat, log aktivitas) hanya bisa ditambah, tidak bisa diubah/dihapus.
--  * Hak akses diperiksa di server (Row Level Security + trigger penjaga), bukan hanya di browser.
--  * Kolom `sumber` (web / wa / sistem) mencatat asal data, untuk bot WhatsApp tahap berikutnya.
-- =====================================================================

-- ---------- tipe enum ----------
create type public.peran as enum ('superadmin','admin','anggota','pimpinan','viewer');
create type public.status_tugas as enum ('todo','run','block','review','done','batal');
create type public.prioritas as enum ('tinggi','sedang','rendah');
create type public.status_keputusan as enum ('menunggu','disetujui','ditolak');
create type public.jenis_permintaan as enum ('perpanjangan','pic','batal');
create type public.sumber_arahan as enum ('direksi','vp','rakor','audit','internal');
create type public.status_layanan as enum ('diajukan','diproses','siap','ditolak');
create type public.sumber_data as enum ('web','wa','sistem');

comment on type public.status_tugas is 'todo=Belum dimulai, run=On progress, block=Terkendala, review=Menunggu review, done=Selesai, batal=Dibatalkan';

-- ---------- fungsi umum ----------
create or replace function public.set_diubah_pada() returns trigger language plpgsql as $$
begin new.diubah_pada := now(); return new; end $$;

-- =====================================================================
-- PENGGUNA & STRUKTUR
-- =====================================================================
create table public.pengguna (
  id                    uuid primary key references auth.users(id) on delete cascade,
  username              text not null unique check (username ~ '^[a-z0-9._-]{3,40}$'),
  email                 text not null unique,
  nama                  text not null check (length(trim(nama)) > 0),
  jabatan               text not null default '',
  peran                 public.peran not null default 'viewer',
  penerima_eskalasi     boolean not null default false,  -- Manager: menyetujui pengecualian, menerima eskalasi
  layanan               boolean not null default false,  -- memproses permintaan ruangan & konsumsi
  aktif                 boolean not null default false,  -- akun baru nonaktif sampai diaktifkan Super Admin
  wajib_ganti_password  boolean not null default true,
  no_wa                 text unique check (no_wa is null or no_wa ~ '^\+[1-9][0-9]{7,14}$'),  -- format E.164, untuk bot WA
  login_terakhir        timestamptz,
  dibuat_pada           timestamptz not null default now(),
  diubah_pada           timestamptz not null default now()
);
comment on table public.pengguna is 'Profil pengguna dashboard; 1:1 dengan auth.users';
comment on column public.pengguna.no_wa is 'Nomor WhatsApp format E.164, mis. +6281234567890. Dipakai bot WA untuk mengenali pengirim.';
create trigger trg_pengguna_diubah before update on public.pengguna for each row execute function public.set_diubah_pada();

create table public.portofolio (
  id           text primary key,
  kode         text not null,
  nama         text not null,
  warna        text not null default '#1f6fd1' check (warna ~ '^#[0-9a-fA-F]{6}$'),
  deskripsi    text not null default '',
  pj_id        uuid references public.pengguna(id) on delete set null,
  urut         int  not null default 0,
  arsip        boolean not null default false,
  dibuat_pada  timestamptz not null default now(),
  diubah_pada  timestamptz not null default now()
);
create unique index portofolio_kode_aktif on public.portofolio(kode) where not arsip;
create trigger trg_portofolio_diubah before update on public.portofolio for each row execute function public.set_diubah_pada();

create table public.program (
  id             text primary key,
  portofolio_id  text not null references public.portofolio(id),
  kode           text not null,
  nama           text not null,
  deskripsi      text not null default '',
  pj_id          uuid references public.pengguna(id) on delete set null,  -- program owner
  target         date,
  urut           int  not null default 0,
  arsip          boolean not null default false,
  dibuat_pada    timestamptz not null default now(),
  diubah_pada    timestamptz not null default now()
);
create unique index program_kode_aktif on public.program(kode) where not arsip;
create index program_portofolio on public.program(portofolio_id);
create trigger trg_program_diubah before update on public.program for each row execute function public.set_diubah_pada();

create table public.pengguna_portofolio (
  pengguna_id    uuid not null references public.pengguna(id) on delete cascade,
  portofolio_id  text not null references public.portofolio(id) on delete cascade,
  primary key (pengguna_id, portofolio_id)
);
comment on table public.pengguna_portofolio is 'Portofolio fokus pengguna (opsional; tim bekerja lintas portofolio)';

-- =====================================================================
-- ARAHAN & CATATAN
-- =====================================================================
create table public.arahan (
  id             uuid primary key default gen_random_uuid(),
  portofolio_id  text not null references public.portofolio(id),
  sumber         public.sumber_arahan not null default 'internal',
  teks           text not null check (length(trim(teks)) > 0),
  tanggal        date,
  dicatat_oleh   uuid references public.pengguna(id),
  selesai        boolean not null default false,
  selesai_oleh   uuid references public.pengguna(id),
  selesai_pada   timestamptz,
  sumber_data    public.sumber_data not null default 'web',
  dibuat_pada    timestamptz not null default now(),
  diubah_pada    timestamptz not null default now()
);
create index arahan_terbuka on public.arahan(portofolio_id) where not selesai;
create trigger trg_arahan_diubah before update on public.arahan for each row execute function public.set_diubah_pada();

-- =====================================================================
-- TUGAS
-- =====================================================================
create table public.tugas (
  id                     uuid primary key default gen_random_uuid(),
  no                     int  not null default 0,          -- nomor urut di dalam program (diisi otomatis); kode tugas = program.kode || '-' || no
  program_id             text not null references public.program(id),
  judul                  text not null check (length(trim(judul)) between 1 and 300),
  status                 public.status_tugas not null default 'todo',
  status_sebelum_batal   public.status_tugas,
  prioritas              public.prioritas not null default 'sedang',
  pic_id                 uuid references public.pengguna(id),
  mulai                  date,
  tenggat                date,
  tenggat_awal           date,                              -- baseline untuk skor; hanya Manager yang bisa rebaseline
  milestone              boolean not null default false,
  dependensi_id          uuid references public.tugas(id) on delete set null,
  terkait                text not null default '',          -- mitra, PLTU, nomor TOR/kontrak
  tautan                 text not null default '' check (tautan = '' or tautan ~* '^https://\S+$'),  -- tautan dokumen / bukti
  catatan                text not null default '',
  tags                   text[] not null default '{}',
  kendala                text not null default '',
  dukungan               text not null default '',          -- dukungan yang dibutuhkan, dari siapa
  terkendala_sejak       timestamptz,
  hasil                  text not null default '',          -- hasil (deliverable)
  kesimpulan             text not null default '',
  ditugaskan_oleh        uuid references public.pengguna(id),
  ditugaskan_pada        timestamptz,
  diterima_pada          timestamptz,                       -- PIC menerima tugas
  durasi_status          public.status_keputusan,           -- persetujuan durasi > 7 hari
  durasi_oleh            uuid references public.pengguna(id),
  durasi_pada            timestamptz,
  durasi_tenggat         date,
  jumlah_perpanjangan    int  not null default 0 check (jumlah_perpanjangan >= 0),
  revisi_teks            text,
  revisi_oleh            uuid references public.pengguna(id),
  revisi_pada            timestamptz,
  judul_lama             text,
  judul_diubah_oleh      uuid references public.pengguna(id),
  judul_diubah_pada      timestamptz,
  diajukan_pada          timestamptz,                       -- hasil diserahkan untuk review
  direview_oleh          uuid references public.pengguna(id),
  direview_pada          timestamptz,
  diterima_otomatis_pada timestamptz,
  selesai_pada           timestamptz,
  dibatalkan_oleh        uuid references public.pengguna(id),
  dibatalkan_pada        timestamptz,
  alasan_batal           text,
  dari_arahan_id         uuid references public.arahan(id) on delete set null,
  sumber                 public.sumber_data not null default 'web',
  dibuat_oleh            uuid not null references public.pengguna(id),
  dibuat_pada            timestamptz not null default now(),
  diubah_oleh            uuid references public.pengguna(id),
  diubah_pada            timestamptz not null default now(),
  constraint tugas_tanggal_urut check (mulai is null or tenggat is null or mulai <= tenggat),
  constraint tugas_batal_lengkap check (status <> 'batal' or (alasan_batal is not null and length(trim(alasan_batal)) > 0)),
  constraint tugas_no_unik unique (program_id, no) deferrable initially deferred
);
create index tugas_program on public.tugas(program_id);
create index tugas_pic_aktif on public.tugas(pic_id) where status not in ('done','batal');
create index tugas_tenggat on public.tugas(tenggat) where status not in ('done','batal');
create index tugas_tags on public.tugas using gin(tags);
create index tugas_status on public.tugas(status);

create table public.tugas_checklist (
  id        uuid primary key default gen_random_uuid(),
  tugas_id  uuid not null references public.tugas(id) on delete cascade,
  urut      int  not null default 0,
  teks      text not null check (length(trim(teks)) > 0),
  selesai   boolean not null default false
);
create index tugas_checklist_tugas on public.tugas_checklist(tugas_id, urut);

create table public.tugas_komentar (
  id           uuid primary key default gen_random_uuid(),
  tugas_id     uuid not null references public.tugas(id) on delete cascade,
  penulis_id   uuid not null references public.pengguna(id),
  teks         text not null,
  sumber       public.sumber_data not null default 'web',
  dibuat_pada  timestamptz not null default now()
);
create index tugas_komentar_tugas on public.tugas_komentar(tugas_id, dibuat_pada);
comment on table public.tugas_komentar is 'Riwayat review & komentar; hanya bisa ditambah';

create table public.tugas_riwayat_tenggat (
  id              uuid primary key default gen_random_uuid(),
  tugas_id        uuid not null references public.tugas(id) on delete cascade,
  dari            date,
  ke              date,
  oleh            uuid references public.pengguna(id),   -- yang menggeser / mengajukan
  disetujui_oleh  uuid references public.pengguna(id),   -- Manager bila lewat persetujuan
  revisi          boolean not null default false,        -- tenggat baru karena dikembalikan untuk revisi
  dibuat_pada     timestamptz not null default now()
);
create index tugas_riwayat_tenggat_tugas on public.tugas_riwayat_tenggat(tugas_id, dibuat_pada);

create table public.tugas_dilihat (
  tugas_id     uuid not null references public.tugas(id) on delete cascade,
  pengguna_id  uuid not null references public.pengguna(id) on delete cascade,
  pada         timestamptz not null default now(),
  primary key (tugas_id, pengguna_id)
);
comment on table public.tugas_dilihat is 'Tanda "sudah dilihat" atas tugas selesai oleh pemberi tugas / Manager';

-- =====================================================================
-- PERMINTAAN (perpanjangan, pengalihan PIC, pembatalan)
-- =====================================================================
create table public.permintaan (
  id             uuid primary key default gen_random_uuid(),
  jenis          public.jenis_permintaan not null,
  tugas_id       uuid not null references public.tugas(id),
  diajukan_oleh  uuid not null references public.pengguna(id),
  diajukan_pada  timestamptz not null default now(),
  status         public.status_keputusan not null default 'menunggu',
  dari_tanggal   date,                                  -- perpanjangan
  ke_tanggal     date,
  dari_pic       uuid references public.pengguna(id),   -- pengalihan PIC
  ke_pic         uuid references public.pengguna(id),
  alasan         text not null default '',
  diputus_oleh   uuid references public.pengguna(id),
  diputus_pada   timestamptz,
  sumber         public.sumber_data not null default 'web',
  constraint permintaan_isi check (
    (jenis = 'perpanjangan' and ke_tanggal is not null) or
    (jenis = 'pic' and ke_pic is not null) or
    (jenis = 'batal'))
);
create index permintaan_menunggu on public.permintaan(tugas_id) where status = 'menunggu';

-- =====================================================================
-- AGENDA
-- =====================================================================
create table public.agenda (
  id                uuid primary key default gen_random_uuid(),
  judul             text not null check (length(trim(judul)) > 0),
  tanggal           date not null,
  jam_mulai         time not null,
  jam_selesai       time,
  tempat            text not null default '',
  dibuat_oleh       uuid not null references public.pengguna(id),
  minta_ruang       boolean not null default false,
  ruang_nama        text not null default '',
  minta_konsumsi    boolean not null default false,
  konsumsi_jumlah   int  not null default 0 check (konsumsi_jumlah between 0 and 500),
  konsumsi_jenis    text not null default '',
  konsumsi_catatan  text not null default '',
  layanan_status    public.status_layanan,
  layanan_catatan   text not null default '',
  layanan_oleh      uuid references public.pengguna(id),
  layanan_pada      timestamptz,
  batal             boolean not null default false,
  sumber            public.sumber_data not null default 'web',
  dibuat_pada       timestamptz not null default now(),
  diubah_pada       timestamptz not null default now()
);
create index agenda_tanggal on public.agenda(tanggal) where not batal;
create trigger trg_agenda_diubah before update on public.agenda for each row execute function public.set_diubah_pada();

create table public.agenda_peserta (
  agenda_id    uuid not null references public.agenda(id) on delete cascade,
  pengguna_id  uuid not null references public.pengguna(id) on delete cascade,
  primary key (agenda_id, pengguna_id)
);

-- =====================================================================
-- PESAN
-- =====================================================================
create table public.pesan (
  id           uuid primary key default gen_random_uuid(),
  pengirim_id  uuid not null references public.pengguna(id),
  teks         text not null check (length(trim(teks)) > 0),
  sumber       public.sumber_data not null default 'web',
  dibuat_pada  timestamptz not null default now()
);
create table public.pesan_penerima (
  pesan_id     uuid not null references public.pesan(id) on delete cascade,
  pengguna_id  uuid not null references public.pengguna(id) on delete cascade,
  dibaca_pada  timestamptz,
  primary key (pesan_id, pengguna_id)
);
create index pesan_penerima_belum_dibaca on public.pesan_penerima(pengguna_id) where dibaca_pada is null;
create table public.pesan_balasan (
  id           uuid primary key default gen_random_uuid(),
  pesan_id     uuid not null references public.pesan(id) on delete cascade,
  penulis_id   uuid not null references public.pengguna(id),
  teks         text not null check (length(trim(teks)) > 0),
  sumber       public.sumber_data not null default 'web',
  dibuat_pada  timestamptz not null default now()
);

-- =====================================================================
-- TAUTAN, PENGATURAN, PREFERENSI, LOG
-- =====================================================================
create table public.tautan (
  id          uuid primary key default gen_random_uuid(),
  nama        text not null,
  url         text not null check (url ~* '^https://\S+$'),
  keterangan  text not null default '',
  urut        int  not null default 0
);
create table public.pengaturan (
  kunci  text primary key,
  nilai  jsonb not null default '{}'::jsonb
);
create table public.preferensi_pengguna (
  pengguna_id     uuid primary key references public.pengguna(id) on delete cascade,
  tunda           jsonb not null default '{}'::jsonb,  -- butir Kotak masuk yang ditunda: {id_butir: 'YYYY-MM-DD'}
  aturan_dilihat  date                                 -- kapan "3 aturan emas" ditutup
);
create table public.log_aktivitas (
  id           uuid primary key default gen_random_uuid(),
  pengguna_id  uuid references public.pengguna(id),
  aksi         text not null,
  judul        text not null default '',
  sumber       public.sumber_data not null default 'web',
  dibuat_pada  timestamptz not null default now()
);
create index log_aktivitas_waktu on public.log_aktivitas(dibuat_pada desc);

-- =====================================================================
-- FUNGSI BANTU HAK AKSES (security definer: membaca profil tanpa terkena RLS)
-- =====================================================================
create or replace function public.peran_saya() returns public.peran
language sql stable security definer set search_path = public as $$
  select peran from public.pengguna where id = auth.uid() and aktif $$;

create or replace function public.aktif_saya() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select aktif from public.pengguna where id = auth.uid()), false) $$;

-- Manager = Super Admin penerima eskalasi; bila tidak ada, semua Super Admin aktif (sama dengan logika dashboard)
create or replace function public.adalah_manager() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.pengguna p where p.id = auth.uid() and p.aktif and p.peran = 'superadmin'
    and (p.penerima_eskalasi or not exists (select 1 from public.pengguna q where q.aktif and q.peran = 'superadmin' and q.penerima_eskalasi))) $$;

create or replace function public.adalah_superadmin() returns boolean
language sql stable security definer set search_path = public as $$ select coalesce(public.peran_saya() = 'superadmin', false) $$;

create or replace function public.boleh_tulis() returns boolean  -- semua role aktif kecuali viewer
language sql stable security definer set search_path = public as $$ select coalesce(public.peran_saya() <> 'viewer', false) $$;

create or replace function public.portofolio_saya(p text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.pengguna_portofolio where pengguna_id = auth.uid() and portofolio_id = p) $$;

create or replace function public.boleh_ubah_tugas(t public.tugas) returns boolean
language sql stable security definer set search_path = public as $$
  select case public.peran_saya()
    when 'superadmin' then true
    when 'pimpinan'   then t.dibuat_oleh = auth.uid() or t.ditugaskan_oleh = auth.uid()
    when 'admin'      then t.pic_id = auth.uid() or t.dibuat_oleh = auth.uid()
                           or public.portofolio_saya((select portofolio_id from public.program where id = t.program_id))
    when 'anggota'    then t.pic_id = auth.uid() or t.dibuat_oleh = auth.uid()
    else false end $$;

create or replace function public.boleh_ubah_tugas_id(p_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select public.boleh_ubah_tugas(t) from public.tugas t where t.id = p_id), false) $$;

create or replace function public.boleh_lihat_pesan(p_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.aktif_saya() and (public.adalah_superadmin()
    or exists (select 1 from public.pesan where id = p_id and pengirim_id = auth.uid())
    or exists (select 1 from public.pesan_penerima where pesan_id = p_id and pengguna_id = auth.uid())) $$;

create or replace function public.boleh_ubah_agenda(p_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.aktif_saya() and (public.adalah_superadmin()
    or exists (select 1 from public.agenda where id = p_id and dibuat_oleh = auth.uid())
    or exists (select 1 from public.pengguna where id = auth.uid() and aktif and layanan)) $$;

-- login dengan username: ubah username -> email (dipanggil sebelum login, oleh anon)
create or replace function public.email_login(p_username text) returns text
language sql stable security definer set search_path = public as $$
  select email from public.pengguna where username = lower(trim(p_username)) and aktif limit 1 $$;

-- =====================================================================
-- TRIGGER: profil otomatis untuk akun auth baru (nonaktif, role viewer)
-- =====================================================================
create or replace function public.buat_profil_pengguna() returns trigger
language plpgsql security definer set search_path = public as $$
declare u text;
begin
  u := lower(coalesce(nullif(new.raw_user_meta_data->>'username',''), split_part(new.email,'@',1)));
  u := regexp_replace(u, '[^a-z0-9._-]', '', 'g');
  if length(u) < 3 then u := u || substr(replace(new.id::text,'-',''),1,6); end if;
  while exists (select 1 from public.pengguna where username = u) loop
    u := left(u, 33) || '.' || substr(md5(random()::text),1,4);
  end loop;
  insert into public.pengguna (id, username, email, nama)
  values (new.id, u, new.email, coalesce(nullif(new.raw_user_meta_data->>'nama',''), u));
  return new;
end $$;
create trigger trg_auth_user_baru after insert on auth.users for each row execute function public.buat_profil_pengguna();

-- =====================================================================
-- TRIGGER: penjaga profil (bukan Super Admin hanya boleh mengubah data login sendiri)
-- =====================================================================
create or replace function public.jaga_pengguna() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.adalah_superadmin() then return new; end if;
  if new.id <> auth.uid() then raise exception 'Hanya Super Admin yang bisa mengubah akun orang lain'; end if;
  if (new.username, new.email, new.nama, new.jabatan, new.peran, new.penerima_eskalasi, new.layanan, new.aktif, new.no_wa)
     is distinct from (old.username, old.email, old.nama, old.jabatan, old.peran, old.penerima_eskalasi, old.layanan, old.aktif, old.no_wa) then
    raise exception 'Profil, role, dan nomor WA diubah oleh Super Admin';
  end if;
  if new.wajib_ganti_password and not old.wajib_ganti_password then
    raise exception 'Tidak bisa mengaktifkan kembali wajib ganti password';
  end if;
  return new;
end $$;
create trigger trg_jaga_pengguna before update on public.pengguna for each row execute function public.jaga_pengguna();

-- =====================================================================
-- TRIGGER: nomor tugas otomatis per program
-- =====================================================================
create or replace function public.nomor_tugas() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.program_id is distinct from old.program_id then
    perform pg_advisory_xact_lock(hashtext('tugas_no:' || new.program_id));
    select coalesce(max(no), 0) + 1 into new.no from public.tugas where program_id = new.program_id and id <> new.id;
  end if;
  return new;
end $$;
create trigger trg_nomor_tugas before insert or update of program_id on public.tugas for each row execute function public.nomor_tugas();

-- =====================================================================
-- TRIGGER: penjaga aturan main tugas (diperiksa di server)
-- =====================================================================
create or replace function public.jaga_tugas() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  saya uuid := auth.uid();
  r    public.peran := public.peran_saya();
  mgr  boolean := public.adalah_manager();
begin
  if saya is null then return new; end if;  -- service role / bot / migrasi: diperiksa di lapisannya sendiri
  if r is null then raise exception 'Akun tidak aktif'; end if;

  if tg_op = 'INSERT' then
    if not (mgr or r in ('pimpinan','admin','anggota')) then
      raise exception 'Role Anda tidak bisa membuat tugas';
    end if;
    if new.pic_id is not null and new.pic_id <> saya and not (mgr or r = 'pimpinan') then
      raise exception 'Penugasan ke orang lain hanya oleh Manager atau VP';
    end if;
    if new.milestone and not mgr then raise exception 'Milestone hanya dibuat oleh Manager'; end if;
    if new.status = 'batal' then raise exception 'Tugas baru tidak bisa langsung dibatalkan'; end if;
    new.dibuat_oleh := saya;
    new.dibuat_pada := coalesce(new.dibuat_pada, now());
    if new.tenggat_awal is null then new.tenggat_awal := new.tenggat; end if;
  else
    if new.dibuat_oleh is distinct from old.dibuat_oleh or new.dibuat_pada is distinct from old.dibuat_pada then
      raise exception 'Pembuat tugas tidak bisa diubah';
    end if;
    if new.pic_id is distinct from old.pic_id and not (mgr or (r = 'pimpinan' and old.ditugaskan_oleh = saya)) then
      raise exception 'PIC hanya bisa dialihkan oleh Manager (atau VP untuk tugas yang ia berikan)';
    end if;
    if new.milestone is distinct from old.milestone and not mgr then
      raise exception 'Milestone diatur oleh Manager';
    end if;
    if new.tenggat_awal is distinct from old.tenggat_awal and old.tenggat_awal is not null and not mgr then
      raise exception 'Rebaseline hanya oleh Manager';
    end if;
    if new.status = 'batal' and old.status <> 'batal' then
      if not (mgr or (case when old.ditugaskan_oleh is not null and old.ditugaskan_oleh <> old.pic_id
                           then old.ditugaskan_oleh = saya else old.dibuat_oleh = saya end)) then
        raise exception 'Pembatalan tugas ini perlu persetujuan Manager';
      end if;
      new.dibatalkan_oleh := coalesce(new.dibatalkan_oleh, saya);
      new.dibatalkan_pada := coalesce(new.dibatalkan_pada, now());
      new.status_sebelum_batal := coalesce(new.status_sebelum_batal, old.status);
    end if;
    if old.status = 'batal' and new.status <> 'batal' and not mgr then
      raise exception 'Tugas yang dibatalkan hanya bisa dipulihkan Manager';
    end if;
  end if;
  new.diubah_oleh := saya;
  new.diubah_pada := now();
  return new;
end $$;
create trigger trg_jaga_tugas before insert or update on public.tugas for each row execute function public.jaga_tugas();

-- tugas yang dibatalkan: lepas dependensi tugas lain yang menunggunya
create or replace function public.lepas_dependensi_batal() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'batal' and old.status <> 'batal' then
    update public.tugas set dependensi_id = null where dependensi_id = new.id;
  end if;
  return new;
end $$;
create trigger trg_lepas_dependensi after update of status on public.tugas for each row execute function public.lepas_dependensi_batal();

-- tugas tidak boleh dihapus oleh siapa pun lewat API
create or replace function public.tolak_hapus() returns trigger language plpgsql as $$
begin raise exception 'Data ini tidak bisa dihapus. Batalkan dengan alasan.'; end $$;
create trigger trg_tolak_hapus_tugas before delete on public.tugas for each row
  when (current_user in ('authenticated','anon')) execute function public.tolak_hapus();

-- =====================================================================
-- ROW LEVEL SECURITY
-- =====================================================================
alter table public.pengguna               enable row level security;
alter table public.portofolio             enable row level security;
alter table public.program                enable row level security;
alter table public.pengguna_portofolio    enable row level security;
alter table public.arahan                 enable row level security;
alter table public.tugas                  enable row level security;
alter table public.tugas_checklist        enable row level security;
alter table public.tugas_komentar         enable row level security;
alter table public.tugas_riwayat_tenggat  enable row level security;
alter table public.tugas_dilihat          enable row level security;
alter table public.permintaan             enable row level security;
alter table public.agenda                 enable row level security;
alter table public.agenda_peserta         enable row level security;
alter table public.pesan                  enable row level security;
alter table public.pesan_penerima         enable row level security;
alter table public.pesan_balasan          enable row level security;
alter table public.tautan                 enable row level security;
alter table public.pengaturan             enable row level security;
alter table public.preferensi_pengguna    enable row level security;
alter table public.log_aktivitas          enable row level security;

-- pengguna
create policy pengguna_baca  on public.pengguna for select to authenticated using (public.aktif_saya() or id = auth.uid());
create policy pengguna_ubah  on public.pengguna for update to authenticated using (id = auth.uid() or public.adalah_superadmin()) with check (id = auth.uid() or public.adalah_superadmin());
-- akun baru dibuat lewat Edge Function admin-pengguna (service role), bukan dari browser

-- struktur: dibaca semua anggota aktif, diubah Super Admin
create policy portofolio_baca on public.portofolio for select to authenticated using (public.aktif_saya());
create policy portofolio_tulis on public.portofolio for all to authenticated using (public.adalah_superadmin()) with check (public.adalah_superadmin());
create policy program_baca on public.program for select to authenticated using (public.aktif_saya());
create policy program_tulis on public.program for all to authenticated using (public.adalah_superadmin()) with check (public.adalah_superadmin());
create policy pp_baca on public.pengguna_portofolio for select to authenticated using (public.aktif_saya());
create policy pp_tulis on public.pengguna_portofolio for all to authenticated using (public.adalah_superadmin()) with check (public.adalah_superadmin());
create policy tautan_baca on public.tautan for select to authenticated using (public.aktif_saya());
create policy tautan_tulis on public.tautan for all to authenticated using (public.adalah_superadmin()) with check (public.adalah_superadmin());
create policy pengaturan_baca on public.pengaturan for select to authenticated using (public.aktif_saya());
create policy pengaturan_tulis on public.pengaturan for all to authenticated using (public.adalah_superadmin()) with check (public.adalah_superadmin());

-- arahan
create policy arahan_baca on public.arahan for select to authenticated using (public.aktif_saya());
create policy arahan_tambah on public.arahan for insert to authenticated with check (public.boleh_tulis() and dicatat_oleh = auth.uid());
create policy arahan_ubah on public.arahan for update to authenticated
  using (public.adalah_superadmin() or dicatat_oleh = auth.uid()
         or (public.peran_saya() in ('admin','anggota') and public.portofolio_saya(portofolio_id)))
  with check (public.boleh_tulis());
create policy arahan_hapus on public.arahan for delete to authenticated
  using (public.adalah_superadmin() or dicatat_oleh = auth.uid()
         or (public.peran_saya() = 'admin' and public.portofolio_saya(portofolio_id)));

-- tugas (tidak ada policy delete = tidak bisa dihapus)
create policy tugas_baca on public.tugas for select to authenticated using (public.aktif_saya());
create policy tugas_tambah on public.tugas for insert to authenticated with check (public.boleh_tulis());
create policy tugas_ubah on public.tugas for update to authenticated
  using (public.boleh_ubah_tugas(tugas))
  with check (public.boleh_tulis());

create policy checklist_baca on public.tugas_checklist for select to authenticated using (public.aktif_saya());
create policy checklist_tulis on public.tugas_checklist for all to authenticated
  using (public.boleh_ubah_tugas_id(tugas_id)) with check (public.boleh_ubah_tugas_id(tugas_id));

create policy komentar_baca on public.tugas_komentar for select to authenticated using (public.aktif_saya());
create policy komentar_tambah on public.tugas_komentar for insert to authenticated with check (public.boleh_tulis() and penulis_id = auth.uid());

create policy riwayat_baca on public.tugas_riwayat_tenggat for select to authenticated using (public.aktif_saya());
create policy riwayat_tambah on public.tugas_riwayat_tenggat for insert to authenticated with check (public.boleh_tulis());

create policy dilihat_baca on public.tugas_dilihat for select to authenticated using (public.aktif_saya());
create policy dilihat_tambah on public.tugas_dilihat for insert to authenticated with check (public.aktif_saya() and pengguna_id = auth.uid());

-- permintaan: diajukan siapa pun yang boleh menulis, diputus Manager
create policy permintaan_baca on public.permintaan for select to authenticated using (public.aktif_saya());
create policy permintaan_tambah on public.permintaan for insert to authenticated with check (public.boleh_tulis() and diajukan_oleh = auth.uid() and status = 'menunggu');
create policy permintaan_putus on public.permintaan for update to authenticated using (public.adalah_manager()) with check (public.adalah_manager());

-- agenda
create policy agenda_baca on public.agenda for select to authenticated using (public.aktif_saya());
create policy agenda_tambah on public.agenda for insert to authenticated with check (public.boleh_tulis() and dibuat_oleh = auth.uid());
create policy agenda_ubah on public.agenda for update to authenticated using (public.boleh_ubah_agenda(id)) with check (public.boleh_tulis());
create policy peserta_baca on public.agenda_peserta for select to authenticated using (public.aktif_saya());
create policy peserta_tulis on public.agenda_peserta for all to authenticated using (public.boleh_ubah_agenda(agenda_id)) with check (public.boleh_ubah_agenda(agenda_id));

-- pesan: hanya pengirim, penerima, dan Super Admin
create policy pesan_baca on public.pesan for select to authenticated using ((pengirim_id = auth.uid() and public.aktif_saya()) or public.boleh_lihat_pesan(id));
create policy pesan_kirim on public.pesan for insert to authenticated with check (public.peran_saya() in ('superadmin','pimpinan') and pengirim_id = auth.uid());
create policy penerima_baca on public.pesan_penerima for select to authenticated using (public.boleh_lihat_pesan(pesan_id));
create policy penerima_tambah on public.pesan_penerima for insert to authenticated
  with check (exists (select 1 from public.pesan where id = pesan_id and pengirim_id = auth.uid()));
create policy penerima_baca_tandai on public.pesan_penerima for update to authenticated using (pengguna_id = auth.uid()) with check (pengguna_id = auth.uid());
create policy balasan_baca on public.pesan_balasan for select to authenticated using (public.boleh_lihat_pesan(pesan_id));
create policy balasan_tambah on public.pesan_balasan for insert to authenticated with check (penulis_id = auth.uid() and public.boleh_lihat_pesan(pesan_id));

-- preferensi: milik sendiri
create policy preferensi_sendiri on public.preferensi_pengguna for all to authenticated
  using (pengguna_id = auth.uid()) with check (pengguna_id = auth.uid() and public.aktif_saya());

-- log aktivitas: ditulis pelakunya, dibaca Super Admin / Admin Grup, tidak bisa diubah atau dihapus
create policy log_tambah on public.log_aktivitas for insert to authenticated with check (public.aktif_saya() and pengguna_id = auth.uid());
create policy log_baca on public.log_aktivitas for select to authenticated using (public.peran_saya() in ('superadmin','admin'));

-- anon (belum login) tidak boleh menyentuh tabel apa pun; hanya fungsi email_login
revoke all on all tables in schema public from anon;
revoke execute on all functions in schema public from anon, public;
grant execute on function public.email_login(text) to anon, authenticated;
grant execute on function public.peran_saya(), public.aktif_saya(), public.adalah_manager(), public.adalah_superadmin(),
  public.boleh_tulis(), public.portofolio_saya(text), public.boleh_ubah_tugas(public.tugas), public.boleh_ubah_tugas_id(uuid),
  public.boleh_lihat_pesan(uuid), public.boleh_ubah_agenda(uuid) to authenticated;
-- riwayat hanya tambah: cabut hak ubah/hapus
revoke update, delete on public.tugas_komentar, public.tugas_riwayat_tenggat, public.log_aktivitas, public.pesan_balasan from authenticated;
revoke delete on public.tugas, public.permintaan, public.pesan, public.pengguna from authenticated;

-- =====================================================================
-- VIEW SIAP PAKAI (untuk bot WA, laporan, dan integrasi; mengikuti RLS pemanggil)
-- =====================================================================
create view public.v_tugas with (security_invoker = true) as
select
  t.id,
  pr.kode || '-' || t.no                  as kode_tugas,
  t.judul,
  t.status,
  case t.status when 'todo' then 'Belum dimulai' when 'run' then 'On progress' when 'block' then 'Terkendala'
                when 'review' then 'Menunggu review' when 'done' then 'Selesai' else 'Dibatalkan' end as status_label,
  t.prioritas, t.milestone,
  po.kode as portofolio_kode, po.nama as portofolio,
  pr.kode as program_kode,    pr.nama as program,
  t.pic_id, pic.nama as pic, pic.no_wa as pic_no_wa,
  t.mulai, t.tenggat, t.tenggat_awal,
  (t.status not in ('done','review','batal') and t.tenggat < (now() at time zone 'Asia/Jakarta')::date) as terlambat,
  case when t.status not in ('done','review','batal') and t.tenggat < (now() at time zone 'Asia/Jakarta')::date
       then (now() at time zone 'Asia/Jakarta')::date - t.tenggat else 0 end as hari_telat,
  t.kendala, t.dukungan, t.hasil, t.tautan, t.tags,
  t.ditugaskan_oleh, pb.nama as ditugaskan_oleh_nama,
  t.selesai_pada, t.sumber, t.dibuat_pada, t.diubah_pada
from public.tugas t
join public.program pr on pr.id = t.program_id
join public.portofolio po on po.id = pr.portofolio_id
left join public.pengguna pic on pic.id = t.pic_id
left join public.pengguna pb on pb.id = t.ditugaskan_oleh;
comment on view public.v_tugas is 'Tugas lengkap dengan kode (mis. 1.3-2), nama program, PIC, dan status keterlambatan. Dipakai bot WA dan laporan.';

grant select on public.v_tugas to authenticated;

-- =====================================================================
-- REALTIME: semua perubahan disiarkan ke browser yang sedang membuka dashboard
-- =====================================================================
alter publication supabase_realtime add table
  public.pengguna, public.portofolio, public.program, public.pengguna_portofolio, public.arahan,
  public.tugas, public.tugas_checklist, public.tugas_komentar, public.tugas_riwayat_tenggat, public.tugas_dilihat,
  public.permintaan, public.agenda, public.agenda_peserta, public.pesan, public.pesan_penerima, public.pesan_balasan,
  public.tautan, public.pengaturan;
