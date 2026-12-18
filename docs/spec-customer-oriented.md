# Spec: Project customer oriented (project = inisiatif berstakeholder)

Dicatat: 18/12/2026 · Repo `busdevbio/dashboard-spb` · Status: **DRAF, menunggu persetujuan pengguna sebelum langkah 1**

Sumber: prompt "Dashboard SPB customer oriented" (18/12/2026) + jawaban pengguna 18/12/2026 ("setuju semua" atas 10 usulan, lihat §1). Bila bertentangan dengan spec lama (`spec-tema-target.md`, `spec-portofolio-target-mingguan.md`), spec ini yang berlaku; aturan kerja tetap mengikuti `CLAUDE.md`.

## 1. Keputusan pengguna (18/12/2026)

| # | Keputusan |
|---|---|
| 1 | Portofolio › **Project** menjadi tab pertama untuk SEMUA peran, termasuk VP (mengganti: klik menu → Minggu ini; VP → Ringkasan eksekutif). |
| 2 | Centang ◆ Milestone di form target **dihapus**. ◆ hanya untuk target kunci. 4 target lama ber-◆ menjadi target pendukung biasa (kolom `milestone` tetap, tidak dipakai lagi). |
| 3 | Template tahap §5 prompt dipakai sebagai seed, **ditandai perlu disahkan Manager**. Bukti diatur per tahap: `bukti_wajib` (boolean) + `bukti_ket` (jenis bukti). |
| 4 | Tidak ada seed stakeholder/lokasi: semua 23 target produksi punya counterpart & lokasi kosong (dicek 18/12/2026). Manager mengisi lewat aplikasi bersama pembuatan project. |
| 5 | Spec + migrasi tahap A (hanya menambah, uji lokal) dikerjakan sekarang. Penerapan ke produksi dan tampilan baru **setelah tinjauan uji coba 21/12/2026**. |
| 6 | Project nyata (hub Suralaya, KKP hub Lamongan–Subang, BioCNG Belawan, BioCNG Lombok, Bio-H2 PKC, arang batok Taiba, cangkang sawit Kahatex, …) dibuat Manager lewat aplikasi, bukan migrasi. |
| 7 | "Tanpa project" = **satu baris `program` khusus per portofolio**, kode `N.0`, `jenis = 'tanpa_project'`, bukan `program_id = null`. Alasan: kode activity, RLS, `v_tugas`, saringan portofolio bergantung pada `program_id`; bagian "Di luar project" tetap butuh portofolio. |
| 8 | Kode 9 project jenis pekerjaan lama diganti `N.J1`–`N.J9`; project baru mulai `N.1`. Kode activity/target lama ikut berubah sementara (mis. `1.J2-3`) sampai dipetakan. |
| 9 | **Tanpa layar Pemetaan data lama.** Tabel pemetaan (target → project baru, activity tanpa target → project / Tanpa project) disusun bersama pengguna setelah Manager membuat project, lalu diterapkan lewat satu migrasi data. |
| 10 | Aturan target kunci tambahan: lihat §4 (jadwalkan ulang di baris yang sama, tahap tujuan disimpan, template terkunci, perubahan template hanya untuk project baru, lompat tahap boleh). |

**Usulan untuk 3 "Test target"** (belum dijawab eksplisit): dihapus di migrasi pemetaan (langkah 3), dengan `log_aktivitas` alasan "data uji". Dua di antaranya tanpa activity (1.8/M50 ke-2, 6.6/M53); satu sudah tercapai dengan 1 activity (1.8/M50): activity-nya ikut dipetakan ke Tanpa project 1.0 bila bukan data uji, atau ikut dihapus lewat `hapus_tugas` bila data uji. **Perlu konfirmasi pengguna di langkah 3.**

## 2. Istilah tampilan

Project · Stakeholder · Stakeholder utama · Lokasi · Template tahap · Tahap · Milestone ◆ · **Target kunci** · **Target pendukung** · Jenis pekerjaan · **Tanpa project** · Terakhir dikerjakan · Di luar project. Tetap: Activity, Target, Outcome, Other, Terima/Kembalikan, Dilanjutkan, Tidak tercapai.

