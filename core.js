/* Inti bersama: aturan, perhitungan, dan pembantu tampilan. Data disimpan di Supabase (db.js). */
const $ = (id) => document.getElementById(id);
const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const today = () => new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10);
const addDays = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const dd = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5);
// DD/MM/YY (label Tercapai di Portofolio)
const dmyy = (d) => (d && d.length >= 10 ? d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(2, 4) : '');
const dmy = (d) => (d && d.length >= 10 ? d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4) : '');
const wib = (t) => {
  try {
    return t
      ? new Date(t).toLocaleString('id-ID', {
          timeZone: 'Asia/Jakarta',
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      : '';
  } catch (e) {
    return '';
  }
};
const uid = () =>
  crypto.randomUUID
    ? crypto.randomUUID()
    : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) =>
        (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16),
      );
const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const SRC = [
  ['direksi', 'Direksi'],
  ['vp', 'VP'],
  ['rakor', 'Rapat / rakor'],
  ['audit', 'Audit / BPK'],
  ['internal', 'Internal tim'],
];
const ROLES = [
  ['superadmin', 'Super Admin'],
  ['admin', 'Admin Grup'],
  ['anggota', 'Anggota tim'],
  ['pimpinan', 'Pimpinan (lihat + arahan)'],
  ['viewer', 'Viewer'],
];
// warna penanda portofolio (spec tampilan §1): [warna, nama, warna di tema gelap bila berbeda]
const COLORS = [
  ['#1a7a43', 'Hijau'],
  ['#3d3a36', 'Arang', '#8c8780'],
  ['#8a6a2e', 'Cokelat'],
  ['#0e8a8a', 'Toska'],
  ['#c46a10', 'Oranye'],
  ['#2f6fdb', 'Biru'],
  ['#6b7570', 'Abu-abu'],
];
const roleName = (k) => (ROLES.find((r) => r[0] === k) || ROLES[2])[1];
const srcName = (k) => (SRC.find((s) => s[0] === k) || SRC[4])[1];
let S = null,
  me = null,
  view = 'ringkasan',
  scope = '',
  forced = false,
  fails = 0,
  lockUntil = 0,
  nF = 'belum';
// tgt: '' semua · 'mi' target minggu ini · 'none' tanpa target · id target; kel: Daftar dikelompokkan per target
let TF = {
  q: '',
  pic: '',
  prog: '',
  tgt: '',
  ken: '',
  kel: false,
  mine: false,
  pri: false,
  atas: true,
  lain: false,
  layout: 'papan',
};
let TL = { done: false, col: new Set(), first: true },
  TLC = null,
  drag = null;

// ---- kata sandi: diperiksa Supabase Auth di server; di sini hanya aturan minimum ----
const pwOk = (p) => p.length >= 8 && /[A-Za-z]/.test(p) && /[0-9]/.test(p);

// ---- penyimpanan: Supabase (lihat db.js). save() mengirim perubahan ke server. ----
function save() {
  if (window.DB) DB.save();
}

