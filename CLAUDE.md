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
- `index.html` login · `dashboard.html` kerangka HTML aplikasi (tanpa script inline) · `style.css` (bagian: variabel tema → dasar → komponen bersama → kerangka → per menu → cetak) · `i18n.js` (ID/EN)
- `core.js` aturan & perhitungan (kolom Kanban, kendala, status program/RAG, hak akses tampilan)
- `db.js` lapisan data: muat semua tabel → model `S`, simpan per kolom yang berubah (kecuali tugas), `DB.tugas` untuk RPC tugas, realtime, login
- `js/` kode tampilan per area, classic script (bukan ES module, tanpa bundler) yang berbagi lingkup global:
  - `kotak.js` Kotak masuk (allMsgs/allMsgs0, vKotak, doAct), arahan → tugas (noteToTask), pesan & penugasan (compose), pengalihan PIC (askPic, decideReq)
  - `agenda.js` agenda, pengingat, layanan ruangan & konsumsi (vAgenda, newAgenda, viewAgenda, setLay, laySiap)
  - `laporan.js` bahan rakor (rakorData, rakor), laporan mingguan (lapData, lapSlides, openLap), Beban kerja (vTim)
  - `riwayat.js` vRiwayat, histList, drawHist, copyHist
  - `tugas.js` Kanban/Daftar (vTugas, drawTasks, card, copySum), form tugas (openTask), pop-up Kendala/Tutup/Review (openKendala, openTutup, openReview), rentang tanggal (rngBar)
  - `timeline.js` vTimeline dan drag jadwal
  - `portofolio.js` menu Portofolio: target mingguan (vProgram, tampilan Minggu ini & Peta target, openTarget, openEvaluasi, openTargetRinci, bukaTarget)
  - `admin.js` Ringkasan eksekutif (vStrategis), arahan & catatan, grup, pengguna, aktivitas, hak akses
  - `app.js` modal, changePw, kerangka & navigasi (VIEWS, SECT), helper status program, render, go/hashchange, logout, start-up
