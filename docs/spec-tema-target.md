# Spec: Tema menggantikan program + isian target baru

Dicatat: 04/12/2026 · Repo `busdevbio/dashboard-spb` · Migrasi `20261204000001_tema_target.sql`

## 1. Keputusan pengguna (04/12/2026)
1. **Portofolio tetap** (Biomassa, Bio-Charcoal, Waste Management, Biogas/BioCNG, De-dieselization, Bio-Hydrogen/Green Ammonia, Pendukung).
2. **Di bawah portofolio = tema** (jenis pekerjaan), menggantikan 35 program proyek. Hierarki: Portofolio → Tema → Target mingguan → Tugas.
3. **Daftar tema awal** (sama untuk setiap portofolio, bisa diubah/diarsipkan Manager di Pengaturan › Portofolio & tema):

   | k | Tema | Contoh |
   |---|---|---|
   | 1 | Kajian | kajian, studi, KKP, model keuangan, harga keekonomian, FS |
   | 2 | TOR | TOR, KAK, spesifikasi teknis |
   | 3 | HoA/MoU/PKS | HoA, MoU, PKS, term sheet, kesepakatan |
   | 4 | Kontrak & pengadaan | kontrak, pengadaan, tender, amandemen, negosiasi |
   | 5 | Perizinan | izin, AMDAL, UKL-UPL, TUKS |
   | 6 | Rapat & koordinasi | rapat, rakor, paparan, notulen, FGD |
   | 7 | Survei & uji lapangan | survei, kunjungan, uji bakar, uji coba |
   | 8 | Data & pelaporan | data, rekap, rekonsiliasi, realisasi, laporan |
   | 9 | Persuratan & nota dinas | nota dinas, surat, disposisi |

   Kode tema = `<kode portofolio>.<k>` (mis. 4.2 = Biogas/BioCNG › TOR). Kode tugas tetap `<kode tema>-<no>`, kode target `<kode tema>/M<minggu>`.
4. **"Outcome" menggantikan "Selesai bila"** (wajib). "Sasaran" ditulis **Nama target**.
5. **Counterpart** (mis. EBTKE, UI, PLN IP) dan **Lokasi** (mis. PLTU Suralaya): teks bebas, opsional, boleh lebih dari satu dipisah koma; saran otomatis dari isian sebelumnya. Tanpa tabel master.

## 2. Form tambah/ubah target
Portofolio · Tema (daftar mengikuti portofolio) · Minggu · Nama target · Counterpart · Lokasi · Outcome · PIC target (wajib, default Manager) · ◆ Milestone. Portofolio dan tema terkunci bila target sudah punya tugas.

## 3. Tampilan
- Kartu target: kode · tema · counterpart · lokasi · PIC; baris **Outcome**.
- Rincian target (pop-up dari Peta target): Counterpart · Lokasi · Outcome.
- Semua teks "program" di tampilan → "tema" (Peta tema, Tema diam, saringan Tema, Pengaturan › Portofolio & tema). Nama tabel/kolom/RPC database tetap (`program`, `program_id`).

## 4. Data lama
Target dan tugas yang sudah ada dipetakan ke tema dari teksnya (aturan kata kunci, urutan: TOR → HoA/MoU → nota dinas/surat → izin → kontrak → rapat → survei → kajian → selain itu Data & pelaporan). Target: nama target, bila tidak cocok outcome. Tugas: ikut tema targetnya; tanpa target dari judul. Nomor target & tugas diurutkan ulang per tema, jadi **kode tugas lama berubah**. Manager sebaiknya memeriksa hasil pemetaan setelah migrasi diterapkan; tugas/target yang salah tema bisa diubah lewat form.

## 5. Risiko yang perlu dipantau
- Identitas proyek (Belawan, Gedebage, Sei Gelam) kini hanya di teks counterpart/lokasi/nama target; ejaan yang tidak konsisten (mis. "PLTU Suralaya" vs "Suralaya") membuat penelusuran per proyek kurang rapi. Saran otomatis mengurangi ini. Bila perlu laporan per proyek, pertimbangkan daftar master atau kolom proyek terpisah setelah uji coba 2 minggu.
- Peta tema per portofolio berisi sampai 9 baris; hanya tema yang punya target dalam rentang yang tampil.
