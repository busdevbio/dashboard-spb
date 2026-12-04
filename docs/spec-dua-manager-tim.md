# Spec: Dua Manager dan dua tim (Renstra & Pengbis)

Dicatat: 04/12/2026 · Status: **keputusan disepakati, nama anggota menyusul** · Repo `busdevbio/dashboard-spb`

## 1. Keputusan pengguna (04/12/2026)
1. **Susunan SPB (9 orang):** 1 VP, 1 Sekretaris VP, 2 Manager (Renstra, Pengbis), 2 anggota Renstra, 3 anggota Pengbis. Nama dan pembagian tim per orang **menyusul** (diisi lewat Pengaturan › Pengguna).
2. **Portofolio dan project milik SPB bersama.** Tidak ada pemilik portofolio per tim/Manager. Kedua Manager boleh membuat target di portofolio dan project mana pun.
3. **Setiap target punya satu Manager penanggung jawab**, yaitu Manager pembuatnya. Bisa dialihkan ke Manager lain.
4. **Setiap pengguna punya tim asal** (Renstra / Pengbis). VP dan Sekretaris VP tanpa tim. Anggota tetap boleh bekerja di portofolio mana pun.
5. **Penugasan lintas tim: bebas dengan notifikasi.** Manager boleh menugaskan anggota tim mana pun; Manager tim asal anggota itu menerima notifikasi di Kotak masuk.
6. **Activity Manager tanpa review.** Activity yang ditutup oleh Manager langsung dihitung selesai.
7. **Tidak ada aturan konflik prioritas** antar-Manager.
8. **Perbandingan tim di Ringkasan VP boleh jumlah mentah** (bukan persentase), karena tim tidak bersaing.
9. **Tanpa fitur delegasi** (agar tidak menambah menu).
10. **Sel Peta target tanpa penanda Manager/tim** (tanpa inisial); semua target tampil sama, dibedakan hanya lewat saringan tim.
11. **Tanpa peringatan target ganda** di form tambah target.
12. **Saringan tim di tingkat tab:** satu di tab **Portofolio** (berlaku untuk seluruh isi tab, termasuk Peta target) dan satu di tab **Activity**.
13. **Tab "Tugas" diganti nama menjadi "Activity"**, melanjutkan keputusan sebelumnya ("Tambah tugas" → "Tambah activity").
14. **Tab Activity per akun:** anggota hanya melihat activity yang ia kerjakan sendiri, tanpa saringan. Manager mendapat saringan **Renstra / Pengbis / Semua** saja (tanpa pilihan per orang).
15. **Pembatasan hanya di tampilan**, tidak dikunci di database. Activity rekan tetap terlihat di rincian target pada tab Portofolio.
16. **Tab Portofolio terbuka untuk semua akun** (semua target terlihat), dan **saringan tim tersedia untuk semua akun**, default "Semua". Anggota hanya melihat; membuat/mengubah target tetap Manager.
17. **Istilah review diganti:** "Sudah oke / Belum oke" → **"Terima / Kembalikan"** (status **Diterima / Dikembalikan**). Lihat §8.

## 2. Pembagian wewenang
| Aksi | Siapa |
|---|---|
| Membuat / mengubah target | Kedua Manager, di portofolio mana pun |
| Mengalihkan Manager penanggung jawab target | Manager penanggung jawab saat ini |
| Memberi activity | Kedua Manager ke anggota mana pun (lintas tim → notifikasi ke Manager tim asal); VP tetap boleh |
| Review activity anggota (Terima / Kembalikan) | Manager pemberi activity. Inisiatif sendiri → Manager tim asal PIC. Activity dari VP → VP (aturan lama) |
| Review activity Manager | Tidak ada |
| Pengecualian (durasi > 7 hari, perpanjangan di luar toleransi) | Manager tim asal PIC |
| Pengalihan PIC | Manager pemberi activity, atau Manager tim asal PIC |
| Eskalasi otomatis (terkendala > 5 hari kerja / telat > 3 hari) | Manager tim asal PIC, tembusan Manager pemberi activity bila berbeda |
| Kelola pengguna, portofolio, project | Super Admin (tetap) |

Sekretaris VP: tidak berubah (tidak memberi activity, tidak review, tidak menyetujui pengecualian).

Saat seorang Manager berhalangan: tidak ada delegasi otomatis. Karena hak akses Manager global, Manager lain tetap bisa membuka dan memproses item yang tertunda (review, pengecualian) bila diminta langsung; notifikasinya tetap ke Manager yang dituju.

