# Dashboard SPB — Rangkuman Konteks

Diperbarui: 09/12/2026 (sesuai `CLAUDE.md` di `main`, commit 88eaa91).
Fungsi: konteks ringkas untuk chat Project "Dashboard SPB" dan Claude Code. **Rincian teknis dan riwayat keputusan lengkap ada di `CLAUDE.md`** (bagian Keputusan); spec per fitur di `docs/`.

> **Aturan prioritas bila ada pertentangan:** (1) `CLAUDE.md` di repo; (2) keputusan bertanggal paling baru; (3) spec yang lebih spesifik. Rangkuman ini bisa tertinggal: cek `CLAUDE.md` bila ragu.

---

## 1. Identitas

| Item | Nilai |
|---|---|
| Nama | Dashboard SPB: monitoring dan manajemen kerja Bidang SPB Bio, Direktorat Biomassa, PT PLN Energi Primer Indonesia |
| Pengguna | Tim internal SPB, bukan untuk publik |
| Repo | `busdevbio/dashboard-spb`, branch `main`: https://github.com/busdevbio/dashboard-spb |
| Situs | https://busdevbio.github.io/dashboard-spb/ |
| Database | Supabase proyek `dashboard-spb`, ref `xkdyitwpbertbdbcyitt`, region Singapura |
| Terpisah dari | bioenergi-plnepi.bio (keputusan 30/11/2026) |

## 2. Arsitektur

- **Tampilan:** HTML/JS statis (bukan React) di GitHub Pages; setiap push ke `main` langsung terbit.
- **Data:** Supabase PostgreSQL (tabel berbahasa Indonesia), RLS + trigger untuk hak akses, Realtime untuk sinkron. Semua aksi activity dan target lewat **RPC** (dipakai web dan nanti bot WA).
- **Login:** username + password saja. Email internal otomatis `username@plnepi.co.id` (tidak dipakai mengirim). Tanpa daftar mandiri; akun dibuat/direset/dinonaktifkan Super Admin lewat Edge Function `admin-pengguna`.
- **File:** `index.html` (login) · `dashboard.html` (kerangka) · `js/` (kotak, agenda, laporan, riwayat, tugas, timeline, portofolio, admin, app) · `core.js` (aturan & perhitungan) · `db.js` (data & sinkron) · `i18n.js` (ID/EN) · `tema.js` · `style.css` · `supabase/migrations/` · `docs/STRUKTUR-DATA.md` (kamus data + panduan bot WA) · `test/`.

## 3. Cara kerja dengan Claude Code (sejak 09/12/2026)

1. **Commit langsung ke `main`.** Tidak ada branch, pull request, atau aturan "satu sesi = satu tugas". Beberapa perubahan boleh dikerjakan berurutan dalam satu percakapan, masing-masing satu commit.
2. **Push = langsung tayang di produksi.** Uji yang terkait harus lulus sebelum push; perubahan tampilan disertai tangkapan layar di chat.
3. **Migrasi database tidak ikut terbit otomatis.** Selalu file migrasi baru (yang lama tidak diubah), diuji dalam satu transaksi (`psql -1`), lalu diterapkan ke produksi secara terpisah. Kode yang butuh migrasi baru jangan di-push sebelum migrasinya diterapkan.
4. **Bila produksi rusak:** commit perbaikan atau `git revert`, lalu push. Tanpa force-push.
5. Urutan perubahan skema: tambah kolom/tabel → ubah tampilan → hapus yang lama paling akhir (setelah uji coba 2 minggu stabil).
6. Nama tabel/kolom/RPC/fungsi JS **tidak ikut diganti** saat istilah tampilan berubah (lihat §5).
7. **Jangan membuat data uji di produksi.** Data dummy hanya lokal (`test/seed-*.js`).
8. Deploy Pages gagal → "Run workflow" baru, bukan "Re-run failed jobs".
9. Catat keputusan baru di bagian "Keputusan" `CLAUDE.md`, dalam commit yang sama.

## 4. Organisasi dan wewenang

