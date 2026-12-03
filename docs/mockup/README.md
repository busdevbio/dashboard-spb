# Mockup tampilan baru Dashboard SPB

Acuan visual untuk `docs/spec-tampilan-baru.md`. Dibuat dan disetujui 03/12/2026.

## Isi
- `gambar/` tangkapan layar tiap layar, tema terang dan gelap. Desktop 1440 px, HP 390 px.
- `html/` HTML statis hasil render mockup yang sama. Semua gaya tertulis langsung di atribut `style`, jadi warna, ukuran huruf, jarak, sudut, dan bayangan bisa dibaca persis dari sini.

| Layar | Terang | Gelap |
|---|---|---|
| Portofolio › Minggu ini | portofolio-minggu-ini | portofolio-minggu-ini-gelap |
| Portofolio › Peta target | portofolio-peta-target | portofolio-peta-target-gelap |
| Tugas › Kanban | tugas-kanban | tugas-kanban-gelap |
| Kotak masuk | kotak-masuk | kotak-masuk-gelap |
| Agenda › Jadwal | agenda-jadwal | agenda-jadwal-gelap |
| HP, Minggu ini | hp-minggu-ini | hp-minggu-ini-gelap |
| Panduan gaya | panduan-gaya | – |

## Cara memakai
1. Sebelum mengubah sebuah menu, buka gambar terang dan gelapnya, lalu baca HTML-nya untuk nilai persis.
2. Tampilan menu yang dikerjakan harus sama dengan mockup: susunan, warna, huruf, ukuran, jarak, sudut, bayangan, dan ikon.
3. Bila spec dan mockup berbeda soal TAMPILAN, ikuti mockup. Bila soal PERILAKU atau aturan, ikuti spec.
4. Isi data di mockup (nama target, tugas, orang, tanggal) hanya contoh. Data tetap dari Supabase.
5. Di akhir sesi, buat tangkapan layar menu yang sama dengan ukuran yang sama (1440 px / 390 px), lalu bandingkan berdampingan dengan gambar di sini. Sebutkan bagian yang masih berbeda di PR.

## Catatan
- Mockup tidak memakai kelas CSS; semua `style` ditulis langsung. Di aplikasi, terjemahkan ke kelas di `style.css` dan variabel tema (lihat spec §1). Jangan menyalin `style` inline ke kode.
- Huruf Barlow dimuat dari Google Fonts.
- Mockup tidak punya kolom cari di bilah atas; fitur itu memang belum ada.
- Peta target: sel hanya berisi warna + nama target (+ ◆), tanpa teks status.
- Agenda: kolom paling kiri = hari ini, geser per hari; kolom hari ini hanya bergaris tepi (tidak diperbesar). Efek terangkat hanya di papan minggu Portofolio.