Nama database/JS tidak diganti: `program`, `program_id`, `tugas`, `target_mingguan`, `sasaran`, `selesai_bila`, `vTugas`, dll.

## 3. Model data (migrasi tahap A, hanya menambah)

### 3.1 `program` (= project)
Kolom baru:

| Kolom | Isi |
|---|---|
| `jenis` text not null default `'inisiatif'` | `inisiatif` · `jenis_pekerjaan_lama` · `tanpa_project` |
| `template_id` text → `template_tahap` | wajib untuk inisiatif |
| `pic_id` uuid → `pengguna` | PIC project, wajib untuk inisiatif (kolom lama `pj_id` tidak dipakai; drop di langkah 6) |
| `status` text not null default `'aktif'` | `aktif` · `ditunda` · `dihentikan` |
| `alasan_status` text | wajib bila bukan aktif |
| `dibuat_oleh` uuid | |

- Baris lama (63) → `jenis = 'jenis_pekerjaan_lama'`, kode `N.Jk`, belum diarsipkan.
- 7 baris baru `N.0 Tanpa project` (id `sN0`), `jenis = 'tanpa_project'`, tidak muncul di daftar project, Peta target, atau Pipeline.
- Kode project baru otomatis `N.<urut>` (urut = maks. angka bulat di portofolio + 1, tidak dipakai ulang).
- RLS tulis `program`: dari `adalah_superadmin()` menjadi **`is_manager()`** (Sekretaris VP tidak lagi mengubah project). Tulis tetap lewat RPC.

### 3.2 Tabel baru
| Tabel | Kolom |
|---|---|
| `template_tahap` | id text (`komersial`, `fasilitas`, `internal`), nama, urut, aktif |
| `template_milestone` | id uuid, template_id, urutan int, nama, outcome_baku, bukti_wajib boolean, bukti_ket text, aktif |
| `stakeholder` | id uuid, nama, alias text[], jenis (`pln_group`, `bumn_bumd`, `swasta`, `pemerintah_regulator`, `akademisi_konsultan`, `bumdesa_koperasi_kelompok`), digabung_ke uuid, dibuat_oleh, dibuat_pada, diubah_pada |
| `lokasi` | id uuid, nama, jenis (`pembangkit`, `kawasan_kabupaten`, `fasilitas_pihak_lain`, `lainnya`), digabung_ke uuid, dibuat_oleh, dibuat_pada, diubah_pada |
| `program_stakeholder` | program_id, stakeholder_id, urutan (1 = utama); PK (program_id, stakeholder_id) |
| `program_lokasi` | program_id, lokasi_id; PK keduanya |
| `program_riwayat` | riwayat project (hanya tambah, ditulis trigger): dibuat, diubah, status, stakeholder/lokasi berubah, digabung |

- `pg_trgm` aktif; indeks trigram pada `stakeholder.nama`, `lokasi.nama`.
- Seed template: Komersial 8 tahap, Fasilitas 6 tahap (nama & outcome dari prompt §5), Internal 0 tahap. Bukti wajib awal: Komersial tahap 1 = tidak, lainnya ya; Fasilitas semua ya (keterangan bukti sesuai prompt). **Perlu disahkan Manager.**
- Semua pengguna aktif boleh membaca; tulis hanya Manager (RLS `is_manager()` + RPC).

### 3.3 `target_mingguan`
| Kolom | Isi |
|---|---|
| `jenis` text not null default `'pendukung'` | `kunci` · `pendukung` |
| `template_milestone_id` uuid | wajib bila kunci, null bila pendukung |
| `urutan_tahap` int | salinan `template_milestone.urutan` (kunci) |
| `menuju_id` uuid → `target_mingguan` | pendukung: target kunci tujuan, diisi saat dibuat (= target kunci project yang belum tercapai dengan urutan terkecil); tidak bergeser setelah tahap lulus |
| `bukti_url` text (https) | wajib saat target kunci ditandai tercapai bila tahapnya `bukti_wajib` |

