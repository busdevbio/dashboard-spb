# Struktur data Dashboard SPB

Database: Supabase (PostgreSQL). Semua nama tabel/kolom bahasa Indonesia, snake_case. Waktu disimpan `timestamptz` (UTC); tampilkan dalam WIB (Asia/Jakarta). Tanggal `date`.

## Tabel

| Tabel | Isi | Kolom |
|---|---|---|
| `pengguna` | Akun dan role. 1:1 dengan auth.users. `email` = alamat internal `username@domain` (hanya untuk Supabase Auth, tidak dipakai mengirim email). `no_wa` (E.164) disiapkan untuk bot WA, belum dipakai. | id uuid, username text, email text, nama text, jabatan text, peran peran, penerima_eskalasi boolean, layanan boolean, aktif boolean, wajib_ganti_password boolean, no_wa text, login_terakhir timestamptz, dibuat_pada timestamptz, diubah_pada timestamptz |
| `pengguna_portofolio` | Portofolio fokus per pengguna (opsional). | pengguna_id uuid, portofolio_id text |
| `portofolio` | Portofolio 1–4 (id g1…g4). | id text, kode text, nama text, warna text, deskripsi text, pj_id uuid, urut integer, arsip boolean, dibuat_pada timestamptz, diubah_pada timestamptz |
| `program` | Program 1.1–4.5 (id s11…s45), induk tugas. | id text, portofolio_id text, kode text, nama text, deskripsi text, pj_id uuid, target date, urut integer, arsip boolean, dibuat_pada timestamptz, diubah_pada timestamptz |
| `arahan` | Arahan/catatan dari Direksi, VP, rakor, audit. Bisa dijadikan tugas (`tugas.dari_arahan_id`). | id uuid, portofolio_id text, sumber sumber_arahan, teks text, tanggal date, dicatat_oleh uuid, selesai boolean, selesai_oleh uuid, selesai_pada timestamptz, sumber_data sumber_data, dibuat_pada timestamptz, diubah_pada timestamptz |
| `tugas` | Inti data. Kode tugas = `program.kode || '-' || no` (mis. 1.3-2). Tidak bisa dihapus; batal = `status='batal'` + `alasan_batal`. | id uuid, no integer, program_id text, judul text, status status_tugas, status_sebelum_batal status_tugas, prioritas prioritas, pic_id uuid, mulai date, tenggat date, tenggat_awal date, milestone boolean, dependensi_id uuid, terkait text, tautan text, catatan text, tags text[], kendala text, dukungan text, terkendala_sejak timestamptz, hasil text, kesimpulan text, ditugaskan_oleh uuid, ditugaskan_pada timestamptz, diterima_pada timestamptz, durasi_status status_keputusan, durasi_oleh uuid, durasi_pada timestamptz, durasi_tenggat date, jumlah_perpanjangan integer, revisi_teks text, revisi_oleh uuid, revisi_pada timestamptz, judul_lama text, judul_diubah_oleh uuid, judul_diubah_pada timestamptz, diajukan_pada timestamptz, direview_oleh uuid, direview_pada timestamptz, diterima_otomatis_pada timestamptz, selesai_pada timestamptz, dibatalkan_oleh uuid, dibatalkan_pada timestamptz, alasan_batal text, dari_arahan_id uuid, sumber sumber_data, dibuat_oleh uuid, dibuat_pada timestamptz, diubah_oleh uuid, diubah_pada timestamptz |
| `tugas_checklist` | Checklist per tugas. | id uuid, tugas_id uuid, urut integer, teks text, selesai boolean |
| `tugas_komentar` | Riwayat review & komentar (hanya tambah). | id uuid, tugas_id uuid, penulis_id uuid, teks text, sumber sumber_data, dibuat_pada timestamptz |
| `tugas_riwayat_tenggat` | Setiap pergeseran tenggat (hanya tambah). | id uuid, tugas_id uuid, dari date, ke date, oleh uuid, disetujui_oleh uuid, revisi boolean, dibuat_pada timestamptz |
| `tugas_dilihat` | Tanda "sudah dilihat" atas tugas selesai. | tugas_id uuid, pengguna_id uuid, pada timestamptz |
| `permintaan` | Perpanjangan / pengalihan PIC / pembatalan yang menunggu keputusan Manager. | id uuid, jenis jenis_permintaan, tugas_id uuid, diajukan_oleh uuid, diajukan_pada timestamptz, status status_keputusan, dari_tanggal date, ke_tanggal date, dari_pic uuid, ke_pic uuid, alasan text, diputus_oleh uuid, diputus_pada timestamptz, sumber sumber_data |
| `agenda` | Jadwal rapat + permintaan ruangan & konsumsi. | id uuid, judul text, tanggal date, jam_mulai time, jam_selesai time, tempat text, dibuat_oleh uuid, minta_ruang boolean, ruang_nama text, minta_konsumsi boolean, konsumsi_jumlah integer, konsumsi_jenis text, konsumsi_catatan text, layanan_status status_layanan, layanan_catatan text, layanan_oleh uuid, layanan_pada timestamptz, batal boolean, sumber sumber_data, dibuat_pada timestamptz, diubah_pada timestamptz, mitra text, bentuk text (offline/online/hybrid), tautan_rapat text (https), lokasi text (kantor/luar; luar = alamat di `tempat`), konsumsi_siap boolean |
| `agenda_peserta` | Peserta agenda. | agenda_id uuid, pengguna_id uuid |
| `agenda_ruangan` | Ruangan kantor yang ditetapkan admin layanan untuk agenda (boleh lebih dari satu). | agenda_id uuid, ruangan_id uuid |
| `ruangan` | Daftar ruang rapat kantor Lt 7, 8, 9. Diubah Super Admin; tidak dihapus, cukup `aktif = false`. | id uuid, nama text, kapasitas integer, lantai integer, area text, urut integer, aktif boolean |
| `pesan` | Pesan dari Manager/VP/Super Admin ke anggota. | id uuid, pengirim_id uuid, teks text, sumber sumber_data, dibuat_pada timestamptz |
| `pesan_penerima` | Penerima pesan + waktu dibaca. | pesan_id uuid, pengguna_id uuid, dibaca_pada timestamptz |
| `pesan_balasan` | Balasan pesan. | id uuid, pesan_id uuid, penulis_id uuid, teks text, sumber sumber_data, dibuat_pada timestamptz |
| `tautan` | Tautan penting di sidebar. | id uuid, nama text, url text, keterangan text, urut integer |
| `pengaturan` | Pengaturan aplikasi (kunci → JSON). | kunci text, nilai jsonb |
| `preferensi_pengguna` | Status tampilan per pengguna (butir ditunda, aturan sudah dibaca). | pengguna_id uuid, tunda jsonb, aturan_dilihat date |
| `log_aktivitas` | Jejak siapa mengubah apa (hanya tambah). | id uuid, pengguna_id uuid, aksi text, judul text, sumber sumber_data, dibuat_pada timestamptz |

