// Ringkasan strategis (menu Portofolio ada di js/portofolio.js), arahan & catatan, grup, pengguna, aktivitas, hak akses.
// Classic script: berbagi lingkup global dengan core.js, db.js, dan file js/ lain.
// ---- Ringkasan eksekutif (VP/Direksi; tab di menu Portofolio). Spec target §7: tanpa RAG, angka target dari
// angkaTarget()/targetMg() (core.js) yang juga dipakai Portofolio, sidebar, Bahan rakor, dan laporan mingguan ----
const RS_MAKS = 7; // butir "Perlu perhatian" yang tampil sebelum "Lihat semua di Portofolio"
// butir "Perlu perhatian atau keputusan", urut: dibawa ≥ 3× → tidak tercapai minggu lalu → perlu keputusan →
// milestone ◆ jatuh tempo belum tercapai → tugas dieskalasi → program diam
// k = saringan tim (target: tim Manager penanggung jawab; activity: tim asal PIC)
function rsPerhatian(k) {
  const mi = mingguIni(),
    ml = addDays(mi, -7),
    TA = (S.targets || []).filter((x) => tgAktif(x) && tgTim(x, k)),
    L = [],
    ada = new Set();
  const tg = (x, s) => {
    if (ada.has(x.id)) return;
    ada.add(x.id);
    const p = gById(x.prog);
    L.push({
      a: 'tg',
      id: x.id,
      b: `<span class="code">${esc(kodeTarget(x))}</span> ${x.milestone ? '<span class="msk" title="Milestone">◆</span> ' : ''}${esc(x.sasaran)}`,
      s: s + ' · ' + (p ? p.nama : '') + ' · PIC ' + uName(x.pic),
    });
  };
  TA.filter((x) => x.kaliDibawa >= 3 && (!x.hasil || x.minggu >= mi))
    .sort((a, b) => b.kaliDibawa - a.kaliDibawa || urutTarget(a, b))
    .forEach((x) => tg(x, `Dilanjutkan ${x.kaliDibawa} kali · ${stgName(statusTarget(x))}`));
  TA.filter((x) => x.minggu === ml && x.hasil === 'tidak_tercapai')
    .sort(urutTarget)
    .forEach((x) => tg(x, `Tidak tercapai ${mgLabel(x.minggu)}${x.catatanEval ? ': ' + x.catatanEval : ''}`));
  TA.filter((x) => !x.hasil && x.minggu < mi)
    .sort((a, b) => a.minggu.localeCompare(b.minggu) || urutTarget(a, b))
    .forEach((x) =>
      tg(x, `Perlu keputusan ${mgLabel(x.minggu)} · ${tugasTarget(x.id).filter(isOpen).length} activity open`),
    );
  TA.filter((x) => x.milestone && x.minggu < mi && x.minggu >= addDays(mi, -91) && x.hasil === 'tidak_tercapai')
    .sort((a, b) => b.minggu.localeCompare(a.minggu))
    .forEach((x) => tg(x, `Milestone jatuh tempo ${mgLabel(x.minggu)} belum tercapai`));
  S.tasks
    .filter((t) => inScope(t) && tTim(t, k) && isEskalasi(t))
    .sort((a, b) => lateDays(b) - lateDays(a))
    .forEach((t) =>
      L.push({
        a: 't',
        id: t.id,
        b: `<span class="code">${esc(tcode(t))}</span> ${esc(t.judul)}`,
        s:
          (lateDays(t) > 3
            ? 'Lewat deadline ' + lateDays(t) + ' hari'
            : 'Kendala ' + hkSejak(t.terhambatSejak) + ' hari kerja: ' + t.alasan) +
          ' · PIC ' +
          uName(t.pic),
      }),
    );
  progs()
    .filter((s) => isDiam(s.id))
    .forEach((s) =>
      L.push({
        a: 'sg',
        id: s.id,
        b: `<span class="code">${esc(s.kode)}</span> ${esc(s.nama)}`,
        s: `Project diam: tidak ada perubahan activity sejak ${dmy(aktivitasTerakhir(s.id))}`,
      }),
    );
  return L;
}
// angka satu tim (k = '' semua) untuk Ringkasan eksekutif; jumlah mentah, bukan persentase (spec dua-manager §1.8)
function rsAngka(k) {
  const mi = mingguIni(),
    O = S.tasks.filter((t) => inScope(t) && isOpen(t) && tTim(t, k));
  return {
    A: angkaTarget(targetMg(mi).filter((x) => tgTim(x, k))),
    AL: angkaTarget(targetMg(addDays(mi, -7)).filter((x) => tgTim(x, k))),
    O,
    esk: O.filter(isEskalasi).length,
    kd: O.filter(adaKendala),
    lt: O.filter(isLate),
  };
}
// perbandingan tim (hanya saat saringan Semua): satu baris per tim, + "Tanpa tim" bila ada isinya
function rsPerTim() {
  const mi = mingguIni(),
    baris = [...S.tim.map((x) => [x.id, x.nama]), ['', 'Tanpa tim']]
      .map(([k, l]) => {
        // tim '' di sini = tanpa tim (bukan Semua)
        const W = targetMg(mi).filter((x) => timOf(x.manager) === k),
          O = S.tasks.filter((t) => inScope(t) && isOpen(t) && timOf(t.pic) === k),
          A = angkaTarget(W);
        if (!k && !W.length && !O.length) return '';
        const nk = O.filter(adaKendala).length,
          nl = O.filter(isLate).length;
        return `<tr><th scope="row">${esc(l)}</th><td class="c num" data-l="Target ${esc(mgLabel(mi))}">${A.tc} dari ${A.y}</td><td class="c num" data-l="Activity open">${O.length}</td><td class="c num${nk ? ' bad' : ''}" data-l="Kendala">${nk}</td><td class="c num${nl ? ' bad' : ''}" data-l="Lewat deadline">${nl}</td><td class="c num" data-l="Dieskalasi">${O.filter(isEskalasi).length}</td></tr>`;
      })
      .join('');
  return `<div class="panel rstim"><h2>Per tim</h2><div class="scroll"><table class="tkr rstt"><thead><tr><th>Tim</th><th class="c">Target ${esc(mgLabel(mi))} tercapai</th><th class="c">Activity open</th><th class="c">Kendala</th><th class="c">Lewat deadline</th><th class="c">Dieskalasi</th></tr></thead><tbody>${baris}</tbody></table></div></div>`;
}
function vStrategis(v) {
  v.dataset.v = 'strategis';
  // saringan tim (semua akun, bawaan Semua) di kanan kepala halaman
  const k = timSaring('rs'),
    act = $('vact');
  act.innerHTML = segTim('rs', k);
  act.onclick = (e) => {
    const b = e.target.closest('[data-tk="rs"]');
    if (!b) return;
    setTimSaring('rs', b.dataset.tim);
    render();
  };
  const td = today(),
    mi = mingguIni(),
    { A, AL, O, esk, kd, lt } = rsAngka(k),
    TA = (S.targets || []).filter((x) => tgAktif(x) && tgTim(x, k)),
    kd5 = kd.filter((t) => hkSejak(t.terhambatSejak) > 5).length,
    lt3 = lt.filter((t) => lateDays(t) > 3).length,
    msd = TA.filter((x) => x.milestone && x.minggu < mi),
    mso = msd.filter((x) => x.hasil === 'tercapai').length;
  const N = S.notes.filter((n) => !n.done && (!scope || n.grup === topId(scope))),
    old = N.map((n) => n.tanggal)
      .filter(Boolean)
      .sort()[0];
  // kalimat utama; bagian eskalasi, minggu lalu, dan milestone hilang bila 0
  const lalu = [AL.d + ' dilanjutkan', AL.t + ' tidak tercapai', AL.p ? AL.p + ' perlu keputusan' : '']
    .filter(Boolean)
    .join(', ');
  const head =
    [
      (k ? 'Tim ' + timName(k) + ' · ' : '') +
        `Target ${mgLabel(mi)}: ${A.y ? A.tc + ' dari ' + A.y + ' tercapai' : 'belum ada target'}`,
      AL.y ? `minggu lalu ${AL.tc} dari ${AL.y} tercapai (${lalu})` : '',
      O.length + ' activity open',
      esk ? esk + ' dieskalasi' : '',
      msd.length ? `${mso} dari ${msd.length} milestone jatuh tempo tercapai` : '',
    ]
      .filter(Boolean)
      .join(' · ') + '.';
  const att = rsPerhatian(k);
  // peta program: program yang punya target minggu ini atau tugas open
  const G = scope ? [gById(topId(scope))].filter(Boolean) : tops();
  const peta = G.map((g) => {
    const rows = subs(g.id)
      .filter((s) => !scope || scope === g.id || s.id === scope)
      .map((s) => {
        const W = targetMg(mi)
            .filter((x) => x.prog === s.id && tgTim(x, k))
            .sort(urutTarget),
          o = O.filter((t) => t.subgrup === s.id);
        if (!W.length && !o.length) return '';
        const ak = aktivitasTerakhir(s.id),
          nk = o.filter(adaKendala).length,
          nl = o.filter(isLate).length;
        return `<tr><td class="ppg"><button type="button" class="pplk" data-sg="${esc(s.id)}"><span class="code">${esc(s.kode)}</span> ${esc(s.nama)}</button></td><td class="ppt">${
          W.map((x) => {
            const st = statusTarget(x);
            return `<button type="button" class="pptg" data-tg="${esc(x.id)}"><span class="tgs ${st}">${esc(stgName(st))}</span>${x.milestone ? '<span class="msk" title="Milestone">◆</span>' : ''}<span class="pps">${esc(x.sasaran)}</span></button>`;
          }).join('') || '<span class="note">–</span>'
        }</td><td class="c" data-l="Open">${o.length}</td><td class="c${nk ? ' bad' : ''}" data-l="Kendala">${nk}</td><td class="c${nl ? ' bad' : ''}" data-l="Lewat">${nl}</td><td class="nw ppa" data-l="Aktivitas">${ak ? dmy(ak) : '–'}${isDiam(s.id) ? ' <span class="warnc" title="Project diam">⚠</span>' : ''}</td></tr>`;
      })
      .join('');
    return rows
      ? `<tr class="pmg"><th colspan="6" style="--c:${esc(warnaPf(g))}">${esc(gLabel(g))}</th></tr>${rows}`
      : '';
  }).join('');
  // kolom kanan: milestone ◆ 90 hari ke depan & capaian 30 hari (target milestone tercapai + tugas prioritas oke)
  const up = TA.filter((x) => x.milestone && x.minggu >= mi && jumatOf(x.minggu) <= addDays(td, 90)).sort(
    (a, b) => a.minggu.localeCompare(b.minggu) || urutTarget(a, b),
  );
  const got = [
    ...TA.filter((x) => x.milestone && x.hasil === 'tercapai' && tglWIB(x.evalPada) >= addDays(td, -30)).map((x) => ({
      d: tglWIB(x.evalPada),
      h: `<li><time>${dmy(tglWIB(x.evalPada))}</time><span><b><span class="msk" title="Milestone">◆</span> ${esc(x.sasaran)}</b><span class="note"><button type="button" class="lk" data-tg="${esc(x.id)}">${esc(kodeTarget(x))}</button> · ${esc(gById(x.prog)?.nama || '')}</span></span></li>`,
    })),
    ...S.tasks
      .filter(
        (t) => inScope(t) && tTim(t, k) && t.prioritas === 'tinggi' && selesaiOk(t) && tglTutup(t) >= addDays(td, -30),
      )
      .map((t) => ({
        d: tglTutup(t),
        h: `<li><time>${dmy(tglTutup(t))}</time><span><b><span class="star" title="Prioritas">★</span> ${esc(t.judul)}</b><span class="note"><button type="button" class="lk" data-t="${esc(t.id)}">${esc(tcode(t))}</button> · ${esc(gById(t.subgrup)?.nama || '')} · ${esc(uName(t.pic))}</span></span></li>`,
      })),
  ]
    .sort((a, b) => b.d.localeCompare(a.d))
    .slice(0, 8);
  v.innerHTML = `${tops().some((g) => can.arahan(g.id)) && !staff(me) ? '<div class="row" style="justify-content:flex-end;margin-bottom:6px"><button class="btn y" type="button" data-arahan>+ Beri arahan</button><button class="btn" type="button" data-asg>+ Beri activity</button><button class="btn g" type="button" data-cmp>+ Kirim pesan</button><button class="btn g" type="button" data-rakor>Bahan rakor</button></div>' : ''}<p class="headline">${esc(head)}</p>
<div class="kpis k4"><div class="kp${kd.length ? ' alert' : ''}"><span>Kendala ${bendera()}</span><b>${kd.length}<small> · ${kd5} &gt; 5 hari kerja</small></b></div><div class="kp${lt.length ? ' alert' : ''}"><span>Lewat deadline</span><b>${lt.length}<small> · ${lt3} &gt; 3 hari</small></b></div><div class="kp"><span>Progres target minggu ini</span><b>${A.tc}<small> / ${A.y} tercapai</small></b>${AL.y ? `<small class="note">minggu lalu: dilanjutkan ${AL.d} · tidak tercapai ${AL.t} · perlu keputusan ${AL.p}</small>` : ''}</div><div class="kp"><span>Arahan belum ditindaklanjuti</span><b>${N.length}</b>${old ? `<small class="note">tertua ${dd(old, td)} hari</small>` : ''}</div></div>
${!k && (S.tim || []).length ? rsPerTim() : ''}
<div class="two"><div class="stackv"><div class="panel"><h2>Perlu perhatian atau keputusan</h2><ul class="att">${
    att
      .slice(0, RS_MAKS)
      .map(
        (x) =>
          `<li><button type="button" data-${x.a === 'tg' ? 'tg' : x.a === 't' ? 't' : 'sg'}="${esc(x.id)}"><b>${x.b}</b><span>${esc(x.s)}</span></button></li>`,
      )
      .join('') || '<li><p class="empty">Tidak ada yang perlu perhatian.</p></li>'
  }</ul>${att.length > RS_MAKS ? `<p class="rsall"><button type="button" class="lk" data-pf>Lihat semua di Portofolio (${att.length - RS_MAKS} lainnya)</button></p>` : ''}</div>
<div class="panel"><h2>Peta project</h2>${peta ? `<div class="scroll"><table class="ppt-t"><thead><tr><th>Project</th><th>Target minggu ini</th><th class="c">Open</th><th class="c" title="Kendala">${bendera()}</th><th class="c">Lewat</th><th>Aktivitas terakhir</th></tr></thead><tbody>${peta}</tbody></table></div>` : '<p class="empty">Belum ada project dengan target minggu ini atau activity open.</p>'}</div></div>
<div class="stackv">${me.role === 'pimpinan' ? asgPanel() : ''}<div class="panel"><h2>Milestone ◆ 90 hari ke depan</h2><ul class="mls">${up.map((x) => `<li><time>${dmy(jumatOf(x.minggu))}</time><span><b>${esc(x.sasaran)}</b><span class="note"><button type="button" class="lk" data-tg="${esc(x.id)}">${esc(kodeTarget(x))}</button> · ${esc(gById(x.prog)?.nama || '')} · ${esc(stgName(statusTarget(x)))}</span></span></li>`).join('') || '<li class="empty">Tidak ada milestone 90 hari ke depan.</li>'}</ul></div>
<div class="panel"><h2>Capaian 30 hari</h2><ul class="mls">${got.map((x) => x.h).join('') || '<li class="empty">Belum ada milestone tercapai atau activity prioritas diterima dalam 30 hari terakhir.</li>'}</ul></div></div></div>`;
  v.onclick = (e) => {
    const q = (s) => e.target.closest(s);
    let x;
    if (q('[data-rakor]')) rakor();
    else if (q('[data-arahan]')) addNote();
    else if (q('[data-cmp]')) compose();
    else if (q('[data-asg]')) openTask(null, { pic: '' });
    else if (q('[data-pf]')) {
      PF.mode = 'minggu';
      PF.minggu = mingguIni();
      pfSimpan();
      go('program');
    } else if ((x = q('[data-tg]'))) bukaTarget(x.dataset.tg);
    else if ((x = q('[data-t]'))) openTask(x.dataset.t);
    else if ((x = q('[data-sg]'))) {
      // anggota & Manager: tab Tugas tersaring program itu; VP/viewer: Portofolio dengan saringan program itu
      if (okView('tugas')) pfKeTugas(x.dataset.sg, '');
      else {
        scope = x.dataset.sg;
        PF.mode = 'minggu';
        go('program');
      }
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
  v.innerHTML = `<div class="panel"><div class="row" style="justify-content:space-between;align-items:flex-end"><div><h2>Catatan dan arahan</h2></div><div style="min-width:220px" class="note"><b style="font-size:22px;color:var(--ink)">${dn}</b> / ${tot} selesai<div class="pb" style="height:8px;margin-top:6px"><i style="width:${tot ? (dn / tot) * 100 : 0}%"></i></div></div></div>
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
    return `<details open><summary><span class="dot" style="background:${esc(warnaPf(g))}"></span>${esc(gLabel(g))}<span class="cnt">${on}/${all.length}</span></summary><ul class="nl">${L.map(
      (n) => {
        const lt = S.tasks.find((t) => t.dariCatatan === n.id);
        const meta = [srcName(n.sumber), dmy(n.tanggal), 'dicatat ' + uName(n.oleh)];
        if (lt) meta.push('activity ' + tcode(lt) + ': ' + kolName(kolomOf(lt)));
        if (n.done) meta.push('selesai · ' + uName(n.by) + ' · ' + wib(n.at));
        return `<li class="ni${n.done ? ' on' : ''}"><label><input type="checkbox" data-nid="${esc(n.id)}" ${n.done ? 'checked' : ''} ${can.tick(n) ? '' : 'disabled'}><span><span class="tx">${esc(n.teks)}</span><small>${esc(meta.filter(Boolean).join(' · '))}</small></span></label>${lt ? `<button type="button" class="lk" data-open="${esc(lt.id)}">Lihat ${esc(tcode(lt))}</button>` : !n.done && can.create(n.grup) ? `<button type="button" class="lk" data-mk="${esc(n.id)}">Jadikan activity</button>` : ''}${can.delNote(n) ? `<button type="button" class="lk d" data-nd="${esc(n.id)}">Hapus</button>` : ''}</li>`;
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
    `<form id="nF">${head(me.role === 'pimpinan' ? 'Beri arahan' : 'Tambah catatan')}${me.role === 'pimpinan' ? '<p class="note">Arahan Anda langsung masuk ke Kotak masuk Manager, dan harus dijadikan activity paling lambat 2 hari kerja.</p>' : ''}<label for="nT">Catatan<textarea id="nT" maxlength="1000" required></textarea></label><div class="g2"><label for="nG">Portofolio<select id="nG">${gs.map((g) => `<option value="${esc(g.id)}"${g.id === def ? ' selected' : ''}>${esc(gLabel(g))}</option>`).join('')}</select></label><label for="nS">Sumber<select id="nS">${SRC.map(([k, l]) => `<option value="${k}"${k === defS ? ' selected' : ''}>${l}</option>`).join('')}</select></label></div><label for="nD">Tanggal arahan<input type="date" id="nD" value="${today()}"></label><div class="row act"><button class="btn" type="submit">Simpan catatan</button><button class="btn g" type="button" data-close>Batal</button></div></form>`,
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
// kelompok "Jenis pekerjaan lama" yang sedang dibuka (id portofolio), agar tetap terbuka saat tampilan digambar ulang
const LAMA_BUKA = new Set();
function vGrup(v) {
  v.dataset.v = 'grup';
  const mgr = mgrRecv();
  v.innerHTML = `<div class="row" style="justify-content:flex-end;margin-bottom:12px">${can.top() ? '<button class="btn y" type="button" data-addtop>+ Portofolio</button>' : ''}</div>
<div class="gt">${tops()
    .map((g) => {
      const pj = projectsOf(g.id),
        ss = subs(g.id).filter((s) => s.jenis === 'jenis_pekerjaan_lama');
      return `<div class="gti"><div class="gh" style="--c:${esc(warnaPf(g))}"><div><h3>${esc(gLabel(g))}</h3><span class="note">${esc(g.deskripsi || '')}${g.deskripsi ? ' · ' : ''}${pj.length} project · ${g.wajib ? 'wajib target mingguan' : 'tidak wajib target mingguan'} · Admin Grup: ${esc(
        S.users
          .filter((u) => u.role === 'admin' && (u.grup || []).includes(g.id))
          .map((u) => u.nama)
          .join(', ') || 'belum ada',
      )}</span></div><div class="acts">${mgr ? `<label class="ck"><input type="checkbox" data-wajib="${esc(g.id)}" ${g.wajib ? 'checked' : ''}> Wajib target</label>` : ''}${mgr ? `<button class="btn sm" type="button" data-addsub="${esc(g.id)}">+ Project</button>` : ''}${can.top() ? `<button class="btn g sm" type="button" data-edit="${esc(g.id)}">Ubah</button>` : ''}</div></div>
${pj.map(barisProject).join('') || '<p class="empty">Belum ada project.</p>'}${
        ss.length
          ? `<details class="pjlama" data-lama="${esc(g.id)}"${LAMA_BUKA.has(g.id) ? ' open' : ''}><summary>Jenis pekerjaan lama (dipetakan) · ${ss.length}</summary>${ss
              .map((s, i) => {
                const a = S.tasks.filter((t) => t.subgrup === s.id);
                return `<div class="sgl"><span class="code">${esc(s.kode)}</span><div><b>${esc(s.nama)}</b><div class="p">${[s.deskripsi ? esc(s.deskripsi) : '', a.filter(isOpen).length + ' activity open', pct(a) + '% selesai'].filter(Boolean).join(' · ')}</div></div><div class="acts">${mgr ? `<button class="btn g sm" type="button" data-naik="${esc(s.id)}" aria-label="Naikkan ${esc(s.kode)}" title="Naikkan" ${i ? '' : 'disabled'}>↑</button><button class="btn g sm" type="button" data-turun="${esc(s.id)}" aria-label="Turunkan ${esc(s.kode)}" title="Turunkan" ${i < ss.length - 1 ? '' : 'disabled'}>↓</button><button class="btn g sm" type="button" data-edit="${esc(s.id)}">Ubah</button>` : ''}</div></div>`;
              })
              .join('')}</details>`
          : ''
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
  v.onchange = (e) => {
    const w = e.target.closest('[data-wajib]');
    if (!w || !mgrRecv()) return;
    const g = gById(w.dataset.wajib);
    g.wajib = w.checked;
    commit((g.wajib ? 'mewajibkan' : 'tidak mewajibkan') + ' target mingguan di portofolio', gLabel(g));
  };
  v.querySelectorAll('[data-lama]').forEach((d) =>
    d.addEventListener('toggle', () => LAMA_BUKA[d.open ? 'add' : 'delete'](d.dataset.lama)),
  );
  v.onclick = (e) => {
    const a = e.target.closest('[data-addsub]'),
      ed = e.target.closest('[data-edit]'),
      un = e.target.closest('[data-unarc]');
    const ur = e.target.closest('[data-naik],[data-turun]');
    if (ur) {
      // urutan program (Manager): tukar dengan tetangga, lalu nomori ulang 0..n dalam portofolio
      const sg = gById(ur.dataset.naik || ur.dataset.turun),
        L = subs(sg.parent).filter((x) => x.jenis === sg.jenis),
        i = L.indexOf(sg),
        j = i + (ur.dataset.naik ? -1 : 1);
      if (j < 0 || j >= L.length) return;
      [L[i], L[j]] = [L[j], L[i]];
      L.forEach((x, k) => {
        x.urut = k;
      });
      commit('mengubah urutan project', gLabel(sg));
      return;
    }
    if (e.target.closest('[data-addtop]')) editGroup(null, '');
    else if (a) openProject(null, a.dataset.addsub);
    else if (e.target.closest('[data-pubah]')) openProject(e.target.closest('[data-pubah]').dataset.pubah);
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
      : 0,
    tgAkt = g
      ? (S.targets || []).filter((x) => (isTop ? topId(x.prog) === g.id : x.prog === g.id) && !x.hasil).length
      : 0;
  modal(
    `<form id="gF">${head((g ? 'Ubah ' : 'Tambah ') + (isTop ? 'portofolio' : 'project'))}${!isTop ? `<p class="note">Di dalam grup ${esc(gLabel(gById(p) || { nama: '' }))}</p>` : ''}
<div class="g3"><label for="gK">Kode<input id="gK" maxlength="8" required value="${esc(defKode)}"></label><label for="gN" style="grid-column:span 2">Nama<input id="gN" maxlength="80" required value="${esc(g?.nama || '')}"></label></div>
${
  isTop
    ? `<label for="gW">Warna<select id="gW">${(g?.warna && !COLORS.some((c) => c[0] === g.warna)
        ? [[g.warna, 'Warna sekarang']]
        : []
      )
        .concat(COLORS)
        .map(([c, l]) => `<option value="${c}"${(g?.warna || COLORS[0][0]) === c ? ' selected' : ''}>${l}</option>`)
        .join('')}</select></label>`
    : `<div class="g2"><label for="gPj">Penanggung jawab (opsional)<select id="gPj">${userOpts(g?.pj || '', 'Belum ditentukan')}</select></label><label for="gT">Target selesai<input type="date" id="gT" value="${esc(g?.target || '')}"></label></div>`
}
<label for="gD">Deskripsi singkat<input id="gD" maxlength="160" value="${esc(g?.deskripsi || '')}"></label><p class="note bad" id="gM"></p>
<div class="row act"><button class="btn" type="submit">Simpan</button><button class="btn g" type="button" data-close>Batal</button>${g ? `<button class="btn d" type="button" id="gA" ${active || tgAkt ? 'disabled' : ''}>Arsipkan</button>` : ''}</div>${g && active ? `<p class="note">Tidak dapat diarsipkan: masih ada ${active} activity aktif.</p>` : ''}${g && tgAkt ? `<p class="note">Tidak dapat diarsipkan: masih ada ${tgAkt} target yang belum tercapai atau diputuskan.</p>` : ''}</form>`,
    (b) => {
      b.querySelector('#gA')?.addEventListener('click', () => {
        g.arsip = true;
        if (isTop)
          subs(g.id).forEach((s) => {
            s.arsip = true;
          });
        if (scope === g.id || topId(scope) === g.id) scope = '';
        closeM();
        commit('mengarsipkan ' + (isTop ? 'grup' : 'project'), g.nama);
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
        if (isTop) {
          doc.warna = b.querySelector('#gW').value;
          const cw = COLORS.find((c) => c[0] === doc.warna);
          doc.warnaGelap = cw ? cw[2] || '' : g?.warnaGelap || '';
        } else {
          doc.pj = b.querySelector('#gPj').value;
          doc.target = b.querySelector('#gT').value;
        }
        if (g) {
          Object.assign(g, doc);
          closeM();
          commit('memperbarui ' + (isTop ? 'grup' : 'project'), gLabel(g));
        } else {
          S.groups.push({
            id: uid(isTop ? 'g' : 's'),
            parent: isTop ? '' : p,
            warna: '',
            pj: '',
            target: '',
            arsip: false,
            urut: isTop ? S.groups.length : Math.max(-1, ...subs(p).map((x) => x.urut || 0)) + 1,
            ...doc,
          });
          closeM();
          commit('menambah ' + (isTop ? 'grup' : 'project'), kode + ' ' + nama);
        }
      };
    },
  );
}
// ---- pengguna (Super Admin) ----
function vUsers(v) {
  v.dataset.v = 'pengguna';
  v.innerHTML = `<div class="panel"><div class="row" style="justify-content:space-between;margin-bottom:8px"><div><h2>Pengguna</h2></div><button class="btn y" type="button" data-add>+ Tambah pengguna</button></div>
<div class="scroll"><table class="tkr"><thead><tr><th>Nama</th><th>Username</th><th>Role</th><th>Tim</th><th>Grup</th><th>Status</th><th>Login terakhir</th><th></th></tr></thead><tbody>${S.users
    .map(
      (u) =>
        `<tr><td><b>${esc(u.nama)}</b><br><span class="note">${esc(u.jabatan || '')}</span></td><td data-l="Username">${esc(u.username)}</td><td data-l="Role"><span class="rb ${esc(u.role)}">${roleName(u.role)}</span>${u.eskalasi ? '<br><span class="note">Penerima eskalasi</span>' : ''}</td><td data-l="Tim">${esc(timName(u.tim)) || '<span class="note">Tanpa tim</span>'}</td><td data-l="Grup">${
          u.role === 'superadmin' || u.role === 'viewer' || u.role === 'pimpinan'
            ? '<span class="note">Semua (sesuai role)</span>'
            : esc(
                (u.grup || [])
                  .map((g) => (gById(g) ? gLabel(gById(g)) : ''))
                  .filter(Boolean)
                  .join(', ') || '—',
              )
        }</td><td data-l="Status">${u.aktif ? 'Aktif' : '<span class="bad">Nonaktif</span>'}${u.mustChange ? '<br><span class="note warnc">Menunggu ganti password</span>' : ''}</td><td class="note nw" data-l="Login terakhir">${esc(wib(u.login)) || 'Belum pernah'}</td><td><div class="acts"><button class="btn g sm" type="button" data-ed="${esc(u.id)}">Ubah</button><button class="btn g sm" type="button" data-rs="${esc(u.id)}">Reset password</button>${u.id !== me.id ? `<button class="btn g sm" type="button" data-tg="${esc(u.id)}">${u.aktif ? 'Nonaktifkan' : 'Aktifkan'}</button>` : ''}</div></td></tr>`,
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
        toast(u.nama + (to ? ' diaktifkan.' : ' dinonaktifkan dan tidak dapat login.'));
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
      .join('')}</select></label>${lastSA ? '<p class="note">Super Admin terakhir tidak dapat diubah rolenya.</p>' : ''}
<label for="uT">Tim<select id="uT"><option value="">Tanpa tim</option>${(S.tim || [])
      .map((x) => `<option value="${esc(x.id)}"${u?.tim === x.id ? ' selected' : ''}>${esc(x.nama)}</option>`)
      .join('')}</select></label>
<fieldset class="steps" id="uGf"><legend>Grup fokus (untuk Admin Grup dan Anggota)</legend>${tops()
      .map(
        (g) =>
          `<label class="ck"><input type="checkbox" value="${esc(g.id)}" ${(u?.grup || []).includes(g.id) ? 'checked' : ''}> ${esc(gLabel(g))}</label>`,
      )
      .join('')}</fieldset>
<label class="ck" id="uEsk"><input type="checkbox" id="uE" ${u?.eskalasi ? 'checked' : ''}> Manager: penerima eskalasi, menilai activity yang ditutup</label>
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
          tim: b.querySelector('#uT').value,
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
          // tim diisi setelah akun dibuat (Edge Function admin-pengguna tidak mengenal tim)
          if (doc.tim && r.id) {
            const x = await DB.sb.from('pengguna').update({ tim_id: doc.tim }).eq('id', r.id);
            if (x.error) toast('Akun dibuat, tetapi tim belum tersimpan: ' + x.error.message);
          }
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
  v.innerHTML = `<div class="panel"><h2>Aktivitas</h2><ol class="log">${S.log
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
  const mgs = managers(),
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
        'Memberi arahan dan activity langsung ke tim (memilih PIC dan deadline).',
        'Mengalihkan PIC activity yang ia berikan.',
        'Memantau Ringkasan eksekutif dan memutuskan isu yang diajukan Manager.',
      ],
      'Tidak menilai hasil activity: semua activity yang ditutup dinilai Manager.',
    ],
    [
      'Manager Renstra dan Manager Pengbis',
      'Super Admin · penerima eskalasi',
      nm(mgs),
      'Mengatur jalannya pekerjaan tim',
      [
        'Menerjemahkan arahan VP, Direksi, dan rakor menjadi activity paling lambat 2 hari kerja, lalu menunjuk PIC.',
        'Memberi activity ke anggota tim mana pun (lintas tim: Manager tim asal anggota itu mendapat info di Kotak masuk), mengalihkan PIC, dan rebaseline.',
        'Menetapkan target mingguan di portofolio dan project mana pun (wajib Outcome, PIC, dan Manager penanggung jawab; milestone ◆ untuk target penting), menandai target tercapai, dan mulai Jumat memutuskan target yang belum tercapai: lanjutkan ke minggu depan atau tidak tercapai.',
        'Menilai activity yang ia berikan, serta activity yang dibuat sendiri atau diberikan VP kepada anggota timnya: ✓ Terima atau ↩ Kembalikan dengan catatan, paling lambat 1 hari kerja.',
        'Memutuskan permintaan pengalihan PIC untuk activity yang ia berikan atau milik anggota timnya.',
        'Menangani eskalasi anggota timnya (lewat deadline lebih dari 3 hari, kendala lebih dari 5 hari kerja) dan memimpin rakor dengan Bahan rakor.',
        'Mengelola pengguna, portofolio, dan project.',
        'Activity milik Manager sendiri langsung diterima saat ditutup.',
      ],
      'Hanya Manager yang menilai hasil activity dan membuat atau memutuskan target mingguan. Hak Manager berlaku di semua tim; tim hanya menentukan ke Kotak masuk siapa butir dikirim.',
    ],
    [
      'Admin & Sekretaris VP',
      'Super Admin · layanan',
      nm(sek),
      'Administrasi dan kesekretariatan',
      [
        'Mencatat arahan VP atau Direksi dan butir rakor ke Arahan & catatan, untuk dijadikan activity oleh Manager.',
        'Mengelola agenda serta memproses permintaan ruangan dan konsumsi (Proses, Siap, Tidak tersedia).',
        'Mengerjakan activity administrasi yang diberikan Manager atau VP: persuratan, persekot, manajemen risiko, notulen, pelaporan.',
        'Mengunduh laporan mingguan semua orang dan tim untuk VP.',
        'Membantu akun pengguna (buat akun, reset password).',
      ],
      'Tidak menambah atau memberi activity. Kebutuhan activity baru dicatat sebagai arahan, lalu Manager menjadikannya activity.',
    ],
    [
      'Anggota tim',
      'Anggota',
      nm(tm),
      'Mengeksekusi activity di portofolio mana pun',
      [
        'Membuat activity untuk dirinya sendiri (PIC otomatis dirinya), dikaitkan ke target mingguan bila ada.',
        'Menggeser deadline bila perlu; setiap pergeseran tercatat dan deadline awal tetap disimpan.',
        'Menandai kendala beserta bantuan yang dibutuhkan.',
        'Menyelesaikan activity: Selesai atau Tidak dapat diselesaikan, selalu dengan catatan (hasil yang dicapai atau alasan). Lampirkan link hasil bila ada.',
        'Mengajukan pengalihan PIC ke Manager bila perlu.',
      ],
      'Tidak memberi activity ke rekan. Butuh bantuan rekan: tulis di kendala.',
    ],
    [
      'Viewer',
      'Viewer',
      '–',
      'Hanya melihat',
      ['Melihat Ringkasan eksekutif, target mingguan, Peta target, dan riwayat.'],
      'Tidak dapat mengubah apa pun.',
    ],
  ];
  const R = [
    ['Membuat activity untuk diri sendiri', Y, N, Y, Y, N],
    ['Memberi activity ke orang lain (memilih PIC)', Y, N, Y, N, N],
    [
      'Mengubah judul, project, mulai, deadline, catatan, link',
      Y,
      N,
      G('Activity yang ia berikan'),
      G('Activity miliknya'),
      N,
    ],
    ['Mengalihkan PIC', Y, N, G('Activity yang ia berikan'), G('Ajukan ke Manager'), N],
    [
      'Menandai dan menghapus kendala',
      G('Semua activity'),
      G('Semua activity'),
      G('Activity yang ia berikan'),
      G('Activity miliknya'),
      N,
    ],
    [
      'Menyelesaikan activity (Selesai / Tidak dapat diselesaikan)',
      G('Semua activity'),
      G('Semua activity'),
      G('Activity yang ia berikan'),
      G('Activity miliknya'),
      N,
    ],
    ['Menilai activity yang ditutup (✓ / ↩)', Y, N, N, N, N],
    ['Membuat, mengubah, dan menghapus target mingguan', Y, N, N, N, N],
    ['Menandai target tercapai dan keputusan akhir minggu (lanjutkan / tidak tercapai)', Y, N, N, N, N],
    ['Mengaitkan activity ke target', Y, N, G('Activity yang ia berikan'), G('Activity miliknya'), N],
    ['Rebaseline', Y, N, N, N, N],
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
    [
      'Activity ditutup (Selesai atau Tidak dapat diselesaikan)',
      'Manager pemberi activity menilai ✓ Terima / ↩ Kembalikan; activity yang dibuat PIC sendiri atau diberikan VP dinilai Manager tim asal PIC',
      '1 hari kerja',
    ],
    [
      'Pengalihan PIC',
      'Manager pemberi activity atau Manager tim asal PIC (VP langsung untuk activity yang ia berikan)',
      'Secepatnya',
    ],
    ['Manager memberi activity ke anggota tim lain', 'Info ke Manager tim asal anggota itu', 'Otomatis'],
    ['Arahan VP, Direksi, atau rakor', 'Manager menjadikannya activity', '2 hari kerja'],
    [
      'Lewat deadline lebih dari 3 hari, atau kendala lebih dari 5 hari kerja',
      'Otomatis dieskalasi ke Manager tim asal PIC (tembusan ke Manager pemberi activity bila berbeda)',
      'Otomatis',
    ],
    [
      'Target mingguan dibuat (nama target, Outcome, PIC, Manager penanggung jawab; ◆ milestone)',
      'Manager',
      'Sebelum Senin minggu target',
    ],
    [
      'Manager penanggung jawab target dialihkan',
      'Manager penanggung jawab saat ini',
      'Sebelum target tercapai atau diputuskan',
    ],
    ['Semua activity untuk target ditutup dan diterima Manager', 'Target tercapai otomatis (sistem)', 'Otomatis'],
    [
      'Target sudah tercapai walau activity belum semua diterima',
      'Manager menandai tercapai (bisa ditarik kembali)',
      'Kapan saja',
    ],
    [
      'Target belum tercapai di akhir minggu',
      'Manager (Kotak masuk Manager penanggung jawab): lanjutkan ke minggu depan (activity open ikut pindah) atau tidak tercapai (catatan wajib)',
      'Jumat s.d. Senin berikutnya',
    ],
    ['Rebaseline', 'Manager', 'Bila perlu'],
    ['Ruangan dan konsumsi', 'Admin & Sekretaris VP', 'Sebelum hari H'],
  ];
  const P = S.users
    .filter((u) => u.aktif)
    .map(
      (u) =>
        `<tr><td><b>${esc(u.nama)}</b><br><span class="note">${esc(u.jabatan || '')}</span></td><td><span class="rb ${esc(u.role)}">${u.eskalasi ? 'Manager (Super Admin)' : roleName(u.role)}</span></td><td>${esc(timName(u.tim)) || '<span class="note">Tanpa tim</span>'}</td></tr>`,
    )
    .join('');
  v.innerHTML = `<div class="panel goldp" style="margin-bottom:14px"><h2>Tiga aturan emas</h2>${goldH()}</div>
${me.role === 'superadmin' ? `<div class="panel" style="margin-bottom:14px"><h2>Folder dokumen tim</h2><div class="row" style="gap:8px;flex-wrap:wrap"><input id="cfN" maxlength="60" value="${esc((S.cfg && S.cfg.folderNama) || 'BUSDEV BIO')}" aria-label="Nama folder" style="max-width:200px"><input id="cfU" type="url" maxlength="400" placeholder="https://… tautan folder BUSDEV BIO" value="${esc((S.cfg && S.cfg.folderUrl) || '')}" aria-label="Tautan folder" style="flex:1;min-width:260px"><button class="btn" type="button" id="cfS">Simpan</button></div></div>` : ''}<div class="panel" style="margin-bottom:14px" id="lnkp"><h2>Tautan penting</h2><ul class="lklist">${(S.tautan || []).map((x) => `<li><a href="${esc(x.url)}" target="_blank" rel="noopener" class="lrow"><b class="lic ${licon(x)[1]}">${LICO[licon(x)[0]]}</b><span class="lt"><strong>${esc(x.nama)}</strong><small>${esc(x.ket || '')}${x.ket ? ' · ' : ''}${esc(lhost(x.url))}</small></span></a>${me.role === 'superadmin' ? `<button type="button" class="btn sm g" data-lnkdel="${esc(x.id)}">Hapus</button>` : ''}</li>`).join('') || '<li><p class="empty">Belum ada tautan.</p></li>'}</ul>${me.role === 'superadmin' ? '<div class="row" style="gap:8px;flex-wrap:wrap;margin-top:8px"><input id="lkN" maxlength="80" placeholder="Nama tautan" aria-label="Nama tautan" style="max-width:240px"><input id="lkU" type="url" maxlength="400" placeholder="https://…" aria-label="Alamat tautan" style="flex:1;min-width:240px"><input id="lkK" maxlength="120" placeholder="Keterangan singkat (opsional)" aria-label="Keterangan" style="max-width:260px"><button class="btn" type="button" id="lkA">Tambah</button></div>' : ''}</div><h2 class="sech">Tupoksi per role</h2><div class="tpk">${TP.map(([j, r, n, f, L, x]) => `<div class="panel tp"><div class="tph"><b>${j}</b><span class="note">${r} · ${esc(n)}</span></div><p class="tpf">${f}</p><ul class="howto">${L.map((l) => `<li>${l}</li>`).join('')}</ul><p class="note tpx">${x}</p></div>`).join('')}</div>
<div class="two" style="margin-top:14px"><div class="stackv"><div class="panel"><h2>Siapa boleh apa</h2><p class="note" style="margin-bottom:10px">Role Anda: <b>${me.eskalasi ? 'Manager (Super Admin)' : roleName(me.role)}</b>.</p><div class="scroll"><table class="tkr"><thead><tr><th>Kegiatan</th><th class="c">Manager</th><th class="c">Admin & Sekretaris</th><th class="c">VP</th><th class="c">Anggota tim</th><th class="c">Viewer</th></tr></thead><tbody>${R.map(
    (r) =>
      `<tr><td>${r[0]}</td>${r
        .slice(1)
        .map(
          (x, i) =>
            `<td class="c" data-l="${['Manager', 'Admin & Sekretaris', 'VP', 'Anggota tim', 'Viewer'][i]}">${x}</td>`,
        )
        .join('')}</tr>`,
  ).join('')}</tbody></table></div></div>
<div class="panel"><h2>Aturan target mingguan</h2><ul class="howto"><li><b>Hanya Manager</b> yang membuat, mengubah, menghapus, menandai tercapai, dan memutuskan target. VP dan anggota melihat; anggota mengaitkan activity-nya ke target.</li><li><b>Satu target = satu project, satu minggu</b> (Senin–Jumat), dengan nama target, counterpart dan lokasi (opsional), <b>Outcome</b>, PIC, dan <b>Manager penanggung jawab</b> (bawaan: pembuatnya; dialihkan hanya oleh Manager penanggung jawab saat ini). Keputusan akhir minggu masuk ke Kotak masuk Manager penanggung jawab. Direncanakan paling jauh 8 minggu ke depan.</li><li><b>Tercapai kapan saja</b>: otomatis saat semua activity untuk target itu ditutup dan diterima Manager, atau ditandai Manager. Tercapai otomatis kembali berjalan bila ada activity baru atau activity-nya dibuka lagi.</li><li><b>Keputusan akhir minggu</b> (mulai Jumat, hanya untuk target yang belum tercapai): <b>Lanjutkan ke minggu depan</b> (target baru, activity open ikut pindah, hitungan dilanjutkan bertambah) atau <b>Tidak tercapai</b> (catatan wajib). Target minggu lalu yang belum diputuskan muncul di Kotak masuk Manager sampai diputuskan.</li><li><b>◆ Milestone</b> = target penting, boleh sampai 52 minggu ke depan. Centang milestone di activity tidak dipakai lagi.</li><li>Activity tanpa target tetap boleh (rutin, administrasi). Target tidak diberi angka penilaian; yang ditampilkan hanya fakta: tercapai x dari y, dilanjutkan n kali.</li></ul></div>
<div class="panel"><h2>Siapa memutuskan apa</h2><div class="scroll"><table class="tkr"><thead><tr><th>Kejadian</th><th>Yang memutuskan</th><th>Batas waktu</th></tr></thead><tbody>${A.map((a) => `<tr><td>${a[0]}</td><td data-l="Yang memutuskan">${a[1]}</td><td class="nw" data-l="Batas waktu">${a[2]}</td></tr>`).join('')}</tbody></table></div></div></div>
<div class="stackv"><div class="panel"><h2>Ritme kerja</h2><ul class="howto"><li><b>Setiap pagi</b>: buka Kotak masuk, tindak lanjuti butir dari atas sampai tuntas.</li><li><b>Setiap hari</b>: Manager menilai activity yang ditutup paling lambat 1 hari kerja.</li><li><b>Jumat</b>: anggota tim menutup activity yang selesai, menggeser deadline yang perlu, dan menandai kendala. Manager memutuskan target yang belum tercapai: lanjutkan ke minggu depan atau tidak tercapai.</li><li><b>Senin, rakor mingguan</b>: dibuka dari Bahan rakor; mulai dari hasil target minggu lalu, lalu target minggu ini, kendala, lewat deadline, dan keputusan yang dibutuhkan. Manager memutuskan target minggu lalu yang belum diputuskan dan memastikan setiap portofolio wajib target punya target minggu ini.</li><li><b>Akhir bulan</b>: Ringkasan eksekutif dan Riwayat dibahas bersama VP.</li><li><b>Awal kuartal</b>: Manager menetapkan target milestone ◆ (boleh sampai 52 minggu ke depan).</li></ul></div>
<div class="panel"><h2>Tim saat ini</h2><div class="scroll"><table><thead><tr><th>Nama</th><th>Role</th><th>Tim</th></tr></thead><tbody>${P}</tbody></table></div></div>
<details class="panel"><summary>Catatan teknis untuk pengembang</summary><ul class="howto"><li><b>Database:</b> Supabase (PostgreSQL). Tabel utama: pengguna (+ tim asal di tim), portofolio, program (berisi project), target_mingguan (+ target_riwayat), tugas (+ tugas_riwayat, tugas_riwayat_tenggat, tugas_dilihat), permintaan, arahan, agenda (+ agenda_peserta, agenda_ruangan, ruangan), pesan (+ pesan_penerima, pesan_balasan), tautan, pengaturan, log_aktivitas. View siap pakai: v_tugas, v_target. Semua aksi activity lewat fungsi RPC (tambah_tugas, ubah_tugas, geser_tenggat, set_kendala, hapus_kendala, tutup_tugas, review_tugas) dan target lewat tambah_target, ubah_target, hapus_target, tandai_tercapai, batal_tercapai, putuskan_target (hanya is_manager()); rinciannya di docs/STRUKTUR-DATA.md.</li><li><b>Login:</b> username + password lewat Supabase Auth (password di-hash di server). Supabase mewajibkan alamat email, jadi setiap akun diberi alamat internal otomatis username@domain-unit yang tidak dipakai untuk mengirim email. Akun dibuat dan direset lewat Edge Function admin-pengguna.</li><li><b>Hak akses dan aturan main</b> (PIC terkunci, target mingguan, rebaseline, dan penilaian hanya Manager, catatan wajib saat menutup activity dan saat dikembalikan, tidak ada hapus activity) diperiksa di database lewat RLS, trigger, dan fungsi RPC.</li><li><b>Sinkron:</b> setiap perubahan langsung disimpan; perubahan orang lain masuk otomatis lewat Realtime.</li><li><b>Bot WA (tahap berikutnya):</b> kolom pengguna.no_wa sudah disiapkan; bot memanggil fungsi RPC yang sama dengan sumber = wa.</li></ul></details></div></div>`;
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
// ---- Panduan (Pengaturan › Panduan): semua teks penjelasan menu dikumpulkan di sini agar halaman kerja tetap bersih.
// Entri: [judul, view terkait (tampil bila salah satunya boleh dibuka; kosong = semua), butir teks, fungsi butir HTML tambahan]
const PANDUAN = [
  [
    'Kotak masuk',
    ['kotak'],
    [
      'Panel kiri "Perlu keputusan Anda" (Manager) atau "Perlu tindakan Anda": penilaian activity, pengalihan PIC, arahan, permintaan ruangan, target yang perlu diputuskan, activity lewat deadline. Yang paling lama di atas; angka di bawah judul halaman dan di badge merah sidebar.',
      'Panel "Info": kabar terbaru (activity baru, activity diterima, deadline dekat, keputusan, balasan, pengingat jadwal), terbaru di atas. Tutup per butir dengan ×, atau Tandai semua sudah dilihat.',
      'Dua Manager: butir dikirim ke Manager yang dituju. Review activity ke Manager pemberi activity (activity yang dibuat PIC sendiri atau diberikan VP ke Manager tim asal PIC); eskalasi ke Manager tim asal PIC, dengan tembusan ke Manager pemberi activity bila berbeda; pengalihan PIC ke Manager pemberi activity dan Manager tim asal PIC; keputusan target ke Manager penanggung jawab target. Bila Manager memberi activity ke anggota tim lain, Manager tim asal anggota itu mendapat info. PIC yang belum punya tim: butirnya masuk ke semua Manager.',
      'Tunda sampai besok memindahkan butir ke bagian "Ditunda sampai besok" di bawah panel.',
      'Kolom kanan: Agenda hari ini (agenda terdekat disorot), Deadline sampai Jumat, dan Pesan terkirim. Beri activity, Kirim pesan, dan Laporan mingguan ada di kanan judul halaman.',
    ],
  ],
  [
    'Arahan & catatan',
    ['catatan'],
    [
      'Arahan dan catatan tindak lanjut per grup.',
      'Arahan Direksi dan VP, hasil rakor, temuan audit. Centang bila sudah ditindaklanjuti, atau jadikan activity agar ada PIC dan deadline.',
    ],
  ],
  [
    'Activity',
    ['tugas'],
    [
      'Kolom Kanban diturunkan otomatis dari data: Belum dimulai, On progress, Menunggu review, Selesai (14 hari terakhir, atau sesuai rentang Dari–Sampai; sisanya di Riwayat).',
      'Klik kartu untuk membuka form activity. Kendala, Selesaikan, dan penilaian Manager (Terima / Kembalikan) dilakukan dari form itu.',
      'Anggota tim hanya melihat activity yang ia kerjakan sendiri (PIC dirinya). Manager, VP, dan Sekretaris VP memilih tim: Semua · Renstra · Pengbis, menurut tim asal PIC. Bawaan Manager = timnya sendiri, VP dan Sekretaris VP = Semua. Activity yang diberikan Manager ke anggota tim lain tampil di tim anggota itu. Pilihan tim berlaku juga di Riwayat dan disimpan di browser ini.',
      'Saringan: Target, tim, Dari–Sampai, dan Saringan lain (cari, project, prioritas). Centang "Kendala dan lewat deadline paling atas" mengurutkan kartu yang bermasalah ke atas; bila dimatikan, urut deadline.',
      'Kotak kendala dan lewat deadline di sidebar, dan klik nama di Beban kerja, membuka Activity dengan saringan sementara (tanda "Hanya … ✕"). Angka di sidebar selalu semua tim, tidak ikut saringan tim.',
      'Semua activity yang sudah ditutup: Selesai dan Tidak dapat diselesaikan, yang sudah diterima maupun yang menunggu review.',
    ],
  ],
  [
    'Beban kerja',
    ['tim'],
    [
      'Siapa memegang apa dan kapan beban menumpuk. Tim bekerja lintas portofolio. Semua anggota dari kedua tim selalu tampil (tanpa saringan tim), dengan label tim di samping nama.',
      'Batang Activity open dipecah menurut pemberi activity: warna per Manager pemberi, VP / lainnya, dan abu-abu muda untuk inisiatif sendiri (dibuat PIC sendiri). Keterangan warna di atas tabel. Panel ini pengaman agar anggota tidak kelebihan activity dari dua Manager.',
      'Jumlah activity open yang berjalan bersamaan per hari (activity lewat deadline dihitung setiap hari sampai ditutup). Hijau 1–3, kuning 4–6, merah 7 atau lebih.',
    ],
  ],
  [
    'Agenda',
    ['agenda'],
    [
      'Jadwal: kolom paling kiri hari ini; ‹ › menggeser satu hari, Ke hari ini kembali. Tampil 4 hari kerja; Sabtu–Minggu tanpa agenda dirapatkan menjadi strip tipis.',
      'Klik kartu agenda untuk melihat rinciannya di panel kanan (di HP: lembar dari bawah): waktu, lokasi, konsumsi, mitra, yang hadir dari tim, dan tombol sesuai peran. Bulan dan Hari untuk melihat sebulan atau satu tanggal.',
      'Centang "Hanya agenda yang saya hadiri" untuk menyembunyikan agenda lain.',
    ],
    () => panduanAgenda(),
  ],
  [
    'Portofolio',
    ['program', 'strategis'],
    [
      'Target mingguan per project: hasil yang ingin dicapai minggu ini dan progres activity-nya. Target tercapai otomatis saat semua activity-nya diterima, atau ditandai Manager; mulai Jumat Manager memutuskan target yang belum tercapai.',
      'Target = hasil yang ingin dicapai satu project dalam satu minggu (Senin–Jumat), dengan Outcome yang bisa dicek, plus counterpart dan lokasi bila ada. Activity dikaitkan ke target lewat form activity.',
      'Label "Tercapai" diikuti tanggal target tercapai (DD/MM/YY).',
      'Saringan tim Semua · Renstra · Pengbis di kanan judul halaman, untuk semua akun (bawaan Semua). Berlaku untuk Minggu ini, Peta target, papan minggu, dan angka di dalam tab, menurut tim Manager penanggung jawab target. Activity di luar target ikut tim asal PIC. Sel Peta target tetap sama, tanpa tanda tim. Sidebar tidak ikut saringan.',
      'Gambaran portofolio untuk VP dan Direksi: target minggu ini, milestone, dan hal yang perlu perhatian atau keputusan.',
      'Ringkasan eksekutif punya saringan tim sendiri (bawaan Semua): target menurut tim Manager penanggung jawab, activity menurut tim asal PIC. Saat Semua, tabel "Per tim" membandingkan kedua tim dalam jumlah (bukan persentase).',
    ],
    () => panduanTarget(),
  ],
  [
    'Bahan rakor & laporan mingguan',
    ['kotak'],
    [
      'Salin untuk WhatsApp atau notulen. Untuk PDF, pilih "Simpan sebagai PDF" di jendela cetak.',
      'Maksimal 4 slide 16:9: ringkasan, selesai minggu ini beserta catatannya, kendala dan lewat deadline, serta rencana minggu depan. Tekan Unduh PDF, lalu pilih "Simpan sebagai PDF" di jendela cetak.',
    ],
  ],
  [
    'Pengaturan',
    ['akses'],
    [
      'Tiga aturan emas, siapa boleh melakukan apa, dan aturan yang dijalankan sistem.',
      'Hanya tiga ini yang perlu diingat tim. Eskalasi dan pengingat dijalankan sistem dan muncul di Kotak masuk saat diperlukan.',
      'Tim bersifat umum: setiap anggota bisa bekerja di portofolio mana pun.',
      'Folder bersama untuk file kerja tim; tautkan file ke activity lewat kolom Link.',
      'Tampil di sidebar dan terbuka di tab baru.',
    ],
  ],
  [
    'Portofolio & project',
    ['grup'],
    [
      'Portofolio (1, 2, …) berisi project. Project adalah rangkaian pekerjaan untuk stakeholder dan lokasi tertentu, misalnya 6.1 Bio-H2 PKC Cikampek. Setiap activity berada di satu project dan mendapat kode otomatis, misalnya 6.1-3.',
      'Manager menambah project lewat + Project: nama, portofolio, PIC, stakeholder (boleh lebih dari satu; yang pertama = stakeholder utama, urutan diubah dengan ↑), lokasi, dan template tahap. Ketik untuk mencari stakeholder atau lokasi yang sudah ada (nama atau alias); bila belum ada, pilih "+ Tambah … baru". Bila ada nama yang mirip, dashboard menawarkan "Pakai ini" agar tidak tercatat dua kali.',
      'Setiap tahap template menjadi target kunci ◆ project itu. Minggu rencana tiap tahap boleh diisi sekarang atau nanti (paling jauh 52 minggu ke depan). Template tidak bisa diganti setelah ada tahap yang tercapai atau diputuskan.',
      'Status project: Aktif, Ditunda, Dihentikan. Selain Aktif wajib disertai alasan; project yang tidak aktif tampil pudar dan tidak menerima target atau activity baru.',
      'Project lama (jenis pekerjaan: Kajian, TOR, …) dikelompokkan di "Jenis pekerjaan lama (dipetakan)" sampai datanya dipindah ke project baru. Kodenya kini N.Jk, misalnya 1.J2-3.',
      'Manager mengatur portofolio yang wajib punya target mingguan.',
    ],
  ],
  [
    'Stakeholder dan Lokasi',
    ['stakeholder', 'lokasi'],
    [
      'Daftar bersama stakeholder (mitra, offtaker, regulator) dan lokasi (pembangkit, kawasan, fasilitas pihak lain) yang dipakai semua project. Cari berdasarkan nama atau alias, saring per jenis. Klik nama untuk melihat project yang memakainya.',
      'Hanya Manager yang menambah, mengubah, dan menggabungkan. Baris yang namanya mirip dengan baris lain ditandai "Mirip: …". Gabungkan memindah semua project ke data yang dipertahankan; nama yang digabung menjadi alias (stakeholder). Penggabungan bersifat permanen.',
    ],
  ],
  [
    'Template tahap',
    ['template'],
    [
      'Tiga template: Komersial / offtake, Pengembangan fasilitas, Internal / kajian (tanpa tahap). Tiap tahap punya nama, outcome, dan keterangan apakah bukti wajib saat ditandai tercapai.',
      'Manager mengubah, menambah, menonaktifkan, dan mengurutkan tahap (↑ ↓). Perubahan hanya berlaku untuk project yang dibuat sesudahnya. Selama belum disahkan, tahap ditandai "Perlu disahkan Manager"; tekan Sahkan template setelah isinya diperiksa.',
    ],
  ],
  [
    'Pengguna',
    ['pengguna'],
    [
      'Kelola akun, role, dan password.',
      'Hanya Super Admin. Pengguna baru mendapat password sementara yang wajib diganti saat login pertama.',
      'Tim (Renstra, Pengbis, atau Tanpa tim) = tim asal pengguna. Menentukan Manager yang menerima review, eskalasi, dan pengalihan PIC activity orang itu. VP dan Sekretaris VP tanpa tim. Manager adalah Super Admin dengan centang penerima eskalasi; boleh lebih dari satu.',
    ],
  ],
  [
    'Aktivitas',
    ['aktivitas'],
    [
      'Jejak siapa mengubah apa, tersimpan di server dan tidak dapat diubah atau dihapus pengguna. Ditampilkan 300 terakhir.',
    ],
  ],
  [
    'Tema & data',
    [],
    [
      'Tema terang (bawaan) atau gelap dipilih lewat tombol bulan/matahari di bilah atas dan disimpan di browser ini. Di HP, menu, pilihan portofolio, tema, dan bahasa dibuka lewat tombol ☰.',
      'Di HP semua menu tersusun bertumpuk tanpa geser ke samping: kolom Kanban dan hari Agenda bertumpuk, tabel activity menjadi baris (judul; PIC · deadline · status), tabel Aturan dan Pengguna menjadi kartu. Tabel yang lebar (Peta target, peta beban) bisa digeser di dalam kotaknya sendiri.',
      'Data tersimpan di server dan sama untuk semua pengguna.',
    ],
  ],
];
function vPanduan(v) {
  v.dataset.v = 'panduan';
  const P = PANDUAN.filter(([, vs]) => !vs.length || vs.some((x) => okView(x)));
  v.innerHTML = `<div class="pdn">${P.map(
    ([j, , L, x]) =>
      `<section class="panel"><h2>${j}</h2><ul class="howto">${L.map((l) => `<li>${l}</li>`).join('')}${x ? x() : ''}</ul></section>`,
  ).join('')}<section class="panel"><h2>Tiga aturan emas</h2>${goldH()}</section></div>`;
}
