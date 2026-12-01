# Dashboard SPB · versi produksi

> **Status 30/11/2026:** proyek Supabase `dashboard-spb` (ref `xkdyitwpbertbdbcyitt`, Singapura, paket gratis) sudah dibuat; migrasi 0001–0003 dan Edge Function `admin-pengguna` sudah terpasang; `config.js` sudah terisi. Sisa: matikan pendaftaran bebas, Super Admin pertama, nyalakan GitHub Pages.

Dashboard monitoring dan project management Bidang SPB Bio, Direktorat Biomassa PT PLN Energi Primer Indonesia.
Terpisah dari bioenergi-plnepi.bio.

| Bagian | Dipakai untuk |
|---|---|
| **GitHub Pages** | Menyajikan tampilan dashboard (HTML/CSS/JS statis). Setiap push ke `main` langsung terbit. |
| **Supabase** | Database PostgreSQL, login (Supabase Auth), aturan hak akses di server (RLS + trigger), sinkron real-time, dan Edge Function untuk mengelola akun. |

Semua orang membuka alamat yang sama dan melihat data yang sama. Perubahan dari satu orang muncul di layar orang lain dalam beberapa detik.

---

## Isi repo

```
index.html, dashboard.html, style.css, i18n.js   tampilan (dari prototipe v23)
js/*.js                                          kode tampilan dashboard per area (app.js dimuat terakhir)
core.js                                          aturan & perhitungan dashboard (tanpa data contoh)
db.js                                            lapisan data: muat, simpan per kolom, realtime, login
config.js                                        URL proyek + publishable key Supabase  ← diisi
vendor/supabase.js                               supabase-js v2.119.2 (disimpan lokal, tidak bergantung CDN)
supabase/migrations/…_skema_awal.sql             skema database, RLS, trigger, view
supabase/migrations/…_seed_struktur.sql          4 portofolio, 22 program, tautan publik, pengaturan
supabase/bootstrap_superadmin.sql                menjadikan akun pertama Super Admin
supabase/functions/admin-pengguna/index.ts       Edge Function: buat akun, reset password, aktif/nonaktif
docs/STRUKTUR-DATA.md                            kamus data + panduan untuk bot WA
test/                                            uji otomatis (RLS, sinkron, UI) — tidak ikut terbit
scripts/auto-push.ps1 / .sh                      commit + push otomatis saat file berubah
.github/workflows/deploy.yml                     deploy ke GitHub Pages
```

---

## Pemasangan pertama (± 30 menit, sekali saja)

### 1. Buat proyek Supabase
1. Daftar/masuk di https://supabase.com → **New project**.
2. Nama: `dashboard-spb`. Region: pilih yang terdekat, mis. **Southeast Asia (Singapore)**. Simpan password database di tempat aman.
3. Tunggu proyek siap (± 2 menit).

### 2. Matikan pendaftaran bebas (penting)
**Authentication → Sign In / Providers → Email**: matikan **Allow new users to sign up**.
Akun hanya dibuat oleh Super Admin dari dashboard. (Bila lupa, akun liar tetap nonaktif dan tidak bisa membaca data, tetapi lebih baik ditutup.)

### 3. Buat database
**SQL Editor → New query**, jalankan semua file di `supabase/migrations/` berurutan menurut nama (0001 skema, 0002 data awal, 0003 pengerasan, dst.) → **Run**.

### 4. Pasang Edge Function `admin-pengguna`
**Edge Functions → Deploy a new function → Via Editor**, nama **`admin-pengguna`**, tempel isi `supabase/functions/admin-pengguna/index.ts`, lalu **Deploy**.
(Atau lewat CLI: `supabase functions deploy admin-pengguna`.) Tidak perlu menambah secret: `SUPABASE_URL` dan `SUPABASE_SERVICE_ROLE_KEY` sudah tersedia otomatis.

### 5. Buat Super Admin pertama
Login dashboard hanya memakai **username + password**. Supabase tetap mewajibkan alamat email di belakang layar, jadi setiap akun diberi alamat internal `username@plnepi.co.id`. Alamat ini tidak dipakai mengirim email dan tidak perlu diketahui pengguna.
1. **Authentication → Users → Add user → Create new user**: Email `akhmad.kunio@plnepi.co.id` (bagian sebelum @ = username), password bebas, centang **Auto Confirm User**.
2. **SQL Editor**: buka `supabase/bootstrap_superadmin.sql`, sesuaikan nama/jabatan/username, **Run**.
3. Akun berikutnya dibuat dari dashboard dengan alamat internal `username@plnepi.co.id`. Supabase menolak domain uji seperti `example.com` atau `.invalid`, jadi pakai domain sungguhan. Bila ingin domain lain, isi secret **`AUTH_EMAIL_DOMAIN`** di **Edge Functions → Secrets**.