// ---- pembantu ----
const gById = (id) => S.groups.find((g) => g.id === id);
const uById = (id) => S.users.find((u) => u.id === id);
const tById = (id) => S.tasks.find((t) => t.id === id);
const uName = (id) => {
  const u = uById(id);
  return u ? u.nama : 'Belum ditentukan';
};
// baris jejak di form activity: "Dibuat oleh X · waktu", ditambah "diubah terakhir oleh Y · waktu" hanya bila
// activity pernah diubah sesudah dibuat (waktu berbeda pada tingkat menit)
const jejakUbah = (t) => {
  const a = 'Dibuat' + (uById(t.dibuatOleh) ? ' oleh ' + uName(t.dibuatOleh) : '') + ' · ' + wib(t.dibuatPada);
  if (!t.diubahPada || wib(t.diubahPada) === wib(t.dibuatPada)) return a;
  return (
    a + ' — diubah terakhir' + (uById(t.diubahOleh) ? ' oleh ' + uName(t.diubahOleh) : '') + ' · ' + wib(t.diubahPada)
  );
};
// nama pendek (kartu target, tabel tugas): nama depan; + inisial kata kedua bila nama depan dipakai pengguna lain
const uPendek = (id) => {
  const u = uById(id);
  if (!u) return 'Belum ditentukan';
  const w = String(u.nama || '').split(/\s+/),
    sama = S.users.some((x) => x.id !== id && String(x.nama || '').split(/\s+/)[0] === w[0]);
  return sama && w[1] ? w[0] + ' ' + w[1][0] + '.' : w[0];
};
const ini = (id) => {
  const u = uById(id);
  return u
    ? u.nama
        .split(/\s+/)
        .filter((w) => /^[A-Za-z]/.test(w))
        .slice(0, 2)
        .map((w) => w[0])
        .join('')
        .toUpperCase()
    : '–';
};
// ---- tampilan bersama (spec tampilan §1, §3) ----
// avatar inisial: 2 huruf dari nama (satu kata → 2 huruf pertama); warna dari urutan id pengguna:
// av1 biru · av2 hijau · av3 amber · av4 ungu · av5 abu (gaya di style.css, kedua tema)
const inisial2 = (nama) => {
  const w = String(nama || '')
    .split(/\s+/)
    .filter((x) => /^[A-Za-z]/.test(x));
  return (w.length > 1 ? w[0][0] + w[1][0] : (w[0] || '–').slice(0, 2)).toUpperCase();
};
const avWarna = (id) => {
  const i = S.users
    .map((u) => u.id)
    .sort()
    .indexOf(id);
  return 'av' + ((Math.max(0, i) % 5) + 1);
};
const avatar = (id, kelas = '') =>
  `<span class="av ${avWarna(id)}${kelas ? ' ' + kelas : ''}" aria-hidden="true">${esc(inisial2(uById(id)?.nama))}</span>`;
// ikon SVG garis 1,8 px (bukan emoji). d = isi atribut path
const IKON = {
  kotak: 'M3 13h5l2 3h4l2-3h5M5.5 5h13L21 13v6H3v-6z',
  tugas: 'M4 4h4v16H4zM10 4h4v10h-4zM16 4h4v7h-4z',
  agenda: 'M4 6h16v14H4zM4 10h16M9 3v5M15 3v5',
  portofolio: 'M4 20V11M10 20V5M16 20v-6M21 20H3',
  atur: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1',
  bulan: 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z',
  matahari:
    'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  keluar: 'M9 5h10v10M19 5 6 18',
  tambah: 'M12 5v14M5 12h14',
  menu: 'M4 7h16M4 12h16M4 17h16',
  tutup: 'M6 6l12 12M18 6 6 18',
  kiri: 'm15 6-6 6 6 6',
  kanan: 'm9 6 6 6-6 6',
  ubah: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
  info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8v5M12 16v.5',
  saring: 'M4 6h16M7 12h10M10 18h4',
  dok: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5',
  jam: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 7.5V12l3 2',
  arahan: 'M4 12h3l9-6v12l-9-6M7 12v6h3',
  cek: 'M5 12l4 4 10-10',
  alih: 'M4 8h13l-3-3M20 16H7l3 3',
  pesan: 'M4 5h16v11H9l-5 4z',
  ruang: 'M4 20V6l8-3 8 3v14M9 20v-5h6v5',
  mitra:
    'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14.5c1.8.8 3 2.9 3 5.5',
  lokasi: 'M12 21s-6-5.6-6-11a6 6 0 0 1 12 0c0 5.4-6 11-6 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
};
const ikon = (n, kelas = '') =>
  `<svg class="ico${kelas ? ' ' + kelas : ''}" viewBox="0 0 24 24" aria-hidden="true"><path d="${IKON[n]}"/></svg>`;
// bendera kendala (pengganti emoji 🚩): merah, dengan label untuk pembaca layar
const bendera = (label = 'Kendala') =>
  `<svg class="flag" role="img" aria-label="${esc(label)}" viewBox="0 0 24 24" fill="currentColor"><path d="M5 2h2v20H5zM8 3h11l-2.5 4.5L19 12H8z"/></svg>`;

const tops = () => S.groups.filter((g) => !g.parent && !g.arsip).sort((a, b) => a.urut - b.urut);
// urutan program: kolom urut (diatur Manager di Pengaturan › Portofolio & tema), lalu kode
const subs = (p) =>
  S.groups
    .filter((g) => g.parent === p && !g.arsip)
    .sort(
      (a, b) =>
        (a.urut || 0) - (b.urut || 0) || (a.kode || '').localeCompare(b.kode || '', undefined, { numeric: true }),
    );
