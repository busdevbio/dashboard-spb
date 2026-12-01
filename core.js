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
const COLORS = [
  ['#1f6fd1', 'Biru'],
  ['#c9701c', 'Oranye'],
  ['#0f8b8d', 'Hijau toska'],
  ['#7a4fc0', 'Ungu'],
  ['#b03a6e', 'Magenta'],
  ['#1d8a55', 'Hijau'],
  ['#6b7a8c', 'Abu-abu'],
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
let TF = { q: '', pic: '', prog: '', mine: false, pri: false, layout: 'papan' };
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
const tops = () => S.groups.filter((g) => !g.parent && !g.arsip).sort((a, b) => a.urut - b.urut);
const subs = (p) =>
  S.groups
    .filter((g) => g.parent === p && !g.arsip)
    .sort((a, b) => (a.kode || '').localeCompare(b.kode || '', undefined, { numeric: true }));
const topId = (id) => {
  const g = gById(id);
  return g ? g.parent || g.id : '';
};
const colorOf = (id) => {
  const g = gById(topId(id));
  return g ? g.warna : '#6b7a8c';
};
const tcode = (t) => {
  const s = gById(t.subgrup);
  return (s ? s.kode : '?') + '-' + (t.no || 0);
};
const gLabel = (g) => (g.kode ? g.kode + ' ' : '') + g.nama;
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
const hasilName = (h) => (h === 'tidak_bisa' ? 'Tidak bisa' : 'Selesai');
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
const mgrRecv = () =>
  !!me &&
  me.role === 'superadmin' &&
  (!!me.eskalasi || !S.users.some((u) => u.aktif && u.role === 'superadmin' && u.eskalasi));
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
};
const anyCreate = () => S.groups.some((g) => g.parent && !g.arsip && can.create(g.id));
// ---- angka fakta program (pengganti status RAG, spec 01/12/2026) ----
// program diam: ada tugas open, tetapi tidak ada tugas yang dibuat/diubah/ditutup selama HARI_DIAM hari (nilai uji coba)
const HARI_DIAM = 14;
// hari kerja sejak cap waktu ISO sampai hari ini (WIB)
const hkSejak = (ts) => (ts ? wdays(tglWIB(ts), today()) : 0);
// eskalasi ke Manager: lewat deadline > 3 hari atau kendala > 5 hari kerja (sama dengan v_tugas.eskalasi)
const isEskalasi = (t) => isOpen(t) && (lateDays(t) > 3 || (adaKendala(t) && hkSejak(t.terhambatSejak) > 5));
const tugasProg = (sid) => S.tasks.filter((t) => t.subgrup === sid);
// angka open · 🚩 kendala · lewat deadline dari sekumpulan tugas (dipakai semua menu agar angkanya sama)
function hitung(a) {
  const o = a.filter(isOpen);
  return { a: a.length, o: o.length, kd: o.filter(adaKendala).length, lt: o.filter(isLate).length };
}
// tanggal (WIB) aktivitas terakhir program: terbaru dari dibuat, diubah, ditutup; null bila tidak ada tugas
function aktivitasTerakhir(sid) {
  let m = null;
  tugasProg(sid).forEach((t) =>
    [t.dibuatPada, t.diubahPada, t.ditutupPada].forEach((x) => {
      const d = tglWIB(x);
      if (d && (!m || d > m)) m = d;
    }),
  );
  return m;
}
function isDiam(sid) {
  if (!tugasProg(sid).some(isOpen)) return false;
  const d = aktivitasTerakhir(sid);
  return !!d && d < addDays(today(), -HARI_DIAM);
}
// status tugas untuk tampilan: kolom Kanban; tugas ditutup: hasil + penilaian
const statusTugas = (t) =>
  isOpen(t)
    ? kolName(kolomOf(t))
    : t.review === 'menunggu'
      ? 'Menunggu review'
      : hasilName(t.hasilTutup) + (t.review === 'ok' ? ' · oke' : '');
// maks. 3 tugas sorotan per program: open dengan 🚩 lalu lewat deadline (paling lama telat dulu),
// lalu open lain (deadline terdekat dulu, tanpa deadline paling akhir), lalu tugas ditutup terbaru
function tugasSorotan(sid) {
  const a = tugasProg(sid),
    o = a.filter(isOpen),
    lama = (x, y) => lateDays(y) - lateDays(x) || (x.terhambatSejak || '9').localeCompare(y.terhambatSejak || '9'),
    kd = o.filter(adaKendala).sort(lama),
    lt = o.filter((t) => isLate(t) && !adaKendala(t)).sort(lama),
    lain = o
      .filter((t) => !isLate(t) && !adaKendala(t))
      .sort((x, y) => (x.tenggat || '9').localeCompare(y.tenggat || '9') || (x.no || 0) - (y.no || 0)),
    tutup = a.filter((t) => !isOpen(t)).sort((x, y) => (y.ditutupPada || '').localeCompare(x.ditutupPada || ''));
  return [...kd, ...lt, ...lain, ...tutup].slice(0, 3);
}
// capaian terakhir program: tugas terakhir yang ditutup Selesai dan dinilai oke
const capaianTerakhir = (sid) =>
  tugasProg(sid)
    .filter((t) => selesaiOk(t) && t.hasilTutup !== 'tidak_bisa')
    .sort((x, y) => (y.ditutupPada || '').localeCompare(x.ditutupPada || ''))[0];
const cuplik = (s, n = 80) => {
  s = String(s || '')
    .replace(/\s+/g, ' ')
    .trim();
  return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s;
};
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
function subOpts(sel, filter) {
  return tops()
    .map((g) => {
      const ss = subs(g.id).filter((s) => s.id === sel || filter(s));
      return ss.length
        ? `<optgroup label="${esc(gLabel(g))}">${ss.map((s) => `<option value="${esc(s.id)}"${s.id === sel ? ' selected' : ''}>${esc(gLabel(s))}</option>`).join('')}</optgroup>`
        : '';
    })
    .join('');
}
