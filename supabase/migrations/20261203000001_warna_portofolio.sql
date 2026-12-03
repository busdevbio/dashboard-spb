-- Tampilan baru langkah 1 (docs/spec-tampilan-baru.md §1): warna penanda portofolio.
-- Kolom portofolio.warna sudah ada sejak skema awal; migrasi ini mengisi 7 warna baru (sama di kedua tema)
-- berdasarkan kode portofolio, dan menambah kolom warna_gelap untuk warna yang perlu dibedakan di tema gelap
-- (Bio-Charcoal: #3D3A36 terang, #8C8780 gelap). warna_gelap null = pakai warna yang sama.
-- Warna tetap data, bukan kode: bisa diubah Manager di Pengaturan › Portofolio & program.

alter table public.portofolio
  add column if not exists warna_gelap text check (warna_gelap is null or warna_gelap ~ '^#[0-9a-fA-F]{6}$');

update public.portofolio p set warna = w.warna, warna_gelap = w.gelap
from (values
  ('1', '#1a7a43', null),       -- Biomassa
  ('2', '#3d3a36', '#8c8780'),  -- Bio-Charcoal
  ('3', '#8a6a2e', null),       -- Waste Management
  ('4', '#0e8a8a', null),       -- Biogas / BioCNG
  ('5', '#c46a10', null),       -- De-dieselization
  ('6', '#2f6fdb', null),       -- Bio-Hydrogen / Green Ammonia
  ('7', '#6b7570', null)        -- Pendukung
) as w(kode, warna, gelap)
where p.kode = w.kode and not p.arsip;