const topId = (id) => {
  const g = gById(id);
  return g ? g.parent || g.id : '';
};
// warna portofolio sesuai tema aktif (warna_gelap bila ada dan tema gelap)
const warnaPf = (g) =>
  !g ? '#6b7570' : window.temaAktif && temaAktif() === 'gelap' && g.warnaGelap ? g.warnaGelap : g.warna;
const colorOf = (id) => warnaPf(gById(topId(id)));
const tcode = (t) => {
  const s = gById(t.subgrup);
  return (s ? s.kode : '?') + '-' + (t.no || 0);
};
const gLabel = (g) => (g.kode ? g.kode + ' ' : '') + g.nama;
// label project di dropdown: kode + nama portofolio + nama project, mis. "7.1 Pendukung · Kajian"
const projLabel = (s) => {
  const p = s && s.parent ? gById(s.parent) : null;
  return p ? (s.kode ? s.kode + ' ' : '') + p.nama + ' · ' + s.nama : gLabel(s);
};
const inScope = (t) => !scope || t.subgrup === scope || topId(t.subgrup) === scope;
// tugas terbuka: memakai kolom keadaan (open/closed); data tanpa keadaan memakai status lama
const isOpen = (t) => t.keadaan !== 'closed';
const isLate = (t) => isOpen(t) && !!t.tenggat && t.tenggat < today();
const isSoon = (t) => isOpen(t) && !!t.tenggat && t.tenggat >= today() && t.tenggat <= addDays(today(), 7);
// ---- penyederhanaan tugas (spec 01/12/2026): 4 kolom Kanban diturunkan dari data ----
const KOL = [
  ['belum_dimulai', 'Belum dimulai'],
  ['on_progress', 'On progress'],
  ['menunggu_review', 'Menunggu review'],
  ['selesai', 'Selesai'],
];
const kolomOf = (t) =>
  isOpen(t)
    ? t.mulai && t.mulai > today()
      ? 'belum_dimulai'
      : 'on_progress'
    : t.review === 'menunggu'
      ? 'menunggu_review'
      : 'selesai';
const kolName = (k) => (KOL.find((x) => x[0] === k) || KOL[1])[1];
const adaKendala = (t) => isOpen(t) && !!t.terhambatSejak && !!String(t.alasan || '').trim();
const hasilName = (h) => (h === 'tidak_bisa' ? 'Tidak dapat diselesaikan' : 'Selesai');
// semua tugas (open dan closed) ada di S.tasks
const semuaT = () => S.tasks;
const tAny = (id) => S.tasks.find((t) => t.id === id);
// selesai = ditutup dan sudah dinilai oke Manager (spec §10)
const selesaiOk = (t) => !isOpen(t) && t.review === 'ok';
// tanggal (WIB) dari cap waktu ISO
const tglWIB = (ts) => (ts ? new Date(Date.parse(ts) + 7 * 36e5).toISOString().slice(0, 10) : '');
const tglTutup = (t) => tglWIB(t.ditutupPada);
const workers = () => S.users.filter((u) => u.aktif && u.role !== 'viewer' && u.role !== 'pimpinan');
const staff = (u) => u.role !== 'viewer' && u.role !== 'pimpinan';
// tebak program dari judul (tanpa tag): kata judul dicocokkan dengan nama/deskripsi program
// dan judul tugas lama di tiap program
const KATA0 = new Set(
  'yang dan untuk dari dengan pada dalam atau oleh akan sudah belum serta para tahun bulan minggu hari baru lama data buat siapkan susun kirim cek ke di se ini itu per'.split(
    ' ',
  ),
);
const kataOf = (s) =>
  String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9]+/)
    .filter((w) => (w.length >= 4 || /^[a-z]{2,3}$/.test(w)) && !KATA0.has(w))
    .map((w) => w.slice(0, 6));
