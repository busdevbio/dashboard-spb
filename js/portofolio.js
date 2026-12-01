// Menu Portofolio: target mingguan per program (tampilan Minggu ini & Peta target), form target, evaluasi.
// Spec: docs/spec-portofolio-target-mingguan.md §5. Semua aksi target lewat RPC (DB.tugas): tambah_target,
// ubah_target, hapus_target, evaluasi_target. Hak akses & aturan dijaga server (is_manager(), trigger jaga_target).
// Classic script: berbagi lingkup global dengan core.js, db.js, dan file js/ lain.

// ---- pilihan tampilan (portofolio, tampilan, rentang peta) disimpan per browser ----
const PF = (() => {
  let o = {};
  try {
    o = JSON.parse(localStorage.getItem('spbPortofolio') || '{}') || {};
  } catch (e) {}
  return { porto: o.porto || '', mode: o.mode === 'peta' ? 'peta' : 'minggu', rq: o.rq || '', minggu: '', buka: '' };
})();
function pfSimpan() {
  try {
    localStorage.setItem('spbPortofolio', JSON.stringify({ porto: PF.porto, mode: PF.mode, rq: PF.rq }));
  } catch (e) {}
}
// batas jumlah target per minggu sebelum peringatan lunak (nilai uji coba)
const BATAS_TARGET_MINGGU = 8;
const pfTops = () => tops().filter((g) => (!PF.porto || g.id === PF.porto) && (!scope || g.id === topId(scope)));
const pfProgs = (g) => subs(g.id).filter((s) => !scope || scope === g.id || s.id === scope);
// buka Portofolio pada minggu & kartu target tertentu (dipakai menu lain)
function bukaTarget(id) {
  const g = tgById(id);
  if (!g) return;
  PF.mode = 'minggu';
  PF.minggu = g.minggu;
  PF.buka = id;
  PF.gulir = true;
  if (PF.porto && PF.porto !== topId(g.prog)) PF.porto = '';
  pfSimpan();
  go('program');
}
const dibawaKe = (g) => (S.targets || []).find((x) => x.asal === g.id);

