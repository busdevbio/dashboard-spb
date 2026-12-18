// Portofolio › Project (spec customer oriented §6.2): daftar project per portofolio, Pipeline per template tahap,
// halaman project (tahap, target kunci & pendukung, activity open, riwayat stakeholder), dan aksi target kunci
// (jadwalkan, tandai tercapai dengan bukti). Semua tulis lewat RPC (DB.tugas); hak menulis: Manager.
// Classic script: berbagi lingkup global; dimuat sebelum app.js, memakai fungsi project.js/portofolio.js saat dipanggil.

const PJ = { v: 'daftar', q: '', sh: '', lk: '', pic: '', st: 'aktif+', tpl: '', buka: '' };
// jenis pekerjaan yang ikut tercatat di riwayat stakeholder bila activity-nya ditutup
const JENIS_RIWAYAT = ['rapat_koordinasi', 'persuratan_nota_dinas', 'survei_uji_lapangan', 'hoa_mou_pks'];
const PJ_STATUS = [
  ['aktif+', 'Aktif + ditunda'],
  ['aktif', 'Aktif'],
  ['ditunda', 'Ditunda'],
  ['dihentikan', 'Dihentikan'],
  ['semua', 'Semua status'],
];

const namaTahap = (x) => (tahapById(x.tahap) || {}).nama || x.sasaran;
const diterima = (t) => t.keadaan === 'closed' && t.review === 'ok';
const shUtama = (s) => {
  const L = (s.stakeholder || []).map((id) => masterById('sh', id)).filter(Boolean);
  return L.length ? L[0].nama + (L.length > 1 ? ' +' + (L.length - 1) : '') : '–';
};
const lokTeks = (s) => {
  const L = (s.lokasi || []).map((id) => masterById('lk', id)).filter(Boolean);
  return L.length ? L[0].nama + (L.length > 1 ? ' +' + (L.length - 1) : '') : '–';
};
function infoTahap(s) {
  const K = kunciOf(s.id),
    lulus = K.filter((x) => x.hasil === 'tercapai');
  return {
    K,
    n: lulus.length,
    N: K.length,
    next: K.find((x) => x.hasil !== 'tercapai'),
    last: lulus[lulus.length - 1],
  };
}
const barTahap = (K) =>
  `<span class="pjbar" aria-hidden="true">${K.map((x) => `<i class="${x.hasil === 'tercapai' ? 'ok' : ''}"></i>`).join('')}</span>`;
function terakhirProject(sid) {
  let best = null;
  S.tasks.forEach((t) => {
    if (t.subgrup !== sid) return;
    const d = [tglWIB(t.dibuatPada), tglWIB(t.diubahPada), tglTutup(t)].reduce((a, x) => (x && x > a ? x : a), '');
    if (d && (!best || d > best.d)) best = { d, t };
  });
  return best;
}
const potong = (t, n) => (t.length > n ? t.slice(0, n - 1) + '…' : t);

