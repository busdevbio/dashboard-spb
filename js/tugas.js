// Tugas: Kanban, Daftar, kartu tugas, form Tambah/Ubah, pop-up Kendala, Tutup tugas, dan Review Manager.
// Spec penyederhanaan 01/12/2026 §2–§6. Semua aksi tugas memanggil fungsi RPC lewat DB.tugas (db.js).
// Classic script: berbagi lingkup global dengan core.js, db.js, dan file js/ lain.

// ---- rentang tanggal (dipakai Kanban/Daftar, Timeline, Riwayat) ----
const RNG = {
  tugas: { dari: '', sampai: '', q: '' },
  timeline: { dari: '', sampai: '', q: 'bulan' },
  riwayat: { dari: '', sampai: '', q: '3bulan' },
};
const awalBulan = (d, n) => {
  const m = +d.slice(5, 7) - 1 + n,
    y = +d.slice(0, 4) + Math.floor(m / 12);
  return y + '-' + String((((m % 12) + 12) % 12) + 1).padStart(2, '0') + '-01';
};
// maju = rentang "3 bulan" ke depan (Timeline); selain itu ke belakang (Riwayat, Kanban)
function rngSet(R, k, maju) {
  const td = today();
  R.q = k;
  if (!k) {
    R.dari = R.sampai = '';
    return;
  }
  if (k === 'minggu') {
    R.dari = addDays(td, -((new Date(td + 'T00:00:00Z').getUTCDay() + 6) % 7));
    R.sampai = addDays(R.dari, 6);
    return;
  }
  const m0 = td.slice(0, 8) + '01';
  if (k === 'bulan') {
    R.dari = m0;
    R.sampai = addDays(awalBulan(m0, 1), -1);
  } else if (maju) {
    R.dari = m0;
    R.sampai = addDays(awalBulan(m0, 3), -1);
  } else {
    R.dari = awalBulan(m0, -2);
    R.sampai = addDays(awalBulan(m0, 1), -1);
  }
}
const rngInit = (R, maju) => {
  if (R.q && R.q !== 'x' && !R.dari) rngSet(R, R.q, maju);
};
function rngBar(R, semua) {
  return `<span class="rng"><label>Dari <input type="date" data-rg="dari" value="${esc(R.dari)}"></label><label>Sampai <input type="date" data-rg="sampai" value="${esc(R.sampai)}"></label><span class="seg" role="group" aria-label="Rentang cepat">${[
    ...(semua ? [['', 'Semua']] : []),
    ['minggu', 'Minggu ini'],
    ['bulan', 'Bulan ini'],
    ['3bulan', '3 bulan'],
  ]
    .map(([k, l]) => `<button type="button" data-rq="${k}" aria-pressed="${R.q === k}">${l}</button>`)
    .join('')}</span></span>`;
}
function rngWire(el, R, maju, cb) {
  el.addEventListener('change', (e) => {
    const x = e.target.closest('[data-rg]');
    if (!x) return;
    R[x.dataset.rg] = x.value;
    R.q = R.dari || R.sampai ? 'x' : '';
    cb();
  });
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-rq]');
    if (!b) return;
    rngSet(R, b.dataset.rq, maju);
    cb();
  });
}
// tugas beririsan dengan rentang: open = mulai–deadline; closed = tanggal ditutup
const dalamRng = (t, R) => {
  if (!R.dari && !R.sampai) return true;
  const lo = R.dari || '0000',
    hi = R.sampai || '9999';
  if (!isOpen(t)) {
    const d = tglTutup(t);
    return !!d && d >= lo && d <= hi;
  }
  const s = t.mulai || t.tenggat,
    e = t.tenggat || t.mulai;
  return !s || (s <= hi && e >= lo);
};

// ---- saringan tab Tugas ----
function tSaring(t) {
  const q = TF.q.trim().toLowerCase();
  return (
    inScope(t) &&
    // anggota: hanya activity dengan PIC dirinya; Manager/VP/Sekretaris: saringan tim asal PIC (spec dua-manager §3)
    (aktSendiri() ? t.pic === me.id : tTim(t, timSaring('act'))) &&
    // saringan sementara satu orang (dari Beban kerja; chip "Hanya … ✕")
    (!TF.pic || t.pic === TF.pic) &&
    (!TF.mine || t.pic === me.id) &&
    (!TF.prog ||
      (TF.prog === '__tanpa'
        ? (gById(t.subgrup) || {}).jenis === 'tanpa_project'
        : t.subgrup === TF.prog || topId(t.subgrup) === TF.prog)) &&
    (!TF.pri || t.prioritas === 'tinggi') &&
    // saringan sementara dari kotak "kendala" / "lewat deadline" di sidebar (dihapus lewat chip ✕)
    (!TF.ken || (TF.ken === 'kendala' ? isOpen(t) && adaKendala(t) : isLate(t))) &&
    (!TF.tgt ||
      (TF.tgt === 'none'
        ? !t.target
        : TF.tgt === 'mi'
          ? !!t.target && tgById(t.target)?.minggu === mingguIni()
          : t.target === TF.tgt)) &&
    (!q || [tcode(t), t.judul, t.catatan].join(' ').toLowerCase().includes(q))
  );
}
// isi Kanban & Daftar: open, menunggu review, selesai 14 hari terakhir (atau sesuai rentang bila dipilih)
function visible() {
  const R = RNG.tugas,
    d14 = addDays(today(), -14);
  return semuaT().filter(
    (t) =>
      tSaring(t) &&
      dalamRng(t, R) &&
      (kolomOf(t) !== 'selesai' || R.dari || R.sampai || tglTutup(t) >= d14 || !t.ditutupPada),
  );
}
const urutTugas = (a, b) =>
  adaKendala(b) - adaKendala(a) ||
  isLate(b) - isLate(a) ||
  (b.prioritas === 'tinggi') - (a.prioritas === 'tinggi') ||
  (a.tenggat || '9').localeCompare(b.tenggat || '9');
const urutTutup = (a, b) => (b.ditutupPada || '').localeCompare(a.ditutupPada || '');

