# Struktur data Dashboard SPB

Database: Supabase (PostgreSQL). Semua nama tabel/kolom bahasa Indonesia, snake_case. Waktu disimpan `timestamptz` (UTC); tampilkan dalam WIB (Asia/Jakarta). Tanggal `date`. "Hari ini" di server = `public.hari_ini()` (tanggal Asia/Jakarta).

Penyederhanaan tugas (01/12/2026, `docs/spec-penyederhanaan-tugas.md`): status tugas hanya **open / closed**, semua tugas yang ditutup **dinilai Manager**, dan **semua aksi tugas lewat fungsi RPC** (dipakai dashboard dan nanti bot WA). Kolom/tabel lama belum di-drop; ditandai *(lama)* di bawah dan tidak dipakai tampilan.

## Tabel

| Tabel | Isi | Kolom |
|---|---|---|
| `pengguna` | Akun dan role. 1:1 dengan auth.users. `email` = alamat internal `username@domain` (hanya untuk Supabase Auth, tidak dipakai mengirim email). `no_wa` (E.164) disiapkan untuk bot WA, belum dipakai. | id uuid, username text, email text, nama text, jabatan text, peran peran, penerima_eskalasi boolean, layanan boolean, aktif boolean, wajib_ganti_password boolean, no_wa text, login_terakhir timestamptz, dibuat_pada timestamptz, diubah_pada timestamptz, tim_id text (tim asal; null untuk VP, Sekretaris VP, atau belum diatur; diubah Super Admin) |
| `tim` | Tim asal pengguna (04/12/2026): `renstra` = Renstra, `pengbis` = Pengbis. Menentukan Manager tim asal untuk review, eskalasi, dan pengalihan PIC (lihat "Penerima butir dua Manager"). Dibaca semua pengguna aktif, diubah Super Admin. | id text, nama text, urut integer, dibuat_pada timestamptz |
| `pengguna_portofolio` | Portofolio fokus per pengguna (opsional). | pengguna_id uuid, portofolio_id text |
| `portofolio` | Portofolio 1–7 (id g1…g7; 7 = Pendukung). `wajib_target` = portofolio wajib punya target mingguan (diatur Manager di Pengaturan › Portofolio & program; dipakai Kotak masuk "Belum ada target minggu ini" dan baris abu-abu Portofolio). `roadmap` dikosongkan, tidak ditampilkan (drop di langkah 4). `warna` = kotak penanda portofolio (sama di kedua tema); `warna_gelap` = warna di tema gelap bila berbeda (null = sama). | id text, kode text, nama text, warna text, warna_gelap text, deskripsi text, pj_id uuid, roadmap text, wajib_target boolean, urut integer, arsip boolean, dibuat_pada timestamptz, diubah_pada timestamptz |
| `program` | **Berisi TEMA sejak 04/12/2026** (jenis pekerjaan, bukan proyek): 9 tema per portofolio, kode N.1–N.9 (id sN1…sN9) — Kajian · TOR · HoA/MoU/PKS · Kontrak & pengadaan · Perizinan · Rapat & koordinasi · Survei & uji lapangan · Data & pelaporan · Persuratan & nota dinas. Nama tabel/kolom tetap `program`/`program_id`. Induk tugas dan target mingguan. `deskripsi` = kata kunci untuk menebak tema dari judul tugas. `urut` = urutan tampil dalam portofolio (diatur Manager, ↑ ↓). `target` (tanggal target program) tidak dipakai lagi sejak status program RAG dihapus. | id text, portofolio_id text, kode text, nama text, deskripsi text, pj_id uuid, target date, urut integer, arsip boolean, dibuat_pada timestamptz, diubah_pada timestamptz |
| `target_mingguan` | Target mingguan per tema (Portofolio → Tema → Target → Tugas). Tampilan: `sasaran` = **Nama target**, `selesai_bila` = **Outcome**; `counterpart` & `lokasi` teks bebas opsional (boleh lebih dari satu dipisah koma; ikut disalin saat target dibawa). Dibuat/diubah/dihapus/diputuskan **hanya Manager** (`is_manager()`), tulis lewat RPC (lihat "Fungsi RPC target"). Kode tampilan `<program>/M<minggu ISO>` (mis. 1.2/M49, 1.2/M49-2, 1.2/M01 2027). | id uuid, program_id text, minggu date (Senin), no int, sasaran text, selesai_bila text, pic_id uuid **wajib**, milestone boolean, hasil text (`tercapai` / `dibawa` / `tidak_tercapai` / null), tercapai_otomatis boolean, catatan_evaluasi text (wajib bila tidak_tercapai), dievaluasi_oleh uuid (null bila otomatis), dievaluasi_pada timestamptz, asal_id uuid, kali_dibawa int, sumber, dibuat_oleh/pada, diubah_oleh/pada, counterpart text, lokasi text, manager_id uuid **wajib** (Manager penanggung jawab; bawaan pembuat; target dibawa ikut Manager target asal; hanya Manager aktif; dialihkan hanya oleh Manager penanggung jawab saat ini, kecuali Manager itu sudah tidak aktif/bukan Manager; dijaga trigger `jaga_manager_target`) |
| `target_riwayat` | Riwayat target (hanya tambah, ditulis trigger). `aksi`: dibuat, dibawa, diubah, ditandai_tercapai, tercapai_otomatis (oleh null, sumber `sistem`), dibuka_lagi (sistem), tercapai_dibatalkan, diputuskan. | id uuid, target_id uuid, aksi text, rincian jsonb, oleh uuid, sumber sumber_data, pada timestamptz |
| `arahan` | Arahan/catatan dari Direksi, VP, rakor, audit. Bisa dijadikan tugas (`tugas.dari_arahan_id`). | id uuid, portofolio_id text, sumber sumber_arahan, teks text, tanggal date, dicatat_oleh uuid, selesai boolean, selesai_oleh uuid, selesai_pada timestamptz, sumber_data sumber_data, dibuat_pada timestamptz, diubah_pada timestamptz |
| `tugas` | Inti data. Kode tugas = `program.kode || '-' || no` (mis. 1.3-2). Tidak bisa dihapus, kecuali tugas closed oleh Super Admin/Manager lewat `hapus_tugas`. Diubah **hanya lewat RPC** (lihat bawah). | lihat rincian di bawah |
| `tugas_riwayat` | Riwayat semua perubahan tugas (hanya tambah, ditulis trigger). `aksi`: dibuat, diubah, tenggat_digeser, pic_dialihkan, kendala_diisi, kendala_teratasi, ditutup, dinilai_ok, dikembalikan. `rincian` = `{kolom: [lama, baru]}`. | id uuid, tugas_id uuid, aksi text, rincian jsonb, oleh uuid, sumber sumber_data, pada timestamptz |
| `tugas_riwayat_tenggat` | Setiap pergeseran deadline (hanya tambah). | id uuid, tugas_id uuid, dari date, ke date, oleh uuid, sumber sumber_data, disetujui_oleh uuid *(lama)*, revisi boolean *(lama)*, dibuat_pada timestamptz |
| `tugas_dilihat` | Tanda "sudah dilihat" per pengguna. | tugas_id uuid, pengguna_id uuid, pada timestamptz |
| `tugas_checklist` *(lama)* | Checklist; isinya sudah dipindah ke `tugas.catatan` saat migrasi. | id uuid, tugas_id uuid, urut integer, teks text, selesai boolean |
| `tugas_komentar` *(lama)* | Komentar review lama (hanya tambah). Penilaian baru di `tugas.review_catatan` + `tugas_riwayat`. | id uuid, tugas_id uuid, penulis_id uuid, teks text, sumber sumber_data, dibuat_pada timestamptz |
| `permintaan` | Pengalihan PIC yang menunggu keputusan Manager (`jenis = 'pic'`). Jenis perpanjangan/batal *(lama)* ditutup otomatis saat migrasi. | id uuid, jenis jenis_permintaan, tugas_id uuid, diajukan_oleh uuid, diajukan_pada timestamptz, status status_keputusan, dari_pic uuid, ke_pic uuid, alasan text, diputus_oleh uuid, diputus_pada timestamptz, catatan_putus text, sumber sumber_data, dari_tanggal date *(lama)*, ke_tanggal date *(lama)* |
| `agenda` | Jadwal rapat + permintaan ruangan & konsumsi. | id uuid, judul text, tanggal date, jam_mulai time, jam_selesai time, tempat text, dibuat_oleh uuid, minta_ruang boolean, ruang_nama text, minta_konsumsi boolean, konsumsi_jumlah integer, konsumsi_jenis text, konsumsi_catatan text, layanan_status status_layanan, layanan_catatan text, layanan_oleh uuid, layanan_pada timestamptz, batal boolean, sumber sumber_data, dibuat_pada timestamptz, diubah_pada timestamptz, mitra text, bentuk text (offline/online/hybrid), tautan_rapat text (https), lokasi text (kantor/luar; luar = alamat di `tempat`), konsumsi_siap boolean |
| `agenda_peserta` | Anggota tim yang hadir. | agenda_id uuid, pengguna_id uuid |
| `agenda_ruangan` | Ruangan kantor yang ditetapkan admin layanan untuk agenda (boleh lebih dari satu). | agenda_id uuid, ruangan_id uuid |
| `ruangan` | Daftar ruang rapat kantor Lt 7, 8, 9. Diubah Super Admin; tidak dihapus, cukup `aktif = false`. | id uuid, nama text, kapasitas integer, lantai integer, area text, urut integer, aktif boolean |
| `pesan` | Pesan dari Manager/VP/Super Admin ke anggota. | id uuid, pengirim_id uuid, teks text, sumber sumber_data, dibuat_pada timestamptz |
| `pesan_penerima` | Penerima pesan + waktu dibaca. | pesan_id uuid, pengguna_id uuid, dibaca_pada timestamptz |
| `pesan_balasan` | Balasan pesan. | id uuid, pesan_id uuid, penulis_id uuid, teks text, sumber sumber_data, dibuat_pada timestamptz |
| `tautan` | Tautan penting di sidebar. | id uuid, nama text, url text, keterangan text, urut integer |
| `pengaturan` | Pengaturan aplikasi (kunci → JSON). | kunci text, nilai jsonb |
| `preferensi_pengguna` | Status tampilan per pengguna (butir Kotak masuk yang ditunda/ditutup, aturan sudah dibaca). | pengguna_id uuid, tunda jsonb, aturan_dilihat date |
| `log_aktivitas` | Jejak siapa mengubah apa (hanya tambah). | id uuid, pengguna_id uuid, aksi text, judul text, sumber sumber_data, dibuat_pada timestamptz |

