# CLAUDE.md — Dashboard SPB

Dashboard monitoring & project management Bidang SPB Bio, Direktorat Biomassa PLN EPI.
Tampilan HTML/JS statis (GitHub Pages) + Supabase (PostgreSQL, Auth, Realtime, Edge Function).
Keputusan: tetap HTML/JS (bukan React), login hanya username + password, terpisah dari bioenergi-plnepi.bio.

## Aturan kerja
- Bahasa: semua teks antarmuka, komentar, nama tabel/kolom, dan pesan commit dalam Bahasa Indonesia. Istilah PLN dipakai apa adanya (PIC, tenggat, milestone, rakor, dll.).
- Format tanggal tampilan DD/MM/YYYY; waktu WIB.
- Jangan pernah menaruh service_role / sb_secret_ di repo. `config.js` hanya berisi URL + publishable key.
- Tidak ada data (tugas, nama tim, tautan SharePoint) di kode. Data hanya di Supabase.
- File di `supabase/migrations/` yang sudah dijalankan TIDAK boleh diubah. Perubahan database = file migrasi baru `YYYYMMDDHHMMSS_<nama>.sql`.
- Urutan perubahan database: tambah kolom/tabel dulu → ubah tampilan → hapus yang lama paling akhir.
- Sebelum push: semua uji lulus (lihat bawah) dan kirim tangkapan layar untuk perubahan tampilan.
- Satu sesi = satu tugas. Catat keputusan baru di bagian "Keputusan" file ini.

## Struktur
- `index.html` login · `dashboard.html` kerangka HTML aplikasi (tanpa script inline) · `style.css` · `i18n.js` (ID/EN)
- `core.js` aturan & perhitungan (skor, eskalasi, toleransi, hak akses tampilan)
- `db.js` lapisan data: muat semua tabel → model `S`, simpan per kolom yang berubah, realtime, login
- `js/` kode tampilan per area, classic script (bukan ES module, tanpa bundler) yang berbagi lingkup global:
  - `kotak.js` Kotak masuk (allMsgs/allMsgs0, vKotak, doAct), review hasil (reviewTask, bulkReview), pesan & penugasan, permintaan (decideReq, askBatal, askPic, decideAcc)
  - `agenda.js` agenda, pengingat, layanan ruangan & konsumsi (vAgenda, newAgenda, viewAgenda, setLay, laySiap)
  - `laporan.js` bahan rakor, skor kinerja (perf, wkScore), laporan mingguan (lapData, lapSlides, openLap), initStat, Beban kerja (vTim)
  - `riwayat.js` vRiwayat, histList, drawHist, copyHist
  - `tugas.js` Kanban/Daftar/Tag (vTugas, drawTasks, card, setStatus, copySum) dan editor tugas (openTask, renderSteps)
  - `timeline.js` vTimeline dan drag jadwal
  - `admin.js` Portofolio (pcard, vProgram, vStrategis), arahan & catatan, grup, pengguna, aktivitas, hak akses
  - `app.js` modal, changePw, kerangka & navigasi (VIEWS, SECT), helper status program, render, go/hashchange, logout, start-up
- Urutan muat di `dashboard.html`: vendor/supabase.js → config.js → i18n.js → core.js → db.js → js/kotak, agenda, laporan, riwayat, tugas, timeline, admin → `js/app.js` PALING AKHIR. Kode yang berjalan saat file dimuat (bukan di dalam fungsi) hanya boleh memakai nama dari file yang dimuat lebih dulu. Nama const/let/function tidak boleh sama antar file.
- File baru di `js/` wajib ditambahkan ke `dashboard.html` dan `.github/workflows/deploy.yml` (daftar file wajib), kalau tidak, situs produksi rusak.
- Format kode: Prettier (`.prettierrc.json`, `.prettierignore`); jalankan `prettier --write` untuk file yang diubah.
- `config.js` URL + publishable key Supabase · `vendor/supabase.js` supabase-js 2.119.2
- `supabase/migrations/` skema, RLS, trigger, seed · `supabase/functions/admin-pengguna/` buat/reset/nonaktifkan akun
- `docs/STRUKTUR-DATA.md` kamus data + panduan bot WA · `test/` uji otomatis