- `minggu` **boleh null hanya untuk kunci** (= belum dijadwalkan). Constraint `jenis = 'kunci' or minggu is not null`.
- Kode target kunci: `<project>/T<urutan>` (mis. `1.3/T2`), karena minggu bisa kosong; pendukung tetap `<project>/M<minggu>`.
- Satu target kunci per (program, template_milestone): unique index.
- `counterpart`, `lokasi` (teks) tetap sampai langkah 6, tidak ditampilkan lagi di form.

### 3.4 `tugas`
- `jenis_pekerjaan` text (9 nilai: `kajian`, `tor`, `hoa_mou_pks`, `kontrak_pengadaan`, `perizinan`, `rapat_koordinasi`, `survei_uji_lapangan`, `data_pelaporan`, `persuratan_nota_dinas`), boleh null untuk sementara. Migrasi mengisi dari project lama (k 1–9). RPC `tambah_tugas`/`ubah_tugas` menerima `jenis_pekerjaan` (param baru di akhir, default tebakan server dari judul bila kosong).
- `program_id` tetap NOT NULL. Tanpa project = `sN0`; `target_id` harus null (dijaga trigger).

### 3.5 View
- **`v_project`**: per project inisiatif: kode, nama, portofolio, status, alasan, PIC, template, stakeholder utama + daftar stakeholder, daftar lokasi, `tahap_ke` (urutan tertinggi target kunci tercapai, 0 bila belum), `tahap_total`, `tahap_nama` (nama tahap tercapai tertinggi), milestone berikutnya (target kunci belum tercapai dengan urutan terkecil: nama, minggu), `terakhir_judul`, `terakhir_pada` (activity terakhir yang ditutup di project), `hari_sejak_gerak` (dari `terakhir_pada`, bila belum ada = dari `dibuat_pada`), jumlah target minggu ini & tercapai, `tim_id` PIC project.
- **`v_target`** + `jenis`, `template_milestone_id`, `urutan_tahap`, `menuju_id`, `bukti_url`, status turunan baru `belum_dijadwalkan` (kunci, minggu null) dan `lewat_rencana` (kunci, belum tercapai, minggu < minggu ini). Kolom baru di akhir.
- **`v_riwayat_stakeholder`**: activity `rapat_koordinasi`/`persuratan_nota_dinas` yang ditutup + stakeholder project-nya.

### 3.6 RPC baru (security invoker, Manager, `p_sumber`)
| RPC | Isi |
|---|---|
| `cari_stakeholder(p_teks)` / `cari_lokasi(p_teks)` | Saran kemiripan (trigram nama + alias, juga `ilike`), tidak termasuk yang `digabung_ke`. Semua pengguna. |
| `tambah_stakeholder`, `ubah_stakeholder`, `gabung_stakeholder(p_dari, p_ke)` | Gabung memindahkan semua `program_stakeholder` lalu menandai `digabung_ke`. |
| `tambah_lokasi`, `ubah_lokasi`, `gabung_lokasi` | sama |
| `tambah_project(p_portofolio_id, p_nama, p_stakeholder uuid[], p_lokasi uuid[], p_pic_id, p_template_id, p_rencana jsonb)` | Membuat project + satu target kunci per milestone aktif template (`sasaran` = nama tahap, `selesai_bila` = outcome baku, minggu = rencana atau null, PIC = PIC project, Manager = pembuat). |
| `ubah_project(p_id, p_perubahan jsonb)` | nama, stakeholder, lokasi, PIC, status + alasan, template (hanya bila belum ada target kunci tercapai: target kunci lama yang belum tercapai & tanpa activity dihapus, dibuat ulang dari template baru). |
| `ubah_template_milestone` | Manager mengubah nama/outcome/bukti. Hanya untuk project baru; target kunci yang sudah ada menyimpan salinannya sendiri. |
| `jadwalkan_target_kunci(p_id, p_minggu)` | Mengubah minggu di baris yang sama (≤ +52 minggu, boleh null), tercatat di `target_riwayat` (aksi `dijadwalkan_ulang`). |
| `tandai_tercapai` (diperluas) | Param baru `p_bukti_url` (di akhir). Kunci: wajib bila tahap `bukti_wajib`. |
| `putuskan_target` (diperluas) | Kunci: hanya `tidak_tercapai` (catatan wajib); "Lanjutkan" untuk kunci = `jadwalkan_target_kunci`. |