function guessProg(txt, ok) {
  const w = [...new Set(kataOf(txt))];
  if (!w.length) return '';
  const L = S.groups.filter((x) => x.parent && !x.arsip && (!ok || ok(x)));
  let best = '',
    bs = 0;
  L.forEach((x) => {
    const pk = new Set(kataOf(x.nama + ' ' + x.deskripsi));
    let sc = 0;
    w.forEach((k) => {
      if (pk.has(k)) sc += 3;
    });
    const tk = {};
    semuaT()
      .filter((t) => t.subgrup === x.id)
      .forEach((t) => new Set(kataOf(t.judul)).forEach((k) => (tk[k] = (tk[k] || 0) + 1)));
    w.forEach((k) => {
      sc += Math.min(2, (tk[k] || 0) * 0.5);
    });
    if (sc > 0 && me && (me.grup || []).includes(x.parent)) sc += 0.5;
    if (sc > bs) {
      bs = sc;
      best = x.id;
    }
  });
  return best;
}
const layananUsers = () => {
  const a = S.users.filter((u) => u.aktif && u.layanan);
  return a.length ? a : S.users.filter((u) => u.aktif && u.role === 'superadmin');
};
const isAsg = (t) => !!t.ditugaskanOleh && t.ditugaskanOleh !== t.pic;
const lateDays = (t) => (isLate(t) ? dd(t.tenggat, today()) : 0);
// Manager = Super Admin penerima eskalasi (sama dengan is_manager() di server; tanpa cadangan)
const mgrRecv = () => !!me && me.role === 'superadmin' && !!me.eskalasi;
// ---- dua Manager & tim asal (docs/spec-dua-manager-tim.md §2) ----
// Manager = Super Admin aktif penerima eskalasi (bisa lebih dari satu); hak akses Manager tetap global.
// Fungsi di bawah hanya menentukan SIAPA yang melihat butir Kotak masuk (dan nanti notifikasi bot WA).
const isMgrId = (id) => {
  const u = uById(id);
  return !!u && u.aktif && u.role === 'superadmin' && !!u.eskalasi;
};
const managers = () => S.users.filter((u) => isMgrId(u.id));
const timOf = (id) => uById(id)?.tim || '';
const timName = (k) => ((S.tim || []).find((x) => x.id === k) || {}).nama || '';
// Manager tim asal pengguna; pengguna tanpa tim (atau tim tanpa Manager aktif) → SEMUA Manager
const mgrTim = (id) => {
  const k = timOf(id),
    M = managers(),
    x = k ? M.filter((m) => m.tim === k) : [];
  return (x.length ? x : M).map((m) => m.id);
};
// Manager tim asal saja (tanpa cadangan semua Manager): penerima info penugasan lintas tim
const mgrTimKetat = (id) => {
  const k = timOf(id);
  return k
    ? managers()
        .filter((m) => m.tim === k)
        .map((m) => m.id)
    : [];
};
// penerima butir per jenis (spec §2):
//  review   → Manager pemberi activity; inisiatif sendiri / dari VP / pemberi bukan Manager → Manager tim asal PIC
//            (VP tidak dapat menilai di server: activity dari VP dinilai Manager, spec penyederhanaan A6)
//  eskalasi → Manager tim asal PIC (tembusan: lihat tembusanEsk)
//  pic      → pengalihan PIC: Manager pemberi activity + Manager tim asal PIC
//  lintas   → info penugasan lintas tim: Manager tim asal PIC selain pemberi (hanya bila PIC punya tim)
function mgrTujuan(t, jenis) {
  const pb = t.ditugaskanOleh || t.dibuatOleh,
    pbMgr = isMgrId(pb) ? [pb] : [];
  if (jenis === 'review') return pbMgr.length ? pbMgr : mgrTim(t.pic);
  if (jenis === 'eskalasi') return mgrTim(t.pic);
  if (jenis === 'pic') return [...new Set([...pbMgr, ...mgrTim(t.pic)])];
  if (jenis === 'lintas')
    return isMgrId(t.ditugaskanOleh) && t.ditugaskanOleh !== t.pic
      ? mgrTimKetat(t.pic).filter((m) => m !== t.ditugaskanOleh)
      : [];
  return [];
}
// tembusan eskalasi: Manager pemberi activity bila bukan penerima eskalasi
const tembusanEsk = (t) => {
  const pb = t.ditugaskanOleh || t.dibuatOleh;
  return isMgrId(pb) && !mgrTujuan(t, 'eskalasi').includes(pb) ? pb : '';
};
// Manager yang dituju untuk keputusan target: Manager penanggung jawab; bila sudah bukan Manager → semua Manager
const mgrTarget = (g) => (isMgrId(g.manager) ? [g.manager] : managers().map((m) => m.id));
// ---- saringan tim (spec dua-manager-tim §3; sesi 3) — hanya di tampilan, RLS tidak berubah ----
// tiga saringan terpisah: pf = tab Portofolio (dasar: tim Manager penanggung jawab target), act = tab Activity
// (dasar: tim asal PIC), rs = Ringkasan eksekutif (target: tim Manager penanggung jawab; activity: tim asal PIC).
// '' = Semua. Sidebar TIDAK ikut saringan. Pilihan disimpan per browser per pengguna (localStorage spbSaringTim).
// anggota (dan Admin Grup) di tab Activity hanya melihat activity dengan PIC dirinya sendiri, tanpa saringan
const aktSendiri = () => !!me && (me.role === 'anggota' || me.role === 'admin');
const timAda = (k) => (S.tim || []).some((x) => x.id === k);
function timSaring(k) {
  let o = {};
  try {
    o = (JSON.parse(localStorage.getItem('spbSaringTim') || '{}') || {})[me.id] || {};
  } catch (e) {}
  if (k in o) return timAda(o[k]) ? o[k] : '';
  // bawaan: Activity untuk Manager = tim Manager itu; selain itu Semua
  return k === 'act' && mgrRecv() && timAda(me.tim) ? me.tim : '';
}
function setTimSaring(k, v) {
  try {
    const a = JSON.parse(localStorage.getItem('spbSaringTim') || '{}') || {};
    a[me.id] = { ...(a[me.id] || {}), [k]: v };
    localStorage.setItem('spbSaringTim', JSON.stringify(a));
  } catch (e) {}
}
// target masuk saringan tim k (tim Manager penanggung jawab); activity masuk saringan tim k (tim asal PIC)
const tgTim = (x, k) => !k || timOf(x.manager) === k;
const tTim = (t, k) => !k || timOf(t.pic) === k;
// activity milik tim k di tab Portofolio: ikut tim Manager penanggung jawab targetnya; tanpa target → tim asal PIC
const tPfTim = (t, k) => {
  if (!k) return true;
  const x = t.target && tgById(t.target);
  return x ? tgTim(x, k) : tTim(t, k);
};
// segmented control Semua / Renstra / Pengbis (komponen .seg); data-tim = nilai, data-tk = saringan (pf/act/rs)
const segTim = (k, sel) =>
  (S.tim || []).length
    ? `<span class="seg segtim" role="group" aria-label="Saring tim">${[
        ['', 'Semua'],
        ...S.tim.map((x) => [x.id, x.nama]),
      ]
        .map(
          ([v, l]) =>
            `<button type="button" data-tk="${k}" data-tim="${esc(v)}" aria-pressed="${sel === v}">${esc(l)}</button>`,
        )
        .join('')}</span>`
    : '';