## Nilai enum

- `peran`: superadmin, admin, anggota, pimpinan, viewer (Manager = superadmin + `penerima_eskalasi`)
- `status_tugas`: todo (Belum dimulai), run (On progress), block (Terkendala), review (Menunggu review), done (Selesai), batal
- `prioritas`: tinggi, sedang, rendah
- `status_keputusan`: menunggu, disetujui, ditolak
- `jenis_permintaan`: perpanjangan, pic, batal
- `sumber_arahan`: direksi, vp, rakor, audit, internal
- `status_layanan`: diajukan, diproses, siap, ditolak
- `sumber_data`: web, wa, sistem — asal data; bot WA wajib menulis `wa`

## View siap pakai

`v_tugas`: tugas + `kode_tugas`, nama portofolio/program, nama dan `pic_no_wa`, `status_label`, `terlambat`, `hari_telat`. Mengikuti hak akses pemanggil.

## Panduan untuk bot WhatsApp (tahap berikutnya)

1. **Isi nomor WA** setiap pengguna (kolom `pengguna.no_wa`) saat bot mulai dibangun; formulir dashboard menyusul.
2. **Kenali pengirim** dari nomor WA → `select * from pengguna where no_wa = '+62…' and aktif`. Nomor tidak terdaftar = tolak.
3. **Jalankan bot di server** (Edge Function / server bot), bukan di HP. Bot memakai service role, jadi bot sendiri yang wajib memeriksa hak akses: cara paling aman adalah membuat fungsi SQL (RPC) per aksi bot, mis. `bot_update_status(p_no_wa, p_kode_tugas, p_status, p_catatan)`, yang memeriksa role dan aturan yang sama dengan trigger `jaga_tugas`.
4. **Tandai asal data**: isi `sumber = 'wa'` pada setiap insert (tugas, komentar, permintaan, arahan, log_aktivitas).
5. **Cari tugas dengan kode** seperti yang dipakai tim: `select * from v_tugas where kode_tugas = '1.3-2'`.
6. **Contoh perintah yang cocok**: "tugas saya" (daftar tugas aktif + tenggat), "1.3-2 selesai <hasil> <tautan>", "1.3-2 terkendala <sebab>", "arahan <teks>" (VP), pengingat tenggat H-1 dan agenda.
6. Perubahan dari bot otomatis muncul di dashboard semua orang (Realtime).
