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
const ST = [
  ['todo', 'Belum dimulai'],
  ['run', 'On progress'],
  ['block', 'Terkendala'],
  ['review', 'Menunggu review'],
  ['done', 'Selesai'],
];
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
const stName = (k) => (ST.find((s) => s[0] === k) || ST[0])[1];
const roleName = (k) => (ROLES.find((r) => r[0] === k) || ROLES[2])[1];
const srcName = (k) => (SRC.find((s) => s[0] === k) || SRC[4])[1];
let S = null,
  me = null,
  view = 'ringkasan',
  scope = '',
  forced = false,
  fails = 0,
  lockUntil = 0,
  nF = 'belum',
  steps = [];
let TF = { q: '', pic: '', prog: '', mine: false, pri: false, hide: false, quick: '', layout: 'papan' };
let TL = { zoom: 'bulan', done: false, col: new Set(), first: true },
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
const isOpen = (t) => (t.keadaan ? t.keadaan === 'open' : t.status !== 'done' && t.status !== 'review');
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
// semua tugas, termasuk yang ditutup "Tidak bisa" dan sudah oke (disimpan terpisah di S.batal)
const semuaT = () => S.tasks.concat(S.batal || []);
const tAny = (id) => semuaT().find((t) => t.id === id);
// tanggal (WIB) dari cap waktu ISO
const tglWIB = (ts) => (ts ? new Date(Date.parse(ts) + 7 * 36e5).toISOString().slice(0, 10) : '');
const tglTutup = (t) => tglWIB(t.ditutupPada);
const doneRecent = (t) =>
  t.status === 'done' && !!t.selesaiPada && new Date(t.selesaiPada).getTime() >= Date.now() - 7 * 864e5;
const waiting = (t) => {
  const w = t.menunggu && tById(t.menunggu);
  return w && w.status !== 'done' ? w : null;
};
const workers = () => S.users.filter((u) => u.aktif && u.role !== 'viewer' && u.role !== 'pimpinan');
const staff = (u) => u.role !== 'viewer' && u.role !== 'pimpinan';
const TOL = 3,
  MAXEXT = 2,
  MAXDUR = 7;
const tagSlug = (s) => {
  const v = String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/^#+/, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return v ? '#' + v : '';
};
const parseTags = (s) => [
  ...new Set(
    String(s || '')
      .split(/[\s,;]+/)
      .map(tagSlug)
      .filter(Boolean),
  ),
];