## Uji
Butuh PostgreSQL 16 (database lokal meniru Supabase) dan Node 22; uji UI butuh Chrome + Playwright.
```
cd test && npm i pg@8
./reset.sh && node rls.test.js     # hak akses per role
./reset.sh && node sync.test.js    # sinkron 5 pengguna
./reset.sh && node ui.test.js      # alur UI di Chrome headless
```

## Keputusan
- 30/11/2026: produksi di Supabase + GitHub Pages; HTML/JS; login username+password (alamat internal username@plnepi.co.id, bisa diganti via secret AUTH_EMAIL_DOMAIN); belum ada nomor WA di formulir; reset password oleh Super Admin.
- Aturan yang dijaga server: penugasan hanya Manager/VP, PIC terkunci, milestone & rebaseline hanya Manager, tugas tidak bisa dihapus, keputusan permintaan hanya Manager, riwayat hanya tambah.
- 30/11/2026: tombol Lanjutkan di bilah atas dihapus; butir Kotak masuk tampil terstruktur (pengaju di label, judul, baris Jadwal/Ruangan/Konsumsi/Peserta, dst.); panel kanan Kotak masuk (Manager, Agenda, Tenggat, Pesan terkirim) berupa dropdown, status buka/tutup disimpan per browser.
- 30/11/2026: agenda punya bentuk rapat (offline/online/hybrid), mitra, tautan rapat (wajib untuk online & hybrid), lokasi kantor/luar kantor. Rapat di kantor: ruangan dipilih admin layanan saat menandai Siap dari tabel `ruangan` (per lantai, bisa lebih dari satu, peringatan bila bentrok) + konfirmasi konsumsi. Daftar ruangan di database (migrasi 20261130000004), belum ada menu kelolanya.
- 30/11/2026: tab Daftar di Agenda diganti tampilan Hari: satu tanggal (pemilih tanggal + ‹ Hari ini ›), kartu agenda lengkap dengan tombol Buka tautan rapat; judul hari di tampilan Minggu membuka tampilan Hari.
- 30/11/2026: di agenda, label "Peserta" diganti "Yang hadir dari tim" (peserta rapat termasuk mitra; yang dipilih di form hanya anggota tim). Kolom database `agenda_peserta` tetap. Tidak ada tulisan "+ mitra" dan tidak ada peringatan kapasitas ruangan.
- 01/12/2026: kode dashboard diformat dengan Prettier lalu script inline `dashboard.html` dipecah per area ke `js/` (classic script, global bersama, app.js terakhir) tanpa perubahan perilaku.
- 01/12/2026: agenda bisa diubah (tombol Ubah jadwal di rincian, hanya pembuat agenda dan Super Admin). Mengubah judul, mitra, tautan, atau tim yang hadir tidak mengubah status layanan. Mengubah tanggal, jam, bentuk/lokasi, ruangan, atau konsumsi pada agenda yang sudah diproses/siap/ditolak mengembalikan status ke Diajukan, melepas ruangan (bila jadwal/lokasi berubah), dan konfirmasi konsumsi; admin melihat "Permintaan ruangan & konsumsi diubah" di Kotak masuk.
- Masih dijaga tampilan (rencana pindah ke RPC saat bot WA): alur review, batas durasi 7 hari, toleransi perpanjangan.

## Rencana berikutnya
1. ~~Pecah `dashboard.html` ke `js/`~~ selesai 01/12/2026 (per area, lihat Struktur).
2. Rapikan `style.css` (variabel tema → komponen → per menu).
3. Bot WA: aturan ke fungsi SQL (RPC) per aksi, dipakai bersama dashboard dan bot.
