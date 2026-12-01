# Spec: Portofolio roadmap + Target mingguan

Dicatat: 01/12/2026 · Status: disepakati, siap dikerjakan di Claude Code · Repo `busdevbio/dashboard-spb` · Supabase `dashboard-spb`

**Hubungan dengan spec lain**
- Menggantikan **§3 (Menu Portofolio)** dan **§4 (Ringkasan eksekutif)** pada `docs/spec-portofolio-ringkasan-tanpa-rag.md`. §1, §2 (kecuali `tugasSorotan`), §5, §6 (yang tidak menyangkut kartu program), dan §7 spec itu **tetap berlaku**: RAG dihapus, `isEskalasi`, `aktivitasTerakhir`, `isDiam`.
- Mengubah `docs/spec-penyederhanaan-tugas.md` (sudah terbangun): sub-tab **Timeline disembunyikan** dan centang **Milestone pindah dari tugas ke target**.
- Nama kolom indikatif. Ikuti urutan di `CLAUDE.md`: tambah dulu, ubah tampilan, hapus paling akhir.

**Kondisi database per 01/12/2026 (setelah dikosongkan):** portofolio, program, tugas (+ riwayat dll.), agenda (+ peserta, ruangan), arahan, pesan, permintaan, log_aktivitas = **0 baris**. Yang tersisa: `pengguna` (1: fikri, superadmin, layanan), `ruangan` (26), `tautan` (2), `pengaturan` (1), `preferensi_pengguna` (1). Akun Manager dibuat oleh Fikri lewat Pengaturan sebelum sesi 2.

**Definisi Manager:** tidak ada nilai enum `manager`. **Manager = pengguna aktif dengan `peran = 'superadmin'` dan `penerima_eskalasi = true`.** Fikri superadmin tetapi bukan Manager. Buat fungsi server `is_manager()` (security definer, berdasarkan `auth.uid()`) dan pakai di RLS dan semua RPC target. Pakai juga untuk aturan lama yang saat ini ditulis "hanya Manager" bila belum memakai definisi yang sama (cek di migrasi 0001–0007).

---

## 1. Keputusan

1. **Hierarki: Portofolio → Program → Target mingguan → Tugas.** Target = hasil yang ingin dicapai dalam satu minggu (Senin–Jumat). Tugas = pekerjaan untuk mencapainya.
2. **Portofolio mengikuti roadmap Bioenergy & New Energy (Danantara)**: 6 lini roadmap + 1 portofolio **Pendukung** (tidak wajib punya target).
3. **Hanya Manager** (`is_manager()`) yang membuat, mengubah, menghapus, dan mengevaluasi target. VP melihat saja. Anggota tidak bisa mengusulkan target.
4. **Satu target = satu minggu.** Target yang belum tercapai bisa **dibawa ke minggu berikutnya** sebagai target baru yang tertaut ke target asal. Hitungan dibawa ditampilkan.
5. **Wajib ada "Selesai bila…"** (definisi selesai) pada setiap target.
6. **Evaluasi oleh Manager**, mulai Jumat minggu berjalan: Tercapai / Sebagian / Tidak tercapai. Hasil target **tidak dihitung otomatis** dari tugas; sistem hanya menampilkan progres tugas.
7. **Milestone = target bertanda ◆.** Centang Milestone di tugas tidak dipakai lagi.
8. **Perencanaan ke depan**: target biasa maks. **8 minggu** ke depan. Target milestone ◆ boleh sampai **52 minggu** ke depan.
9. **Timeline tugas (Gantt) diganti "Peta target"** di menu Portofolio (baris = program, kolom = minggu).
10. **Tugas tanpa target tetap boleh** (rutin, administrasi).
11. Tidak ada skor target per program atau per orang. Yang ditampilkan hanya fakta: tercapai x dari y, dibawa n kali.

## 2. Struktur portofolio & program (data awal)

Nama program adalah **contoh awal**. Manager bisa mengubahnya lewat Pengaturan grup. Teks roadmap diambil dari slide "Bioenergy & New Energy Business Development Roadmap" (foto layar, 01/12/2026); **cocokkan dengan dokumen sumber sebelum dipakai di luar tim.**