### Kolom `tugas`

| Kolom | Arti |
|---|---|
| id, no, program_id | Kunci; `no` otomatis per program (kode 1.3-2). |
| judul | Wajib. |
| pic_id | PIC. Default pembuat. Hanya Manager (atau VP untuk tugas yang ia berikan) yang bisa mengalihkan. |
| dibuat_oleh | Pemberi tugas (pembuat). `ditugaskan_oleh`/`ditugaskan_pada` terisi bila PIC ≠ pembuat. |
| mulai, tenggat, tenggat_awal | Mulai, deadline, deadline awal (otomatis = deadline saat dibuat; berubah hanya lewat rebaseline Manager). Deadline ≥ mulai. |
| prioritas | `tinggi` = prioritas ya; `sedang` = tidak (`rendah` *(lama)* = tidak). |
| milestone | Hanya Manager yang mengisi. |
| catatan, tautan | Catatan dan link file kerja (https). |
| **keadaan** | `open` / `closed`. |
| kendala, terkendala_sejak | Kendala 🚩: ada kendala bila keduanya terisi (tugas open). |
| **hasil_tutup** | `selesai` / `tidak_bisa`, diisi saat ditutup. |
| **catatan_tutup**, **tautan_tutup** | Catatan (wajib untuk semua hasil: hasil yang dicapai atau alasan tidak bisa) dan link hasil (https) saat ditutup. |
| **ditutup_pada**, **ditutup_oleh** | Otomatis. |
| **review** | `menunggu` (otomatis saat ditutup) / `ok`. Tugas milik Manager langsung `ok`. |
| **review_catatan**, direview_oleh, direview_pada | Catatan review Manager (wajib bila ↩ Belum oke) dan penilainya. |
| judul_lama, judul_diubah_oleh, judul_diubah_pada | Judul sebelumnya (pemberi tugas diberi tahu). |
| dari_arahan_id | Arahan asal. |
| target_id | Target mingguan yang dikejar (opsional; program harus sama). Perubahan tugas (keadaan, review, target_id, hapus) menghitung ulang target terkait (tercapai otomatis). |
| sumber | Asal pembuatan: web / wa / sistem. |
| *(lama)* status, status_sebelum_batal, dependensi_id, terkait, tags, dukungan, hasil, kesimpulan, diterima_pada, durasi_*, jumlah_perpanjangan, revisi_*, diajukan_pada, diterima_otomatis_pada, selesai_pada, dibatalkan_*, alasan_batal | Tidak dipakai tampilan. `status` masih diisi trigger dari `keadaan`/`review` sampai di-drop (langkah 6). |

