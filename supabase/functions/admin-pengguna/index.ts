// Dashboard SPB · Edge Function "admin-pengguna"
// Membuat akun, mereset password, dan mengaktifkan/menonaktifkan pengguna.
// Pengguna login dengan USERNAME + password. Supabase Auth tetap mewajibkan alamat email, jadi setiap akun
// diberi alamat internal otomatis: <username>@<domain>. Domain diambil dari secret AUTH_EMAIL_DOMAIN bila diisi,
// atau dari domain email Super Admin yang membuat akun. Alamat ini tidak dipakai untuk mengirim email apa pun.
// Catatan: Supabase menolak domain uji (example.com, .invalid, .test), jadi pakai domain sungguhan, mis. plnepi.co.id.
// Hanya bisa dipanggil oleh Super Admin aktif. Password sementara dibuat di server dan
// dikembalikan SATU KALI ke pemanggil untuk disampaikan lewat jalur pribadi.
//
// Deploy: Supabase Dashboard → Edge Functions → Deploy a new function → Via Editor,
//         nama "admin-pengguna", tempel file ini, Deploy. (Atau: supabase functions deploy admin-pengguna)
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const PERAN = ["superadmin", "admin", "anggota", "pimpinan", "viewer"];
const HURUF = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
function passwordSementara(n = 12): string {
  const b = crypto.getRandomValues(new Uint8Array(n));
  let s = [...b].map((x) => HURUF[x % HURUF.length]).join("");
  if (!/[0-9]/.test(s)) s = s.slice(0, -1) + "7";
  if (!/[A-Za-z]/.test(s)) s = "K" + s.slice(1);
  return s;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Metode tidak didukung" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });

  // 1) pastikan pemanggil adalah Super Admin aktif
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return json({ error: "Belum login" }, 401);
  const { data: who, error: whoErr } = await admin.auth.getUser(token);
  if (whoErr || !who?.user) return json({ error: "Sesi tidak valid, silakan login ulang" }, 401);
  const { data: saya } = await admin.from("pengguna").select("id,peran,aktif,nama").eq("id", who.user.id).single();
  if (!saya || !saya.aktif || saya.peran !== "superadmin") return json({ error: "Hanya Super Admin" }, 403);

  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return json({ error: "Format permintaan salah" }, 400); }
  const aksi = String(b.aksi || "");
  const log = (aksiLog: string, judul: string) =>
    admin.from("log_aktivitas").insert({ pengguna_id: saya.id, aksi: aksiLog, judul, sumber: "sistem" });

  // 2) buat akun
  if (aksi === "buat") {
    const username = String(b.username || "").trim().toLowerCase();
    const nama = String(b.nama || "").trim();
    const peran = String(b.peran || "anggota");
    const grup = Array.isArray(b.grup) ? b.grup.map(String) : [];
    if (!/^[a-z0-9._-]{3,40}$/.test(username) || !/^[a-z0-9]/.test(username)) return json({ error: "Username 3–40 karakter: huruf kecil, angka, titik, garis bawah, atau strip; diawali huruf/angka" }, 400);
    if (!nama) return json({ error: "Nama wajib diisi" }, 400);
    if (!PERAN.includes(peran)) return json({ error: "Role tidak dikenal" }, 400);
    const domain = (Deno.env.get("AUTH_EMAIL_DOMAIN") || String(who.user.email || "").split("@")[1] || "").toLowerCase();
    if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(domain)) return json({ error: "Domain alamat internal belum diatur. Isi secret AUTH_EMAIL_DOMAIN di Supabase (mis. plnepi.co.id)." }, 500);
    const email = `${username}@${domain}`;
    const { data: ada } = await admin.from("pengguna").select("id").eq("username", username).maybeSingle();
    if (ada) return json({ error: "Username sudah dipakai" }, 409);

    const temp = passwordSementara();
    const { data: dibuat, error: e1 } = await admin.auth.admin.createUser({
      email, password: temp, email_confirm: true, user_metadata: { username, nama },
    });
    if (e1 || !dibuat?.user) {
      const m = e1?.message || "tidak diketahui";
      if (/already|registered|exists/i.test(m)) return json({ error: "Username sudah pernah dipakai (termasuk akun yang dinonaktifkan)" }, 409);
      if (/invalid/i.test(m)) return json({ error: `Supabase menolak alamat internal ${email}. Atur secret AUTH_EMAIL_DOMAIN ke domain sungguhan, mis. plnepi.co.id.` }, 400);
      return json({ error: "Gagal membuat akun: " + m }, 400);
    }
    const id = dibuat.user.id;
    const { error: e2 } = await admin.from("pengguna").update({
      username, nama, email,
      jabatan: String(b.jabatan || ""),
      peran,
      penerima_eskalasi: peran === "superadmin" && !!b.penerima_eskalasi,
      layanan: !!b.layanan,
      aktif: true,
      wajib_ganti_password: true,
    }).eq("id", id);
    if (e2) { await admin.auth.admin.deleteUser(id); return json({ error: "Gagal menyimpan profil: " + e2.message }, 400); }
    if (grup.length && (peran === "admin" || peran === "anggota")) {
      await admin.from("pengguna_portofolio").insert(grup.map((g) => ({ pengguna_id: id, portofolio_id: g })));
    }
    await log("menambah pengguna", nama);
    return json({ id, username, password_sementara: temp });
  }

  // 3) reset password
  if (aksi === "reset_password") {
    const id = String(b.id || "");
    const { data: u } = await admin.from("pengguna").select("id,nama").eq("id", id).single();
    if (!u) return json({ error: "Pengguna tidak ditemukan" }, 404);
    const temp = passwordSementara();
    const { error } = await admin.auth.admin.updateUserById(id, { password: temp });
    if (error) return json({ error: "Gagal mereset: " + error.message }, 400);
    await admin.from("pengguna").update({ wajib_ganti_password: true }).eq("id", id);
    await log("mereset password", u.nama);
    return json({ id, password_sementara: temp });
  }

  // 4) aktif / nonaktif (akun nonaktif juga diblokir di sisi login)
  if (aksi === "set_aktif") {
    const id = String(b.id || "");
    const aktif = !!b.aktif;
    if (id === saya.id && !aktif) return json({ error: "Tidak bisa menonaktifkan akun sendiri" }, 400);
    const { data: u } = await admin.from("pengguna").select("id,nama,peran").eq("id", id).single();
    if (!u) return json({ error: "Pengguna tidak ditemukan" }, 404);
    if (!aktif && u.peran === "superadmin") {
      const { count } = await admin.from("pengguna").select("id", { count: "exact", head: true }).eq("peran", "superadmin").eq("aktif", true);
      if ((count || 0) < 2) return json({ error: "Super Admin terakhir tidak bisa dinonaktifkan" }, 400);
    }
    const { error } = await admin.auth.admin.updateUserById(id, { ban_duration: aktif ? "none" : "876000h" });
    if (error) return json({ error: "Gagal: " + error.message }, 400);
    await admin.from("pengguna").update({ aktif }).eq("id", id);
    await log(aktif ? "mengaktifkan pengguna" : "menonaktifkan pengguna", u.nama);
    return json({ id, aktif });
  }

  return json({ error: "Aksi tidak dikenal" }, 400);
});