`tambah_target` tetap; target dari form selalu pendukung; `menuju_id` diisi otomatis.

## 4. Aturan bisnis (dijaga server: trigger + RLS)

1. Membuat project (inisiatif) membuat satu target kunci per milestone template. Template Internal: tidak ada target kunci, tahap tampil "—".
2. **Tahap = urutan tertinggi target kunci `hasil = tercapai`.** Lompat tahap boleh. Tidak ada tombol naik tahap.
3. Target kunci: hanya ditandai tercapai oleh Manager; `bukti_url` wajib bila tahap `bukti_wajib`; **tidak pernah tercapai otomatis** (`_hitung_target()` melewati jenis kunci). Penarikan kembali oleh Manager, tercatat.
4. Target pendukung: aturan sekarang tetap (tercapai otomatis, Tandai tercapai/tarik kembali, Lanjutkan/Tidak tercapai). Target lanjutan menyalin `menuju_id`.
5. Pendukung ≤ 8 minggu ke depan; kunci ≤ 52 minggu atau kosong. Kunci lewat minggu rencana: **Jadwalkan ulang** (baris sama, tercatat) atau **Tidak tercapai** (catatan wajib). Kunci tidak dibuat lanjutan.
6. Project `ditunda`/`dihentikan`: tidak bisa diberi target baru, activity baru, atau penautan target; alasan wajib. Target yang sudah ada tetap.
7. Project inisiatif wajib ≥ 1 stakeholder dan ≥ 1 lokasi (diperiksa RPC; constraint trigger deferred). Stakeholder/lokasi hasil gabungan tidak bisa dipilih lagi.
8. Gerak terakhir = `ditutup_pada` activity terakhir di project.
9. Activity di `N.0 Tanpa project` tidak boleh punya target. Project `jenis_pekerjaan_lama` tidak bisa dipilih untuk target/activity baru setelah langkah 4 (dijaga tampilan dulu, server di langkah 6).
10. Aturan activity, review, eskalasi, hak akses lain tidak berubah. Anggota ditolak membuat/mengubah project, stakeholder, lokasi, template, target (RLS + RPC).

## 5. Pemetaan data lama (langkah 3)

1. Migrasi tahap A: `tugas.jenis_pekerjaan` diisi dari project lama; project lama → `N.Jk`.
2. Manager membuat project nyata lewat aplikasi (setelah langkah 2 terbit).
3. Claude menyusun tabel pemetaan dari 23 target + 9 activity tanpa target (data produksi saat itu) → pengguna menyetujui → migrasi data: `target_mingguan.program_id`, `tugas.program_id` ikut target, activity tanpa target → project atau `N.0`. Nomor target/activity diurutkan ulang per project (kode berubah, seperti 04/12/2026). Diuji dalam satu transaksi (`psql -1`) pada salinan data produksi.
4. Uji angka: target per minggu, activity open, kendala, lewat deadline, angka sidebar/Ringkasan/Bahan rakor sebelum = sesudah (pemetaan tidak mengubah hitungan, hanya pengelompokan).
5. Project `N.Jk` diarsipkan setelah kosong (langkah 6).

## 6. Tampilan

Mengikuti tema yang ada (`style.css`, Barlow, terang/gelap); mockup hanya acuan susunan. Penjelasan di Pengaturan › Panduan. Semua teks lewat `i18n.js`. HP 390 px tanpa scroll samping.