// ---- kartu target ----
function tcardT(x) {
  const s = gById(x.prog) || { kode: '?', nama: '' },
    T = tugasTarget(x.id),
    nOk = T.filter(selesaiOk).length,
    kd = T.filter(adaKendala).length,
    lt = T.filter(isLate).length,
    st = statusTarget(x),
    on = PF.buka === x.id;
  return `<article class="tgk${on ? ' on' : ''}" style="--c:${esc(colorOf(x.prog))}" data-tg="${esc(x.id)}">
<div class="tgh" role="button" tabindex="0" aria-expanded="${on}" data-tgt="${esc(x.id)}">
<div class="tg1"><span class="code">${esc(kodeTarget(x))}</span><span class="tgp">${esc(s.nama)}</span>${x.milestone ? '<span class="msk" title="Milestone">◆</span>' : ''}${x.kaliDibawa ? `<span class="tgb" title="Dibawa dari minggu sebelumnya">dibawa ${x.kaliDibawa}×</span>` : ''}${st !== 'berjalan' ? `<span class="tgs ${st}">${stgName(st)}</span>` : ''}</div>
${isDiam(x.prog) ? `<p class="note warnc">⚠ Program diam: tidak ada aktivitas tugas sejak ${dmy(aktivitasTerakhir(x.prog))}</p>` : ''}
<p class="tgsas">${esc(x.sasaran)}</p>
<p class="note tgsb"><b>Selesai bila:</b> ${esc(x.selesaiBila)}</p>
<div class="tgf"><span class="who">PIC ${esc(uName(x.pic))}</span><span class="tgpr"><span class="pb"><i style="width:${T.length ? ((nOk / T.length) * 100).toFixed(1) : 0}%"></i></span><span>${nOk}/${T.length} tugas oke</span></span>${kd ? `<span class="bad">🚩 ${kd}</span>` : ''}${lt ? `<span class="bad">${lt} lewat deadline</span>` : ''}</div>
</div>${on ? tgRinci(x, T) : ''}</article>`;
}
// rincian di bawah kartu: daftar tugas, tambah tugas, blok evaluasi, aksi Manager
function tgRinci(x, T) {
  const nOpen = T.filter(isOpen).length,
    baru = dibawaKe(x);
  const rows = [...T]
    .sort((a, b) => isOpen(b) - isOpen(a) || urutTugas(a, b))
    .map(
      (t) =>
        `<tr class="rw" data-id="${esc(t.id)}" tabindex="0"><td class="nw code">${esc(tcode(t))}</td><td>${adaKendala(t) ? '🚩 ' : ''}<b>${esc(t.judul)}</b></td><td>${esc(uName(t.pic))}</td><td class="nw${isLate(t) ? ' bad' : ''}">${dmy(t.tenggat)}${isLate(t) ? ' · lewat ' + lateDays(t) + ' hari' : ''}</td><td class="nw">${kolName(kolomOf(t))}${isOpen(t) ? '' : ' · ' + hasilName(t.hasilTutup)}</td></tr>`,
    )
    .join('');
  let ev = '';
  if (x.hasil)
    ev = `<div class="tgev ${esc(x.hasil)}"><p><span class="tgs ${esc(x.hasil)}">${stgName(x.hasil)}</span> <span class="note">dievaluasi ${esc(uName(x.evalOleh))} · ${esc(wib(x.evalPada))}</span></p>${x.catatanEval ? `<p>${esc(x.catatanEval)}</p>` : ''}${baru ? `<p class="note">Dibawa ke <button type="button" class="lk" data-ke="${esc(baru.id)}">${esc(kodeTarget(baru))}</button></p>` : ''}${x.hasil === 'tercapai' && nOpen ? `<p class="note warnc">Masih ada ${nOpen} tugas open di target ini.</p>` : ''}</div>`;
  else if (can.target() && bisaEval(x))
    ev = `<div class="tgev"><p><b>Evaluasi target</b> <span class="note">(${statusTarget(x) === 'menunggu_evaluasi' ? 'menunggu evaluasi' : 'mulai Jumat ' + dmy(jumatOf(x.minggu))})</span></p><div class="row">${STG.slice(
      3,
    )
      .map(([k, l]) => `<button type="button" class="btn g sm" data-ev="${k}">${l}</button>`)
      .join('')}</div></div>`;
  else if (!x.hasil)
    ev = `<p class="note">Evaluasi oleh Manager mulai Jumat ${dmy(jumatOf(x.minggu))}. Hasil target tidak dihitung otomatis dari tugas.</p>`;
  const kelola =
    can.target() && !x.hasil
      ? `<button type="button" class="btn g sm" data-tedit="${esc(x.id)}">Ubah target</button>`
      : '';
  return `<div class="tgr">${rows ? `<div class="scroll"><table><thead><tr><th>Kode</th><th>Judul</th><th>PIC</th><th>Deadline</th><th>Status</th></tr></thead><tbody>${rows}</tbody></table></div>` : '<p class="empty">Belum ada tugas untuk target ini.</p>'}
${targetBuka(x) && can.create(x.prog) ? `<button type="button" class="lk" data-tbaru="${esc(x.id)}">+ Tambah tugas untuk target ini</button>` : ''}
${ev}${kelola ? `<div class="row">${kelola}</div>` : ''}</div>`;
}