## Fungsi RPC tugas

Semua `security invoker`: hak akses (RLS) dan aturan (trigger `jaga_tugas`) berlaku untuk pemanggil. Semua menerima `p_sumber` (`web` / `wa` / `sistem`, default `web`) dan mengembalikan satu baris `v_tugas`. Galat berupa pesan Bahasa Indonesia yang siap ditampilkan.

| Fungsi | Parameter | Aturan |
|---|---|---|
| `tambah_tugas` | p_judul, p_program_id, p_pic_id (default pemanggil), p_mulai (default hari ini), p_tenggat (default mulai + 7), p_prioritas boolean, p_milestone boolean, p_catatan, p_tautan, p_dari_arahan_id | Judul wajib; deadline ≥ mulai; link https; anggota hanya untuk diri sendiri; Admin & Sekretaris tidak membuat tugas; milestone hanya Manager. |
| `ubah_tugas` | p_id, p_perubahan jsonb — hanya field yang berubah: judul, program_id, pic_id, mulai, tenggat, tenggat_awal (rebaseline), prioritas, milestone, catatan, tautan | Validasi sama; PIC, milestone, rebaseline dijaga; perubahan deadline tercatat di `tugas_riwayat_tenggat`. Tugas closed hanya bisa diubah Manager. |
| `geser_tenggat` | p_id, p_tenggat | Bebas digeser selama open; deadline awal tetap; tercatat. |
| `set_kendala` | p_id, p_kendala | Wajib diisi; `terkendala_sejak` otomatis saat pertama diisi. |
| `hapus_kendala` | p_id | Kendala teratasi. |
| `tutup_tugas` | p_id, p_hasil (`selesai`/`tidak_bisa`), p_catatan, p_tautan | Catatan wajib (selesai & tidak_bisa); link https; review otomatis `menunggu` (oke bila PIC Manager). |
| `review_tugas` | p_id, p_keputusan (`ok`/`belum_oke`), p_catatan | Hanya Manager; catatan wajib bila `belum_oke` (tugas kembali open, hasil dikosongkan). |
| `hapus_tugas` | p_id, p_alasan | Hanya Super Admin (termasuk Manager); hanya tugas closed; alasan wajib; dicatat di `log_aktivitas`; riwayat & permintaan tugas ikut terhapus. Mengembalikan `true`. `security definer` (satu-satunya jalan menghapus tugas). |

