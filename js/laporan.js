// Bahan rakor, skor kinerja, laporan mingguan, dan Beban kerja (vTim).
// Classic script: berbagi lingkup global dengan core.js, db.js, dan file js/ lain.
// ---- bahan rakor otomatis ----
function rakorData() {
  const td = today(),
    a7 = addDays(td, -7),
    n7 = addDays(td, 7),
    G = scope ? [gById(topId(scope))].filter(Boolean) : tops();
  const grp = G.map((g) => {
    const T = S.tasks.filter((t) => topId(t.subgrup) === g.id && (!scope || inScope(t))),
      P = subs(g.id).filter((x) => !scope || x.id === scope || g.id === scope),
      H = P.map((x) => health(x.id)[0]);
    return {
      g,
      idx: pIndex(P),
      n: P.length,
      off: H.filter((h) => h === 'off').length,
      risk: H.filter((h) => h === 'risk').length,
      done: T.filter((t) => t.status === 'done' && t.selesaiPada && t.selesaiPada.slice(0, 10) >= a7).sort((x, y) =>
        y.selesaiPada.localeCompare(x.selesaiPada),
      ),
      blk: T.filter((t) => t.status === 'block'),
      late: T.filter((t) => isLate(t) && t.status !== 'block').sort((x, y) => x.tenggat.localeCompare(y.tenggat)),
      next: T.filter(
        (t) =>
          t.status !== 'done' && t.status !== 'review' && !isLate(t) && t.tenggat && t.tenggat >= td && t.tenggat <= n7,
      ).sort((x, y) => y.milestone - x.milestone || x.tenggat.localeCompare(y.tenggat)),
    };
  });
  const dec = [
    ...(S.req || [])
      .filter((r) => r.status === 'menunggu' && tById(r.task))
      .map((r) => {
        const t = tById(r.task);
        return r.jenis === 'batal'
          ? `Pembatalan ${tcode(t)} ${t.judul} (diajukan ${uName(r.by)})`
          : r.jenis === 'pic'
            ? `Pengalihan PIC ${tcode(t)} ${t.judul}: ${uName(r.dari)} → ${uName(r.ke)}`
            : `Perpanjangan ${tcode(t)} ${t.judul}: ${dmy(r.dari)} → ${dmy(r.ke)} (${uName(r.by)})`;
      }),
    ...S.tasks
      .filter((t) => t.acc === 'menunggu')
      .map((t) => `Durasi ${dd(t.mulai, t.tenggat)} hari ${tcode(t)} ${t.judul} (${uName(t.pic)})`),
    ...S.tasks
      .filter((t) => t.status === 'review')
      .map(
        (t) =>
          `Review hasil ${tcode(t)} ${t.judul} oleh ${uName(reviewerOf(t))}, diserahkan ${dmy((t.diajukanPada || '').slice(0, 10))}`,
      ),
  ];
  const ar = S.notes.filter(
    (n) => !n.done && !S.tasks.some((t) => t.dariCatatan === n.id) && (!scope || n.grup === topId(scope)),
  );
  const ag = (S.agenda || [])
    .filter((x) => !x.batal && x.tanggal >= td && x.tanggal <= n7)
    .sort((x, y) => (x.tanggal + x.jam).localeCompare(y.tanggal + y.jam));
  return { td, a7, n7, grp, dec, ar, ag };
}
function rakor() {
  const R = rakorData(),
    pic = (t) => uName(t.pic),
    T = [],
    H = [];
  const line = (arr, f) => arr.map(f);
  T.push(
    'BAHAN RAKOR BIDANG SPB BIO',
    'Per ' + dmy(R.td) + ' · capaian ' + dmy(R.a7) + '–' + dmy(R.td) + ' · rencana sampai ' + dmy(R.n7),
    '',
  );
  H.push(
    `<p class="note">Disusun otomatis dari dashboard per ${dmy(R.td)}. Capaian ${dmy(R.a7)}–${dmy(R.td)}, rencana sampai ${dmy(R.n7)}.</p>`,
  );
  R.grp.forEach((x, i) => {
    const st = `${x.n} program${x.off ? ' · ' + x.off + ' delay' : ''}${x.risk ? ' · ' + x.risk + ' at risk' : ''}`;
    const sec = [
      [
        'Capaian 7 hari terakhir',
        line(x.done, (t) => `${tcode(t)} ${t.judul} — ${pic(t)}${t.hasil ? ' (hasil: ' + t.hasil + ')' : ''}`),
      ],
      [
        'Terkendala, perlu dukungan',
        line(
          x.blk,
          (t) =>
            `${tcode(t)} ${t.judul} — ${pic(t)}${isLate(t) ? '; telat ' + lateDays(t) + ' hari' : ''}; sebab: ${t.alasan || 'belum diisi'}; butuh: ${t.butuh || 'belum diisi'}`,
        ),
      ],
      [
        'Lewat tenggat',
        line(x.late, (t) => `${tcode(t)} ${t.judul} — ${pic(t)}; tenggat ${dmy(t.tenggat)}, telat ${lateDays(t)} hari`),
      ],
      [
        'Tenggat 7 hari ke depan',
        line(
          x.next,
          (t) => `${t.milestone ? '[Milestone] ' : ''}${tcode(t)} ${t.judul} — ${pic(t)}; ${dmy(t.tenggat)}`,
        ),
      ],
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
    ['Keputusan yang dibutuhkan', R.dec],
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
    `${head('Bahan rakor')}<div class="rakor" id="rkBody">${H.join('')}</div><div class="row act noprint"><button class="btn" type="button" id="rkCopy">Salin teks</button><button class="btn g" type="button" id="rkPrint">Cetak / simpan PDF</button><button class="btn g" type="button" data-close>Tutup</button></div><p class="note noprint">Salin untuk WhatsApp atau notulen. Untuk PDF, pilih "Simpan sebagai PDF" di jendela cetak.</p>`,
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
// ---- tim (beban kerja, tanpa skor) ----
const canPerf = (uid) => me.role === 'superadmin' || me.role === 'pimpinan' || uid === me.id;
const PW = { tepat: 0.5, mutu: 0.3, disiplin: 0.2 };
// skor kinerja tugas per orang (1–20), 90 hari terakhir, bobot 2 untuk milestone/prioritas tinggi
function perf(uid) {
  const td = today(),
    from = addDays(td, -90),
    w = (t) => (t.milestone || t.prioritas === 'tinggi' ? 2 : 1),
    A = S.tasks.filter((t) => t.pic === uid && t.acc !== 'menunggu');
  const sub = (t) =>
    t.status === 'done' || t.status === 'review' ? (t.diajukanPada || t.selesaiPada || '').slice(0, 10) : '';
  const E = A.filter((t) => {
    const b = base(t);
    if (!b) return false;
    const sd = sub(t);
    return sd ? sd >= from : b < td && b >= from;
  });
  const val = (t) => {
    const b = base(t),
      sd = sub(t),
      late = dd(b, sd || td);
    return late <= 0 ? 1 : late <= TOL ? 0.5 : 0;
  };
  const R = E.filter((t) => t.status === 'done' && t.reviewOleh && t.reviewOleh !== uid),
    nrev = (t) =>
      (t.komentar || []).filter((k) => /^Dikembalikan untuk revisi/.test(k.teks)).length + (t.revisi ? 1 : 0);
  const act = A.filter((t) => t.status !== 'done' && t.status !== 'review'),
    bad = act.filter(
      (t) =>
        lateDays(t) > TOL ||
        (t.status === 'todo' && t.mulai && t.mulai < td && !waiting(t)) ||
        (t.ditugaskanOleh &&
          t.ditugaskanOleh !== uid &&
          !t.diterima &&
          t.ditugaskanPada &&
          wdays(t.ditugaskanPada.slice(0, 10), td) > 1),
    );
  const avg = (L, f) => {
    const sw = L.reduce((a, t) => a + w(t), 0);
    return sw ? L.reduce((a, t) => a + w(t) * f(t), 0) / sw : null;
  };
  const C = {
    tepat: avg(E, val),
    mutu: avg(R, (t) => {
      const n = nrev(t);
      return n === 0 ? 1 : n === 1 ? 0.5 : 0;
    }),
    disiplin: act.length ? 1 - bad.length / act.length : null,
  };
  const ks = Object.keys(C).filter((k) => C[k] != null),
    sw = ks.reduce((a, k) => a + PW[k], 0),
    r = sw ? ks.reduce((a, k) => a + PW[k] * C[k], 0) / sw : null;
  const sc = (x) => (x == null ? null : Math.max(1, Math.min(20, Math.round(1 + 19 * x))));
  return {
    n: E.length,
    nr: R.length,
    na: act.length,
    cukup: E.length >= 3,
    skor: E.length >= 3 ? sc(r) : null,
    k: { tepat: sc(C.tepat), mutu: sc(C.mutu), disiplin: sc(C.disiplin) },
    why: {
      tepat: `${E.length} tugas jatuh tempo atau diserahkan dalam 90 hari`,
      mutu: `${R.length} hasil direview orang lain`,
      disiplin: `${bad.length} dari ${act.length} tugas aktif bermasalah (lewat toleransi, telat mulai, atau belum diterima)`,
    },
  };
}
// nilai mingguan: komponen sama dengan skor kinerja, jendela satu minggu (disiplin hanya untuk minggu berjalan)
function wkScore(uid, from, to) {
  const td = today(),
    w = (t) => (t.milestone || t.prioritas === 'tinggi' ? 2 : 1),
    A = S.tasks.filter((t) => t.pic === uid && t.acc !== 'menunggu'),
    cur = td >= from && td <= addDays(to, 2);
  const sub = (t) =>
    t.status === 'done' || t.status === 'review' ? (t.diajukanPada || t.selesaiPada || '').slice(0, 10) : '';
  const E = A.filter((t) => {
    const b = base(t),
      sd = sub(t);
    if (sd) return sd >= from && sd <= to;
    return !!b && b >= from && b <= to && b < td;
  });
  const val = (t) => {
    const b = base(t),
      sd = sub(t);
    if (!b) return 1;
    const late = dd(b, sd || (td < to ? td : to));
    return late <= 0 ? 1 : late <= TOL ? 0.5 : 0;
  };
  const R = E.filter((t) => t.status === 'done' && t.reviewOleh && t.reviewOleh !== uid),
    nrev = (t) =>
      (t.komentar || []).filter((k) => /^Dikembalikan untuk revisi/.test(k.teks)).length + (t.revisi ? 1 : 0);
  const act = A.filter((t) => t.status !== 'done' && t.status !== 'review'),
    bad = act.filter(
      (t) =>
        lateDays(t) > TOL ||
        (t.status === 'todo' && t.mulai && t.mulai < td && !waiting(t)) ||
        (t.ditugaskanOleh &&
          t.ditugaskanOleh !== uid &&
          !t.diterima &&
          t.ditugaskanPada &&
          wdays(t.ditugaskanPada.slice(0, 10), td) > 1),
    );
  const avg = (L, f) => {
    const sw = L.reduce((a, t) => a + w(t), 0);
    return sw ? L.reduce((a, t) => a + w(t) * f(t), 0) / sw : null;
  };
  const C = {
    tepat: avg(E, val),
    mutu: avg(R, (t) => {
      const n = nrev(t);
      return n === 0 ? 1 : n === 1 ? 0.5 : 0;
    }),
    disiplin: cur && act.length ? 1 - bad.length / act.length : null,
  };
  const ks = Object.keys(C).filter((k) => C[k] != null),
    sw = ks.reduce((a, k) => a + PW[k], 0),
    r = sw && E.length ? ks.reduce((a, k) => a + PW[k] * C[k], 0) / sw : null,
    sc = (x) => (x == null ? null : Math.max(1, Math.min(20, Math.round(1 + 19 * x))));
  return {
    skor: sc(r),
    k: { tepat: sc(C.tepat), mutu: sc(C.mutu), disiplin: sc(C.disiplin) },
    n: E.length,
    ontime: E.filter((t) => val(t) === 1).length,
    norev: R.filter((t) => nrev(t) === 0).length,
    nr: R.length,
  };
}
function lapData(uid, from, to) {
  const td = today(),
    A = S.tasks.filter((t) => t.pic === uid),
    inW = (x) => !!x && x.slice(0, 10) >= from && x.slice(0, 10) <= to,
    wt = (t) => (t.milestone || t.prioritas === 'tinggi' ? 2 : 1);
  const init = A.filter((t) => inW(t.ditugaskanPada) || inW(t.dibuatPada)).sort((a, b) =>
    (a.tenggat || '9').localeCompare(b.tenggat || '9'),
  );
  const done = A.filter((t) => t.status === 'done' && inW(t.selesaiPada)).sort((a, b) =>
    a.selesaiPada.localeCompare(b.selesaiPada),
  );
  const work = A.filter(
    (t) =>
      t.status === 'run' ||
      t.status === 'review' ||
      t.status === 'block' ||
      (t.status === 'todo' && t.mulai && t.mulai <= to),
  ).sort((a, b) => (a.tenggat || '9').localeCompare(b.tenggat || '9'));
  const prob = A.filter((t) => t.status === 'block' || isLate(t)).sort((a, b) =>
    (a.tenggat || '9').localeCompare(b.tenggat || '9'),
  );
  const W = wkScore(uid, from, to),
    trend = [3, 2, 1, 0].map((i) => {
      const f = addDays(from, -7 * i);
      return { f, s: wkScore(uid, f, addDays(f, 6)).skor };
    });
  const asg = init.filter(isAsg),
    own = init.filter((t) => !isAsg(t)),
    doneAsg = done.filter(isAsg),
    doneOwn = done.filter((t) => !isAsg(t));
  return {
    u: uById(uid),
    from,
    to,
    init,
    asg,
    own,
    done,
    doneAsg,
    doneOwn,
    work,
    prob,
    W,
    trend,
    P: perf(uid),
    I: initStat(uid),
    poin: done.reduce((a, t) => a + wt(t), 0),
    dnOn: done.filter(onTime).length,
  };
}
// inisiatif 90 hari: tugas buatan sendiri, berapa yang selesai dan diterima reviewer
function initStat(uid) {
  const from = addDays(today(), -90),
    A = S.tasks.filter((t) => t.pic === uid && (t.dibuatPada || '').slice(0, 10) >= from),
    own = A.filter((t) => !isAsg(t)),
    asg = A.filter(isAsg),
    acc = own.filter((t) => t.status === 'done' && t.reviewOleh && t.reviewOleh !== uid);
  return {
    tot: A.length,
    own: own.length,
    asg: asg.length,
    acc: acc.length,
    done: own.filter((t) => t.status === 'done').length,
    pct: A.length ? Math.round((own.length / A.length) * 100) : null,
  };
}
const LSTN = {
  todo: 'Belum dimulai',
  run: 'On progress',
  block: 'Terkendala',
  review: 'Menunggu review',
  done: 'Selesai',
};
// laporan mingguan: maksimal 5 halaman, berbasis matriks
function lapSlides(uids, from, to) {
  const per = `${dmy(from)} – ${dmy(to)}`,
    team = uids.length > 1,
    D = uids.map((u) => lapData(u, from, to)),
    slides = [],
    n1 = addDays(to, 1),
    n7 = addDays(to, 7);
  const sc = (x) => (x == null ? '–' : x),
    cls = (x) => (x == null ? 'na' : x >= 15 ? 'hi' : x >= 10 ? 'mid' : 'lo');
  const srcS = (t) => (isAsg(t) ? 'Diberikan' : '<b class="sown">Inisiatif</b>');
  const more = (n, cap, what) =>
    n > cap ? `<p class="smore">+${n - cap} ${what} lainnya tidak ditampilkan; lihat Dashboard SPB.</p>` : '';
  const tbl = (head, rows, empty) =>
    rows.length
      ? `<table class="st">${head ? `<thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead>` : ''}<tbody>${rows.join('')}</tbody></table>`
      : `<p class="sempty">${empty}</p>`;
  const S0 = (title, body) => slides.push({ title, body });
  const dot = (on, k) => (on ? `<i class="mk ${k}" aria-label="ya"></i>` : '');
  const plan = (uid) =>
    S.tasks
      .filter(
        (t) =>
          (!uid || t.pic === uid) &&
          t.status !== 'done' &&
          t.status !== 'review' &&
          ((t.tenggat && t.tenggat >= n1 && t.tenggat <= n7) || (t.mulai && t.mulai >= n1 && t.mulai <= n7)),
      )
      .sort((a, b) => b.milestone - a.milestone || (a.tenggat || '9').localeCompare(b.tenggat || '9'));
  // matriks jumlah: sumber × status
  const cnt = (x) => {
    const r = (f) => [
      x.init.filter(f).length,
      x.work.filter(f).length,
      x.done.filter(f).length,
      x.prob.filter(f).length,
    ];
    return { a: r(isAsg), o: r((t) => !isAsg(t)) };
  };
  const mtx = (c, big) =>
    `<table class="smx${big ? ' big' : ''}"><thead><tr><th></th><th>Baru</th><th>On progress</th><th>Selesai</th><th>Isu</th></tr></thead><tbody><tr><th>Diberikan Manager/VP</th>${c.a.map((v, i) => `<td class="${i === 3 && v ? 'bad' : ''}">${v}</td>`).join('')}</tr><tr class="own"><th>Inisiatif sendiri</th>${c.o.map((v, i) => `<td class="${i === 3 && v ? 'bad' : ''}">${v}</td>`).join('')}</tr><tr class="tot"><th>Total</th>${c.a.map((v, i) => `<td class="${i === 3 && v + c.o[i] ? 'bad' : ''}">${v + c.o[i]}</td>`).join('')}</tr></tbody></table>`;
  const trend = (x) =>
    `<div class="strw">${x.trend.map((o) => `<div class="strc"><span class="strv">${sc(o.s)}</span><i class="${cls(o.s)}" style="height:${o.s ? (o.s / 20) * 60 : 3}px"></i><span class="strl">${o.f.slice(8)}/${o.f.slice(5, 7)}</span></div>`).join('')}</div>`;
  const doneRow = (t) => {
    const sd = subDay(t),
      lt = base(t) && sd > base(t) ? dd(base(t), sd) : 0;
    return `<tr><td class="nw">${esc(tcode(t))}</td><td><b>${esc(t.judul)}</b><br><span>${team ? esc(uName(t.pic)) + ' · ' : ''}${isAsg(t) ? 'Diberikan' : 'Inisiatif sendiri'} · ${lt ? 'telat ' + lt + ' hari' : 'tepat waktu'}</span></td><td class="kes">${esc(t.kesimpulan || t.hasil || 'Kesimpulan belum diisi')}<br><span class="${t.tautan ? '' : 'bad'}">${t.tautan ? 'Bukti: tautan tersedia di dashboard' : 'Tautan bukti belum diisi'}</span></td></tr>`;
  };
  const probRow = (t) => {
    const hs = (t.terhambatSejak || '').slice(0, 10);
    return `<tr><td class="nw">${esc(tcode(t))}</td><td><b>${esc(t.judul)}</b><br><span class="bad">${team ? esc(uName(t.pic)) + ' · ' : ''}${t.status === 'block' ? 'Terkendala' + (hs ? ' sejak ' + dmy(hs) : '') : ''}${t.status === 'block' && isLate(t) ? ' · ' : ''}${isLate(t) ? 'telat ' + lateDays(t) + ' hari' : ''}</span></td><td class="kes">${esc(t.alasan || 'Kendala belum diisi')}</td><td class="kes">${esc(t.butuh || '–')}</td></tr>`;
  };
  const planRow = (t) =>
    `<tr><td class="nw">${esc(tcode(t))}</td><td>${esc(t.judul)}${t.milestone ? ' <em>Milestone</em>' : ''}</td>${team ? `<td>${esc(uName(t.pic))}</td>` : ''}<td>${srcS(t)}</td><td class="nw">${dmy(t.tenggat)}</td><td>${LSTN[t.status]}</td></tr>`;
  if (!team) {
    const x = D[0],
      nm = x.u.nama;
    // 1. ringkasan & nilai
    S0(
      `Ringkasan & nilai · ${nm}`,
      `<div class="sgrid"><div class="sscore"><span>Nilai minggu ini</span><b class="${cls(x.W.skor)}">${sc(x.W.skor)}<small> / 20</small></b><div class="scomp"><div><span>Ketepatan waktu (50%)</span><b>${sc(x.W.k.tepat)}</b></div><div><span>Mutu hasil (30%)</span><b>${sc(x.W.k.mutu)}</b></div><div><span>Disiplin (20%)</span><b>${sc(x.W.k.disiplin)}</b></div></div><p>${x.W.n ? `Dinilai dari ${x.W.n} tugas yang jatuh tempo atau diserahkan minggu ini; ${x.W.ontime} tepat waktu${x.W.nr ? ', ' + x.W.norev + ' dari ' + x.W.nr + ' diterima tanpa revisi' : ''}.` : 'Belum ada tugas yang jatuh tempo atau diserahkan minggu ini.'} Skor kinerja 90 hari: <b>${x.P.cukup ? x.P.skor : 'data belum cukup'}</b>.</p><div class="strend"><span>Nilai 4 minggu terakhir</span>${trend(x)}</div></div>
<div class="sright"><h3>Matriks progres minggu ini</h3>${mtx(cnt(x), true)}<div class="sfacts"><div><span>Inisiatif 90 hari</span><b>${x.I.own}</b><small>dibuat · ${x.I.acc} selesai dan diterima reviewer</small></div><div><span>Poin selesai minggu ini</span><b>${x.poin}</b><small>milestone/prioritas tinggi = 2</small></div><div><span>Ketepatan selesai</span><b>${x.done.length ? Math.round((x.dnOn / x.done.length) * 100) + '%' : '–'}</b><small>${x.dnOn} dari ${x.done.length} tugas selesai</small></div></div></div></div>`,
    );
    // 2. matriks per tugas
    const U = [...new Map([...x.prob, ...x.work, ...x.done, ...x.init].map((t) => [t.id, t])).values()],
      CAP = 10;
    const rows = U.slice(0, CAP).map((t) => {
      const sts = [x.init.includes(t), x.work.includes(t), x.done.includes(t), x.prob.includes(t)];
      return `<tr><td class="nw">${esc(tcode(t))}</td><td>${esc(t.judul)}${t.milestone ? ' <em>Milestone</em>' : ''}</td><td>${srcS(t)}</td><td class="c">${dot(sts[0], 'mkb')}</td><td class="c">${dot(sts[1], 'mkw')}</td><td class="c">${dot(sts[2], 'mkd')}</td><td class="c">${dot(sts[3], 'mkp')}</td><td class="nw ${isLate(t) ? 'bad' : ''}">${dmy(t.tenggat)}</td></tr>`;
    });
    S0(
      `Matriks progres per tugas · ${nm}`,
      tbl(
        ['Kode', 'Tugas', 'Sumber', 'Baru', 'On progress', 'Selesai', 'Isu', 'Tenggat'],
        rows,
        'Tidak ada aktivitas tugas minggu ini.',
      ) + more(U.length, CAP, 'tugas'),
    );
    // 3. selesai & kesimpulan
    S0(
      `Selesai minggu ini & kesimpulan · ${nm}`,
      tbl(['Kode', 'Tugas', 'Kesimpulan'], x.done.slice(0, 5).map(doneRow), 'Belum ada tugas selesai minggu ini.') +
        more(x.done.length, 5, 'tugas selesai'),
    );
    // 4. bermasalah & kendala
    S0(
      `Isu & kendala · ${nm}`,
      tbl(
        ['Kode', 'Tugas & kondisi', 'Kendala', 'Dukungan dibutuhkan'],
        x.prob.slice(0, 5).map(probRow),
        'Tidak ada isu minggu ini.',
      ) + more(x.prob.length, 5, 'isu'),
    );
    // 5. rencana minggu depan
    const P = plan(x.u.id);
    S0(
      `Rencana kerja minggu depan · ${nm}`,
      `<p class="ssub">Tenggat atau mulai ${dmy(n1)} – ${dmy(n7)}</p>` +
        tbl(
          ['Kode', 'Tugas', 'Sumber', 'Tenggat', 'Status'],
          P.slice(0, 8).map(planRow),
          'Belum ada tugas terjadwal minggu depan.',
        ) +
        more(P.length, 8, 'tugas'),
    );
  } else {
    const all = (k) => [...new Map(D.flatMap((x) => x[k]).map((t) => [t.id, t])).values()];
    const tc = { a: [0, 0, 0, 0], o: [0, 0, 0, 0] };
    D.forEach((x) => {
      const c = cnt(x);
      c.a.forEach((v, i) => (tc.a[i] += v));
      c.o.forEach((v, i) => (tc.o[i] += v));
    });
    // 1. ringkasan tim
    S0(
      'Ringkasan tim',
      `<div class="tsumx"><div><h3>Matriks progres tim</h3>${mtx(tc, false)}</div><div>${tbl(
        ['Anggota', 'Nilai', 'Diberikan', 'Inisiatif', 'Selesai', 'Isu'],
        D.map(
          (x) =>
            `<tr><td><b>${esc(x.u.nama)}</b></td><td class="c"><span class="sbadge ${cls(x.W.skor)}">${sc(x.W.skor)}</span></td><td class="c">${x.asg.length}</td><td class="c"><b class="sown">${x.own.length}</b></td><td class="c nw">${x.done.length}${x.done.length ? ' <span>· ' + x.dnOn + ' tepat</span>' : ''}</td><td class="c ${x.prob.length ? 'bad' : ''}">${x.prob.length}</td></tr>`,
        ),
        '',
      )}</div></div><p class="ssub" style="margin-top:12px">Nilai 1–20: ketepatan waktu 50%, mutu hasil 30%, disiplin 20%. Diberikan/Inisiatif/Selesai/Isu dihitung untuk minggu ${per}.</p>`,
    );
    const dn = all('done'),
      pb = all('prob'),
      ini = D.flatMap((x) => [...x.own, ...x.doneOwn]).filter((t, i, a) => a.findIndex((z) => z.id === t.id) === i),
      P = plan('').filter((t) => uids.includes(t.pic));
    S0(
      'Selesai minggu ini & kesimpulan',
      tbl(['Kode', 'Tugas', 'Kesimpulan'], dn.slice(0, 6).map(doneRow), 'Belum ada tugas selesai minggu ini.') +
        more(dn.length, 6, 'tugas selesai'),
    );
    S0(
      'Isu & kendala',
      tbl(
        ['Kode', 'Tugas & kondisi', 'Kendala', 'Dukungan dibutuhkan'],
        pb.slice(0, 6).map(probRow),
        'Tidak ada isu minggu ini.',
      ) + more(pb.length, 6, 'isu'),
    );
    S0(
      'Inisiatif tim minggu ini',
      tbl(
        ['Kode', 'Tugas', 'PIC', 'Status', 'Tenggat'],
        ini
          .slice(0, 10)
          .map(
            (t) =>
              `<tr><td class="nw">${esc(tcode(t))}</td><td>${esc(t.judul)}</td><td>${esc(uName(t.pic))}</td><td>${LSTN[t.status]}</td><td class="nw">${dmy(t.tenggat)}</td></tr>`,
          ),
        'Belum ada tugas inisiatif sendiri minggu ini.',
      ) + more(ini.length, 10, 'inisiatif'),
    );
    S0(
      'Rencana kerja minggu depan',
      `<p class="ssub">Tenggat atau mulai ${dmy(n1)} – ${dmy(n7)}</p>` +
        tbl(
          ['Kode', 'Tugas', 'PIC', 'Sumber', 'Tenggat', 'Status'],
          P.slice(0, 8).map(planRow),
          'Belum ada tugas terjadwal minggu depan.',
        ) +
        more(P.length, 8, 'tugas'),
    );
  }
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
    `<form id="lpF">${head('Laporan progres mingguan')}<p class="note">Maksimal 5 slide 16:9: ringkasan dan nilai, matriks progres, tugas selesai beserta kesimpulannya, isu dan kendala, serta rencana kerja minggu depan. Tekan Unduh PDF, lalu pilih "Simpan sebagai PDF" di jendela cetak.</p>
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
          '<p class="empty">Laporan mingguan tersedia untuk anggota yang memegang tugas.</p>';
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
function vTim(v) {
  v.dataset.v = 'tim';
  const td = today(),
    T = S.tasks.filter(inScope),
    DAYS = wdaysAhead(10),
    wt = (t) => (t.milestone || t.prioritas === 'tinggi' ? 2 : 1);
  const onDay = (t, d) =>
    t.status !== 'done' &&
    t.status !== 'review' &&
    (isLate(t) || ((t.mulai || t.tenggat) <= d && d <= (t.tenggat || t.mulai)));
  const R = workers()
    .map((u) => {
      const a = T.filter((t) => t.pic === u.id),
        act = a.filter((t) => t.status !== 'done');
      const st = Object.fromEntries(ST.map(([k]) => [k, act.filter((t) => t.status === k).length]));
      const grp = tops().map((g) => [g, act.filter((t) => topId(t.subgrup) === g.id).length]);
      const heat = DAYS.map((d) => a.filter((t) => onDay(t, d)).length);
      const wk = [3, 2, 1, 0].map((i) => {
        const e = addDays(td, -7 * i),
          s0 = addDays(e, -6);
        return a.filter(
          (t) =>
            t.status === 'done' && t.selesaiPada && t.selesaiPada.slice(0, 10) >= s0 && t.selesaiPada.slice(0, 10) <= e,
        ).length;
      });
      return {
        u,
        act,
        st,
        grp,
        heat,
        wk,
        I: initStat(u.id),
        poin: act.reduce((x, t) => x + wt(t), 0),
        lt: act.filter(isLate).length,
        d14: act.filter((t) => t.tenggat && t.tenggat >= td && t.tenggat <= addDays(td, 14)).length,
        P: perf(u.id),
      };
    })
    .sort((x, y) => y.poin - x.poin);
  const tot = R.reduce((a, r) => a + r.act.length, 0),
    noPic = T.filter((t) => t.status !== 'done' && !t.pic).length,
    over = R.filter((r) => r.st.run > 7 || Math.max(...r.heat) >= 7);
  const mxP = Math.max(1, ...R.map((r) => r.poin)),
    mxW = Math.max(1, ...R.flatMap((r) => r.wk));
  const ins = [];
  const top = R[0];
  if (top && tot && top.act.length / tot >= 0.35)
    ins.push(
      `<b>${esc(top.u.nama)}</b> memegang ${Math.round((top.act.length / tot) * 100)}% tugas aktif tim (${top.act.length} dari ${tot}). Pertimbangkan membagi tugas baru ke anggota lain.`,
    );
  R.forEach((r) => {
    const m = Math.max(...r.heat);
    if (m >= 7) {
      const d = DAYS[r.heat.indexOf(m)];
      ins.push(`<b>${esc(r.u.nama)}</b>: ${m} tugas berjalan bersamaan pada ${dmy(d)}.`);
    }
  });
  R.filter((r) => r.lt >= 2).forEach((r) =>
    ins.push(`<b>${esc(r.u.nama)}</b>: ${r.lt} tugas lewat tenggat. Cek apakah perlu dibantu atau dialihkan.`),
  );
  R.filter((r) => r.heat.every((x) => x === 0)).forEach((r) =>
    ins.push(`<b>${esc(r.u.nama)}</b> belum punya tugas aktif 2 minggu ke depan, bisa menerima tugas baru.`),
  );
  {
    const tI = R.filter((r) => r.I.acc > 0).sort((a, b) => b.I.acc - a.I.acc)[0];
    if (tI)
      ins.push(
        `<b>${esc(tI.u.nama)}</b>: ${tI.I.acc} tugas inisiatif sendiri selesai dan diterima dalam 90 hari, tertinggi di tim.`,
      );
  }
  if (noPic) ins.push(`${noPic} tugas aktif belum punya PIC.`);
  const hc = (n) => (n === 0 ? 'q0' : n <= 3 ? 'q1' : n <= 6 ? 'q2' : 'q3');
  const pc = (r) => {
    if (!canPerf(r.u.id)) return '<span class="note">—</span>';
    if (!r.P.cukup)
      return `<span class="note" title="Minimal 3 tugas jatuh tempo dalam 90 hari">Data belum cukup (${r.P.n})</span>`;
    return `<span class="rt ${scl(r.P.skor)}" title="Ketepatan ${r.P.k.tepat ?? '–'} · Mutu ${r.P.k.mutu ?? '–'} · Disiplin ${r.P.k.disiplin ?? '–'}">${r.P.skor}</span><span class="note pk">T ${r.P.k.tepat ?? '–'} · M ${r.P.k.mutu ?? '–'} · D ${r.P.k.disiplin ?? '–'}</span>`;
  };
  v.innerHTML = `<div class="row" style="justify-content:flex-end;margin-bottom:10px"><button class="btn y" type="button" data-lap>Laporan mingguan (PDF)</button></div><div class="kpis k4"><div class="kp"><span>Tugas aktif tim</span><b>${tot}</b></div><div class="kp"><span>Rata-rata per orang</span><b>${fmt1(R.length ? Math.round((tot / R.length) * 10) / 10 : 0)}</b></div><div class="kp${over.length ? ' alert' : ''}"><span>Di atas kapasitas (lebih dari 7 tugas)</span><b>${over.length}<small> / ${R.length}</small></b></div><div class="kp${noPic ? ' alert' : ''}"><span>Tugas tanpa PIC</span><b>${noPic}</b></div></div>
${
  ins.length
    ? `<div class="panel" style="margin:14px 0"><h2>Temuan</h2><ul class="howto">${ins
        .slice(0, 6)
        .map((x) => `<li>${x}</li>`)
        .join('')}</ul></div>`
    : ''
}
<div class="panel scroll" style="margin-bottom:14px"><h2>Beban dan kinerja per orang</h2><table class="wlt"><thead><tr><th>Anggota</th><th>Tugas aktif per status</th><th class="c" title="Prioritas tinggi dan milestone bernilai 2">Poin beban</th><th>Sebaran portofolio</th><th class="c">Lewat tenggat</th><th class="c" title="Tenggat dalam 14 hari ke depan">Tenggat ≤14 hari</th><th title="Jumlah tugas selesai per minggu, 4 minggu terakhir">Selesai 4 minggu</th><th title="Tugas yang dibuat dalam 90 hari: diberikan Manager/VP vs dibuat sendiri; diterima = inisiatif yang selesai dan diterima reviewer">Diberikan · inisiatif (90 hari)</th><th>Skor kinerja 90 hari</th>${can.msg() ? '<th></th>' : ''}</tr></thead><tbody>${R.map(
    (
      r,
    ) => `<tr class="rw" data-pic="${esc(r.u.id)}" tabindex="0"><td><b>${esc(r.u.nama)}</b><br><span class="note">${esc(r.u.jabatan || roleName(r.u.role))}</span></td>
<td style="min-width:170px"><span class="sbar">${seg(r.act)}</span><span class="note">${
      ST.filter(([k]) => k !== 'done' && r.st[k])
        .map(([k, l]) => r.st[k] + ' ' + l.toLowerCase())
        .join(' · ') || 'tidak ada'
    }</span>${r.st.run > 7 ? '<span class="note warnc">Lebih dari 7 tugas berjalan</span>' : ''}</td>
<td class="c"><span class="pbw"><span class="ab"><i class="load" style="width:${(r.poin / mxP) * 100}%"></i></span>${r.poin}</span></td>
<td style="min-width:120px"><span class="gbar">${r.grp
      .filter((x) => x[1])
      .map(([g, n]) => `<i style="flex:${n};background:${esc(g.warna)}" title="${esc(gLabel(g))}: ${n}"></i>`)
      .join('')}</span><span class="note">${
      r.grp
        .filter((x) => x[1])
        .map(([g, n]) => 'G' + esc(g.kode) + ' ' + n)
        .join(' · ') || '–'
    }</span></td>
<td class="c ${r.lt ? 'bad' : ''}">${r.lt}</td><td class="c">${r.d14}</td>
<td><span class="spk">${r.wk.map((n) => `<i style="height:${n ? Math.max(4, (n / mxW) * 26) : 2}px" title="${n} selesai"></i>`).join('')}</span></td>
<td style="min-width:150px">${r.I.tot ? `<span class="ibar"><i class="ia" style="flex:${r.I.asg}"></i><i class="io" style="flex:${r.I.own}"></i></span><span class="note">${r.I.asg} diberikan · <b class="ownc">${r.I.own} inisiatif</b> (${r.I.pct}%)<br>${r.I.acc} inisiatif selesai dan diterima</span>` : '<span class="note">–</span>'}</td><td>${pc(r)}</td>${can.msg() ? `<td>${can.assign() ? `<button class="btn sm" type="button" data-asgto="${esc(r.u.id)}">Beri tugas</button>` : ''}</td>` : ''}</tr>`,
  ).join('')}</tbody></table></div>
<div class="panel scroll" style="margin-bottom:14px"><h2>Peta beban 10 hari kerja ke depan</h2><p class="note" style="margin-bottom:8px">Jumlah tugas yang berjalan bersamaan per hari (tugas lewat tenggat dihitung setiap hari sampai selesai). Hijau 1–3, kuning 4–6, merah 7 atau lebih.</p><table class="hm"><thead><tr><th>Anggota</th>${DAYS.map((d) => `<th class="c">${HARI[new Date(d + 'T00:00:00Z').getUTCDay()].slice(0, 3)}<br>${d.slice(8)}/${d.slice(5, 7)}</th>`).join('')}</tr></thead><tbody>${R.map((r) => `<tr><td><b>${esc(r.u.nama)}</b></td>${r.heat.map((n, i) => `<td class="c"><span class="hc ${hc(n)}" title="${esc(r.u.nama)}, ${dmy(DAYS[i])}: ${n} tugas">${n || ''}</span></td>`).join('')}</tr>`).join('')}</tbody></table></div>
<details class="panel"><summary>Cara menghitung skor kinerja tugas</summary><ul class="howto"><li>Skor 1–20 per orang dari tugas yang ia pegang sebagai PIC dalam <b>90 hari terakhir</b>. Milestone dan prioritas tinggi berbobot 2.</li><li><b>Ketepatan waktu (50%)</b>: hasil diserahkan pada atau sebelum tenggat awal bernilai penuh, telat sampai ${TOL} hari bernilai setengah, lebih dari itu nol. Tugas yang lewat tenggat dan belum diserahkan ikut dihitung.</li><li><b>Mutu hasil (30%)</b>: hasil yang diterima reviewer tanpa revisi bernilai penuh, satu kali revisi setengah, dua kali atau lebih nol.</li><li><b>Disiplin (20%)</b>: porsi tugas aktif yang tidak lewat toleransi, tidak telat mulai, dan sudah diterima paling lambat 1 hari kerja setelah ditugaskan.</li><li>Skor baru muncul bila ada minimal 3 tugas yang dinilai. Perpanjangan tenggat tidak menaikkan skor karena yang dipakai tenggat awal. Memecah pekerjaan menjadi tugas kecil juga tidak menaikkan skor, karena yang dinilai porsi, bukan jumlah.</li><li><b>Inisiatif</b> tidak masuk ke skor, supaya orang tidak terdorong memecah pekerjaan menjadi banyak tugas kecil. Yang ditampilkan: jumlah tugas buatan sendiri dan berapa yang selesai serta diterima reviewer dalam 90 hari.</li><li><b>Siapa yang melihat:</b> Manager, Admin & Sekretaris, dan VP melihat skor dan laporan mingguan semua orang; anggota tim hanya miliknya sendiri.</li><li>Skor ini indikator disiplin eksekusi tugas di dashboard, <b>bukan pengganti penilaian kinerja formal</b>. Ia tidak menangkap kualitas pekerjaan yang tidak tercatat sebagai tugas.</li></ul></details>`;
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
