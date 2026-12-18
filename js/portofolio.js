// Menu Portofolio: target mingguan per program (tab Minggu ini & Peta target), form target, tandai tercapai,
// keputusan akhir minggu. Spec: docs/spec-portofolio-target-mingguan.md §5 (tampilan v2, langkah 2b).
// Semua aksi target lewat RPC (DB.tugas): tambah_target, ubah_target, hapus_target, tandai_tercapai, batal_tercapai,
// putuskan_target. Hak akses & aturan dijaga server (is_manager(), trigger jaga_target, tercapai otomatis di trigger tugas).
// Classic script: berbagi lingkup global dengan core.js, db.js, dan file js/ lain.

// ---- rentang peta disimpan per browser; tab selalu mulai dari Minggu ini (keputusan 04/12/2026) ----
// Filter portofolio memakai dropdown di bilah atas (scope); tidak ada dropdown portofolio di halaman.
const PF = (() => {
  let o = {};
  try {
    o = JSON.parse(localStorage.getItem('spbPortofolio') || '{}') || {};
  } catch (e) {}
  return { mode: 'minggu', rq: o.rq || '', minggu: '', buka: '' };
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
  // target di luar saringan tim yang dipilih: saringan kembali ke Semua agar kartunya terlihat
  if (!tgTim(g, timSaring('pf'))) setTimSaring('pf', '');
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

// ---- kartu target (spec tampilan §5): yang belum tercapai lengkap dengan tabel tugas; yang tercapai diringkas satu
// baris ("Lihat tugas" membuka tabelnya, PF.lihat) ----
// status tugas di tabel kartu: open = kolom Kanban; ditutup = hasil + oke / Menunggu review
function stTugasTarget(t) {
  if (isOpen(t)) return kolName(kolomOf(t));
  if (t.review === 'menunggu') return 'Menunggu review';
  return (
    (t.hasilTutup === 'tidak_bisa' ? 'Tidak dapat diselesaikan' : 'Selesai') + (t.review === 'ok' ? ' · diterima' : '')
  );
}
// warna label status tugas: on progress biru, menunggu review amber, selesai · oke hijau, lainnya netral
const lbTugas = (t) =>
  isOpen(t)
    ? kolomOf(t) === 'todo'
      ? 'nt'
      : 'run'
    : t.review === 'menunggu'
      ? 'wait'
      : t.review === 'ok' && t.hasilTutup !== 'tidak_bisa'
        ? 'ok'
        : 'nt';
// urutan: kendala/lewat deadline → open (deadline terdekat) → menunggu review → selesai
const rankTugasTarget = (t) => (isOpen(t) ? (adaKendala(t) || isLate(t) ? 0 : 1) : t.review === 'menunggu' ? 2 : 3);
const urutTugasTarget = (a, b) =>
  rankTugasTarget(a) - rankTugasTarget(b) ||
  (isOpen(a)
    ? (a.tenggat || '9').localeCompare(b.tenggat || '9')
    : (b.ditutupPada || '').localeCompare(a.ditutupPada || ''));
// label status target (Berjalan / Rencana / Tercapai dd/mm / Dibawa ke Mnn / Tidak tercapai / Perlu keputusan)
function labelTarget(x) {
  const st = statusTarget(x);
  if (st === 'tercapai')
    return `<span class="tgs tercapai" title="Tercapai ${esc(dmy(tglWIB(x.evalPada)))}"><span class="tgw">Tercapai</span> ${dmyy(tglWIB(x.evalPada))}</span>`;
  if (st === 'dibawa') {
    const baru = dibawaKe(x);
    return `<span class="tgs dibawa">Dilanjutkan${baru ? ' ke ' + esc(mgLabel(baru.minggu)) : ''}</span>`;
  }
  return `<span class="tgs ${st}">${stgName(st)}</span>`;
}
// PIC: avatar inisial + nama pendek (nama lengkap di tooltip)
const picTarget = (id) => `<span class="who" title="${esc(uName(id))}">${avatar(id)}${esc(uPendek(id))}</span>`;
// buka/tutup tabel tugas kartu tercapai (tidak disimpan)
const PF_LIHAT = new Set();
function tabelTugasTarget(x, T) {
  const tambah =
    !x.hasil && x.minggu >= mingguIni() && can.create(x.prog)
      ? `<button type="button" class="tgadd" data-tbaru="${esc(x.id)}">${ikon('tambah')}Tambah activity</button>`
      : '';
  const rows = T.map((t) => {
    const kd = adaKendala(t),
      late = isLate(t);
    return `<tr class="rw" data-id="${esc(t.id)}" tabindex="0"><td class="tgkd num">${esc(tcode(t))}</td><td class="tj"><div class="tjx">${kd ? bendera() : ''}<div><span class="tjj">${esc(t.judul)}</span>${kd ? `<div class="tjk">${esc(t.alasan)}</div>` : ''}</div></div></td><td class="tpic">${picTarget(t.pic)}</td><td class="tdl num${late ? ' bad' : ''}">${dmy(t.tenggat)}${late ? `<div class="tdlx">lewat ${lateDays(t)} hari</div>` : ''}</td><td class="tst"><span class="lb ${lbTugas(t)}">${esc(stTugasTarget(t))}</span></td></tr>`;
  }).join('');
  return (
    (rows
      ? `<table class="tgtb"><thead><tr><th class="tgkd">Kode</th><th>Activity</th><th class="tpic">PIC</th><th class="tdl">Deadline</th><th class="tst">Status</th></tr></thead><tbody>${rows}</tbody></table>`
      : '<p class="empty">Belum ada activity untuk target ini.</p>') + tambah
  );
}
// counterpart & lokasi di baris meta kartu (hanya bila diisi)
const infoTarget = (x) =>
  (x.counterpart ? `<span class="tgcp" title="Counterpart">${ikon('mitra')}${esc(x.counterpart)}</span>` : '') +
  (x.lokasi ? `<span class="tgcp" title="Lokasi">${ikon('lokasi')}${esc(x.lokasi)}</span>` : '');
function tcardT(x) {
  const s = gById(x.prog) || { kode: '?', nama: '' },
    T = [...tugasTarget(x.id)].sort(urutTugasTarget),
    nOk = T.filter(selesaiOk).length,
    kd = T.filter(adaKendala).length,
    nOpen = T.filter(isOpen).length,
    st = statusTarget(x),
    mgr = can.target(),
    baru = dibawaKe(x),
    meta = `<div class="tgf"><span class="tgkode num">${esc(kodeTarget(x))}</span><span class="tgp">${esc(s.nama)}</span>${infoTarget(x)}${picTarget(x.pic)}${x.milestone ? '<span class="tgms">◆ Milestone</span>' : ''}${x.kaliDibawa ? `<span class="tgb" title="Dilanjutkan dari minggu sebelumnya">Dilanjutkan ${x.kaliDibawa} kali</span>` : ''}${st === 'tercapai' && nOpen ? `<span class="warnc">Masih ada ${nOpen} activity open</span>` : ''}</div>`,
    judul = `<div class="tgt1">${labelTarget(x)}<h3 class="tgsas">${esc(x.sasaran)}</h3></div>`,
    diam = isDiam(x.prog)
      ? `<p class="note warnc">Project diam: tidak ada perubahan activity sejak ${dmy(aktivitasTerakhir(x.prog))}</p>`
      : '';
  // tercapai: diringkas satu baris
  if (st === 'tercapai') {
    const buka = PF_LIHAT.has(x.id) || PF.buka === x.id;
    return `<article class="tgk ok ringkas${PF.buka === x.id ? ' on' : ''}" data-tg="${esc(x.id)}">
<div class="tgh"><div class="tgki">${judul}${meta}${diam}</div>
<div class="tgka tgkr"><span>${x.otomatis ? 'Otomatis, semua activity diterima' : 'Ditandai Manager'}</span><button type="button" class="tglk" data-tlihat="${esc(x.id)}" aria-expanded="${buka}">${buka ? 'Sembunyikan activity' : 'Lihat activity'}</button>${mgr ? `<button type="button" class="tglk tglk2" data-tbatal="${esc(x.id)}">Batalkan</button>` : ''}</div></div>
${buka ? `<div class="tgr">${tabelTugasTarget(x, T)}</div>` : ''}</article>`;
  }
  // kanan: progres + aksi Manager
  let kanan = `<div class="tgpr"><div class="tgpr1"><span class="num"><b>${nOk}/${T.length}</b> <span class="m">activity diterima</span></span>${kd ? `<span class="bad">${kd} kendala</span>` : ''}</div><span class="pb"><i style="width:${T.length ? ((nOk / T.length) * 100).toFixed(1) : 0}%"></i></span></div>`;
  if (mgr && !x.hasil)
    kanan += `<button type="button" class="btn tok" data-tok="${esc(x.id)}">Tandai tercapai</button><button type="button" class="btn g ikb" data-tedit="${esc(x.id)}" title="Ubah target" aria-label="Ubah target">${ikon('ubah')}</button>`;
  // bawah tabel: keputusan akhir minggu (Manager) atau hasil keputusan
  let ev = '';
  if (x.hasil === 'dibawa' || x.hasil === 'tidak_tercapai')
    ev = `<div class="tgev ${esc(x.hasil)}">${x.catatanEval ? `<p>${esc(x.catatanEval)}</p>` : ''}<p class="note">diputuskan ${esc(uName(x.evalOleh))} · ${esc(wib(x.evalPada))}</p>${baru ? `<p class="note">Dilanjutkan ke <button type="button" class="tglk" data-ke="${esc(baru.id)}">${esc(kodeTarget(baru))}</button></p>` : ''}</div>`;
  else if (mgr && bisaPutus(x))
    ev = `<div class="tgev"><p><b>${st === 'perlu_keputusan' ? 'Minggu target sudah lewat, target belum tercapai.' : 'Bila target belum tercapai minggu ini:'}</b></p><div class="row"><button type="button" class="btn g sm" data-tput="bawa">Lanjutkan ke minggu depan</button><button type="button" class="btn g sm" data-tput="tidak_tercapai">Tidak tercapai</button></div></div>`;
  return `<article class="tgk${PF.buka === x.id ? ' on' : ''}" data-tg="${esc(x.id)}">
<div class="tgh"><div class="tgki">${judul}${meta}
<p class="tgsb"><span>Outcome</span> ${esc(x.selesaiBila)}</p>${diam}
</div><div class="tgka">${kanan}</div></div>
<div class="tgr">${tabelTugasTarget(x, T)}${ev}</div></article>`;
}
// urutan kartu dalam portofolio: yang tercapai turun ke bawah (terbaru dulu)
const urutKartu = (a, b) =>
  (a.hasil === 'tercapai') - (b.hasil === 'tercapai') ||
  (a.hasil === 'tercapai' ? (b.evalPada || '').localeCompare(a.evalPada || '') : 0) ||
  urutTarget(a, b);

// ---- papan minggu (spec tampilan §5): angka besar + bilah per target + 5 hari kerja + kolom Belum ----
const HARI_PAPAN = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum'];
function pfPapan(W, TT, m, luar, k) {
  const mi = mingguIni(),
    td = today(),
    A = angkaTarget(W),
    // kendala aktif: sama dengan sidebar bila saringan tim Semua; selain itu activity milik tim (tPfTim)
    N = angkaTugas(k),
    nOk = TT.filter(selesaiOk).length,
    tc = W.filter((x) => x.hasil === 'tercapai'),
    blm = W.filter((x) => x.hasil !== 'tercapai').sort(urutTarget),
    jum = jumatOf(m);
  // keping = target; klik → kartunya
  const keping = (x, cls) =>
    `<button type="button" class="kpg ${cls}" data-ke="${esc(x.id)}" title="${esc(kodeTarget(x) + ': ' + x.sasaran)}"><span>${x.milestone ? '◆ ' : ''}${esc(x.sasaran)}</span></button>`;
  const hari = HARI_PAPAN.map((h, i) => {
    const d = addDays(m, i),
      kini = d === td,
      L = tc
        .filter((x) => {
          const t = tglWIB(x.evalPada) || d;
          return (t < m ? m : t > jum ? jum : t) === d;
        })
        .sort((a, b) => (a.evalPada || '').localeCompare(b.evalPada || ''));
    return `<div class="ppd${kini ? ' kini' : ''}"${kini ? ' aria-current="date"' : ''}><div class="ppdh"><b>${h}</b><span class="num">${kini ? 'hari ini' : dmy(d).slice(0, 5)}</span></div>${L.map((x) => keping(x, 'ok')).join('')}</div>`;
  }).join('');
  const kiri = W.length
    ? `<div class="ppn"><span class="num"><b>${A.tc}</b><span>/${A.y}</span></span><span class="ppnl">target tercapai</span></div>
<div class="ppseg" aria-hidden="true">${W.map((x, i) => `<i${i < A.tc ? ' class="ok"' : ''}></i>`).join('')}</div>
<div class="ppr"><b class="num">${nOk}/${TT.length}</b><span>activity untuk target sudah diterima</span><b class="num${N.kd ? ' bad' : ''}">${N.kd}</b><span>${N.kd ? '<button type="button" class="ppln" data-ken="kendala">kendala aktif</button>' : 'kendala aktif'}</span>${m < mi ? `<b class="num">${A.p}</b><span>perlu keputusan</span>` : `<b class="num">${sisaHariKerja(m)}</b><span>hari kerja tersisa</span>`}</div>`
    : `<p class="ppkos">${m < mi ? 'Tidak ada target ' + esc(mgLabel(m)) : 'Belum ada target ' + (m === mi ? 'minggu ini' : esc(mgLabel(m)))}</p>`;
  return `<section class="papan" aria-label="Papan minggu ${esc(mgLabel(m))}"><div class="ppk">${kiri}${luar ? `<button type="button" class="ppln pplu" data-luar>${luar} activity open di luar target</button>` : ''}</div>
<div class="pph">${hari}<div class="ppd blm"><div class="ppdh"><b>Belum</b><span class="num">${blm.length} target</span></div>${blm.map((x) => keping(x, 'blm')).join('')}</div></div>${W.length ? `<p class="pprh num">${nOk} dari ${TT.length} activity diterima. ${N.kd} kendala, ${m < mi ? A.p + ' perlu keputusan' : 'sisa ' + sisaHariKerja(m) + ' hari kerja'}.</p>` : ''}</section>`;
}

// ---- tampilan Minggu ini ----
// "A, B, dan C"
const daftarDan = (L) =>
  L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + (L.length > 2 ? ',' : '') + ' dan ' + L[L.length - 1];
function pfMinggu(G, W, k) {
  const m = PF.minggu,
    mi = mingguIni();
  const tanpa = [];
  const isi = G.map((g) => {
    const ps = pfProgs(g),
      ids = new Set(ps.map((s) => s.id)),
      Wg = W.filter((x) => ids.has(x.prog)).sort(urutKartu);
    // portofolio tanpa target: diringkas di satu kotak paling bawah (Pendukung tidak wajib, tidak disebut)
    if (!Wg.length) {
      if (g.wajib) tanpa.push(g.nama);
      return '';
    }
    const diam = ps.filter((s) => isDiam(s.id) && !Wg.some((x) => x.prog === s.id));
    return `<section class="pfs"><div class="pgh"><span class="pfw" style="--c:${esc(warnaPf(g))}" aria-hidden="true"></span><h2>${esc(g.nama)}</h2><span class="pfn num">${Wg.filter((x) => x.hasil === 'tercapai').length}/${Wg.length} tercapai</span></div>
${Wg.map(tcardT).join('')}
${diam.length ? `<p class="pfl warnc">Project diam: ${diam.map((s) => `<span title="${esc(gLabel(s))}">${esc(s.kode)}</span>`).join(', ')}</p>` : ''}</section>`;
  }).join('');
  const tn = k ? ' tim ' + timName(k) : '',
    lbl =
      m === mi
        ? 'Belum ada target' + tn + ' minggu ini'
        : m > mi
          ? 'Belum ada target' + tn + ' ' + mgLabel(m)
          : 'Tidak ada target' + tn + ' ' + mgLabel(m);
  return (
    isi +
    (tanpa.length
      ? `<div class="pfk">${ikon('info')}<span>${esc(lbl)} untuk ${esc(daftarDan(tanpa))}.</span></div>`
      : '')
  );
}

// ---- tampilan Peta target: baris = program, kolom = minggu (spec tampilan §6) ----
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
// keterangan warna (satu baris di atas peta)
const PETA_LEG = [
  ['tercapai', 'Tercapai'],
  ['dibawa', 'Dilanjutkan ke minggu berikutnya'],
  ['tidak_tercapai', 'Tidak tercapai'],
  ['berjalan', 'Berjalan'],
  ['rencana', 'Rencana'],
  ['perlu_keputusan', 'Perlu keputusan'],
];
function pfPeta(G, k) {
  const W = petaMinggu(),
    mi = mingguIni(),
    a = W[0],
    b = W[W.length - 1];
  const T = (S.targets || []).filter((x) => x.minggu >= a && x.minggu <= b && tgTim(x, k));
  const body = G.map((g) => {
    const ps = pfProgs(g).filter((s) => T.some((x) => x.prog === s.id));
    if (!ps.length) return '';
    return (
      `<tr class="pmg"><th colspan="${W.length + 1}"><span class="pfw" style="--c:${esc(warnaPf(g))}" aria-hidden="true"></span><b>${esc(g.nama)}</b><span class="num">${ps.length} project</span></th></tr>` +
      ps
        .map(
          (s) =>
            `<tr><th class="pmp" title="${esc(gLabel(s))}">${esc(s.kode + ' ' + s.nama)}${isDiam(s.id) ? ' <span class="warnc" title="Project diam">⚠</span>' : ''}</th>${W.map(
              (w) => {
                const L = T.filter((x) => x.prog === s.id && x.minggu === w).sort((x, y) => x.no - y.no);
                return `<td${w === mi ? ' class="now"' : ''}>${L.map((x) => {
                  const tt = `${kodeTarget(x)}: ${x.sasaran} (${stgName(statusTarget(x))})`;
                  return `<button type="button" class="pmc ${statusTarget(x)}" data-cell="${esc(x.id)}" title="${esc(tt)}" aria-label="${esc(tt)}"><span class="pmn">${esc(x.sasaran)}</span>${x.milestone ? '<span class="pmd" aria-hidden="true">◆</span>' : ''}</button>`;
                }).join('')}</td>`;
              },
            ).join('')}</tr>`,
        )
        .join('')
    );
  }).join('');
  const leg = `<div class="pmleg">${PETA_LEG.map(([k, l]) => `<span><i class="pmc ${k}" aria-hidden="true"></i>${l}</span>`).join('')}<span><b aria-hidden="true">◆</b> Milestone</span></div>`;
  return body
    ? `${leg}<div class="panel pmw"><table class="pmt" style="--n:${W.length}"><thead><tr><th class="pmp">Project</th>${W.map((w) => `<th class="${w === mi ? 'now' : ''}" title="${esc(mgRentang(w))}"><b class="num">${esc(mgLabel(w))}</b><small class="num">${w === mi ? 'minggu ini' : dmy(w).slice(0, 5)}</small></th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div>`
    : `<p class="empty">Belum ada target${k ? ' tim ' + esc(timName(k)) : ''} dalam rentang ini.</p>`;
}

// ---- menu Portofolio (tab Minggu ini / Peta target dipilih di sub-navigasi; Ringkasan eksekutif = view strategis) ----
function vProgram(v) {
  v.dataset.v = 'program';
  const mi = mingguIni();
  if (!PF.minggu) PF.minggu = mi;
  const m = PF.minggu,
    G = pfTops(),
    P = new Set(G.flatMap(pfProgs).map((s) => s.id)),
    // saringan tim tab Portofolio (semua akun, bawaan Semua): tim Manager penanggung jawab target
    k = timSaring('pf'),
    // targetMg = target yang sama dengan Ringkasan eksekutif, sidebar, Bahan rakor, laporan (core.js)
    W = targetMg(m)
      .filter((x) => tgTim(x, k))
      .sort(urutTarget),
    TT = W.flatMap((x) => tugasTarget(x.id)),
    // activity di luar target: tanpa Manager penanggung jawab, jadi ikut tim asal PIC
    luar = S.tasks.filter((t) => isOpen(t) && !t.target && P.has(t.subgrup) && tTim(t, k)).length,
    peta = PF.mode === 'peta';
  // kanan kepala halaman (sejajar tab): pemilih minggu / rentang peta + Tambah target
  const kanan = peta
    ? (() => {
        const Wp = petaMinggu();
        return `<span class="seg pfrq" role="group" aria-label="Rentang peta" title="${dmy(Wp[0])} – ${dmy(jumatOf(Wp[Wp.length - 1]))}">${PETA_RQ.map(([k, l]) => `<button type="button" data-prq="${k}" aria-pressed="${PF.rq === k}">${l}</button>`).join('')}</span>`;
      })()
    : `<span class="pfmg" role="group" aria-label="Pilih minggu"><button type="button" data-mg="-1" aria-label="Minggu sebelumnya">${ikon('kiri')}</button><span class="pfml num"><b>${esc(mgLabel(m))}</b> <span>${dmy(m).slice(0, 5)} – ${dmy(jumatOf(m))}</span></span><button type="button" data-mg="1" aria-label="Minggu berikutnya">${ikon('kanan')}</button></span>${m !== mi ? '<button type="button" class="tglk" data-mg="0">Ke minggu ini</button>' : ''}`;
  const act = $('vact');
  act.innerHTML = `<div class="pfbar">${segTim('pf', k)}${kanan}${can.target() ? `<button class="btn" type="button" data-tadd>${ikon('tambah')}Tambah target</button>` : ''}</div>`;
  v.innerHTML = peta
    ? pfPeta(G, k)
    : !(S.targets || []).length
      ? `<div class="panel pfkosong">${can.target() ? '<h2>Buat target pertama minggu ini</h2>' : '<p class="empty">Belum ada target minggu ini.</p>'}</div>`
      : pfPapan(W, TT, m, luar, k) + pfMinggu(G, W, k);
  v.onchange = null;
  const klik = (e) => {
    const q = (s) => e.target.closest(s);
    let x;
    if ((x = q('[data-tk="pf"]'))) {
      setTimSaring('pf', x.dataset.tim);
      PF.buka = '';
      render();
    } else if ((x = q('[data-mg]'))) {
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
    else if ((x = q('[data-tlihat]'))) {
      const id = x.dataset.tlihat;
      if (PF_LIHAT.has(id) || PF.buka === id) {
        PF_LIHAT.delete(id);
        if (PF.buka === id) PF.buka = '';
      } else PF_LIHAT.add(id);
      render();
    } else if ((x = q('[data-tput]'))) openPutuskan(q('[data-tg]').dataset.tg, x.dataset.tput);
    else if ((x = q('[data-tbaru]'))) {
      const g = tgById(x.dataset.tbaru);
      if (g) openTask(null, { subgrup: g.prog, target: g.id });
    } else if ((x = q('[data-ke]'))) bukaTarget(x.dataset.ke);
    else if ((x = q('[data-cell]'))) openTargetRinci(x.dataset.cell.split(','));
    else if (q('[data-luar]')) pfKeTugas(scope || '', 'none');
    else if ((x = q('[data-ken]'))) pfKeTugas(scope || '', '', x.dataset.ken);
    else if ((x = q('[data-id]'))) openTask(x.dataset.id);
  };
  v.onclick = klik;
  act.onclick = klik;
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
// ke tab Tugas: saring program/portofolio (+ tanpa target / hanya kendala)
function pfKeTugas(id, tgt, ken) {
  TF.prog = id;
  TF.tgt = tgt;
  TF.ken = ken || '';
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
// saran Counterpart / Lokasi: nilai yang pernah dipakai (dipisah koma), paling sering dulu
function saranTarget(kol) {
  const n = new Map();
  (S.targets || []).forEach((x) =>
    String(x[kol] || '')
      .split(',')
      .map((v) => v.trim())
      .filter(Boolean)
      .forEach((v) => n.set(v, (n.get(v) || 0) + 1)),
  );
  return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([v]) => v);
}
function temaOpts(pf, sel) {
  // N.0 Tanpa project tidak boleh punya target (dijaga server)
  const L = pf ? subs(pf).filter((s) => s.jenis !== 'tanpa_project' && (s.status || 'aktif') === 'aktif') : [];
  if (sel && !L.some((s) => s.id === sel) && gById(sel)) L.unshift(gById(sel));
  return (
    (sel ? '' : `<option value="">${pf ? 'Pilih project' : 'Pilih portofolio dulu'}</option>`) +
    L.map((s) => `<option value="${esc(s.id)}"${s.id === sel ? ' selected' : ''}>${esc(projLabel(s))}</option>`).join(
      '',
    )
  );
}
function openTarget(id, pre) {
  if (!can.target()) return;
  const g = id ? tgById(id) : null;
  if (id && (!g || g.hasil)) return;
  pre = pre || {};
  const T = g ? tugasTarget(g.id) : [],
    mi = mingguIni(),
    sc = scope ? gById(scope) : null,
    d = g
      ? {
          prog: g.prog,
          minggu: g.minggu,
          sasaran: g.sasaran,
          sb: g.selesaiBila,
          cp: g.counterpart || '',
          lok: g.lokasi || '',
          pic: g.pic,
          mgr: g.manager,
          ms: g.milestone,
        }
      : {
          prog: pre.prog || (sc?.parent ? scope : ''),
          minggu: pre.minggu && pre.minggu >= mi ? pre.minggu : mi,
          sasaran: '',
          sb: '',
          cp: '',
          lok: '',
          pic: me.id,
          mgr: me.id,
          ms: false,
        },
    pf0 = d.prog ? gById(d.prog)?.parent || '' : pre.pf || (sc && !sc.parent ? sc.id : ''),
    kunci = T.length ? 'disabled' : '',
    // Manager penanggung jawab: dialihkan hanya oleh Manager penanggung jawab saat ini (dijaga trigger di server),
    // kecuali Manager itu sudah tidak aktif / bukan Manager lagi
    kunciMgr = !!g && g.manager !== me.id && isMgrId(g.manager),
    mgrOpts = [...managers(), ...(d.mgr && !isMgrId(d.mgr) && uById(d.mgr) ? [uById(d.mgr)] : [])]
      .map(
        (u) =>
          `<option value="${esc(u.id)}"${u.id === d.mgr ? ' selected' : ''}${isMgrId(u.id) ? '' : ' disabled'}>${esc(u.nama)}${u.id === me.id ? ' (saya)' : ''}${timName(u.tim) ? ' · ' + esc(timName(u.tim)) : ''}</option>`,
      )
      .join(''),
    dl = (idl, kol) =>
      `<datalist id="${idl}">${saranTarget(kol)
        .map((v) => `<option value="${esc(v)}"></option>`)
        .join('')}</datalist>`;
  modal(
    `<form id="gtF" novalidate>${head(g ? 'Ubah target ' + kodeTarget(g) : 'Tambah target')}
<div class="g2"><label for="gtPf">Portofolio<select id="gtPf" ${kunci}>${pf0 ? '' : '<option value="">Pilih portofolio</option>'}${tops()
      .map((x) => `<option value="${esc(x.id)}"${x.id === pf0 ? ' selected' : ''}>${esc(gLabel(x))}</option>`)
      .join('')}</select></label>
<label for="gtP">Project<select id="gtP" ${kunci}>${temaOpts(pf0, d.prog)}</select></label></div>${T.length ? '<p class="note">Portofolio dan project tidak dapat diganti karena sudah ada activity yang tertaut.</p>' : ''}
<label for="gtM">Minggu<select id="gtM">${mgOpts(d.minggu, d.ms, g && g.minggu < mi ? g.minggu : '')}</select></label>
<label for="gtS"><span>Nama target <span class="note">(wajib)</span></span><input id="gtS" maxlength="300" value="${esc(d.sasaran)}" placeholder="mis. TOR KKP Hub Lamongan final"></label>
<div class="g2"><label for="gtCp"><span>Counterpart <span class="note">(opsional)</span></span><input id="gtCp" maxlength="300" list="gtCpL" autocomplete="off" value="${esc(d.cp)}" placeholder="mis. EBTKE, PIP, PT BEST">${dl('gtCpL', 'counterpart')}</label>
<label for="gtL"><span>Lokasi <span class="note">(opsional)</span></span><input id="gtL" maxlength="300" list="gtLL" autocomplete="off" value="${esc(d.lok)}" placeholder="mis. PLTU Suralaya, PLTGU Belawan">${dl('gtLL', 'lokasi')}</label></div>
<label for="gtB"><span>Outcome <span class="note">(wajib)</span></span><textarea id="gtB" maxlength="500" placeholder="mis. TOR final disetujui VP dan dikirim ke TVV">${esc(d.sb)}</textarea></label>
<div class="g2"><label for="gtC"><span>PIC target <span class="note">(wajib)</span></span><select id="gtC">${userOpts(d.pic)}</select></label>
<label for="gtMg"><span>Manager penanggung jawab</span><select id="gtMg" ${kunciMgr ? 'disabled' : ''}>${mgrOpts}</select></label></div>${kunciMgr ? `<p class="note">Manager penanggung jawab hanya bisa dialihkan oleh ${esc(uName(g.manager))}.</p>` : ''}
<label class="ck"><input type="checkbox" id="gtMs" ${d.ms ? 'checked' : ''}> ◆ Milestone <span class="note">(boleh sampai 52 minggu ke depan; target biasa 8 minggu)</span></label>
<p class="note warnc" id="gtW" aria-live="polite"></p><p class="note bad fmsg" role="alert"></p>
<div class="row act"><button class="btn" type="submit">Simpan</button><button class="btn g" type="button" data-close>Batal</button>${g ? `<button class="btn d" type="button" id="gtH" ${T.length ? 'disabled' : ''}>Hapus target</button>` : ''}</div>${g && T.length ? '<p class="note">Target yang sudah punya activity tidak dapat dihapus.</p>' : ''}</form>`,
    (b) => {
      const q = (s) => b.querySelector(s);
      let yakin = false;
      q('#gtPf').onchange = () => {
        q('#gtP').innerHTML = temaOpts(q('#gtPf').value, '');
      };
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
          cp = q('#gtCp').value.trim(),
          lok = q('#gtL').value.trim(),
          pic = q('#gtC').value,
          mgrId = q('#gtMg').value,
          ms = q('#gtMs').checked;
        m.textContent = '';
        if (!q('#gtPf').value) return ((m.textContent = 'Pilih portofolio.'), q('#gtPf').focus());
        if (!prog) return ((m.textContent = 'Pilih project.'), q('#gtP').focus());
        if (!sas) return ((m.textContent = 'Nama target wajib diisi.'), q('#gtS').focus());
        if (!sb) return ((m.textContent = 'Outcome wajib diisi.'), q('#gtB').focus());
        if (!pic) return ((m.textContent = 'PIC target wajib diisi.'), q('#gtC').focus());
        if (!mgrId || !isMgrId(mgrId)) return ((m.textContent = 'Pilih Manager penanggung jawab.'), q('#gtMg').focus());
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
              p_counterpart: cp,
              p_lokasi: lok,
              p_manager_id: mgrId,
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
        if (cp !== (g.counterpart || '')) ch.counterpart = cp;
        if (lok !== (g.lokasi || '')) ch.lokasi = lok;
        if (pic !== g.pic) ch.pic_id = pic;
        if (mgrId !== g.manager) ch.manager_id = mgrId;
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
    `<form id="kpF" novalidate>${head('Keputusan target ' + kodeTarget(g))}<p><b>${esc(g.sasaran)}</b></p><p class="note">Outcome: ${esc(g.selesaiBila)}</p>
<fieldset class="hasil"><legend>Keputusan</legend><label class="ck"><input type="radio" name="kpK" value="bawa" ${kep === 'bawa' ? 'checked' : ''}> Lanjutkan ke minggu depan <span class="note">(target baru; ${nOpen} activity open ikut pindah)</span></label><label class="ck"><input type="radio" name="kpK" value="tidak_tercapai" ${kep === 'tidak_tercapai' ? 'checked' : ''}> Tidak tercapai</label></fieldset>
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
          'memutuskan target ' + kodeTarget(g) + ' (' + (k === 'bawa' ? 'dilanjutkan' : 'tidak tercapai') + ')',
          g.sasaran,
          (r) => {
            const baru = Array.isArray(r) ? r[1] : null;
            return 'Keputusan tersimpan.' + (baru && baru.kode ? ' Dilanjutkan ke ' + baru.kode + '.' : '');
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
        return `<section class="tgd"><p><span class="code">${esc(kodeTarget(x))}</span> ${labelTarget(x) || `<span class="tgs ${st}">${stgName(st)}</span>`}${x.milestone ? ' <span class="msk" title="Milestone">◆</span>' : ''}${x.kaliDibawa ? ` <span class="tgb">dilanjutkan ${x.kaliDibawa} kali</span>` : ''} <span class="note">${esc(gLabel(gById(x.prog) || { nama: '' }))} · ${mgRentang(x.minggu)} · PIC ${esc(uName(x.pic))}</span></p>
<p class="tgsas">${esc(x.sasaran)}</p>${x.counterpart || x.lokasi ? `<p class="note">${x.counterpart ? '<b>Counterpart:</b> ' + esc(x.counterpart) : ''}${x.counterpart && x.lokasi ? ' · ' : ''}${x.lokasi ? '<b>Lokasi:</b> ' + esc(x.lokasi) : ''}</p>` : ''}<p class="note"><b>Outcome:</b> ${esc(x.selesaiBila)}</p><p class="note"><b>Manager penanggung jawab:</b> ${esc(uName(x.manager))}${timName(timOf(x.manager)) ? ' · ' + esc(timName(timOf(x.manager))) : ''}</p>
${x.hasil === 'tercapai' ? `<p class="note">${x.otomatis ? 'Tercapai otomatis: semua activity diterima' : 'Ditandai tercapai oleh ' + esc(uName(x.evalOleh))} · ${esc(wib(x.evalPada))}</p>` : ''}${x.hasil && x.hasil !== 'tercapai' ? `<p><b>Hasil:</b> ${stgName(x.hasil)}${x.catatanEval ? ' — ' + esc(x.catatanEval) : ''} <span class="note">(${esc(uName(x.evalOleh))}, ${esc(wib(x.evalPada))})</span></p>` : ''}${baru ? `<p class="note">Dilanjutkan ke ${esc(kodeTarget(baru))}</p>` : ''}${x.asal && tgById(x.asal) ? `<p class="note">Lanjutan dari ${esc(kodeTarget(tgById(x.asal)))}</p>` : ''}
${T.length ? `<ul class="att">${T.map((t) => `<li><button type="button" data-rt="${esc(t.id)}"><b>${esc(t.judul)}</b><span><span class="code">${esc(tcode(t))}</span> · ${esc(uName(t.pic))} · ${dmy(t.tenggat)} · ${esc(stTugasTarget(t))}${adaKendala(t) ? ' · ' + bendera() : ''}</span></button></li>`).join('')}</ul>` : '<p class="note">Belum ada activity untuk target ini.</p>'}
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
// cara membaca target mingguan, ditampilkan di Pengaturan › Panduan
function panduanTarget() {
  return `<li><b>Target</b> = hasil yang ingin dicapai satu project dalam satu minggu (Senin–Jumat): <b>Nama target</b>, <b>Outcome</b> (hasil yang bisa dicek), dan bila ada <b>Counterpart</b> (mis. EBTKE, PIP, PT BEST) serta <b>Lokasi</b> (mis. PLTU Suralaya, PLTGU Belawan). Hanya Manager yang membuat, mengubah, menandai, dan memutuskan target. Setiap target punya <b>Manager penanggung jawab</b> (bawaan: pembuatnya), terlihat di rincian target; hanya Manager itu yang bisa mengalihkannya ke Manager lain.</li><li><b>Tercapai</b> kapan saja: otomatis saat semua activity untuk target itu sudah ditutup dan diterima Manager, atau ditandai Manager (bisa ditarik kembali). Target tercapai otomatis kembali berjalan bila mendapat activity baru atau activity-nya dibuka lagi.</li><li><b>Status target</b>: Rencana (minggu depan), Berjalan (minggu ini), Tercapai, dan Perlu keputusan (minggu sudah lewat, belum tercapai). Mulai Jumat, Manager memutuskan target yang belum tercapai: <b>Lanjutkan ke minggu depan</b> (target baru; activity open ikut pindah) atau <b>Tidak tercapai</b> (catatan wajib).</li><li><b>Dilanjutkan n kali</b>: berapa kali target ini sudah dilanjutkan dari minggu sebelumnya.</li><li><b>Papan minggu</b>: angka besar = target tercapai dari semua target minggu itu; kolom Sen–Jum berisi target yang tercapai pada hari itu, kolom Belum berisi target yang belum tercapai. Kolom hari ini terangkat. Target yang sudah tercapai diringkas satu baris; klik <b>Lihat activity</b> untuk melihat activity-nya.</li><li><b>◆ Milestone</b>: target penting; boleh direncanakan sampai 52 minggu ke depan (target biasa 8 minggu).</li><li><b>Project diam</b>: ada activity open, tetapi tidak ada activity yang dibuat, diubah, atau ditutup lebih dari ${HARI_DIAM} hari.</li><li><b>Activity di luar target</b>: activity open yang tidak dikaitkan ke target (rutin, administrasi). Tetap boleh.</li><li><b>Peta target</b>: hijau tercapai, kuning dilanjutkan ke minggu berikutnya, merah tidak tercapai, biru berjalan, garis putus-putus rencana, abu-abu tua bergaris tebal perlu keputusan; sel berisi nama target (◆ = milestone), dan bila satu project punya lebih dari satu target di minggu yang sama, selnya ditumpuk. Rentang 8 minggu = 3 minggu lalu s.d. 4 minggu ke depan; 6 bulan = 8 minggu lalu s.d. 17 minggu ke depan.</li>`;
}