"Manager yang dituju" dipakai untuk **siapa yang melihat butir di Kotak masuk** (dan nanti notifikasi bot WA). Hak akses server tetap `adalah_manager()` untuk kedua Manager.

## 3. Saringan tim

### Tab Activity
| Role | Yang tampil | Saringan | Default |
|---|---|---|---|
| Anggota | Activity yang PIC-nya dirinya sendiri | Tidak ada | – |
| Manager | Sesuai saringan | Renstra / Pengbis / Semua | Tim Manager tersebut |
| VP | Sesuai saringan | Renstra / Pengbis / Semua | Semua |
| Sekretaris VP | Sesuai saringan (hanya lihat) | Renstra / Pengbis / Semua | Semua |

- Dasar saringan: tim asal **PIC activity** (siapa yang mengerjakan).
- Activity Manager ikut tim Manager tersebut. Activity VP dan Sekretaris VP (tanpa tim) hanya muncul di "Semua".
- Activity yang diberikan Manager ke anggota tim lain muncul di tim anggota itu (atau "Semua"), bukan di tim Manager pemberi. Review-nya tetap masuk ke Kotak masuk Manager pemberi.
- Pembatasan hanya di tampilan (frontend). RLS database tidak diubah.

### Tab Portofolio
- Terbuka untuk semua akun; semua target tampil.
- Saringan **Semua / Renstra / Pengbis** di bagian atas tab untuk **semua akun**, sejajar saringan portofolio; berlaku untuk semua bagian tab (Minggu ini, Peta target, kotak progres, dll.). Default "Semua".
- Dasar saringan: tim **Manager penanggung jawab target**.
- Rincian target menampilkan semua activity di target itu, termasuk milik rekan, untuk semua role.
- Dropdown target di form "Tambah activity" tetap menampilkan semua target project terpilih (tidak dibatasi per tim/akun).

### Ringkasan VP (Ringkasan eksekutif)
- Saringan Semua / Renstra / Pengbis. Target: tim Manager penanggung jawab. Activity: tim asal PIC. Angka jumlah mentah.

## 4. Perubahan tampilan lain
- **Form tambah target:** tambah kolom **Manager penanggung jawab** (daftar Manager aktif, default pembuat). Tidak ada peringatan atau daftar target lain.
- **Peta target:** sel **tidak berubah** (warna tebal + nama target, tanpa inisial atau label tim).
- **Rincian target (pop-up):** tampilkan Manager penanggung jawab sebagai baris informasi.
- **Pengaturan › Pengguna:** isian **Tim** (Renstra / Pengbis / Tanpa tim) per pengguna.
- **Beban kerja:** kedua Manager melihat semua anggota dari tim mana pun; label tim di samping nama; batang activity aktif dipecah per Manager pemberi activity (activity inisiatif sendiri warna netral).
- **Kotak masuk Manager:** notifikasi penugasan lintas tim untuk anggota timnya; review, pengecualian, dan eskalasi sesuai tabel §2.
- **Penggantian istilah "tugas" → "activity"** di seluruh teks tampilan (nama tab, tombol, judul kolom, Kotak masuk, Beban kerja, laporan, Panduan). Nama tabel/kolom/fungsi database dan nama fungsi JS tetap (`tugas`, `vTugas`, dst.), seperti pola penggantian "program" → "project".
- Panel "Yang sedang dikerjakan Manager" **sudah dihapus** pada 03/12/2026 (tampilan baru langkah 3); tidak perlu dibuat lagi. Sisa entri terjemahan di `i18n.js` dibersihkan.

## 5. Perubahan data (Supabase)
- Tabel baru `tim` (`renstra` = Renstra, `pengbis` = Pengbis).
- Kolom `pengguna.tim_id` (null untuk VP dan Sekretaris VP).
- Kolom `target_mingguan.manager_id` (Manager penanggung jawab, wajib, default pembuat). Terpisah dari PIC target. Hanya boleh berisi pengguna yang `adalah_manager()`-nya benar (cek di trigger/RPC).
- **Model Manager tetap seperti sekarang:** Manager = `peran = 'superadmin'` + `penerima_eskalasi = true` (`adalah_manager()` di server, `mgrRecv()` di `core.js`). Manager kedua dibuat dengan cara yang sama, jadi kedua Manager juga punya hak Super Admin. Hak akses Manager tetap global (tidak dibatasi portofolio/tim).
- Target lama: `manager_id` diisi Manager yang sekarang (Super Admin penerima eskalasi yang aktif).
- RPC target (`tambah_target`, `ubah_target`) menerima `manager_id`; `v_target` ikut menampilkannya.
- `docs/STRUKTUR-DATA.md` diperbarui (tabel `tim`, kolom baru) karena dipakai bot WA.
- Bot WhatsApp nanti membaca `tim_id` dan `manager_id` untuk mengarahkan notifikasi.

