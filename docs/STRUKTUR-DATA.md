# Struktur data Dashboard SPB

Database: Supabase (PostgreSQL). Semua nama tabel/kolom bahasa Indonesia, snake_case. Waktu disimpan `timestamptz` (UTC); tampilkan dalam WIB (Asia/Jakarta). Tanggal `date`. "Hari ini" di server = `public.hari_ini()` (tanggal Asia/Jakarta).

Penyederhanaan tugas (01/12/2026, `docs/spec-penyederhanaan-tugas.md`): status tugas hanya **open / closed**, semua tugas yang ditutup **dinilai Manager**, dan **semua aksi tugas lewat fungsi RPC** (dipakai dashboard dan nanti bot WA). Kolom/tabel lama belum di-drop; ditandai *(lama)* di bawah dan tidak dipakai tampilan.

## Tabel

| Tabel | Isi | Kolom |
|---|---|---|
| `pengguna` | Akun dan role. 1:1 dengan auth.users. `email` = alamat internal `username@domain` (hanya untuk Supabase Auth, tidak dipakai mengirim email). `no_wa` (E.164) disiapkan untuk bot WA, belum dipakai. | id uuid, username text, email text, nama text, jabatan text, peran peran, penerima_eskalasi boolean, layanan boolean, aktif boolean, wajib_ganti_password boolean, no_wa text, login_terakhir timestamptz, dibuat_pada timestamptz, diubah_pada timestamptz |
| `pengguna_portofolio` | Portofolio fokus per pengguna (opsional). | pengguna_id uuid, portofolio_id text |
| `portofolio` | Portofolio 1–4 (id g1…g4). | id text, kode text, nama text, warna text, deskripsi text, pj_id uuid, urut integer, arsip boolean, dibuat_pada timestamptz, diubah_pada timestamptz |
| `program` | Program 1.1–4.5 (id s11…s45), induk tugas. `target` ditampilkan di Pengaturan grup (tidak lagi dipakai status program; RAG dihapus 01/12/2026). | id text, portofolio_id text, kode text, nama text, deskripsi text, pj_id uuid, target date, urut integer, arsip boolean, dibuat_pada timestamptz, diubah_pada timestamptz |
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

Contoh (supabase-js): `await sb.rpc('tutup_tugas', { p_id, p_hasil: 'selesai', p_catatan: 'Nota dinas 123 terkirim', p_sumber: 'wa' })`.

## Nilai enum

- `peran`: superadmin, admin, anggota, pimpinan, viewer (Manager = superadmin + `penerima_eskalasi`)
- `prioritas`: tinggi (= prioritas ya), sedang, rendah *(lama)*
- `status_keputusan`: menunggu, disetujui, ditolak
- `jenis_permintaan`: pic; perpanjangan, batal *(lama)*
- `sumber_arahan`: direksi, vp, rakor, audit, internal
- `status_layanan`: diajukan, diproses, siap, ditolak
- `sumber_data`: web, wa, sistem — asal data; bot WA wajib memakai `wa`
- `status_tugas` *(lama)*: todo, run, block, review, done, batal

## View siap pakai

`v_tugas` (mengikuti hak akses pemanggil): tugas + `kode`, `status` (open/closed), `kolom` (belum_dimulai / on_progress / menunggu_review / selesai) dan `kolom_label`, `prioritas` boolean, nama portofolio/program, PIC (`pic`, `pic_no_wa`), pemberi (`pemberi_id`, `pemberi`), `geser_hari`, `ada_kendala`, `kendala_sejak`, `kendala_hari_kerja`, `hasil`, `catatan_tutup`, `tautan_tutup`, `review`, `review_catatan`, `terlambat`, `hari_telat`, `eskalasi` (lewat deadline > 3 hari atau kendala > 5 hari kerja), `review_hari_kerja`, `review_tertunda` (> 1 hari kerja). Hari kerja = Senin–Jumat, belum memperhitungkan libur nasional.

## Panduan untuk bot WhatsApp (tahap berikutnya)

1. **Isi nomor WA** setiap pengguna (kolom `pengguna.no_wa`) saat bot mulai dibangun; formulir dashboard menyusul.
2. **Kenali pengirim** dari nomor WA → `select * from pengguna where no_wa = '+62…' and aktif`. Nomor tidak terdaftar = tolak.
3. **Jalankan bot di server** (Edge Function / server bot), bukan di HP.
4. **Panggil RPC yang sama dengan dashboard, atas nama pengirim.** RPC memeriksa hak akses dari `auth.uid()`; dengan service role `auth.uid()` kosong dan RPC menolak ("Akun tidak aktif"). Bot perlu memanggil RPC sebagai pengguna itu, misalnya lewat fungsi pembungkus `security definer` yang mencari pengguna dari `no_wa`, mengisi `request.jwt.claims`, lalu memanggil RPC. **Pembungkus ini belum dibuat**; dikerjakan di tahap bot.
5. **Isi `p_sumber = 'wa'`** pada setiap panggilan; tercatat di `tugas.sumber`, `tugas_riwayat.sumber`, dan `tugas_riwayat_tenggat.sumber`.
6. **Cari tugas dengan kode** seperti yang dipakai tim: `select * from v_tugas where kode = '1.3-2'`.
7. **Contoh perintah**: "tugas saya" (daftar open + deadline + 🚩), "tambah <judul> deadline <tgl>" → `tambah_tugas`, "1.3-2 geser <tgl>" → `geser_tenggat`, "1.3-2 kendala <teks>" → `set_kendala`, "1.3-2 kendala teratasi" → `hapus_kendala`, "1.3-2 selesai <catatan> <link>" / "1.3-2 tidak bisa <alasan>" → `tutup_tugas`, "1.3-2 oke" / "1.3-2 belum oke <catatan>" (Manager) → `review_tugas`.
8. **Pengingat terjadwal** cukup membaca `v_tugas`: `eskalasi = true` → kirim ke Manager; `review_tertunda = true` → pengingat review ke Manager; `kolom = 'on_progress' and tenggat between hari_ini() and hari_ini() + 3` → pengingat PIC.
9. Perubahan dari bot otomatis muncul di dashboard semua orang (Realtime).
