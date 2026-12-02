// Menu Portofolio: target mingguan per program (tab Minggu ini & Peta target), form target, tandai tercapai,
// keputusan akhir minggu. Spec: docs/spec-portofolio-target-mingguan.md §5 (tampilan v2, langkah 2b).
// Semua aksi target lewat RPC (DB.tugas): tambah_target, ubah_target, hapus_target, tandai_tercapai, batal_tercapai,
// putuskan_target. Hak akses & aturan dijaga server (is_manager(), trigger jaga_target, tercapai otomatis di trigger tugas).
// Classic script: berbagi lingkup global dengan core.js, db.js, dan file js/ lain.

// ---- pilihan tampilan (tab Minggu ini / Peta target, rentang peta) disimpan per browser ----
// Filter portofolio memakai dropdown di bilah atas (scope); tidak ada dropdown portofolio di halaman.
const PF = (() => {
  let o = {};
  try {
    o = JSON.parse(localStorage.getItem('spbPortofolio') || '{}') || {};
  } catch (e) {}
  return { mode: o.mode === 'peta' ? 'peta' : 'minggu', rq: o.rq || '', minggu: '', buka: '' };
})();
function pfSimpan() {
  try {
    localStorage.setItem('spbPortofolio', JSON.stringify({ mode: PF.mode, rq: PF.rq }));
  } catch (e) {}
}
// batas jumlah target per minggu sebelum peringatan lunak (nilai uji coba)
const BATAS_TARGET_MINGGU = 8;
const pfTops = () => tops().filter((g) => !scope || g.id === topId(scope));
const pfProgs = (g) => subs(g.id).filter((s) => !scope || scope === g.id || s.id === scope);
// buka Portofolio pada minggu & kartu target tertentu (dipakai menu lain)
function bukaTarget(id) {
  const g = tgById(id);
  if (!g) return;
  PF.mode = 'minggu';
  PF.minggu = g.minggu;
  PF.buka = id; // kartu ini disorot & digulir ke tengah
  PF.gulir = true;
  pfSimpan();
  go('program');
}
const dibawaKe = (g) => (S.targets || []).find((x) => x.asal === g.id);
// sisa hari kerja (Senin–Jumat) minggu m, termasuk hari ini
const sisaHariKerja = (m) => {
  const td = today(),
    j = jumatOf(m);
  if (td > j) return 0;
  return wdays(addDays(td < m ? m : td, -1), j);
};
// aksi target tanpa pop-up (tandai / batal tercapai): hasil lewat toast
async function pfAksi(fn, args, log, judul, pesan) {
  try {
    await DB.tugas(fn, args);
    addLog(log, judul);
    save();
    toast(pesan);
  } catch (e) {
    toast(e.message);
  }
}

// ---- kartu target (spec target §5a v2): lebar penuh, daftar tugas selalu tampil ----
// status tugas di tabel kartu: open = kolom Kanban; ditutup = hasil + oke / Menunggu review
function stTugasTarget(t) {
  if (isOpen(t)) return kolName(kolomOf(t));
  if (t.review === 'menunggu') return 'Menunggu review';
  return hasilName(t.hasilTutup) + (t.review === 'ok' ? ' · oke' : '');
}
// urutan: 🚩/lewat deadline → open (deadline terdekat) → menunggu review → selesai
const rankTugasTarget = (t) => (isOpen(t) ? (adaKendala(t) || isLate(t) ? 0 : 1) : t.review === 'menunggu' ? 2 : 3);
const urutTugasTarget = (a, b) =>
  rankTugasTarget(a) - rankTugasTarget(b) ||
  (isOpen(a)
    ? (a.tenggat || '9').localeCompare(b.tenggat || '9')
    : (b.ditutupPada || '').localeCompare(a.ditutupPada || ''));
