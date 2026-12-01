# Spec: Penyederhanaan Tugas — Dashboard SPB

Versi: 01/12/2026 (final) · Status: disepakati, siap dikerjakan di Claude Code
Repo: `busdevbio/dashboard-spb` · Database: Supabase `dashboard-spb`

> Nama kolom di spec ini indikatif. Pakai kolom yang sudah ada bila maknanya sama (mis. `tenggat` = deadline, `tautan` = link); tambah kolom baru seperlunya lewat file migrasi baru. Ikuti urutan di `CLAUDE.md`: tambah kolom/tabel dulu → ubah tampilan → hapus yang lama paling akhir.

## Tujuan
- Membuat tugas cukup < 30 detik; kartu ringkas, sedikit tulisan.
- Tanpa tag, tanpa dependensi, tanpa checklist, tanpa skor kinerja, tanpa batas durasi 7 hari.
- Status tugas hanya **Open** dan **Closed**. Semua tugas yang ditutup **wajib dinilai Manager**.

---

## 1. Model data tugas

| Field | Tipe | Keterangan |
|---|---|---|
| kode | teks | Tetap, mis. `1.3-3` (otomatis per program) |
| judul | teks | Wajib |
| program | ref | Ditebak otomatis dari judul, bisa diganti |
| pic | ref | Default: pembuat |
| pemberi | ref | Otomatis (pembuat tugas) |
| mulai | tanggal | Default: hari ini |
| tenggat (deadline) | tanggal | Default: hari ini + 7; harus ≥ mulai |
| tenggat_awal (baseline) | tanggal | Otomatis = tenggat saat dibuat; tidak berubah saat deadline digeser |
| prioritas | boolean | Centang ya/tidak |
| milestone | boolean | **Hanya Manager** yang bisa mengisi |
| catatan | teks | Opsional |
| tautan | url (https) | Opsional — file kerja bersama |
| status | `open` / `closed` | Tugas baru selalu `open` |
| kendala | teks / null | Diisi dari kartu |
| kendala_sejak | tanggal / null | Otomatis saat kendala diisi |
| hasil | `selesai` / `tidak_bisa` / null | Diisi saat ditutup |
| catatan_tutup | teks | Wajib bila `tidak_bisa` |
| tautan_tutup | url (https) | Opsional |
| ditutup_pada, ditutup_oleh | waktu, ref | Otomatis |
| review | `menunggu` / `ok` / null | Otomatis `menunggu` saat ditutup |
| review_catatan | teks | Wajib bila dikembalikan |
| direview_oleh, direview_pada | ref, waktu | Otomatis |
| riwayat | log | Tetap: semua perubahan tercatat (termasuk sumber web/wa/sistem) |

**Tidak dipakai lagi di UI (data disimpan, kolom/tabel JANGAN di-drop sampai uji coba 2 minggu stabil):** tag, dependensi (`menunggu`), checklist (`tugas_langkah`), terkait, tingkat prioritas 3 level, status lama, label inisiatif, persetujuan durasi, hitungan perpanjangan, penerimaan tugas, permintaan perpanjangan dan pembatalan.

### Migrasi data
| Lama | Baru |
|---|---|
| Belum dimulai, On progress | `open` |
| Terkendala | `open` + `kendala` = Kendala lama (+ " · Butuh: " + Dukungan yang dibutuhkan bila ada), `kendala_sejak` = tanggal mulai terkendala |
| Menunggu review | `closed` + `hasil = selesai` + `review = menunggu` |
| Selesai | `closed` + `hasil = selesai` + `review = ok` (hasil/kesimpulan → catatan_tutup; tautan bukti → tautan_tutup) |
| Dibatalkan | `closed` + `hasil = tidak_bisa` + `review = ok` (alasan → catatan_tutup) |
| Prioritas Tinggi | `prioritas = true`; selain itu `false` |
| Isi "Terkait" | ditambahkan ke awal catatan: "Terkait: …" |
| Item checklist | ditambahkan ke akhir catatan sebagai daftar "- [x] / - [ ] …" |
| Permintaan perpanjangan/pembatalan yang menunggu | ditutup otomatis dengan keterangan "dihapus oleh penyederhanaan 01/12/2026" |
| Persetujuan durasi yang menunggu | dianggap disetujui |
| Tugas diberikan yang belum diterima | dianggap diterima |
| Permintaan pengalihan PIC yang menunggu | tetap (alurnya dipertahankan) |