- Urutan muat di `dashboard.html`: vendor/supabase.js → config.js → i18n.js → core.js → db.js → js/kotak, agenda, laporan, riwayat, tugas, timeline, portofolio, admin → `js/app.js` PALING AKHIR. Kode yang berjalan saat file dimuat (bukan di dalam fungsi) hanya boleh memakai nama dari file yang dimuat lebih dulu. Nama const/let/function tidak boleh sama antar file.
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
./reset.sh && node rpc.test.js     # fungsi RPC tugas + v_tugas + riwayat
./reset.sh && node target.test.js  # is_manager(), target mingguan: RLS, RPC, trigger, v_target
./reset.sh && node ui.test.js      # alur UI di Chrome headless
./reset.sh && node ui-tugas.test.js [folder]  # uji terima tab Tugas (§13) + tangkapan layar
./reset.sh && node ui-menu.test.js [folder]   # uji terima Kotak masuk & menu lain (§8, §9, §13) + tangkapan layar
./reset.sh && node target.test.js  # target mingguan: RPC, aturan, RLS
./reset.sh && node ui-portofolio.test.js [folder]  # uji terima menu Portofolio + form tugas "Untuk target" + tangkapan layar
node migrasi.test.js               # migrasi data penyederhanaan (menjalankan reset.sh sendiri)
```
Perubahan `style.css` yang tidak dimaksudkan mengubah tampilan: setelah `./reset.sh && node ui-menu.test.js`, jalankan
`git show HEAD:style.css > /tmp/gaya-lama.css && node banding-gaya.js /tmp/gaya-lama.css ../style.css` (gaya akhir semua elemen di 80 keadaan harus sama).
Data dummy target mingguan (§9, HANYA lokal): `./reset.sh && node seed-dummy.js`, lalu `PORT=8790 node ui-server.js` dan buka http://localhost:8790 (password semua akun Rahasia123).
`./reset.sh <awalan>` berhenti sebelum migrasi dengan awalan itu (untuk uji migrasi data).

## Keputusan
- 30/11/2026: produksi di Supabase + GitHub Pages; HTML/JS; login username+password (alamat internal username@plnepi.co.id, bisa diganti via secret AUTH_EMAIL_DOMAIN); belum ada nomor WA di formulir; reset password oleh Super Admin.
- Aturan yang dijaga server: penugasan hanya Manager/VP, PIC terkunci, milestone & rebaseline hanya Manager, tugas tidak bisa dihapus (kecuali lewat RPC `hapus_tugas`, lihat 01/12/2026), keputusan permintaan hanya Manager, riwayat hanya tambah.
- 30/11/2026: tombol Lanjutkan di bilah atas dihapus; butir Kotak masuk tampil terstruktur (pengaju di label, judul, baris Jadwal/Ruangan/Konsumsi/Peserta, dst.); panel kanan Kotak masuk (Manager, Agenda, Tenggat, Pesan terkirim) berupa dropdown, status buka/tutup disimpan per browser.
- 30/11/2026: agenda punya bentuk rapat (offline/online/hybrid), mitra, tautan rapat (wajib untuk online & hybrid), lokasi kantor/luar kantor. Rapat di kantor: ruangan dipilih admin layanan saat menandai Siap dari tabel `ruangan` (per lantai, bisa lebih dari satu, peringatan bila bentrok) + konfirmasi konsumsi. Daftar ruangan di database (migrasi 20261130000004), belum ada menu kelolanya.
- 30/11/2026: tab Daftar di Agenda diganti tampilan Hari: satu tanggal (pemilih tanggal + ‹ Hari ini ›), kartu agenda lengkap dengan tombol Buka tautan rapat; judul hari di tampilan Minggu membuka tampilan Hari.
- 30/11/2026: di agenda, label "Peserta" diganti "Yang hadir dari tim" (peserta rapat termasuk mitra; yang dipilih di form hanya anggota tim). Kolom database `agenda_peserta` tetap. Tidak ada tulisan "+ mitra" dan tidak ada peringatan kapasitas ruangan.
- 01/12/2026: kode dashboard diformat dengan Prettier lalu script inline `dashboard.html` dipecah per area ke `js/` (classic script, global bersama, app.js terakhir) tanpa perubahan perilaku.
- 01/12/2026: agenda bisa diubah hanya oleh admin layanan (tombol Ubah jadwal di rincian); pemohon meminta perubahan lewat WA. Status layanan tidak direset; bila jadwal/lokasi agenda yang sudah punya ruangan berubah, dialog Tandai siap dibuka lagi untuk cek bentrok. Dijaga tampilan saja (RLS agenda masih mengizinkan pembuat agenda mengubah, karena dipakai untuk membatalkan).
- 01/12/2026: penyederhanaan tugas mengikuti docs/spec-penyederhanaan-tugas.md. Status tugas hanya open/closed; kolom Kanban (Belum dimulai, On progress, Menunggu review, Selesai) diturunkan dari data. Terkendala = penanda 🚩 + teks kendala, bukan status.
- 01/12/2026: semua tugas yang ditutup (Selesai/Tidak bisa diselesaikan) wajib dinilai Manager (✓ Sudah oke / ↩ Belum oke, catatan wajib bila dikembalikan). Tidak ada penerimaan otomatis. Tugas milik Manager langsung oke. Tugas dihitung selesai setelah oke; review tidak dihitung sebagai tugas.
- 01/12/2026: DIHAPUS: tag, dependensi, checklist, skor kinerja & nilai mingguan, skor program 1–20, batas durasi 7 hari, toleransi & batas perpanjangan, permintaan perpanjangan, pengajuan pembatalan, penerimaan tugas. Kolom/tabel lama tidak di-drop sampai uji coba 2 minggu stabil.
- 01/12/2026: deadline bebas digeser (tercatat, tenggat awal disimpan). Eskalasi ke Manager: lewat deadline > 3 hari atau kendala > 5 hari kerja. Milestone tetap, hanya Manager yang mengisi. Pengalihan PIC lewat Manager tetap.
- 01/12/2026: semua aksi tugas lewat fungsi RPC Supabase (dipakai web dan bot WA); validasi & hak akses di server.
- 01/12/2026 (langkah 2, migrasi 20261201000001): status baru di kolom `keadaan` (open/closed), hasil di `hasil_tutup` (selesai/tidak_bisa) — nama permanen, karena `status` dan `hasil` lama masih dipakai tampilan lama. Prioritas tetap kolom enum: ya = 'tinggi', tidak = 'sedang' (boolean di `v_tugas`). `kendala_sejak` = `terkendala_sejak`, pemberi = `dibuat_oleh`.
- 01/12/2026: RPC `tambah_tugas`, `ubah_tugas` (jsonb hanya field yang berubah), `geser_tenggat`, `set_kendala`, `hapus_kendala`, `tutup_tugas`, `review_tugas` bersifat security invoker; aturan (milestone & review hanya Manager, buka kembali hanya Manager, catatan wajib) dijaga trigger `jaga_tugas` + constraint, sehingga berlaku juga untuk tulis tabel langsung. Riwayat semua perubahan di `tugas_riwayat` (ditulis trigger, sumber dari `set_config('app.sumber')`).
- 01/12/2026: sampai tampilan langkah 3 terpasang, trigger menyinkronkan dua arah kolom `status` lama ↔ `keadaan`/`review`. Akibatnya di tampilan lama, tugas yang ditandai Selesai/Batal oleh bukan Manager masuk Menunggu review. Migrasi ini sebaiknya diterapkan ke produksi bersamaan dengan tampilan langkah 3.
- 01/12/2026 (langkah 3, tab Tugas): semua aksi tugas di tab Tugas lewat `DB.tugas(rpc, args)` (db.js) lalu data dimuat ulang; kolom baru hanya dibaca, tidak ikut simpan per kolom. Kanban 4 kolom sesuai spec + filter rentang Dari–Sampai (default Semua; bila rentang dipilih, kolom Selesai mengikuti rentang, bukan 14 hari). Riwayat = SEMUA tugas yang ditutup (termasuk menunggu review). Timeline tetap punya skala Minggu/Bulan/Kuartal + rentang Dari–Sampai (default Bulan ini) + "Tampilkan yang sudah ditutup" (default mati). Yang menilai (✓/↩) hanya Manager. Kolom Selesai & Riwayat memakai tanggal ditutup. Tombol Bahan rakor tetap di bar Tugas. Tebak program tanpa tag (`guessProg`); fungsi tag lama masih ada untuk menu lain sampai sesi 4.
- 01/12/2026 (langkah 4, menu lain): semua tugas (open & closed) di `S.tasks`; tugas tidak lagi disimpan per kolom (tabel `tugas`, `tugas_checklist`, `tugas_komentar`, `tugas_riwayat_tenggat` keluar dari simpan per kolom; `tugas_dilihat` & `permintaan` tetap). Kotak masuk sesuai tabel §8; review ✓/↩ di Persetujuan memakai pop-up review; review tertunda > 1 hari kerja ditandai di butir yang sama. Lewat deadline tampil ke PIC berapa pun harinya (> 3 hari diberi keterangan "dieskalasi ke Manager"). Butir info (tugas baru, sudah oke, dll.) ditutup lewat "Tutup" / "Tandai semua sudah dilihat" (preferensi per pengguna). Pengalihan PIC disetujui lewat RPC `ubah_tugas`. Arahan → tugas & Kirim pesan → tugas: prioritas ya, tanpa tag, program ditebak dari teks. Panel "Kinerja saya" diganti "Tugas saya". Fungsi tag, skor, toleransi, durasi, perpanjangan, pembatalan, dependensi, checklist, dan status lama dihapus dari kode; terjemahan EN-nya dihapus dari `i18n.js`.
- 01/12/2026: Timeline hanya punya satu pilihan waktu: rentang Dari–Sampai + Minggu ini · Bulan ini · 3 bulan (+ Ke hari ini). Tombol skala Minggu/Bulan/Kuartal dihapus; skala dihitung otomatis agar rentang pas selebar layar (penanda harian bila ≤ 16 hari, tiap Senin bila lebih); rentang > ±6 bulan bisa digulir ke samping. Batang di luar rentang dipotong di tepi.
- 01/12/2026: Timeline: penanda harian untuk rentang ≤ 31 hari (termasuk Bulan ini) bila tiap hari ≥ 16 px; rentang lebih panjang penanda tiap Senin. Baris program di Timeline tanpa label status (On track/At risk/Delay/Belum ada tugas) dan batangnya hanya rentang jadwal (abu-abu), tanpa isian % selesai. Label status di Portofolio belum diubah (sesi terpisah).
- 01/12/2026: deploy menambahkan `?v=<commit>` ke semua .js/.css di `index.html`/`dashboard.html` agar browser memuat versi baru setelah deploy.
- 01/12/2026 (langkah 5): `style.css` dirapikan tanpa perubahan tampilan (dibuktikan `test/banding-gaya.js`: 0 elemen berbeda). 135 aturan untuk fitur yang sudah dihapus dibuang; variabel tema digabung jadi satu `:root` (dashboard selalu tema gelap); aturan dikelompokkan per bagian. Di dalam bagian, urutan asli dipertahankan termasuk posisi `@media`, karena urutan menentukan aturan yang menang. Aturan baru ditaruh di bagian menunya; aturan yang menimpa komponen bersama harus berada setelah bagian Komponen.
- 01/12/2026: migrasi 20261201000001 diterapkan ke Supabase produksi (tabel tugas kosong saat itu; diuji dengan tugas 4.5-1 "Uji sistem – abaikan").
- 01/12/2026: tugas yang sudah ditutup boleh dihapus oleh Super Admin (termasuk Manager) lewat RPC `hapus_tugas` (security definer, alasan wajib, dicatat di `log_aktivitas`; riwayat & permintaan tugas itu ikut terhapus). Untuk membersihkan tugas uji coba. Tugas open tidak bisa dihapus; hapus lewat tabel langsung tetap ditolak. Nomor tugas terakhir di program bisa terpakai lagi setelah dihapus.
- 01/12/2026: hari kerja (eskalasi kendala > 5, review tertunda > 1) = Senin–Jumat, belum memperhitungkan libur nasional. Notifikasi/eskalasi tidak disimpan di tabel; dibaca dari `v_tugas` (`eskalasi`, `review_tertunda`). Alasan terlambat lama (kendala pada tugas yang tidak Terkendala) dipindah ke catatan.

- 01/12/2026 (migrasi 20261201000003): catatan wajib saat menutup tugas untuk semua hasil (Selesai: hasil yang dicapai; Tidak bisa: alasan), semua role termasuk Manager/Super Admin. Dijaga RPC `tutup_tugas` + trigger `trg_wajib_catatan_tutup` (hanya saat open → closed, jadi tugas lama yang sudah ditutup tanpa catatan tetap bisa dinilai). Diterapkan ke Supabase produksi 01/12/2026 (saat itu 1 dari 2 tugas closed tanpa catatan; dibiarkan).
- 01/12/2026: Database production dikosongkan (data uji); tersisa akun Fikri, ruangan, tautan, pengaturan. Portofolio mengikuti roadmap bioenergi (6 lini + Pendukung, 35 program). Hierarki Portofolio → Program → Target mingguan → Tugas. Manager = superadmin + penerima_eskalasi (is_manager()). Target hanya dibuat/dievaluasi Manager, wajib "Selesai bila", satu minggu, bisa dibawa ke minggu berikutnya (tugas open ikut pindah). Evaluasi mulai Jumat: Tercapai/Sebagian/Tidak tercapai, catatan wajib bila tidak tercapai penuh. Milestone = target ◆ (bukan centang di tugas). Rencana target maks. 8 minggu ke depan, milestone 52 minggu. Timeline tugas diganti Peta target di Portofolio. Tugas tanpa target tetap boleh. Tidak ada skor target. (Spec: docs/spec-portofolio-target-mingguan.md; RAG: docs/spec-portofolio-ringkasan-tanpa-rag.md.)
- 01/12/2026 (target langkah 1, migrasi 20261201000004–05): `is_manager()` tanpa cadangan lama; `adalah_manager()`/`adalah_manager_id()` kini sama dengan `is_manager()`, dan `mgrRecv()` (core.js) ikut. Akibatnya bila tidak ada Super Admin penerima eskalasi, tidak ada Manager (sebelumnya semua Super Admin). Struktur 7 portofolio / 35 program ditulis sebagai upsert (id g1–g7, s11–s75; s16 & s26 lama dihapus bila kosong, diarsipkan bila punya tugas); seed lama 20261130000002 tidak diubah karena sudah dijalankan. Tabel `target_mingguan` (+ `target_riwayat`, ditulis trigger), `tugas.target_id`, view `v_target` (kode `1.2/M49`, `-2` bila no > 1, ` 2027` bila tahun ISO beda dengan tahun ini), `v_tugas` + `target_id`/`target_kode`. RPC `tambah_target`, `ubah_target`, `hapus_target`, `evaluasi_target` (security invoker; aturan dijaga trigger `jaga_target` + RLS `is_manager()`, berlaku juga untuk tulis tabel langsung). Aturan rentang minggu, batas Jumat, dan status target saat menautkan tugas hanya diperiksa untuk pengguna login (service role/data uji bebas, seperti `jaga_tugas`). Bawa ke minggu berikutnya = target baru di max(minggu + 1, minggu ini), sehingga evaluasi terlambat tidak membuat target di minggu yang sudah lewat. `evaluasi_target` mengembalikan target yang dievaluasi + target baru bila dibawa. `tugas.milestone` masih diterima RPC tugas sampai tampilan langkah 3 (centang Milestone dihapus di sana). Hapus target dicatat di `log_aktivitas`. Diterapkan ke Supabase produksi 01/12/2026 (Manager: akhmad.kunio; uji asap dalam transaksi yang dibatalkan, tanpa sisa data).

- 01/12/2026 (target langkah 2, migrasi 20261201000006): `portofolio.roadmap` dikosongkan (angka roadmap dari foto slide bukan acuan) dan tidak ditampilkan di menu mana pun; kolom di-drop di langkah 4. Isian roadmap juga dibuang dari migrasi 20261201000004 (PENGECUALIAN aturan "migrasi yang sudah dijalankan tidak diubah", atas permintaan; hasil akhirnya sama karena 0006 mengosongkan kolom).
- 01/12/2026 (target langkah 2, tampilan): menu Portofolio diganti target mingguan (`js/portofolio.js`, sub-tab "Target mingguan"): bilah Portofolio · pemilih minggu · Minggu ini/Peta target · Tambah target (Manager); kotak angka per minggu; kartu target (klik → daftar tugas, + Tambah tugas untuk target ini, evaluasi, Ubah target). Evaluasi dan form target lewat pop-up (agar tidak hilang saat data realtime memuat ulang tampilan); tombol Tercapai/Sebagian/Tidak tercapai di kartu membuka pop-up itu. Pilihan Portofolio, tampilan, dan rentang peta disimpan per browser (`spbPortofolio`); minggu selalu mulai dari minggu ini. Filter Portofolio di menu ini terpisah dari pilihan portofolio di bilah atas (keduanya berlaku). Peta target: 8 minggu = 3 lalu s.d. 4 ke depan (default), Kuartal ini, 6 bulan = 8 lalu s.d. 17 ke depan. Peringatan lunak > 8 target per minggu (konstanta `BATAS_TARGET_MINGGU`). Baris "Tugas di luar target" hanya tampil bila > 0; kliknya membuka tab Tugas dengan saringan sementara `TF.tgt = 'none'` (chip "Tanpa target ✕"; dropdown Target lengkap di langkah 3). Status, kode, dan minggu target dihitung di browser (`core.js`, sama dengan `v_target`); data dibaca dari tabel `target_mingguan`, tulis hanya lewat RPC.
- 01/12/2026 (target langkah 2, form tugas): dropdown "Untuk target (opsional)" berisi target berjalan/rencana program terpilih, lalu target program lain (memilihnya mengganti program; tidak ditawarkan bila program terkunci). Ganti program → target dikosongkan. Peringatan lunak bila deadline melewati Jumat minggu target. Centang Milestone dihapus dari form (tugas baru milestone = false; ◆ di kartu/daftar tugas dibereskan di langkah 3). "+ Tambah tugas untuk target ini" mengisi mulai = Senin minggu target (bila ke depan) dan deadline = Jumat minggu target.
- 01/12/2026 (RAG): RAG dihapus dari Portofolio, sidebar (`Tugas open · 🚩 kendala · lewat deadline` + `Milestone ◆ tercapai a dari b` dari target milestone yang jatuh tempo), Bahan rakor (header `n program · n tugas open · 🚩 n · lewat n` + bagian Program diam), dan Pengaturan grup. `isEskalasi`, `hkSejak`, `aktivitasTerakhir`, `isDiam`, `HARI_DIAM = 14` di `core.js`; Kotak masuk memakai `isEskalasi`. `health`/`hpill`/`hsum`/`reason` + gaya `.hp`/`.tile` sengaja dibiarkan karena Ringkasan eksekutif belum diganti (langkah 3).

## Rencana berikutnya
Urutan pekerjaan berdasarkan §14 docs/spec-penyederhanaan-tugas.md, ditambah rapikan `style.css` (langkah 5); nomor langkah tidak sama dengan spec. Satu sesi Claude Code per langkah, satu PR per sesi:
0. ~~Pecah `dashboard.html` per menu — tanpa perubahan perilaku.~~ selesai 01/12/2026 (per area, lihat Struktur).
1. ~~Perbarui `CLAUDE.md` (Keputusan) + simpan spec di `docs/`. Tanpa kode.~~ selesai 01/12/2026.
2. ~~Database: migrasi kolom baru + migrasi data + fungsi RPC + view `v_tugas` + RLS + uji RLS.~~ selesai 01/12/2026 (diterapkan ke produksi 01/12/2026).
3. ~~Tab Tugas: form, kartu, kendala, tutup & review, Kanban, Daftar, Timeline, Riwayat, Beban kerja.~~ selesai 01/12/2026 (PR).
4. ~~Menu lain: Kotak masuk, RAG, Program, Ringkasan eksekutif, Bahan rakor, Laporan mingguan, Arahan/Kirim pesan, Aturan & hak akses, i18n, `docs/STRUKTUR-DATA.md`.~~ selesai 01/12/2026 (PR).
5. ~~Rapikan `style.css` (variabel tema → komponen → per menu).~~ selesai 01/12/2026 (PR).
6. (Setelah uji coba 2 minggu stabil) Drop kolom/tabel lama.

Portofolio roadmap + target mingguan (docs/spec-portofolio-target-mingguan.md §11), satu sesi per langkah:
1. ~~Database: `is_manager()`, struktur 7/35, `target_mingguan`, `tugas.target_id`, trigger, `v_target`, RPC, RLS, uji (`test/target.test.js`).~~ selesai 01/12/2026 (PR; diterapkan ke produksi 01/12/2026).
2. ~~Menu Portofolio (Minggu ini + Peta target) + form tugas "Untuk target" + hapus RAG kecuali Ringkasan eksekutif + `isEskalasi`/`aktivitasTerakhir`/`isDiam` di `core.js` + kosongkan roadmap. Data dummy §9 untuk uji lokal.~~ selesai 01/12/2026 (PR; migrasi 20261201000006 belum diterapkan ke produksi).
3. Tab Tugas (§6 selain form) + Ringkasan eksekutif (§7, sekaligus hapus `health`/`hpill`/`hsum`/`reason`) + Kotak masuk, sidebar, Bahan rakor, laporan mingguan, Pengaturan grup, Aturan, i18n, `docs/STRUKTUR-DATA.md` (§8).
4. (Setelah uji coba 2 minggu stabil) hapus kode Timeline, drop `tugas.milestone` bila tetap tidak terpakai, drop `portofolio.roadmap`.
