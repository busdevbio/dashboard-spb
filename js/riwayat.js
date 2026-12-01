// Riwayat pekerjaan.
// Classic script: berbagi lingkup global dengan core.js, db.js, dan file js/ lain.
const RW = { q: '', pic: '', per: '90', open: null, showB: false };
const subDay = (t) => (t.diajukanPada || t.selesaiPada || '').slice(0, 10);
const onTime = (t) => !base(t) || subDay(t) <= base(t);
function histList() {
  const td = today(),
    from = RW.per === 'all' ? '' : addDays(td, -+RW.per),
    q = RW.q.trim().toLowerCase();
  return S.tasks
    .filter(
      (t) =>
        t.status === 'done' &&
        t.selesaiPada &&
        inScope(t) &&
        (!RW.pic || t.pic === RW.pic) &&
        (!from || t.selesaiPada.slice(0, 10) >= from) &&
        (!q ||
          [
            t.judul,
            t.hasil,
            t.terkait,
            t.catatan,
            uName(t.pic),
            tcode(t),
            gById(t.subgrup)?.nama,
            (t.tags || []).join(' '),
          ]
            .join(' ')
            .toLowerCase()
            .includes(q)),
    )
    .sort((a, b) => b.selesaiPada.localeCompare(a.selesaiPada));
}
const BLNF = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];
function vRiwayat(v) {
  const first = v.dataset.v !== 'riwayat';
  v.dataset.v = 'riwayat';
  if (first) {
    v.innerHTML = `<div class="bar"><input id="rq" type="search" placeholder="Cari judul, hasil, #tag, mitra, PIC…" aria-label="Cari riwayat"><select id="rpic" aria-label="Saring PIC"></select><select id="rper" aria-label="Periode"><option value="30">30 hari terakhir</option><option value="90">3 bulan terakhir</option><option value="365">12 bulan terakhir</option><option value="all">Semua</option></select><button class="btn g" type="button" id="rcopy">Salin ringkasan</button><button class="btn y" type="button" id="rlap">Laporan mingguan (PDF)</button></div><div id="rbody"></div>`;
    let qT;
    $('rq').value = RW.q;
    $('rq').oninput = (e) => {
      clearTimeout(qT);
      qT = setTimeout(() => {
        RW.q = e.target.value;
        drawHist();
      }, 150);
    };
    $('rpic').onchange = (e) => {
      RW.pic = e.target.value;
      drawHist();
    };
    $('rper').onchange = (e) => {
      RW.per = e.target.value;
      drawHist();
    };
    $('rcopy').onclick = copyHist;
    $('rlap').onclick = openLap;
    $('rbody').onkeydown = (e) => {
      const c = e.target.closest('[data-id]');
      if (c && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        openTask(c.dataset.id);
      }
    };
    $('rbody').onclick = (e) => {
      const tg = e.target.closest('[data-tag]');
      if (tg) {
        RW.q = tg.dataset.tag;
        $('rq').value = RW.q;
        drawHist();
        return;
      }
      const c = e.target.closest('[data-id]');
      if (c && !e.target.closest('a')) openTask(c.dataset.id);
    };
    $('rbody').addEventListener('pointerover', (e) => {
      const b = e.target.closest('[data-tip]'),
        tip = $('rtip');
      if (!tip) return;
      if (!b) {
        tip.hidden = true;
        return;
      }
      tip.innerHTML = b.dataset.tip;
      tip.hidden = false;
      const r = b.getBoundingClientRect(),
        c = $('rchart').getBoundingClientRect();
      tip.style.left = Math.min(c.width - 180, Math.max(0, r.left - c.left - 60)) + 'px';
    });
    $('rbody').addEventListener(
      'pointerleave',
      () => {
        const tip = $('rtip');
        if (tip) tip.hidden = true;
      },
      true,
    );
  }
  $('rpic').innerHTML = userOpts(RW.pic, 'Semua anggota');
  $('rper').value = RW.per;
  drawHist();
}
function drawHist() {
  const L = histList(),
    td = today(),
    ot = L.filter(onTime).length,
    ms = L.filter((t) => t.milestone).length;
  // grafik 12 minggu (mengikuti saringan PIC, cari, dan grup; periode tidak berlaku)
  const per0 = RW.per;
  RW.per = 'all';
  const A = histList();
  RW.per = per0;
  const W = [];
  for (let i = 11; i >= 0; i--) {
    const e = addDays(td, -7 * i),
      s0 = addDays(e, -6),
      a = A.filter((t) => {
        const d = t.selesaiPada.slice(0, 10);
        return d >= s0 && d <= e;
      });
    W.push({ s0, e, on: a.filter(onTime).length, late: a.filter((t) => !onTime(t)).length });
  }
  const mx = Math.max(1, ...W.map((w) => w.on + w.late)),
    H = 120,
    sc = (n) => (n / mx) * H;
  const chart = `<div class="hchart" id="rchart"><div class="hleg"><span><i class="ok"></i>Tepat waktu</span><span><i class="lt"></i>Terlambat dari tenggat awal</span></div><div class="hplot" style="height:${H + 24}px"><div class="hgrid" style="bottom:${24 + H}px"><span>${mx}</span></div><div class="hgrid" style="bottom:${24 + H / 2}px"><span>${Math.round((mx / 2) * 10) / 10}</span></div>${W.map((w) => `<div class="hcol" data-tip="${esc('<b>' + dmy(w.s0) + '–' + dmy(w.e) + '</b><br>' + w.on + ' tepat waktu · ' + w.late + ' terlambat')}"><div class="hst">${w.late ? `<i class="lt" style="height:${sc(w.late)}px"></i>` : ''}${w.on ? `<i class="ok" style="height:${sc(w.on)}px"></i>` : ''}</div><span class="hx">${w.s0.slice(8)}/${w.s0.slice(5, 7)}</span></div>`).join('')}</div><div class="htip" id="rtip" hidden></div><p class="note">Tugas selesai per minggu, 12 minggu terakhir. Arahkan kursor ke batang untuk angka.</p></div>`;
  const months = [...new Set(L.map((t) => t.selesaiPada.slice(0, 7)))];
  const item = (t) => {
    const sd = subDay(t),
      late = base(t) && sd > base(t) ? dd(base(t), sd) : 0,
      lk = /^https:\/\//i.test(t.hasil || '')
        ? `<a href="${esc(t.hasil)}" target="_blank" rel="noopener">${esc(t.hasil)}</a>`
        : esc(t.hasil || '-');
    return `<li class="hit" data-id="${esc(t.id)}" tabindex="0"><time>${dmy(t.selesaiPada.slice(0, 10))}</time><div><b><span class="code">${esc(tcode(t))}</span> ${esc(t.judul)}</b>${t.milestone ? ' <span class="pri">Milestone</span>' : ''}<span class="note">${esc(uName(t.pic))} · ${isAsg(t) ? 'diberikan ' + esc(uName(t.ditugaskanOleh)) : '<b class="ownc">inisiatif sendiri</b>'} · ${esc(gById(t.subgrup)?.nama || '')} · ${late ? `<span class="warnc">telat ${late} hari dari tenggat awal</span>` : 'tepat waktu'}</span><span class="hres">${esc(t.kesimpulan || t.hasil || '-')}</span><span class="hres note">${/^https:\/\//i.test(t.tautan || '') ? `Bukti: <a href="${esc(t.tautan)}" target="_blank" rel="noopener">buka tautan</a>` : '<span class="warnc">Tautan bukti belum diisi</span>'}${t.autoTerima ? ' · diterima otomatis' : ''}</span>${
      (t.tags || []).length
        ? `<span class="ct">${t.tags
            .slice(0, 5)
            .map((x) => `<button type="button" class="tgc" data-tag="${esc(x)}">${esc(x)}</button>`)
            .join('')}</span>`
        : ''
    }</div></li>`;
  };
  const mH = months
    .map((m, i) => {
      const a = L.filter((t) => t.selesaiPada.startsWith(m)),
        o = a.filter(onTime).length,
        mm = a.filter((t) => t.milestone).length;
      return `<details class="panel hmon" ${i === 0 || RW.q ? 'open' : ''}><summary><b>${BLNF[+m.slice(5) - 1]} ${m.slice(0, 4)}</b><span class="note">${a.length} selesai · ${Math.round((o / a.length) * 100)}% tepat waktu${mm ? ' · ' + mm + ' milestone' : ''}</span></summary><ul class="hlist">${a.map(item).join('')}</ul></details>`;
    })
    .join('');
  $('rbody').innerHTML =
    `<div class="kpis k4" style="margin-bottom:14px"><div class="kp"><span>Tugas selesai</span><b>${L.length}</b></div><div class="kp"><span>Tepat waktu</span><b>${L.length ? Math.round((ot / L.length) * 100) : 0}<small>%</small></b><small class="note">${ot} dari ${L.length}</small></div><div class="kp"><span>Milestone tercapai</span><b>${ms}</b></div><div class="kp"><span>Rata-rata per minggu</span><b>${fmt1(Math.round((W.reduce((a, w) => a + w.on + w.late, 0) / 12) * 10) / 10)}</b><small class="note">12 minggu terakhir</small></div></div>
<div class="panel" style="margin-bottom:14px"><h2>Tren penyelesaian</h2>${chart}</div>
${mH || `<p class="empty">Tidak ada tugas selesai pada saringan ini.</p>`}${(() => {
      const from = RW.per === 'all' ? '' : addDays(td, -+RW.per),
        q = RW.q.trim().toLowerCase(),
        B = (S.batal || []).filter(
          (t) =>
            inScope(t) &&
            (!RW.pic || t.pic === RW.pic) &&
            (!from || t.batalPada.slice(0, 10) >= from) &&
            (!q ||
              [t.judul, t.batalAlasan, uName(t.pic), tcode(t), (t.tags || []).join(' ')]
                .join(' ')
                .toLowerCase()
                .includes(q)),
        );
      return B.length
        ? `<details class="panel hmon" ${RW.showB ? 'open' : ''}><summary><b>Dibatalkan</b><span class="note">${B.length} tugas · tidak dihitung dalam skor</span></summary><ul class="hlist">${B.map((t) => `<li class="hit"><time>${dmy(t.batalPada.slice(0, 10))}</time><div><b><span class="code">${esc(tcode(t))}</span> ${esc(t.judul)}</b><span class="note">PIC ${esc(uName(t.pic))}${t.ditugaskanOleh ? ' · diberikan ' + esc(uName(t.ditugaskanOleh)) : ''} · dibatalkan ${esc(uName(t.batalOleh))} saat ${esc(stName(t.batalStatus).toLowerCase())}</span><span class="hres">Alasan: ${esc(t.batalAlasan)}</span></div></li>`).join('')}</ul></details>`
        : '';
    })()}`;
  RW.showB = false;
}
async function copyHist() {
  const L = histList();
  let s = 'Riwayat pekerjaan Bidang SPB Bio per ' + dmy(today()) + (RW.q ? ' — pencarian "' + RW.q + '"' : '') + '\n';
  [...new Set(L.map((t) => t.selesaiPada.slice(0, 7)))].forEach((m) => {
    const a = L.filter((t) => t.selesaiPada.startsWith(m));
    s +=
      '\n' +
      BLNF[+m.slice(5) - 1] +
      ' ' +
      m.slice(0, 4) +
      ' (' +
      a.length +
      ' selesai, ' +
      Math.round((a.filter(onTime).length / a.length) * 100) +
      '% tepat waktu)\n';
    a.forEach((t) => {
      s +=
        '- ' +
        dmy(t.selesaiPada.slice(0, 10)) +
        ' [' +
        tcode(t) +
        '] ' +
        t.judul +
        ' — ' +
        uName(t.pic) +
        (t.hasil ? ' · hasil: ' + t.hasil : '') +
        '\n';
    });
  });
  if (!L.length) s += '\nTidak ada tugas selesai pada saringan ini.\n';
  try {
    await navigator.clipboard.writeText(tr(s));
    toast('Ringkasan riwayat tersalin.');
  } catch (e) {
    modal(`${head('Salin ringkasan')}<textarea readonly style="min-height:240px">${esc(s)}</textarea>`);
  }
}
