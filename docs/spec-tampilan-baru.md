# Spec: Tampilan baru Dashboard SPB (03/12/2026)

## 0. Tujuan dan prinsip
**Acuan visual: `docs/mockup/`** (gambar PNG + HTML statis, terang & gelap, 1440 px & 390 px; baca `docs/mockup/README.md`). Untuk TAMPILAN ikuti mockup; untuk PERILAKU dan aturan ikuti spec ini.

Tampilan lama (biru tua gelap + kuning menyala, Plus Jakarta Sans 800, label pil membulat, emoji 🚩) terasa seperti buatan AI. Tampilan baru: terang, tenang, rapi, tetap modern.
- Bawaan tema TERANG. Tema GELAP tetap ada lewat tombol di bilah atas (tema.js, disimpan per browser). Susunan kedua tema sama; hanya warna yang berbeda.
- Biru muda PLN sebagai kerangka dan penanda aktif; biru aksi untuk tombol/tautan; kuning PLN hanya untuk petir di logo.
- Hijau, oranye, merah hanya untuk status.
- Tanpa gradien, tanpa emoji (🚩 diganti ikon bendera SVG), tanpa label huruf kapital semua. Label kalimat biasa.
- Sudut bertingkat: panel 10 px (papan minggu 12 px), tombol dan isian 6 px, label status 4 px, avatar bulat.
- Bayangan hanya untuk dua hal: kolom "hari ini" di papan minggu Portofolio (efek terangkat) dan tab/segmen yang aktif. Panel lain cukup garis tepi.
- Semua pasangan teks/latar sudah dicek kontras ≥ 4,5:1. Jangan mengganti warna tanpa cek ulang.
- Tema gelap: lapisan yang lebih "atas" selalu LEBIH TERANG (halaman < kolom < kartu). Jangan memakai bayangan sebagai pembeda lapisan di tema gelap.

## 1. Token warna
Nama variabel di bawah adalah usulan. Petakan ke variabel yang sudah ada di style.css (--bg, --side, --card, --ink, --ink2, --line, --band, --run, --done, --block, --warn, dst.) bila maknanya sama; tambah variabel baru bila belum ada. Hapus variabel yang tidak dipakai lagi (--yel untuk tombol, --hl, --star bila tidak terpakai).

| Token | Terang | Gelap | Dipakai untuk |
|---|---|---|---|
| --bg | #F3F6F9 | #0F1820 | latar halaman |
| --side | #F5FAFE | #0C141B | sidebar |
| --side-line | #DCE9F3 | #1F2F3C | garis kanan sidebar, kotak di sidebar |
| --card | #FFFFFF | #172430 | panel, kartu target, tabel |
| --soft | #F6F9FB | #1A2733 | kepala tabel, latar kolom cari, hover baris |
| --seg | #E4EBF1 | #1F2E3A | wadah tab segmen, badge jumlah |
| --col | #E9EFF4 | #18252F (+ garis #22323F) | kolom Kanban, kolom hari di Agenda |
| --raised | #FFFFFF | #213141 (garis #2E4254) | kartu di dalam kolom Kanban/Agenda |
| --line | #DDE5EC | #243543 | garis tepi panel |
| --line-soft | #E9EFF4 | #1E2C39 | garis antarbaris |
| --line-strong | #D3DDE6 | #2C3F4F | garis tombol sekunder dan isian |
| --ink | #1A2530 | #E6EDF3 | teks utama |
| --ink2 | #55636F | #9DB0C0 | teks keterangan |
| --ink3 | #3E4A55 | #C3D1DC | teks badge netral |
| --accent | #00A2E9 | #5CBBF5 | garis menu aktif, garis hari ini, logo |
| --action | #0072B5 | #5CBBF5 | tombol utama, tautan |
| --action-hover | #035C91 | #7CCBFA | hover tautan |
| --on-action | #FFFFFF | #061722 | teks di tombol utama |
| --sky | #E3F3FD | #10304A | latar papan minggu |
| --sky-line | #C5E4F8 | #1E4A6B | garis papan minggu, sisa bilah progres |
| --active-bg | #DDF0FC | #12395A | latar menu aktif sidebar |
| --active-ink | #035C91 | #7CCBFA | teks menu aktif, angka besar papan minggu |
| --nav-hover | #EAF5FD | #15283A | hover menu sidebar |
| --logo-bolt | #FFD100 | #FFD100 | petir di logo (satu-satunya kuning) |