// pilihan project di form target: project inisiatif aktif per portofolio
function projOptsGrup(sel) {
  const ok = (s) => isInisiatif(s) && ((s.status || 'aktif') === 'aktif' || s.id === sel);
  return (
    (sel ? '' : '<option value="">Pilih project</option>') +
    tops()
      .map((g) => {
        const L = subs(g.id).filter(ok);
        return L.length
          ? `<optgroup label="${esc(gLabel(g))}">${L.map((s) => `<option value="${esc(s.id)}"${s.id === sel ? ' selected' : ''}>${esc(s.nama)} · ${esc(shUtama(s))}</option>`).join('')}</optgroup>`
          : '';
      })
      .join('')
  );
}
// kartu ringkasan project di form target
function ringkasProject(id) {
  const s = id ? gById(id) : null;
  if (!s || !isInisiatif(s)) return '<div class="pjrs pjrs0">Pilih project untuk melihat ringkasannya.</div>';
  const T = infoTahap(s),
    pf = gById(s.parent);
  return `<div class="pjrs"><dl><dt>Portofolio</dt><dd>${esc(pf ? gLabel(pf) : '')}</dd><dt>Stakeholder utama</dt><dd>${esc(shUtama(s))}</dd><dt>Lokasi</dt><dd>${esc(lokTeks(s))}</dd><dt>PIC project</dt><dd>${s.picProj ? esc(uName(s.picProj)) : '–'}</dd></dl>${
    T.N
      ? `<div class="pjrs-t">${barTahap(T.K)}<span>Tahap ${T.n}/${T.N}${T.last ? ' · ' + esc(namaTahap(T.last)) : ''}</span></div>${
          T.next
            ? `<div class="pjrs-n">Milestone berikutnya: ◆ ${esc(namaTahap(T.next))} · ${T.next.minggu ? 'rencana ' + esc(mgLabel(T.next.minggu)) : 'belum dijadwalkan'}</div>`
            : '<div class="pjrs-n">Semua tahap sudah tercapai.</div>'
        }`
      : ''
  }</div>`;
}