| Kode | Portofolio | Roadmap (kolom baru `portofolio.roadmap`) | Program |
|---|---|---|---|
| 1 | Biomassa | 2026: 3,7 juta ton (innovative revenue 200 kTon) · 2027: 4,5 juta ton (480 kTon) | 1.1 Operasional & kontrak pasokan PLN Group · 1.2 Biomass Hub & Main Hub · 1.3 Ekosistem biomassa BUM Desa · 1.4 Stockpile & logistik · 1.5 Innovative revenue (non-PLN & ekspor) |
| 2 | Bio-Charcoal | 2026: 0,8 kTon · 2027: 4 kTon | 2.1 Pasar & offtaker biochar · 2.2 Model keuangan biochar · 2.3 Teknologi & mitra pirolisis · 2.4 Pasokan bahan baku · 2.5 Sertifikasi karbon |
| 3 | Waste Management | 2026: 5,4 kTon · 2027: 18 kTon, konstruksi RDF Plant ke-1 | 3.1 BBJP TPS3R Pesanggrahan · 3.2 Offtake TPS Gedebage · 3.3 Kemitraan pemda · 3.4 FS & izin RDF Plant ke-1 · 3.5 Uji bakar RDF di PLTU |
| 4 | Biogas / BioCNG | 2026: 1.000 MMBTU · 2027: 2.000 MMBTU, konstruksi Biogas Plant ke-1 | 4.1 BioCNG Belawan · 4.2 BioCNG Pangalengan · 4.3 Kemitraan feedstock POME · 4.4 FS & izin Biogas Plant ke-1 · 4.5 Skema harga & offtake gas |
| 5 | De-dieselization | 2026: pasok 1 unit PLTD · 2027: 1 MW (~750 kg/jam), 4 unit | 5.1 Pemetaan PLTD kandidat · 5.2 Pasokan bioenergi PLTD unit-1 · 5.3 Teknologi gasifier/syngas · 5.4 Skema bisnis & tarif · 5.5 Uji coba PLTD Sengguruh |
| 6 | Bio-Hydrogen / Green Ammonia | 2026: studi pasokan amonia & blending H2 · 2027: uji amonia < 3%, blending H2 < 5% | 6.1 Bio-H2 CISRI × Pupuk Kujang · 6.2 Bio-H2 Samator · 6.3 Gasifikasi H2 PLTMG Sei Gelam · 6.4 Studi pasokan amonia · 6.5 Studi hydrogen blending |
| 7 | Pendukung (tanpa target wajib) | – | 7.1 Renstra & RKAP unit · 7.2 Kepatuhan, KPI & audit · 7.3 Kajian pasar, harga, regulasi & data · 7.4 Persuratan, nota dinas & pelaporan · 7.5 Agenda, rapat & layanan VP |

**Pengisian struktur:** tabel portofolio dan program sudah kosong. Buat file migrasi baru yang meng-insert 7 portofolio dan 35 program di atas, memakai pola id yang sama dengan data awal lama (`g1`…`g7`, `s11`…`s75`) bila kode di aplikasi atau `v_tugas` bergantung pada pola itu. Beri warna portofolio yang berbeda-beda. Tambah kolom `portofolio.roadmap text` dan `portofolio.wajib_target boolean default true` (false untuk 7). Perbarui juga file seed struktur lama di repo supaya instalasi baru (dan uji lokal) memakai struktur ini.

## 3. Model data

**Tabel baru `target_mingguan`** (nama sengaja dibedakan dari kolom lama `program.target` yang berisi tanggal target program):

| Kolom | Tipe | Keterangan |
|---|---|---|
| id | uuid | |
| program_id | ref program | wajib |
| minggu | date | Senin minggu itu (cek `isodow = 1`) |
| no | int | urutan dalam program + minggu yang sama (1, 2, …) |
| sasaran | teks | wajib; hasil, bukan aktivitas |
| selesai_bila | teks | wajib |
| pic_id | ref pengguna | PIC utama target |
| milestone | boolean | default false |
| hasil | `tercapai` / `sebagian` / `tidak_tercapai` / null | |
| catatan_evaluasi | teks | wajib bila hasil ≠ tercapai |
| dievaluasi_oleh, dievaluasi_pada | ref, waktu | otomatis |
| asal_id | ref target_mingguan | target asal bila dibawa |
| kali_dibawa | int | 0 untuk target baru; asal + 1 bila dibawa |
| dibuat_oleh/pada, diubah_oleh/pada, sumber | | seperti tabel lain |