Uji: jumlah tugas sebelum = sesudah migrasi.

---

## 2. Form Tambah / Ubah tugas (satu layar, tanpa "Rincian lainnya")

```
Apa yang dikerjakan?  [_______________________________]
Program               [1.3 Kontrak & performa pemasok ▾]   ← ditebak dari judul
PIC                   [Saya ▾]
Mulai  [30/11/2026]   Deadline [07/12/2026]
[ ] Prioritas          [ ] Milestone   ← hanya tampil untuk Manager
Catatan (opsional)    [_______________________________]
Link file (opsional)  [https://...                     ]
                                         [Simpan] [Batal]
```
- Validasi: judul wajib; deadline ≥ mulai; link harus diawali `https://`.
- Tebak program dari judul **dipertahankan** (tanpa tag: cocokkan kata kunci judul dengan nama/deskripsi program dan judul tugas lama per program). Tebak tag **dihapus**.
- **Form Ubah tugas** = form yang sama + baris kendala (bila ada) + tombol **Tutup tugas**. Tombol "Batalkan tugas" dan "Ajukan pembatalan" dihapus.
- Aturan role tetap: Admin & Sekretaris tidak menambah tugas; anggota hanya membuat tugas untuk diri sendiri; PIC terkunci, pengalihan PIC lewat Manager (alur permintaan pengalihan tetap).
- Tidak ada batas durasi; tidak ada persetujuan durasi.

---

## 3. Kartu tugas (maks. 4 baris)

```
1.3-3 · Kontrak & performa pemasok              ★
Normalisasi harga kontrak ke Rp/ton franco PLTU
🚩 Sebagian kontrak belum cantumkan basis harga · sejak 26/11
Isna · 26/11/2026        [↗ Link] [🚩] [Tutup]
```
- ★ hanya bila prioritas; ◆ kecil bila milestone.
- Deadline merah bila lewat; abu-abu "Terjadwal" bila mulai > hari ini.
- Baris 🚩 hanya bila ada kendala (satu baris, terpotong …). Baris ↩ (catatan review Manager) hanya bila tugas pernah dikembalikan dan belum ditutup lagi.
- **[↗ Link]** hanya bila ada link; buka di tab baru. **[🚩]** buka pop-up kendala. **[Tutup]** buka pop-up tutup.
- Klik kartu → form Ubah tugas.
- Teks dihapus dari kartu: masa toleransi, perpanjangan x/2, bergeser dari tenggat awal, "Menunggu …", "dieskalasi ke Manager", "inisiatif", tag, checklist, persetujuan durasi.
- Tombol hanya untuk pengguna yang berhak.

## 4. Pop-up Kendala
```
Kendala   [Apa kendalanya dan butuh bantuan siapa?      ]
                    [Simpan]  [Kendala teratasi]  [Batal]
```
- Wajib diisi saat menyimpan. "Kendala teratasi" mengosongkan kendala & kendala_sejak. Keduanya tercatat di riwayat.

## 5. Pop-up Tutup tugas dan review Manager
```
Hasil   (•) Selesai   ( ) Tidak bisa diselesaikan
Catatan [___________________________________________]
Link    [https://...                                 ]
                                   [Tutup tugas] [Batal]
```
- "Tidak bisa diselesaikan": catatan **wajib** (alasan). Link opsional.
- Setelah ditutup: `status = closed`, `review = menunggu`, Manager diberi notifikasi.