// kanan kepala halaman (spec tampilan §7): Bahan rakor (sekunder) + Tambah tugas (utama)
function tugasAksi() {
  const act = $('vact');
  act.innerHTML = `<div class="tgact"><button class="btn g" type="button" id="tcopy">${ikon('dok')}Bahan rakor</button><button class="btn" type="button" id="tadd"${anyCreate() ? '' : ' disabled'}>${ikon('tambah')}Tambah activity</button></div>`;
  act.onclick = (e) => {
    if (e.target.closest('#tadd')) openTask(null);
    else if (e.target.closest('#tcopy')) rakor();
  };
}
// jumlah saringan di "Saringan lain" (cari, tema, prioritas) yang sedang aktif
const nLain = () => !!TF.q.trim() + !!TF.prog + !!TF.pri;
function vTugas(v) {
  tugasAksi();
  if (v.dataset.v !== 'tugas') {
    v.dataset.v = 'tugas';
    // bar saringan satu panel (mockup tugas-kanban): Target · PIC · Dari · Sampai · Saringan lain ·
    // centang "Kendala dan lewat deadline paling atas"; baris kedua (cari, tema, prioritas) dibuka lewat Saringan lain
    v.innerHTML = `<div class="tfl" id="tfl"><label class="fi"><span>Target</span><select id="ttgt" aria-label="Saring target"></select></label><span class="fi" id="ttim"></span><span class="rng" id="trng"></span><button type="button" class="tlain" id="tlain" aria-expanded="false" aria-controls="tfl2" title="Saringan lain: cari, project, prioritas" aria-label="Saringan lain"></button><label class="ck tatas"><input type="checkbox" id="tatas"> Kendala dan lewat deadline paling atas</label><div class="tfl2" id="tfl2" hidden><input id="tq" type="search" placeholder="Cari kode, judul, catatan…" aria-label="Cari activity"><select id="tprog" aria-label="Saring project"></select><label class="ck"><input type="checkbox" id="tpri"> Prioritas saja</label></div></div><div class="tinfo" id="tinfo"></div><div id="tbody"></div>`;
    $('tq').value = TF.q;
    let qT;
    $('tq').oninput = (e) => {
      clearTimeout(qT);
      qT = setTimeout(() => {
        TF.q = e.target.value;
        drawTasks();
      }, 150);
    };
    // saringan tim (tanpa pilihan per orang); anggota tidak mendapat saringan
    $('ttim').onclick = (e) => {
      const b = e.target.closest('[data-tim]');
      if (!b) return;
      setTimSaring('act', b.dataset.tim);
      drawTasks();
    };
    $('tprog').onchange = (e) => {
      TF.prog = e.target.value;
      drawTasks();
    };
    $('ttgt').onchange = (e) => {
      TF.tgt = e.target.value;
      drawTasks();
    };
    $('tpri').onchange = (e) => {
      TF.pri = e.target.checked;
      drawTasks();
    };
    $('tatas').onchange = (e) => {
      TF.atas = e.target.checked;
      drawTasks();
    };
    $('tlain').onclick = () => {
      TF.lain = !TF.lain;
      drawTasks();
      if (TF.lain) $('tq').focus();
    };
    rngWire($('trng'), RNG.tugas, false, drawTasks);
    $('tinfo').onclick = (e) => {
      if (e.target.closest('[data-picx]')) {
        TF.pic = '';
        TF.mine = false;
      } else if (e.target.closest('[data-kenx]')) TF.ken = '';
      else return;
      drawTasks();
    };
    $('tinfo').onchange = (e) => {
      if (e.target.id !== 'tkel') return;
      TF.kel = e.target.checked;
      drawTasks();
    };
    const b = $('tbody');
    b.onclick = (e) => {
      if (e.target.closest('a[href]')) return;
      if (e.target.closest('[data-hist]')) {
        go('riwayat');
        return;
      }
      const tb = e.target.closest('[data-tgb]');
      if (tb) return bukaTarget(tb.dataset.tgb);
      const c = e.target.closest('[data-id]');
      if (c) openTask(c.dataset.id);
    };
    b.onkeydown = (e) => {
      const c = e.target.closest('[data-id]');
      if (c && e.target === c && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        openTask(c.dataset.id);
      }
    };
  }
  drawTasks();
}
const tglPendek = (d) => (d ? d.slice(8, 10) + '/' + d.slice(5, 7) : '');
const linkOk = (u) => /^https:\/\/\S+$/i.test(u || '');
// label kode target (mis. 1.2/M49) di baris atas kartu, warna Berjalan
function tgLabel(t) {
  const x = t.target && tgById(t.target);
  return x
    ? `<span class="ctg" title="${esc('Target ' + kodeTarget(x) + ': ' + x.sasaran)}">${esc(kodeTarget(x))}</span>`
    : '';
}
// opsi dropdown Target di bar Tugas: Semua · Target minggu ini · Tanpa target · target minggu ini (sesuai scope)
function tgtOpts() {
  const W = targetMg(mingguIni()).sort(urutTarget),
    x = TF.tgt && !['mi', 'none'].includes(TF.tgt) ? tgById(TF.tgt) : null,
    L = x && !W.includes(x) ? [x, ...W] : W,
    o = (v, l) => `<option value="${esc(v)}"${TF.tgt === v ? ' selected' : ''}>${esc(l)}</option>`;
  return (
    o('', 'Semua target') +
    o('mi', 'Target minggu ini') +
    o('none', 'Tanpa target') +
    (L.length
      ? `<optgroup label="${esc('Target ' + mgLabel(mingguIni()))}">${L.map((g) => o(g.id, kodeTarget(g) + ' · ' + (g.sasaran.length > 50 ? g.sasaran.slice(0, 50) + '…' : g.sasaran))).join('')}</optgroup>`
      : '')
  );
}
// kartu Kanban (spec tampilan §7, mockup tugas-kanban): kode + label target + Prioritas; judul (+ bendera);
// kotak kendala; PIC (avatar) dan jam + deadline. Tanpa tombol: klik kartu membuka form tugas (Kendala, Tutup, Review).
function card(t) {
  const k = kolomOf(t),
    open = isOpen(t),
    late = isLate(t),
    kd = adaKendala(t);
  const tg = !open
    ? k === 'selesai'
      ? (t.hasilTutup === 'tidak_bisa' ? 'tidak selesai ' : 'diterima ') +
        tglPendek(t.reviewPada ? tglWIB(t.reviewPada) : tglTutup(t))
      : 'ditutup ' + tglPendek(tglTutup(t))
    : late
      ? 'lewat ' + lateDays(t) + ' hari'
      : tglPendek(t.tenggat);
  const judulTg = open && t.tenggat ? 'Deadline ' + dmy(t.tenggat) + (t.mulai ? ' · mulai ' + dmy(t.mulai) : '') : '';
  return `<article class="cd${kd || late ? ' kend' : ''}" data-id="${esc(t.id)}" tabindex="0" role="button" aria-label="${esc(tcode(t) + ' ' + t.judul)}"><div class="ct num"><span class="code">${esc(tcode(t))}</span>${tgLabel(t)}${t.prioritas === 'tinggi' ? '<span class="cpri">Prioritas</span>' : ''}</div><h3>${kd ? bendera() : ''}<span>${esc(t.judul)}</span></h3>${kd ? `<p class="kdl" title="${esc('Sejak ' + dmy(tglWIB(t.terhambatSejak)))}">${esc(t.alasan)}</p>` : ''}${open && t.reviewCatatan ? `<p class="rvl">Dikembalikan: ${esc(t.reviewCatatan)}</p>` : ''}<div class="cf"><span class="who" title="${esc(uName(t.pic))}">${avatar(t.pic)}<span class="wn">${esc(uPendek(t.pic))}</span></span>${tg ? `<span class="due num${late && open ? ' bad' : ''}"${judulTg ? ` title="${esc(judulTg)}"` : ''}>${ikon('jam')}${esc(tg)}</span>` : ''}</div></article>`;
}
function drawTasks() {
  if (!$('tbody')) return;
  if (TF.layout !== 'daftar') TF.layout = 'papan';
  drawSub();
  const tk = aktSendiri() ? '' : segTim('act', timSaring('act'));
  $('ttim').innerHTML = tk;
  $('ttim').hidden = !tk;
  $('tprog').innerHTML =
    '<option value="">Semua project</option><option value="__tanpa">Tanpa project</option>' +
    tops()
      .map(
        (g) =>
          `<optgroup label="${esc(gLabel(g))}"><option value="${esc(g.id)}">Seluruh ${esc(gLabel(g))}</option>${subs(
            g.id,
          )
            .filter((s) => s.jenis === 'inisiatif' || s.id === TF.prog)
            .map((s) => `<option value="${esc(s.id)}">${esc(projLabel(s))}</option>`)
            .join('')}</optgroup>`,
      )
      .join('');
  $('tprog').value = TF.prog;
  if (TF.tgt && !['mi', 'none'].includes(TF.tgt) && !tgById(TF.tgt)) TF.tgt = '';
  $('ttgt').innerHTML = tgtOpts();
  $('ttgt').value = TF.tgt;
  $('tpri').checked = TF.pri;
  $('tatas').checked = TF.atas !== false;
  $('tadd') && ($('tadd').disabled = !anyCreate());
  const R = RNG.tugas;
  $('trng').innerHTML =
    `<label class="fi"><span>Dari</span><input type="date" data-rg="dari" value="${esc(R.dari)}"></label><label class="fi"><span>Sampai</span><input type="date" data-rg="sampai" value="${esc(R.sampai)}"></label>`;
  const nl = nLain(),
    buka = TF.lain || nl > 0;
  $('tfl2').hidden = !buka;
  $('tlain').setAttribute('aria-expanded', String(buka));
  $('tlain').innerHTML = ikon('saring') + (nl ? `<span class="tln num">${nl}</span>` : '');
  const L = visible(),
    sc = scope ? gById(scope) : null;
  $('tinfo').innerHTML =
    (TF.pic || TF.mine
      ? `<button type="button" class="chip" aria-pressed="true" data-picx>Hanya ${esc(uName(TF.mine ? me.id : TF.pic))} ✕</button>`
      : '') +
    (TF.ken
      ? `<button type="button" class="chip" aria-pressed="true" data-kenx>${TF.ken === 'kendala' ? 'Hanya kendala' : 'Hanya lewat deadline'} ✕</button>`
      : '') +
    (TF.layout === 'daftar'
      ? `<span class="note">${L.length} activity${aktSendiri() ? ' Anda' : timSaring('act') ? ' tim ' + esc(timName(timSaring('act'))) : ''}${sc ? ' di ' + esc(gLabel(sc)) : ' di semua portofolio'}${R.dari || R.sampai ? ' · rentang ' + dmy(R.dari) + ' – ' + dmy(R.sampai) : ''}</span><label class="ck"><input type="checkbox" id="tkel" ${TF.kel ? 'checked' : ''}> Kelompokkan per target</label>`
      : '');
  $('tinfo').hidden = !$('tinfo').innerHTML;
  if (TF.layout === 'daftar') {
    const baris = (t) => {
      const x = t.target && tgById(t.target);
      return `<tr class="rw" data-id="${esc(t.id)}" tabindex="0"><td class="nw code tk1">${esc(tcode(t))}</td><td class="tk2"><b>${esc(t.judul)}</b></td><td class="tkx">${esc(gById(t.subgrup)?.nama || '')}</td><td class="nw ${x ? 'tk3' : 'tkx'}">${x ? `<span class="code" title="${esc(x.sasaran)}">${esc(kodeTarget(x))}</span>` : '<span class="note">–</span>'}</td><td class="tk3">${esc(uName(t.pic))}</td><td class="nw tkx">${dmy(t.mulai)}</td><td class="nw tk3 ${isLate(t) ? 'bad' : ''}">${dmy(t.tenggat)}</td><td class="c tkp">${t.prioritas === 'tinggi' ? '<span class="star" title="Prioritas">★</span>' : ''}</td><td class="c tkp">${adaKendala(t) ? `<span title="${esc(t.alasan)}">${bendera()}</span>` : ''}</td><td class="nw tk3">${esc(stTugasTarget(t))}</td></tr>`;
    };
    const urut = (a, b) =>
      tcode(a).localeCompare(tcode(b), undefined, { numeric: true }) ||
      (a.tenggat || '9').localeCompare(b.tenggat || '9');
    let rows;
    if (TF.kel) {
      // kelompok per target (urut minggu terbaru, lalu kode), "Tanpa target" paling bawah
      const G = [...new Set(L.map((t) => t.target || ''))]
        .map((id) => (id ? tgById(id) || { id, minggu: '', no: 0, prog: '' } : null))
        .sort((a, b) => !a - !b || (a && b ? b.minggu.localeCompare(a.minggu) || urutTarget(a, b) : 0));
      rows = G.map((x) => {
        const A = L.filter((t) => (t.target || '') === (x ? x.id : '')).sort(urut),
          st = x && x.sasaran ? statusTarget(x) : '';
        return `<tr class="dkel"><th colspan="10">${x && x.sasaran ? `<button type="button" class="lk" data-tgb="${esc(x.id)}"><span class="code">${esc(kodeTarget(x))}</span></button> ${esc(x.sasaran)} <span class="tgs ${st}">${esc(stgName(st))}</span>` : 'Tanpa target'} <span class="note">· ${A.length} activity</span></th></tr>${A.map(baris).join('')}`;
      }).join('');
    } else rows = [...L].sort(urut).map(baris).join('');
    $('tbody').innerHTML =
      `<div class="panel scroll" style="padding:0"><table class="tbum"><thead><tr><th>Kode</th><th>Judul</th><th>Project</th><th>Target</th><th>PIC</th><th>Mulai</th><th>Deadline</th><th class="c" title="Prioritas">★</th><th class="c" title="Kendala">${bendera()}</th><th>Kolom</th></tr></thead><tbody>${rows || '<tr><td colspan="10" class="empty">Tidak ada activity pada saringan ini.</td></tr>'}</tbody></table></div>`;
    return;
  }
  const d14 = addDays(today(), -14),
    rg = R.dari || R.sampai,
    lama = rg
      ? 0
      : semuaT().filter((t) => tSaring(t) && kolomOf(t) === 'selesai' && t.ditutupPada && tglTutup(t) < d14).length,
    // urutan kolom open: kendala & lewat deadline paling atas (centang, bawaan) lalu deadline terdekat
    urutOpen =
      TF.atas === false
        ? (a, b) =>
            (a.tenggat || '9').localeCompare(b.tenggat || '9') ||
            (b.prioritas === 'tinggi') - (a.prioritas === 'tinggi')
        : urutTugas,
    ket = {
      menunggu_review: 'dinilai Manager',
      selesai: rg
        ? (R.dari ? tglPendek(R.dari) : '…') + ' – ' + (R.sampai ? tglPendek(R.sampai) : '…')
        : '14 hari terakhir',
    };
  $('tbody').innerHTML = `<div class="board b4">${KOL.map(([k, l]) => {
    const it = L.filter((t) => kolomOf(t) === k).sort(
      k === 'belum_dimulai' || k === 'on_progress' ? urutOpen : urutTutup,
    );
    return `<section class="col" data-kol="${k}"><div class="ch"><i class="kdot k-${k}" aria-hidden="true"></i><h2>${l}</h2><span class="n num">${it.length}</span>${ket[k] ? `<span class="chx num">${ket[k]}</span>` : ''}</div>${it.map(card).join('')}${k === 'selesai' && lama ? `<button type="button" class="tglk oldd" data-hist>${lama} activity ditutup lebih dari 14 hari lalu · lihat Riwayat</button>` : ''}</section>`;
  }).join('')}</div>`;
}
async function copySum() {
  const L = visible().filter(isOpen),
    by = {};
  L.forEach((t) => {
    (by[t.pic] = by[t.pic] || []).push(t);
  });
  let s =
    'Ringkasan Dashboard SPB per ' + dmy(today()) + (scope ? ' — ' + gLabel(gById(scope) || { nama: '' }) : '') + '\n';
  Object.keys(by)
    .sort((a, b) => uName(a).localeCompare(uName(b)))
    .forEach((p) => {
      s += '\n' + uName(p) + ':\n';
      by[p].forEach((t) => {
        s +=
          '- [' +
          tcode(t) +
          '] ' +
          t.judul +
          ' (' +
          kolName(kolomOf(t)) +
          (t.tenggat ? '; deadline ' + dmy(t.tenggat) : '') +
          (isLate(t) ? '; LEWAT DEADLINE' : '') +
          (adaKendala(t) ? '; kendala: ' + t.alasan : '') +
          ')\n';
      });
    });
  if (!L.length) s += '\nTidak ada activity open pada saringan ini.\n';
  try {
    await navigator.clipboard.writeText(tr(s));
    toast('Ringkasan tersalin. Tempel di WhatsApp atau notulen rakor.');
  } catch (e) {
    modal(
      `${head('Salin ringkasan')}<p class="note">Salin teks berikut secara manual.</p><textarea readonly style="min-height:240px">${esc(s)}</textarea>`,
    );
  }
}