- **Kode tampilan:** `<kode program>/M<minggu ISO>`, ditambah `-<no>` bila ada lebih dari satu target di program dan minggu yang sama. Contoh: `1.2/M49`, `1.2/M49-2`. Pergantian tahun memakai `M01 2027` (2026 punya M53: 28/12/2026–01/01/2027).
- **Kolom baru `tugas.target_id`** (uuid, nullable). Trigger: program target harus sama dengan program tugas. Perubahan tautan tercatat di riwayat tugas.
- `tugas.milestone`: tidak dipakai di UI/RPC, kolom **jangan di-drop** sampai uji coba stabil.
- **Status target** (diturunkan, tidak disimpan): `rencana` (minggu > minggu ini) · `berjalan` (minggu = minggu ini, belum dievaluasi) · `menunggu_evaluasi` (minggu < minggu ini, belum dievaluasi) · `tercapai` / `sebagian` / `tidak_tercapai`.
- **View `v_target`**: kode, portofolio, program, minggu_iso, status, pic, milestone, kali_dibawa, n_tugas, n_oke, n_open, n_kendala, n_lewat_deadline, asal_kode.
- "Minggu ini" = Senin–Minggu menurut zona `Asia/Jakarta` di server.

## 4. RPC dan aturan (validasi di server, bukan hanya JS)

- `tambah_target`, `ubah_target`, `hapus_target`, `evaluasi_target(id, hasil, catatan, bawa)`. `tambah_tugas` dan `ubah_tugas` menerima `target_id`.
- Keempat RPC target hanya untuk **`is_manager()`** (RLS + RPC). Semua pengguna yang login boleh membaca.
- `tambah_target`: minggu ≥ minggu ini; minggu ≤ minggu ini + 8 (milestone: + 52); sasaran dan selesai_bila wajib.
- `ubah_target`: hanya sebelum dievaluasi.
- `hapus_target`: hanya bila belum dievaluasi **dan** tidak ada tugas yang tertaut. Selain itu ditolak (jejak tetap ada).
- `evaluasi_target`: boleh mulai **Jumat minggu target**; catatan wajib bila bukan tercapai; `bawa = true` hanya untuk sebagian/tidak tercapai.
- **Bawa ke minggu berikutnya**: buat target di minggu + 1 dengan sasaran, selesai_bila, pic, dan milestone yang sama; `asal_id` = target lama; `kali_dibawa` + 1. **Tugas open yang tertaut dipindah ke target baru.** Tugas yang sudah ditutup tetap di target lama. Semua tercatat di riwayat.
- **Tercapai tetapi masih ada tugas open**: boleh. Tampilkan peringatan "masih ada n tugas open"; tugas tetap tertaut ke target lama.
- Penautan tugas ke target: siapa pun yang berhak mengubah tugas itu (anggota untuk tugasnya sendiri), ke target mana pun di program yang sama dengan status `berjalan` atau `rencana`.

## 5. Menu Portofolio

**Bilah atas:** dropdown **Portofolio** (Semua / 1–7) · pemilih minggu `‹ M49 · 30/11–04/12/2026 ›` · tampilan **Minggu ini / Peta target** · tombol **Tambah target** (khusus Manager). Pilihan disimpan per browser (try/catch).

**Kotak angka** (sesuai minggu dan portofolio yang dipilih): Target · Tercapai (`dinilai Jumat` bila belum ada evaluasi) · Tugas belum oke · Kendala 🚩.

### 5a. Tampilan "Minggu ini"
(Direvisi 01/12/2026: kartu satu kolom, daftar tugas selalu tampil, baris "Tanpa target minggu ini" dihapus.)

Per portofolio **yang punya target** pada minggu terpilih:
- **Header portofolio**: kode, nama, `n target · n dari m program` (tanpa angka roadmap).
- **Kartu target satu kolom, lebar penuh** (tanpa grid), berurutan ke bawah. Tidak ada klik buka/tutup: semua isi kartu selalu tampil.
- **Header kartu**:
  1. **Sasaran** sebagai judul besar; di kanannya label status bila bukan Berjalan (Rencana, Menunggu evaluasi, atau **label hasil** Tercapai/Sebagian/Tidak tercapai setelah dievaluasi) dan tombol **Ubah target** (Manager, target belum dievaluasi).
  2. Baris kecil: `<nama program> · <kode target>` · ◆ bila milestone · `dibawa n×` · PIC · bilah progres `x/y tugas oke` · `🚩 n` · `n lewat deadline`.
  3. Peringatan program diam (`isDiam`) bila berlaku.
  4. `Selesai bila: …`.