### 6.1 Pengaturan (langkah 2, Manager menulis, semua melihat)
- **Portofolio & project**: daftar project inisiatif per portofolio + "+ Tambah project"; project jenis lama ditampilkan terpisah "Jenis pekerjaan lama (dipetakan)".
- **Form project**: Nama* · Portofolio* · Stakeholder* (cari/tambah, banyak, pertama = "Utama", bisa diurutkan) · Lokasi* (cari/tambah, banyak) · PIC project* · Status (saat mengubah; alasan wajib bila bukan aktif) · Template tahap* (3 kartu) · daftar milestone ◆ dari template dengan isian minggu rencana (boleh kosong).
- **Pop-up tambah stakeholder**: Nama* · kotak "Sudah ada stakeholder yang mirip" (`cari_stakeholder`, saat mengetik, tombol "Pakai ini") · Jenis organisasi* · Alias. **Pop-up tambah lokasi**: Nama* · Jenis lokasi* · cek mirip yang sama.
- **Tab Stakeholder / Lokasi**: cari, saring jenis, "+ Tambah", tabel (nama + alias, jenis, jumlah project, Ubah). Baris mirip diberi warna "Mirip: …" + **Gabungkan**. Klik nama → halaman stakeholder/lokasi (semua project terkait).
- **Tab Template tahap**: ubah nama, outcome, bukti wajib + keterangan, urutan; label "perlu disahkan Manager" sampai Manager menekan "Sahkan" (disimpan di `pengaturan`).

### 6.2 Portofolio › Project (langkah 4–5)
- Tab: **Project** · Minggu ini · Peta target · Ringkasan eksekutif. Klik menu Portofolio selalu membuka Project (semua peran).
- Saringan: cari (project, stakeholder, lokasi, alias) · stakeholder · lokasi · PIC · status · Daftar | Pipeline. Saringan tim (dasar: tim PIC project) dan dropdown portofolio tetap berlaku.
- **Daftar**: satu tabel per portofolio: Project + stakeholder utama · Lokasi · Tahap (`2/6 · KKP/TVV selesai` + bilah) · Terakhir dikerjakan (judul + `n hari lalu`, berwarna bila > 30) · Target minggu ini (status + nama + `x/y activity diterima`) · PIC. Ditunda/dihentikan pudar. Di bawahnya **Di luar project** (activity open di `N.0`: judul, portofolio, PIC, deadline, status + tautan ke Activity tersaring) dan satu baris kecil portofolio tanpa project.
- **Pipeline** (langkah 5): pilih template; kolom = tahap (0 = belum ada tahap tercapai); kartu project: portofolio, nama, stakeholder utama, satu keterangan (berjalan / tanpa gerak n hari / kendala / dilanjutkan n×). Kolom kosong "Kosong".
- **Halaman project** (`#project/<id>`): jejak navigasi, nama + status, chip stakeholder (Utama), chip lokasi, PIC, template, Ubah project, + Tambah target. Kotak Tahap; kotak Target dikelompokkan per milestone (aktif: "Menuju tahap n · ◆ …", target kunci di atas + pendukung, "Target pendukung x dari y tercapai"; tahap lulus satu baris: tanggal, jumlah pendukung, tautan bukti). Kanan: Activity open, Riwayat stakeholder.

### 6.3 Form target dan activity (langkah 4)
- **Target**: Project* (ringkasan: portofolio, stakeholder utama, lokasi, PIC, bilah tahap, milestone berikutnya) · Minggu* · PIC* (bawaan PIC project) · Nama target* · Outcome* · Manager penanggung jawab*. Counterpart, Lokasi, ◆ dihapus. Selalu pendukung.
- **Target kunci** (dari halaman project): Tandai tercapai (pop-up: bukti URL, catatan), Jadwalkan ulang (minggu/kosong), Tidak tercapai (catatan). Nama & outcome bisa diubah Manager sebelum tercapai.
- **Activity**: + Jenis pekerjaan (9 pilihan, ditebak dari judul memakai kata kunci `deskripsi` project lama, bisa diganti) · Project: "Tanpa project (pekerjaan sekali selesai)" per portofolio → Untuk target terkunci Other.

### 6.4 Menu lain (langkah 5)
- Minggu ini, Peta target (baris = project inisiatif; target kunci tampil di minggu rencananya dengan ◆), Ringkasan eksekutif, Bahan rakor, Laporan mingguan: dikelompokkan per project inisiatif; **target kunci tanpa minggu tidak dihitung** di angka mingguan (`targetMg`). "Project diam" diganti `hari_sejak_gerak > 30`.
- Activity: saringan Tanpa project dan Jenis pekerjaan; Beban kerja + kolom `% Tanpa project`.
- Kotak masuk Manager: info "Project tanpa gerak > 30 hari" (ke Manager tim PIC project; PIC tanpa tim → semua Manager) dan butir aksi "Target kunci lewat minggu rencana" (ke Manager penanggung jawab target: Jadwalkan ulang / Tidak tercapai).