## Fungsi RPC target (langkah 2b, migrasi 20261201000007)

Semua `security invoker`, hanya Manager (`is_manager()`); aturan juga dijaga trigger `jaga_target` + RLS, sehingga berlaku untuk tulis tabel langsung. Semua menerima `p_sumber` dan mengembalikan baris `v_target`.

| Fungsi | Parameter | Aturan |
|---|---|---|
| `tambah_target` | p_program_id (project), p_minggu, p_sasaran (nama target), p_selesai_bila (outcome), p_pic_id (default pembuat), p_milestone, p_sumber, p_counterpart, p_lokasi, p_manager_id (default pembuat) | Minggu ≥ minggu ini, ≤ +8 minggu (milestone +52); nama target, outcome, PIC wajib; counterpart & lokasi opsional; Manager penanggung jawab harus Manager aktif. |
| `ubah_target` | p_id, p_perubahan jsonb (program_id, minggu, sasaran, selesai_bila, pic_id, milestone, counterpart, lokasi, manager_id) | Hanya sebelum tercapai/diputuskan; PIC dan Manager penanggung jawab tidak boleh dikosongkan; `manager_id` hanya dialihkan oleh Manager penanggung jawab saat ini. |
| `hapus_target` | p_id | Hanya bila belum tercapai/diputuskan dan tanpa tugas; dicatat di `log_aktivitas`. |
| `tandai_tercapai` | p_id, p_catatan (opsional) | Kapan saja, selama hasil masih kosong. Tugas open tetap tertaut. |
| `batal_tercapai` | p_id | Tercapai (manual/otomatis) → kosong. Sistem baru menandai ulang pada perubahan tugas berikutnya. |
| `putuskan_target` | p_id, p_keputusan (`bawa` / `tidak_tercapai`), p_catatan | Mulai Jumat minggu target (Asia/Jakarta); hanya target yang belum tercapai; catatan wajib untuk tidak_tercapai. `bawa`: hasil `dibawa` + target baru di max(minggu + 1, minggu ini) dengan sasaran/selesai bila/PIC/milestone sama (`asal_id`, `kali_dibawa` + 1); tugas open ikut pindah. Mengembalikan target lama lalu target baru. |
| `evaluasi_target` *(usang)* | p_id, p_hasil, p_catatan, p_bawa | Pembungkus sementara (tercapai → tandai; sebagian/dibawa → bawa; tidak_tercapai → putuskan). Di-drop di target langkah 4. |

