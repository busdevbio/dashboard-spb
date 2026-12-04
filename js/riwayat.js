// Riwayat pekerjaan.
// Classic script: berbagi lingkup global dengan core.js, db.js, dan file js/ lain.
const RW = { q: '' };
// tepat waktu = ditutup pada atau sebelum deadline awal (spec §6)
const tepatW = (t) => !base(t) || tglTutup(t) <= base(t);
// Riwayat = semua tugas yang sudah ditutup (Selesai & Tidak dapat; sudah oke maupun menunggu review)
function histList(noRng) {
  const R = RNG.riwayat,
    q = RW.q.trim().toLowerCase();
  rngInit(R, false);
  return semuaT()
    .filter(
      (t) =>
        !isOpen(t) &&
        inScope(t) &&
        // saringan yang sama dengan tab Activity: anggota hanya activity-nya sendiri, selain itu tim asal PIC
        (aktSendiri() ? t.pic === me.id : tTim(t, timSaring('act'))) &&
        (noRng || dalamRng(t, R)) &&
        (!q ||
          [tcode(t), t.judul, t.catatanTutup, t.catatan, uName(t.pic), gById(t.subgrup)?.nama]
            .join(' ')
            .toLowerCase()
            .includes(q)),
    )
    .sort((a, b) => (b.ditutupPada || '').localeCompare(a.ditutupPada || ''));
}
// kode target tugas (kolom Target di Riwayat), "–" bila di luar target
const tgKode = (t) => {
  const x = t.target && tgById(t.target);
  return x
    ? `<span class="code" title="${esc(x.sasaran)}">${esc(kodeTarget(x))}</span>`
    : '<span class="note">–</span>';
};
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
    v.innerHTML = `<div class="bar"><input id="rq" type="search" placeholder="Cari kode, judul, catatan, PIC…" aria-label="Cari riwayat"><span class="fi rtim" id="rtim"></span><button class="btn g" type="button" id="rcopy">Salin ringkasan</button><button class="btn y" type="button" id="rlap">Laporan mingguan (PDF)</button></div><div class="bar" id="rrng"></div><div id="rbody"></div>`;
    let qT;
    $('rq').value = RW.q;
    $('rq').oninput = (e) => {
      clearTimeout(qT);
      qT = setTimeout(() => {
        RW.q = e.target.value;
        drawHist();
      }, 150);
    };
    $('rtim').onclick = (e) => {
      const b = e.target.closest('[data-tim]');
      if (!b) return;
      setTimSaring('act', b.dataset.tim);
      drawHist();
    };
    rngWire($('rrng'), RNG.riwayat, false, drawHist);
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
      const rv = e.target.closest('[data-rv]');
      if (rv) {
        openReview(rv.closest('[data-id]').dataset.id, rv.dataset.rv);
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
  drawHist();
}
function drawHist() {
  const tk = aktSendiri() ? '' : segTim('act', timSaring('act'));
  $('rtim').innerHTML = tk;
  $('rtim').hidden = !tk;
  const L = histList(),
    td = today(),
    ot = L.filter(tepatW).length,
    nS = L.filter((t) => t.hasilTutup !== 'tidak_bisa').length,
    nM = L.filter((t) => t.review === 'menunggu').length;
  $('rrng').innerHTML = rngBar(RNG.riwayat, true);
  // grafik 12 minggu (mengikuti saringan tim, cari, dan portofolio; rentang tidak berlaku)
  const A = histList(true),
    W = [];
  for (let i = 11; i >= 0; i--) {
    const e = addDays(td, -7 * i),
      s0 = addDays(e, -6),
      a = A.filter((t) => {
        const d = tglTutup(t);
        return d >= s0 && d <= e;
      });
    W.push({ s0, e, on: a.filter(tepatW).length, late: a.filter((t) => !tepatW(t)).length });
  }
  const mx = Math.max(1, ...W.map((w) => w.on + w.late)),
    H = 120,
    sc = (n) => (n / mx) * H;
  const chart = `<div class="hchart" id="rchart"><div class="hleg"><span><i class="ok"></i>Tepat waktu</span><span><i class="lt"></i>Terlambat dari deadline awal</span></div><div class="hplot" style="height:${H + 24}px"><div class="hgrid" style="bottom:${24 + H}px"><span>${mx}</span></div><div class="hgrid" style="bottom:${24 + H / 2}px"><span>${Math.round((mx / 2) * 10) / 10}</span></div>${W.map((w) => `<div class="hcol" data-tip="${esc('<b>' + dmy(w.s0) + '–' + dmy(w.e) + '</b><br>' + w.on + ' tepat waktu · ' + w.late + ' terlambat')}"><div class="hst">${w.late ? `<i class="lt" style="height:${sc(w.late)}px"></i>` : ''}${w.on ? `<i class="ok" style="height:${sc(w.on)}px"></i>` : ''}</div><span class="hx">${w.s0.slice(8)}/${w.s0.slice(5, 7)}</span></div>`).join('')}</div><div class="htip" id="rtip" hidden></div><p class="note">Activity ditutup per minggu, 12 minggu terakhir. Tepat waktu = ditutup pada atau sebelum deadline awal.</p></div>`;
  const row = (t) => {
    const lk = t.tautanTutup || t.tautan;
    return `<tr class="rw" data-id="${esc(t.id)}" tabindex="0"><td class="nw code tk1">${esc(tcode(t))}</td><td class="tk2"><b>${esc(t.judul)}</b>${tepatW(t) ? '' : `<br><span class="note warnc">terlambat ${dd(base(t), tglTutup(t))} hari dari deadline awal</span>`}</td><td class="nw ${t.target && tgById(t.target) ? 'tk3' : 'tkx'}">${tgKode(t)}</td><td class="tk3">${esc(uName(t.pic))}</td><td class="nw tk3">${dmy(tglTutup(t))}</td><td class="nw tk3"><span class="hl ${esc(t.hasilTutup)}">${hasilName(t.hasilTutup)}</span></td><td class="kes tk4">${esc(t.catatanTutup || '–')}</td><td class="nw ${linkOk(lk) ? 'tk3' : 'tkx'}">${linkOk(lk) ? `<a href="${esc(lk)}" target="_blank" rel="noopener">↗ Link</a>` : '–'}</td><td class="nw tk3">${t.review === 'ok' ? esc(uName(t.reviewOleh)) : `<span class="warnc">Menunggu review</span>${can.review() ? ' <button type="button" class="cb ok" data-rv="ok" title="Terima">✓</button><button type="button" class="cb" data-rv="back" title="Kembalikan">↩</button>' : ''}`}</td></tr>`;
  };
  $('rbody').innerHTML =
    `<div class="kpis k4" style="margin-bottom:14px"><div class="kp"><span>Activity ditutup</span><b>${L.length}</b><small class="note">${nS} selesai · ${L.length - nS} tidak dapat diselesaikan</small></div><div class="kp"><span>Tepat waktu</span><b>${L.length ? Math.round((ot / L.length) * 100) : 0}<small>%</small></b><small class="note">${ot} dari ${L.length}</small></div><div class="kp"><span>Menunggu review</span><b>${nM}</b></div><div class="kp"><span>Untuk target</span><b>${L.filter((t) => t.target).length}</b><small class="note">${L.filter((t) => !t.target).length} di luar target</small></div></div>
<div class="panel" style="margin-bottom:14px"><h2>Tren penyelesaian</h2>${chart}</div>
<div class="panel scroll" style="padding:0"><table class="tbum"><thead><tr><th>Kode</th><th>Judul</th><th>Target</th><th>PIC</th><th>Ditutup</th><th>Hasil</th><th>Catatan</th><th>Link</th><th>Direview oleh</th></tr></thead><tbody>${L.map(row).join('') || '<tr><td colspan="9" class="empty">Tidak ada activity ditutup pada saringan ini.</td></tr>'}</tbody></table></div>`;
}
async function copyHist() {
  const L = histList();
  let s =
    'Riwayat pekerjaan Bidang SPB Bio per ' +
    dmy(today()) +
    (aktSendiri() ? ' — activity ' + me.nama : timSaring('act') ? ' — tim ' + timName(timSaring('act')) : '') +
    (RW.q ? ' — pencarian "' + RW.q + '"' : '') +
    '\n';
  [...new Set(L.map((t) => tglTutup(t).slice(0, 7)))].forEach((m) => {
    const a = L.filter((t) => tglTutup(t).startsWith(m));
    s +=
      '\n' +
      BLNF[+m.slice(5) - 1] +
      ' ' +
      m.slice(0, 4) +
      ' (' +
      a.length +
      ' ditutup, ' +
      Math.round((a.filter(tepatW).length / a.length) * 100) +
      '% tepat waktu)\n';
    a.forEach((t) => {
      s +=
        '- ' +
        dmy(tglTutup(t)) +
        ' [' +
        tcode(t) +
        '] ' +
        t.judul +
        ' — ' +
        uName(t.pic) +
        ' · ' +
        hasilName(t.hasilTutup) +
        (t.review === 'menunggu' ? ' (menunggu review)' : '') +
        (t.catatanTutup ? ' · ' + t.catatanTutup : '') +
        '\n';
    });
  });
  if (!L.length) s += '\nTidak ada activity ditutup pada saringan ini.\n';
  try {
    await navigator.clipboard.writeText(tr(s));
    toast('Ringkasan riwayat tersalin.');
  } catch (e) {
    modal(`${head('Salin ringkasan')}<textarea readonly style="min-height:240px">${esc(s)}</textarea>`);
  }
}