// ---- aksi lewat RPC: tombol dikunci selama menunggu, galat server tampil di form ----
async function aksiTugas(b, fn, args, log, judul, ok) {
  const m = b.querySelector('.fmsg'),
    btns = [...b.querySelectorAll('button')];
  btns.forEach((x) => (x.disabled = true));
  if (m) m.textContent = '';
  try {
    const r = await DB.tugas(fn, args);
    closeM();
    addLog(log, judul);
    save();
    if (ok) toast(typeof ok === 'function' ? ok(r) : ok);
    return r;
  } catch (e) {
    btns.forEach((x) => (x.disabled = false));
    if (m) m.textContent = e.message;
    else toast(e.message);
    return null;
  }
}

// pilihan "Untuk target": hanya target berjalan/rencana di project terpilih (atau target yang sudah tertaut), plus Other (di luar target)
function tgOpts(prog, sel) {
  const L = (S.targets || [])
      .filter((g) => (g.prog === prog && targetBuka(g)) || (sel && g.id === sel))
      .sort(urutTarget),
    // target kunci (tahap project) yang belum tercapai ikut ditawarkan
    K = (S.kunci || []).filter((g) => (g.prog === prog && !g.hasil) || (sel && g.id === sel)),
    pot = (x) => (x.length > 70 ? x.slice(0, 69) + '…' : x),
    o = (g) =>
      `<option value="${esc(g.id)}"${g.id === sel ? ' selected' : ''}>${esc(kodeTarget(g))}${g.milestone ? ' ◆' : ''} · ${esc(pot(g.sasaran))}</option>`,
    ok = (g) =>
      `<option value="${esc(g.id)}"${g.id === sel ? ' selected' : ''}>◆ ${esc(kodeKunci(g))} · ${esc(pot(g.sasaran))}</option>`;
  return '<option value="">Other</option>' + K.map(ok).join('') + L.map(o).join('');
}
// ---- form Tambah / Ubah tugas (satu layar) ----
// baris aksi kotak "Ditutup": review (kiri) + Hapus tugas (kanan, terpisah dari aksi utama)
function aksiTutup(t) {
  const rev =
      t.review === 'menunggu' && can.review()
        ? '<button class="btn" type="button" data-fr="ok">✓ Terima</button><button class="btn g" type="button" data-fr="back">↩ Kembalikan</button>'
        : '',
    hap = can.hapus(t) ? '<button class="btn d sm tbhapus" type="button" id="fHapus">Hapus activity</button>' : '';
  return rev || hap ? `<div class="row tbact">${rev}${hap}</div>` : '';
}
function openTask(id, pre) {
  const t = id ? tAny(id) : null;
  if (id && !t) return;
  if (!t && !anyCreate()) {
    toast('Role Anda tidak dapat membuat activity.');
    return;
  }
  pre = pre || {};
  const preT = !id && pre.target ? tgById(pre.target) : null;
  if (preT) pre.subgrup = preT.prog;
  const mgr = mgrRecv(),
    open = !t || isOpen(t),
    ro = !!t && (!open || !can.edit(t)),
    selfOnly = !t && !can.assign(),
    lockP = !!t && !ro && !can.pic(t),
    lockC = !!t && !ro && !can.core(t),
    firstSub =
      pre.subgrup ||
      (
        S.groups.find(
          (g) =>
            g.parent &&
            !g.arsip &&
            projForm(g) &&
            g.jenis !== 'tanpa_project' &&
            can.create(g.id) &&
            (scope ? g.id === scope || g.parent === scope : true),
        ) ||
        S.groups.find((g) => g.parent && !g.arsip && projForm(g) && can.create(g.id)) ||
        {}
      ).id ||
      '';
  const d = t
    ? {
        judul: t.judul,
        subgrup: t.subgrup,
        pic: t.pic,
        mulai: t.mulai,
        tenggat: t.tenggat,
        pri: t.prioritas === 'tinggi',
        target: t.target || '',
        jk: t.jenisKerja || '',
        catatan: t.catatan,
        tautan: t.tautan,
      }
    : {
        judul: pre.judul || '',
        subgrup: firstSub,
        pic: selfOnly ? me.id : pre.pic != null && pre.pic !== '' ? pre.pic : me.id,
        // tugas untuk target: mulai paling cepat Senin minggu target, deadline Jumat minggu target
        mulai: preT && preT.minggu > today() ? preT.minggu : today(),
        tenggat: preT && jumatOf(preT.minggu) >= today() ? jumatOf(preT.minggu) : addDays(today(), 7),
        pri: pre.prioritas === 'tinggi' || pre.prioritas === true,
        target: preT ? preT.id : pre.target || '',
        jk: pre.jenisKerja || '',
        catatan: pre.catatan || '',
        tautan: '',
      };
  const dis = ro ? 'disabled' : '',
    sh = t && t.baseline && t.tenggat && t.baseline !== t.tenggat ? dd(t.baseline, t.tenggat) : 0,
    pendingPic = t && (S.req || []).some((r) => r.jenis === 'pic' && r.task === t.id && r.status === 'menunggu');
  let info = '';
  if (t && !open)
    info = `<div class="tutupbox"><p><b>Ditutup ${dmy(tglTutup(t))}</b> oleh ${esc(uName(t.ditutupOleh))} · <span class="hl ${esc(t.hasilTutup)}">${hasilName(t.hasilTutup)}</span> · ${t.review === 'ok' ? 'Diterima' + (t.reviewOleh ? ' (' + esc(uName(t.reviewOleh)) + ')' : '') : '<b class="warnc">Menunggu review Manager</b>'}</p>${t.catatanTutup ? `<p>Catatan: ${esc(t.catatanTutup)}</p>` : ''}${linkOk(t.tautanTutup) ? `<p><a href="${esc(t.tautanTutup)}" target="_blank" rel="noopener">↗ Link hasil</a></p>` : ''}${aksiTutup(t)}</div>`;
  modal(
    `<form id="tF" novalidate>${head(t ? (ro ? 'Rincian activity ' : 'Ubah activity ') + tcode(t) : 'Tambah activity')}${t && open && !can.edit(t) ? '<p class="note">Anda hanya bisa melihat activity ini. Yang bisa mengubah: PIC, pembuat, pemberi activity, atau Manager.</p>' : ''}${info}
<label for="fJ">Apa yang dikerjakan?<input id="fJ" maxlength="300" required value="${esc(d.judul)}" placeholder="mis. Normalisasi harga kontrak ke Rp/ton franco PLTU" ${ro || lockC ? 'disabled' : ''}></label>
<label for="fS">Project<select id="fS" ${ro || lockC ? 'disabled' : ''}>${subOpts(d.subgrup, (s) => can.create(s.id) && projForm(s))}</select></label><p class="note" id="fSg" aria-live="polite"></p>
<label for="fTg"><span>Untuk target</span><select id="fTg" ${dis}>${tgOpts(d.subgrup, d.target)}</select></label><p class="note" id="fTgn"></p>
<fieldset class="jkf" ${dis}><legend>Jenis pekerjaan <span class="note">(label; ditebak dari judul)</span></legend><div class="jkc" id="fJkc">${JENIS_KERJA.map(([k, l]) => `<button type="button" class="chip" data-jk="${k}" aria-pressed="${k === d.jk}" ${dis}>${esc(l)}</button>`).join('')}</div><p class="note">Rapat, survei, dan Persuratan yang ditutup tercatat di riwayat stakeholder project.</p></fieldset>
<label for="fPic">PIC<select id="fPic" ${ro || lockP || selfOnly ? 'disabled' : ''}>${userOpts(d.pic, t ? 'Belum ditentukan' : '')}</select></label>${lockP && open ? `<p class="note">PIC terkunci. ${pendingPic ? '<b class="warnc">Pengalihan PIC sedang menunggu persetujuan Manager.</b>' : '<button type="button" class="lk" id="fAlih">Ajukan pengalihan PIC ke Manager</button>'}</p>` : ''}${selfOnly ? '<p class="note">Activity yang Anda buat menjadi activity Anda sendiri. Penugasan ke anggota lain dilakukan Manager atau VP.</p>' : ''}
<div class="g2"><label for="fM0">Mulai<input type="date" id="fM0" value="${esc(d.mulai)}" ${dis}></label><label for="fT">Deadline<input type="date" id="fT" value="${esc(d.tenggat)}" ${dis}></label></div><p class="note warnc" id="fTw" aria-live="polite"></p>
${t && t.baseline ? `<p class="note">Deadline awal ${dmy(t.baseline)}${sh ? ` (bergeser ${sh > 0 ? '+' : ''}${sh} hari)` : ''}</p>` : ''}${t && open && mgr && !ro ? '<label class="ck"><input type="checkbox" id="fRb"> Jadikan deadline ini sebagai deadline awal baru (rebaseline)</label>' : ''}
<div class="row ckrow"><label class="ck"><input type="checkbox" id="fP" ${d.pri ? 'checked' : ''} ${dis}> Prioritas</label></div>
<label for="fC">Catatan (opsional)<textarea id="fC" maxlength="4000" ${dis}>${esc(d.catatan)}</textarea></label>
<label for="fL">Link file (opsional)<input id="fL" type="url" maxlength="400" placeholder="https://..." value="${esc(d.tautan)}" ${dis}></label>${t && linkOk(t.tautan) ? `<p class="note"><a href="${esc(t.tautan)}" target="_blank" rel="noopener">↗ Buka link file</a></p>` : ''}
${t && open && adaKendala(t) ? `<p class="kdl">${bendera()} ${esc(t.alasan)} · sejak ${dmy(tglWIB(t.terhambatSejak))} ${can.kendala(t) ? '<button type="button" class="lk" id="fKd">Ubah / teratasi</button>' : ''}</p>` : ''}${t && open && t.reviewCatatan ? `<p class="rvl">↩ Catatan Manager: ${esc(t.reviewCatatan)}</p>` : ''}
${t ? `<p class="note">${esc(jejakUbah(t))}</p>` : ''}
<p class="note bad fmsg" id="fM" role="alert"></p>
<div class="row act">${ro ? '<button class="btn g" type="button" data-close>Tutup</button>' : `<button class="btn" type="submit">Simpan</button><button class="btn g" type="button" data-close>Batal</button>${t && can.kendala(t) && !adaKendala(t) ? `<button class="btn g" type="button" id="fKd2">${bendera()} Kendala</button>` : ''}${t && can.tutup(t) ? '<button class="btn d tok" type="button" id="fTutup">Selesaikan</button>' : ''}`}</div></form>`,
    (b) => {
      const q = (s) => b.querySelector(s),
        fJ = q('#fJ'),
        fS = q('#fS'),
        sg = q('#fSg'),
        fTg = q('#fTg'),
        tw = q('#fTw');
      let touched = !!t || !!pre.subgrup,
        jkSet = !!d.jk,
        jk = d.jk;
      const cekTanpa = () => {
        const g = gById(fS.value);
        q('#fTgn').textContent =
          g && g.jenis === 'tanpa_project' ? 'Tanpa project: activity masuk Other (tidak untuk target).' : '';
      };
      const setJk = (k, manual) => {
        jk = k;
        if (manual) jkSet = true;
        b.querySelectorAll('[data-jk]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.jk === k)));
      };
      b.querySelectorAll('[data-jk]').forEach(
        (x) =>
          (x.onclick = () => {
            if (!ro) setJk(jk === x.dataset.jk ? '' : x.dataset.jk, true);
          }),
      );
      cekTanpa();
      // peringatan lunak: deadline melewati Jumat minggu target (tetap bisa disimpan)
      const cekTw = () => {
        const g = tgById(fTg.value),
          ten = q('#fT').value;
        tw.textContent =
          g && ten && ten > jumatOf(g.minggu)
            ? `Deadline di luar minggu target ${kodeTarget(g)} (Jumat ${dmy(jumatOf(g.minggu))}). Tetap bisa disimpan.`
            : '';
      };
      cekTw();
      // ganti project → daftar target ikut project, pilihan target dikosongkan
      fS.addEventListener('change', (e) => {
        if (e.isTrusted) touched = true;
        sg.textContent = '';
        fTg.innerHTML = tgOpts(fS.value, '');
        cekTanpa();
        cekTw();
      });
      fTg.addEventListener('change', () => {
        if (fTg.value) touched = true;
        cekTw();
      });
      q('#fT').addEventListener('change', cekTw);
      q('#fT').addEventListener('input', cekTw);
      fJ.addEventListener('input', () => {
        if (!jkSet && !ro) setJk(tebakJenisKerja(fJ.value), false);
        if (touched) return;
        const g = guessProg(fJ.value, (x) => can.create(x.id) && projForm(x) && x.jenis !== 'tanpa_project');
        if (g && g !== fS.value) {
          fS.value = g;
          fTg.innerHTML = tgOpts(g, '');
          sg.textContent = 'Project ditebak dari judul. Ganti bila kurang tepat.';
        }
      });
      q('#fAlih')?.addEventListener('click', () => {
        closeM();
        askPic(t.id);
      });
      q('#fKd')?.addEventListener('click', () => openKendala(t.id));
      q('#fKd2')?.addEventListener('click', () => openKendala(t.id));
      q('#fTutup')?.addEventListener('click', () => openTutup(t.id));
      b.querySelectorAll('[data-fr]').forEach((x) => (x.onclick = () => openReview(t.id, x.dataset.fr)));
      q('#fHapus')?.addEventListener('click', () => openHapus(t.id));
      if (ro) return;
      q('#tF').onsubmit = (e) => {
        e.preventDefault();
        const m = q('#fM'),
          v = (s) => q(s).value.trim(),
          judul = v('#fJ'),
          prog = fS.value,
          pic = q('#fPic').value,
          mul = q('#fM0').value,
          ten = q('#fT').value,
          link = v('#fL'),
          pri = q('#fP').checked,
          tgt = fTg.value;
        if (!judul) return ((m.textContent = 'Judul wajib diisi.'), fJ.focus());
        if (!prog) return (m.textContent = 'Pilih project.');
        if (!mul || !ten) return (m.textContent = 'Isi tanggal mulai dan deadline.');
        if (ten < mul) return (m.textContent = 'Deadline harus sama dengan atau setelah tanggal mulai.');
        if (link && !linkOk(link)) return ((m.textContent = 'Link harus diawali https://'), q('#fL').focus());
        if (!pic) return (m.textContent = 'Pilih PIC.');
        if (!t) {
          aksiTugas(
            b,
            'tambah_tugas',
            {
              p_judul: judul,
              p_program_id: prog,
              p_pic_id: pic,
              p_mulai: mul,
              p_tenggat: ten,
              p_prioritas: pri,
              p_catatan: v('#fC'),
              p_tautan: link,
              p_dari_arahan_id: pre.dariCatatan || null,
              p_target_id: tgt || null,
              p_jenis_pekerjaan: jk || null,
            },
            'menambah activity',
            judul,
            (r) => 'Activity ' + (r && r.kode ? r.kode + ' ' : '') + 'tersimpan.',
          );
          return;
        }
        const ch = {};
        if (judul !== t.judul) ch.judul = judul;
        if (prog !== t.subgrup) ch.program_id = prog;
        if (pic !== t.pic) ch.pic_id = pic;
        if (mul !== t.mulai) ch.mulai = mul;
        if (ten !== t.tenggat) ch.tenggat = ten;
        if (q('#fRb') && q('#fRb').checked) ch.tenggat_awal = ten;
        if (pri !== (t.prioritas === 'tinggi')) ch.prioritas = pri;
        if (tgt !== (t.target || '')) ch.target_id = tgt || null;
        if (jk !== (t.jenisKerja || '') && jk) ch.jenis_pekerjaan = jk;
        if (v('#fC') !== (t.catatan || '').trim()) ch.catatan = v('#fC');
        if (link !== (t.tautan || '')) ch.tautan = link;
        if (!Object.keys(ch).length) {
          closeM();
          return;
        }
        aksiTugas(
          b,
          'ubah_tugas',
          { p_id: t.id, p_perubahan: ch },
          'memperbarui activity' + (ch.tenggat ? ' (deadline ' + dmy(t.tenggat) + ' → ' + dmy(ten) + ')' : ''),
          judul,
          'Tersimpan.',
        );
      };
    },
  );
}

// ---- pop-up Kendala ----
function openKendala(id) {
  const t = tAny(id);
  if (!t || !can.kendala(t)) return;
  const ada = adaKendala(t);
  modal(
    `<form id="kF" novalidate>${head('Kendala ' + tcode(t))}<p class="note">${esc(t.judul)}</p>
<label for="kT">Kendala<textarea id="kT" maxlength="600" placeholder="Apa kendalanya dan butuh bantuan siapa?">${esc(ada ? t.alasan : '')}</textarea></label>${ada ? `<p class="note">Sejak ${dmy(tglWIB(t.terhambatSejak))}. Kendala lebih dari 5 hari kerja dieskalasi ke Manager.</p>` : ''}
<p class="note bad fmsg" role="alert"></p>
<div class="row act"><button class="btn" type="submit">Simpan</button>${ada ? '<button class="btn g" type="button" id="kOk">Kendala teratasi</button>' : ''}<button class="btn g" type="button" data-close>Batal</button></div></form>`,
    (b) => {
      b.querySelector('#kF').onsubmit = (e) => {
        e.preventDefault();
        const x = b.querySelector('#kT').value.trim();
        if (!x) {
          b.querySelector('.fmsg').textContent = 'Kendala wajib diisi.';
          return;
        }
        aksiTugas(b, 'set_kendala', { p_id: t.id, p_kendala: x }, 'mencatat kendala', t.judul, 'Kendala tersimpan.');
      };
      b.querySelector('#kOk')?.addEventListener('click', () =>
        aksiTugas(b, 'hapus_kendala', { p_id: t.id }, 'kendala teratasi', t.judul, 'Kendala teratasi.'),
      );
    },
  );
}

// ---- pop-up Selesaikan activity (tutup_tugas: Selesai / Tidak dapat diselesaikan) ----
function openTutup(id) {
  const t = tAny(id);
  if (!t || !can.tutup(t)) return;
  const mPic = S.users.some((u) => u.id === t.pic && u.aktif && u.role === 'superadmin' && u.eskalasi);
  modal(
    `<form id="xF" novalidate>${head('Tutup activity ' + tcode(t))}<p class="note">${esc(t.judul)}</p>
<fieldset class="hasil"><legend>Hasil</legend><label class="ck"><input type="radio" name="xH" value="selesai" checked> Selesai</label><label class="ck"><input type="radio" name="xH" value="tidak_bisa"> Tidak dapat diselesaikan</label></fieldset>
<label for="xC"><span>Catatan <span class="note" id="xCn">(wajib: hasil yang dicapai)</span></span><textarea id="xC" maxlength="2000" placeholder="Hasil, kesimpulan, atau tindak lanjut"></textarea></label>
<label for="xL"><span>Link <span class="note">(opsional)</span></span><input id="xL" type="url" maxlength="400" placeholder="https://..."></label>
<p class="note">${mPic ? 'Activity milik Manager langsung diterima.' : 'Setelah ditutup, activity masuk Menunggu review dan dinilai Manager.'}</p>
<p class="note bad fmsg" role="alert"></p>
<div class="row act"><button class="btn" type="submit">Tutup</button><button class="btn g" type="button" data-close>Batal</button></div></form>`,
    (b) => {
      const h = () => b.querySelector('input[name=xH]:checked').value,
        sync = () => {
          const tb = h() === 'tidak_bisa';
          b.querySelector('.fmsg').textContent = '';
          b.querySelector('#xCn').textContent = tb
            ? '(wajib: alasan tidak dapat diselesaikan)'
            : '(wajib: hasil yang dicapai)';
          b.querySelector('#xC').placeholder = tr(
            tb ? 'Alasan activity tidak dapat diselesaikan' : 'Hasil, kesimpulan, atau tindak lanjut',
          );
        };
      b.querySelectorAll('input[name=xH]').forEach((x) => (x.onchange = sync));
      b.querySelector('#xC').oninput = () => (b.querySelector('.fmsg').textContent = '');
      b.querySelector('#xF').onsubmit = (e) => {
        e.preventDefault();
        const m = b.querySelector('.fmsg'),
          c = b.querySelector('#xC').value.trim(),
          l = b.querySelector('#xL').value.trim();
        if (!c) {
          m.textContent =
            h() === 'tidak_bisa'
              ? 'Catatan (alasan) wajib diisi bila activity tidak dapat diselesaikan.'
              : 'Catatan (hasil) wajib diisi saat menyelesaikan activity.';
          b.querySelector('#xC').focus();
          return;
        }
        if (l && !linkOk(l)) {
          m.textContent = 'Link harus diawali https://';
          return;
        }
        aksiTugas(
          b,
          'tutup_tugas',
          { p_id: t.id, p_hasil: h(), p_catatan: c, p_tautan: l },
          'menyelesaikan activity (' + hasilName(h()) + ')',
          t.judul,
          (r) =>
            r && r.review === 'ok'
              ? 'Activity diselesaikan dan langsung diterima.'
              : 'Activity diselesaikan. Menunggu review Manager.',
        );
      };
    },
  );
}

// ---- hapus tugas yang sudah ditutup (Super Admin/Manager; dijaga RPC hapus_tugas) ----
function openHapus(id) {
  const t = tAny(id);
  if (!t || !can.hapus(t)) return;
  modal(
    `<form id="hF" novalidate>${head('Hapus activity ' + tcode(t))}<p><b>${esc(t.judul)}</b></p>
<p class="note">PIC ${esc(uName(t.pic))} · ditutup ${dmy(tglTutup(t))} · ${hasilName(t.hasilTutup)}</p>
<p class="note warnc">Activity dan seluruh riwayatnya dihapus permanen. Yang tersisa hanya catatan di menu Aktivitas (kode, judul, PIC, alasan).</p>
<label for="hA"><span>Alasan menghapus <span class="note">(wajib)</span></span><textarea id="hA" maxlength="300" placeholder="mis. activity uji coba"></textarea></label>
<p class="note bad fmsg" role="alert"></p>
<div class="row act"><button class="btn d" type="submit">Hapus permanen</button><button class="btn g" type="button" data-close>Batal</button></div></form>`,
    (b) => {
      b.querySelector('#hF').onsubmit = async (e) => {
        e.preventDefault();
        const m = b.querySelector('.fmsg'),
          a = b.querySelector('#hA').value.trim(),
          btns = [...b.querySelectorAll('button')];
        if (!a) {
          m.textContent = 'Alasan menghapus wajib diisi.';
          b.querySelector('#hA').focus();
          return;
        }
        btns.forEach((x) => (x.disabled = true));
        try {
          await DB.tugas('hapus_tugas', { p_id: t.id, p_alasan: a });
          closeM();
          toast('Activity ' + tcode(t) + ' dihapus.');
        } catch (err) {
          btns.forEach((x) => (x.disabled = false));
          m.textContent = err.message;
        }
      };
    },
  );
}
// ---- pop-up Review Manager ----
function openReview(id, fokus) {
  const t = tAny(id);
  if (!t || t.review !== 'menunggu' || !can.review()) return;
  const lk = t.tautanTutup || '';
  modal(
    `<form id="rF" novalidate>${head('Review activity')}<p><b>${esc(tcode(t))} · ${esc(t.judul)}</b></p>
<p class="note">${esc(uName(t.pic))} · ditutup ${dmy(tglTutup(t))} · <span class="hl ${esc(t.hasilTutup)}">${hasilName(t.hasilTutup)}</span></p>
<div class="tutupbox"><p>Catatan: ${esc(t.catatanTutup || '–')}</p>${linkOk(lk) ? `<p><a href="${esc(lk)}" target="_blank" rel="noopener">↗ Link</a></p>` : ''}</div>
<label for="rC"><span>Catatan review <span class="note">(wajib bila dikembalikan)</span></span><textarea id="rC" maxlength="1000" placeholder="${t.hasilTutup === 'tidak_bisa' ? 'Terima = alasan diterima; Kembalikan = activity dilanjutkan' : 'Apa yang perlu diperbaiki'}"></textarea></label>
<p class="note bad fmsg" role="alert"></p>
<div class="row act"><button class="btn" type="button" data-k="ok">✓ Terima</button><button class="btn g" type="button" data-k="belum_oke">↩ Kembalikan</button><button class="btn g" type="button" data-close>Batal</button></div></form>`,
    (b) => {
      if (fokus === 'back') setTimeout(() => b.querySelector('#rC').focus(), 40);
      b.querySelector('#rF').onsubmit = (e) => e.preventDefault();
      b.querySelectorAll('[data-k]').forEach(
        (x) =>
          (x.onclick = () => {
            const k = x.dataset.k,
              c = b.querySelector('#rC').value.trim();
            if (k === 'belum_oke' && !c) {
              b.querySelector('.fmsg').textContent = 'Catatan review wajib diisi bila activity dikembalikan.';
              b.querySelector('#rC').focus();
              return;
            }
            aksiTugas(
              b,
              'review_tugas',
              { p_id: t.id, p_keputusan: k, p_catatan: c },
              k === 'ok' ? 'menerima ' + tcode(t) : 'mengembalikan ' + tcode(t),
              t.judul,
              k === 'ok'
                ? 'Diterima. ' + uName(t.pic) + ' mendapat pemberitahuan.'
                : 'Dikembalikan ke ' + uName(t.pic) + '.',
            );
          }),
      );
    },
  );
}