// label status di kanan kartu (berjalan: tanpa label)
function labelTarget(x) {
  const st = statusTarget(x);
  if (st === 'berjalan') return '';
  if (st === 'tercapai') return `<span class="tgs tercapai">Tercapai ${dmy(tglWIB(x.evalPada)).slice(0, 5)}</span>`;
  if (st === 'dibawa') {
    const baru = dibawaKe(x);
    return `<span class="tgs dibawa">Dibawa${baru ? ' ke ' + esc(kodeTarget(baru)) : ''}</span>`;
  }
  return `<span class="tgs ${st}">${stgName(st)}</span>`;
}
function tcardT(x) {
  const s = gById(x.prog) || { kode: '?', nama: '' },
    T = [...tugasTarget(x.id)].sort(urutTugasTarget),
    nOk = T.filter(selesaiOk).length,
    kd = T.filter(adaKendala).length,
    nOpen = T.filter(isOpen).length,
    st = statusTarget(x),
    mgr = can.target(),
    baru = dibawaKe(x),
    tambah =
      !x.hasil && x.minggu >= mingguIni() && can.create(x.prog)
        ? `<button type="button" class="lk" data-tbaru="${esc(x.id)}">+ Tambah tugas untuk target ini</button>`
        : '';
  const rows = T.map(
    (t) =>
      `<tr class="rw" data-id="${esc(t.id)}" tabindex="0"><td class="nw code tgkd">${esc(tcode(t))}</td><td class="tj">${adaKendala(t) ? '🚩 ' : ''}<b>${esc(t.judul)}</b></td><td class="tpic">${esc(uName(t.pic))}</td><td class="nw tdl${isLate(t) ? ' bad' : ''}">${dmy(t.tenggat)}${isLate(t) ? ' · lewat ' + lateDays(t) + ' hari' : ''}</td><td class="nw tst">${esc(stTugasTarget(t))}</td></tr>`,
  ).join('');
  // kanan: progres + aksi Manager
  let kanan = `<span class="tgpr"><span class="pb"><i style="width:${T.length ? ((nOk / T.length) * 100).toFixed(1) : 0}%"></i></span><b>${nOk}/${T.length} tugas oke</b>${kd ? ` <span class="bad">· 🚩 ${kd}</span>` : ''}</span>`;
  kanan += labelTarget(x);
  if (st === 'tercapai') {
    if (x.otomatis) kanan += '<small class="note">otomatis: semua tugas oke</small>';
    if (mgr) kanan += `<button type="button" class="lk" data-tbatal="${esc(x.id)}">batalkan</button>`;
  } else if (mgr && !x.hasil)
    kanan += `<span class="tga"><button type="button" class="btn sm" data-tok="${esc(x.id)}">Tandai tercapai</button><button type="button" class="btn g sm" data-tedit="${esc(x.id)}">Ubah target</button></span>`;
  // bawah tabel: keputusan akhir minggu (Manager) atau hasil keputusan
  let ev = '';
  if (x.hasil === 'dibawa' || x.hasil === 'tidak_tercapai')
    ev = `<div class="tgev ${esc(x.hasil)}">${x.catatanEval ? `<p>${esc(x.catatanEval)}</p>` : ''}<p class="note">diputuskan ${esc(uName(x.evalOleh))} · ${esc(wib(x.evalPada))}</p>${baru ? `<p class="note">Dibawa ke <button type="button" class="lk" data-ke="${esc(baru.id)}">${esc(kodeTarget(baru))}</button></p>` : ''}</div>`;
  else if (x.hasil === 'tercapai' && nOpen)
    ev = `<p class="note warnc">Masih ada ${nOpen} tugas open di target ini.</p>`;
  else if (mgr && bisaPutus(x))
    ev = `<div class="tgev"><p><b>${st === 'perlu_keputusan' ? 'Minggu target sudah lewat, target belum tercapai.' : 'Bila target belum tercapai minggu ini:'}</b></p><div class="row"><button type="button" class="btn g sm" data-tput="bawa">Bawa ke minggu depan</button><button type="button" class="btn g sm" data-tput="tidak_tercapai">Tidak tercapai</button></div></div>`;
  return `<article class="tgk${st === 'tercapai' ? ' ok' : ''}${PF.buka === x.id ? ' on' : ''}" style="--c:${esc(colorOf(x.prog))}" data-tg="${esc(x.id)}">
<div class="tgh"><div class="tgki">
<h3 class="tgsas">${esc(x.sasaran)}</h3>
<div class="tgf"><span class="tgp">${esc(s.nama)} · <span class="code">${esc(kodeTarget(x))}</span></span>${x.milestone ? '<span class="msk" title="Milestone">◆</span>' : ''}<span class="who">PIC ${esc(uName(x.pic))}</span>${x.kaliDibawa ? `<span class="tgb" title="Dibawa dari minggu sebelumnya">dibawa ${x.kaliDibawa}×</span>` : ''}</div>
<p class="note tgsb"><b>Selesai bila:</b> ${esc(x.selesaiBila)}</p>
${isDiam(x.prog) ? `<p class="note warnc">⚠ Program diam: tidak ada aktivitas tugas sejak ${dmy(aktivitasTerakhir(x.prog))}</p>` : ''}
</div><div class="tgka">${kanan}</div></div>
<div class="tgr">${
    rows
      ? `<table class="tgtb"><thead><tr><th>Kode</th><th>Judul</th><th>PIC</th><th>Deadline</th><th>Status</th></tr></thead><tbody>${rows}</tbody></table>`
      : '<p class="empty">Belum ada tugas untuk target ini.</p>'
  }${tambah}${ev}</div></article>`;
}
// urutan kartu dalam portofolio: yang tercapai turun ke bawah
const urutKartu = (a, b) => (a.hasil === 'tercapai') - (b.hasil === 'tercapai') || urutTarget(a, b);