const base = (t) => t.baseline || t.tenggat;
const shift = (t) => (t.baseline && t.tenggat && t.baseline !== t.tenggat ? dd(t.baseline, t.tenggat) : 0);
const wdays = (a, b) => {
  let n = 0,
    x = a;
  if (!a || !b) return 0;
  while (x < b) {
    x = addDays(x, 1);
    const w = new Date(x + 'T00:00:00Z').getUTCDay();
    if (w && w < 6) n++;
  }
  return n;
};
const mine = (id) => (me.grup || []).includes(topId(id));
const can = {
  users: () => me.role === 'superadmin',
  top: () => me.role === 'superadmin',
  group: (id) => me.role === 'superadmin' || (me.role === 'admin' && mine(id)),
  // Admin & Sekretaris (Super Admin tanpa eskalasi) tidak menambah tugas; tugas administrasi diberikan Manager atau VP
  create: (id) =>
    (me.role === 'superadmin' && mgrRecv()) || me.role === 'pimpinan' || me.role === 'admin' || me.role === 'anggota',
  msg: () => me.role === 'superadmin' || me.role === 'pimpinan',
  // memberi tugas ke orang lain (menetapkan PIC selain diri sendiri): hanya Manager dan VP
  assign: () => me.role === 'pimpinan' || mgrRecv(),
  edit: (t) =>
    me.role === 'superadmin' ||
    (me.role === 'admin' && mine(t.subgrup)) ||
    ((me.role === 'anggota' || me.role === 'admin') && (t.pic === me.id || t.dibuatOleh === me.id)) ||
    (me.role === 'pimpinan' && t.dibuatOleh === me.id),
  tick: (n) =>
    me.role === 'superadmin' ||
    ((me.role === 'admin' || me.role === 'anggota') && mine(n.grup)) ||
    (me.role === 'pimpinan' && n.oleh === me.id),
  arahan: (id) => me.role === 'superadmin' || me.role === 'pimpinan' || me.role === 'admin' || me.role === 'anggota',
  ms: (id) => mgrRecv(),
  // PIC, judul, dan program tugas yang sudah berjalan hanya diubah pemberi tugas atau Super Admin
  pic: (t) => !t || (isOpen(t) && (mgrRecv() || (me.role === 'pimpinan' && t.ditugaskanOleh === me.id))),
  // tutup tugas & isi kendala: yang berhak mengubah tugas, selama tugas masih open
  tutup: (t) => !!t && isOpen(t) && can.edit(t),
  kendala: (t) => !!t && isOpen(t) && can.edit(t),
  // menilai tugas yang ditutup: hanya Manager
  review: () => mgrRecv(),
  // hapus tugas yang sudah ditutup (mis. tugas uji coba): Super Admin, termasuk Manager
  hapus: (t) => !!t && !isOpen(t) && me.role === 'superadmin',
  core: (t) =>
    !t ||
    me.role === 'superadmin' ||
    (t.ditugaskanOleh
      ? t.ditugaskanOleh === me.id
      : t.dibuatOleh === me.id || t.pic === me.id || (me.role === 'admin' && mine(t.subgrup))),
  rebase: () => mgrRecv(),
  decide: () => mgrRecv(),
  delNote: (n) => me.role === 'superadmin' || (me.role === 'admin' && mine(n.grup)) || n.oleh === me.id,
  log: () => me.role === 'superadmin' || me.role === 'admin',
  // target mingguan: buat, ubah, hapus, evaluasi hanya Manager (is_manager() di server)
  target: () => mgrRecv(),
};
const anyCreate = () => S.groups.some((g) => g.parent && !g.arsip && can.create(g.id));
// ---- eskalasi & aktivitas program (spec tanpa RAG §1–§2) ----
// hari kerja sejak cap waktu ISO sampai hari ini (WIB)
const hkSejak = (ts) => (ts ? wdays(tglWIB(ts), today()) : 0);
// eskalasi ke Manager: lewat deadline > 3 hari atau kendala > 5 hari kerja (sama dengan v_tugas.eskalasi)
const isEskalasi = (t) => isOpen(t) && (lateDays(t) > 3 || (adaKendala(t) && hkSejak(t.terhambatSejak) > 5));
// program diam: ada tugas open tanpa aktivitas (dibuat/diubah/ditutup) lebih dari HARI_DIAM hari (nilai uji coba)
const HARI_DIAM = 14;
function aktivitasTerakhir(sid) {
  let a = '';
  S.tasks.forEach((t) => {
    if (t.subgrup !== sid) return;
    [tglWIB(t.dibuatPada), tglWIB(t.diubahPada), tglTutup(t)].forEach((d) => {
      if (d && d > a) a = d;
    });
  });
  return a || null;
}
function isDiam(sid) {
  // N.0 Tanpa project bukan project, tidak pernah "diam"
  if ((gById(sid) || {}).jenis === 'tanpa_project') return false;
  if (!S.tasks.some((t) => t.subgrup === sid && isOpen(t))) return false;
  const a = aktivitasTerakhir(sid);
  return !!a && a < addDays(today(), -HARI_DIAM);
}
// ---- target mingguan (spec target §3): minggu Senin–Minggu WIB, kode 1.2/M49 ----
const senin = (d) => addDays(d, -((new Date(d + 'T00:00:00Z').getUTCDay() + 6) % 7));
const mingguIni = () => senin(today());
const jumatOf = (m) => addDays(m, 4);
// minggu ISO dihitung dari Kamis minggu itu
const isoMg = (m) => {
  const k = addDays(senin(m), 3),
    y = +k.slice(0, 4);
  return { y, w: Math.floor(dd(y + '-01-01', k) / 7) + 1 };
};
// M49, atau M01 2027 bila tahun ISO berbeda dengan tahun ini (sama dengan kode_target di server)
const mgLabel = (m) => {
  const x = isoMg(m);
  return 'M' + String(x.w).padStart(2, '0') + (x.y !== isoMg(today()).y ? ' ' + x.y : '');
};
// 30/11–04/12/2026 (Senin–Jumat)
const mgRentang = (m) => dmy(m).slice(0, 5) + '–' + dmy(jumatOf(m));
const tgById = (id) => (S.targets || []).find((g) => g.id === id);
function kodeTarget(g) {
  if (!g) return '';
  const s = gById(g.prog),
    l = mgLabel(g.minggu),
    sp = l.indexOf(' ');
  return (
    (s ? s.kode : '?') +
    '/' +
    (sp < 0 ? l : l.slice(0, sp)) +
    (g.no > 1 ? '-' + g.no : '') +
    (sp < 0 ? '' : l.slice(sp))
  );
}
// kode target kunci: <kode project>/T<urutan tahap>, mis. 1.2/T3 (sama dengan kode_target_j di server)
const kodeKunci = (g) => ((gById(g.prog) || {}).kode || '?') + '/T' + (g.urutanTahap || '?');
const tahapById = (id) => (S.tahapTpl || []).find((m) => m.id === id);
const STG = [
  ['rencana', 'Rencana'],
  ['berjalan', 'Berjalan'],
  ['perlu_keputusan', 'Perlu keputusan'],
  ['tercapai', 'Tercapai'],
  ['dibawa', 'Dilanjutkan'],
  ['tidak_tercapai', 'Tidak tercapai'],
];
// status target (sama dengan v_target.status): hasil bila sudah tercapai/diputuskan; selain itu rencana / berjalan /
// perlu_keputusan (minggu sudah lewat, belum tercapai)
const statusTarget = (g) => {
  if (g.hasil) return g.hasil;
  const mi = mingguIni();
  return g.minggu > mi ? 'rencana' : g.minggu === mi ? 'berjalan' : 'perlu_keputusan';
};
const stgName = (k) => (STG.find((x) => x[0] === k) || STG[0])[1];
// target yang masih bisa ditautkan ke tugas (sama dengan cek_target_tugas): berjalan/rencana yang belum
// tercapai/diputuskan, atau tercapai otomatis (tugas baru membuka lagi target itu)
const targetBuka = (g) => !!g && g.minggu >= mingguIni() && (!g.hasil || (g.hasil === 'tercapai' && g.otomatis));
// keputusan akhir minggu (bawa / tidak tercapai) mulai Jumat minggu target, hanya untuk target yang belum tercapai
const bisaPutus = (g) => !!g && !g.hasil && today() >= jumatOf(g.minggu);
const tugasTarget = (id) => S.tasks.filter((t) => t.target === id);
// target yang dihitung di semua menu (Portofolio, Ringkasan eksekutif, sidebar, Bahan rakor, laporan, Kotak masuk):
// program dan portofolionya tidak diarsipkan, dan masuk saringan portofolio di bilah atas (scope)
const tgAktif = (x) => {
  const s = gById(x.prog),
    g = s && gById(s.parent);
  return !!s && !s.arsip && !!g && !g.arsip && (!scope || scope === s.id || scope === g.id);
};
const targetMg = (m) => (S.targets || []).filter((x) => x.minggu === m && tgAktif(x));
// angka target satu minggu: y target, tc tercapai, d dibawa, t tidak tercapai, p belum tercapai/diputuskan
function angkaTarget(W) {
  const n = (h) => W.filter((x) => x.hasil === h).length;
  return {
    y: W.length,
    tc: n('tercapai'),
    d: n('dibawa'),
    t: n('tidak_tercapai'),
    p: W.filter((x) => !x.hasil).length,
  };
}
// angka tugas yang sama di sidebar dan papan minggu Portofolio: tugas open dalam scope, kendala, lewat deadline.
// k = saringan tim Portofolio (sidebar tanpa k = semua tim)
function angkaTugas(k) {
  const T = S.tasks.filter((t) => inScope(t) && isOpen(t) && tPfTim(t, k));
  return { open: T.length, kd: T.filter(adaKendala).length, lt: T.filter(isLate).length };
}
// portofolio wajib target (bukan Pendukung) yang belum punya target pada minggu m (mengikuti scope)
const wajibTanpaTarget = (m) => {
  const W = targetMg(m);
  return tops().filter((g) => g.wajib && (!scope || g.id === topId(scope)) && !W.some((x) => topId(x.prog) === g.id));
};
const urutTarget = (a, b) =>
  (gById(a.prog)?.kode || '').localeCompare(gById(b.prog)?.kode || '', undefined, { numeric: true }) ||
  a.minggu.localeCompare(b.minggu) ||
  a.no - b.no;
