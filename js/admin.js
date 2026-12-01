// Portofolio/program, ringkasan strategis, arahan & catatan, grup, pengguna, aktivitas, hak akses.
// Classic script: berbagi lingkup global dengan core.js, db.js, dan file js/ lain.
// ---- Portofolio: kartu program tanpa status RAG (spec 01/12/2026) ----
// urutan & filter Portofolio disimpan per browser
let PORTO = (() => {
  const d = { urut: 'perhatian', sembunyi: true };
  try {
    return { ...d, ...(JSON.parse(localStorage.getItem('spbPorto') || '{}') || {}) };
  } catch (e) {
    return d;
  }
})();
function simpanPorto() {
  try {
    localStorage.setItem('spbPorto', JSON.stringify(PORTO));
  } catch (e) {}
}
// "Paling perlu perhatian": lewat deadline + 🚩 terbanyak, lalu program diam, lalu kode
function urutProg(ss) {
  const byKode = (a, b) => (a.kode || '').localeCompare(b.kode || '', undefined, { numeric: true });
  if (PORTO.urut === 'kode') return [...ss].sort(byKode);
  const k = new Map(ss.map((s) => [s.id, hitung(tugasProg(s.id))]));
  return [...ss].sort(
    (a, b) =>
      k.get(b.id).lt + k.get(b.id).kd - (k.get(a.id).lt + k.get(a.id).kd) ||
      isDiam(b.id) - isDiam(a.id) ||
      byKode(a, b),
  );
}
const iniPic = (id) => `<span class="ini" title="${esc(uName(id))}">${esc(ini(id))}</span>`;
// satu baris tugas sorotan; klik membuka rincian tugas
function srtRow(t) {
  const ld = lateDays(t),
    ic = adaKendala(t) ? '🚩' : isOpen(t) ? '' : '✓';
  return `<button type="button" class="srt${isOpen(t) ? '' : ' tt'}" data-t="${esc(t.id)}"><span class="ic">${ic}</span><span class="code">${esc(tcode(t))}</span><span class="jd">${esc(t.judul)}</span>${t.pic ? iniPic(t.pic) : '<span class="ini">–</span>'}<span class="sm">${esc(statusTugas(t))}${t.tenggat ? ' · deadline ' + tglPendek(t.tenggat) : ''}${ld ? ' · <span class="bad">lewat ' + ld + ' hari</span>' : ''}</span></button>`;
}
function pcard(s) {
  const a = tugasProg(s.id),
    h = hitung(a),
    o = a.filter(isOpen),
    pics = [...new Set(o.map((t) => t.pic).filter(Boolean))],
    akt = aktivitasTerakhir(s.id),
    cap = capaianTerakhir(s.id),
    nx = o.filter((t) => t.milestone && t.tenggat).sort((x, y) => x.tenggat.localeCompare(y.tenggat))[0],
    srt = tugasSorotan(s.id);
  return `<div class="pc" role="button" tabindex="0" data-sg="${esc(s.id)}" style="--c:${esc(colorOf(s.id))}"><div class="pch"><span class="code">${esc(s.kode)}</span><b>${esc(s.nama)}</b><span class="pics">${pics.slice(0, 4).map(iniPic).join('')}${pics.length > 4 ? `<span class="ini">+${pics.length - 4}</span>` : ''}</span></div>
<div class="pcn"><div><b>${h.o}</b><span>tugas open</span></div><div class="${h.kd ? 'bad' : ''}"><b>${h.kd}</b><span>🚩 kendala</span></div><div class="${h.lt ? 'bad' : ''}"><b>${h.lt}</b><span>lewat deadline</span></div></div>
${isDiam(s.id) ? `<p class="note warnc diam">Tidak ada aktivitas sejak ${dmy(akt)} (${dd(akt, today())} hari)</p>` : ''}${srt.length ? `<div class="srts">${srt.map(srtRow).join('')}</div>` : ''}${cap ? `<p class="note cap"><b>Terakhir selesai:</b> ${esc(cap.judul)} (${tglPendek(tglTutup(cap))})${cap.catatanTutup ? ' — ' + esc(cuplik(cap.catatanTutup)) : ''}</p>` : ''}<p class="note">${nx ? '◆ Milestone berikutnya: ' + esc(nx.judul) + ' · ' + dmy(nx.tenggat) : 'Belum ada milestone terjadwal'}</p></div>`;
}
// program tanpa tugas dalam satu baris (bisa diklik ke Timeline)
const belumAda = (ss) =>
  ss.length
    ? `<p class="note bat">Belum ada tugas: ${ss.map((s) => `<button type="button" class="lnkb" data-sg="${esc(s.id)}">${esc(gLabel(s))}</button>`).join(', ')}</p>`
    : '';
