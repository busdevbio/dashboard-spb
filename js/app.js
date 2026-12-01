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
  program: ['Program', () => true],
  grup: ['Portofolio & program', staff],
  pengguna: ['Pengguna', (u) => u.role === 'superadmin'],
  aktivitas: ['Aktivitas', (u) => u.role === 'superadmin' || u.role === 'admin'],
  akses: ['Aturan & hak akses', () => true],
};
const SECT = [
  ['kotak', 'Kotak masuk', () => ['kotak', 'catatan']],
  ['tugas', 'Tugas', () => ['tugas', 'timeline', 'riwayat', 'tim']],
  ['agenda', 'Agenda', () => ['agenda']],
  ['program', 'Portofolio', (u) => (staff(u) ? ['program', 'strategis'] : ['strategis', 'program'])],
  ['atur', 'Pengaturan', () => ['akses', 'grup', 'pengguna', 'aktivitas']],
];
const kidsOf = (sc) => sc[2](me).filter((k) => VIEWS[k][1](me));
const secOf = (v) => SECT.find((sc) => sc[2](me).includes(v));
const secLabel = (sc) => {
  const k = kidsOf(sc);
  return k.length === 1 ? VIEWS[k[0]][0] : sc[1];
};
const LASTV = {};
const SUBT = {
  agenda: 'Kalender tim per minggu atau per bulan, pengingat otomatis, serta permintaan ruangan dan konsumsi ke admin.',
  kotak: 'Hal yang perlu Anda tangani, urut dari yang paling mendesak.',
  strategis:
    'Gambaran portofolio untuk VP dan Direksi: kesehatan program, milestone, dan hal yang perlu perhatian atau keputusan.',
  program: 'Kartu setiap program. Skor 1–20 dihitung otomatis dari tenggat dan milestone, bukan dari jumlah centang.',
  tugas:
    'Semua tugas dalam tampilan Kanban atau daftar. Seret kartu, atau pakai tombol di kartu, untuk mengubah status. Kolom Selesai berisi 14 hari terakhir; sisanya di Riwayat.',
  timeline: 'Jadwal tugas dan milestone per program.',
  riwayat: 'Jejak pekerjaan yang sudah selesai: tren per minggu, ringkasan per bulan, dan pencarian hasil kerja lama.',
  tim: 'Siapa memegang apa, kapan beban menumpuk, dan skor kinerja tugas. Tim bekerja lintas portofolio.',
  akses: 'Tiga aturan emas, siapa boleh melakukan apa, dan aturan yang dijalankan sistem.',
  catatan: 'Arahan dan catatan tindak lanjut per grup.',
  grup: 'Struktur portofolio dan program bernomor.',
  pengguna: 'Kelola akun, role, dan password.',
  aktivitas: 'Jejak perubahan oleh pengguna.',
};
const home = () => (staff(me) ? 'kotak' : 'strategis');
const okView = (v) => !!VIEWS[v] && VIEWS[v][1](me);
const progs = () => {
  if (!scope) return tops().flatMap((g) => subs(g.id));
  const g = gById(scope);
  return g.parent ? [g] : subs(g.id);
};
const hsum = (ss) => {
  const H = ss.map((x) => health(x.id)[0]),
    n = (k) => H.filter((h) => h === k).length,
    o = [];
  if (n('off')) o.push(`<b class="lo">${n('off')} delay</b>`);
  if (n('risk')) o.push(`<b class="mid">${n('risk')} at risk</b>`);
  o.push(`${n('ok') + n('done')} on track`);
  return o.join(' · ');
};
const scl = (s) => (s == null ? 'na' : s >= 15 ? 'hi' : s >= 10 ? 'mid' : 'lo');
function attrs(sid) {
  const a = S.tasks.filter((t) => t.subgrup === sid),
    td = today(),
    sc = (r) => (r == null ? null : Math.max(1, Math.min(20, Math.round(1 + 19 * r))));
  const due = a.filter((t) => base(t) && base(t) < td),
    ont = due.filter((t) => t.status === 'done' && (t.selesaiPada || '').slice(0, 10) <= base(t)).length;
  const msd = a.filter((t) => t.milestone && base(t) && base(t) <= td),
    mso = msd.filter((t) => t.status === 'done' && (t.selesaiPada || '').slice(0, 10) <= base(t)).length;
  const act = a.filter((t) => t.status !== 'done');
  const stuck = act.filter((t) => t.status === 'block' || (waiting(t) && t.mulai && t.mulai <= td)).length;
  const full = act.filter((t) => t.pic && t.mulai && t.tenggat).length;
  const soon = act.filter((t) => t.tenggat && t.tenggat >= td && t.tenggat <= addDays(td, 14)),
    bad = soon.filter(
      (t) => t.status === 'block' || waiting(t) || (t.status === 'todo' && t.mulai && t.mulai < td),
    ).length;
  return [
    [
      'Ketepatan jadwal',
      sc(due.length ? ont / due.length : null),
      due.length
        ? `${ont} dari ${due.length} tugas yang tenggat awalnya sudah lewat selesai tepat waktu`
        : 'Belum ada tugas jatuh tempo',
    ],
    [
      'Pencapaian milestone',
      sc(msd.length ? mso / msd.length : null),
      msd.length
        ? `${mso} dari ${msd.length} milestone jatuh tempo tercapai tepat waktu`
        : 'Belum ada milestone jatuh tempo',
    ],
    [
      'Kelancaran',
      sc(act.length ? 1 - stuck / act.length : null),
      act.length ? `${stuck} dari ${act.length} tugas aktif terkendala atau menunggu` : 'Tidak ada tugas aktif',
    ],
    [
      'Kelengkapan rencana',
      sc(act.length ? full / act.length : null),
      act.length
        ? `${full} dari ${act.length} tugas aktif punya PIC, tanggal mulai, dan tenggat`
        : 'Tidak ada tugas aktif',
    ],
    [
      'Kesiapan 14 hari ke depan',
      sc(soon.length ? 1 - bad / soon.length : null),
      soon.length
        ? `${soon.length - bad} dari ${soon.length} tugas bertenggat 14 hari ke depan berjalan normal`
        : 'Tidak ada tenggat 14 hari ke depan',
    ],
  ];
}
const rating = (sid) => {
  const v = attrs(sid)
    .map((x) => x[1])
    .filter((x) => x != null);
  return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null;
};
const pIndex = (P) => {
  const v = P.map((s) => rating(s.id)).filter((x) => x != null);
  return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null;
};
const fmt1 = (x) => (x == null ? '–' : String(x).replace('.', ','));
function form5(sid) {
  const a = S.tasks.filter((t) => t.subgrup === sid),
    td = today(),
    out = [];
  for (let i = 4; i >= 0; i--) {
    const e = addDays(td, -7 * i),
      s = addDays(e, -6);
    const w = a.filter((t) => base(t) && base(t) >= s && base(t) <= e && base(t) <= td);
    if (!w.length) {
      out.push(['na', '–', `${dmy(s)}–${dmy(e)}: tidak ada tenggat`]);
      continue;
    }
    const ok = w.filter((t) => t.status === 'done' && (t.selesaiPada || '').slice(0, 10) <= base(t)).length;
    out.push(
      ok === w.length
        ? ['hi', 'T', `${dmy(s)}–${dmy(e)}: semua ${w.length} tepat waktu`]
        : ok === 0
          ? ['lo', 'M', `${dmy(s)}–${dmy(e)}: ${w.length} tenggat meleset`]
          : ['mid', 'S', `${dmy(s)}–${dmy(e)}: ${ok} dari ${w.length} tepat waktu`],
    );
  }
  return out;
}
const formH = (sid) =>
  `<span class="frm">${form5(sid)
    .map(([c, l, t]) => `<i class="${c}" title="${esc(t)}">${l}</i>`)
    .join('')}</span>`;
