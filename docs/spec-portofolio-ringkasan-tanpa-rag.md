# Spec: Portofolio & Ringkasan eksekutif tanpa RAG

Dicatat: 01/12/2026 · Status: disetujui untuk uji coba · Dikerjakan di Claude Code (satu sesi, satu PR) pada repo `busdevbio/dashboard-spb`.

## 1. Keputusan
- **Status program (RAG: Delay / At risk / On track / Belum ada tugas) dihapus dari semua menu**: Portofolio, Ringkasan eksekutif, sidebar (widget `#idx`), Bahan rakor, Pengaturan grup. Timeline sudah tanpa label sejak 01/12/2026.
- Pengganti di mana pun: angka fakta **open · 🚩 kendala · lewat deadline**, ditambah **aktivitas terakhir** program.
- **Program diam** = program yang punya tugas open, tetapi tidak ada tugas yang dibuat/diubah/ditutup dalam **14 hari** (nilai uji coba; jadikan konstanta `HARI_DIAM = 14` di `core.js`).
- **Eskalasi** memakai aturan yang sudah ada (lewat deadline > 3 hari atau kendala > 5 hari kerja). Saat ini aturan itu tertulis langsung di `kotak.js`; pindahkan ke `core.js` sebagai `isEskalasi(t)` agar Kotak masuk dan Ringkasan eksekutif memakai satu aturan yang sama (sama dengan kolom `v_tugas.eskalasi`).
- **Eskalasi cukup lewat Kotak masuk** (Manager) dan Ringkasan eksekutif (VP). Tidak ada email/WA eskalasi sampai bot WA dibangun.
- Tidak ada perubahan database.

## 2. Fungsi bantu (core.js)
- `isEskalasi(t)`: open && (lateDays(t) > 3 || hkSejak(kendala) > 5).
- `aktivitasTerakhir(sid)`: tanggal terbaru dari `dibuatPada`, `diubahPada`, tanggal ditutup semua tugas di program; null bila tidak ada tugas.
- `isDiam(sid)`: ada tugas open && aktivitasTerakhir < hari ini − HARI_DIAM.
- `tugasSorotan(sid)` → maks. 3 tugas, urutan:
  1. open dengan 🚩 atau lewat deadline (yang paling lama telat dulu),
  2. open lain, deadline terdekat dulu (tanpa deadline paling akhir),
  3. bila kurang dari 3: tugas yang ditutup, terbaru dulu.
- Hapus `health`, `hpill`, `hsum`, `reason` setelah semua pemakai diganti (cek dengan grep; nama `health(` dipakai di admin.js, app.js, laporan.js).

## 3. Menu Portofolio (`vProgram`, `pcard` di js/admin.js)
**Bilah atas:** urutan `Paling perlu perhatian` (default: lewat deadline + 🚩 terbanyak, lalu program diam, lalu kode) / `Kode`; tombol `Sembunyikan program tanpa tugas` (default aktif). Status urutan & filter disimpan per browser (try/catch).

**Header portofolio:** nama portofolio · `n program · x tugas open · y 🚩 · z lewat deadline`.

**Kartu program** (hanya program yang punya tugas):
- Baris 1: kode · nama program · inisial PIC yang punya tugas open (maks. 4, sisanya +n).
- Baris 2: tiga angka seperti sekarang: tugas open · 🚩 kendala · lewat deadline (merah bila > 0).
- Baris 3 (bila diam): `Tidak ada aktivitas sejak dd/mm/yyyy (n hari)`, warna peringatan.
- **3 tugas sorotan**, satu baris per tugas: ikon (🚩 / ✓ / kosong) · kode · judul (dipotong 1 baris) · inisial PIC · status kolom Kanban (`kolName(kolomOf(t))`; untuk tugas ditutup: `Selesai · oke`, `Menunggu review`, `Tidak bisa · oke`, dst.) · deadline dd/mm (+ `lewat n hari` merah). **Klik baris membuka rincian tugas** (`openTask`), tidak ke Timeline.
- Baris capaian: `Terakhir selesai: <judul> (dd/mm) — <cuplikan catatan tutup ≤ 80 karakter>` dari tugas terakhir yang ditutup dan dinilai oke; sembunyikan bila belum ada.
- Baris milestone seperti sekarang: `◆ Milestone berikutnya: … · dd/mm/yyyy`.
- Klik area kartu di luar baris tugas tetap membuka Timeline program (`scope = sid; go('timeline')`).

**Program tanpa tugas:** tidak dibuat kartu; satu baris ringkas di bawah tiap portofolio: `Belum ada tugas: 2.4 Nama, 2.5 Nama, …` (bisa diklik ke Timeline). Bila filter dimatikan, tampil sebagai kartu kosong seperti sekarang.

**Panel bawah** "Cara membaca status program" diganti "Cara membaca kartu program": arti 🚩, lewat deadline, program diam (14 hari), urutan 3 tugas sorotan.

## 4. Ringkasan eksekutif (`vStrategis` di js/admin.js)
Tombol aksi di atas (Beri arahan, Beri tugas, Kirim pesan, Bahan rakor) tetap.