**Tercapai otomatis** (trigger `trg_hitung_target` di `tugas`, setelah insert / ubah keadaan, review, target_id / hapus): target yang hasilnya kosong, punya ≥ 1 tugas, dan semua tugasnya `closed` + review `ok` → `hasil = 'tercapai'`, `tercapai_otomatis = true`, `dievaluasi_oleh = null`. Target tercapai otomatis yang kemudian mendapat tugas baru / tugasnya dibuka lagi → kembali kosong. Target yang ditandai Manager, dibawa, atau tidak tercapai tidak diubah. Tugas baru hanya bisa ditautkan ke target minggu ini/ke depan yang belum tercapai/diputuskan, atau yang tercapai otomatis.

Contoh (supabase-js): `await sb.rpc('tutup_tugas', { p_id, p_hasil: 'selesai', p_catatan: 'Nota dinas 123 terkirim', p_sumber: 'wa' })`.

## Nilai enum

- `peran`: superadmin, admin, anggota, pimpinan, viewer (Manager = superadmin + `penerima_eskalasi`)
- `prioritas`: tinggi (= prioritas ya), sedang, rendah *(lama)*
- `status_keputusan`: menunggu, disetujui, ditolak
- `jenis_permintaan`: pic; perpanjangan, batal *(lama)*
- `sumber_arahan`: direksi, vp, rakor, audit, internal
- `status_layanan`: diajukan, diproses, siap, ditolak
- `sumber_data`: web, wa, sistem — asal data; bot WA wajib memakai `wa`
- `target_mingguan.hasil`: tercapai, dibawa, tidak_tercapai (null = belum); `sebagian` dihapus 01/12/2026 (data lama → dibawa)
- `status_tugas` *(lama)*: todo, run, block, review, done, batal

