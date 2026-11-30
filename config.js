// Dashboard SPB · koneksi ke Supabase
// Isi dari Supabase Dashboard → Project Settings → API (Data API):
//   url = Project URL, key = publishable key (sb_publishable_…) atau anon public key.
// Kunci ini memang dirancang untuk dipakai di browser dan aman ditaruh di repo publik:
// semua akses data dibatasi aturan RLS di database. JANGAN taruh service_role / secret key di sini.
window.SPB_CONFIG = {
  url: 'https://GANTI-ID-PROYEK.supabase.co',
  key: 'GANTI-DENGAN-PUBLISHABLE-KEY',
};