- **Tabel tugas** (selalu tampil): Kode · Judul · PIC · Deadline · Status.
  - 🚩 di depan judul bila terkendala. Deadline merah + `lewat n hari` bila lewat.
  - Status: tugas open = kolom Kanban (`Belum dimulai` / `On progress`); ditutup = `Menunggu review`, `Selesai · oke`, `Tidak bisa · oke`.
  - Urutan: 🚩/lewat deadline → open lainnya (deadline terdekat) → menunggu review → selesai (ditutup terbaru dulu).
  - Klik baris → rincian tugas.
- Di bawah tabel selalu **+ Tambah tugas untuk target ini** (form tugas dengan program dan target terisi). Target tanpa tugas: "Belum ada tugas untuk target ini." + tombol yang sama. Tombol hanya muncul bila target masih bisa ditautkan (berjalan/rencana, belum dievaluasi) dan pengguna boleh membuat tugas di program itu.
- **Blok evaluasi** (Manager, mulai Jumat, target belum dievaluasi) langsung tampil di bawah tabel: Tercapai / Sebagian / Tidak tercapai → pop-up evaluasi (catatan, **Bawa ke minggu berikutnya**). Setelah dievaluasi: label hasil di header kartu; catatan, penilai & waktu, `Dibawa ke <kode>`, dan peringatan tugas open (bila Tercapai) di bawah tabel.
- Di bawah kartu, satu baris (bila ada): `⚠ Program diam: 1.4, …` (program diam yang tidak punya target minggu itu) dan `Tugas di luar target: n tugas open` (klik → tab Tugas dengan filter portofolio + Tanpa target).

Portofolio **tanpa target** minggu terpilih: satu baris abu-abu `<portofolio>: belum ada target minggu ini` (minggu lalu: `tidak ada target pada minggu ini`), ditambah tanda program diam / tugas di luar target bila ada, dan tombol **+ Tambah target** untuk Manager (minggu ini/ke depan).

Daftar lengkap program hanya ada di **Peta target** dan **Pengaturan**; baris "Tanpa target minggu ini: 1.3, 1.4, …" tidak dipakai lagi.

- **HP** (≤ 600 px): tabel tugas menjadi baris bertumpuk: judul (🚩) di baris pertama, lalu kode · PIC · deadline · status.
- **Peringatan lunak** saat Manager menambah target ke-9 atau lebih dalam satu minggu: "Lebih dari 8 target minggu ini. Yakin semuanya prioritas?" Tetap bisa disimpan.
- **Keadaan kosong** (belum ada target sama sekali): ajakan untuk Manager "Buat target pertama minggu ini" + tombol; untuk role lain "Belum ada target minggu ini."

### 5b. Tampilan "Peta target" (pengganti Timeline)
- Baris = program (yang pernah atau akan punya target dalam rentang tampilan), dikelompokkan per portofolio. Kolom = minggu.
- Rentang default: 3 minggu lalu s.d. 4 minggu ke depan; pilihan cepat **8 minggu · Kuartal ini · 6 bulan**.
- Sel: warna hasil (tercapai hijau, sebagian kuning + panah dibawa, tidak tercapai merah, berjalan biru, rencana garis putus-putus, menunggu evaluasi abu-abu tebal) dan ◆ untuk milestone. Lebih dari satu target dalam satu sel: tampilkan angka.
- Klik sel → rincian target (sasaran, selesai bila, hasil, catatan, daftar tugas).
- Kolom minggu ini disorot.

### 5c. Panel bawah
"Cara membaca": arti status target, dibawa n×, ◆ milestone, program diam, tugas di luar target.

## 6. Tab Tugas (penyesuaian dari versi yang sudah terbangun)

- **Sub-tab**: Kanban · Daftar · Riwayat · Beban kerja. **Timeline disembunyikan** dari menu (rute lama diarahkan ke Portofolio › Peta target); kode Timeline dihapus setelah uji coba 2 minggu stabil.
- **Form Tambah/Ubah**: tambah dropdown **Untuk target (opsional)**, berisi target program terpilih dengan status berjalan atau rencana. Kalau program diganti, target dikosongkan. Kalau target dipilih lebih dulu, program ikut terisi. **Hapus centang Milestone.**
- **Peringatan lunak** bila deadline tugas melewati Jumat minggu target: "Deadline di luar minggu target". Tetap bisa disimpan.
- **Kartu**: tambah label kecil kode target (mis. `1.2/M49`) di baris terakhir, tanpa menambah baris. Kartu tidak lagi menampilkan ◆.
- **Bar filter**: tambah dropdown **Target** (Semua · Target minggu ini · Tanpa target · daftar target minggu ini).
- **Daftar**: tambah kolom Target, dan opsi kelompokkan per target.
- **Riwayat**: tambah kolom Target.
- **Beban kerja**: tambah `% tugas open di luar target` per orang.