1. **Kalimat utama (fakta):** `x tugas open di y program · e dieskalasi · a dari b milestone jatuh tempo tercapai.` Bila e = 0, bagian "dieskalasi" dihilangkan.
2. **Empat kotak angka:**
   - Kendala 🚩: n · `x > 5 hari kerja`
   - Lewat deadline: n · `x > 3 hari (dieskalasi)`
   - Milestone jatuh tempo tercapai: a / b (tetap)
   - Arahan belum ditindaklanjuti: n · tertua x hari (tetap)
   Kotak bertanda merah bila angka eskalasi > 0.
3. **Perlu perhatian atau keputusan** (per tugas, maks. 7 butir, lalu `Lihat semua di Portofolio`):
   - tugas `isEskalasi`, urut paling lama telat/terkendala: kode · judul · PIC · `lewat n hari` / `kendala n hari kerja` · teks kendala (butuh bantuan apa). Klik → rincian tugas.
   - lalu program diam: `<kode> <nama> — tidak ada aktivitas n hari`. Klik → Portofolio/Timeline program.
   - kosong: `Tidak ada eskalasi atau program diam.`
4. **Peta program:** kotak berwarna RAG diganti tabel ringkas per portofolio: Program · Open · 🚩 · Lewat · Aktivitas terakhir (dd/mm). Program tanpa tugas digabung satu baris `Belum ada tugas: …`. Angka sama persis dengan Portofolio.
5. **Kolom kanan:**
   - Penugasan dari Anda (khusus Pimpinan) — tetap.
   - Milestone 90 hari ke depan — tetap.
   - **Capaian 30 hari terakhir** — diperluas: milestone **dan** tugas prioritas yang ditutup Selesai dan dinilai oke dalam 30 hari, terbaru dulu, dengan cuplikan catatan tutup (≤ 80 karakter). Maks. 8 butir.

## 5. Menu lain
- **Sidebar `#idx`:** ganti "Status program Delay/At risk/On track" menjadi `Tugas open n · 🚩 n · lewat deadline n`, baris kecil `Milestone tercapai a dari b`. Klik tetap ke Portofolio (staf) / Ringkasan eksekutif (lainnya).
- **Bahan rakor (js/laporan.js):** hapus hitungan off/risk per portofolio; header portofolio memakai `n tugas open · 🚩 n · lewat n`. Tambahkan bagian `Program diam (> 14 hari)` bila ada. Bagian lain tetap.
- **Pengaturan grup (js/admin.js, daftar program):** hapus `hpill`; teks tetap `owner · target · n tugas open · x% selesai`.
- **i18n.js:** hapus terjemahan teks RAG (Delay, At risk, On track, "program delay dan … at risk", "Seluruh … program on track", dst.), tambah terjemahan teks baru.
- **style.css:** hapus aturan `.hp`, `.hcnt`, `.tile.off/.risk/.ok/.none` yang tidak terpakai lagi (cek dengan grep); aturan baru di bagian menu Portofolio/Ringkasan.

## 6. Uji terima
- Tidak ada lagi teks "Delay", "At risk", "On track", "Status program" di seluruh tampilan (uji UI grep DOM per menu, semua role).
- Program dengan 1 tugas 🚩, 1 lewat deadline 5 hari, 1 open normal, 1 ditutup oke: kartu menampilkan tiga sorotan berurutan 🚩 → lewat → open normal; tugas yang ditutup muncul di baris capaian, bukan di sorotan.
- Program dengan 1 tugas open saja: sorotan berisi tugas itu + maks. 2 tugas ditutup terbaru.
- Program dengan tugas open yang `diubahPada` 15 hari lalu → tanda diam di Portofolio dan butir di Ringkasan; 13 hari → tidak.
- Eskalasi yang tampil di Ringkasan sama dengan butir eskalasi Kotak masuk Manager (pakai `isEskalasi` yang sama).
- Klik baris tugas → pop-up rincian tugas; klik kartu di luar baris → Timeline program.
- Angka open/🚩/lewat di Portofolio, Ringkasan, sidebar, dan Bahan rakor sama untuk data yang sama.
- Semua uji di `CLAUDE.md` lulus + tangkapan layar Portofolio dan Ringkasan eksekutif (Pimpinan, Manager, anggota).

## 7. Catat di CLAUDE.md (Keputusan)
`01/12/2026: RAG dihapus dari semua menu; diganti angka open · 🚩 · lewat deadline + aktivitas terakhir. Program diam = ada tugas open tanpa aktivitas > 14 hari (uji coba). Portofolio: 3 tugas sorotan per program, klik baris → rincian tugas. Ringkasan eksekutif: perlu perhatian per tugas (eskalasi = aturan Kotak masuk, isEskalasi di core.js) + program diam; capaian 30 hari termasuk tugas prioritas yang oke. Eskalasi hanya lewat Kotak masuk & Ringkasan eksekutif, tanpa email/WA sampai bot WA ada.`

## Pertanyaan terbuka
- Eskalasi tampil di Ringkasan VP bersamaan dengan Kotak masuk Manager (dipakai untuk uji coba). Bila terasa melangkahi Manager, opsi: VP hanya melihat lewat deadline > 7 hari / kendala > 10 hari kerja.
- Batas program diam 14 hari ditinjau setelah 2 minggu uji coba.