## View siap pakai

`v_tugas` (mengikuti hak akses pemanggil): tugas + `kode`, `status` (open/closed), `kolom` (belum_dimulai / on_progress / menunggu_review / selesai) dan `kolom_label`, `prioritas` boolean, nama portofolio/program, PIC (`pic`, `pic_no_wa`), pemberi (`pemberi_id`, `pemberi`), `geser_hari`, `ada_kendala`, `kendala_sejak`, `kendala_hari_kerja`, `hasil`, `catatan_tutup`, `tautan_tutup`, `review`, `review_catatan`, `terlambat`, `hari_telat`, `eskalasi` (lewat deadline > 3 hari atau kendala > 5 hari kerja), `review_hari_kerja`, `review_tertunda` (> 1 hari kerja). Hari kerja = Senin–Jumat, belum memperhitungkan libur nasional.

`v_target` (mengikuti hak akses pemanggil): target + `kode`, portofolio/program, `status` (rencana / berjalan / perlu_keputusan / tercapai / dibawa / tidak_tercapai), PIC, `kali_dibawa`, `asal_kode`, `tercapai_otomatis`, `tercapai_tanggal` (WIB), `perlu_keputusan`, `bisa_diputuskan` (sudah Jumat minggu target), `counterpart`, `lokasi`, `manager_id`, `manager` (nama), `manager_tim_id`, progres tugas (`n_tugas`, `n_oke` = selesai & oke, `n_ditutup_oke`, `n_open`, `n_kendala`, `n_lewat_deadline`).

### Angka target di dashboard (sama di semua menu)

Portofolio, Ringkasan eksekutif, sidebar, Bahan rakor, laporan mingguan, dan Kotak masuk memakai fungsi yang sama di `core.js`: `targetMg(minggu)` (target program & portofolio yang tidak diarsipkan, sesuai saringan portofolio di bilah atas) dan `angkaTarget()` → y target, tercapai, dibawa, tidak tercapai, belum tercapai/diputuskan. Milestone jatuh tempo = target milestone dengan minggu < minggu ini; tercapai = hasil `tercapai`. Di database, angka yang sama: `select status, count(*) from v_target where minggu = minggu_ini() group by status`.

**Pemberitahuan target** (tidak disimpan di tabel; dibaca dari `target_mingguan` + `tugas`): Manager — Jumat s.d. Minggu `n target belum tercapai minggu ini`; mulai Senin `n target minggu lalu perlu diputuskan` (sampai diputuskan); Senin–Jumat `Belum ada target minggu ini` bila 0 target di portofolio `wajib_target`. PIC target — target baru/dibawa (dibuat orang lain, 7 hari) dan target tercapai (7 hari). PIC tugas — tugasnya dipindah ke target baru karena target dibawa (tugas dibuat sebelum target baru).

### Penerima butir dua Manager (spec dua-manager-tim §2, 04/12/2026)

Hak akses Manager tetap global (`is_manager()` = Super Admin aktif + `penerima_eskalasi`, boleh lebih dari satu); tim hanya menentukan **siapa yang dituju** butir Kotak masuk (dan nanti notifikasi bot WA). Aturan di `core.js` (`mgrTujuan`, `mgrTim`, `tembusanEsk`, `mgrTarget`):

| Butir | Penerima |
|---|---|
| Review activity ditutup (`review = 'menunggu'`) | Manager pemberi (`coalesce(ditugaskan_oleh, dibuat_oleh)`) bila ia Manager aktif; selain itu (inisiatif sendiri, dari VP, dari bukan Manager) Manager tim asal PIC. Activity milik Manager langsung `ok`. |
| Eskalasi (`v_tugas.eskalasi`) | Manager tim asal PIC; tembusan (info) ke Manager pemberi bila berbeda. |
| Permintaan pengalihan PIC | Manager pemberi (bila Manager) + Manager tim asal PIC; salah satu memutuskan. |
| Penugasan lintas tim | Info ke Manager tim asal PIC bila pemberinya Manager lain (hanya bila PIC punya tim). |
| Keputusan target (Jumat, minggu lalu belum diputuskan) | Manager penanggung jawab target (`target_mingguan.manager_id`); bila ia sudah bukan Manager → semua Manager. |