## 7. Ringkasan eksekutif (menggantikan §4 spec RAG)

1. **Kalimat utama**: `Target M49: n di p program · minggu lalu tercapai a dari b · x tugas open · e dieskalasi · m dari k milestone jatuh tempo tercapai.` Bagian bernilai 0 untuk eskalasi dihilangkan.
2. **Empat kotak angka**: Kendala 🚩 (n · x > 5 hari kerja) · Lewat deadline (n · x > 3 hari) · **Target minggu lalu tercapai a/b** (sebagian s · tidak t) · Arahan belum ditindaklanjuti.
3. **Perlu perhatian atau keputusan** (maks. 7 butir, lalu `Lihat semua di Portofolio`), urutan:
   1. target dengan **kali_dibawa ≥ 3**,
   2. target **tidak tercapai** minggu lalu (dengan catatan evaluasi),
   3. milestone ◆ yang tidak tercapai atau menunggu evaluasi,
   4. tugas `isEskalasi`,
   5. program diam.
   Klik target → Portofolio pada minggu dan kartu itu; klik tugas → rincian tugas.
4. **Peta program**: tabel per portofolio: Program · **Target minggu ini** (sasaran singkat atau –) · Open · 🚩 · Lewat · Aktivitas terakhir.
5. **Kolom kanan**: Penugasan dari Anda (tetap) · **Milestone ◆ 90 hari ke depan** (dari target milestone) · **Capaian 30 hari**: target milestone tercapai + tugas prioritas oke (maks. 8).
- **Milestone jatuh tempo** = target milestone dengan minggu < minggu ini. Tercapai = hasil `tercapai`.

## 8. Menu lain

- **Kotak masuk**:
  - Manager, Jumat: `Evaluasi n target minggu ini`.
  - Manager, Senin: `n target minggu lalu belum dievaluasi` (tetap muncul sampai dievaluasi) dan `Belum ada target minggu ini` bila 0 target di portofolio yang wajib target.
  - PIC target: `Anda PIC target <kode>: <sasaran>` saat target dibuat atau dibawa.
  - PIC tugas yang dipindah karena target dibawa: info `Tugas dipindah ke <kode baru>`.
- **Sidebar `#idx`**: `Target minggu ini n · tercapai minggu lalu a/b`, baris kedua `Tugas open n · 🚩 n · lewat n`.
- **Bahan rakor**: bagian pertama **Hasil target minggu lalu** (per portofolio: kode, sasaran, hasil, catatan, dibawa n×), lalu **Target minggu ini**, lalu bagian yang sudah ada.
- **Laporan mingguan PDF**: slide 1 tambah `Target tercapai x dari y` (tim) atau target tempat orang itu menjadi PIC (per orang). Slide 4 "Rencana minggu depan" diisi target minggu depan bila sudah ada.
- **Pengaturan grup**: kolom roadmap per portofolio, centang wajib target, dan urutan program bisa diubah Manager.
- **Aturan & hak akses**: tambah aturan target (siapa membuat, kapan evaluasi, bawa ke minggu berikutnya, milestone). Tiga aturan emas tetap.
- **i18n** ID & EN untuk semua teks baru. **`docs/STRUKTUR-DATA.md`**: tabel `target_mingguan`, `v_target`, `is_manager()`, RPC baru, contoh perintah bot ("target minggu ini apa?", "tugas untuk target 1.2/M49").

## 9. Data dummy (hanya untuk uji lokal, jangan masuk production)

Buat di `test/` (atau seed uji) sekitar 10 target untuk M48 (sudah dievaluasi: tercapai, sebagian + dibawa, tidak tercapai) dan M49 (berjalan), 2–3 tugas per target, ditambah 3 target rencana M50–M51 dengan 2 milestone ◆. Contoh: `1.2/M49` "TOR KKP Hub Lamongan & Subang final diserahkan ke TVV" (dibawa 2×) · `3.2/M49` "HoA PNRE siap paraf" · `6.1/M49` "Usulan harga jual Bio-H2 ke PKC disepakati internal" · `4.1/M48` tidak tercapai.

## 10. Uji terima