// ---- tampilan Minggu ini ----
function pfMinggu(G, W) {
  const m = PF.minggu,
    adaSama = (S.targets || []).length > 0;
  const kosong = !adaSama
    ? `<div class="panel pfkosong">${
        can.target()
          ? `<h2>Buat target pertama minggu ini</h2><p class="note">Target = hasil yang ingin dicapai satu program dalam satu minggu (Senin–Jumat), dengan definisi "Selesai bila". Tugas dikaitkan ke target lewat form tugas.</p><button class="btn y" type="button" data-tadd>+ Tambah target</button>`
          : '<p class="empty">Belum ada target minggu ini.</p>'
      }</div>`
    : '';
  return (
    kosong +
    G.map((g) => {
      const ps = pfProgs(g),
        ids = new Set(ps.map((s) => s.id)),
        Wg = W.filter((x) => ids.has(x.prog)),
        tanpa = ps.filter((s) => !Wg.some((x) => x.prog === s.id)),
        luar = S.tasks.filter((t) => isOpen(t) && !t.target && ids.has(t.subgrup)).length,
        diam = tanpa.filter((s) => isDiam(s.id));
      const nP = new Set(Wg.map((x) => x.prog)).size;
      return `<section class="pg pfs"><div class="pgh" style="--c:${esc(g.warna)}"><h2>${esc(gLabel(g))}</h2><span class="note">${Wg.length} target · ${nP} dari ${ps.length} program${g.wajib ? '' : ' · tidak wajib punya target'}</span></div>
${Wg.length ? `<div class="cards tgc">${Wg.map(tcardT).join('')}</div>` : adaSama && !(g.wajib && tanpa.length) ? `<p class="note">${m < mingguIni() ? 'Tidak ada target pada minggu ini.' : 'Belum ada target minggu ini.'}</p>` : ''}
${g.wajib && tanpa.length && adaSama ? `<p class="pfl"><span>Tanpa target minggu ini:</span> ${tanpa.map((s) => `<button type="button" class="lk${isDiam(s.id) ? ' warnc' : ''}" data-sgp="${esc(s.id)}" title="${esc(gLabel(s) + (isDiam(s.id) ? ' · program diam' : ''))}">${esc(s.kode)}${isDiam(s.id) ? ' ⚠' : ''}</button>`).join(', ')}</p>` : ''}
${!g.wajib && diam.length ? `<p class="pfl warnc">⚠ Program diam: ${diam.map((s) => esc(s.kode)).join(', ')}</p>` : ''}
${luar ? `<p class="pfl"><button type="button" class="lk" data-luar="${esc(g.id)}">Tugas di luar target: ${luar} tugas open</button></p>` : ''}</section>`;
    }).join('')
  );
}