Label status (latar / teks):
| Arti | Terang | Gelap |
|---|---|---|
| Berjalan, On progress | #DDF0FC / #035C91 | #12395A / #7CCBFA |
| Tercapai, Selesai · oke | #D6F0DF / #116B39 | #133A26 / #6FD69A |
| Menunggu review, Dibawa | #FFEBC7 / #8A5200 | #3A2C0E / #F2B84B |
| Kendala, Lewat deadline | #FDE1DC / #A82A1E | #42201B / #FF9A8C |
Teks kendala lepas (mis. "lewat 2 hari", angka kendala): terang #C0362A, gelap #FF7A6B.
Badge angka merah (Kotak masuk di sidebar): terang #C0362A / putih, gelap #D93A3F / putih.
Isian bilah progres tercapai: terang #1A7A43, gelap #3FB56E.

Bentuk rapat di Agenda (latar / teks):
| Bentuk | Terang | Gelap |
|---|---|---|
| Offline | #DDF0FC / #035C91 | #12395A / #7CCBFA |
| Online | #EBE3F7 / #5B3E91 | #2E2348 / #C4A9F5 |
| Hybrid | #D5F1F1 / #0B6B6B | #0F3536 / #6BD6D6 |
Status ruangan: "Ruangan siap" = warna Tercapai; "Menunggu ruangan" = warna Menunggu review.