// ---- daftar ----
function pjSaring() {
  const q = PJ.q.trim().toLowerCase(),
    tk = timSaring('pf');
  return pfTops().map((g) => {
    const L = projectsOf(g.id)
      .filter((s) => {
        const st = s.status || 'aktif';
        if (PJ.st === 'aktif+' ? st === 'dihentikan' : PJ.st !== 'semua' && st !== PJ.st) return false;
        if (PJ.sh && !(s.stakeholder || []).includes(PJ.sh)) return false;
        if (PJ.lk && !(s.lokasi || []).includes(PJ.lk)) return false;
        if (PJ.pic && s.picProj !== PJ.pic) return false;
        if (tk && timOf(s.picProj) !== tk) return false;
        if (!q) return true;
        const teks = [
          s.nama,
          ...(s.stakeholder || []).flatMap((id) => {
            const m = masterById('sh', id);
            return m ? [m.nama, ...(m.alias || [])] : [];
          }),
          ...(s.lokasi || []).map((id) => (masterById('lk', id) || {}).nama || ''),
        ]
          .join(' ')
          .toLowerCase();
        return teks.includes(q);
      })
      .sort((a, b) => (a.status === 'aktif' ? 0 : 1) - (b.status === 'aktif' ? 0 : 1));
    return [g, L];
  });
}
function barisDaftar(s) {
  const T = infoTahap(s),
    tr = terakhirProject(s.id),
    hari = tr ? dd(tr.d, today()) : null,
    mi = mingguIni(),
    tg = (S.targets || []).filter((x) => x.prog === s.id && x.minggu === mi).sort(urutTarget)[0],
    tu = tg ? tugasTarget(tg.id) : [],
    pudar = (s.status || 'aktif') !== 'aktif';
  return `<tr class="${pudar ? 'pudar' : ''}"><td><button type="button" class="tb-nama" data-pj="${esc(s.id)}">${esc(s.nama)}</button>${pudar ? ` <span class="lb wait">${esc(statusProjLabel(s.status))}</span>` : ''}<div class="note">${esc(shUtama(s))}</div></td>
<td data-l="Lokasi">${esc(lokTeks(s))}</td>
<td data-l="Tahap">${T.N ? `<b class="num">${T.n}/${T.N}</b> ${T.last ? '· ' + esc(namaTahap(T.last)) : ''}<div>${barTahap(T.K)}</div>` : '<span class="note">–</span>'}</td>
<td data-l="Terakhir dikerjakan">${tr ? `${esc(potong(tr.t.judul, 38))}<div class="note${hari > 30 ? ' warnc' : ''}">${hari ? hari + ' hari lalu' : 'hari ini'}</div>` : '<span class="note">Belum ada activity</span>'}</td>
<td data-l="Target minggu ini (${esc(mgLabel(mi))})">${tg ? `${labelTarget(tg)} ${esc(potong(tg.sasaran, 40))}<div class="note">${tu.filter(diterima).length}/${tu.length} activity diterima</div>` : '<span class="note">–</span>'}</td>
<td data-l="PIC">${s.picProj ? picTarget(s.picProj) : '–'}</td></tr>`;
}
function pjDaftar() {
  const G = pjSaring(),
    ada = G.some(([, L]) => L.length),
    luar = S.tasks.filter(
      (t) => isOpen(t) && (gById(t.subgrup) || {}).jenis === 'tanpa_project' && inScope(t) && tTim(t, timSaring('pf')),
    ),
    tanpa = G.filter(([g]) => !projectsOf(g.id).length).map(([g]) => gLabel(g));
  const tabel = G.filter(([, L]) => L.length)
    .map(
      ([g, L]) =>
        `<div class="pjgrp"><h3><span class="pjdot" style="background:${esc(warnaPf(g))}"></span>${esc(gLabel(g))} <span class="note">${L.length} project</span></h3><div class="panel scroll" style="padding:0"><table class="tbum pjtb"><thead><tr><th>Project · stakeholder utama</th><th>Lokasi</th><th>Tahap</th><th>Terakhir dikerjakan</th><th>Target minggu ini (${esc(mgLabel(mingguIni()))})</th><th>PIC</th></tr></thead><tbody>${L.map(barisDaftar).join('')}</tbody></table></div></div>`,
    )
    .join('');
  const luarHtml = `<div class="pjgrp"><h3>Di luar project <span class="note">pekerjaan sekali selesai · ${luar.length} activity open</span></h3>${
    luar.length
      ? `<div class="panel scroll" style="padding:0"><table class="tbum pjtb"><thead><tr><th>Activity</th><th>Portofolio</th><th>PIC</th><th>Deadline</th><th>Status</th></tr></thead><tbody>${luar
          .sort((a, b) => (a.tenggat || '9').localeCompare(b.tenggat || '9'))
          .slice(0, 8)
          .map(
            (t) =>
              `<tr class="rowk" data-id="${esc(t.id)}" tabindex="0"><td><span class="code">${esc(tcode(t))}</span> ${esc(t.judul)}</td><td data-l="Portofolio">${esc(gLabel(gById(topId(t.subgrup)) || {}))}</td><td data-l="PIC">${t.pic ? picTarget(t.pic) : '–'}</td><td data-l="Deadline">${dmy(t.tenggat)}${isLate(t) ? ' <span class="warnc">lewat</span>' : ''}</td><td data-l="Status"><span class="lb ${lbTugas(t)}">${esc(stTugasTarget(t))}</span></td></tr>`,
          )
          .join(
            '',
          )}</tbody></table></div><p class="note"><button type="button" class="lk" data-luar>Lihat semua di menu Activity (saringan: Tanpa project)</button></p>`
      : '<p class="note">Tidak ada activity open di luar project.</p>'
  }</div>`;
  return `${ada ? tabel : '<div class="panel"><p class="empty">Tidak ada project pada saringan ini.</p></div>'}${luarHtml}${tanpa.length ? `<div class="pjkosong">Belum ada project: ${tanpa.map(esc).join(', ')}.</div>` : ''}`;
}