## 6. Catatan dan risiko
- Karena tidak ada aturan konflik prioritas dan penugasan lintas tim bebas, **panel Beban kerja adalah satu-satunya pengaman** agar anggota tidak kelebihan activity. Pastikan panel ini terlihat jelas oleh kedua Manager.
- Saringan "Renstra" di tab Portofolio dan di tab Activity punya dasar berbeda (pemilik target vs pengerja). Bila membingungkan selama uji coba, pertimbangkan menyamakan keduanya.
- Tanpa peringatan target ganda, kedua Manager bisa membuat target serupa di project dan minggu yang sama. Pencegahannya lewat koordinasi (mis. rakor mingguan); pantau selama uji coba.
- Tanpa delegasi, review dan pengecualian bisa tertahan saat Manager cuti. Pantau selama uji coba; bila sering terjadi, baru pertimbangkan delegasi.
- Pembatasan tab Activity hanya di tampilan: anggota yang paham teknis tetap bisa membaca data activity orang lain lewat API. Dapat diterima untuk tim internal.
- Kedua Manager punya hak Super Admin (kelola pengguna dan grup) karena model Manager = Super Admin penerima eskalasi.
- Metrik adopsi "keputusan Manager < 15 per minggu" dihitung **per Manager**.
- Activity Manager tanpa review: pertimbangkan tetap mewajibkan hasil dan tautan bukti saat ditutup agar jejaknya sama dengan activity anggota.

## 7. Menunggu
- Nama Manager Pengbis, 3 anggota Pengbis, 2 anggota Renstra (saat ini tercatat Isna dan Tutuko), dan tim asal masing-masing. Tidak menghalangi pengerjaan: diisi lewat Pengaturan › Pengguna setelah sesi 2.

## 8. Istilah review: Terima / Kembalikan
Hanya teks tampilan; nilai database tetap (`review = ok` / `menunggu` / nilai "dikembalikan" yang sekarang). Tanpa migrasi.

| Sekarang | Menjadi |
|---|---|
| Tombol ✓ Sudah oke | ✓ **Terima** |
| Tombol ↩ Belum oke | ↩ **Kembalikan** |
| Belum oke dengan catatan | Dikembalikan dengan catatan |
| Status Selesai · oke | Selesai · diterima |
| Status Tidak bisa · oke | Tidak bisa diselesaikan · diterima |
| Menunggu review | Menunggu review (tetap) |
| "ditutup dan dinilai oke" / "sudah oke" dalam kalimat (aturan target, Panduan, laporan) | "ditutup dan diterima Manager" / "diterima" |
| Info Kotak masuk "… sudah oke" | "Activity Anda diterima" |
| Info Kotak masuk "… belum oke" | "Activity Anda dikembalikan" |

- Berkas yang memuat teks ini (cek 04/12/2026): `js/tugas.js`, `js/kotak.js`, `js/portofolio.js`, `js/riwayat.js`, `js/laporan.js`, `js/admin.js` (Panduan, Aturan), `i18n.js` (EN: Accept / Return, Accepted / Returned).
- Migrasi lama tidak diubah. Nama kolom internal `n_oke` di `v_target` tetap (tidak tampil ke pengguna). Bila ada teks notifikasi yang dibuat di fungsi database (RPC), ubah lewat migrasi baru.
- Uji: cari ulang "oke" (tidak peka huruf besar) di teks tampilan `js/` dan `i18n.js`; tidak boleh tersisa.

## 9. Urutan pengerjaan (satu sesi = satu PR)
1. **Sesi 1 — Istilah:** "tugas" → "activity" di teks tampilan, "Sudah oke/Belum oke" → "Terima/Kembalikan" (§8), bersihkan sisa i18n panel lama, perbarui Panduan. Tanpa migrasi.
2. **Sesi 2 — Data dan alur:** migrasi `tim`, `pengguna.tim_id`, `target_mingguan.manager_id` (+ isi data lama), RPC/view target, isian Tim di Pengaturan › Pengguna, Manager penanggung jawab di form & rincian target, penerima butir Kotak masuk sesuai §2 (review, pengecualian, pengalihan PIC, eskalasi, notifikasi lintas tim), `docs/STRUKTUR-DATA.md`.
3. **Sesi 3 — Saringan dan tampilan:** saringan tim tab Portofolio (semua akun), tab Activity per role (§3), Ringkasan VP, Beban kerja (label tim + batang per Manager pemberi).