Avatar inisial (2 huruf dari nama, bulat): pilih satu dari 5 pasangan berdasarkan urutan id pengguna: biru (#DDF0FC/#035C91), hijau (#D6F0DF/#116B39), amber (#FFEBC7/#8A5200), ungu (#EBE3F7/#5B3E91), abu (#E4EBF1/#3E4A55). Tema gelap memakai pasangan gelap dari tabel status/bentuk di atas.

Warna penanda portofolio (kotak 12–14 px di depan nama portofolio), sama di kedua tema:
Biomassa #1A7A43 · Bio-Charcoal #3D3A36 (gelap: #8C8780) · Waste Management #8A6A2E · Biogas/BioCNG #0E8A8A · De-dieselization #C46A10 · Bio-Hydrogen/Green Ammonia #2F6FDB · Pendukung #6B7570.
Warna ini data, bukan kode: tambahkan kolom portofolio.warna lewat migrasi baru (isi 7 nilai di atas berdasarkan kode portofolio, bisa diubah di Pengaturan nanti).

## 2. Huruf
- Ganti Plus Jakarta Sans dengan Google Fonts: Barlow 400/500/600 dan Barlow Semi Condensed 500/600 (index.html dan dashboard.html).
- Isi: Barlow 15px/1.45. Tombol 14–15px 600.
- Judul halaman (h1): Barlow Semi Condensed 600, 32px. Nama portofolio (h2): 22px. Angka besar papan minggu: 56px.
- Semua angka, tanggal, kode tugas: font-variant-numeric: tabular-nums.
- Tidak ada font monospace untuk label.

## 3. Komponen bersama
- Tombol utama: latar --action, teks --on-action, tinggi 40px, sudut 6px, ikon "+" SVG di depan "Tambah …".
- Tombol sekunder: latar --card, garis --line-strong.
- Tab dan pilihan (Minggu ini/Peta target/Ringkasan, Kanban/Riwayat/Beban kerja, Jadwal/Bulan/Hari, ID/EN, rentang Peta target): segmented control. Wadah --seg padding 3px sudut 8px; yang aktif latar --card, teks 600, bayangan 0 1px 2px rgba(28,36,34,.12) (gelap rgba(0,0,0,.4)).
- Label status: padding 2–3px 8px, sudut 4px, 12.5–13px 600.
- Fokus keyboard: outline 2px --action, offset 2px.
- Ikon: SVG garis 1.8px, bukan emoji. Kendala = ikon bendera merah.

## 4. Kerangka (sidebar + bilah atas)
Sidebar (lebar 272px, latar --side, garis kanan --side-line), dari atas:
1. Logo: kotak 36px sudut 8px latar --accent dengan petir --logo-bolt, lalu "Dashboard SPB" (Barlow Semi Condensed 19px) dan "Direktorat Biomassa" (--ink2).
2. Menu dengan ikon: Kotak masuk (badge angka merah), Tugas, Agenda, Portofolio, Pengaturan. Aktif: latar --active-bg, teks --active-ink 600, garis kiri 3px --accent (inset box-shadow), ikon --action.
3. "Minggu ini M49": 4 kotak kecil 2×2 (latar --card, garis --side-line, sudut 6px): target tercapai x/y, tugas open, kendala (merah), lewat deadline (merah). Tiap kotak bisa diklik ke daftar terkait. Angka sama dengan Portofolio (spec target §8).
4. "Tautan penting" + tautan "Kelola" (Manager/Fikri): tiap tautan berbentuk KOTAK (latar --card, garis --side-line, sudut 6px): ikon dalam kotak 32px berwarna lembut (urutan bergilir biru/hijau/amber), judul 600, domain singkat (--ink2, satu baris dipotong …), ikon panah keluar.
5. Akun: avatar inisial, nama, jabatan, tombol ⋮ (Ganti password, Keluar).
Di HP sidebar menjadi menu yang dibuka dari tombol ☰.

Bilah atas (latar --card, garis bawah --line): tanggal panjang ("Kamis, 3 Desember 2026"), dropdown portofolio, tombol tema (ikon bulan di terang, matahari di gelap), ID/EN segmented. TIDAK menambah kolom cari (belum ada fiturnya).

## 5. Portofolio › Minggu ini
- Kepala: h1 "Portofolio", tab segmen, pemilih minggu ‹ M49 30/11 – 04/12/2026 › dalam satu kotak, tombol "Tambah target" (Manager).
- PAPAN MINGGU (pengganti kotak progres): panel latar --sky, garis --sky-line, sudut 12px.
  - Kiri: angka besar "5/9" (5 warna --active-ink, "/9" pudar) + "target tercapai"; bilah tersegmen (1 segmen per target, tercapai hijau, sisanya --sky-line); 3 baris: "12/19 tugas untuk target sudah oke", "2 kendala aktif" (merah), "2 hari kerja tersisa"; tautan "n tugas open di luar target".
  - Kanan: 6 kolom Sen, Sel, Rab, Kam, Jum, Belum. Tiap target yang tercapai ditaruh sebagai keping kecil hijau (latar/teks Tercapai) di kolom hari tanggal tercapainya (dievaluasi_pada). Kolom "Belum" berisi target yang belum tercapai sebagai keping garis putus-putus. Kolom hari biasa latar --card garis --sky-line sudut 8px.
  - KOLOM HARI INI: latar sama dengan hari lain, garis 2px --accent (box-shadow inset 0 0 0 1px + border 1px), teks hari --active-ink, dan TERANGKAT: transform translateY(-6px) scale(1.06), z-index 2, bayangan terang 0 14px 28px rgba(0,114,181,.26), 0 3px 6px rgba(0,114,181,.16); gelap 0 16px 32px rgba(0,0,0,.6), 0 3px 8px rgba(0,0,0,.45). Hormati prefers-reduced-motion (tanpa transisi).
- Per portofolio: kotak warna portofolio + nama (h2) + badge "3/5 tercapai" (latar --seg).
- Kartu target (latar --card, garis --line, sudut 10px):
  - Baris 1: label status (Berjalan / Tercapai dd/mm) + sasaran (17px 600).
  - Baris 2 (13px --ink2): kode dalam kotak bergaris, program, avatar+nama PIC, "◆ Milestone", label "Dibawa 1×" (warna Dibawa).
  - Baris 3 (target belum tercapai saja): "Selesai bila …".
  - Kanan (belum tercapai): "x/y tugas oke" + "n kendala" merah + bilah progres tipis 6px; tombol "Tandai tercapai" (Manager; latar hijau sangat muda, teks/garis hijau).
  - Tabel tugas (belum tercapai saja): Kode · Tugas · PIC (avatar) · Deadline (+ "lewat n hari" merah di baris bawah) · Status (label berwarna). Bendera kendala + teks kendala merah di bawah judul. Hover baris --soft. Di bawah tabel: tombol teks "+ Tambah tugas".
  - TARGET YANG SUDAH TERCAPAI DIRINGKAS satu baris (tanpa tabel, tanpa "Selesai bila"): label "Tercapai dd/mm", sasaran, kode, program, PIC, lalu di kanan "Otomatis, semua tugas oke" / "Ditandai Manager", tombol teks "Lihat tugas" (membuka tabelnya) dan "Batalkan" (Manager). Ini mengubah spec target §5a ("tabel tugas selalu tampil"); catat di Keputusan.
- Portofolio tanpa target: satu kotak garis putus-putus di paling bawah dengan ikon info: "Belum ada target minggu ini untuk A, B, dan C."

## 6. Portofolio › Peta target
- Baris program dikelompokkan per portofolio (kotak warna + nama + "n program"); kolom minggu (default 8 minggu: 3 lalu, ini, 4 depan). Kepala kolom minggu ini: latar --card, teks --active-ink, garis 2px --accent + bayangan ringan; sel di kolom itu latar --sky sangat muda (terang #F0F8FE, gelap #13202B).
- Sel HANYA berisi warna + nama target (+ ◆ untuk milestone di kanan). Tanpa teks status.
- Warna sel (isi / teks), sama di kedua tema kecuali disebut:
  - Tercapai #1A7A43 / putih
  - Dibawa #F2A516 / #2B1A00
  - Tidak tercapai #C0362A / putih
  - Berjalan #0072B5 / putih
  - Perlu keputusan: terang #3E4A55 garis 2px #1A2530, gelap #5E7183 garis 2px #C3D1DC / putih
  - Rencana: terang putih, gelap transparan; garis 2px putus-putus (terang #8FA3B3, gelap #6F8394); teks --ink3
  - Gelap: garis sel 1px sedikit lebih terang dari isinya (tercapai #2E9E5B, tidak #E0503F, berjalan #2A92D4).
- Keterangan warna satu baris di atas peta. Rentang: segmen 8 minggu · Kuartal ini · 6 bulan. Klik sel → rincian target.

## 7. Tugas (Kanban) dan Kotak masuk
- Kanban: 4 kolom (Belum dimulai, On progress, Menunggu review, Selesai) berlatar --col sudut 10px; kepala kolom: kotak warna kecil, nama, badge jumlah, keterangan kecil di kanan ("dinilai Manager", rentang tanggal untuk Selesai).
- Kartu (latar --raised, garis --line, sudut 8px): kode + label target (warna Berjalan) + "Prioritas" (latar --ink, teks putih) di kanan; judul 600 dengan bendera bila kendala; teks kendala dalam kotak merah muda; baris bawah avatar+PIC dan ikon jam+deadline (merah bila lewat). Garis kartu bila kendala/lewat: terang #F0B3A8, gelap #7A3329.
- Bar filter (Target, PIC, Dari, Sampai, centang "Kendala dan lewat deadline paling atas") dalam satu panel --card.
- Kotak masuk: panel "Perlu keputusan Anda" + badge jumlah; tiap butir: ikon jenis dalam kotak 38px berwarna (Arahan VP ungu, Review tugas amber, Pengalihan PIC biru), label jenis + waktu, judul, keterangan, kotak catatan hasil (--soft) dengan "Buka bukti"; tombol sekunder (Belum oke/Tolak/Catat saja) dan utama (Sudah oke/Setujui/Jadikan tugas) di kanan. Panel "Info" dengan titik warna, waktu di kanan, tombol tutup ×. Kolom kanan: "Agenda hari ini" (jam dalam kotak; agenda terdekat latar --active-bg) dan "Deadline sampai Jumat".

## 8. Agenda
- Tab segmen: Jadwal · Bulan · Hari ("Minggu" diganti "Jadwal").
- JADWAL: kolom PALING KIRI = HARI INI. Hari yang sudah lewat tidak tampil. Tombol ‹ › menggeser SATU HARI (‹ untuk melihat hari sebelumnya). Label rentang di tengah: "Kam 03/12 s.d. Sel 08/12/2026". Tombol "Ke hari ini" aktif hanya bila sudah digeser.
- Tampil 4 hari kerja; kolom membagi rata ruang (minmax(0,1fr)), TANPA scroll samping. Sabtu–Minggu yang kosong dirapatkan menjadi satu strip tipis 36px bergaris putus-putus dengan teks vertikal "Sab–Min 05–06/12, kosong"; bila ada agenda di akhir pekan, harinya tampil sebagai kolom biasa.
- Kolom hari: latar --col, sudut 10px. Kolom hari ini: HANYA garis 2px --accent, TANPA diperbesar dan tanpa bayangan.
- Kartu agenda (latar --raised, garis --line, sudut 8px): jam (600, --active-ink), judul 600, "tempat, n orang tim", label bentuk rapat + label status ruangan. Kartu yang dipilih: garis 2px --action + bayangan ringan.
- Panel rincian di kanan (lebar ±320px): berganti saat kartu diklik, tanpa pindah halaman. Saat dibuka pertama kali menampilkan agenda terdekat dari jam sekarang. Isi: label bentuk + status ruangan, judul, Waktu, Lokasi, Konsumsi, Mitra, "Yang hadir dari tim" (avatar + nama), kotak tautan bahan, tombol sesuai peran (admin layanan: Tandai siap, Ubah jadwal; pembuat: Batalkan; semua: Salin undangan, Buka tautan rapat).
- Centang "Hanya agenda yang saya hadiri" (AG.mine yang sudah ada).
- HP: panel rincian menjadi lembar dari bawah saat kartu diketuk.

## 9. HP (390px)
- Bilah atas: tombol ☰, judul menu, tautan Kotak masuk + badge.
- Papan minggu: angka 5/9, 6 kolom hari ringkas (keping berupa bilah kecil), kolom hari ini terangkat translateY(-3px) scale(1.1).
- Tabel tugas menjadi baris bertumpuk (judul; PIC · deadline · status).

## 10. Urutan pengerjaan (satu sesi per langkah, satu PR per sesi)
1. Token warna kedua tema (§1), huruf (§2), sudut, fokus, tema bawaan terang di tema.js, ikon bendera SVG, komponen bersama (§3), SEKALIGUS kerangka: sidebar dan bilah atas (§4) + migrasi baru kolom portofolio.warna. Acuan: sidebar dan bilah atas di semua gambar desktop.
2. Portofolio › Minggu ini (§5) dan Peta target (§6). Acuan: portofolio-minggu-ini, portofolio-peta-target.
3. Tugas Kanban + Kotak masuk (§7). Acuan: tugas-kanban, kotak-masuk.
4. Agenda (§8). Acuan: agenda-jadwal.
5. HP 390 px semua menu (§9), perapian style.css (hapus aturan lama yang tidak terpakai), i18n EN untuk teks baru, Panduan. Acuan: hp-minggu-ini + gambar 390 px.

## 11. Aturan untuk setiap langkah
- Ikuti CLAUDE.md (Prettier, urutan file js/, daftar file wajib di deploy.yml, tidak ada data di kode).
- Semua uji lama lulus. Lampirkan tangkapan layar terang dan gelap, lebar 1440 px dan 390 px, untuk menu yang diubah, BERDAMPINGAN dengan gambar mockup yang sama, dan sebutkan di PR bagian yang masih berbeda.
- Teks antarmuka baru juga ditambahkan ke i18n.js (EN).
- Catat keputusan di CLAUDE.md, termasuk: tema bawaan terang (menggantikan catatan "dashboard selalu tema gelap"), target tercapai diringkas, tab Agenda "Jadwal" mulai dari hari ini.