**Susunan SPB:** 1 VP · 1 Sekretaris VP · 2 Manager (Renstra, Pengbis) · 2 anggota Renstra · 3 anggota Pengbis.

| Role | Orang (yang diketahui) | Inti wewenang |
|---|---|---|
| VP (Pimpinan) | Anita Puspitasari | Melihat semua, arahan, boleh memberi activity; tidak mereview |
| Manager (Super Admin + penerima eskalasi) | Akhmad Kunio (Renstra); Manager Pengbis **belum dibuat di produksi** | Target di portofolio mana pun, memberi activity ke anggota mana pun, review Terima/Kembalikan, pengalihan PIC |
| Sekretaris VP (Super Admin layanan) | Nur Fikri (`fikri`) | Pengguna, agenda, ruangan, konsumsi, tautan; tidak memberi activity, tidak review |
| Anggota | Isna, Tutuko; lainnya **menyusul** | Activity untuk diri sendiri; PIC terkunci |

- Manager di kode = `peran = 'superadmin'` + `penerima_eskalasi = true` (`is_manager()` / `adalah_manager()`, `mgrRecv()`). Kedua Manager punya hak global; Fikri Super Admin tetapi bukan Manager.
- Tim asal (`pengguna.tim_id`) diisi Super Admin di Pengaturan › Pengguna. **Per 04/12/2026 belum ada pengguna produksi yang diberi tim.**
- Activity open tidak bisa dihapus. Activity yang sudah ditutup boleh dihapus Super Admin lewat RPC `hapus_tugas` (alasan wajib, tercatat), untuk membersihkan data uji coba.

## 5. Hierarki dan istilah

**Portofolio → Project → Target mingguan → Activity**

| Di tampilan | Di database/JS (tetap) |
|---|---|
| Portofolio | `portofolio` |
| Project (dulu "program", lalu "tema") | `program`, `program_id` |
| Target · Nama target · Outcome | `target_mingguan`, `sasaran`, `selesai_bila` |
| Activity (dulu "tugas") | `tugas`, `v_tugas`, `vTugas`, hash `#tugas` |
| Terima / Kembalikan · "Selesai · diterima" | `review = ok` / `belum_oke` |
| Dilanjutkan ke Mnn (dulu "dibawa") | `hasil = dibawa`, `kali_dibawa` |
| Tidak dapat diselesaikan | `hasil_tutup = tidak_bisa` |
| Other (activity di luar target, sejak 09/12) | `target_id = null` |

Pilihan project ditulis `kode portofolio · nama` (mis. "7.1 Pendukung · Kajian"). "Tema" hanya dipakai untuk tema terang/gelap.

## 6. Portofolio dan project

**7 portofolio** (lini roadmap Bioenergy & New Energy Danantara; angka roadmap tidak dipakai): 1 Biomassa · 2 Bio-Charcoal · 3 Waste Management · 4 Biogas/BioCNG · 5 De-dieselization · 6 Bio-Hydrogen/Green Ammonia · 7 Pendukung (tidak wajib target).

**9 project per portofolio** (jenis pekerjaan, kode `N.k`): 1 Kajian · 2 TOR · 3 HoA/MoU/PKS · 4 Kontrak & pengadaan · 5 Perizinan · 6 Rapat & koordinasi · 7 Survei & uji lapangan · 8 Data & pelaporan · 9 Persuratan & nota dinas. Bisa diubah/diarsipkan Manager di Pengaturan.

Kode target `<project>/M<minggu ISO>`, activity `<project>-<no>`. Identitas proyek nyata (Belawan, Gedebage, Sei Gelam, dll.) ada di Nama target, Counterpart, dan Lokasi.

## 7. Target mingguan