// ---- pipeline ----
function pjPipeline() {
  const T = (S.templat || []).filter((t) => t.aktif && tahapOf(t.id).length);
  if (!T.length) return '<div class="panel"><p class="empty">Belum ada template tahap.</p></div>';
  if (!T.some((t) => t.id === PJ.tpl)) PJ.tpl = (T.find((t) => PS_ADA(t.id)) || T[0]).id;
  const tahap = tahapOf(PJ.tpl),
    P = pfTops()
      .flatMap((g) => projectsOf(g.id))
      .filter(
        (s) =>
          s.template === PJ.tpl &&
          (s.status || 'aktif') !== 'dihentikan' &&
          (!timSaring('pf') || timOf(s.picProj) === timSaring('pf')),
      ),
    kolom = tahap.map((m) => [m.id, m.nama, []]);
  kolom.push(['_selesai', 'Semua tahap lulus', []]);
  P.forEach((s) => {
    const T2 = infoTahap(s),
      k = T2.next ? kolom.find((c) => c[0] === T2.next.tahap) : kolom[kolom.length - 1];
    (k || kolom[0])[2].push(s);
  });
  const catatan = (s) => {
    if ((s.status || 'aktif') !== 'aktif') return `<span class="lb wait">${esc(statusProjLabel(s.status))}</span>`;
    const ts = S.tasks.filter((t) => t.subgrup === s.id && isOpen(t)),
      lanjut = Math.max(0, ...(S.targets || []).filter((x) => x.prog === s.id).map((x) => x.kaliDibawa || 0)),
      tr = terakhirProject(s.id),
      diam = ts.length && tr && dd(tr.d, today()) > HARI_DIAM;
    if (ts.some(adaKendala)) return `<span class="warnc">${bendera()} Ada kendala</span>`;
    if (diam) return `<span class="warnc">Tanpa gerak ${dd(tr.d, today())} hari</span>`;
    if (lanjut >= 2) return `<span class="warnc">Dilanjutkan ${lanjut}×</span>`;
    return '<span class="note">Berjalan</span>';
  };
  return `<div class="pjpl">${kolom
    .map(
      ([id, nm, L]) =>
        `<section class="pjkol"><h4>${esc(nm)} <span class="num">${L.length}</span></h4>${
          L.length
            ? L.map(
                (s) =>
                  `<button type="button" class="pjkar${(s.status || 'aktif') !== 'aktif' ? ' pudar' : ''}" data-pj="${esc(s.id)}"><small>${esc(gLabel(gById(s.parent) || {}))}</small><b>${esc(s.nama)}</b><span>${esc(shUtama(s))}</span>${catatan(s)}</button>`,
              ).join('')
            : '<p class="pjkos">Kosong</p>'
        }</section>`,
    )
    .join('')}</div>`;
}
const PS_ADA = (tpl) => S.groups.some((g) => isInisiatif(g) && g.template === tpl);