**Review Manager (Selesai dan Tidak bisa):**
```
1.3-3 · Normalisasi harga kontrak ke Rp/ton franco PLTU
Isna · ditutup 30/11 · Selesai
Catatan: ...                                  [↗ Link]
Catatan review (wajib bila dikembalikan) [____________]
                              [✓ Sudah oke]  [↩ Belum oke]
```
- ✓ Sudah oke → `review = ok`, final, masuk Riwayat; PIC dapat notifikasi.
- ↩ Belum oke → catatan wajib; `status = open`, `review = null`, `hasil` dikosongkan; PIC dapat notifikasi; catatan ↩ tampil di kartu.
- Untuk Tidak bisa: oke = alasan diterima; belum oke = tugas dilanjutkan.
- Tidak ada penerimaan otomatis. Pengingat ke Manager bila belum dinilai > 1 hari kerja.
- Tugas yang PIC-nya Manager sendiri: langsung `review = ok`. Tugas dari VP juga dinilai Manager.
- Tempat review: Kotak masuk Manager (Persetujuan) dan kolom Menunggu review di Kanban (tombol ✓ / ↩ di kartu, hanya Manager).

---

## 6. Tampilan tab Tugas
Sub-tab: **Kanban · Daftar · Timeline · Riwayat · Beban kerja** (sub-tab Tag dihapus).
Bar filter: Cari (kode, judul, catatan) · Anggota · Program · [ ] Tugas saya · [ ] Prioritas saja. Dihapus: Tag populer, "Sembunyikan selesai".

**Kanban — 4 kolom, diturunkan otomatis dari data (tanpa seret kartu):**
| Kolom | Aturan |
|---|---|
| Belum dimulai | `open` dan mulai > hari ini |
| On progress | `open` dan mulai ≤ hari ini |
| Menunggu review | `closed` dan `review = menunggu` |
| Selesai | `closed` dan `review = ok`, 14 hari terakhir (sisanya di Riwayat) |
- Terkendala bukan kolom: 🚩 + garis tepi merah, tetap di kolomnya. Lewat deadline: tanggal merah.
- Urutan: ada kendala → lewat deadline → prioritas → deadline terdekat.
- Kartu Menunggu review/Selesai menampilkan label hasil (Selesai / Tidak bisa).
- Header: jumlah; On progress juga jumlah 🚩 ("On progress 11 · 🚩 2").

**Daftar:** Kode · Judul · Program · PIC · Mulai · Deadline · ★ · 🚩 · Kolom/status.

**Timeline:** batang Mulai–Deadline per program; milestone sebagai ◆.
- Filter tanggal **Dari – Sampai** + pilihan cepat Minggu ini · Bulan ini · 3 bulan. Default bulan ini; tampilkan tugas yang beririsan.
- [ ] Tampilkan yang sudah ditutup (default mati).
- Geser batang tetap boleh (mengubah mulai/deadline, tercatat di riwayat). Tidak ada aturan toleransi.
- Legenda disesuaikan (tanpa Terkendala sebagai status, tanpa dependensi).

**Riwayat:** tugas closed yang sudah oke: Kode · Judul · PIC · Ditutup · Hasil · Catatan · Link · Direview oleh. Filter tanggal sama dengan Timeline. Grafik tren tetap: tepat waktu = ditutup ≤ tenggat_awal. Bagian "Dibatalkan" dihapus (sudah termasuk "Tidak bisa").

**Beban kerja:** tugas open per PIC (jumlah, prioritas, lewat deadline, ada kendala), sebaran portofolio, selesai 4 minggu, peta beban 10 hari kerja. **Hapus** kolom skor kinerja dan inisiatif serta penjelasan cara menghitung skor.

---

## 7. Deadline dan eskalasi
- PIC (dan yang berhak mengubah tugas) **bebas menggeser deadline**; setiap pergeseran tercatat di `tugas_riwayat_tenggat`. Tidak ada toleransi 3 hari, batas 2 kali, atau permintaan perpanjangan.
- `tenggat_awal` tetap disimpan; ditampilkan di form Ubah sebagai info "Deadline awal dd/mm/yyyy (bergeser +X hari)". Rebaseline oleh Manager tetap ada.
- **Eskalasi otomatis ke Manager** (notifikasi, tanpa mengubah status): tugas open lewat deadline > 3 hari, atau kendala > 5 hari kerja.