"Manager tim asal" = Manager aktif dengan `tim_id` sama dengan pengguna itu. Pengguna tanpa tim, atau timnya tanpa Manager aktif → **semua Manager**. Query bot: `select m.id from pengguna m join pengguna p on p.tim_id = m.tim_id where p.id = <pic> and m.aktif and m.peran = 'superadmin' and m.penerima_eskalasi`.

## Panduan untuk bot WhatsApp (tahap berikutnya)

1. **Isi nomor WA** setiap pengguna (kolom `pengguna.no_wa`) saat bot mulai dibangun; formulir dashboard menyusul.
2. **Kenali pengirim** dari nomor WA → `select * from pengguna where no_wa = '+62…' and aktif`. Nomor tidak terdaftar = tolak.
3. **Jalankan bot di server** (Edge Function / server bot), bukan di HP.
4. **Panggil RPC yang sama dengan dashboard, atas nama pengirim.** RPC memeriksa hak akses dari `auth.uid()`; dengan service role `auth.uid()` kosong dan RPC menolak ("Akun tidak aktif"). Bot perlu memanggil RPC sebagai pengguna itu, misalnya lewat fungsi pembungkus `security definer` yang mencari pengguna dari `no_wa`, mengisi `request.jwt.claims`, lalu memanggil RPC. **Pembungkus ini belum dibuat**; dikerjakan di tahap bot.
5. **Isi `p_sumber = 'wa'`** pada setiap panggilan; tercatat di `tugas.sumber`, `tugas_riwayat.sumber`, dan `tugas_riwayat_tenggat.sumber`.
6. **Cari tugas dengan kode** seperti yang dipakai tim: `select * from v_tugas where kode = '1.3-2'`.
7. **Contoh perintah**: "tugas saya" (daftar open + deadline + 🚩), "tambah <judul> deadline <tgl>" → `tambah_tugas`, "1.3-2 geser <tgl>" → `geser_tenggat`, "1.3-2 kendala <teks>" → `set_kendala`, "1.3-2 kendala teratasi" → `hapus_kendala`, "1.3-2 selesai <catatan> <link>" / "1.3-2 tidak bisa <alasan>" → `tutup_tugas`, "1.3-2 oke" / "1.3-2 belum oke <catatan>" (Manager) → `review_tugas`.
8. **Pengingat terjadwal** cukup membaca `v_tugas`: `eskalasi = true` → kirim ke Manager tim asal PIC; `review_tertunda = true` → pengingat review ke Manager yang dituju (lihat "Penerima butir dua Manager"); `kolom = 'on_progress' and tenggat between hari_ini() and hari_ini() + 3` → pengingat PIC.
9. Perubahan dari bot otomatis muncul di dashboard semua orang (Realtime).
10. **Target mingguan** (baca dari `v_target`, tulis hanya Manager lewat RPC target):
    - "target minggu ini apa?" → `select kode, sasaran, pic, status, n_oke, n_tugas from v_target where minggu = minggu_ini() order by kode`.
    - "tugas untuk target 1.2/M49" → `select t.kode, t.judul, t.pic, t.kolom_label, t.tenggat from v_tugas t join v_target g on g.id = t.target_id where g.kode = '1.2/M49'`.
    - "target saya" → `... from v_target where pic_id = <pengirim> and status in ('berjalan','rencana','perlu_keputusan')`.
    - Manager: "1.2/M49 tercapai" → `tandai_tercapai`; "1.2/M49 bawa" / "1.2/M49 tidak tercapai <catatan>" → `putuskan_target` (mulai Jumat). Pengingat Jumat/Senin: `v_target where perlu_keputusan` / `bisa_diputuskan and hasil is null`.