const TGDEF = {
  s11: ['#perencanaan', '#target'],
  s12: ['#tor', '#pengadaan'],
  s13: ['#kontrak', '#performa-pemasok'],
  s14: ['#logistik', '#hub'],
  s15: ['#sumber-pasokan', '#keberlanjutan'],
  s16: ['#kepatuhan', '#audit'],
  s21: ['#penjualan', '#ekspor'],
  s22: ['#biocng', '#biometana'],
  s23: ['#bio-h2', '#hidrogen'],
  s24: ['#biochar', '#karbon'],
  s25: ['#syngas', '#gasifikasi'],
  s26: ['#kemitraan', '#pasar'],
  s31: ['#renstra', '#rkap'],
  s32: ['#kajian', '#kelayakan'],
  s33: ['#kajian-pasar', '#harga'],
  s34: ['#inovasi', '#riset'],
  s35: ['#data', '#analitik'],
  s41: ['#persuratan', '#nota-dinas'],
  s42: ['#persekot', '#keuangan'],
  s43: ['#risiko', '#risk-register'],
  s44: ['#rapat', '#notulen'],
  s45: ['#pelaporan', '#administrasi'],
};
const KW = [
  [/kontrak/, '#kontrak'],
  [/harga|tarif/, '#harga'],
  [/\btor\b/, '#tor'],
  [/\bhps\b/, '#hps'],
  [/pengadaan|lelang|tender/, '#pengadaan'],
  [/stockpile/, '#stockpile'],
  [/\bhub\b/, '#hub'],
  [/trucking|angkut/, '#logistik'],
  [/tuks|pelabuhan|jetty/, '#pelabuhan'],
  [/\bbpk\b/, '#bpk'],
  [/audit|temuan/, '#audit'],
  [/\bkpi\b/, '#kpi'],
  [/waiver/, '#waiver'],
  [/rkap/, '#rkap'],
  [/rjpp/, '#rjpp'],
  [/kajian|studi/, '#kajian'],
  [/\bfs\b|kelayakan/, '#kelayakan'],
  [/\bkkp\b/, '#kkp'],
  [/\btvv\b/, '#tvv'],
  [/bio-?h2|hidrogen|hydrogen/, '#bio-h2'],
  [/biocng|biometana|\bcbg\b/, '#biocng'],
  [/pome/, '#pome'],
  [/biochar/, '#biochar'],
  [/karbon|carbon/, '#karbon'],
  [/syngas|gasifikasi/, '#syngas'],
  [/cangkang/, '#cangkang-sawit'],
  [/sekam/, '#sekam-padi'],
  [/pellet|pelet/, '#pellet'],
  [/serbuk kayu|woodchip|wood chip/, '#serbuk-kayu'],
  [/bum ?desa/, '#bumdesa'],
  [/sampah|\btps\b/, '#sampah'],
  [/\bggl\b|green gold/, '#ggl'],
  [/ekspor|export/, '#ekspor'],
  [/\bmou\b/, '#mou'],
  [/\bhoa\b/, '#hoa'],
  [/\bnda\b/, '#nda'],
  [/persekot|uang muka/, '#persekot'],
  [/risiko|risk/, '#risiko'],
  [/nota dinas/, '#nota-dinas'],
  [/surat/, '#persuratan'],
  [/rapat|rakor/, '#rapat'],
  [/notulen/, '#notulen'],
  [/laporan|pelaporan/, '#pelaporan'],
  [/inovasi/, '#inovasi'],
  [/dashboard|basis data|\bdata\b/, '#data'],
  [/regulasi|permen|perpres|kepmen/, '#regulasi'],
  [/direksi/, '#direksi'],
  [/pupuk kujang|\bpkc\b/, '#pupuk-kujang'],
  [/samator/, '#samator'],
  [/kahatex/, '#kahatex'],
  [/pnre/, '#pnre'],
  [/cofiring/, '#cofiring'],
];
function guessTags(txt, sg, lab) {
  const s = String(txt || '').toLowerCase(),
    out = [],
    add = (x) => {
      if (x && !out.includes(x)) out.push(x);
    };
  (s.match(/\b(pltu|pltgu|pltmg|pltd)\s+[a-z]+/g) || []).forEach((m) => add(tagSlug(m)));
  KW.forEach(([r, tg]) => {
    if (r.test(s)) add(tg);
  });
  if (lab) add(tagSlug(lab));
  if (TGDEF[sg]) TGDEF[sg].forEach(add);
  else if (S) {
    const g = gById(sg);
    if (g) add(tagSlug(g.nama.split(/[&,(]/)[0]));
  }
  const words = new Set(s.split(/[^a-z0-9]+/).filter((w) => w.length > 3));
  if (S)
    S.tasks.forEach((t) =>
      (t.tags || []).forEach((tg) => {
        if (
          tg
            .slice(1)
            .split('-')
            .some((w) => w.length > 3 && words.has(w))
        )
          add(tg);
      }),
    );
  return out;
}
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
// LAMA (dipakai menu lain sampai sesi 4): tebak program dari tagar
function guessSub(txt, ok) {
  const g = guessTags(txt, '', ''),
    L = S.groups.filter((x) => x.parent && !x.arsip && (!ok || ok(x)));
  let best = '',
    bs = 0;
  L.forEach((x) => {
    let sc = 0;
    g.forEach((tg) => {
      if ((TGDEF[x.id] || []).includes(tg)) sc += 3;
      sc += Math.min(2, S.tasks.filter((t) => t.subgrup === x.id && (t.tags || []).includes(tg)).length * 0.5);
    });
    if (sc > 0 && me && (me.grup || []).includes(x.parent)) sc += 0.5;
    if (sc > bs) {
      bs = sc;
      best = x.id;
    }
  });
  return best;
}
// lengkapi tagar sampai minimal 3 dari tebakan judul + tagar baku program
function fillTags(have, txt, sg) {
  const out = [...have];
  [...guessTags(txt, sg, ''), '#umum', '#tindak-lanjut'].forEach((x) => {
    if (out.length < 3 && !out.includes(x)) out.push(x);
  });
  return out;
}
const needsReview = (t) => {
  const p = uById(t.pic);
  return !!p && p.role !== 'superadmin' && p.role !== 'pimpinan';
};
const reviewerOf = (t) => {
  const a = uById(t.ditugaskanOleh);
  if (a && (a.role === 'pimpinan' || a.role === 'superadmin')) return a.id;
  const m =
    S.users.find((u) => u.aktif && u.role === 'superadmin' && u.eskalasi) ||
    S.users.find((u) => u.aktif && u.role === 'superadmin');
  return m ? m.id : '';
};
const lev = (a, b) => {
  const m = a.length,
    n = b.length,
    d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++)
    for (let j = 1; j <= n; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[m][n];
};
const layananUsers = () => {
  const a = S.users.filter((u) => u.aktif && u.layanan);
  return a.length ? a : S.users.filter((u) => u.aktif && u.role === 'superadmin');
};
const extFree = (t) =>
  me.role === 'superadmin' || (me.role === 'pimpinan' && !!t && (t.ditugaskanOleh === me.id || t.dibuatOleh === me.id));
const isAsg = (t) => !!t.ditugaskanOleh && t.ditugaskanOleh !== t.pic;
// review berbasis risiko: inisiatif rutin yang diserahkan tepat waktu diterima otomatis
const autoOk = (t) =>
  !isAsg(t) &&
  !t.milestone &&
  t.prioritas !== 'tinggi' &&
  (!(t.baseline || t.tenggat) || today() <= (t.baseline || t.tenggat));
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
  del: (t) =>
    me.role === 'superadmin' ||
    (me.role === 'admin' && mine(t.subgrup)) ||
    ((me.role === 'anggota' || me.role === 'pimpinan' || me.role === 'admin') &&
      t.dibuatOleh === me.id &&
      t.status !== 'done'),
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
  core: (t) =>
    !t ||
    me.role === 'superadmin' ||
    (t.ditugaskanOleh
      ? t.ditugaskanOleh === me.id
      : t.dibuatOleh === me.id || t.pic === me.id || (me.role === 'admin' && mine(t.subgrup))),
  // tugas tidak bisa dihapus; hanya dibatalkan dengan alasan oleh pemberi tugas, pembuatnya sendiri, atau Super Admin
  batal: (t) =>
    !!t &&
    t.status !== 'done' &&
    t.status !== 'review' &&
    (mgrRecv() ||
      (t.ditugaskanOleh && t.ditugaskanOleh !== t.pic ? t.ditugaskanOleh === me.id : t.dibuatOleh === me.id)),
  rebase: () => mgrRecv(),
  decide: () => mgrRecv(),
  delNote: (n) => me.role === 'superadmin' || (me.role === 'admin' && mine(n.grup)) || n.oleh === me.id,
  log: () => me.role === 'superadmin' || me.role === 'admin',
};
const anyCreate = () => S.groups.some((g) => g.parent && !g.arsip && can.create(g.id));
function health(sid) {
  const a = S.tasks.filter((t) => t.subgrup === sid);
  if (!a.length) return ['none', 'Belum ada tugas'];
  if (a.every((t) => t.status === 'done')) return ['done', 'Selesai'];
  const s = gById(sid);
  if (a.some((t) => t.milestone && isLate(t)) || (s && s.target && s.target < today())) return ['off', 'Delay'];
  if (a.some((t) => isLate(t) || t.status === 'block')) return ['risk', 'At risk'];
  return ['ok', 'On track'];
}
const hpill = (sid) => {
  const h = health(sid);
  return `<span class="hp ${h[0]}">${h[1]}</span>`;
};
function nextTask(sid) {
  return S.tasks
    .filter((t) => t.subgrup === sid && t.status !== 'done' && t.tenggat)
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
function seg(a) {
  const n = a.length;
  if (!n) return '';
  return ST.map(([s]) => {
    const x = a.filter((t) => t.status === s).length;
    return x ? `<i class="st-${s}" style="width:${((x / n) * 100).toFixed(2)}%" title="${stName(s)}: ${x}"></i>` : '';
  }).join('');
}
const pct = (a) => (a.length ? Math.round((a.filter((t) => t.status === 'done').length / a.length) * 100) : 0);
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
function nextNo(sid) {
  return Math.max(0, ...S.tasks.filter((t) => t.subgrup === sid).map((t) => t.no || 0)) + 1;
}