## 8. Kotak masuk
| Tetap | Penerima |
|---|---|
| Tugas baru diberikan (info, tanpa tombol Terima) | PIC |
| Perlu review (✓ / ↩) | Manager |
| Review tertunda > 1 hari kerja | Manager |
| Dikembalikan (↩ + catatan) | PIC |
| Sudah oke | PIC, pemberi tugas |
| Eskalasi: lewat deadline > 3 hari / kendala > 5 hari kerja | Manager |
| Lewat deadline (≤ 3 hari) | PIC |
| Deadline 3 hari ke depan | PIC |
| Judul tugas diubah | Pemberi tugas |
| Pengalihan PIC (permintaan & keputusan) | Manager / pengaju |
| Arahan belum jadi tugas, pesan, agenda, ruangan & konsumsi | seperti sekarang |

**Dihapus:** masa toleransi, persetujuan durasi, keputusan durasi, kesempatan perpanjangan habis, permintaan/keputusan perpanjangan, "seharusnya sudah mulai", diterima otomatis, permintaan/keputusan pembatalan, tugas dibatalkan, milestone menunggu prasyarat, "terima semua yang tepat waktu".

## 9. Menu lain yang terdampak
- **Status program (RAG)** — sidebar, Ringkasan eksekutif, Program, Timeline: **Delay** bila ada milestone open lewat deadline atau target program terlewati; **At risk** bila ada tugas open lewat deadline atau ada kendala; selebihnya **On track**.
- **Halaman Program:** skor program 1–20, atribut skor, dan "5 minggu terakhir" **dihapus**; kartu menampilkan RAG, jumlah tugas open, 🚩, lewat deadline, milestone berikutnya.
- **Ringkasan eksekutif:** tetap (RAG, milestone jatuh tempo tercapai, milestone 90 hari, capaian 30 hari, arahan belum ditindaklanjuti); hapus rujukan "menunggu prasyarat".
- **Bahan rakor** per portofolio: Selesai & oke 7 hari terakhir · Kendala (🚩) · Lewat deadline · Deadline 7 hari ke depan. Lalu: Keputusan dibutuhkan (menunggu review, pengalihan PIC) · Arahan belum ditindaklanjuti · Agenda 7 hari.
- **Laporan mingguan PDF** (per orang / tim), maks. 4 slide: (1) Ringkasan: open, ditutup minggu ini (Selesai/Tidak bisa), 🚩, lewat deadline; (2) Selesai minggu ini + catatan; (3) Kendala & lewat deadline; (4) Rencana minggu depan. Tanpa nilai, skor, matriks inisiatif.
- **Arahan → Jadikan tugas** dan **Kirim pesan → Jadikan juga tugas:** prioritas = ya, tanpa tag (hapus input tag).
- **Aturan & hak akses:** tulis ulang. Tiga aturan emas: (1) Satu tugas, satu PIC, satu deadline; (2) Ada kendala? Tandai 🚩 dan tulis butuh bantuan apa; (3) Selesai atau tidak bisa? Tutup dengan catatan, Manager menilai. Perbarui tupoksi, tabel "Siapa boleh apa", dan "Siapa memutuskan apa" (hapus durasi, toleransi, perpanjangan, pembatalan, review berbasis risiko, skor).
- **i18n:** teks baru ID & EN; hapus kunci yang tidak dipakai.
- **`docs/STRUKTUR-DATA.md`:** perbarui kamus data dan panduan bot WA.

## 10. Hitungan tugas
- Tugas dihitung **selesai** setelah ditutup dan dinilai ✓ Sudah oke. Menunggu review atau dikembalikan belum dihitung.
- Selesai dan Tidak bisa dihitung terpisah.
- Review Manager tidak dihitung sebagai tugas.