// ---- kotak progres minggu terpilih (spec target §5 v2) ----
function pfProgres(W, TT, m) {
  const mi = mingguIni(),
    n = (h) => W.filter((x) => x.hasil === h).length,
    nTc = n('tercapai'),
    pc = W.length ? Math.round((nTc / W.length) * 100) : 0,
    nOk = TT.filter(selesaiOk).length,
    kd = TT.filter(adaKendala).length;
  if (!W.length)
    return `<div class="panel pfpr"><p class="pfpr1"><b>${m < mi ? 'Tidak ada target pada minggu ini' : 'Belum ada target ' + (m === mi ? 'minggu ini' : mgLabel(m))}</b></p></div>`;
  const tugas = `Tugas untuk target: ${nOk} dari ${TT.length} oke · 🚩 ${kd} kendala${m === mi ? ' · sisa ' + sisaHariKerja(m) + ' hari kerja' : ''}`,
    lalu =
      m < mi
        ? `<p class="note pfpr2">${nTc} tercapai · ${n('dibawa')} dibawa · ${n('tidak_tercapai')} tidak tercapai · ${W.filter((x) => !x.hasil).length} perlu keputusan</p>`
        : '';
  return `<div class="panel pfpr"><p class="pfpr1"><b>${nTc} dari ${W.length} target tercapai</b> · ${pc}%</p><span class="pb pfpb" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pc}"><i style="width:${pc}%"></i></span>${lalu}<p class="note pfpr2">${esc(tugas)}</p></div>`;
}

