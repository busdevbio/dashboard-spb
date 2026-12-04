// Bahan rakor, laporan mingguan (PDF), dan Beban kerja (vTim). Spec penyederhanaan §9.
// Classic script: berbagi lingkup global dengan core.js, db.js, dan file js/ lain.
// ---- bahan rakor otomatis ----
function rakorData() {
  const td = today(),
    a7 = addDays(td, -7),
    n7 = addDays(td, 7),
    G = scope ? [gById(topId(scope))].filter(Boolean) : tops(),
    urutD = (x, y) => (x.tenggat || '9').localeCompare(y.tenggat || '9');
  const grp = G.map((g) => {
    const T = S.tasks.filter((t) => topId(t.subgrup) === g.id && (!scope || inScope(t))),
      O = T.filter(isOpen),
      P = subs(g.id).filter((x) => !scope || x.id === scope || g.id === scope);
    return {
      g,
      n: P.length,
      // angka fakta (tanpa RAG): open · 🚩 · lewat deadline
      nOpen: O.length,
      nKd: O.filter(adaKendala).length,
      nLt: O.filter(isLate).length,
      diam: P.filter((x) => isDiam(x.id)),
      done: T.filter((t) => selesaiOk(t) && tglTutup(t) >= a7).sort((x, y) => tglTutup(y).localeCompare(tglTutup(x))),
      kd: O.filter(adaKendala).sort(urutD),
      late: O.filter((t) => isLate(t) && !adaKendala(t)).sort(urutD),
      next: O.filter((t) => !isLate(t) && t.tenggat && t.tenggat >= td && t.tenggat <= n7).sort(urutD),
    };
  });
  const inS = (t) => !scope || inScope(t);
  const dec = [
    ...S.tasks
      .filter((t) => inS(t) && t.review === 'menunggu')
      .sort((x, y) => tglTutup(x).localeCompare(tglTutup(y)))
      .map(
        (t) =>
          `Review ${tcode(t)} ${t.judul} (${uName(t.pic)}, ${hasilName(t.hasilTutup).toLowerCase()}), ditutup ${dmy(tglTutup(t))}`,
      ),
    ...(S.req || [])
      .filter((r) => r.jenis === 'pic' && r.status === 'menunggu' && tAny(r.task) && inS(tAny(r.task)))
      .map((r) => {
        const t = tAny(r.task);
        return `Pengalihan PIC ${tcode(t)} ${t.judul}: ${uName(r.dari)} → ${uName(r.ke)}`;
      }),
  ];
  const ar = S.notes.filter(
    (n) => !n.done && !S.tasks.some((t) => t.dariCatatan === n.id) && (!scope || n.grup === topId(scope)),
  );
  const ag = (S.agenda || [])
    .filter((x) => !x.batal && x.tanggal >= td && x.tanggal <= n7)
    .sort((x, y) => (x.tanggal + x.jam).localeCompare(y.tanggal + y.jam));
  // target mingguan (spec target §8): hasil minggu lalu, lalu progres minggu ini; angka dari angkaTarget()
  const mi = mingguIni(),
    ml = addDays(mi, -7),
    tgPer = (W) =>
      G.map((g) => ({ g, L: W.filter((x) => topId(x.prog) === g.id).sort(urutTarget) })).filter((x) => x.L.length);
  const WL = targetMg(ml),
    WI = targetMg(mi);
  return {
    td,
    a7,
    n7,
    grp,
    dec,
    ar,
    ag,
    mi,
    ml,
    tgL: tgPer(WL),
    tgI: tgPer(WI),
    AL: angkaTarget(WL),
    AI: angkaTarget(WI),
  };
}
// hasil target satu baris (Bahan rakor): tercapai otomatis/ditandai, dibawa, tidak tercapai, perlu keputusan
function hasilTargetTeks(x) {
  if (x.hasil === 'tercapai')
    return x.otomatis ? 'Tercapai otomatis (semua activity diterima)' : 'Tercapai, ditandai ' + uName(x.evalOleh);
  if (x.hasil === 'dibawa') {
    const b = dibawaKe(x);
    return 'Dilanjutkan' + (b ? ' ke ' + kodeTarget(b) : '');
  }
  if (x.hasil === 'tidak_tercapai') return 'Tidak tercapai';
  return statusTarget(x) === 'perlu_keputusan' ? 'Perlu keputusan' : stgName(statusTarget(x));
}
function rakor() {
  const R = rakorData(),
    pic = (t) => uName(t.pic),
    T = [],
    H = [];
  T.push(
    'BAHAN RAKOR BIDANG SPB BIO',
    'Per ' + dmy(R.td) + ' · capaian ' + dmy(R.a7) + '–' + dmy(R.td) + ' · rencana sampai ' + dmy(R.n7),
    '',
  );
  H.push(
    `<p class="note">Disusun otomatis dari dashboard per ${dmy(R.td)}. Capaian ${dmy(R.a7)}–${dmy(R.td)}, rencana sampai ${dmy(R.n7)}.</p>`,
  );
  // 1) hasil target minggu lalu, 2) target minggu ini, lalu bagian per portofolio
  const tgSec = (judul, ring, P, baris) => {
    T.push(judul.toUpperCase(), ring);
    H.push(`<h3 class="h3">${esc(judul)}</h3><p class="note">${esc(ring)}</p>`);
    if (!P.length) {
      T.push('- Tidak ada target.', '');
      H.push('<p class="note">Tidak ada target.</p>');
      return;
    }
    P.forEach(({ g, L }) => {
      T.push(gLabel(g) + ':');
      L.forEach((x) => T.push('- ' + baris(x)));
      H.push(
        `<p><b>${esc(gLabel(g))}</b></p><ul class="howto">${L.map((x) => `<li>${esc(baris(x))}</li>`).join('')}</ul>`,
      );
    });
    T.push('');
  };
  tgSec(
    'Hasil target minggu lalu (' + mgLabel(R.ml) + ')',
    `${R.AL.tc} dari ${R.AL.y} target tercapai · ${R.AL.d} dilanjutkan · ${R.AL.t} tidak tercapai · ${R.AL.p} perlu keputusan`,
    R.tgL,
    (x) =>
      `${kodeTarget(x)}${x.milestone ? ' ◆' : ''} ${x.sasaran} — ${hasilTargetTeks(x)}${x.catatanEval ? '; ' + x.catatanEval : ''}${x.kaliDibawa ? '; dilanjutkan ' + x.kaliDibawa + ' kali' : ''}`,
  );
  tgSec('Target minggu ini (' + mgLabel(R.mi) + ')', `${R.AI.tc} dari ${R.AI.y} target tercapai`, R.tgI, (x) => {
    const A = tugasTarget(x.id),
      k = A.filter(adaKendala).length;
    return `${kodeTarget(x)}${x.milestone ? ' ◆' : ''} ${x.sasaran} — PIC ${uName(x.pic)}; ${A.filter(selesaiOk).length}/${A.length} activity diterima${k ? '; 🚩 ' + k : ''}${x.kaliDibawa ? '; dilanjutkan ' + x.kaliDibawa + ' kali' : ''}; ${x.hasil === 'tercapai' ? hasilTargetTeks(x) : 'belum tercapai'}`;
  });
  R.grp.forEach((x) => {
    const st = `${x.n} project · ${x.nOpen} activity open · 🚩 ${x.nKd} · lewat ${x.nLt}`;
    const sec = [
      [
        'Selesai & diterima 7 hari terakhir',
        x.done.map(
          (t) =>
            `${tcode(t)} ${t.judul} — ${pic(t)}${t.hasilTutup === 'tidak_bisa' ? ' (tidak dapat diselesaikan)' : ''}${t.catatanTutup ? '; ' + t.catatanTutup : ''}`,
        ),
      ],
      [
        '🚩 Kendala',
        x.kd.map(
          (t) =>
            `${tcode(t)} ${t.judul} — ${pic(t)}; sejak ${dmy(tglWIB(t.terhambatSejak))}${isLate(t) ? '; lewat deadline ' + lateDays(t) + ' hari' : ''}; ${t.alasan}`,
        ),
      ],
      [
        'Lewat deadline',
        x.late.map((t) => `${tcode(t)} ${t.judul} — ${pic(t)}; deadline ${dmy(t.tenggat)}, lewat ${lateDays(t)} hari`),
      ],
      [
        `Project diam (> ${HARI_DIAM} hari)`,
        x.diam.map((s) => `${gLabel(s)} — tidak ada aktivitas sejak ${dmy(aktivitasTerakhir(s.id))}`),
      ],
      ['Deadline 7 hari ke depan', x.next.map((t) => `${tcode(t)} ${t.judul} — ${pic(t)}; ${dmy(t.tenggat)}`)],
    ];
    T.push(gLabel(x.g).toUpperCase(), st);
    sec.forEach(([h, a]) => {
      if (a.length) {
        T.push(h + ':');
        a.forEach((l) => T.push('- ' + l));
      }
    });
    T.push('');
    H.push(
      `<h3 class="h3">${esc(gLabel(x.g))}</h3><p class="note">${esc(st)}</p>${sec.map(([h, a]) => (a.length ? `<p><b>${h}</b></p><ul class="howto">${a.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>` : '')).join('') || '<p class="note">Tidak ada catatan minggu ini.</p>'}`,
    );
  });
  const tail = [
    ['Keputusan dibutuhkan', R.dec],
    ['Arahan belum ditindaklanjuti', R.ar.map((n) => `${srcName(n.sumber)} (${dmy(n.tanggal)}): ${n.teks}`)],
    ['Agenda 7 hari ke depan', R.ag.map((a) => `${dmy(a.tanggal)} ${a.jam} ${a.judul} — ${tempatOf(a)}`)],
  ];
  tail.forEach(([h, a]) => {
    T.push(h.toUpperCase() + ':');
    (a.length ? a : ['Tidak ada.']).forEach((l) => T.push('- ' + l));
    T.push('');
  });
  H.push(
    tail
      .map(
        ([h, a]) =>
          `<h3 class="h3">${h}</h3><ul class="howto">${(a.length ? a : ['Tidak ada.']).map((l) => `<li>${esc(l)}</li>`).join('')}</ul>`,
      )
      .join(''),
  );
  const txt = T.join('\n').trim();
  modal(
    `${head('Bahan rakor')}<div class="rakor" id="rkBody">${H.join('')}</div><div class="row act noprint"><button class="btn" type="button" id="rkCopy">Salin teks</button><button class="btn g" type="button" id="rkPrint">Cetak / simpan PDF</button><button class="btn g" type="button" data-close>Tutup</button></div>`,
    (b) => {
      b.querySelector('#rkCopy').onclick = async () => {
        try {
          await navigator.clipboard.writeText(tr(txt));
          toast('Bahan rakor tersalin.');
        } catch (e) {
          const ta = document.createElement('textarea');
          ta.value = txt;
          ta.readOnly = true;
          ta.style.minHeight = '240px';
          b.querySelector('#rkBody').prepend(ta);
          ta.select();
          toast('Salin teks di kotak atas secara manual.');
        }
      };
      b.querySelector('#rkPrint').onclick = () => {
        document.body.classList.add('printing');
        try {
          window.print();
        } catch (e) {}
        setTimeout(() => document.body.classList.remove('printing'), 500);
      };
    },
  );
  addLog('membuat bahan rakor', '');
  save();
}
// ---- laporan mingguan (maks. 4 slide, tanpa nilai/skor) ----
function lapData(uid, from, to) {
  const A = S.tasks.filter((t) => t.pic === uid),
    O = A.filter(isOpen),
    urutD = (a, b) => (a.tenggat || '9').localeCompare(b.tenggat || '9');
  const tutup = A.filter((t) => !isOpen(t) && tglTutup(t) >= from && tglTutup(t) <= to).sort((a, b) =>
    tglTutup(a).localeCompare(tglTutup(b)),
  );
  return {
    u: uById(uid),
    open: O,
    tutup,
    sel: tutup.filter((t) => t.hasilTutup !== 'tidak_bisa'),
    tb: tutup.filter((t) => t.hasilTutup === 'tidak_bisa'),
    kd: O.filter(adaKendala).sort(urutD),
    late: O.filter(isLate).sort(urutD),
    prob: O.filter((t) => adaKendala(t) || isLate(t)).sort(urutD),
  };
}
function lapSlides(uids, from, to) {
  const per = `${dmy(from)} – ${dmy(to)}`,
    team = uids.length > 1,
    D = uids.map((u) => lapData(u, from, to)),
    slides = [],
    n1 = addDays(to, 1),
    n7 = addDays(to, 7);
  const more = (n, cap, what) =>
    n > cap ? `<p class="smore">+${n - cap} ${what} lainnya tidak ditampilkan; lihat Dashboard SPB.</p>` : '';
  const tbl = (head, rows, empty) =>
    rows.length
      ? `<table class="st">${head ? `<thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead>` : ''}<tbody>${rows.join('')}</tbody></table>`
      : `<p class="sempty">${empty}</p>`;
  const S0 = (title, body) => slides.push({ title, body });
  const all = (k) => [...new Map(D.flatMap((x) => x[k]).map((t) => [t.id, t])).values()];
  const sum = (k) => D.reduce((a, x) => a + x[k].length, 0);
  const plan = S.tasks
    .filter(
      (t) =>
        uids.includes(t.pic) &&
        isOpen(t) &&
        ((t.tenggat && t.tenggat >= n1 && t.tenggat <= n7) || (t.mulai && t.mulai >= n1 && t.mulai <= n7)),
    )
    .sort((a, b) => (a.tenggat || '9').localeCompare(b.tenggat || '9'));
  const doneRow = (t) => {
    const lt = base(t) && tglTutup(t) > base(t) ? dd(base(t), tglTutup(t)) : 0;
    return `<tr><td class="nw">${esc(tcode(t))}</td><td><b>${esc(t.judul)}</b><br><span>${team ? esc(uName(t.pic)) + ' · ' : ''}ditutup ${dmy(tglTutup(t))} · ${lt ? 'terlambat ' + lt + ' hari dari deadline awal' : 'tepat waktu'}</span></td><td class="nw">${hasilName(t.hasilTutup)}<br><span class="${t.review === 'ok' ? '' : 'bad'}">${t.review === 'ok' ? 'Diterima' : 'Menunggu review'}</span></td><td class="kes">${esc(t.catatanTutup || '–')}</td></tr>`;
  };
  const probRow = (t) =>
    `<tr><td class="nw">${esc(tcode(t))}</td><td><b>${esc(t.judul)}</b>${team ? '<br><span>' + esc(uName(t.pic)) + '</span>' : ''}</td><td class="nw ${isLate(t) ? 'bad' : ''}">${dmy(t.tenggat)}${isLate(t) ? '<br>lewat ' + lateDays(t) + ' hari' : ''}</td><td class="kes">${adaKendala(t) ? '🚩 ' + esc(t.alasan) + '<br><span>sejak ' + dmy(tglWIB(t.terhambatSejak)) + '</span>' : '–'}</td></tr>`;
  const planRow = (t) =>
    `<tr><td class="nw">${esc(tcode(t))}</td><td>${esc(t.judul)}${t.prioritas === 'tinggi' ? ' <em>★</em>' : ''}</td>${team ? `<td>${esc(uName(t.pic))}</td>` : ''}<td class="nw">${dmy(t.mulai)}</td><td class="nw">${dmy(t.tenggat)}</td></tr>`;
  const kartu = (l, v, c) => `<div class="skpi${c && v ? ' ' + c : ''}"><span>${l}</span><b>${v}</b></div>`;
  const nm = team ? 'Tim' : D[0].u.nama;
  // target mingguan: tim = semua target minggu laporan; per orang = target tempat orang itu menjadi PIC
  const tgOf = (m) =>
      (S.targets || []).filter((x) => x.minggu === m && tgAktif(x) && (team || x.pic === uids[0])).sort(urutTarget),
    TW = tgOf(senin(from)),
    AW = angkaTarget(TW),
    TN = tgOf(senin(n1));
  // 1. ringkasan
  S0(
    `Ringkasan · ${nm}`,
    `<p class="stg"><b>Target tercapai ${AW.tc} dari ${AW.y}</b> · ${esc(mgLabel(senin(from)))}${team ? '' : ' (target dengan PIC ' + esc(D[0].u.nama) + ')'}${AW.y && AW.tc < AW.y ? ` · ${AW.p} belum tercapai${AW.d ? ' · ' + AW.d + ' dilanjutkan' : ''}${AW.t ? ' · ' + AW.t + ' tidak tercapai' : ''}` : ''}</p><div class="skpis">${kartu('Activity open', sum('open'))}${kartu('Ditutup minggu ini', sum('tutup'))}${kartu('🚩 Kendala', sum('kd'), 'bad')}${kartu('Lewat deadline', sum('late'), 'bad')}</div><p class="ssub">Ditutup minggu ini: ${sum('sel')} selesai · ${sum('tb')} tidak dapat diselesaikan.</p>${
      team
        ? tbl(
            ['Anggota', 'Open', 'Ditutup (Selesai / Tidak dapat diselesaikan)', '🚩', 'Lewat deadline'],
            D.map(
              (x) =>
                `<tr><td><b>${esc(x.u.nama)}</b></td><td class="c">${x.open.length}</td><td class="c">${x.tutup.length} (${x.sel.length} / ${x.tb.length})</td><td class="c ${x.kd.length ? 'bad' : ''}">${x.kd.length}</td><td class="c ${x.late.length ? 'bad' : ''}">${x.late.length}</td></tr>`,
            ),
            '',
          )
        : ''
    }`,
  );
  // 2. selesai minggu ini + catatan
  const dn = all('tutup');
  S0(
    `Selesai minggu ini · ${nm}`,
    tbl(
      ['Kode', 'Activity', 'Hasil', 'Catatan'],
      dn.slice(0, 7).map(doneRow),
      'Belum ada activity ditutup minggu ini.',
    ) + more(dn.length, 7, 'activity'),
  );
  // 3. kendala & lewat deadline
  const pb = all('prob');
  S0(
    `Kendala & lewat deadline · ${nm}`,
    tbl(
      ['Kode', 'Activity', 'Deadline', 'Kendala'],
      pb.slice(0, 7).map(probRow),
      'Tidak ada kendala atau activity lewat deadline.',
    ) + more(pb.length, 7, 'activity'),
  );
  // 4. rencana minggu depan
  S0(
    `Rencana minggu depan · ${nm}`,
    (TN.length
      ? `<p class="ssub">Target ${esc(mgLabel(senin(n1)))}</p>` +
        tbl(
          ['Kode', 'Target', 'PIC', 'Outcome'],
          TN.slice(0, 5).map(
            (x) =>
              `<tr><td class="nw">${esc(kodeTarget(x))}</td><td><b>${esc(x.sasaran)}</b>${x.milestone ? ' <em>◆ Milestone</em>' : ''}${x.kaliDibawa ? ` <em>dilanjutkan ${x.kaliDibawa} kali</em>` : ''}</td><td>${esc(uName(x.pic))}</td><td class="kes">${esc(x.selesaiBila)}</td></tr>`,
          ),
          '',
        ) +
        more(TN.length, 5, 'target')
      : '') +
      `<p class="ssub">Activity dengan mulai atau deadline ${dmy(n1)} – ${dmy(n7)}</p>` +
      tbl(
        ['Kode', 'Activity', ...(team ? ['PIC'] : []), 'Mulai', 'Deadline'],
        plan.slice(0, TN.length ? 5 : 8).map(planRow),
        'Belum ada activity terjadwal minggu depan.',
      ) +
      more(plan.length, TN.length ? 5 : 8, 'activity'),
  );
  const N = slides.length,
    who = team ? 'Tim Bidang SPB Bio' : D[0].u.nama + (D[0].u.jabatan ? ' · ' + D[0].u.jabatan : '');
  return slides
    .map(
      (o, i) =>
        `<section class="sl"><header class="slh"><div><h1>${esc(o.title)}</h1><p>Laporan progres mingguan · ${esc(who)} · ${per}</p></div><span class="slb">Dashboard SPB</span></header><div class="slc">${o.body}</div><footer class="slf"><span>Disusun otomatis dari Dashboard SPB per ${dmy(today())} · Bidang SPB Bio · PLN EPI</span><span>${i + 1} / ${N}</span></footer></section>`,
    )
    .join('');
}
function openLap() {
  const td = today(),
    m0 = monday(td),
    staffOk = me.role === 'superadmin' || me.role === 'pimpinan',
    W = workers();
  modal(
    `<form id="lpF">${head('Laporan progres mingguan')}
<div class="g2"><label for="lpW">Minggu<select id="lpW">${[0, 1, 2, 3]
      .map((i) => {
        const f = addDays(m0, -7 * i);
        return `<option value="${f}">${i === 0 ? 'Minggu ini' : i === 1 ? 'Minggu lalu' : i + ' minggu lalu'} · ${dmy(f)}–${dmy(addDays(f, 6))}</option>`;
      })
      .join('')}</select></label>
<label for="lpU">Untuk<select id="lpU">${staffOk ? '<option value="*">Seluruh tim</option>' : ''}${W.filter(
      (u) => staffOk || u.id === me.id || u.eskalasi,
    )
      .map(
        (u) =>
          `<option value="${esc(u.id)}"${u.id === me.id ? ' selected' : ''}>${esc(u.nama)}${u.eskalasi && !staffOk ? ' (Manager)' : ''}</option>`,
      )
      .join('')}</select></label></div>
<div class="lpv" id="lpV"></div><div class="row act"><button class="btn" type="submit">Unduh PDF</button><button class="btn g" type="button" data-close>Tutup</button></div></form>`,
    (b) => {
      const draw = () => {
        const f = b.querySelector('#lpW').value,
          u = b.querySelector('#lpU').value,
          ids = u === '*' ? W.map((x) => x.id) : [u];
        const h = lapSlides(ids, f, addDays(f, 6));
        b.querySelector('#lpV').innerHTML =
          `<p class="note">Pratinjau · ${(h.match(/class="sl"/g) || []).length} slide</p><div class="lpsc">${h.replace(/class="sl"/g, 'class="sl pv"')}</div>`;
        return h;
      };
      if (!staffOk && me.role !== 'anggota' && !W.some((u) => u.id === me.id)) {
        b.querySelector('#lpV').innerHTML =
          '<p class="empty">Laporan mingguan tersedia untuk anggota yang memegang activity.</p>';
        return;
      }
      draw();
      b.querySelector('#lpW').onchange = draw;
      b.querySelector('#lpU').onchange = draw;
      b.querySelector('#lpF').onsubmit = (e) => {
        e.preventDefault();
        const h = draw();
        let pr = document.getElementById('prt');
        if (!pr) {
          pr = document.createElement('div');
          pr.id = 'prt';
          document.body.appendChild(pr);
        }
        pr.innerHTML = h;
        document.body.classList.add('printslides');
        addLog('mengunduh laporan progres mingguan', b.querySelector('#lpU').selectedOptions[0]?.textContent || '');
        save();
        try {
          window.print();
        } catch (_) {}
        setTimeout(() => {
          document.body.classList.remove('printslides');
        }, 800);
      };
    },
  );
}
// label tim kecil di samping nama (Beban kerja); tanpa tim = tidak ada label
const labelTim = (u) => (u.tim && timName(u.tim) ? ` <span class="lbtim">${esc(timName(u.tim))}</span>` : '');
function wdaysAhead(n) {
  const out = [];
  let d = today();
  while (out.length < n) {
    const w = new Date(d + 'T00:00:00Z').getUTCDay();
    if (w && w < 6) out.push(d);
    d = addDays(d, 1);
  }
  return out;
}
// pemberi activity untuk batang Beban kerja (spec dua-manager §4): id Manager pemberi, 'lain' (VP atau pemberi
// bukan Manager), atau 'sendiri' (inisiatif sendiri: dibuat PIC sendiri tanpa penugasan)
function pemberiBeban(t) {
  const pb = t.ditugaskanOleh || t.dibuatOleh;
  if (!pb || pb === t.pic) return 'sendiri';
  return isMgrId(pb) ? pb : 'lain';
}
// kelompok batang: Manager aktif (urut nama) · Lainnya · Inisiatif sendiri; kelas warna wm1–wm3, wml, wms
function kelompokBeban() {
  const M = managers()
    .slice()
    .sort((a, b) => a.nama.localeCompare(b.nama));
  return [
    ...M.map((m, i) => ({
      k: m.id,
      c: 'wm' + ((i % 3) + 1),
      l: 'Dari ' + uPendek(m.id) + (m.tim ? ' (Manager ' + timName(m.tim) + ')' : ' (Manager)'),
    })),
    { k: 'lain', c: 'wml', l: 'Dari VP / lainnya' },
    { k: 'sendiri', c: 'wms', l: 'Inisiatif sendiri' },
  ];
}
function vTim(v) {
  v.dataset.v = 'tim';
  const KB = kelompokBeban();
  const td = today(),
    T = semuaT().filter(inScope),
    DAYS = wdaysAhead(10);
  const onDay = (t, d) => isOpen(t) && (isLate(t) || ((t.mulai || t.tenggat) <= d && d <= (t.tenggat || t.mulai)));
  const R = workers()
    .map((u) => {
      const a = T.filter((t) => t.pic === u.id),
        act = a.filter(isOpen);
      const grp = tops().map((g) => [g, act.filter((t) => topId(t.subgrup) === g.id).length]);
      const heat = DAYS.map((d) => a.filter((t) => onDay(t, d)).length);
      const wk = [3, 2, 1, 0].map((i) => {
        const e = addDays(td, -7 * i),
          s0 = addDays(e, -6);
        return a.filter((t) => kolomOf(t) === 'selesai' && tglTutup(t) >= s0 && tglTutup(t) <= e).length;
      });
      return {
        u,
        act,
        // activity open per pemberi (urutan KB)
        per: KB.map((x) => act.filter((t) => pemberiBeban(t) === x.k).length),
        grp,
        heat,
        wk,
        pri: act.filter((t) => t.prioritas === 'tinggi').length,
        luar: act.filter((t) => !t.target).length,
        lt: act.filter(isLate).length,
        kd: act.filter(adaKendala).length,
      };
    })
    .sort((x, y) => y.act.length - x.act.length);
  const tot = R.reduce((a, r) => a + r.act.length, 0),
    noPic = T.filter((t) => isOpen(t) && !t.pic).length,
    over = R.filter((r) => r.act.length > 7 || Math.max(...r.heat) >= 7);
  const mxA = Math.max(1, ...R.map((r) => r.act.length)),
    mxW = Math.max(1, ...R.flatMap((r) => r.wk));
  const ins = [];
  const top = R[0];
  if (top && tot && top.act.length / tot >= 0.35)
    ins.push(
      `<b>${esc(top.u.nama)}</b> memegang ${Math.round((top.act.length / tot) * 100)}% activity open tim (${top.act.length} dari ${tot}). Pertimbangkan membagi activity baru ke anggota lain.`,
    );
  R.forEach((r) => {
    const m = Math.max(...r.heat);
    if (m >= 7) {
      const d = DAYS[r.heat.indexOf(m)];
      ins.push(`<b>${esc(r.u.nama)}</b>: ${m} activity berjalan bersamaan pada ${dmy(d)}.`);
    }
  });
  R.filter((r) => r.lt >= 2).forEach((r) =>
    ins.push(
      `<b>${esc(r.u.nama)}</b>: ${r.lt} activity lewat deadline. Periksa apakah perlu dukungan atau pengalihan PIC.`,
    ),
  );
  R.filter((r) => r.kd).forEach((r) => ins.push(`<b>${esc(r.u.nama)}</b>: ${r.kd} activity memiliki kendala.`));
  R.filter((r) => r.heat.every((x) => x === 0)).forEach((r) =>
    ins.push(
      `<b>${esc(r.u.nama)}</b> belum memiliki activity open dalam 2 minggu ke depan dan dapat menerima activity baru.`,
    ),
  );
  if (noPic) ins.push(`${noPic} activity open belum punya PIC.`);
  const hc = (n) => (n === 0 ? 'q0' : n <= 3 ? 'q1' : n <= 6 ? 'q2' : 'q3');
  v.innerHTML = `<div class="row" style="justify-content:flex-end;margin-bottom:10px"><button class="btn y" type="button" data-lap>Laporan mingguan (PDF)</button></div><div class="kpis k4"><div class="kp"><span>Activity open tim</span><b>${tot}</b></div><div class="kp"><span>Rata-rata per orang</span><b>${fmt1(R.length ? Math.round((tot / R.length) * 10) / 10 : 0)}</b></div><div class="kp${over.length ? ' alert' : ''}"><span>Di atas kapasitas (lebih dari 7 activity)</span><b>${over.length}<small> / ${R.length}</small></b></div><div class="kp${noPic ? ' alert' : ''}"><span>Activity tanpa PIC</span><b>${noPic}</b></div></div>
${
  ins.length
    ? `<div class="panel" style="margin:14px 0"><h2>Temuan</h2><ul class="howto">${ins
        .slice(0, 6)
        .map((x) => `<li>${x}</li>`)
        .join('')}</ul></div>`
    : ''
}
<div class="panel scroll" style="margin-bottom:14px"><h2>Activity open per orang</h2><div class="hleg wleg" aria-label="Warna batang activity open">${KB.map((x) => `<span><i class="${x.c}"></i>${esc(x.l)}</span>`).join('')}</div><table class="wlt"><thead><tr><th>Anggota</th><th>Activity open</th><th class="c" title="Prioritas">★ Prioritas</th><th class="c">Lewat deadline</th><th class="c">${bendera()} Kendala</th><th class="c" title="Persentase activity open yang tidak dikaitkan ke target mingguan">Di luar target</th><th>Sebaran portofolio</th><th title="Activity ditutup dan diterima per minggu, 4 minggu terakhir">Selesai 4 minggu</th>${can.msg() ? '<th></th>' : ''}</tr></thead><tbody>${R.map(
    (
      r,
    ) => `<tr class="rw" data-pic="${esc(r.u.id)}" tabindex="0"><td><b>${esc(r.u.nama)}</b>${labelTim(r.u)}<br><span class="note">${esc(r.u.jabatan || roleName(r.u.role))}</span></td>
<td style="min-width:120px"><span class="pbw"><span class="ab abm" title="${esc(
      KB.map((x, i) => (r.per[i] ? x.l + ': ' + r.per[i] : ''))
        .filter(Boolean)
        .join(' · '),
    )}">${KB.map((x, i) => (r.per[i] ? `<i class="${x.c}" style="width:${(r.per[i] / mxA) * 100}%"></i>` : '')).join('')}</span>${r.act.length}</span>${r.act.length > 7 ? '<span class="note warnc">Lebih dari 7 activity open</span>' : ''}</td>