function reason(s) {
  const a = S.tasks.filter((t) => t.subgrup === s.id),
    td = today(),
    lm = a.filter((t) => t.milestone && isLate(t)),
    lt = a.filter((t) => isLate(t) && !t.milestone),
    bl = a.filter((t) => t.status === 'block');
  const r = [];
  if (lm.length) r.push(`milestone "${lm[0].judul}" lewat ${dd(lm[0].tenggat, td)} hari`);
  if (s.target && s.target < td && a.some((t) => t.status !== 'done'))
    r.push('target program ' + dmy(s.target) + ' terlewati');
  if (lt.length) r.push(lt.length + ' tugas lewat tenggat');
  if (bl.length) r.push(bl.length + ' tugas terkendala');
  return r.join(' · ');
}
let _ids = null,
  _ping = false;
const LICO = {
  chart:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  doc: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h7l5 5v13H7z M14 3v5h5 M10 13h6 M10 17h6" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  calc: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 7h8M8 12h2M12 12h2M16 12h0M8 16h2M12 16h2M16 16h0" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  folder:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h6l2 2h10v11H3z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
  link: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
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
function drawLinks() {
  const L = (S.tautan || []).filter((x) => /^https:\/\//i.test(x.url || ''));
  $('lnk').innerHTML = `<span>Tautan penting</span>${
    L.map((x) => {
      const [ic, cl] = licon(x);
      return `<a href="${esc(x.url)}" target="_blank" rel="noopener" title="${esc(x.nama + (x.ket ? ' · ' + x.ket : ''))}"><b class="lic ${cl}">${LICO[ic]}</b><span class="lt"><strong>${esc(x.nama)}</strong><small>${esc(x.ket || lhost(x.url))}</small></span><i class="lgo" aria-hidden="true">↗</i></a>`;
    }).join('') || '<small class="note">Belum ada tautan.</small>'
  }${me.role === 'superadmin' ? '<button type="button" class="lk" data-lnkset>Kelola tautan</button>' : ''}`;
  $('lnk').onclick = (e) => {
    if (e.target.closest('[data-lnkset]')) go('akses');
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
    nAct = _L.filter((m) => kindOf(m) === 'act').length,
    nInf = _L.length - nAcc - nAct;
  const n = nAcc + nAct,
    d = new Date(Date.now() + 7 * 36e5),
    cs = secOf(view);
  $('nav').innerHTML = SECT.filter((sc) => kidsOf(sc).length)
    .map(
      (sc) =>
        `<button type="button" data-sec="${sc[0]}" aria-current="${cs === sc ? 'page' : 'false'}">${esc(secLabel(sc))}${sc[0] === 'kotak' && n && me.role !== 'viewer' ? `<span class="nb">${n}</span>` : ''}</button>`,
    )
    .join('');
  drawSub();
  drawLinks();
  $('who').textContent = me.nama;
  $('whoRole').textContent =
    roleName(me.role) +
    (me.grup && me.grup.length && me.role !== 'superadmin'
      ? ' · ' +
        me.grup
          .map((g) => gById(g)?.nama)
          .filter(Boolean)
          .join(', ')
      : '');
  $('tdate').textContent = HARI[d.getUTCDay()] + ', ' + dmy(today());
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
  const vw = me.role === 'viewer';
  $('need').textContent = vw
    ? 'Mode baca: Viewer'
    : [nAcc ? nAcc + ' persetujuan' : '', nAct ? nAct + ' tindakan' : '', nInf ? nInf + ' notifikasi' : '']
        .filter(Boolean)
        .join(' · ') || 'Semua beres';
  $('need').className = 'need' + (n && !vw ? ' on' : '');
  {
    const P = progs(),
      H = P.map((x) => health(x.id)[0]),
      cn = (k) => H.filter((h) => h === k).length,
      T = S.tasks.filter(inScope),
      td0 = today(),
      msd = T.filter((t) => t.milestone && base(t) && base(t) <= td0),
      mso = msd.filter((t) => t.status === 'done' && (t.selesaiPada || '').slice(0, 10) <= base(t)).length;
    $('idx').innerHTML =
      `<span>Status program</span><div class="hcnt"><b class="lo">${cn('off')}</b><small>Delay</small><b class="mid">${cn('risk')}</b><small>At risk</small><b class="hi">${cn('ok') + cn('done')}</b><small>On track</small></div><small class="note">Milestone tercapai ${mso} dari ${msd.length} · ${scope ? esc(gLabel(gById(scope))) : 'semua portofolio'}</small>`;
    $('idx').onclick = () => go(staff(me) ? 'program' : 'strategis');
    $('idx').setAttribute('role', 'button');
    $('idx').tabIndex = 0;
  }
  $('vt').textContent = cs ? secLabel(cs) : '';
  $('vsub').textContent = SUBT[view] || '';
}
function render() {
  if (!me) return;
  window.i18nSync && i18nSync(S);
  if (!okView(view)) view = home();
  {
    const cs = secOf(view);
    if (cs) LASTV[cs[0]] = view;
  }
  renderChrome();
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
    pengguna: vUsers,
    aktivitas: vLog,
    akses: vAkses,
  })[view]($('view'));
}
document.querySelectorAll('[data-lang]').forEach((b) => {
  b.setAttribute('aria-pressed', String(b.dataset.lang === (window.LANG || 'id')));
  b.onclick = () => {
    if (b.dataset.lang !== (window.LANG || 'id')) setLang(b.dataset.lang);
  };
});
$('need').onclick = () => {
  if (me && me.role !== 'viewer') go('kotak');
};
$('nav').onclick = (e) => {
  const b = e.target.closest('[data-sec]');
  if (!b) return;
  const sc = SECT.find((x) => x[0] === b.dataset.sec),
    k = kidsOf(sc);
  go(LASTV[sc[0]] && k.includes(LASTV[sc[0]]) ? LASTV[sc[0]] : k[0]);
};
function subItems() {
  const cs = secOf(view);
  if (!cs) return [];
  const out = [];
  kidsOf(cs).forEach((k) => {
    if (k === 'tugas')
      [['papan', 'Kanban'], ['daftar', 'Daftar'], ...(me.role === 'superadmin' ? [['tagar', 'Tag']] : [])].forEach(
        ([l, t]) => out.push({ v: 'tugas', lay: l, t, on: view === 'tugas' && TF.layout === l }),
      );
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
        `<button type="button" role="tab" data-sv="${x.v}"${x.lay ? ` data-sl="${x.lay}"` : ''} aria-pressed="${x.on}">${esc(x.t)}</button>`,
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
$('pwBtn').onclick = () => changePw(false);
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
    el.textContent =
      'Tersimpan ' +
      new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) +
      ' · sama untuk semua pengguna.';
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