// ---- tampilan Minggu ini ----
function pfMinggu(G, W) {
  const m = PF.minggu,
    mi = mingguIni();
  if (!(S.targets || []).length)
    return `<div class="panel pfkosong">${
      can.target()
        ? `<h2>Buat target pertama minggu ini</h2><p class="note">Target = hasil yang ingin dicapai satu program dalam satu minggu (Senin–Jumat), dengan definisi "Selesai bila". Tugas dikaitkan ke target lewat form tugas.</p><button class="btn y" type="button" data-tadd>+ Tambah target</button>`
        : '<p class="empty">Belum ada target minggu ini.</p>'
    }</div>`;
  const tanpa = [];
  const isi = G.map((g) => {
    const ps = pfProgs(g),
      ids = new Set(ps.map((s) => s.id)),
      Wg = W.filter((x) => ids.has(x.prog)).sort(urutKartu);
    // portofolio tanpa target: diringkas di satu baris paling bawah (Pendukung tidak wajib, tidak disebut)
    if (!Wg.length) {
      if (g.wajib) tanpa.push(g.nama);
      return '';
    }
    const diam = ps.filter((s) => isDiam(s.id) && !Wg.some((x) => x.prog === s.id));
    return `<section class="pg pfs"><div class="pgh" style="--c:${esc(g.warna)}"><h2>${esc(gLabel(g))}</h2><span class="pfn">${Wg.filter((x) => x.hasil === 'tercapai').length}/${Wg.length} target tercapai</span></div>
<div class="tgc">${Wg.map(tcardT).join('')}</div>
${diam.length ? `<p class="pfl"><span class="warnc">⚠ Program diam: ${diam.map((s) => `<span title="${esc(gLabel(s))}">${esc(s.kode)}</span>`).join(', ')}</span></p>` : ''}</section>`;
  }).join('');
  const lbl =
    m === mi
      ? 'Belum ada target minggu ini'
      : m > mi
        ? 'Belum ada target ' + mgLabel(m)
        : 'Tidak ada target ' + mgLabel(m);
  return isi + (tanpa.length ? `<p class="pfk">${esc(lbl)}: ${tanpa.map(esc).join(', ')}</p>` : '');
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
const ST_BERAT = ['tidak_tercapai', 'perlu_keputusan', 'dibawa', 'berjalan', 'rencana', 'tercapai'];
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
                  bw = L.some((x) => x.hasil === 'dibawa');
                const tt = L.map((x) => `${kodeTarget(x)}: ${x.sasaran} (${stgName(statusTarget(x))})`).join('\n');
                return `<td${w === mi ? ' class="now"' : ''}><button type="button" class="pmc ${st}" data-cell="${esc(L.map((x) => x.id).join(','))}" title="${esc(tt)}" aria-label="${esc(tt)}">${ms ? '◆' : ''}${L.length > 1 ? `<b>${L.length}</b>` : ''}${bw ? '<i>→</i>' : ''}</button></td>`;
              },
            ).join('')}</tr>`,
        )
        .join('')
    );
  }).join('');
  return body
    ? `<div class="panel scroll pmw"><table class="pmt"><thead><tr><th class="pmp">Program</th>${W.map((w) => `<th class="${w === mi ? 'now' : ''}" title="${esc(mgRentang(w))}">${esc(mgLabel(w))}<small>${dmy(w).slice(0, 5)}</small></th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div>`
    : '<p class="empty">Belum ada target dalam rentang ini.</p>';
}

// ---- menu Portofolio (tab Minggu ini / Peta target dipilih di sub-navigasi; Ringkasan eksekutif = view strategis) ----
function vProgram(v) {
  v.dataset.v = 'program';
  const mi = mingguIni();
  if (!PF.minggu) PF.minggu = mi;
  const m = PF.minggu,
    G = pfTops(),
    P = new Set(G.flatMap(pfProgs).map((s) => s.id)),
    // targetMg = target yang sama dengan Ringkasan eksekutif, sidebar, Bahan rakor, laporan (core.js)
    W = targetMg(m).sort(urutTarget),
    TT = W.flatMap((x) => tugasTarget(x.id)),
    luar = S.tasks.filter((t) => isOpen(t) && !t.target && P.has(t.subgrup)).length,
    peta = PF.mode === 'peta';
  const kiri = peta
    ? (() => {
        const Wp = petaMinggu();
        return `<span class="seg" role="group" aria-label="Rentang peta">${PETA_RQ.map(([k, l]) => `<button type="button" data-prq="${k}" aria-pressed="${PF.rq === k}">${l}</button>`).join('')}</span><span class="note">${dmy(Wp[0])} – ${dmy(jumatOf(Wp[Wp.length - 1]))}</span>`;
      })()
    : `<span class="pfmg" role="group" aria-label="Pilih minggu"><button type="button" class="btn g sm" data-mg="-1" aria-label="Minggu sebelumnya">‹</button><span class="pfml"><b>${esc(mgLabel(m))}</b> · ${mgRentang(m)}</span><button type="button" class="btn g sm" data-mg="1" aria-label="Minggu berikutnya">›</button>${m !== mi ? '<button type="button" class="lk" data-mg="0">Ke minggu ini</button>' : ''}</span>`;
  v.innerHTML = `<div class="bar pfbar">${kiri}<span style="flex:1"></span>${can.target() ? '<button class="btn y" type="button" data-tadd>+ Tambah target</button>' : ''}</div>
${
  peta
    ? pfPeta(G)
    : pfProgres(W, TT, m) +
      (luar
        ? `<p class="pfluar"><button type="button" class="lk" data-luar>${luar} tugas open di luar target</button></p>`
        : '') +
      pfMinggu(G, W)
}
<details class="panel"><summary>Cara membaca</summary><ul class="howto"><li><b>Target</b> = hasil yang ingin dicapai satu program dalam satu minggu (Senin–Jumat), dengan definisi <b>Selesai bila</b>. Hanya Manager yang membuat, mengubah, menandai, dan memutuskan target.</li><li><b>Tercapai</b> kapan saja: otomatis saat semua tugas untuk target itu sudah ditutup dan dinilai oke, atau ditandai Manager (bisa ditarik kembali). Target tercapai otomatis kembali berjalan bila mendapat tugas baru atau tugasnya dibuka lagi.</li><li><b>Status target</b>: Rencana (minggu depan), Berjalan (minggu ini), Tercapai, dan Perlu keputusan (minggu sudah lewat, belum tercapai). Mulai Jumat, Manager memutuskan target yang belum tercapai: <b>Bawa ke minggu depan</b> (target baru; tugas open ikut pindah) atau <b>Tidak tercapai</b> (catatan wajib).</li><li><b>dibawa n×</b>: berapa kali target ini sudah dibawa dari minggu sebelumnya.</li><li><b>◆ Milestone</b>: target penting; boleh direncanakan sampai 52 minggu ke depan (target biasa 8 minggu).</li><li><b>⚠ Program diam</b>: ada tugas open, tetapi tidak ada tugas yang dibuat, diubah, atau ditutup lebih dari ${HARI_DIAM} hari.</li><li><b>Tugas di luar target</b>: tugas open yang tidak dikaitkan ke target (rutin, administrasi). Tetap boleh.</li><li><b>Peta target</b>: hijau tercapai, kuning dibawa (→), merah tidak tercapai, biru berjalan, garis putus-putus rencana, abu-abu tebal perlu keputusan; angka = lebih dari satu target di program dan minggu itu. Rentang 8 minggu = 3 minggu lalu s.d. 4 minggu ke depan; 6 bulan = 8 minggu lalu s.d. 17 minggu ke depan.</li></ul></details>`;
  v.onchange = null;
  v.onclick = (e) => {
    const q = (s) => e.target.closest(s);
    let x;
    if ((x = q('[data-mg]'))) {
      const d = +x.dataset.mg;
      PF.minggu = d ? addDays(PF.minggu, 7 * d) : mingguIni();
      PF.buka = '';
      render();
    } else if ((x = q('[data-prq]'))) {
      PF.rq = x.dataset.prq;
      pfSimpan();
      render();
    } else if (q('[data-tadd]')) openTarget(null, { minggu: PF.minggu >= mi ? PF.minggu : mi });
    else if ((x = q('[data-tedit]'))) openTarget(x.dataset.tedit);
    else if ((x = q('[data-tok]'))) tandaiTercapai(x.dataset.tok, x);
    else if ((x = q('[data-tbatal]'))) batalTercapai(x.dataset.tbatal, x);
    else if ((x = q('[data-tput]'))) openPutuskan(q('[data-tg]').dataset.tg, x.dataset.tput);
    else if ((x = q('[data-tbaru]'))) {
      const g = tgById(x.dataset.tbaru);
      if (g) openTask(null, { subgrup: g.prog, target: g.id });
    } else if ((x = q('[data-ke]'))) bukaTarget(x.dataset.ke);
    else if ((x = q('[data-cell]'))) openTargetRinci(x.dataset.cell.split(','));
    else if (q('[data-luar]')) pfKeTugas(scope || '', 'none');
    else if ((x = q('[data-id]'))) openTask(x.dataset.id);
  };
  v.onkeydown = (e) => {
    const c = e.target.closest('[data-id]');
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

// ---- tandai / batalkan tercapai (Manager, kapan saja selama belum diputuskan) ----
function tandaiTercapai(id, btn) {
  const g = tgById(id);
  if (!g || !can.target() || g.hasil) return;
  if (btn) btn.disabled = true;
  pfAksi(
    'tandai_tercapai',
    { p_id: g.id },
    'menandai target ' + kodeTarget(g) + ' tercapai',
    g.sasaran,
    'Target ' + kodeTarget(g) + ' ditandai tercapai.',
  );
}
function batalTercapai(id, btn) {
  const g = tgById(id);
  if (!g || !can.target() || g.hasil !== 'tercapai') return;
  if (btn) btn.disabled = true;
  pfAksi(
    'batal_tercapai',
    { p_id: g.id },
    'membatalkan tercapai target ' + kodeTarget(g),
    g.sasaran,
    'Status tercapai ' + kodeTarget(g) + ' ditarik kembali.',
  );
}

// ---- form Tambah / Ubah target (Manager); PIC wajib, default Manager yang membuat ----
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
          pic: me.id,
          ms: false,
        };
  modal(
    `<form id="gtF" novalidate>${head(g ? 'Ubah target ' + kodeTarget(g) : 'Tambah target')}
<label for="gtP">Program<select id="gtP" ${T.length ? 'disabled' : ''}>${d.prog ? '' : '<option value="">Pilih program</option>'}${subOpts(d.prog, () => true)}</select></label>${T.length ? '<p class="note">Program tidak bisa diganti karena sudah ada tugas yang tertaut.</p>' : ''}
<label for="gtM">Minggu<select id="gtM">${mgOpts(d.minggu, d.ms, g && g.minggu < mi ? g.minggu : '')}</select></label>
<label for="gtS"><span>Sasaran <span class="note">(hasil yang ingin dicapai, bukan aktivitas)</span></span><input id="gtS" maxlength="300" value="${esc(d.sasaran)}" placeholder="mis. HoA PNRE siap paraf"></label>
<label for="gtB"><span>Selesai bila <span class="note">(wajib)</span></span><textarea id="gtB" maxlength="500" placeholder="mis. draft HoA final sudah dikirim ke PNRE dan disetujui legal">${esc(d.sb)}</textarea></label>
<label for="gtC"><span>PIC target <span class="note">(wajib)</span></span><select id="gtC">${userOpts(d.pic)}</select></label>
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
        if (!pic) return ((m.textContent = 'PIC target wajib diisi.'), q('#gtC').focus());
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
              p_pic_id: pic,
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
        if (pic !== g.pic) ch.pic_id = pic;
        if (ms !== g.milestone) ch.milestone = ms;
        if (!Object.keys(ch).length) return closeM();
        aksiTugas(b, 'ubah_target', { p_id: g.id, p_perubahan: ch }, 'memperbarui target', sas, 'Tersimpan.');
      };
    },
  );
}

// ---- keputusan akhir minggu (Manager, mulai Jumat, target belum tercapai): bawa / tidak tercapai ----
function openPutuskan(id, kep) {
  const g = tgById(id);
  if (!g || !can.target() || !bisaPutus(g)) return;
  const nOpen = tugasTarget(g.id).filter(isOpen).length;
  modal(
    `<form id="kpF" novalidate>${head('Keputusan target ' + kodeTarget(g))}<p><b>${esc(g.sasaran)}</b></p><p class="note">Selesai bila: ${esc(g.selesaiBila)}</p>
<fieldset class="hasil"><legend>Keputusan</legend><label class="ck"><input type="radio" name="kpK" value="bawa" ${kep === 'bawa' ? 'checked' : ''}> Bawa ke minggu depan <span class="note">(target baru; ${nOpen} tugas open ikut pindah)</span></label><label class="ck"><input type="radio" name="kpK" value="tidak_tercapai" ${kep === 'tidak_tercapai' ? 'checked' : ''}> Tidak tercapai</label></fieldset>
<label for="kpC"><span>Catatan <span class="note" id="kpCn"></span></span><textarea id="kpC" maxlength="1000" placeholder="Apa yang belum tercapai dan kenapa"></textarea></label>
<p class="note bad fmsg" role="alert"></p>
<div class="row act"><button class="btn" type="submit">Simpan keputusan</button><button class="btn g" type="button" data-close>Batal</button></div></form>`,
    (b) => {
      const q = (s) => b.querySelector(s),
        sync = () => {
          const k = (q('[name=kpK]:checked') || {}).value || '';
          q('#kpCn').textContent = k === 'tidak_tercapai' ? '(wajib)' : '(opsional)';
        };
      b.querySelectorAll('[name=kpK]').forEach((x) => (x.onchange = sync));
      sync();
      q('#kpF').onsubmit = (e) => {
        e.preventDefault();
        const m = q('.fmsg'),
          k = (q('[name=kpK]:checked') || {}).value,
          c = q('#kpC').value.trim();
        if (!k) return (m.textContent = 'Pilih keputusan.');
        if (k === 'tidak_tercapai' && !c)
          return ((m.textContent = 'Catatan wajib diisi bila target tidak tercapai.'), q('#kpC').focus());
        aksiTugas(
          b,
          'putuskan_target',
          { p_id: g.id, p_keputusan: k, p_catatan: c },
          'memutuskan target ' + kodeTarget(g) + ' (' + (k === 'bawa' ? 'dibawa' : 'tidak tercapai') + ')',
          g.sasaran,
          (r) => {
            const baru = Array.isArray(r) ? r[1] : null;
            return 'Keputusan tersimpan.' + (baru && baru.kode ? ' Dibawa ke ' + baru.kode + '.' : '');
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
          baru = dibawaKe(x),
          mgr = can.target();
        return `<section class="tgd"><p><span class="code">${esc(kodeTarget(x))}</span> ${labelTarget(x) || `<span class="tgs ${st}">${stgName(st)}</span>`}${x.milestone ? ' <span class="msk" title="Milestone">◆</span>' : ''}${x.kaliDibawa ? ` <span class="tgb">dibawa ${x.kaliDibawa}×</span>` : ''} <span class="note">${esc(gLabel(gById(x.prog) || { nama: '' }))} · ${mgRentang(x.minggu)} · PIC ${esc(uName(x.pic))}</span></p>
<p class="tgsas">${esc(x.sasaran)}</p><p class="note"><b>Selesai bila:</b> ${esc(x.selesaiBila)}</p>
${x.hasil === 'tercapai' ? `<p class="note">${x.otomatis ? 'Tercapai otomatis: semua tugas oke' : 'Ditandai tercapai oleh ' + esc(uName(x.evalOleh))} · ${esc(wib(x.evalPada))}</p>` : ''}${x.hasil && x.hasil !== 'tercapai' ? `<p><b>Hasil:</b> ${stgName(x.hasil)}${x.catatanEval ? ' — ' + esc(x.catatanEval) : ''} <span class="note">(${esc(uName(x.evalOleh))}, ${esc(wib(x.evalPada))})</span></p>` : ''}${baru ? `<p class="note">Dibawa ke ${esc(kodeTarget(baru))}</p>` : ''}${x.asal && tgById(x.asal) ? `<p class="note">Dibawa dari ${esc(kodeTarget(tgById(x.asal)))}</p>` : ''}
${T.length ? `<ul class="att">${T.map((t) => `<li><button type="button" data-rt="${esc(t.id)}"><b>${esc(t.judul)}</b><span><span class="code">${esc(tcode(t))}</span> · ${esc(uName(t.pic))} · ${dmy(t.tenggat)} · ${esc(stTugasTarget(t))}${adaKendala(t) ? ' · 🚩' : ''}</span></button></li>`).join('')}</ul>` : '<p class="note">Belum ada tugas untuk target ini.</p>'}
<div class="row"><button type="button" class="btn g sm" data-lihat="${esc(x.id)}">Lihat di Minggu ini</button>${mgr && !x.hasil ? `<button type="button" class="btn sm" data-rok="${esc(x.id)}">Tandai tercapai</button><button type="button" class="btn g sm" data-ubh="${esc(x.id)}">Ubah target</button>` : ''}${mgr && x.hasil === 'tercapai' ? `<button type="button" class="btn g sm" data-rbatal="${esc(x.id)}">Batalkan tercapai</button>` : ''}${mgr && bisaPutus(x) ? `<button type="button" class="btn g sm" data-rput="${esc(x.id)}">Putuskan…</button>` : ''}</div></section>`;
      },
    ).join('')}<div class="row act"><button class="btn g" type="button" data-close>Tutup</button></div></div>`,
    (b) => {
      b.querySelector('#tgR').onclick = (e) => {
        const q = (s) => e.target.closest(s);
        let x;
        if ((x = q('[data-rt]'))) openTask(x.dataset.rt);
        else if ((x = q('[data-ubh]'))) openTarget(x.dataset.ubh);
        else if ((x = q('[data-rput]'))) openPutuskan(x.dataset.rput, '');
        else if ((x = q('[data-rok]'))) {
          closeM();
          tandaiTercapai(x.dataset.rok);
        } else if ((x = q('[data-rbatal]'))) {
          closeM();
          batalTercapai(x.dataset.rbatal);
        } else if ((x = q('[data-lihat]'))) {
          closeM();
          bukaTarget(x.dataset.lihat);
        }
      };
    },
  );
}