function nextTask(sid) {
  return S.tasks
    .filter((t) => t.subgrup === sid && isOpen(t) && t.tenggat)
    .sort((a, b) => a.tenggat.localeCompare(b.tenggat))[0];
}
function addLog(aksi, judul) {
  S.log.unshift({ at: new Date().toISOString(), by: me.id, aksi, judul: String(judul || '').slice(0, 160) });
  S.log = S.log.slice(0, 300);
}
function commit(aksi, judul) {
  if (aksi) addLog(aksi, judul);
  save();
  render();
}
function toast(m) {
  const t = $('toast');
  t.textContent = m;
  t.hidden = false;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => {
    t.hidden = true;
  }, 3500);
}
// batang komposisi per kolom Kanban
function seg(a) {
  const n = a.length;
  if (!n) return '';
  return KOL.map(([k, l]) => {
    const x = a.filter((t) => kolomOf(t) === k).length;
    return x ? `<i class="k-${k}" style="width:${((x / n) * 100).toFixed(2)}%" title="${l}: ${x}"></i>` : '';
  }).join('');
}
const pct = (a) => (a.length ? Math.round((a.filter(selesaiOk).length / a.length) * 100) : 0);
function userOpts(sel, blank) {
  return (
    (blank ? `<option value="">${esc(blank)}</option>` : '') +
    workers()
      .map(
        (u) =>
          `<option value="${esc(u.id)}"${u.id === sel ? ' selected' : ''}>${esc(u.nama)}${u.id === me.id ? ' (saya)' : ''}</option>`,
      )
      .join('')
  );
}
// ---- jenis pekerjaan (label activity; dulu project) + aturan project di form ----
const JENIS_KERJA = [
  ['kajian', 'Kajian'],
  ['tor', 'TOR'],
  ['hoa_mou_pks', 'HoA/MoU/PKS'],
  ['kontrak_pengadaan', 'Kontrak & pengadaan'],
  ['perizinan', 'Perizinan'],
  ['rapat_koordinasi', 'Rapat & koordinasi'],
  ['survei_uji_lapangan', 'Survei & uji lapangan'],
  ['data_pelaporan', 'Data & pelaporan'],
  ['persuratan_nota_dinas', 'Persuratan & nota dinas'],
];
const jenisKerjaNama = (k) => (JENIS_KERJA.find((x) => x[0] === k) || [k, ''])[1];
// tebakan dari judul: sama dengan tebak_jenis_pekerjaan() di server (aturan pertama yang cocok menang)
function tebakJenisKerja(t) {
  const A = [
    [/\b(tor|kak|kerangka acuan)\b/i, 'tor'],
    [/\b(hoa|mou|pks|term sheet|kesepakatan|perjanjian kerja sama)\b/i, 'hoa_mou_pks'],
    [/\b(nota dinas|surat|disposisi)\b/i, 'persuratan_nota_dinas'],
    [/\b(izin|perizinan|amdal|ukl-upl|tuks)\b/i, 'perizinan'],
    [/\b(kontrak|pengadaan|tender|amandemen|negosiasi)\b/i, 'kontrak_pengadaan'],
    [/\b(rapat|koordinasi|rakor|paparan|notulen|fgd|workshop|audiensi)\b/i, 'rapat_koordinasi'],
    [/\b(survei|kunjungan|site visit|uji bakar|uji coba)\b/i, 'survei_uji_lapangan'],
    [/\b(kajian|studi|analisis|model keuangan|keekonomian|usulan harga|harga jual|fs|kkp|lcoe|regulasi)\b/i, 'kajian'],
    [/\b(data|rekap|rekonsiliasi|realisasi|laporan|monitoring)\b/i, 'data_pelaporan'],
  ];
  const x = A.find(([re]) => re.test(t || ''));
  return x ? x[1] : '';
}
// project yang boleh dipilih di form activity: project inisiatif aktif + "Tanpa project" (N.0)
const projForm = (s) => s.jenis === 'tanpa_project' || (s.jenis === 'inisiatif' && (s.status || 'aktif') === 'aktif');
function subOpts(sel, filter) {
  return tops()
    .map((g) => {
      const ss = subs(g.id).filter((s) => s.id === sel || filter(s));
      return ss.length
        ? `<optgroup label="${esc(gLabel(g))}">${ss.map((s) => `<option value="${esc(s.id)}"${s.id === sel ? ' selected' : ''}>${esc(projLabel(s))}</option>`).join('')}</optgroup>`
        : '';
    })
    .join('');
}