## 7. Urutan pengerjaan

| Langkah | Isi | Produksi |
|---|---|---|
| 0 | Spec ini | — |
| 1 | Migrasi tahap A (§3, §4) + `test/project.test.js` (RLS, RPC, trigger, tahap, kunci tidak otomatis, gabung) + seed lokal `test/seed-project.js` + `docs/STRUKTUR-DATA.md` | Migrasi diterapkan setelah 21/12 dan persetujuan. Tampilan lama tetap jalan (kolom baru berdefault; kode `N.Jk` hanya mengubah teks kode). |
| 2 | Pengaturan: Stakeholder, Lokasi, Template tahap, form project + pop-up | Push setelah migrasi diterapkan |
| 3 | Pemetaan data lama (§5) | Migrasi data atas persetujuan tabel pemetaan |
| 4 | Portofolio › Project (Daftar), halaman project, form target & activity | |
| 5 | Pipeline, Di luar project, menu lain, Kotak masuk, Beban kerja | |
| 6 | Pembersihan (setelah 2 minggu stabil + izin): arsip `N.Jk`, drop `counterpart`/`lokasi` teks, `milestone`, `pj_id`, kolom lama lain | |

Setiap langkah: semua uji lama + uji baru lulus, tangkapan layar 1280 & 390 px terang/gelap untuk perubahan tampilan, catatan Keputusan di `CLAUDE.md`.

## 8. Uji terima

1. Manager membuat project template Fasilitas (stakeholder + lokasi) → 6 target kunci, tahap 0/6.
2. Ketik "Pupuk Kujang" saat "PT Pupuk Kujang Cikampek" (alias PKC) ada → saran "Pakai ini"; ketik "PKC" → saran yang sama.
3. Gabungkan dua stakeholder → semua project pindah, yang digabung tidak muncul di pilihan.
4. Target kunci tidak bisa tercapai tanpa `bukti_url` (bila wajib) dan tidak tercapai otomatis walau semua activity tertaut diterima.
5. Target kunci ke-2 tercapai → tahap 2/6 di Daftar, halaman project, Pipeline.
6. Target pendukung tetap tercapai otomatis.
7. Anggota ditolak membuat/mengubah project, target, stakeholder, lokasi, template (web dan RPC).
8. Activity Tanpa project tampil di Di luar project dan saringan Activity; tidak bisa diberi target.
9. Saringan lokasi "PLTU Suralaya" → semua project di lokasi itu.
10. Project ditunda → tambah target ditolak; alasan wajib.
11. Jadwalkan ulang target kunci mengubah baris yang sama dan tercatat; target kunci tanpa minggu tidak masuk angka mingguan.
12. Semua target & activity lama tetap terbaca selama transisi; pemetaan tanpa kehilangan data; angka Portofolio/sidebar/Ringkasan/Bahan rakor sama sebelum & sesudah pemetaan.
13. Semua uji lama lulus; 1280 & 390 px, terang & gelap.

## 9. Risiko dan hal terbuka

- **Seed template belum sah**: nama tahap & bukti perlu disahkan Manager sebelum project nyata dibuat (mengubah template setelahnya tidak mengubah project lama).
- **Beban entri awal**: 7+ project × stakeholder × lokasi diisi manual oleh Manager; tanpa itu Daftar kosong. Usul: Manager membuat project dalam satu sesi kerja setelah langkah 2 terbit.
- **Dua dasar tim**: Portofolio › Project memakai tim PIC project, Minggu ini memakai tim Manager penanggung jawab target. Bisa membingungkan; dipantau.
- **Kode berubah dua kali** (N.Jk sekarang, lalu project baru saat pemetaan). Kode lama yang tercatat di luar aplikasi (WA, notulen) tidak lagi cocok.
- **Tanpa project jadi tempat buangan**: dipantau lewat `% Tanpa project` di Beban kerja.
- Template Internal (tanpa tahap) tidak menjawab "sudah sampai mana"; jawabannya hanya terakhir dikerjakan + target minggu ini.
