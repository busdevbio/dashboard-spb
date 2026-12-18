// Kerangka aplikasi: modal, navigasi, render, go/hashchange, keluar, dan start-up. Dimuat PALING AKHIR.
// Classic script: berbagi lingkup global dengan core.js, db.js, dan file js/ lain.
// ---- modal ----
function modal(html, mount) {
  $('mBox').innerHTML = html;
  $('ov').hidden = false;
  document.body.classList.add('lock');
  if (mount) mount($('mBox'));
  const f = $('mBox').querySelector('input:not([disabled]),select:not([disabled]),textarea:not([disabled])');
  setTimeout(() => {
    (f || $('mBox').querySelector('button'))?.focus();
  }, 30);
}
function closeM() {
  if (forced) return;
  $('ov').hidden = true;
  $('mBox').innerHTML = '';
  document.body.classList.remove('lock');
}
$('ov').onclick = (e) => {
  if (e.target === $('ov')) closeM();
};
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('ov').hidden) closeM();
});
$('mBox').addEventListener('click', (e) => {
  if (e.target.closest('[data-close]')) closeM();
});
const head = (t) =>
  `<div class="dh"><h2>${esc(t)}</h2>${forced ? '' : '<button type="button" class="x" data-close aria-label="Tutup">×</button>'}</div>`;
function changePw(isForced) {
  forced = !!isForced;
  modal(
    `<form id="pwF">${head(isForced ? 'Buat password baru' : 'Ganti password')}${isForced ? '<p class="note">Anda masuk dengan password sementara. Buat password baru sebelum melanjutkan.</p>' : ''}
<label for="p0">Password saat ini<input id="p0" type="password" autocomplete="current-password" required></label>
<label for="p1">Password baru<input id="p1" type="password" autocomplete="new-password" required></label>
<label for="p2">Ulangi password baru<input id="p2" type="password" autocomplete="new-password" required></label>
<p class="note">Minimal 8 karakter, berisi huruf dan angka.</p><p class="note bad" id="pMsg"></p>
<div class="row act"><button class="btn" type="submit">Simpan password</button>${isForced ? '<button class="btn g" type="button" id="pOut">Keluar</button>' : '<button class="btn g" type="button" data-close>Batal</button>'}</div></form>`,
    (b) => {
      b.querySelector('#pOut')?.addEventListener('click', () => {
        forced = false;
        logout();
      });
      b.querySelector('#pwF').onsubmit = async (e) => {
        e.preventDefault();
        const m = b.querySelector('#pMsg'),
          p0 = b.querySelector('#p0').value,
          p1 = b.querySelector('#p1').value,
          p2 = b.querySelector('#p2').value;
        if (!pwOk(p1)) {
          m.textContent = 'Password baru belum memenuhi syarat.';
          return;
        }
        if (p1 !== p2) {
          m.textContent = 'Ulangan password tidak sama.';
          return;
        }
        if (p1 === p0) {
          m.textContent = 'Password baru harus berbeda dari yang lama.';
          return;
        }
        const sb = b.querySelector('button[type=submit]');
        sb.disabled = true;
        try {
          await DB.changePassword(me.email, p0, p1);
        } catch (err) {
          m.textContent = err.message;
          sb.disabled = false;
          return;
        }
        me.mustChange = false;
        forced = false;
        closeM();
        commit('mengganti password', '');
        toast('Password berhasil diganti.');
      };
    },
  );
}
// ---- kerangka ----
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const VIEWS = {
  kotak: ['Kotak masuk', (u) => u.role !== 'viewer'],
  catatan: ['Arahan & catatan', () => true],
  tugas: ['Kanban', staff],
  timeline: ['Timeline', () => true],
  riwayat: ['Riwayat', () => true],
  tim: ['Beban kerja', (u) => u.role === 'superadmin' || u.role === 'pimpinan'],
  agenda: ['Agenda', (u) => u.role !== 'viewer'],
  strategis: ['Ringkasan eksekutif', () => true],
  program: ['Target mingguan', () => true],
  grup: ['Portofolio & project', staff],
  stakeholder: ['Stakeholder', staff],
  lokasi: ['Lokasi', staff],
  template: ['Template tahap', staff],
  pengguna: ['Pengguna', (u) => u.role === 'superadmin'],
  aktivitas: ['Aktivitas', (u) => u.role === 'superadmin' || u.role === 'admin'],
  akses: ['Aturan & hak akses', () => true],
  panduan: ['Panduan', () => true],
};
const SECT = [
  ['kotak', 'Kotak masuk', () => ['kotak', 'catatan']],
  // Timeline disembunyikan (spec target §6); rute #timeline diarahkan ke Portofolio › Peta target. Kode Timeline
  // (js/timeline.js) dihapus di target langkah 4.
  ['tugas', 'Activity', () => ['tugas', 'riwayat', 'tim']],
  ['agenda', 'Agenda', () => ['agenda']],
  // tab Portofolio: Minggu ini · Peta target (keduanya view program) · Ringkasan eksekutif
  ['program', 'Portofolio', () => ['program', 'strategis']],
  [
    'atur',
    'Pengaturan',
    () => ['akses', 'grup', 'stakeholder', 'lokasi', 'template', 'pengguna', 'aktivitas', 'panduan'],
  ],
];
const kidsOf = (sc) => sc[2](me).filter((k) => VIEWS[k][1](me));
const secOf = (v) => SECT.find((sc) => sc[2](me).includes(v));
const secLabel = (sc) => {
  const k = kidsOf(sc);
  return k.length === 1 ? VIEWS[k[0]][0] : sc[1];
};
const home = () => (staff(me) ? 'kotak' : 'strategis');
const okView = (v) => !!VIEWS[v] && VIEWS[v][1](me);
const progs = () => {
  if (!scope) return tops().flatMap((g) => subs(g.id));
  const g = gById(scope);
  return g.parent ? [g] : subs(g.id);
};
const fmt1 = (x) => (x == null ? '–' : String(x).replace('.', ','));
let _ids = null,
  _ping = false;