- **Hanya Manager** membuat, mengubah, menandai tercapai, dan memutuskan target.
- **Form:** Portofolio → Project · Minggu · Nama target · Counterpart · Lokasi (teks bebas, opsional, saran otomatis) · **Outcome (wajib)** · **PIC (wajib)** · **Manager penanggung jawab** (default pembuat; dialihkan hanya oleh penanggung jawab saat ini) · ◆ Milestone.
- Satu target = satu minggu; rencana maks. 8 minggu ke depan, milestone maks. 52 minggu.
- **Tercapai otomatis** bila semua activity tertaut (≥ 1) ditutup dan diterima, atau **Tandai tercapai** oleh Manager (bisa ditarik kembali).
- **Keputusan akhir minggu** (mulai Jumat, target belum tercapai): **Lanjutkan ke minggu depan** (activity open ikut pindah) atau **Tidak tercapai** (catatan wajib).
- Target tercapai diringkas satu baris (`Tercapai DD/MM/YY`). Tidak ada skor.

## 8. Activity

- **Status Open / Closed.** Kanban 4 kolom otomatis: Belum dimulai · On progress · Menunggu review · Selesai. Kartu tanpa tombol; semua aksi dari form.
- **Form:** judul · Project · **Untuk target** (hanya target project itu, atau **Other**) · PIC · Mulai · Deadline · Prioritas · Catatan · Link `https://`.
- **Kendala:** ikon bendera + teks; "Kendala teratasi" menghapus.
- **Menutup:** tombol **Selesaikan** di form → pop-up **Tutup** dengan hasil Selesai / Tidak dapat diselesaikan. **Catatan wajib untuk semua hasil** (Selesai: hasil yang dicapai; Tidak dapat: alasan).
- **Review:** activity anggota yang ditutup → Menunggu review → **Terima** atau **Kembalikan** (catatan wajib). Activity milik Manager langsung diterima.
- Deadline bebas digeser (tercatat, deadline awal disimpan). **Eskalasi:** lewat deadline > 3 hari atau kendala > 5 hari kerja (Senin–Jumat, belum termasuk libur nasional).

## 9. Dua Manager dan saringan tim

- **Penerima Kotak masuk:** review → Manager pemberi activity (bila bukan Manager: Manager tim asal PIC) · eskalasi → Manager tim asal PIC + tembusan ke pemberi · pengalihan PIC → pemberi + Manager tim asal · penugasan lintas tim → info ke Manager tim asal · PIC tanpa tim → semua Manager · keputusan target → Manager penanggung jawab.
- **Saringan Semua · Renstra · Pengbis** (hanya tampilan, RLS tidak diubah; disimpan per pengguna per browser):
  - **Portofolio** (semua akun, bawaan Semua): dasar tim Manager penanggung jawab target.
  - **Activity:** anggota hanya melihat activity miliknya; Manager/VP/Sekretaris memakai saringan (bawaan Manager = timnya), dasar tim asal PIC. Tanpa pilihan per orang.
  - **Ringkasan eksekutif:** saringan + panel "Per tim" (jumlah mentah).
  - **Beban kerja:** label tim, batang dipecah per pemberi activity. Sidebar tidak ikut saringan.
- Tanpa delegasi, tanpa aturan konflik prioritas, tanpa peringatan target ganda.

## 10. Menu dan tampilan

- Tema terang bawaan (biru muda), tema gelap tersedia; huruf Barlow; sidebar dengan ringkasan "Minggu ini" dan Tautan penting berbentuk kotak; HP 390 px tanpa scroll samping.
- Klik menu di sidebar **selalu membuka tab pertama** (Activity › Kanban, Portofolio › Minggu ini, Agenda › Jadwal mulai hari ini). VP membuka Portofolio di Ringkasan eksekutif.
- Teks penjelasan tidak ditaruh di halaman kerja, tetapi di **Pengaturan › Panduan**.
- RAG dan skor sudah dihapus seluruhnya.

| Menu | Isi |
|---|---|
| Kotak masuk | Panel "Perlu keputusan/tindakan Anda" (terlama di atas) + "Info"; kolom kanan Agenda hari ini, Deadline sampai Jumat |
| Activity | Kanban · Daftar · Riwayat · Beban kerja (Timeline dialihkan ke Peta target) |
| Portofolio | Minggu ini (papan minggu) · Peta target (sel = warna + nama target) · Ringkasan eksekutif |
| Agenda | Jadwal (mulai hari ini, geser per hari, panel rincian kanan) · Bulan · Hari |
| Bahan rakor, Laporan mingguan | Hasil target minggu lalu → target minggu ini → kendala/lewat deadline |
| Pengaturan | Pengguna (+ Tim), Portofolio & project, Tautan, Aturan & hak akses, Panduan |