function vProgram(v) {
  v.dataset.v = 'program';
  const G = scope ? [gById(topId(scope))].filter(Boolean) : tops(),
    P = progs();
  v.innerHTML =
    `<div class="bar pbar"><span class="note">Urutkan</span>${[
      ['perhatian', 'Paling perlu perhatian'],
      ['kode', 'Kode'],
    ]
      .map(
        ([k, l]) =>
          `<button type="button" class="chip" data-urut="${k}" aria-pressed="${PORTO.urut === k}">${l}</button>`,
      )
      .join(
        '',
      )}<span style="flex:1"></span><button type="button" class="chip" data-sembunyi aria-pressed="${!!PORTO.sembunyi}">Sembunyikan program tanpa tugas</button></div>` +
    G.map((g) => {
      const ss = subs(g.id).filter((s) => P.includes(s)),
        h = hitung(ss.flatMap((s) => tugasProg(s.id))),
        ada = ss.filter((s) => tugasProg(s.id).length),
        kosong = ss.filter((s) => !tugasProg(s.id).length),
        kartu = urutProg(PORTO.sembunyi ? ada : ss);
      return `<section class="pg"><div class="pgh" style="--c:${esc(g.warna)}"><h2>${esc(gLabel(g))}</h2><span class="note">${ss.length} program · ${h.o} tugas open · ${h.kd} 🚩 · ${h.lt} lewat deadline</span></div><div class="cards">${kartu.map(pcard).join('') || (ss.length ? '' : '<p class="empty">Belum ada program.</p>')}</div>${PORTO.sembunyi ? belumAda(kosong) : ''}</section>`;
    }).join('') +
    `<details class="panel"><summary>Cara membaca kartu program</summary><ul class="howto"><li><b>🚩 kendala</b>: tugas open yang ditandai ada kendala oleh PIC. Kendala lebih dari 5 hari kerja dieskalasi ke Manager.</li><li><b>Lewat deadline</b>: tugas open yang deadline-nya sudah terlewati. Lebih dari 3 hari dieskalasi ke Manager.</li><li><b>Program diam</b>: ada tugas open, tetapi tidak ada tugas yang dibuat, diubah, atau ditutup selama lebih dari ${HARI_DIAM} hari.</li><li><b>3 tugas sorotan</b>: tugas open dengan 🚩 atau lewat deadline lebih dulu (paling lama telat di atas), lalu tugas open lain menurut deadline terdekat, lalu tugas yang baru ditutup bila masih ada tempat.</li><li>Klik baris tugas untuk membuka rinciannya; klik bagian lain kartu untuk membuka Timeline program.</li><li>Tugas dihitung selesai setelah ditutup dan dinilai Sudah oke oleh Manager.</li></ul></details>`;
  v.onclick = (e) => {
    const u = e.target.closest('[data-urut]');
    if (u) {
      PORTO.urut = u.dataset.urut;
      simpanPorto();
      vProgram(v);
      return;
    }
    if (e.target.closest('[data-sembunyi]')) {
      PORTO.sembunyi = !PORTO.sembunyi;
      simpanPorto();
      vProgram(v);
      return;
    }
    const tt = e.target.closest('[data-t]');
    if (tt) {
      openTask(tt.dataset.t);
      return;
    }
    const c = e.target.closest('[data-sg]');
    if (c) {
      scope = c.dataset.sg;
      go('timeline');
    }
  };
  v.onkeydown = (e) => {
    const c = e.target.closest('[data-sg]');
    if (c && c === e.target && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      scope = c.dataset.sg;
      go('timeline');
    }
  };
}
// ---- ringkasan strategis (VP/Direksi) ----
// umur masalah tugas eskalasi (hari kalender): yang paling lama telat/terkendala di atas
const umurEsk = (t) => Math.max(lateDays(t), adaKendala(t) ? dd(tglWIB(t.terhambatSejak), today()) : 0);
function vStrategis(v) {
  v.dataset.v = 'strategis';
  const P = progs(),
    PS = new Set(P.map((s) => s.id)),
    td = today(),
    T = S.tasks.filter((t) => PS.has(t.subgrup)),
    O = T.filter(isOpen),
    h = hitung(T),
    esk = O.filter(isEskalasi).sort((a, b) => umurEsk(b) - umurEsk(a)),
    kd5 = O.filter((t) => adaKendala(t) && hkSejak(t.terhambatSejak) > 5).length,
    lt3 = O.filter((t) => lateDays(t) > 3).length,
    nP = new Set(O.map((t) => t.subgrup)).size,
    diam = P.filter((s) => isDiam(s.id)).sort((a, b) =>
      (aktivitasTerakhir(a.id) || '').localeCompare(aktivitasTerakhir(b.id) || ''),
    );
  const msd = T.filter((t) => t.milestone && base(t) && base(t) <= td),
    mso = msd.filter((t) => selesaiOk(t) && tglTutup(t) <= base(t));
  const N = S.notes.filter((n) => !n.done && (!scope || n.grup === topId(scope))),
    old = N.map((n) => n.tanggal)
      .filter(Boolean)
      .sort()[0];
  const head = `${h.o} tugas open di ${nP} program · ${esk.length ? esk.length + ' dieskalasi · ' : ''}${mso.length} dari ${msd.length} milestone jatuh tempo tercapai.`;
  // perlu perhatian: tugas eskalasi lalu program diam, maks. 7 butir
  const att = [
    ...esk.map((t) => {
      const ld = lateDays(t),
        hk = adaKendala(t) ? hkSejak(t.terhambatSejak) : 0;
      return `<li><button type="button" data-t="${esc(t.id)}"><b><span class="code">${esc(tcode(t))}</span> ${esc(t.judul)}</b><span>${esc(uName(t.pic))}${ld ? ' · <span class="bad">lewat ' + ld + ' hari</span>' : ''}${hk ? ' · <span class="bad">kendala ' + hk + ' hari kerja</span>' : ''}</span>${adaKendala(t) ? `<span>🚩 ${esc(t.alasan)}</span>` : ''}</button></li>`;
    }),
    ...diam.map((s) => {
      const akt = aktivitasTerakhir(s.id);
      return `<li><button type="button" data-sg="${esc(s.id)}"><b><span class="code">${esc(s.kode)}</span> ${esc(s.nama)} — tidak ada aktivitas ${dd(akt, td)} hari</b><span>Aktivitas terakhir ${dmy(akt)} · ${hitung(tugasProg(s.id)).o} tugas open</span></button></li>`;
    }),
  ];
  const up = T.filter(
    (t) => t.milestone && isOpen(t) && t.tenggat && t.tenggat >= td && t.tenggat <= addDays(td, 90),
  ).sort((a, b) => a.tenggat.localeCompare(b.tenggat));
  // capaian 30 hari: milestone dan tugas prioritas yang ditutup Selesai dan dinilai oke
  const got = T.filter(
    (t) =>
      (t.milestone || t.prioritas === 'tinggi') &&
      selesaiOk(t) &&
      t.hasilTutup !== 'tidak_bisa' &&
      tglTutup(t) >= addDays(td, -30),
  )
    .sort((a, b) => (b.ditutupPada || '').localeCompare(a.ditutupPada || ''))
    .slice(0, 8);
  const G = scope ? [gById(topId(scope))].filter(Boolean) : tops();
  v.innerHTML = `${tops().some((g) => can.arahan(g.id)) && !staff(me) ? '<div class="row" style="justify-content:flex-end;margin-bottom:6px"><button class="btn y" type="button" data-arahan>+ Beri arahan</button><button class="btn" type="button" data-asg>+ Beri tugas</button><button class="btn g" type="button" data-cmp>+ Kirim pesan</button><button class="btn g" type="button" data-rakor>Bahan rakor</button></div>' : ''}<p class="headline">${esc(head)}</p>
<div class="kpis k4"><div class="kp${kd5 ? ' alert' : ''}"><span>Kendala 🚩</span><b>${h.kd}<small> · ${kd5} &gt; 5 hari kerja</small></b></div><div class="kp${lt3 ? ' alert' : ''}"><span>Lewat deadline</span><b>${h.lt}<small> · ${lt3} &gt; 3 hari (dieskalasi)</small></b></div><div class="kp${msd.length - mso.length ? ' alert' : ''}"><span>Milestone jatuh tempo tercapai</span><b>${mso.length}<small> / ${msd.length}</small></b></div><div class="kp"><span>Arahan belum ditindaklanjuti</span><b>${N.length}</b>${old ? `<small class="note">tertua ${dd(old, td)} hari</small>` : ''}</div></div>
<div class="two"><div class="stackv"><div class="panel"><h2>Perlu perhatian atau keputusan</h2><ul class="att">${att.slice(0, 7).join('') || '<li><p class="empty">Tidak ada eskalasi atau program diam.</p></li>'}${att.length > 7 ? `<li><button type="button" data-go="program"><b>Lihat semua di Portofolio</b><span>${att.length - 7} butir lainnya</span></button></li>` : ''}</ul></div>
${G.map((g) => {
  const ss = subs(g.id).filter((s) => P.includes(s)),
    ada = ss.filter((s) => tugasProg(s.id).length),
    kosong = ss.filter((s) => !tugasProg(s.id).length);
  return `<div class="panel"><div class="pgh" style="--c:${esc(g.warna)};margin:0 0 10px"><h2 style="margin:0">${esc(gLabel(g))}</h2></div>${
    ada.length
      ? `<div class="scroll"><table class="peta"><thead><tr><th>Program</th><th class="r">Open</th><th class="r">🚩</th><th class="r">Lewat</th><th class="r">Aktivitas terakhir</th></tr></thead><tbody>${ada
          .map((s) => {
            const x = hitung(tugasProg(s.id)),
              akt = aktivitasTerakhir(s.id);
            return `<tr data-sg="${esc(s.id)}" tabindex="0"><td><span class="code">${esc(s.kode)}</span> ${esc(s.nama)}</td><td class="r">${x.o}</td><td class="r${x.kd ? ' bad' : ''}">${x.kd}</td><td class="r${x.lt ? ' bad' : ''}">${x.lt}</td><td class="r${isDiam(s.id) ? ' warnc' : ''}">${akt ? tglPendek(akt) : '–'}</td></tr>`;
          })
          .join('')}</tbody></table></div>`
      : ''
  }${belumAda(kosong) || (ss.length ? '' : '<p class="empty">Belum ada program.</p>')}</div>`;
}).join('')}</div>
<div class="stackv">${me.role === 'pimpinan' ? asgPanel() : ''}<div class="panel"><h2>Milestone 90 hari ke depan</h2><ul class="mls">${up.map((t) => `<li><time>${dmy(t.tenggat)}</time><span><b>${esc(t.judul)}</b><span class="note"><span class="code">${esc(tcode(t))}</span> · ${esc(gById(t.subgrup)?.nama || '')}</span></span></li>`).join('') || '<li class="empty">Tidak ada milestone 90 hari ke depan.</li>'}</ul></div>
<div class="panel"><h2>Capaian 30 hari terakhir</h2><ul class="mls">${got.map((t) => `<li data-t="${esc(t.id)}"><time>${dmy(tglTutup(t))}</time><span><b>${t.milestone ? '◆ ' : ''}${esc(t.judul)}</b><span class="note"><span class="code">${esc(tcode(t))}</span> · ${esc(gById(t.subgrup)?.nama || '')}${t.catatanTutup ? ' — ' + esc(cuplik(t.catatanTutup)) : ''}</span></span></li>`).join('') || '<li class="empty">Belum ada milestone atau tugas prioritas yang selesai dalam 30 hari terakhir.</li>'}</ul></div></div></div>`;
  v.onclick = (e) => {
    if (e.target.closest('[data-rakor]')) {
      rakor();
      return;
    }
    if (e.target.closest('[data-arahan]')) {
      addNote();
      return;
    }
    if (e.target.closest('[data-cmp]')) {
      compose();
      return;
    }
    if (e.target.closest('[data-asg]')) {
      openTask(null, { pic: '' });
      return;
    }
    if (e.target.closest('[data-go]')) {
      go('program');
      return;
    }
    const tt = e.target.closest('[data-t]');
    if (tt) {
      openTask(tt.dataset.t);
      return;
    }
    const c = e.target.closest('[data-sg]');
    if (c) {
      scope = c.dataset.sg;
      go('timeline');
    }
  };
  v.onkeydown = (e) => {
    const c = e.target.closest('tr[data-sg]');
    if (c && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      scope = c.dataset.sg;
      go('timeline');
    }
  };
}
// ---- catatan & arahan ----
function vNotes(v) {
  v.dataset.v = 'catatan';
  const N = S.notes.filter((n) => !scope || n.grup === topId(scope)),
    tot = N.length,
    dn = N.filter((n) => n.done).length,
    canAdd = tops().some((g) => can.arahan(g.id));
  const G = scope ? [gById(topId(scope))].filter(Boolean) : tops();
  v.innerHTML = `<div class="panel"><div class="row" style="justify-content:space-between;align-items:flex-end"><div><h2>Catatan dan arahan</h2><p class="note">Arahan Direksi dan VP, hasil rakor, temuan audit. Centang bila sudah ditindaklanjuti, atau jadikan tugas agar ada PIC, tanggal, dan muncul di timeline.</p></div><div style="min-width:220px" class="note"><b style="font-size:22px;color:var(--ink)">${dn}</b> / ${tot} selesai<div class="pb" style="height:8px;margin-top:6px"><i style="width:${tot ? (dn / tot) * 100 : 0}%"></i></div></div></div>
<div class="bar" style="margin-top:12px">${[
    ['semua', 'Semua (' + tot + ')'],
    ['belum', 'Belum (' + (tot - dn) + ')'],
    ['selesai', 'Selesai (' + dn + ')'],
  ]
    .map(([k, l]) => `<button type="button" class="chip" data-nf="${k}" aria-pressed="${nF === k}">${l}</button>`)
    .join(
      '',
    )}<span style="flex:1"></span><button class="btn y" type="button" id="nAdd" ${canAdd ? '' : 'disabled'}>+ Tambah catatan</button></div>
${
  G.map((g) => {
    const all = N.filter((n) => n.grup === g.id).sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || ''));
    if (!all.length) return '';
    const L = all.filter((n) => nF === 'semua' || (nF === 'selesai' ? n.done : !n.done));
    if (!L.length) return '';
    const on = all.filter((n) => n.done).length;
    return `<details open><summary><span class="dot" style="background:${esc(g.warna)}"></span>${esc(gLabel(g))}<span class="cnt">${on}/${all.length}</span></summary><ul class="nl">${L.map(
      (n) => {
        const lt = S.tasks.find((t) => t.dariCatatan === n.id);
        const meta = [srcName(n.sumber), dmy(n.tanggal), 'dicatat ' + uName(n.oleh)];
        if (lt) meta.push('tugas ' + tcode(lt) + ': ' + kolName(kolomOf(lt)));
        if (n.done) meta.push('selesai · ' + uName(n.by) + ' · ' + wib(n.at));
        return `<li class="ni${n.done ? ' on' : ''}"><label><input type="checkbox" data-nid="${esc(n.id)}" ${n.done ? 'checked' : ''} ${can.tick(n) ? '' : 'disabled'}><span><span class="tx">${esc(n.teks)}</span><small>${esc(meta.filter(Boolean).join(' · '))}</small></span></label>${lt ? `<button type="button" class="lk" data-open="${esc(lt.id)}">Lihat ${esc(tcode(lt))}</button>` : !n.done && can.create(n.grup) ? `<button type="button" class="lk" data-mk="${esc(n.id)}">Jadikan tugas</button>` : ''}${can.delNote(n) ? `<button type="button" class="lk d" data-nd="${esc(n.id)}">Hapus</button>` : ''}</li>`;
      },
    ).join('')}</ul></details>`;
  }).join('') || '<p class="empty">Belum ada catatan pada saringan ini.</p>'
}</div>`;
  v.onclick = (e) => {
    const f = e.target.closest('[data-nf]'),
      op = e.target.closest('[data-open]'),
      mk = e.target.closest('[data-mk]'),
      nd = e.target.closest('[data-nd]');
    if (f) {
      nF = f.dataset.nf;
      render();
      return;
    }
    if (e.target.closest('#nAdd')) {
      addNote();
      return;
    }
    if (op) {
      openTask(op.dataset.open);
      return;
    }
    if (mk) {
      const n = S.notes.find((x) => x.id === mk.dataset.mk);
      if (n) noteToTask(n);
      return;
    }
    if (nd) {
      if (nd.dataset.arm !== '1') {
        nd.dataset.arm = '1';
        nd.textContent = 'Yakin hapus?';
        return;
      }
      const n = S.notes.find((x) => x.id === nd.dataset.nd);
      S.notes = S.notes.filter((x) => x !== n);
      commit('menghapus catatan', n ? n.teks : '');
    }
  };
  v.onchange = (e) => {
    const id = e.target.dataset.nid;
    if (!id) return;
    const n = S.notes.find((x) => x.id === id);
    if (!n || !can.tick(n)) return;
    n.done = e.target.checked;
    n.by = n.done ? me.id : '';
    n.at = n.done ? new Date().toISOString() : '';
    commit(n.done ? 'menandai catatan selesai' : 'membuka kembali catatan', n.teks);
  };
}
function addNote() {
  const gs = tops().filter((g) => can.arahan(g.id));
  if (!gs.length) return;
  const def = scope && can.arahan(topId(scope)) ? topId(scope) : gs[0].id,
    defS = me.role === 'pimpinan' ? 'vp' : 'internal';
  modal(
    `<form id="nF">${head(me.role === 'pimpinan' ? 'Beri arahan' : 'Tambah catatan')}${me.role === 'pimpinan' ? '<p class="note">Arahan Anda langsung masuk ke Kotak masuk Manager, dan harus dijadikan tugas paling lambat 2 hari kerja.</p>' : ''}<label for="nT">Catatan<textarea id="nT" maxlength="1000" required></textarea></label><div class="g2"><label for="nG">Portofolio<select id="nG">${gs.map((g) => `<option value="${esc(g.id)}"${g.id === def ? ' selected' : ''}>${esc(gLabel(g))}</option>`).join('')}</select></label><label for="nS">Sumber<select id="nS">${SRC.map(([k, l]) => `<option value="${k}"${k === defS ? ' selected' : ''}>${l}</option>`).join('')}</select></label></div><label for="nD">Tanggal arahan<input type="date" id="nD" value="${today()}"></label><div class="row act"><button class="btn" type="submit">Simpan catatan</button><button class="btn g" type="button" data-close>Batal</button></div></form>`,
    (b) => {
      b.querySelector('#nF').onsubmit = (e) => {
        e.preventDefault();
        const teks = b.querySelector('#nT').value.trim();
        if (!teks) return;
        S.notes.push({
          id: uid('n'),
          grup: b.querySelector('#nG').value,
          sumber: b.querySelector('#nS').value,
          teks,
          tanggal: b.querySelector('#nD').value,
          done: false,
          by: '',
          at: '',
          oleh: me.id,
          dibuat: new Date().toISOString(),
        });
        closeM();
        if (nF === 'selesai') nF = 'belum';
        commit('menambah catatan', teks);
      };
    },
  );
}
// ---- grup & program ----
function vGrup(v) {
  v.dataset.v = 'grup';
  v.innerHTML = `<div class="row" style="justify-content:space-between;margin-bottom:12px"><p class="note" style="max-width:80ch">Struktur dua tingkat bernomor seperti WBS: portofolio (1, 2) berisi program (1.1, 1.2, …). Setiap tugas berada di satu program dan mendapat kode otomatis, misalnya 1.2-3.</p>${can.top() ? '<button class="btn y" type="button" data-addtop>+ Portofolio</button>' : ''}</div>
<div class="gt">${tops()
    .map((g) => {
      const ss = subs(g.id);
      return `<div class="gti"><div class="gh" style="--c:${esc(g.warna)}"><div><h3>${esc(gLabel(g))}</h3><span class="note">${esc(g.deskripsi || '')}${g.deskripsi ? ' · ' : ''}${ss.length} program · Admin Grup: ${esc(
        S.users
          .filter((u) => u.role === 'admin' && (u.grup || []).includes(g.id))
          .map((u) => u.nama)
          .join(', ') || 'belum ada',
      )}</span></div><div class="acts">${can.group(g.id) ? `<button class="btn sm" type="button" data-addsub="${esc(g.id)}">+ Program</button>` : ''}${can.top() ? `<button class="btn g sm" type="button" data-edit="${esc(g.id)}">Ubah</button>` : ''}</div></div>
${
  ss
    .map((s) => {
      const a = S.tasks.filter((t) => t.subgrup === s.id);
      return `<div class="sgl"><span class="code">${esc(s.kode)}</span><div><b>${esc(s.nama)}</b><div class="p">${s.deskripsi ? esc(s.deskripsi) + ' · ' : ''}Program owner ${esc(uName(s.pj))}${s.target ? ' · target ' + dmy(s.target) : ''} · ${a.filter(isOpen).length} tugas open · ${pct(a)}% selesai</div></div><div class="acts">${can.group(s.id) ? `<button class="btn g sm" type="button" data-edit="${esc(s.id)}">Ubah</button>` : ''}</div></div>`;
    })
    .join('') || '<p class="empty">Belum ada program.</p>'
}</div>`;
    })
    .join('')}</div>
${
  S.groups.some((g) => g.arsip)
    ? `<details style="margin-top:16px"><summary>Diarsipkan (${S.groups.filter((g) => g.arsip).length})</summary><ul>${S.groups
        .filter((g) => g.arsip)
        .map(
          (g) =>
            `<li>${esc(gLabel(g))}${can.group(g.parent || g.id) ? ` <button class="lk" type="button" data-unarc="${esc(g.id)}">Pulihkan</button>` : ''}</li>`,
        )
        .join('')}</ul></details>`
    : ''
}`;
  v.onclick = (e) => {
    const a = e.target.closest('[data-addsub]'),
      ed = e.target.closest('[data-edit]'),
      un = e.target.closest('[data-unarc]');
    if (e.target.closest('[data-addtop]')) editGroup(null, '');
    else if (a) editGroup(null, a.dataset.addsub);
    else if (ed) editGroup(ed.dataset.edit);
    else if (un) {
      const g = gById(un.dataset.unarc);
      g.arsip = false;
      commit('memulihkan grup', g.nama);
    }
  };
}
function editGroup(id, parent) {
  const g = id ? gById(id) : null,
    isTop = g ? !g.parent : !parent,
    p = g ? g.parent : parent;
  const sib = isTop ? S.groups.filter((x) => !x.parent) : S.groups.filter((x) => x.parent === p);
  const defKode = g ? g.kode : isTop ? String(sib.length + 1) : (gById(p)?.kode || '') + '.' + (sib.length + 1);
  const active = g
    ? S.tasks.filter((t) => (isTop ? topId(t.subgrup) === g.id : t.subgrup === g.id) && isOpen(t)).length
    : 0;
  modal(
    `<form id="gF">${head((g ? 'Ubah ' : 'Tambah ') + (isTop ? 'portofolio' : 'program'))}${!isTop ? `<p class="note">Di dalam grup ${esc(gLabel(gById(p) || { nama: '' }))}</p>` : ''}
<div class="g3"><label for="gK">Kode<input id="gK" maxlength="8" required value="${esc(defKode)}"></label><label for="gN" style="grid-column:span 2">Nama<input id="gN" maxlength="80" required value="${esc(g?.nama || '')}"></label></div>
${isTop ? `<label for="gW">Warna<select id="gW">${COLORS.map(([c, l]) => `<option value="${c}"${(g?.warna || COLORS[0][0]) === c ? ' selected' : ''}>${l}</option>`).join('')}</select></label>` : `<div class="g2"><label for="gPj">Program owner (penanggung jawab)<select id="gPj">${userOpts(g?.pj || '', 'Belum ditentukan')}</select></label><label for="gT">Target selesai<input type="date" id="gT" value="${esc(g?.target || '')}"></label></div>`}
<label for="gD">Deskripsi singkat<input id="gD" maxlength="160" value="${esc(g?.deskripsi || '')}"></label><p class="note bad" id="gM"></p>
<div class="row act"><button class="btn" type="submit">Simpan</button><button class="btn g" type="button" data-close>Batal</button>${g ? `<button class="btn d" type="button" id="gA" ${active ? 'disabled' : ''}>Arsipkan</button>` : ''}</div>${g && active ? `<p class="note">Tidak bisa diarsipkan: masih ada ${active} tugas aktif.</p>` : ''}</form>`,
    (b) => {
      b.querySelector('#gA')?.addEventListener('click', () => {
        g.arsip = true;
        if (isTop)
          subs(g.id).forEach((s) => {
            s.arsip = true;
          });
        if (scope === g.id || topId(scope) === g.id) scope = '';
        closeM();
        commit('mengarsipkan ' + (isTop ? 'grup' : 'program'), g.nama);
      });
      b.querySelector('#gF').onsubmit = (e) => {
        e.preventDefault();
        const nama = b.querySelector('#gN').value.trim(),
          kode = b.querySelector('#gK').value.trim();
        if (!nama || !kode) {
          b.querySelector('#gM').textContent = 'Kode dan nama wajib diisi.';
          return;
        }
        if (S.groups.some((x) => x !== g && !x.arsip && x.kode === kode)) {
          b.querySelector('#gM').textContent = 'Kode sudah dipakai.';
          return;
        }
        const doc = { kode, nama, deskripsi: b.querySelector('#gD').value.trim() };
        if (isTop) doc.warna = b.querySelector('#gW').value;
        else {
          doc.pj = b.querySelector('#gPj').value;
          doc.target = b.querySelector('#gT').value;
        }
        if (g) {
          Object.assign(g, doc);
          closeM();
          commit('memperbarui ' + (isTop ? 'grup' : 'program'), gLabel(g));
        } else {
          S.groups.push({
            id: uid(isTop ? 'g' : 's'),
            parent: isTop ? '' : p,
            warna: '',
            pj: '',
            target: '',
            arsip: false,
            urut: S.groups.length,
            ...doc,
          });
          closeM();
          commit('menambah ' + (isTop ? 'grup' : 'program'), kode + ' ' + nama);
        }
      };
    },
  );
}
// ---- pengguna (Super Admin) ----
function vUsers(v) {
  v.dataset.v = 'pengguna';
  v.innerHTML = `<div class="panel"><div class="row" style="justify-content:space-between;margin-bottom:8px"><div><h2>Pengguna</h2><p class="note">Hanya Super Admin. Pengguna baru mendapat password sementara yang wajib diganti saat login pertama.</p></div><button class="btn y" type="button" data-add>+ Tambah pengguna</button></div>
<div class="scroll"><table><thead><tr><th>Nama</th><th>Username</th><th>Role</th><th>Grup</th><th>Status</th><th>Login terakhir</th><th></th></tr></thead><tbody>${S.users
    .map(
      (u) =>
        `<tr><td><b>${esc(u.nama)}</b><br><span class="note">${esc(u.jabatan || '')}</span></td><td>${esc(u.username)}</td><td><span class="rb ${esc(u.role)}">${roleName(u.role)}</span>${u.eskalasi ? '<br><span class="note">Penerima eskalasi</span>' : ''}</td><td>${
          u.role === 'superadmin' || u.role === 'viewer' || u.role === 'pimpinan'
            ? '<span class="note">Semua (sesuai role)</span>'
            : esc(
                (u.grup || [])
                  .map((g) => (gById(g) ? gLabel(gById(g)) : ''))
                  .filter(Boolean)
                  .join(', ') || '—',
              )
        }</td><td>${u.aktif ? 'Aktif' : '<span class="bad">Nonaktif</span>'}${u.mustChange ? '<br><span class="note warnc">Menunggu ganti password</span>' : ''}</td><td class="note nw">${esc(wib(u.login)) || 'Belum pernah'}</td><td><div class="acts"><button class="btn g sm" type="button" data-ed="${esc(u.id)}">Ubah</button><button class="btn g sm" type="button" data-rs="${esc(u.id)}">Reset password</button>${u.id !== me.id ? `<button class="btn g sm" type="button" data-tg="${esc(u.id)}">${u.aktif ? 'Nonaktifkan' : 'Aktifkan'}</button>` : ''}</div></td></tr>`,
    )
    .join('')}</tbody></table></div></div>
`;
  v.onclick = async (e) => {
    const ed = e.target.closest('[data-ed]'),
      rs = e.target.closest('[data-rs]'),
      tg = e.target.closest('[data-tg]');
    if (e.target.closest('[data-add]')) editUser(null);
    else if (ed) editUser(ed.dataset.ed);
    else if (rs) {
      const u = uById(rs.dataset.rs);
      if (rs.dataset.arm !== '1') {
        rs.dataset.arm = '1';
        rs.textContent = 'Klik lagi untuk reset';
        return;
      }
      rs.disabled = true;
      try {
        const r = await DB.admin('reset_password', { id: u.id });
        u.mustChange = true;
        showTemp(u, r.password_sementara);
        DB.refresh();
      } catch (err) {
        toast(err.message);
        rs.disabled = false;
      }
    } else if (tg) {
      const u = uById(tg.dataset.tg),
        to = !u.aktif;
      tg.disabled = true;
      try {
        await DB.admin('set_aktif', { id: u.id, aktif: to });
        toast(u.nama + (to ? ' diaktifkan.' : ' dinonaktifkan dan tidak bisa login.'));
        DB.refresh();
      } catch (err) {
        toast(err.message);
        tg.disabled = false;
      }
    }
  };
}
function showTemp(u, p) {
  modal(
    `${head('Password sementara')}<p>Sampaikan username <b>${esc(u.username)}</b> dan password ini langsung ke <b>${esc(u.nama)}</b>, jangan lewat grup. Password hanya ditampilkan sekali dan wajib diganti saat login pertama.</p><div class="pwbox">${esc(p)}</div><div class="row act"><button class="btn" type="button" id="cp">Salin password</button><button class="btn g" type="button" data-close>Selesai</button></div>`,
    (b) => {
      b.querySelector('#cp').onclick = async () => {
        try {
          await navigator.clipboard.writeText(p);
          toast('Password tersalin.');
        } catch (e) {
          toast('Salin manual dari kotak di atas.');
        }
      };
    },
  );
}
function editUser(id) {
  const u = id ? uById(id) : null,
    lastSA = u && u.role === 'superadmin' && S.users.filter((x) => x.role === 'superadmin' && x.aktif).length < 2;
  modal(
    `<form id="uF">${head(u ? 'Ubah pengguna' : 'Tambah pengguna')}
<div class="g2"><label for="uN">Nama<input id="uN" maxlength="80" required value="${esc(u?.nama || '')}"></label><label for="uJ">Jabatan<input id="uJ" maxlength="60" value="${esc(u?.jabatan || '')}"></label></div>
<label for="uU">Username (dipakai untuk login)<input id="uU" maxlength="40" required value="${esc(u?.username || '')}" ${u ? 'disabled' : ''} placeholder="mis. isna atau akhmad.kunio" autocomplete="off"></label>
<label for="uR">Role<select id="uR" ${lastSA ? 'disabled' : ''}>${ROLES.filter(
      ([k]) => k !== 'admin' || u?.role === 'admin',
    )
      .map(([k, l]) => `<option value="${k}"${(u?.role || 'anggota') === k ? ' selected' : ''}>${l}</option>`)
      .join('')}</select></label>${lastSA ? '<p class="note">Super Admin terakhir tidak bisa diubah rolenya.</p>' : ''}
<fieldset class="steps" id="uGf"><legend>Grup fokus (untuk Admin Grup dan Anggota)</legend>${tops()
      .map(
        (g) =>
          `<label class="ck"><input type="checkbox" value="${esc(g.id)}" ${(u?.grup || []).includes(g.id) ? 'checked' : ''}> ${esc(gLabel(g))}</label>`,
      )
      .join('')}</fieldset>
<label class="ck" id="uEsk"><input type="checkbox" id="uE" ${u?.eskalasi ? 'checked' : ''}> Manager: penerima eskalasi, menilai tugas yang ditutup</label>
<p class="note bad" id="uM"></p><div class="row act"><button class="btn" type="submit">${u ? 'Simpan' : 'Buat akun'}</button><button class="btn g" type="button" data-close>Batal</button></div></form>`,
    (b) => {
      const sync = () => {
        const r = b.querySelector('#uR').value;
        b.querySelector('#uGf').hidden = r === 'superadmin' || r === 'viewer' || r === 'pimpinan';
        b.querySelector('#uEsk').hidden = r !== 'superadmin';
      };
      sync();
      b.querySelector('#uR').onchange = sync;
      b.querySelector('#uF').onsubmit = async (e) => {
        e.preventDefault();
        const m = b.querySelector('#uM'),
          nama = b.querySelector('#uN').value.trim(),
          role = b.querySelector('#uR').value,
          grup = [...b.querySelectorAll('#uGf input:checked')].map((x) => x.value);
        if (!nama) {
          m.textContent = 'Nama wajib diisi.';
          return;
        }
        const doc = {
          nama,
          jabatan: b.querySelector('#uJ').value.trim(),
          role,
          grup: role === 'admin' || role === 'anggota' ? grup : [],
          eskalasi: role === 'superadmin' && b.querySelector('#uE').checked,
        };
        if (u) {
          Object.assign(u, doc);
          closeM();
          commit('memperbarui pengguna', nama);
          return;
        }
        const un = b.querySelector('#uU').value.trim().toLowerCase();
        if (!/^[a-z0-9._-]{3,40}$/.test(un)) {
          m.textContent = 'Username 3–40 karakter: huruf kecil, angka, titik, garis bawah, atau strip.';
          return;
        }
        if (S.users.some((x) => x.username === un)) {
          m.textContent = 'Username sudah dipakai.';
          return;
        }
        const sb = b.querySelector('button[type=submit]');
        sb.disabled = true;
        sb.textContent = 'Membuat akun…';
        try {
          const r = await DB.admin('buat', {
            username: un,
            nama,
            jabatan: doc.jabatan,
            peran: role,
            grup: doc.grup,
            penerima_eskalasi: doc.eskalasi,
          });
          closeM();
          showTemp({ nama, username: un }, r.password_sementara);
          DB.refresh();
        } catch (err) {
          m.textContent = err.message;
          sb.disabled = false;
          sb.textContent = 'Buat akun';
        }
      };
    },
  );
}
// ---- aktivitas & hak akses ----
function vLog(v) {
  v.dataset.v = 'aktivitas';
  v.innerHTML = `<div class="panel"><h2>Aktivitas</h2><p class="note" style="margin-bottom:8px">Jejak siapa mengubah apa, tersimpan di server dan tidak bisa diubah atau dihapus pengguna. Ditampilkan 300 terakhir.</p><ol class="log">${S.log
    .slice(0, 150)
    .map(
      (l) =>
        `<li><time>${esc(wib(l.at))}</time><span><b>${esc(uName(l.by))}</b> ${esc(l.aksi)}${l.judul ? ': ' + esc(l.judul) : ''}</span></li>`,
    )
    .join('')}</ol></div>`;
}
function vAkses(v) {
  v.dataset.v = 'akses';
  const Y = '<span class="yes">Ya</span>',
    N = '<span class="no">—</span>',
    G = (t) => `<span class="part">${t}</span>`;
  const mg = S.users.find((u) => u.aktif && u.role === 'superadmin' && u.eskalasi),
    sek = S.users.filter((u) => u.aktif && u.role === 'superadmin' && !u.eskalasi),
    vp = S.users.filter((u) => u.aktif && u.role === 'pimpinan'),
    tm = S.users.filter((u) => u.aktif && (u.role === 'anggota' || u.role === 'admin'));
  const nm = (L) => L.map((u) => u.nama).join(', ') || '–';
  const TP = [
    [
      'VP SPB Bio',
      'Pimpinan',
      nm(vp),
      'Menetapkan arah dan prioritas',
      [
        'Memberi arahan dan tugas langsung ke tim (memilih PIC dan deadline).',
        'Mengalihkan PIC tugas yang ia berikan.',
        'Memantau Ringkasan eksekutif dan memutuskan isu yang dibawa Manager.',
      ],
      'Tidak menilai hasil tugas: semua tugas yang ditutup dinilai Manager.',
    ],
    [
      'Manager Renstra Bio',
      'Super Admin · penerima eskalasi',
      mg ? mg.nama : '–',
      'Mengatur jalannya pekerjaan tim',
      [
        'Menerjemahkan arahan VP, Direksi, dan rakor menjadi tugas paling lambat 2 hari kerja, lalu menunjuk PIC.',
        'Memberi tugas, mengalihkan PIC, mengisi milestone, dan rebaseline.',
        'Menilai setiap tugas yang ditutup (Selesai atau Tidak bisa): ✓ Sudah oke atau ↩ Belum oke dengan catatan, paling lambat 1 hari kerja.',
        'Memutuskan permintaan pengalihan PIC.',
        'Menangani eskalasi (lewat deadline lebih dari 3 hari, kendala lebih dari 5 hari kerja) dan memimpin rakor dengan Bahan rakor.',
        'Mengelola pengguna, grup, dan program.',
        'Tugas milik Manager sendiri langsung dianggap oke saat ditutup.',
      ],
      'Satu-satunya yang menilai hasil tugas dan mengisi milestone.',
    ],
    [
      'Admin & Sekretaris VP',
      'Super Admin · layanan',
      nm(sek),
      'Administrasi dan kesekretariatan',
      [
        'Mencatat arahan VP atau Direksi dan butir rakor ke Arahan & catatan, untuk dijadikan tugas oleh Manager.',
        'Mengelola agenda serta memproses permintaan ruangan dan konsumsi (Proses, Siap, Tidak tersedia).',
        'Mengerjakan tugas administrasi yang diberikan Manager atau VP: persuratan, persekot, manajemen risiko, notulen, pelaporan.',
        'Mengunduh laporan mingguan semua orang dan tim untuk VP.',
        'Membantu akun pengguna (buat akun, reset password).',
      ],
      'Tidak menambah atau memberi tugas. Kebutuhan tugas baru dicatat sebagai arahan, lalu Manager menjadikannya tugas.',
    ],
    [
      'Anggota tim',
      'Anggota',
      nm(tm),
      'Mengeksekusi tugas di portofolio mana pun',
      [
        'Membuat tugas untuk dirinya sendiri (PIC otomatis dirinya).',
        'Menggeser deadline bila perlu; setiap pergeseran tercatat dan deadline awal tetap disimpan.',
        'Menandai 🚩 kendala beserta bantuan yang dibutuhkan.',
        'Menutup tugas: Selesai atau Tidak bisa diselesaikan, selalu dengan catatan (hasil yang dicapai atau alasan). Lampirkan link hasil bila ada.',
        'Mengajukan pengalihan PIC ke Manager bila perlu.',
      ],
      'Tidak memberi tugas ke rekan. Butuh bantuan rekan: tulis di kendala 🚩.',
    ],
    [
      'Viewer',
      'Viewer',
      '–',
      'Hanya melihat',
      ['Melihat Ringkasan eksekutif, kartu program, timeline, dan riwayat.'],
      'Tidak bisa mengubah apa pun.',
    ],
  ];
  const R = [
    ['Membuat tugas untuk diri sendiri', Y, N, Y, Y, N],
    ['Memberi tugas ke orang lain (memilih PIC)', Y, N, Y, N, N],
    ['Mengubah judul, program, mulai, deadline, catatan, link', Y, N, G('Tugas yang ia berikan'), G('Tugasnya'), N],
    ['Mengalihkan PIC', Y, N, G('Tugas yang ia berikan'), G('Ajukan ke Manager'), N],
    [
      'Menandai dan menghapus kendala 🚩',
      G('Semua tugas'),
      G('Semua tugas'),
      G('Tugas yang ia berikan'),
      G('Tugasnya'),
      N,
    ],
    [
      'Menutup tugas (Selesai / Tidak bisa)',
      G('Semua tugas'),
      G('Semua tugas'),
      G('Tugas yang ia berikan'),
      G('Tugasnya'),
      N,
    ],
    ['Menilai tugas yang ditutup (✓ / ↩)', Y, N, N, N, N],
    ['Milestone dan rebaseline', Y, N, N, N, N],
    ['Mencatat arahan', Y, Y, Y, Y, N],
    ['Mengirim pesan ke tim', Y, Y, Y, N, N],
    ['Agenda dan permintaan ruangan/konsumsi', Y, G('Membuat dan memproses'), Y, Y, N],
    [
      'Mengunduh laporan mingguan (PDF)',
      G('Semua orang dan tim'),
      G('Semua orang dan tim'),
      G('Semua orang dan tim'),
      G('Miliknya dan milik Manager'),
      N,
    ],
    ['Mengelola pengguna dan grup', Y, Y, N, N, N],
  ];
  const A = [
    ['Tugas ditutup (Selesai atau Tidak bisa)', 'Manager menilai ✓ Sudah oke / ↩ Belum oke', '1 hari kerja'],
    ['Pengalihan PIC', 'Manager (VP langsung untuk tugas yang ia berikan)', 'Secepatnya'],
    ['Arahan VP, Direksi, atau rakor', 'Manager menjadikannya tugas', '2 hari kerja'],
    [
      'Lewat deadline lebih dari 3 hari, atau kendala lebih dari 5 hari kerja',
      'Otomatis dieskalasi ke Manager',
      'Otomatis',
    ],
    ['Milestone dan rebaseline', 'Manager', 'Awal kuartal / bila perlu'],
    ['Ruangan dan konsumsi', 'Admin & Sekretaris VP', 'Sebelum hari H'],
  ];
  const P = S.users
    .filter((u) => u.aktif)
    .map(
      (u) =>
        `<tr><td><b>${esc(u.nama)}</b><br><span class="note">${esc(u.jabatan || '')}</span></td><td><span class="rb ${esc(u.role)}">${u.eskalasi ? 'Manager (Super Admin)' : roleName(u.role)}</span></td></tr>`,
    )
    .join('');
  v.innerHTML = `<div class="panel goldp" style="margin-bottom:14px"><h2>Tiga aturan emas</h2>${goldH()}<p class="note">Hanya tiga ini yang perlu diingat tim. Eskalasi dan pengingat dijalankan sistem dan muncul di Kotak masuk saat diperlukan.</p></div>
${me.role === 'superadmin' ? `<div class="panel" style="margin-bottom:14px"><h2>Folder dokumen tim</h2><p class="note" style="margin-bottom:8px">Folder bersama untuk file kerja tim; tautkan file ke tugas lewat kolom Link.</p><div class="row" style="gap:8px;flex-wrap:wrap"><input id="cfN" maxlength="60" value="${esc((S.cfg && S.cfg.folderNama) || 'BUSDEV BIO')}" aria-label="Nama folder" style="max-width:200px"><input id="cfU" type="url" maxlength="400" placeholder="https://… tautan folder BUSDEV BIO" value="${esc((S.cfg && S.cfg.folderUrl) || '')}" aria-label="Tautan folder" style="flex:1;min-width:260px"><button class="btn" type="button" id="cfS">Simpan</button></div></div>` : ''}<div class="panel" style="margin-bottom:14px" id="lnkp"><h2>Tautan penting</h2><p class="note" style="margin-bottom:8px">Tampil di sidebar dan terbuka di tab baru.${me.role === 'superadmin' ? ' Tambah atau hapus di sini.' : ''}</p><ul class="lklist">${(S.tautan || []).map((x) => `<li><a href="${esc(x.url)}" target="_blank" rel="noopener" class="lrow"><b class="lic ${licon(x)[1]}">${LICO[licon(x)[0]]}</b><span class="lt"><strong>${esc(x.nama)}</strong><small>${esc(x.ket || '')}${x.ket ? ' · ' : ''}${esc(lhost(x.url))}</small></span></a>${me.role === 'superadmin' ? `<button type="button" class="btn sm g" data-lnkdel="${esc(x.id)}">Hapus</button>` : ''}</li>`).join('') || '<li><p class="empty">Belum ada tautan.</p></li>'}</ul>${me.role === 'superadmin' ? '<div class="row" style="gap:8px;flex-wrap:wrap;margin-top:8px"><input id="lkN" maxlength="80" placeholder="Nama tautan" aria-label="Nama tautan" style="max-width:240px"><input id="lkU" type="url" maxlength="400" placeholder="https://…" aria-label="Alamat tautan" style="flex:1;min-width:240px"><input id="lkK" maxlength="120" placeholder="Keterangan singkat (opsional)" aria-label="Keterangan" style="max-width:260px"><button class="btn" type="button" id="lkA">Tambah</button></div>' : ''}</div><h2 class="sech">Tupoksi per role</h2><div class="tpk">${TP.map(([j, r, n, f, L, x]) => `<div class="panel tp"><div class="tph"><b>${j}</b><span class="note">${r} · ${esc(n)}</span></div><p class="tpf">${f}</p><ul class="howto">${L.map((l) => `<li>${l}</li>`).join('')}</ul><p class="note tpx">${x}</p></div>`).join('')}</div>
<div class="two" style="margin-top:14px"><div class="stackv"><div class="panel"><h2>Siapa boleh apa</h2><p class="note" style="margin-bottom:10px">Role Anda: <b>${me.eskalasi ? 'Manager (Super Admin)' : roleName(me.role)}</b>.</p><div class="scroll"><table><thead><tr><th>Kegiatan</th><th class="c">Manager</th><th class="c">Admin & Sekretaris</th><th class="c">VP</th><th class="c">Anggota tim</th><th class="c">Viewer</th></tr></thead><tbody>${R.map(
    (r) =>
      `<tr><td>${r[0]}</td>${r
        .slice(1)
        .map((x) => `<td class="c">${x}</td>`)
        .join('')}</tr>`,
  ).join('')}</tbody></table></div></div>
<div class="panel"><h2>Siapa memutuskan apa</h2><div class="scroll"><table><thead><tr><th>Kejadian</th><th>Yang memutuskan</th><th>Batas waktu</th></tr></thead><tbody>${A.map((a) => `<tr><td>${a[0]}</td><td>${a[1]}</td><td class="nw">${a[2]}</td></tr>`).join('')}</tbody></table></div></div></div>
<div class="stackv"><div class="panel"><h2>Ritme kerja</h2><ul class="howto"><li><b>Setiap pagi</b>: buka Kotak masuk, tangani butir dari atas sampai bersih.</li><li><b>Setiap hari</b>: Manager menilai tugas yang ditutup paling lambat 1 hari kerja.</li><li><b>Jumat</b>: anggota tim menutup tugas yang selesai, menggeser deadline yang perlu, dan menandai kendala 🚩.</li><li><b>Senin, rakor mingguan</b>: dibuka dari Bahan rakor; bahas hanya kendala, lewat deadline, dan keputusan yang dibutuhkan.</li><li><b>Akhir bulan</b>: Ringkasan eksekutif dan Riwayat dibahas bersama VP.</li><li><b>Awal kuartal</b>: Manager menetapkan milestone.</li></ul></div>
<div class="panel"><h2>Tim saat ini</h2><div class="scroll"><table><thead><tr><th>Nama</th><th>Role</th></tr></thead><tbody>${P}</tbody></table></div><p class="note" style="margin-top:6px">Tim bersifat umum: setiap anggota bisa bekerja di portofolio mana pun.</p></div>
<details class="panel"><summary>Catatan teknis untuk pengembang</summary><ul class="howto"><li><b>Database:</b> Supabase (PostgreSQL). Tabel utama: pengguna, portofolio, program, tugas (+ tugas_riwayat, tugas_riwayat_tenggat, tugas_dilihat), permintaan, arahan, agenda (+ agenda_peserta, agenda_ruangan, ruangan), pesan (+ pesan_penerima, pesan_balasan), tautan, pengaturan, log_aktivitas. View siap pakai: v_tugas. Semua aksi tugas lewat fungsi RPC (tambah_tugas, ubah_tugas, geser_tenggat, set_kendala, hapus_kendala, tutup_tugas, review_tugas); rinciannya di docs/STRUKTUR-DATA.md.</li><li><b>Login:</b> username + password lewat Supabase Auth (password di-hash di server). Supabase mewajibkan alamat email, jadi setiap akun diberi alamat internal otomatis username@domain-unit yang tidak dipakai untuk mengirim email. Akun dibuat dan direset lewat Edge Function admin-pengguna.</li><li><b>Hak akses dan aturan main</b> (PIC terkunci, milestone, rebaseline, dan penilaian hanya Manager, catatan wajib saat menutup tugas dan saat dikembalikan, tidak ada hapus tugas) diperiksa di database lewat RLS, trigger, dan fungsi RPC.</li><li><b>Sinkron:</b> setiap perubahan langsung disimpan; perubahan orang lain masuk otomatis lewat Realtime.</li><li><b>Bot WA (tahap berikutnya):</b> kolom pengguna.no_wa sudah disiapkan; bot memanggil fungsi RPC yang sama dengan sumber = wa.</li></ul></details></div></div>`;
  v.querySelector('#cfS')?.addEventListener('click', () => {
    const u = v.querySelector('#cfU').value.trim();
    if (u && !/^https:\/\/\S+$/i.test(u)) {
      toast('Tautan harus diawali https://');
      return;
    }
    S.cfg = { folderNama: v.querySelector('#cfN').value.trim() || 'BUSDEV BIO', folderUrl: u };
    commit('memperbarui folder dokumen tim', S.cfg.folderNama);
    toast('Folder dokumen tim tersimpan.');
  });
  v.querySelector('#lkA')?.addEventListener('click', () => {
    const n = v.querySelector('#lkN').value.trim(),
      u = v.querySelector('#lkU').value.trim(),
      k = v.querySelector('#lkK').value.trim();
    if (!n || !u) {
      toast('Isi nama dan alamat tautan.');
      return;
    }
    if (!/^https:\/\/\S+$/i.test(u)) {
      toast('Alamat harus diawali https://');
      return;
    }
    S.tautan = S.tautan || [];
    S.tautan.push({ id: uid('l'), nama: n, url: u, ket: k });
    commit('menambah tautan penting', n);
    toast('Tautan ditambahkan ke sidebar.');
  });
  v.querySelectorAll('[data-lnkdel]').forEach((b) =>
    b.addEventListener('click', () => {
      if (!b.dataset.arm) {
        b.dataset.arm = '1';
        b.textContent = 'Klik lagi';
        return;
      }
      const x = (S.tautan || []).find((z) => z.id === b.dataset.lnkdel);
      S.tautan = (S.tautan || []).filter((z) => z.id !== b.dataset.lnkdel);
      commit('menghapus tautan penting', x ? x.nama : '');
      toast('Tautan dihapus.');
    }),
  );
}
