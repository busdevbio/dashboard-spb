// Timeline (Gantt) dan drag jadwal.
// Classic script: berbagi lingkup global dengan core.js, db.js, dan file js/ lain.
// ---- timeline (Gantt) ----
const PPD = { minggu: 30, bulan: 9, kuartal: 3.4 };
function vTimeline(v) {
  const keepX = v.dataset.v === 'timeline' && $('tlw') ? $('tlw').scrollLeft : null,
    keepY = v.dataset.v === 'timeline' && $('tlw') ? $('tlw').scrollTop : 0;
  v.dataset.v = 'timeline';
  const ppd = PPD[TL.zoom],
    td = today();
  const T = S.tasks.filter(
    (t) =>
      inScope(t) && (!TF.pic || t.pic === TF.pic) && (!TF.mine || t.pic === me.id) && (TL.done || t.status !== 'done'),
  );
  let lo = addDays(td, -14),
    hi = addDays(td, 75);
  T.forEach((t) => {
    const s = t.mulai || t.tenggat,
      e = t.tenggat || t.mulai;
    if (s && s < lo) lo = s;
    if (e && e > hi) hi = e;
  });
  S.groups.forEach((g) => {
    if (g.target && g.target > hi && (!scope || g.id === scope || g.parent === scope || topId(scope) === g.parent))
      hi = g.target;
  });
  lo = addDays(lo, -7).slice(0, 8) + '01';
  hi = addDays(hi, 21);
  const n = dd(lo, hi) + 1,
    W = Math.round(n * ppd),
    X = (d) => Math.round(dd(lo, d) * ppd);
  TLC = { lo, ppd };
  let hd = '',
    we = '';
  for (let d = lo; d <= hi; ) {
    const y = +d.slice(0, 4),
      m = +d.slice(5, 7),
      nx = (m === 12 ? y + 1 + '-01' : y + '-' + String(m + 1).padStart(2, '0')) + '-01',
      end = nx > hi ? addDays(hi, 1) : nx;
    hd += `<div class="mo" style="left:${X(d)}px;width:${X(end) - X(d)}px">${BLN[m - 1]} ${y}</div>`;
    d = nx;
  }
  for (let i = 0; i < n; i++) {
    const d = addDays(lo, i),
      wd = new Date(d + 'T00:00:00Z').getUTCDay();
    if (TL.zoom === 'minggu') {
      hd += `<div class="tk${wd === 0 || wd === 6 ? ' we' : ''}" style="left:${X(d)}px;width:${ppd}px">${+d.slice(8)}</div>`;
      if (wd === 6) we += `<div class="wk" style="left:calc(var(--lw) + ${X(d)}px);width:${2 * ppd}px"></div>`;
    } else if (TL.zoom === 'bulan' && wd === 1)
      hd += `<div class="tk" style="left:${X(d)}px;width:${7 * ppd}px">${+d.slice(8)}</div>`;
  }
  const G = scope ? [gById(topId(scope))].filter(Boolean) : tops();
  let rows = '',
    unsched = 0;
  G.forEach((g) => {
    rows += `<div class="trw g" style="--c:${esc(g.warna)}"><div class="tll"><span class="tt">${esc(gLabel(g))}</span></div><div class="tlr" style="width:${W}px"></div></div>`;
    subs(g.id)
      .filter((s) => !scope || scope === s.id || scope === g.id)
      .forEach((s) => {
        const a = T.filter((t) => t.subgrup === s.id),
          dated = a.filter((t) => t.mulai || t.tenggat);
        unsched += a.length - dated.length;
        const h = health(s.id),
          hc = {
            ok: 'var(--done)',
            risk: 'var(--warn)',
            off: 'var(--block)',
            done: 'var(--done)',
            none: 'var(--todo)',
          }[h[0]];
        let sum = '';
        if (dated.length) {
          const s0 = dated.map((t) => t.mulai || t.tenggat).sort()[0],
            e0 = dated
              .map((t) => t.tenggat || t.mulai)
              .sort()
              .pop();
          const all = S.tasks.filter((t) => t.subgrup === s.id);
          sum = `<div class="tsum" style="left:${X(s0)}px;width:${Math.max(X(addDays(e0, 1)) - X(s0), 6)}px;--hc:${hc}" title="${esc(s.nama)}: ${dmy(s0)} – ${dmy(e0)}, ${pct(all)}% selesai"><i style="width:${pct(all)}%"></i></div>`;
        }
        if (s.target)
          sum += `<div class="tbr ms ro" style="left:${X(s.target)}px;opacity:.55" title="Target program ${dmy(s.target)}"></div>`;
        const open = !TL.col.has(s.id);
        rows += `<div class="trw s"><div class="tll"><button type="button" class="tgl" data-tg="${esc(s.id)}" aria-expanded="${open}" aria-label="${open ? 'Ciutkan' : 'Bentangkan'} ${esc(s.nama)}">${open ? '▾' : '▸'}</button><span class="code">${esc(s.kode)}</span><span class="tt" title="${esc(s.nama)}">${esc(s.nama)}</span>${hpill(s.id)}</div><div class="tlr" style="width:${W}px">${sum}</div></div>`;
        if (open)
          dated
            .sort((x, y) => (x.mulai || x.tenggat).localeCompare(y.mulai || y.tenggat))
            .forEach((t) => {
              const s1 = t.mulai || t.tenggat,
                e1 = t.tenggat || t.mulai,
                w = waiting(t),
                ed = can.edit(t),
                lw = X(addDays(e1, 1)) - X(s1);
              const cls = t.milestone ? 'ms' : 'st-' + t.status;
              const bar = `<div class="tbr ${cls}${isLate(t) && !t.milestone ? ' late' : ''}${w ? ' wait' : ''}${ed ? '' : ' ro'}" data-tb="${esc(t.id)}" tabindex="0" role="button" style="left:${X(t.milestone ? e1 : s1)}px;width:${Math.max(lw, 8)}px" title="${esc(tcode(t) + ' ' + t.judul)} · ${dmy(s1)}${s1 !== e1 ? ' – ' + dmy(e1) : ''} · ${stName(t.status)}${w ? ' · menunggu ' + esc(tcode(w)) : ''}${ed ? ' · geser untuk mengubah jadwal' : ''}">${ed && !t.milestone ? '<span class="h l"></span><span class="h r"></span>' : ''}<span class="lbl${t.milestone || lw < 130 ? ' out' : ''}">${esc(t.judul)}</span></div>`;
              rows += `<div class="trw t"><div class="tll"><span class="code">${esc(tcode(t))}</span><span class="tt" title="${esc(t.judul)}">${esc(t.judul)}</span><span class="who" title="${esc(uName(t.pic))}">${esc(ini(t.pic))}</span></div><div class="tlr" style="width:${W}px">${bar}${t.baseline && t.baseline !== e1 ? `<div class="bl" style="left:${X(addDays(t.baseline, 1))}px" title="Tenggat awal ${dmy(t.baseline)}"></div>` : ''}</div></div>`;
            });
      });
  });
  const tx = X(td);
  v.innerHTML = `<div class="bar"><div class="seg" role="group" aria-label="Skala waktu">${[
    ['minggu', 'Minggu'],
    ['bulan', 'Bulan'],
    ['kuartal', 'Kuartal'],
  ]
    .map(([k, l]) => `<button type="button" data-z="${k}" aria-pressed="${TL.zoom === k}">${l}</button>`)
    .join(
      '',
    )}</div><button class="btn g sm" type="button" id="tlToday">Ke hari ini</button><select id="tlpic" aria-label="Saring PIC">${userOpts(TF.pic, 'Semua anggota')}</select><label class="ck"><input type="checkbox" id="tlmine" ${TF.mine ? 'checked' : ''}> Tugas saya</label><label class="ck"><input type="checkbox" id="tldone" ${TL.done ? 'checked' : ''}> Tampilkan selesai</label><span style="flex:1"></span><button class="btn g sm" type="button" id="tlAll">${TL.col.size ? 'Bentangkan semua' : 'Ciutkan semua'}</button><button class="btn y" type="button" id="tlAdd" ${anyCreate() ? '' : 'disabled'}>+ Tambah tugas</button></div>
<div class="tlw" id="tlw"><div class="tlg" style="width:calc(var(--lw) + ${W}px)"><div class="tlh"><div class="tll">Grup · program · tugas</div><div class="tlr" style="width:${W}px;height:46px">${hd}</div></div>${we}${rows}<div class="tdy" style="left:calc(var(--lw) + ${tx}px)"><span>Hari ini</span></div></div></div>
<div class="tlleg"><span><i class="dot st-todo"></i>Belum dimulai</span><span><i class="dot st-run"></i>On progress</span><span><i class="dot st-block"></i>Terkendala</span><span><i class="dot st-done"></i>Selesai</span><span><i class="msd"></i>Milestone</span><span>Garis putus-putus: menunggu tugas lain</span><span>Bingkai merah: lewat tenggat</span><span>Garis tipis: tenggat awal (baseline)</span><span>Batang abu-abu di baris program: rentang jadwal dan % selesai</span></div>
${unsched ? `<p class="note" style="margin-top:6px">${unsched} tugas belum punya tanggal dan tidak tampil di timeline. Isi tanggal mulai atau tenggat di tab Tugas.</p>` : ''}<p class="note" style="margin-top:6px">${me.role === 'viewer' ? 'Role Viewer hanya bisa melihat.' : 'Geser batang untuk memindahkan jadwal, tarik ujung kiri atau kanan untuk mengubah tanggal mulai atau tenggat. Klik batang untuk membuka rincian.'}</p>`;
  const w = $('tlw');
  if (keepX != null && !TL.first) {
    w.scrollLeft = keepX;
    w.scrollTop = keepY;
  } else {
    w.scrollLeft = Math.max(0, tx - 160);
    TL.first = false;
  }
  v.querySelector('.seg').onclick = (e) => {
    const b = e.target.closest('[data-z]');
    if (b) {
      TL.zoom = b.dataset.z;
      TL.first = true;
      render();
    }
  };
  $('tlToday').onclick = () => {
    w.scrollTo({ left: Math.max(0, tx - 160), behavior: 'smooth' });
  };
  $('tlpic').onchange = (e) => {
    TF.pic = e.target.value;
    if (TF.pic) TF.mine = false;
    render();
  };
  $('tlmine').onchange = (e) => {
    TF.mine = e.target.checked;
    if (TF.mine) TF.pic = '';
    render();
  };
  $('tldone').onchange = (e) => {
    TL.done = e.target.checked;
    render();
  };
  $('tlAll').onclick = () => {
    if (TL.col.size) TL.col.clear();
    else
      S.groups.forEach((g) => {
        if (g.parent) TL.col.add(g.id);
      });
    render();
  };
  $('tlAdd').onclick = () => openTask(null);
  w.onclick = (e) => {
    const tg = e.target.closest('[data-tg]');
    if (tg) {
      const id = tg.dataset.tg;
      TL.col.has(id) ? TL.col.delete(id) : TL.col.add(id);
      render();
    }
  };
  w.onkeydown = (e) => {
    const b = e.target.closest('[data-tb]');
    if (b && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      openTask(b.dataset.tb);
    }
  };
  w.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('[data-tb]');
    if (!b || e.button > 0) return;
    const t = tById(b.dataset.tb);
    if (!t) return;
    const mode =
      !can.edit(t) || (t.milestone && !can.ms(t.subgrup))
        ? 'none'
        : e.target.classList.contains('l')
          ? 'l'
          : e.target.classList.contains('r')
            ? 'r'
            : 'm';
    drag = {
      t,
      b,
      mode,
      x: e.clientX,
      s0: t.mulai || t.tenggat,
      e0: t.tenggat || t.mulai,
      ns: null,
      ne: null,
      moved: false,
    };
    try {
      b.setPointerCapture(e.pointerId);
    } catch (_) {}
    e.preventDefault();
  });
  w.addEventListener('pointermove', (e) => {
    if (!drag || drag.mode === 'none') return;
    const dx = Math.round((e.clientX - drag.x) / TLC.ppd);
    if (Math.abs(e.clientX - drag.x) > 3) drag.moved = true;
    if (!drag.moved) return;
    let ns = drag.s0,
      ne = drag.e0;
    if (drag.mode === 'm' || drag.t.milestone) {
      ns = addDays(drag.s0, dx);
      ne = addDays(drag.e0, dx);
    } else if (drag.mode === 'l') {
      ns = addDays(drag.s0, dx);
      if (ns > ne) ns = ne;
    } else {
      ne = addDays(drag.e0, dx);
      if (ne < ns) ne = ns;
    }
    drag.ns = ns;
    drag.ne = ne;
    const X2 = (d) => Math.round(dd(TLC.lo, d) * TLC.ppd);
    drag.b.style.left = X2(drag.t.milestone ? ne : ns) + 'px';
    if (!drag.t.milestone) drag.b.style.width = Math.max(X2(addDays(ne, 1)) - X2(ns), 8) + 'px';
    const l = drag.b.querySelector('.lbl');
    if (l) l.textContent = dmy(ns) + (ns !== ne ? ' – ' + dmy(ne) : '');
  });
  w.addEventListener('pointerup', (e) => {
    if (!drag) return;
    const d = drag;
    drag = null;
    if (!d.moved) {
      openTask(d.t.id);
      return;
    }
    if (d.mode === 'none' || !d.ns) return;
    const t = d.t;
    if ((t.mulai || t.tenggat) === d.ns && (t.tenggat || t.mulai) === d.ne) {
      render();
      return;
    }
    const oldT = t.tenggat || d.ne;
    let inc = 0;
    if (!extFree(t) && d.ne > oldT) {
      const dl = dd(oldT, d.ne);
      if (dl > TOL || (t.ext || 0) >= MAXEXT) {
        toast(
          'Perpanjangan lebih dari ' +
            TOL +
            ' hari atau lebih dari ' +
            MAXEXT +
            ' kali perlu persetujuan Manager. Buka rincian tugas untuk mengajukan.',
        );
        render();
        return;
      }
      inc = 1;
    }
    if (inc) {
      t.ext = (t.ext || 0) + 1;
      t.extLog = [...(t.extLog || []), { dari: oldT, ke: d.ne, by: me.id, at: new Date().toISOString() }];
    }
    t.mulai = t.milestone ? d.ne : d.ns;
    t.tenggat = d.ne;
    t.diubahOleh = me.id;
    t.diubahPada = new Date().toISOString();
    commit(
      'menjadwalkan ulang (' + dmy(t.mulai) + (t.mulai !== t.tenggat ? ' – ' + dmy(t.tenggat) : '') + ')',
      t.judul,
    );
    const nx = S.tasks.filter(
      (x) =>
        x.menunggu === t.id && x.status !== 'done' && (x.mulai || x.tenggat) && (x.mulai || x.tenggat) <= t.tenggat,
    );
    toast(
      nx.length
        ? `Jadwal diperbarui. Perhatian: ${nx.map(tcode).join(', ')} dimulai sebelum tugas ini selesai.`
        : 'Jadwal diperbarui.',
    );
  });
  w.addEventListener('pointercancel', () => {
    drag = null;
    render();
  });
}