## 11. Bot WhatsApp (belum dibangun)

- Sudah disiapkan: semua aksi via RPC, kolom `sumber` (web/wa/sistem), `pengguna.no_wa` (belum diisi), `v_tugas`/`v_target` dengan kode, `tim_id` dan `manager_id` untuk notifikasi, zona `Asia/Jakarta`. Panduan di `docs/STRUKTUR-DATA.md`.
- Preferensi awal pengguna: tanpa WhatsApp Business Platform resmi Meta. Perlu dinilai: risiko nomor diblokir dan kesesuaian dengan kebijakan TI PLN EPI.

## 12. Status (per 09/12/2026)

**Selesai dan terbit:** penyederhanaan activity · target mingguan (langkah 1–3) · RAG dihapus · tampilan baru (langkah 1–5) · project menggantikan program · istilah activity & Terima/Kembalikan · dua Manager (data, Kotak masuk, saringan) · perbaikan istilah & navigasi (04/12) · "Other" di form activity (09/12). Migrasi s.d. `20261204000002` sudah diterapkan ke produksi.

**Belum:**
- Buat akun Manager Pengbis dan anggota lain; isi tim tiap pengguna.
- Uji coba 2 minggu dengan data nyata; tinjau nilai uji coba pada 21/12/2026.
- Setelah stabil: hapus kode Timeline, drop kolom/tabel lama (`tugas.milestone`, `portofolio.roadmap`, `evaluasi_target`, tag/dependensi/checklist).
- Bot WhatsApp.

## 13. Perlu dikonfirmasi pengguna

1. **Review activity dari VP** saat ini masuk ke Manager tim asal PIC (bukan VP), keputusan sesi 04/12/2026 karena RPC review hanya untuk Manager. Belum dikonfirmasi.
2. **"Other"** sebagai label activity di luar target: istilah bahasa Inggris di tengah teks Indonesia; pastikan memang disengaja.
3. Pesan error dari server (trigger) masih memakai "Tidak bisa"/"tugas"; belum diselaraskan dengan istilah tampilan.

## 14. Keputusan terbuka dan risiko

- **Push langsung ke produksi tanpa PR:** tidak ada titik periksa sebelum situs berubah. Pengamannya hanya uji lokal dan `git revert`.
- Paket Supabase gratis (dijeda setelah 7 hari tidak aktif, tanpa backup) vs Pro (mulai USD 25/bulan, backup harian).
- Lokasi data Singapura terhadap kebijakan TI PLN EPI dan PP 71/2019: belum diverifikasi.
- Pemilik akun GitHub dan Supabase (pribadi vs unit).
- Anggota melihat angka sidebar (semua tim) lebih besar dari isi tab Activity-nya.
- Saringan "Renstra" di Portofolio (pemilik target) dan Activity (pengerja) berbeda dasar.
- Tanpa delegasi: review bisa tertahan saat Manager cuti.
- Ejaan counterpart/lokasi yang tidak konsisten menyulitkan penelusuran per proyek nyata.

## 15. Dokumen

| Dokumen | Isi |
|---|---|
| `CLAUDE.md` | Aturan kerja, struktur, uji, seluruh keputusan (sumber utama) |
| `docs/STRUKTUR-DATA.md` | Kamus data + panduan bot WA |
| `docs/spec-*.md` | Spec per fitur (penyederhanaan activity, target mingguan, tanpa RAG, tampilan baru, tema/project, dua Manager) |
| `docs/mockup/`, `docs/tangkapan/` | Acuan visual dan tangkapan layar hasil |
| Project "Dashboard SPB" | Salinan spec dan rangkuman ini untuk chat brainstorming |