// ---- tampilan Peta target: baris = program, kolom = minggu ----
const PETA_RQ = [
  ['', '8 minggu'],
  ['q', 'Kuartal ini'],
  ['6b', '6 bulan'],
];
function petaMinggu() {
  const mi = mingguIni();
  let a = addDays(mi, -21),
    b = addDays(mi, 28);
  if (PF.rq === 'q') {
    const td = today(),
      q0 = td.slice(0, 5) + String(Math.floor((+td.slice(5, 7) - 1) / 3) * 3 + 1).padStart(2, '0') + '-01';
    a = senin(q0);
    b = senin(addDays(awalBulan(q0, 3), -1));
  } else if (PF.rq === '6b') {
    a = addDays(mi, -8 * 7);
    b = addDays(mi, 17 * 7);
  }
  const W = [];
  for (let x = a; x <= b; x = addDays(x, 7)) W.push(x);
  return W;
}
// urutan keparahan untuk sel berisi lebih dari satu target
const ST_BERAT = ['tidak_tercapai', 'menunggu_evaluasi', 'sebagian', 'berjalan', 'rencana', 'tercapai'];
function pfPeta(G) {
  const W = petaMinggu(),
    mi = mingguIni(),
    a = W[0],
    b = W[W.length - 1];
  const T = (S.targets || []).filter((x) => x.minggu >= a && x.minggu <= b);
  const body = G.map((g) => {
    const ps = pfProgs(g).filter((s) => T.some((x) => x.prog === s.id));
    if (!ps.length) return '';
    return (
      `<tr class="pmg"><th colspan="${W.length + 1}" style="--c:${esc(g.warna)}">${esc(gLabel(g))}</th></tr>` +
      ps
        .map(
          (s) =>
            `<tr><th class="pmp" title="${esc(gLabel(s))}"><span class="code">${esc(s.kode)}</span> ${esc(s.nama)}${isDiam(s.id) ? ' <span class="warnc" title="Program diam">⚠</span>' : ''}</th>${W.map(
              (w) => {
                const L = T.filter((x) => x.prog === s.id && x.minggu === w).sort((x, y) => x.no - y.no);
                if (!L.length) return `<td${w === mi ? ' class="now"' : ''}></td>`;
                const sts = L.map(statusTarget),
                  st = ST_BERAT.find((k) => sts.includes(k)),
                  ms = L.some((x) => x.milestone),
                  bw = L.some((x) => x.hasil && x.hasil !== 'tercapai' && dibawaKe(x));
                const tt = L.map((x) => `${kodeTarget(x)}: ${x.sasaran} (${stgName(statusTarget(x))})`).join('\n');
                return `<td${w === mi ? ' class="now"' : ''}><button type="button" class="pmc ${st}" data-cell="${esc(L.map((x) => x.id).join(','))}" title="${esc(tt)}" aria-label="${esc(tt)}">${ms ? '◆' : ''}${L.length > 1 ? `<b>${L.length}</b>` : ''}${bw ? '<i>→</i>' : ''}</button></td>`;
              },
            ).join('')}</tr>`,
        )
        .join('')
    );
  }).join('');
  return `<div class="bar"><span class="seg" role="group" aria-label="Rentang peta">${PETA_RQ.map(([k, l]) => `<button type="button" data-prq="${k}" aria-pressed="${PF.rq === k}">${l}</button>`).join('')}</span><span class="note">${dmy(a)} – ${dmy(jumatOf(b))}</span></div>
${body ? `<div class="panel scroll pmw"><table class="pmt"><thead><tr><th class="pmp">Program</th>${W.map((w) => `<th class="${w === mi ? 'now' : ''}" title="${esc(mgRentang(w))}">${esc(mgLabel(w))}<small>${dmy(w).slice(0, 5)}</small></th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div>` : '<p class="empty">Belum ada target dalam rentang ini.</p>'}`;
}

// ---- menu Portofolio ----
function vProgram(v) {
  v.dataset.v = 'program';
  if (PF.porto && !gById(PF.porto)) PF.porto = '';
  const mi = mingguIni();
  if (!PF.minggu) PF.minggu = mi;
  const m = PF.minggu,
    G = pfTops(),
    P = new Set(G.flatMap(pfProgs).map((s) => s.id)),
    W = (S.targets || []).filter((x) => x.minggu === m && P.has(x.prog)).sort(urutTarget),
    TT = W.flatMap((x) => tugasTarget(x.id)),
    ev = W.filter((x) => x.hasil),
    nTc = ev.filter((x) => x.hasil === 'tercapai').length,
    kd = TT.filter(adaKendala).length,
    blm = TT.filter((t) => !selesaiOk(t)).length;
  const tcKet = !W.length
    ? ''
    : ev.length === W.length
      ? 'semua sudah dievaluasi'
      : ev.length
        ? W.length - ev.length + ' belum dievaluasi'
        : m > mi
          ? 'rencana'
          : m === mi
            ? 'dinilai Jumat ' + dmy(jumatOf(m))
            : 'menunggu evaluasi';
  v.innerHTML = `<div class="bar pfbar"><select id="pfP" aria-label="Portofolio"><option value="">Semua portofolio</option>${tops()
    .map((g) => `<option value="${esc(g.id)}"${g.id === PF.porto ? ' selected' : ''}>${esc(gLabel(g))}</option>`)
    .join(
      '',
    )}</select><span class="pfmg" role="group" aria-label="Pilih minggu"><button type="button" class="btn g sm" data-mg="-1" aria-label="Minggu sebelumnya">‹</button><span class="pfml"><b>${esc(mgLabel(m))}</b> · ${mgRentang(m)}</span><button type="button" class="btn g sm" data-mg="1" aria-label="Minggu berikutnya">›</button>${m !== mi ? '<button type="button" class="lk" data-mg="0">Ke minggu ini</button>' : ''}</span><span class="seg" role="group" aria-label="Tampilan"><button type="button" data-pm="minggu" aria-pressed="${PF.mode === 'minggu'}">Minggu ini</button><button type="button" data-pm="peta" aria-pressed="${PF.mode === 'peta'}">Peta target</button></span><span style="flex:1"></span>${can.target() ? '<button class="btn y" type="button" data-tadd>+ Tambah target</button>' : ''}</div>
<div class="kpis k4"><div class="kp"><span>Target ${esc(mgLabel(m))}</span><b>${W.length}</b><small class="note">${new Set(W.map((x) => x.prog)).size} program</small></div><div class="kp"><span>Tercapai</span><b>${ev.length ? nTc + `<small> / ${ev.length}</small>` : '–'}</b><small class="note">${esc(tcKet)}</small></div><div class="kp"><span>Tugas belum oke</span><b>${blm}<small> / ${TT.length}</small></b><small class="note">tugas untuk target</small></div><div class="kp${kd ? ' alert' : ''}"><span>Kendala 🚩</span><b>${kd}</b><small class="note">pada tugas untuk target</small></div></div>
${PF.mode === 'peta' ? pfPeta(G) : pfMinggu(G, W)}
<details class="panel"><summary>Cara membaca</summary><ul class="howto"><li><b>Target</b> = hasil yang ingin dicapai satu program dalam satu minggu (Senin–Jumat), dengan definisi <b>Selesai bila</b>. Hanya Manager yang membuat, mengubah, dan mengevaluasi target.</li><li><b>Status target</b>: Rencana (minggu depan), Berjalan (minggu ini), Menunggu evaluasi (minggu sudah lewat, belum dievaluasi), lalu hasil evaluasi Manager mulai Jumat: Tercapai, Sebagian, atau Tidak tercapai. Hasil tidak dihitung otomatis dari tugas; bilah progres hanya menunjukkan tugas yang sudah oke.</li><li><b>dibawa n×</b>: target yang belum tercapai dibawa ke minggu berikutnya sebagai target baru; tugas yang masih open ikut pindah.</li><li><b>◆ Milestone</b>: target penting; boleh direncanakan sampai 52 minggu ke depan (target biasa 8 minggu).</li><li><b>⚠ Program diam</b>: ada tugas open, tetapi tidak ada tugas yang dibuat, diubah, atau ditutup lebih dari ${HARI_DIAM} hari.</li><li><b>Tugas di luar target</b>: tugas open yang tidak dikaitkan ke target (rutin, administrasi). Tetap boleh.</li><li><b>Peta target</b>: hijau tercapai, kuning sebagian (→ dibawa), merah tidak tercapai, biru berjalan, garis putus-putus rencana, abu-abu tebal menunggu evaluasi; angka = lebih dari satu target di program dan minggu itu. Rentang 8 minggu = 3 minggu lalu s.d. 4 minggu ke depan; 6 bulan = 8 minggu lalu s.d. 17 minggu ke depan.</li></ul></details>`;
  v.onchange = (e) => {
    if (e.target.id === 'pfP') {
      PF.porto = e.target.value;
      pfSimpan();
      render();
    }
  };
  v.onclick = (e) => {
    const q = (s) => e.target.closest(s);
    let x;
    if ((x = q('[data-mg]'))) {
      const d = +x.dataset.mg;
      PF.minggu = d ? addDays(PF.minggu, 7 * d) : mingguIni();
      PF.buka = '';
      render();
    } else if ((x = q('[data-pm]'))) {
      PF.mode = x.dataset.pm;
      pfSimpan();
      render();
    } else if ((x = q('[data-prq]'))) {
      PF.rq = x.dataset.prq;
      pfSimpan();
      render();
    } else if (q('[data-tadd]')) openTarget(null, { minggu: PF.minggu >= mi ? PF.minggu : mi });
    else if ((x = q('[data-tedit]'))) openTarget(x.dataset.tedit);
    else if ((x = q('[data-ev]'))) openEvaluasi(q('[data-tg]').dataset.tg, x.dataset.ev);
    else if ((x = q('[data-tbaru]'))) {
      const g = tgById(x.dataset.tbaru);
      if (g) openTask(null, { subgrup: g.prog, target: g.id });
    } else if ((x = q('[data-ke]'))) bukaTarget(x.dataset.ke);
    else if ((x = q('[data-cell]'))) openTargetRinci(x.dataset.cell.split(','));
    else if ((x = q('[data-sgp]'))) {
      if (can.target() && PF.minggu >= mi) openTarget(null, { prog: x.dataset.sgp, minggu: PF.minggu });
      else pfKeTugas(x.dataset.sgp, '');
    } else if ((x = q('[data-luar]'))) pfKeTugas(x.dataset.luar, 'none');
    else if ((x = q('[data-id]'))) openTask(x.dataset.id);
    else if ((x = q('[data-tgt]'))) {
      PF.buka = PF.buka === x.dataset.tgt ? '' : x.dataset.tgt;
      render();
    }
  };
  v.onkeydown = (e) => {
    const c = e.target.closest('[data-tgt],[data-id]');
    if (c && e.target === c && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      c.click();
    }
  };
  // dibuka dari menu lain (bukaTarget): gulir ke kartu target
  if (PF.gulir) {
    PF.gulir = false;
    v.querySelector(`[data-tg="${CSS.escape(PF.buka)}"]`)?.scrollIntoView({ block: 'center' });
  }
}
// ke tab Tugas: saring program/portofolio (+ tanpa target)
function pfKeTugas(id, tgt) {
  TF.prog = id;
  TF.tgt = tgt;
  TF.q = '';
  RNG.tugas.dari = RNG.tugas.sampai = RNG.tugas.q = '';
  go('tugas');
}

// ---- form Tambah / Ubah target (Manager) ----
function mgOpts(sel, ms, ext) {
  const mi = mingguIni(),
    n = ms ? 52 : 8,
    L = [];
  for (let i = 0; i <= n; i++) L.push(addDays(mi, i * 7));
  if (ext && !L.includes(ext)) L.unshift(ext);
  return L.map(
    (w) =>
      `<option value="${w}"${w === sel ? ' selected' : ''}>${esc(mgLabel(w))} · ${mgRentang(w)}${w === mi ? ' (minggu ini)' : ''}</option>`,
  ).join('');
}
function openTarget(id, pre) {
  if (!can.target()) return;
  const g = id ? tgById(id) : null;
  if (id && (!g || g.hasil)) return;
  pre = pre || {};
  const T = g ? tugasTarget(g.id) : [],
    mi = mingguIni(),
    d = g
      ? { prog: g.prog, minggu: g.minggu, sasaran: g.sasaran, sb: g.selesaiBila, pic: g.pic, ms: g.milestone }
      : {
          prog: pre.prog || (scope && gById(scope)?.parent ? scope : ''),
          minggu: pre.minggu && pre.minggu >= mi ? pre.minggu : mi,
          sasaran: '',
          sb: '',
          pic: '',
          ms: false,
        };
  modal(
    `<form id="gtF" novalidate>${head(g ? 'Ubah target ' + kodeTarget(g) : 'Tambah target')}
<label for="gtP">Program<select id="gtP" ${T.length ? 'disabled' : ''}>${d.prog ? '' : '<option value="">Pilih program</option>'}${subOpts(d.prog, () => true)}</select></label>${T.length ? '<p class="note">Program tidak bisa diganti karena sudah ada tugas yang tertaut.</p>' : ''}
<label for="gtM">Minggu<select id="gtM">${mgOpts(d.minggu, d.ms, g && g.minggu < mi ? g.minggu : '')}</select></label>
<label for="gtS"><span>Sasaran <span class="note">(hasil yang ingin dicapai, bukan aktivitas)</span></span><input id="gtS" maxlength="300" value="${esc(d.sasaran)}" placeholder="mis. HoA PNRE siap paraf"></label>
<label for="gtB"><span>Selesai bila <span class="note">(wajib)</span></span><textarea id="gtB" maxlength="500" placeholder="mis. draft HoA final sudah dikirim ke PNRE dan disetujui legal">${esc(d.sb)}</textarea></label>
<label for="gtC">PIC target<select id="gtC">${userOpts(d.pic, 'Belum ditentukan')}</select></label>
<label class="ck"><input type="checkbox" id="gtMs" ${d.ms ? 'checked' : ''}> ◆ Milestone <span class="note">(boleh sampai 52 minggu ke depan; target biasa 8 minggu)</span></label>
<p class="note warnc" id="gtW" aria-live="polite"></p><p class="note bad fmsg" role="alert"></p>
<div class="row act"><button class="btn" type="submit">Simpan</button><button class="btn g" type="button" data-close>Batal</button>${g ? `<button class="btn d" type="button" id="gtH" ${T.length ? 'disabled' : ''}>Hapus target</button>` : ''}</div>${g && T.length ? '<p class="note">Target yang sudah punya tugas tidak bisa dihapus.</p>' : ''}</form>`,
    (b) => {
      const q = (s) => b.querySelector(s);
      let yakin = false;
      q('#gtMs').onchange = () => {
        q('#gtM').innerHTML = mgOpts(q('#gtM').value, q('#gtMs').checked, g && g.minggu < mi ? g.minggu : '');
        yakin = false;
      };
      q('#gtM').onchange = () => {
        yakin = false;
        q('#gtW').textContent = '';
      };
      q('#gtH')?.addEventListener('click', async (e) => {
        const x = e.currentTarget;
        if (x.dataset.arm !== '1') {
          x.dataset.arm = '1';
          x.textContent = 'Yakin hapus?';
          return;
        }
        const btns = [...b.querySelectorAll('button')];
        btns.forEach((y) => (y.disabled = true));
        try {
          await DB.tugas('hapus_target', { p_id: g.id });
          closeM();
          toast('Target ' + kodeTarget(g) + ' dihapus.');
        } catch (err) {
          btns.forEach((y) => (y.disabled = false));
          q('.fmsg').textContent = err.message;
        }
      });
      q('#gtF').onsubmit = (e) => {
        e.preventDefault();
        const m = q('.fmsg'),
          prog = q('#gtP').value,
          mg = q('#gtM').value,
          sas = q('#gtS').value.trim(),
          sb = q('#gtB').value.trim(),
          pic = q('#gtC').value,
          ms = q('#gtMs').checked;
        m.textContent = '';
        if (!prog) return (m.textContent = 'Pilih program.');
        if (!sas) return ((m.textContent = 'Sasaran wajib diisi.'), q('#gtS').focus());
        if (!sb) return ((m.textContent = '"Selesai bila" wajib diisi.'), q('#gtB').focus());
        const nMg = (S.targets || []).filter((x) => x.minggu === mg && (!g || x.id !== g.id)).length;
        if ((!g || g.minggu !== mg) && nMg >= BATAS_TARGET_MINGGU && !yakin) {
          yakin = true;
          q('#gtW').textContent =
            `Lebih dari ${BATAS_TARGET_MINGGU} target ${mgLabel(mg)}. Yakin semuanya prioritas? Tekan Simpan sekali lagi untuk tetap menyimpan.`;
          return;
        }
        if (!g) {
          aksiTugas(
            b,
            'tambah_target',
            {
              p_program_id: prog,
              p_minggu: mg,
              p_sasaran: sas,
              p_selesai_bila: sb,
              p_pic_id: pic || null,
              p_milestone: ms,
            },
            'menambah target',
            sas,
            (r) => 'Target ' + (r && r.kode ? r.kode + ' ' : '') + 'tersimpan.',
          );
          return;
        }
        const ch = {};
        if (prog !== g.prog) ch.program_id = prog;
        if (mg !== g.minggu) ch.minggu = mg;
        if (sas !== g.sasaran) ch.sasaran = sas;
        if (sb !== g.selesaiBila) ch.selesai_bila = sb;
        if (pic !== g.pic) ch.pic_id = pic || null;
        if (ms !== g.milestone) ch.milestone = ms;
        if (!Object.keys(ch).length) return closeM();
        aksiTugas(b, 'ubah_target', { p_id: g.id, p_perubahan: ch }, 'memperbarui target', sas, 'Tersimpan.');
      };
    },
  );
}

// ---- evaluasi target (Manager, mulai Jumat) ----
function openEvaluasi(id, hasil) {
  const g = tgById(id);
  if (!g || !can.target() || !bisaEval(g)) return;
  const nOpen = tugasTarget(g.id).filter(isOpen).length;
  modal(
    `<form id="evF" novalidate>${head('Evaluasi target ' + kodeTarget(g))}<p><b>${esc(g.sasaran)}</b></p><p class="note">Selesai bila: ${esc(g.selesaiBila)}</p>
<fieldset class="hasil"><legend>Hasil</legend>${STG.slice(3)
      .map(
        ([k, l]) =>
          `<label class="ck"><input type="radio" name="evH" value="${k}" ${k === hasil ? 'checked' : ''}> ${l}</label>`,
      )
      .join('')}</fieldset>
<label for="evC"><span>Catatan evaluasi <span class="note" id="evCn"></span></span><textarea id="evC" maxlength="1000" placeholder="Apa yang tercapai, apa yang belum, dan kenapa"></textarea></label>
<label class="ck"><input type="checkbox" id="evB"> Bawa ke minggu berikutnya <span class="note">(target baru; tugas open ikut pindah)</span></label>
<p class="note warnc" id="evW"></p><p class="note bad fmsg" role="alert"></p>
<div class="row act"><button class="btn" type="submit">Simpan evaluasi</button><button class="btn g" type="button" data-close>Batal</button></div></form>`,
    (b) => {
      const q = (s) => b.querySelector(s),
        sync = () => {
          const h = (q('[name=evH]:checked') || {}).value || '',
            pen = h === 'tercapai';
          q('#evB').disabled = !h || pen;
          q('#evB').checked = !!h && !pen;
          q('#evCn').textContent = h && !pen ? '(wajib bila tidak tercapai penuh)' : '(opsional)';
          q('#evW').textContent =
            pen && nOpen ? `Masih ada ${nOpen} tugas open; tugas tetap tertaut ke target ini.` : '';
        };
      b.querySelectorAll('[name=evH]').forEach((x) => (x.onchange = sync));
      sync();
      q('#evF').onsubmit = (e) => {
        e.preventDefault();
        const m = q('.fmsg'),
          h = (q('[name=evH]:checked') || {}).value,
          c = q('#evC').value.trim(),
          bw = q('#evB').checked;
        if (!h) return (m.textContent = 'Pilih hasil.');
        if (h !== 'tercapai' && !c)
          return ((m.textContent = 'Catatan wajib diisi bila target tidak tercapai penuh.'), q('#evC').focus());
        aksiTugas(
          b,
          'evaluasi_target',
          { p_id: g.id, p_hasil: h, p_catatan: c, p_bawa: bw },
          'mengevaluasi target ' + kodeTarget(g) + ' (' + stgName(h).toLowerCase() + ')',
          g.sasaran,
          (r) => {
            const baru = Array.isArray(r) ? r[1] : null;
            return 'Evaluasi tersimpan.' + (baru && baru.kode ? ' Dibawa ke ' + baru.kode + '.' : '');
          },
        );
      };
    },
  );
}

// ---- rincian target (klik sel Peta target) ----
function openTargetRinci(ids) {
  const L = ids
    .map(tgById)
    .filter(Boolean)
    .sort((a, b) => a.no - b.no);
  if (!L.length) return;
  modal(
    `<div id="tgR">${head(L.length > 1 ? L.length + ' target · ' + gLabel(gById(L[0].prog) || { nama: '' }) + ' · ' + mgLabel(L[0].minggu) : 'Target ' + kodeTarget(L[0]))}${L.map(
      (x) => {
        const T = tugasTarget(x.id),
          st = statusTarget(x),
          baru = dibawaKe(x);
        return `<section class="tgd"><p><span class="code">${esc(kodeTarget(x))}</span> <span class="tgs ${st}">${stgName(st)}</span>${x.milestone ? ' <span class="msk" title="Milestone">◆</span>' : ''}${x.kaliDibawa ? ` <span class="tgb">dibawa ${x.kaliDibawa}×</span>` : ''} <span class="note">${esc(gLabel(gById(x.prog) || { nama: '' }))} · ${mgRentang(x.minggu)} · PIC ${esc(uName(x.pic))}</span></p>
<p class="tgsas">${esc(x.sasaran)}</p><p class="note"><b>Selesai bila:</b> ${esc(x.selesaiBila)}</p>
${x.hasil ? `<p><b>Hasil:</b> ${stgName(x.hasil)}${x.catatanEval ? ' — ' + esc(x.catatanEval) : ''} <span class="note">(${esc(uName(x.evalOleh))}, ${esc(wib(x.evalPada))})</span></p>` : ''}${baru ? `<p class="note">Dibawa ke ${esc(kodeTarget(baru))}</p>` : ''}${x.asal && tgById(x.asal) ? `<p class="note">Dibawa dari ${esc(kodeTarget(tgById(x.asal)))}</p>` : ''}
${T.length ? `<ul class="att">${T.map((t) => `<li><button type="button" data-rt="${esc(t.id)}"><b>${esc(t.judul)}</b><span><span class="code">${esc(tcode(t))}</span> · ${esc(uName(t.pic))} · ${dmy(t.tenggat)} · ${kolName(kolomOf(t))}${adaKendala(t) ? ' · 🚩' : ''}</span></button></li>`).join('')}</ul>` : '<p class="note">Belum ada tugas untuk target ini.</p>'}
<div class="row"><button type="button" class="btn g sm" data-lihat="${esc(x.id)}">Lihat di Minggu ini</button>${can.target() && !x.hasil ? `<button type="button" class="btn g sm" data-ubh="${esc(x.id)}">Ubah target</button>` : ''}${can.target() && bisaEval(x) ? `<button type="button" class="btn sm" data-evl="${esc(x.id)}">Evaluasi</button>` : ''}</div></section>`;
      },
    ).join('')}<div class="row act"><button class="btn g" type="button" data-close>Tutup</button></div></div>`,
    (b) => {
      b.querySelector('#tgR').onclick = (e) => {
        const q = (s) => e.target.closest(s);
        let x;
        if ((x = q('[data-rt]'))) openTask(x.dataset.rt);
        else if ((x = q('[data-ubh]'))) openTarget(x.dataset.ubh);
        else if ((x = q('[data-evl]'))) openEvaluasi(x.dataset.evl, '');
        else if ((x = q('[data-lihat]'))) {
          closeM();
          bukaTarget(x.dataset.lihat);
        }
      };
    },
  );
}