<td class="c">${r.pri}</td><td class="c ${r.lt ? 'bad' : ''}">${r.lt}</td><td class="c ${r.kd ? 'bad' : ''}">${r.kd}</td><td class="c nw">${r.act.length ? Math.round((r.luar / r.act.length) * 100) + '%' : '–'}${r.act.length ? `<br><span class="note">${r.luar} dari ${r.act.length}</span>` : ''}</td>
<td style="min-width:120px"><span class="gbar">${r.grp
      .filter((x) => x[1])
      .map(([g, n]) => `<i style="flex:${n};background:${esc(warnaPf(g))}" title="${esc(gLabel(g))}: ${n}"></i>`)
      .join('')}</span><span class="note">${
      r.grp
        .filter((x) => x[1])
        .map(([g, n]) => 'G' + esc(g.kode) + ' ' + n)
        .join(' · ') || '–'
    }</span></td>
<td><span class="spk">${r.wk.map((n) => `<i style="height:${n ? Math.max(4, (n / mxW) * 26) : 2}px" title="${n} selesai"></i>`).join('')}</span><span class="note">${r.wk.reduce((a, b) => a + b, 0)} selesai</span></td>${can.msg() ? `<td>${can.assign() ? `<button class="btn sm" type="button" data-asgto="${esc(r.u.id)}">Beri activity</button>` : ''}</td>` : ''}</tr>`,
  ).join('')}</tbody></table></div>
<div class="panel scroll" style="margin-bottom:14px"><h2>Peta beban 10 hari kerja ke depan</h2><div class="hleg"><span><i class="q1"></i>1–3 activity</span><span><i class="q2"></i>4–6</span><span><i class="q3"></i>≥ 7</span></div><table class="hm"><thead><tr><th>Anggota</th>${DAYS.map((d) => `<th class="c">${HARI[new Date(d + 'T00:00:00Z').getUTCDay()].slice(0, 3)}<br>${d.slice(8)}/${d.slice(5, 7)}</th>`).join('')}</tr></thead><tbody>${R.map((r) => `<tr><td><b>${esc(r.u.nama)}</b>${labelTim(r.u)}</td>${r.heat.map((n, i) => `<td class="c"><span class="hc ${hc(n)}" title="${esc(r.u.nama)}, ${dmy(DAYS[i])}: ${n} activity">${n || ''}</span></td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  v.onclick = (e) => {
    if (e.target.closest('[data-lap]')) {
      openLap();
      return;
    }
    const mt = e.target.closest('[data-msgto]');
    if (mt) {
      compose({ ke: [mt.dataset.msgto] });
      return;
    }
    const at = e.target.closest('[data-asgto]');
    if (at) {
      openTask(null, { pic: at.dataset.asgto });
      return;
    }
    const r = e.target.closest('[data-pic]');
    if (r && staff(me)) {
      TF.pic = r.dataset.pic;
      TF.mine = false;
      TF.layout = 'daftar';
      go('tugas');
    }
  };
}