// ---- halaman project ----
function riwayatStakeholder(s) {
  return S.tasks
    .filter((t) => t.subgrup === s.id && t.keadaan === 'closed' && JENIS_RIWAYAT.includes(t.jenisKerja))
    .sort((a, b) => (tglTutup(b) || '').localeCompare(tglTutup(a) || ''))
    .slice(0, 8);
}
function statusKunci(x) {
  if (x.hasil === 'tercapai') return `<span class="tgs tercapai">Tercapai ${dmy(tglWIB(x.evalPada))}</span>`;
  if (!x.minggu) return '<span class="tgs rencana">Belum dijadwalkan</span>';
  return `<span class="tgs ${x.minggu <= mingguIni() ? 'berjalan' : 'rencana'}">${x.minggu <= mingguIni() ? 'Berjalan' : 'Rencana'} · ${esc(mgLabel(x.minggu))}</span>`;
}
function barisPendukung(x) {
  const tu = tugasTarget(x.id);
  return `<div class="pjt"><button type="button" class="pjt-n" data-ke="${esc(x.id)}"><span class="code">${esc(kodeTarget(x))}</span> ${esc(x.sasaran)}</button>${labelTarget(x)}<span class="note">${tu.filter(diterima).length}/${tu.length} activity diterima</span>${x.pic ? picTarget(x.pic) : ''}${can.target() && !x.hasil ? `<button type="button" class="btn g ikb" data-tedit="${esc(x.id)}" title="Ubah target" aria-label="Ubah target">${ikon('ubah')}</button>` : ''}</div>`;
}
function barisKunci(x, aktif) {
  const th = tahapById(x.tahap) || {};
  return `<div class="pjk${aktif ? ' on' : ''}"><div><span class="lb nt">Target kunci</span> <b>◆ ${esc(namaTahap(x))}</b> <span class="code">${esc(kodeKunci(x))}</span><div class="note">${th.buktiWajib ? 'Bukti wajib' : 'Bukti tidak wajib'}${x.hasil === 'tercapai' && x.bukti ? ` · <a href="${esc(x.bukti)}" target="_blank" rel="noopener">Bukti</a>` : ''}</div></div><div class="pjk-r">${statusKunci(x)}${
    can.target() && !x.hasil
      ? `<button type="button" class="btn g sm" data-kjad="${esc(x.id)}">${x.minggu ? 'Jadwalkan ulang' : 'Jadwalkan'}</button><button type="button" class="btn sm" data-kok="${esc(x.id)}">Tandai tercapai</button>`
      : ''
  }</div></div>`;
}
function pjHalaman(s) {
  const T = infoTahap(s),
    pf = gById(s.parent) || {},
    tpl = templatById(s.template),
    sh = (s.stakeholder || []).map((id) => masterById('sh', id)).filter(Boolean),
    lk = (s.lokasi || []).map((id) => masterById('lk', id)).filter(Boolean),
    P = (S.targets || []).filter((x) => x.prog === s.id).sort(urutTarget),
    pend = (kid) => P.filter((x) => (x.menuju || '') === kid),
    lulus = T.K.filter((x) => x.hasil === 'tercapai'),
    sisa = T.K.filter((x) => x.hasil !== 'tercapai'),
    lain = P.filter((x) => !T.K.some((k) => k.id === x.menuju)),
    open = S.tasks
      .filter((t) => t.subgrup === s.id && isOpen(t))
      .sort((a, b) => (a.tenggat || '9').localeCompare(b.tenggat || '9')),
    rw = riwayatStakeholder(s),
    pudar = (s.status || 'aktif') !== 'aktif';
  const seg = T.K.map((x) => {
    const st = x.hasil === 'tercapai' ? 'ok' : x === T.next ? 'now' : '';
    return `<li class="${st}"><b>T${x.urutanTahap}</b><span>${esc(namaTahap(x))}</span><small>${
      x.hasil === 'tercapai'
        ? 'Tercapai ' + dmy(tglWIB(x.evalPada))
        : x === T.next
          ? 'Berikutnya · ' + (x.minggu ? 'rencana ' + esc(mgLabel(x.minggu)) : 'belum dijadwalkan')
          : x.minggu
            ? 'Rencana ' + esc(mgLabel(x.minggu))
            : 'Belum dijadwalkan'
    }</small></li>`;
  }).join('');
  const grup = sisa
    .map((k, i) => {
      const L = pend(k.id),
        ok = L.filter((x) => x.hasil === 'tercapai').length;
      return `<div class="pjgr${k === T.next ? ' on' : ''}"><h4>${k === T.next ? 'Menuju tahap ' + k.urutanTahap : 'Tahap ' + k.urutanTahap} · ◆ ${esc(namaTahap(k))}</h4>${barisKunci(k, k === T.next)}${L.map(barisPendukung).join('')}${L.length ? `<p class="note">Target pendukung ${ok} dari ${L.length} tercapai</p>` : '<p class="note">Belum ada target pendukung.</p>'}</div>`;
    })
    .join('');
  const lulusHtml = lulus.length
    ? `<div class="pjgr"><h4>Tahap lulus · ${lulus.length}</h4>${lulus.map((x) => `<div class="pjk"><div><b>◆ ${esc(namaTahap(x))}</b> <span class="code">${esc(kodeKunci(x))}</span></div><div class="pjk-r"><span class="tgs tercapai">Tercapai ${dmy(tglWIB(x.evalPada))}</span><span class="note">${pend(x.id).length} target pendukung</span>${x.bukti ? `<a href="${esc(x.bukti)}" target="_blank" rel="noopener">Bukti</a>` : ''}</div></div>`).join('')}</div>`
    : '';
  return `<div class="pjh"><nav class="pjcr" aria-label="Jalur"><button type="button" class="lk" data-pjback>Portofolio</button> › <span>${esc(gLabel(pf))}</span> › <b>${esc(s.nama)}</b></nav>
<div class="pjhd"><div><h2>${esc(s.nama)} ${pudar ? `<span class="lb wait">${esc(statusProjLabel(s.status))}</span>` : '<span class="lb ok">Aktif</span>'}</h2>${pudar && s.alasanStatus ? `<p class="note">Alasan: ${esc(s.alasanStatus)}</p>` : ''}</div><div class="pjhb">${can.target() ? `<button type="button" class="btn g" data-pubah="${esc(s.id)}">Ubah project</button><button type="button" class="btn" data-tadd>${ikon('tambah')}Tambah target</button>` : ''}</div></div>
<div class="pjchips"><span><small>Stakeholder</small>${sh.map((m, i) => esc(m.nama) + (i ? '' : ' <i class="lb nt">Utama</i>')).join(', ') || '–'}</span><span><small>Lokasi</small>${lk.map((m) => esc(m.nama)).join(', ') || '–'}</span><span><small>PIC</small>${s.picProj ? picTarget(s.picProj) : '–'}</span><span><small>Template</small>${tpl ? esc(tpl.nama) : '–'}</span></div></div>
<div class="pjg"><div class="pjmain">${T.N ? `<div class="panel"><h2>Tahap · ${T.n} dari ${T.N}</h2><ol class="pjseg">${seg}</ol></div>` : ''}<div class="panel"><h2>Target</h2>${grup}${lulusHtml}${lain.length ? `<div class="pjgr"><h4>Target lain</h4>${lain.map(barisPendukung).join('')}</div>` : ''}${!P.length && !T.K.length ? '<p class="empty">Belum ada target.</p>' : ''}</div></div>
<div class="pjside"><div class="panel"><h2>Activity open <span class="note">${open.length}</span></h2>${
    open.length
      ? `<ul class="pjul">${open
          .slice(0, 10)
          .map(
            (t) =>
              `<li><button type="button" data-id="${esc(t.id)}"><span class="code">${esc(tcode(t))}</span> ${esc(t.judul)}</button><small>${t.pic ? esc(uPendek(t.pic)) : ''} · ${dmy(t.tenggat)}${isLate(t) ? ' · lewat' : ''}${adaKendala(t) ? ' · kendala' : ''}</small></li>`,
          )
          .join('')}</ul>`
      : '<p class="note">Tidak ada activity open.</p>'
  }${can.create(s.id) ? `<button type="button" class="btn g sm" data-tact="${esc(s.id)}">${ikon('tambah')}Tambah activity</button>` : ''}</div>
<div class="panel"><h2>Riwayat stakeholder</h2>${rw.length ? `<ul class="pjul">${rw.map((t) => `<li><button type="button" data-id="${esc(t.id)}">${esc(t.judul)}</button><small>${dmy(tglTutup(t))} · ${esc(jenisKerjaNama(t.jenisKerja))}</small></li>`).join('')}</ul>` : '<p class="note">Belum ada.</p>'}<p class="note">Terisi otomatis dari activity yang ditutup.</p></div></div></div>`;
}