- [ ] Struktur 7 portofolio / 35 program aktif di production dan di seed lokal.
- [ ] `is_manager()` true hanya untuk superadmin dengan penerima_eskalasi. Akun anggota, VP, dan Admin (superadmin tanpa penerima eskalasi, mis. Fikri) **tidak bisa** tambah/ubah/hapus/evaluasi target (web dan RPC). Manager bisa.
- [ ] Target tanpa `selesai_bila` ditolak. Target 9 minggu ke depan (bukan milestone) ditolak; milestone 9 minggu ke depan diterima; target untuk minggu lalu ditolak.
- [ ] Evaluasi sebelum Jumat ditolak; Sebagian/Tidak tanpa catatan ditolak.
- [ ] Sebagian + bawa → target baru M+1 dengan `dibawa 1×`; tugas open pindah; tugas yang sudah ditutup tetap di target lama; tercatat di riwayat; PIC dapat notifikasi.
- [ ] Hapus target yang sudah punya tugas ditolak.
- [ ] Tugas di program 1.2 tidak bisa ditautkan ke target program 3.2 (trigger).
- [ ] Form tugas: pilih target → program terisi; ganti program → target kosong; tanpa centang Milestone; deadline lewat Jumat → peringatan, tetap tersimpan.
- [ ] Sub-tab Timeline tidak tampil; rute lama mengarah ke Peta target.
- [ ] Peta target: warna dan ◆ sesuai data uji; klik sel → rincian.
- [ ] Angka target di Portofolio, Ringkasan eksekutif, sidebar, Bahan rakor, dan laporan mingguan sama untuk data yang sama.
- [ ] Target dibawa 3× muncul paling atas di "Perlu perhatian".
- [ ] Kotak masuk Jumat/Senin sesuai §8 (uji dengan tanggal tiruan).
- [ ] Keadaan kosong (0 target, 0 tugas) tampil rapi di semua menu tanpa error.
- [ ] Tidak ada teks RAG; semua uji RLS, sinkron, dan UI yang ada tetap lulus.

## 11. Urutan pengerjaan (satu sesi Claude Code per langkah, satu PR per sesi)

1. **Database**: `is_manager()` → struktur 7 portofolio / 35 program + `portofolio.roadmap`, `wajib_target` → tabel `target_mingguan`, `tugas.target_id`, trigger, `v_target`, RPC, RLS → uji RLS. Perbarui `CLAUDE.md` (Keputusan) dan simpan spec ini di `docs/`.
2. **Menu Portofolio** (Minggu ini + Peta target) + penghapusan RAG (§1, §2, §5 spec RAG) + `isEskalasi`/`aktivitasTerakhir`/`isDiam` di `core.js`.
3. **Tab Tugas** (§6) + Ringkasan eksekutif (§7) + Kotak masuk, sidebar, Bahan rakor, laporan mingguan, Pengaturan grup, Aturan, i18n, `docs/STRUKTUR-DATA.md` (§8).
4. (Setelah uji coba 2 minggu stabil) hapus kode Timeline, drop `tugas.milestone` bila tetap tidak terpakai.

## 12. Catat di CLAUDE.md (Keputusan)

`01/12/2026: Database production dikosongkan (data uji); tersisa akun Fikri, ruangan, tautan, pengaturan. Portofolio mengikuti roadmap bioenergi (6 lini + Pendukung, 35 program). Hierarki Portofolio → Program → Target mingguan → Tugas. Manager = superadmin + penerima_eskalasi (is_manager()). Target hanya dibuat/dievaluasi Manager, wajib "Selesai bila", satu minggu, bisa dibawa ke minggu berikutnya (tugas open ikut pindah). Evaluasi mulai Jumat: Tercapai/Sebagian/Tidak tercapai, catatan wajib bila tidak tercapai penuh. Milestone = target ◆ (bukan centang di tugas). Rencana target maks. 8 minggu ke depan, milestone 52 minggu. Timeline tugas diganti Peta target di Portofolio. Tugas tanpa target tetap boleh. Tidak ada skor target.`

## Pertanyaan terbuka

- Angka roadmap diambil dari foto slide, perlu dicocokkan dengan dokumen sumber Danantara.
- Batas 3× dibawa untuk masuk "Perlu perhatian" dan peringatan > 8 target per minggu: nilai uji coba, ditinjau setelah 2 minggu.
- Apakah VP perlu melihat target minggu depan yang masih rencana, atau hanya yang berjalan dan yang sudah dievaluasi? (Default spec: semua terlihat.)