// ikon menu sidebar per bagian (IKON di core.js)
const NAVIKON = { kotak: 'kotak', tugas: 'tugas', agenda: 'agenda', program: 'portofolio', atur: 'atur' };
const LICO = {
  chart: ikon('portofolio').replace(IKON.portofolio, 'M4 20V10M10 20V4M16 20v-7M21 20H3'),
  doc: ikon('portofolio').replace(IKON.portofolio, 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7'),
  calc: ikon('portofolio').replace(IKON.portofolio, 'M6 3h12v18H6zM9 7h6M9 12h1M14 12h1M9 16h1M14 16h1'),
  folder: ikon('portofolio').replace(IKON.portofolio, 'M3 6h6l2 2h10v11H3z'),
  link: ikon('portofolio').replace(
    IKON.portofolio,
    'M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1',
  ),
};
const licon = (x) => {
  const t = (x.nama + ' ' + x.url).toLowerCase();
  return /kalkulator|calculator|tarif/.test(t)
    ? ['calc', 'c2']
    : /folder|:f:/.test(t)
      ? ['folder', 'c4']
      : /kontrak|\.xlsx|\.docx|:u:|:x:|:w:/.test(t)
        ? ['doc', 'c3']
        : /dashboard|monitoring/.test(t)
          ? ['chart', 'c1']
          : ['link', 'c5'];
};
const lhost = (u) => {
  try {
    const h = new URL(u).hostname.replace(/^www\./, '');
    return /sharepoint\.com$/.test(h) ? 'SharePoint' : h;
  } catch (e) {
    return '';
  }
};
// tautan penting (spec tampilan §4): kotak per tautan, ikon dalam kotak 32 px berwarna bergilir biru/hijau/amber
const LWARNA = ['c1', 'c3', 'c2'];
function drawLinks() {
  const L = (S.tautan || []).filter((x) => /^https:\/\//i.test(x.url || ''));
  $('lnk').innerHTML = `<div class="sdh"><span>Tautan penting</span>${
    me.role === 'superadmin' ? '<a href="#akses" class="lk" data-lnkset>Kelola</a>' : ''
  }</div>${
    L.map((x, i) => {
      const [ic] = licon(x);
      return `<a href="${esc(x.url)}" target="_blank" rel="noopener" title="${esc(x.nama + (x.ket ? ' · ' + x.ket : ''))}"><b class="lic ${LWARNA[i % 3]}">${LICO[ic]}</b><span class="lt"><strong>${esc(x.nama)}</strong><small>${esc(x.ket || lhost(x.url))}</small></span><svg class="lgo" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5h10v10M19 5 6 18"/></svg></a>`;
    }).join('') || '<small class="note">Belum ada tautan.</small>'
  }`;
  $('lnk').onclick = (e) => {
    if (e.target.closest('[data-lnkset]')) {
      e.preventDefault();
      tutupSide();
      go('akses');
    }
  };
}
function renderChrome() {
  const _L = msgs(),
    _cur = new Set(_L.map((m) => m.id));
  if (_ids && _ping) {
    const nw = _L.filter((m) => !_ids.has(m.id));
    if (nw.length)
      toast('Pemberitahuan baru: ' + nw[0].tag + (nw.length > 1 ? ' dan ' + (nw.length - 1) + ' lainnya' : ''));
  }
  _ids = _cur;
  _ping = false;
  const nAcc = _L.filter((m) => kindOf(m) === 'acc').length,
    nAct = _L.filter((m) => kindOf(m) === 'act').length;
  const n = nAcc + nAct,
    d = new Date(Date.now() + 7 * 36e5),
    cs = secOf(view);
  const nb = n && me.role !== 'viewer' ? n : 0;
  $('nav').innerHTML = SECT.filter((sc) => kidsOf(sc).length)
    .map(
      (sc) =>
        `<button type="button" data-sec="${sc[0]}" aria-current="${cs === sc ? 'page' : 'false'}">${ikon(NAVIKON[sc[0]])}<span>${esc(secLabel(sc))}</span>${sc[0] === 'kotak' && nb ? `<span class="nb">${nb}</span>` : ''}</button>`,
    )
    .join('');
  // HP: bilah atas berisi ☰ · judul menu · Kotak masuk + badge
  $('tbIn').hidden = !SECT[0][2](me).some((k) => VIEWS[k][1](me));
  $('tbNb').hidden = !nb;
  $('tbNb').textContent = nb;
  drawSub();
  drawLinks();
  $('whoAv').innerHTML = avatar(me.id);
  $('who').textContent = me.nama;
  $('whoRole').textContent = me.jabatan || roleName(me.role);
  $('whoRole').title =
    roleName(me.role) +
    (me.grup && me.grup.length && me.role !== 'superadmin'
      ? ' · ' +
        me.grup
          .map((g) => gById(g)?.nama)
          .filter(Boolean)
          .join(', ')
      : '');
  $('tdate').textContent =
    HARI[d.getUTCDay()] + ', ' + d.getUTCDate() + ' ' + BLNF[d.getUTCMonth()] + ' ' + d.getUTCFullYear();
  const so = $('scope');
  so.innerHTML =
    '<option value="">Semua portofolio</option>' +
    tops()
      .map(
        (g) =>
          `<optgroup label="${esc(gLabel(g))}"><option value="${esc(g.id)}">Seluruh portofolio ${esc(gLabel(g))}</option>${subs(
            g.id,
          )
            .map((s) => `<option value="${esc(s.id)}">${esc(gLabel(s))}</option>`)
            .join('')}</optgroup>`,
      )
      .join('');
  if (scope && !gById(scope)) scope = '';
  so.value = scope;
  {
    // angka fakta (tanpa RAG): target minggu ini x/y tercapai (angkaTarget, sama dengan Portofolio & Ringkasan),
    // lalu tugas open · 🚩 kendala · lewat deadline
    const N = angkaTugas(),
      A = angkaTarget(targetMg(mingguIni()));
    const mi = mingguIni(),
      kotak = (k, b, l, merah) =>
        `<button type="button" data-idx="${k}"><b class="${merah && b ? 'lo' : ''}">${b}</b><span>${l}</span></button>`;
    $('idx').innerHTML =
      `<div class="sdh"><span>Minggu ini</span><span class="num" title="${esc(scope ? gLabel(gById(scope)) : 'Semua portofolio')}">${mgLabel(mi)}</span></div><div class="idxg">` +
      kotak('target', A.tc + '/' + A.y, 'target tercapai') +
      kotak('open', N.open, 'activity open') +
      kotak('kendala', N.kd, 'kendala', true) +
      kotak('lewat', N.lt, 'lewat deadline', true) +
      '</div>';
  }
  $('vt').textContent = cs ? secLabel(cs) : '';
  $('tbTitle').textContent = $('vt').textContent;
}
// rute lama #timeline (sub-tab Timeline disembunyikan) → Portofolio › Peta target
function alihTimeline() {
  if (view !== 'timeline') return false;
  PF.mode = 'peta';
  pfSimpan();
  view = 'program';
  try {
    history.replaceState(null, '', '#program');
  } catch (e) {}
  return true;
}
function render() {
  if (!me) return;
  window.i18nSync && i18nSync(S);
  alihTimeline();
  if (!okView(view)) view = home();
  renderChrome();
  // tombol di kanan kepala halaman (sejajar tab), diisi ulang oleh view yang memakainya
  $('vact').innerHTML = '';
  $('vact').onclick = null;
  // subjudul di bawah judul menu (dipakai Kotak masuk: jumlah yang menunggu keputusan)
  $('vsub').textContent = '';
  $('vsub').hidden = true;
  ({
    agenda: vAgenda,
    kotak: vKotak,
    strategis: vStrategis,
    program: vProgram,
    tugas: vTugas,
    timeline: vTimeline,
    riwayat: vRiwayat,
    tim: vTim,
    catatan: vNotes,
    grup: vGrup,
    stakeholder: vStakeholder,
    lokasi: vLokasi,
    template: vTemplate,
    pengguna: vUsers,
    aktivitas: vLog,
    akses: vAkses,
    panduan: vPanduan,
  })[view]($('view'));
}
document.querySelectorAll('[data-lang]').forEach((b) => {
  b.setAttribute('aria-pressed', String(b.dataset.lang === (window.LANG || 'id')));
  b.onclick = () => {
    if (b.dataset.lang !== (window.LANG || 'id')) setLang(b.dataset.lang);
  };
});
// tombol tema: ikon menunjukkan tema tujuan (matahari = pindah ke terang, bulan = pindah ke gelap)
function drawTema() {
  const b = $('temaBtn'),
    gelap = temaAktif() !== 'terang',
    l = gelap ? 'Ganti ke tema terang' : 'Ganti ke tema gelap';
  b.innerHTML = ikon(gelap ? 'matahari' : 'bulan');
  b.title = l;
  b.setAttribute('aria-label', l);
}
drawTema();
$('temaBtn').onclick = () => {
  setTema(temaAktif() === 'terang' ? 'gelap' : 'terang');
  drawTema();
  render(); // warna portofolio (warna_gelap) mengikuti tema
};
// kotak "Minggu ini" di sidebar → daftar terkait (angka sama dengan Portofolio, spec target §8)
$('idx').onclick = (e) => {
  const b = e.target.closest('[data-idx]');
  if (!b) return;
  tutupSide();
  const k = b.dataset.idx;
  if (k === 'target') {
    PF.mode = 'minggu';
    PF.minggu = mingguIni();
    pfSimpan();
    go('program');
    return;
  }
  TF.ken = k === 'kendala' || k === 'lewat' ? k : '';
  if (okView('tugas')) {
    if (view === 'tugas') drawTasks();
    else go('tugas');
  }
};
// menu akun (⋮): Ganti password · Keluar
function tutupMe() {
  $('meMenu').hidden = true;
  $('meBtn').setAttribute('aria-expanded', 'false');
}
$('meBtn').onclick = (e) => {
  e.stopPropagation();
  const buka = $('meMenu').hidden;
  $('meMenu').hidden = !buka;
  $('meBtn').setAttribute('aria-expanded', String(buka));
  if (buka) $('meMenu').querySelector('button').focus();
};
document.addEventListener('click', (e) => {
  if (!$('meMenu').hidden && !e.target.closest('#meMenu')) tutupMe();
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (!$('meMenu').hidden) {
    tutupMe();
    $('meBtn').focus();
  } else if (document.body.classList.contains('sideon')) tutupSide();
});
// HP (≤ 900 px): sidebar menjadi menu yang dibuka dari ☰; tanggal, portofolio, tema & bahasa pindah ke dalamnya
const MQ_HP = window.matchMedia('(max-width: 900px)');
function tutupSide() {
  if (!document.body.classList.contains('sideon')) return;
  document.body.classList.remove('sideon', 'lock');
  $('sideOv').hidden = true;
  $('menuBtn').setAttribute('aria-expanded', 'false');
}
function aturHp() {
  const t = $('tbTools');
  if (MQ_HP.matches) $('sideTools').appendChild(t);
  else $('tbIn').before(t);
  if (!MQ_HP.matches) tutupSide();
}
MQ_HP.addEventListener('change', aturHp);
aturHp();
$('menuBtn').onclick = () => {
  document.body.classList.add('sideon', 'lock');
  $('sideOv').hidden = false;
  $('menuBtn').setAttribute('aria-expanded', 'true');
  $('sideX').focus();
};
$('sideX').onclick = $('sideOv').onclick = () => {
  tutupSide();
  $('menuBtn').focus();
};
$('tbIn').onclick = (e) => {
  e.preventDefault();
  go('kotak');
};
$('nav').onclick = (e) => {
  const b = e.target.closest('[data-sec]');
  if (!b) return;
  tutupSide();
  const sc = SECT.find((x) => x[0] === b.dataset.sec),
    k = kidsOf(sc);
  // menu di sidebar selalu dibuka di tab pertama (Activity › Kanban, Portofolio › Minggu ini, Agenda › Jadwal, dst.);
  // VP & viewer: Portofolio dibuka di Ringkasan eksekutif (tampilan strategis)
  const awal = sc[0] === 'program' && !staff(me) && k.includes('strategis') ? 'strategis' : k[0];
  if (awal === 'tugas') TF.layout = 'papan';
  if (awal === 'program') {
    PF.mode = 'project';
    PJ.buka = '';
    PF.minggu = '';
    pfSimpan();
  }
  if (awal === 'agenda') {
    AG.mode = 'jadwal';
    AG.awal = '';
  }
  go(awal);
};
function subItems() {
  const cs = secOf(view);
  if (!cs) return [];
  const out = [];
  kidsOf(cs).forEach((k) => {
    if (k === 'tugas')
      [
        ['papan', 'Kanban'],
        ['daftar', 'Daftar'],
      ].forEach(([l, t]) => out.push({ v: 'tugas', lay: l, t, on: view === 'tugas' && TF.layout === l }));
    else if (k === 'program')
      [
        ['project', 'Project'],
        ['minggu', 'Minggu ini'],
        ['peta', 'Peta target'],
      ].forEach(([l, t]) => out.push({ v: 'program', pm: l, t, on: view === 'program' && PF.mode === l }));
    // tab Agenda (spec tampilan §8): Jadwal · Bulan · Hari, satu view agenda (AG.mode)
    else if (k === 'agenda')
      [
        ['jadwal', 'Jadwal'],
        ['bulan', 'Bulan'],
        ['hari', 'Hari'],
      ].forEach(([l, t]) => out.push({ v: 'agenda', am: l, t, on: view === 'agenda' && AG.mode === l }));
    else out.push({ v: k, t: VIEWS[k][0], on: view === k });
  });
  return out;
}
function drawSub() {
  const it = subItems(),
    el = $('subnav');
  el.hidden = it.length < 2;
  el.innerHTML = it
    .map(
      (x) =>
        `<button type="button" role="tab" data-sv="${x.v}"${x.lay ? ` data-sl="${x.lay}"` : ''}${x.pm ? ` data-pm="${x.pm}"` : ''}${x.am ? ` data-am="${x.am}"` : ''} aria-pressed="${x.on}">${esc(x.t)}</button>`,
    )
    .join('');
}
$('subnav').onclick = (e) => {
  const b = e.target.closest('[data-sv]');
  if (!b) return;
  if (b.dataset.sl) {
    TF.layout = b.dataset.sl;
    if (view === 'tugas') {
      drawSub();
      drawTasks();
      return;
    }
  }
  if (b.dataset.pm) {
    PF.mode = b.dataset.pm;
    if (PF.mode === 'project') PJ.buka = '';
    pfSimpan();
  }
  if (b.dataset.am) AG.mode = b.dataset.am;
  go(b.dataset.sv);
};
function go(v) {
  if (location.hash === '#' + v) {
    $('view').dataset.v = '';
    if (v === 'timeline') TL.first = true;
    render();
  } else location.hash = v;
}
window.addEventListener('hashchange', () => {
  if (!me) return;
  view = location.hash.slice(1) || home();
  $('view').dataset.v = '';
  if (view === 'timeline') TL.first = true;
  render();
  try {
    window.scrollTo(0, 0);
  } catch (_) {}
});
$('scope').onchange = (e) => {
  scope = e.target.value;
  TL.first = true;
  $('view').dataset.v = '';
  render();
};
// ---- keluar & ganti password ----
function logout() {
  me = null;
  DB.idle()
    .catch(() => {})
    .then(() => DB.signOut())
    .finally(() => {
      location.href = 'index.html';
    });
}
$('outBtn').onclick = () => {
  if (me) {
    addLog('keluar', '');
    save();
  }
  logout();
};
$('pwBtn').onclick = () => {
  tutupMe();
  tutupSide();
  changePw(false);
};
// ---- mulai: halaman dashboard hanya untuk yang sudah login ----
DB.busy = () => !$('ov').hidden || !!drag;
DB.onApply = () => {
  if (!me || !me.aktif) {
    toast('Akun Anda dinonaktifkan.');
    logout();
    return;
  }
  _ping = true;
  $('view').dataset.v = '';
  render();
};
DB.onError = (errs) => {
  console.warn(errs);
  const m = errs[0].replace(/^[a-z_]+: /, '');
  toast('Perubahan tidak tersimpan: ' + m + '. Data dimuat ulang dari server.');
};
{
  let st;
  DB.onSaved = () => {
    const el = $('sync');
    if (!el) return;
    el.textContent = 'Tersimpan ' + new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    clearTimeout(st);
  };
}
window.addEventListener('beforeunload', (e) => {
  if (DB.pending()) {
    e.preventDefault();
    e.returnValue = '';
  }
});
(async () => {
  if (!DB.ok) {
    document.body.innerHTML =
      '<p style="padding:24px;font-family:sans-serif">Dashboard belum terhubung ke database. Isi config.js (lihat README).</p>';
    return;
  }
  const ses = await DB.session().catch(() => null);
  if (!ses) {
    location.replace('index.html');
    return;
  }
  DB.myId = ses.user.id;
  try {
    DB.apply(await DB.fetchAll());
  } catch (e) {
    document.body.innerHTML =
      '<p style="padding:24px;font-family:sans-serif">Gagal memuat data dari server: ' +
      esc(e.message) +
      '. <a href="dashboard.html">Coba lagi</a></p>';
    return;
  }
  const u = uById(ses.user.id);
  if (!u || !u.aktif || u.mustChange) {
    location.replace('index.html');
    return;
  }
  me = u;
  view = location.hash.slice(1) || home();
  TL.first = true;
  $('app').hidden = false;
  render();
  DB.live();
})();
