-- =====================================================================
-- Dashboard SPB · kosongkan portofolio.roadmap (01/12/2026)
-- docs/spec-portofolio-target-mingguan.md §11 langkah 2.
--
-- Angka roadmap (dari foto slide) bukan acuan dan tidak ditampilkan di menu mana pun.
-- Isinya dikosongkan; kolomnya dibiarkan dulu dan di-drop di langkah 4 (urutan: tambah → ubah tampilan → hapus).
-- =====================================================================
update public.portofolio set roadmap = '' where roadmap <> '';
comment on column public.portofolio.roadmap is 'TIDAK DIPAKAI (01/12/2026): angka roadmap bukan acuan, tidak ditampilkan. Di-drop di langkah 4.';