// ---- aksi target kunci ----
function openJadwalKunci(id) {
  const x = (S.kunci || []).find((k) => k.id === id);
  if (!x || !can.target() || x.hasil) return;
  modal(
    `<form id="kjF" novalidate>${head('Jadwalkan ' + kodeKunci(x))}<p class="note">◆ ${esc(namaTahap(x))}</p>
<label for="kjM">Minggu rencana<select id="kjM"><option value="">Belum dijadwalkan</option>${mgOpts(x.minggu || '', true, x.minggu && x.minggu < mingguIni() ? x.minggu : '')}</select></label>
<p class="note bad fmsg" role="alert"></p><div class="row act"><button class="btn" type="submit">Simpan</button><button class="btn g" type="button" data-close>Batal</button></div></form>`,
    (b) => {
      b.querySelector('#kjF').onsubmit = (e) => {
        e.preventDefault();
        aksiTugas(
          b,
          'jadwalkan_target_kunci',
          { p_id: id, p_minggu: b.querySelector('#kjM').value || null },
          'menjadwalkan target kunci',
          x.sasaran,
          'Jadwal tersimpan.',
        );
      };
    },
  );
}
function openKunciTercapai(id) {
  const x = (S.kunci || []).find((k) => k.id === id);
  if (!x || !can.target() || x.hasil) return;
  const th = tahapById(x.tahap) || {};
  modal(
    `<form id="kuF" novalidate>${head('Tandai tercapai ' + kodeKunci(x))}<p class="note">◆ ${esc(namaTahap(x))}</p>
<label for="kuB"><span>Link bukti <span class="note">(${th.buktiWajib ? 'wajib' : 'opsional'}, awali https://)</span></span><input id="kuB" type="url" maxlength="400" placeholder="https://..."></label>${th.buktiKet ? `<p class="note">${esc(th.buktiKet)}</p>` : ''}
<label for="kuC">Catatan (opsional)<textarea id="kuC" maxlength="1000"></textarea></label>
<p class="note bad fmsg" role="alert"></p><div class="row act"><button class="btn" type="submit">Tandai tercapai</button><button class="btn g" type="button" data-close>Batal</button></div></form>`,
    (b) => {
      b.querySelector('#kuF').onsubmit = (e) => {
        e.preventDefault();
        const m = b.querySelector('.fmsg'),
          bukti = b.querySelector('#kuB').value.trim();
        if (th.buktiWajib && !bukti) return (m.textContent = 'Link bukti wajib untuk tahap ini.');
        if (bukti && !linkOk(bukti)) return (m.textContent = 'Link harus diawali https://');
        aksiTugas(
          b,
          'tandai_tercapai',
          { p_id: id, p_catatan: b.querySelector('#kuC').value.trim(), p_bukti_url: bukti || null },
          'menandai target kunci tercapai',
          x.sasaran,
          'Tahap tercapai.',
        );
      };
    },
  );
}