## 11. Kesiapan bot WhatsApp (wajib)
- Setiap aksi tugas dibuat sebagai **fungsi RPC** di Supabase, dipanggil oleh tampilan web (dan nanti bot): `tambah_tugas`, `ubah_tugas`, `set_kendala`, `hapus_kendala`, `tutup_tugas`, `review_tugas` (ok / belum_oke), `geser_tenggat`.
- Validasi dan hak akses di RPC/constraint, bukan hanya JS: catatan wajib bila `tidak_bisa`; catatan review wajib bila belum oke; hanya Manager yang menilai dan mengisi milestone; link `https://`; deadline ≥ mulai; aturan role yang ada.
- View `v_tugas` menyediakan `kode` dan `kolom` (belum_dimulai / on_progress / menunggu_review / selesai).
- "Hari ini" = zona waktu `Asia/Jakarta` di server. Setiap perubahan mencatat `sumber` (web / wa / sistem).
- Pengingat review dan eskalasi (§7) disiapkan agar bisa dijalankan terjadwal di server pada tahap bot.

## 12. Asumsi
- A1. Kode tugas tetap ditampilkan.
- A2. Prioritas cukup satu centang.
- A3. Batas durasi 7 hari dihapus (01/12/2026); default deadline +7 hari.
- A4. Link saat tutup opsional.
- A5. Tugas milik Manager langsung oke saat ditutup.
- A6. Tugas dari VP dinilai Manager.
- A7. Tidak ada penerimaan otomatis; hanya pengingat.

## 13. Uji terima
- [ ] Buat tugas dengan judul saja < 30 detik; tersimpan sebagai open.
- [ ] Tugas 30 hari tersimpan tanpa persetujuan Manager.
- [ ] Link https tampil sebagai ↗ dan terbuka di tab baru; link non-https ditolak (web dan RPC).
- [ ] Kendala dari kartu → 🚩 tampil; "Kendala teratasi" menghapusnya; tercatat di riwayat.
- [ ] Tutup "Tidak bisa" tanpa catatan → ditolak (web dan RPC).
- [ ] Kanban 4 kolom; mulai hari ini → On progress; mulai besok → Belum dimulai, pindah sendiri saat tanggalnya tiba.
- [ ] Tugas ditutup → Menunggu review + Kotak masuk Manager; belum di Riwayat.
- [ ] ✓ → Riwayat. ↩ tanpa catatan → ditolak; dengan catatan → kembali open, ↩ tampil di kartu, PIC dapat notifikasi.
- [ ] Hanya Manager yang bisa menilai dan mengisi milestone (diuji juga lewat RPC dengan akun anggota).
- [ ] Geser deadline bebas, tercatat; deadline awal tetap.
- [ ] Eskalasi lewat deadline > 3 hari dan kendala > 5 hari kerja muncul di Kotak masuk Manager.
- [ ] Timeline: filter Dari–Sampai dan pilihan cepat bekerja.
- [ ] Migrasi sesuai §1; jumlah tugas sebelum = sesudah; permintaan perpanjangan/pembatalan menunggu tertutup.
- [ ] Tidak ada sisa tag, dependensi, checklist, skor, toleransi, durasi, status lama di UI (ID & EN).
- [ ] Bahan rakor, laporan mingguan, RAG, Ringkasan eksekutif, Beban kerja terisi benar.
- [ ] Uji RLS, sinkron, dan UI yang ada diperbarui dan lulus.

## 14. Urutan pengerjaan (satu sesi Claude Code per langkah, satu PR per sesi)
0. (Bila belum selesai) Pecah `dashboard.html` per menu — tanpa perubahan perilaku.
1. Perbarui `CLAUDE.md` (Keputusan) + simpan spec ini di `docs/`. Tanpa kode.
2. Database: migrasi kolom baru + migrasi data + fungsi RPC + view `v_tugas` + RLS + uji RLS.
3. Tab Tugas: form, kartu, kendala, tutup & review, Kanban, Daftar, Timeline, Riwayat, Beban kerja.
4. Menu lain: Kotak masuk, RAG, Program, Ringkasan eksekutif, Bahan rakor, Laporan mingguan, Arahan/Kirim pesan, Aturan & hak akses, i18n, `docs/STRUKTUR-DATA.md`.
5. (Setelah uji coba 2 minggu stabil) Drop kolom/tabel lama.