### 6. Isi `config.js`
**Project Settings → API Keys** (atau **Data API**): salin **Project URL** dan **publishable key** (`sb_publishable_…`, atau *anon public* pada proyek lama) ke `config.js`.
Kunci ini aman di repo publik karena semua akses dibatasi RLS. **Jangan pernah** menaruh `service_role` / `sb_secret_…` di repo (workflow akan menolak deploy bila ada).

### 7. Terbitkan ke GitHub Pages
```bash
git init -b main
git add -A && git commit -m "Dashboard SPB produksi"
git remote add origin https://github.com/<akun>/dashboard-spb.git
git push -u origin main
```
Repo → **Settings → Pages → Source: GitHub Actions**. Tunggu workflow hijau.
Alamat: `https://<akun>.github.io/dashboard-spb/`.
Lalu di Supabase: **Authentication → URL Configuration → Site URL** = alamat tersebut.

### 8. Buat akun tim
Masuk sebagai Super Admin → **Pengaturan → Pengguna → + Tambah pengguna**. Isi nama, username, jabatan, dan role.
Password sementara tampil **sekali**; sampaikan username dan password langsung ke orangnya (jangan lewat grup). Pengguna wajib menggantinya saat login pertama. Lupa password = minta Super Admin reset.

---

## Sehari-hari

- **Mengubah tampilan / kode**: edit file → push ke `main` → terbit otomatis 1–2 menit. Agar setiap simpan langsung ter-push, jalankan `scripts/auto-push.ps1` (Windows) atau `scripts/auto-push.sh`.
- **Mengubah struktur database**: buat file baru `supabase/migrations/<tanggal>_<nama>.sql`, jalankan di SQL Editor, lalu commit. Jangan mengubah file migrasi yang sudah dijalankan.
- **Data** (tugas, agenda, dll.) tidak ada di repo; semuanya di Supabase.

---

## Keamanan, biaya, dan hal yang perlu diputuskan

- **Paket Supabase.** Paket gratis menjeda proyek yang sepi aktivitas selama 7 hari dan tidak punya backup harian. Untuk produksi disarankan **Pro (mulai USD 25/bulan per organisasi, backup harian 7 hari, tidak dijeda)**. Cek harga terbaru di https://supabase.com/pricing.
- **Lokasi data.** Data tersimpan di server Supabase (cloud pihak ketiga, region pilihan Anda). Pastikan sesuai kebijakan TI/keamanan informasi PLN EPI dan ketentuan lokasi data (mis. PP 71/2019 tentang PSTE). Penerapannya pada kasus ini **belum diverifikasi**.
- **Kode publik, data privat.** Repo boleh publik karena tidak ada data di dalamnya. Tautan internal (SharePoint, dll.) ditambahkan lewat dashboard, bukan ditulis di kode.
- **Login**: username + password; password disimpan Supabase Auth (bcrypt). Tidak ada reset lewat email atau WA; reset oleh Super Admin. Akun nonaktif diblokir login dan tidak bisa membaca data.

### Aturan yang dijaga server vs. browser
Diperiksa **database** (tidak bisa diakali dari browser): hanya Manager/VP yang menugaskan orang lain; PIC terkunci (pengalihan oleh Manager atau VP pemberi tugas); milestone & rebaseline hanya Manager; tugas tidak bisa dihapus, pembatalan wajib alasan dan hanya oleh yang berhak; keputusan permintaan hanya Manager; komentar, riwayat tenggat, dan log tidak bisa diubah/dihapus; pesan hanya terbaca pengirim, penerima, dan Super Admin; role/profil hanya diubah Super Admin.

Masih dijaga **tampilan** (tahap berikutnya dipindah ke fungsi server): alur review (anggota bisa menandai selesai tanpa review bila memaksa lewat API), batas durasi 7 hari dan toleransi perpanjangan, serta tanda "diterima otomatis".

---

## Uji otomatis (opsional, untuk pengembang)
Butuh PostgreSQL 16 dan Node 22 di komputer pengembang:
```bash
cd test && npm i pg@8
./reset.sh            # buat database uji lokal + jalankan migrasi
node rls.test.js      # 57 uji hak akses per role
node sync.test.js     # 33 uji sinkron 5 "browser" sekaligus
node ui.test.js       # 15 uji UI di Chrome headless (butuh Playwright)
```