// ---- tampilan utama tab Project ----
function vProjek(v) {
  v.dataset.v = 'program';
  const s = PJ.buka ? gById(PJ.buka) : null;
  if (PJ.buka && !isInisiatif(s)) PJ.buka = '';
  const act = $('vact'),
    mgr = can.target();
  act.innerHTML = PJ.buka
    ? ''
    : `<div class="pfbar">${segTim('pf', timSaring('pf'))}${mgr ? `<button class="btn g" type="button" data-tadd>${ikon('tambah')}Tambah target</button><button class="btn" type="button" data-padd>${ikon('tambah')}Tambah project</button>` : ''}</div>`;
  const semuaP = S.groups.filter((g) => isInisiatif(g) && !g.arsip);
  const orang = [...new Set(semuaP.map((p) => p.picProj).filter(Boolean))],
    pilih = (id, L, sel, ket) =>
      `<label class="fi"><span>${ket}</span><select id="${id}"><option value="">Semua</option>${L.map(([k, n]) => `<option value="${esc(k)}"${k === sel ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label>`;
  const bar = () =>
    `<div class="mbar pjbarf"><label class="mcari"><span>Cari</span><input id="pjq" type="search" placeholder="Project, stakeholder, lokasi" value="${esc(PJ.q)}"></label>${pilih(
      'pjsh',
      masterAktif('sh').map((m) => [m.id, m.nama]),
      PJ.sh,
      'Stakeholder',
    )}${pilih(
      'pjlk',
      masterAktif('lk').map((m) => [m.id, m.nama]),
      PJ.lk,
      'Lokasi',
    )}${pilih(
      'pjpic',
      orang.map((id) => [id, uName(id)]),
      PJ.pic,
      'PIC',
    )}<label class="fi"><span>Status</span><select id="pjst">${PJ_STATUS.map(([k, n]) => `<option value="${k}"${k === PJ.st ? ' selected' : ''}>${n}</option>`).join('')}</select></label><span class="seg" role="group" aria-label="Tampilan"><button type="button" data-pv="daftar" aria-pressed="${PJ.v === 'daftar'}">Daftar</button><button type="button" data-pv="pipeline" aria-pressed="${PJ.v === 'pipeline'}">Pipeline</button></span></div>`;
  const tplSel = () =>
    PJ.v === 'pipeline'
      ? `<label class="fi pjtplf"><span>Template tahap</span><select id="pjtpl">${(S.templat || [])
          .filter((t) => t.aktif && tahapOf(t.id).length)
          .map((t) => `<option value="${esc(t.id)}"${t.id === PJ.tpl ? ' selected' : ''}>${esc(t.nama)}</option>`)
          .join('')}</select></label>`
      : '';
  const isi = () => (PJ.v === 'pipeline' ? tplSel() + pjPipeline() : pjDaftar());
  v.innerHTML = s
    ? pjHalaman(s)
    : `${bar()}<div id="pjbody">${isi()}</div>${semuaP.length ? '' : '<div class="panel pfkosong">' + (mgr ? '<h2>Buat project pertama</h2>' : '<p class="empty">Belum ada project.</p>') + '</div>'}`;
  const gambar = () => {
    const b = $('pjbody');
    if (b) b.innerHTML = isi();
  };
  v.oninput = (e) => {
    if (e.target.id === 'pjq') {
      PJ.q = e.target.value;
      gambar();
    }
  };
  v.onchange = (e) => {
    const m = { pjsh: 'sh', pjlk: 'lk', pjpic: 'pic', pjst: 'st', pjtpl: 'tpl' }[e.target.id];
    if (!m) return;
    PJ[m] = e.target.value;
    if (m === 'tpl') gambar();
    else gambar();
  };
  const klik = (e) => {
    const q = (x) => e.target.closest(x);
    let x;
    if ((x = q('[data-tk="pf"]'))) {
      setTimSaring('pf', x.dataset.tim);
      render();
    } else if ((x = q('[data-pj]'))) {
      PJ.buka = x.dataset.pj;
      render();
      window.scrollTo(0, 0);
    } else if (q('[data-pjback]')) {
      PJ.buka = '';
      render();
    } else if ((x = q('[data-pv]'))) {
      PJ.v = x.dataset.pv;
      render();
    } else if (q('[data-padd]')) openProject(null, scope && !gById(scope).parent ? scope : '');
    else if ((x = q('[data-pubah]'))) openProject(x.dataset.pubah);
    else if (q('[data-tadd]')) openTarget(null, { minggu: mingguIni(), prog: PJ.buka || '' });
    else if ((x = q('[data-tedit]'))) openTarget(x.dataset.tedit);
    else if ((x = q('[data-ke]'))) bukaTarget(x.dataset.ke);
    else if ((x = q('[data-kjad]'))) openJadwalKunci(x.dataset.kjad);
    else if ((x = q('[data-kok]'))) openKunciTercapai(x.dataset.kok);
    else if ((x = q('[data-tact]'))) openTask(null, { subgrup: x.dataset.tact });
    else if (q('[data-luar]')) pfKeTugas('__tanpa', '');
    else if ((x = q('[data-id]'))) openTask(x.dataset.id);
  };
  v.onclick = klik;
  act.onclick = klik;
  v.onkeydown = (e) => {
    const c = e.target.closest('tr[data-id]');
    if (c && e.target === c && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      c.click();
    }
  };
}
