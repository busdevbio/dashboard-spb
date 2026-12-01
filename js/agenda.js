// Agenda: kalender tim, pengingat, layanan ruangan & konsumsi.
// Classic script: berbagi lingkup global dengan core.js, db.js, dan file js/ lain.
// ---- agenda, pengingat, layanan ruangan & konsumsi ----
const aById = (id) => (S.agenda || []).find((a) => a.id === id);
const isLay = () => !!me && layananUsers().some((u) => u.id === me.id);
const agMine = (a) => a.oleh === me.id || (a.peserta || []).includes(me.id);
const LSTAT = { diajukan: 'Diajukan', diproses: 'Sedang diproses', siap: 'Siap', ditolak: 'Tidak tersedia' };
const laySum = (a) =>
  [
    a.ruang && a.ruang.minta ? 'ruangan (' + (a.ruang.nama || '-') + ')' : '',
    a.konsumsi && a.konsumsi.minta
      ? 'konsumsi ' +
        a.konsumsi.jumlah +
        ' porsi (' +
        (a.konsumsi.jenis || '-') +
        ')' +
        (a.konsumsi.catatan ? ', ' + a.konsumsi.catatan : '')
      : '',
  ]
    .filter(Boolean)
    .join(' dan ');
const jadwal = (a) =>
  HARI[new Date(a.tanggal + 'T00:00:00Z').getUTCDay()] +
  ', ' +
  dmy(a.tanggal) +
  ' · ' +
  a.jam +
  (a.selesai ? '–' + a.selesai : '') +
  ' WIB';
const BENTUK = { offline: 'Offline', online: 'Online', hybrid: 'Hybrid' };
const daring = (a) => a.bentuk === 'online' || a.bentuk === 'hybrid',
  luring = (a) => a.bentuk !== 'online';
const rById = (id) => (S.ruangan || []).find((r) => r.id === id);
const ruangOf = (a) => (a.ruangan || []).map(rById).filter(Boolean);
const tempatOf = (a) => {
  const p = [];
  if (luring(a)) {
    const rn = ruangOf(a);
    p.push(
      rn.length
        ? rn.map((r) => r.nama + ' (Lt ' + r.lantai + ')').join(', ')
        : a.lokasi !== 'luar' && a.ruang && a.ruang.minta
          ? 'Ruangan menunggu konfirmasi'
          : a.tempat || '-',
    );
  }
  if (daring(a)) p.push('Daring');
  return p.join(' + ');
};
const endOf = (z) => z.selesai || String(Math.min(23, +z.jam.slice(0, 2) + 1)).padStart(2, '0') + z.jam.slice(2);
const bentrok = (a, rid) =>
  (S.agenda || []).filter(
    (x) =>
      x.id !== a.id &&
      !x.batal &&
      x.tanggal === a.tanggal &&
      (x.ruangan || []).includes(rid) &&
      x.jam < endOf(a) &&
      a.jam < endOf(x),
  );
const layRows = (a) => {
  const ps = a.peserta || [],
    k = a.konsumsi && a.konsumsi.minta ? a.konsumsi : null;
  return [
    ['Jadwal', jadwal(a)],
    ['Bentuk', BENTUK[a.bentuk] || 'Offline'],
    ['Mitra', a.mitra || ''],
    ['Lokasi', luring(a) && a.lokasi === 'luar' ? a.tempat || '-' : ''],
    ['Kebutuhan ruangan', a.ruang && a.ruang.minta ? a.ruang.nama || 'Belum disebut, pilih saat konfirmasi' : ''],
    ['Tempat', (a.ruang && a.ruang.minta) || a.lokasi === 'luar' || !luring(a) ? '' : a.tempat || ''],
    ['Konsumsi', k ? k.jumlah + ' porsi (' + (k.jenis || '-') + ')' : ''],
    ['Catatan konsumsi', (k && k.catatan) || ''],
    [
      'Yang hadir dari tim',
      ps.length + ' orang' + (ps.length && ps.length <= 6 ? ': ' + ps.map(uName).join(', ') : ''),
    ],
  ];
};
function agMsgs(P) {
  const td = today(),
    tm = addDays(td, 1);
  (S.agenda || []).forEach((a) => {
    if (a.batal) return;
    if (agMine(a) && (a.tanggal === td || a.tanggal === tm))
      P({
        id: 'rem:' + a.id + ':' + a.tanggal,
        p: a.tanggal === td ? 1 : 2,
        tag: 'Pengingat · ' + (a.tanggal === td ? 'hari ini' : 'besok') + ' ' + a.jam,
        judul: a.judul,
        rows: [
          ['Jadwal', jadwal(a)],
          ['Tempat', tempatOf(a)],
          ['Mitra', a.mitra || ''],
          ['Keterangan admin', a.layanan === 'siap' ? a.layananCatatan : ''],
        ],
        c: 'mid',
        sg: '',
        d: a.tanggal,
        teks: `${a.judul}, ${dmy(a.tanggal)} pukul ${a.jam}${a.selesai ? '–' + a.selesai : ''} di ${tempatOf(a)}.`,
        act: [
          ...(daring(a) && a.tautan ? [['olink', a.id, 'Buka tautan rapat']] : []),
          ['agenda', a.id, 'Lihat agenda'],
        ],
      });
    if (isLay() && (a.layanan === 'diajukan' || a.layanan === 'diproses')) {
      const ac =
        a.layanan === 'diajukan'
          ? [
              ['lproc', a.id, 'Proses'],
              ['lsiap', a.id, 'Tandai siap'],
              ['ltolak', a.id, 'Tidak tersedia'],
            ]
          : [
              ['lsiap', a.id, 'Tandai siap'],
              ['ltolak', a.id, 'Tidak tersedia'],
            ];
      P({
        id:
          'lay:' + a.id + ':' + a.layanan + (a.layanan === 'diajukan' && a.layananOleh ? ':u' + a.tanggal + a.jam : ''),
        p: a.layanan === 'diajukan' ? 0 : 1,
        tag:
          a.layanan === 'diajukan'
            ? a.layananOleh
              ? 'Permintaan ruangan & konsumsi diubah'
              : 'Permintaan ruangan & konsumsi'
            : 'Permintaan ruangan & konsumsi · ' + LSTAT[a.layanan],
        by: 'Diajukan oleh ' + uName(a.oleh),
        judul: a.judul,
        rows: layRows(a),
        c: 'mid',
        sg: '',
        d: a.tanggal,
        teks: `${uName(a.oleh)} meminta ${laySum(a)} untuk "${a.judul}", ${dmy(a.tanggal)} pukul ${a.jam}${a.selesai ? '–' + a.selesai : ''}, ${(a.peserta || []).length} orang tim hadir.`,
        act: ac,
      });
    }
    if (
      a.oleh === me.id &&
      a.layananOleh &&
      a.layananOleh !== me.id &&
      a.layananPada &&
      Date.now() - new Date(a.layananPada).getTime() < 7 * 864e5 &&
      ['diproses', 'siap', 'ditolak'].includes(a.layanan)
    )
      P({
        id: 'layd:' + a.id + ':' + a.layanan,
        p: a.layanan === 'ditolak' ? 1 : 2,
        tag: 'Ruangan & konsumsi: ' + LSTAT[a.layanan],
        c: a.layanan === 'ditolak' ? 'lo' : 'info',
        sg: '',
        d: a.tanggal,
        teks: `${a.judul} (${dmy(a.tanggal)}): ${LSTAT[a.layanan].toLowerCase()} oleh ${uName(a.layananOleh)}.${a.layananCatatan ? ' ' + a.layananCatatan : ''}`,
        act: [['agenda', a.id, 'Lihat agenda']],
      });
  });
}
function setLay(id, st) {
  const a = aById(id);
  if (!a || !isLay()) return;
  const go2 = (note) => {
    a.layanan = st;
    a.layananOleh = me.id;
    a.layananPada = new Date().toISOString();
    if (note != null) a.layananCatatan = note;
    commit('menandai ruangan & konsumsi ' + LSTAT[st].toLowerCase(), a.judul);
    toast('Status layanan diperbarui. Pemohon mendapat pemberitahuan.');
  };
  if (st === 'diproses') {
    go2(null);
    return;
  }
  if (st === 'siap') {
    laySiap(a, go2);
    return;
  }
  modal(
    `<form id="lF">${head(st === 'siap' ? 'Ruangan & konsumsi siap' : 'Tidak tersedia')}<p class="note">${esc(a.judul)} · ${dmy(a.tanggal)} ${esc(a.jam)} · ${esc(laySum(a))}</p><label for="lN">${st === 'siap' ? 'Keterangan (ruang, jumlah porsi, vendor)' : 'Alasan dan alternatif'}<input id="lN" maxlength="200" required value="${st === 'siap' ? esc((a.ruang && a.ruang.minta ? a.ruang.nama : '') + (a.konsumsi && a.konsumsi.minta ? ', ' + a.konsumsi.jenis + ' ' + a.konsumsi.jumlah + ' porsi' : '')) : ''}"></label><div class="row act"><button class="btn" type="submit">Simpan</button><button class="btn g" type="button" data-close>Batal</button></div></form>`,
    (b) => {
      b.querySelector('#lF').onsubmit = (e) => {
        e.preventDefault();
        const n = b.querySelector('#lN').value.trim();
        if (!n) return;
        closeM();
        go2(n);
      };
    },
  );
}
function laySiap(a, done) {
  const mR = !!(a.ruang && a.ruang.minta),
    k = a.konsumsi && a.konsumsi.minta ? a.konsumsi : null,
    np = (a.peserta || []).length,
    cur = a.ruangan || [];
  const R = (S.ruangan || []).filter((r) => r.aktif || cur.includes(r.id)),
    LT = [...new Set(R.map((r) => r.lantai))],
    lt0 = (rById(cur[0]) || {}).lantai || LT[0];
  const opt = (r) => {
    const b = bentrok(a, r.id);
    return `<label class="rck${b.length ? ' bent' : ''}"><input type="checkbox" class="lR" value="${esc(r.id)}" data-n="${esc(r.nama + ' (Lt ' + r.lantai + ')')}" ${cur.includes(r.id) ? 'checked' : ''}><span><b>${esc(r.nama)} (${r.kapasitas} orang)</b><small>${esc(r.area || 'Lantai ' + r.lantai)}</small>${b.length ? `<small class="bad">Terpakai ${b.map((x) => esc(x.jam + '–' + endOf(x) + ' ' + x.judul)).join('; ')}</small>` : ''}</span></label>`;
  };
  modal(
    `<form id="lF">${head('Ruangan & konsumsi siap')}<div class="agbox"><dl class="mrows"><div><dt>Agenda</dt><dd><b>${esc(a.judul)}</b></dd></div><div><dt>Jadwal</dt><dd>${esc(jadwal(a))}</dd></div><div><dt>Pemohon</dt><dd>${esc(uName(a.oleh))}</dd></div><div><dt>Yang hadir dari tim</dt><dd>${np} orang</dd></div>${mR && a.ruang.nama ? `<div><dt>Kebutuhan ruangan</dt><dd>${esc(a.ruang.nama)}</dd></div>` : ''}</dl></div>
${
  mR
    ? `<fieldset class="steps"><legend>Pilih ruangan (boleh lebih dari satu)</legend><div class="seg ltab" role="group" aria-label="Lantai">${LT.map((l) => `<button type="button" data-lt="${l}" aria-pressed="${l === lt0}">Lantai ${l}<span class="nb2" data-ltn="${l}"></span></button>`).join('')}</div>${LT.map(
        (l) =>
          `<div class="rgrid" data-ltg="${l}" ${l === lt0 ? '' : 'hidden'}>${R.filter((r) => r.lantai === l)
            .map(opt)
            .join('')}</div>`,
      ).join('')}<p class="note" id="lSel"></p></fieldset>`
    : ''
}
${k ? `<fieldset class="steps"><legend>Konsumsi</legend><p style="margin:2px 0 6px"><b>${k.jumlah} porsi (${esc(k.jenis || '-')})</b>${k.catatan ? ' · ' + esc(k.catatan) : ''}</p><label class="ck"><input type="checkbox" id="lK" ${k.siap ? 'checked' : ''}> Konsumsi sudah dikonfirmasi</label><label for="lV">Vendor atau keterangan konsumsi (opsional)<input id="lV" maxlength="120" placeholder="mis. katering kantor, diantar 12.00"></label></fieldset>` : ''}
<label for="lN">Keterangan untuk pemohon (opsional)<input id="lN" maxlength="160" placeholder="mis. kunci ruangan di resepsionis Lt 8"></label>
<p class="note bad" id="lE"></p><div class="row act"><button class="btn" type="submit">Tandai siap</button><button class="btn g" type="button" data-close>Batal</button></div></form>`,
    (b) => {
      const upd = () => {
        const ch = [...b.querySelectorAll('.lR:checked')];
        LT.forEach((l) => {
          const n = ch.filter((x) => x.closest('[data-ltg]').dataset.ltg == String(l)).length,
            e = b.querySelector(`[data-ltn="${l}"]`);
          if (e) {
            e.textContent = n || '';
            e.className = 'nb2' + (n ? ' on' : '');
          }
        });
        const s2 = b.querySelector('#lSel');
        if (s2)
          s2.textContent = ch.length
            ? 'Dipilih: ' + ch.map((x) => x.dataset.n).join(', ')
            : 'Belum ada ruangan dipilih.';
      };
      upd();
      b.querySelectorAll('.lR').forEach((x) => (x.onchange = upd));
      b.querySelectorAll('[data-lt]').forEach(
        (x) =>
          (x.onclick = () => {
            b.querySelectorAll('[data-lt]').forEach((y) => y.setAttribute('aria-pressed', y === x));
            b.querySelectorAll('[data-ltg]').forEach((g) => {
              g.hidden = g.dataset.ltg !== x.dataset.lt;
            });
          }),
      );
      b.querySelector('#lF').onsubmit = (e) => {
        e.preventDefault();
        const E = b.querySelector('#lE'),
          ids = [...b.querySelectorAll('.lR:checked')].map((x) => x.value);
        if (mR && !ids.length) {
          E.textContent = 'Pilih minimal satu ruangan.';
          return;
        }
        if (k && !b.querySelector('#lK').checked) {
          E.textContent = 'Centang konfirmasi konsumsi, atau pilih Tidak tersedia bila konsumsi tidak bisa disediakan.';
          return;
        }
        const vd = k ? b.querySelector('#lV').value.trim() : '',
          nt = b.querySelector('#lN').value.trim();
        if (mR) a.ruangan = ids;
        if (k) a.konsumsi.siap = true;
        closeM();
        done([vd ? 'Konsumsi: ' + vd : '', nt].filter(Boolean).join('. '));
      };
    },
  );
}
function viewAgenda(id) {
  const a = aById(id);
  if (!a) return;
  const ps = a.peserta || [],
    rn = ruangOf(a),
    k = a.konsumsi && a.konsumsi.minta ? a.konsumsi : null,
    cl = a.layanan === 'ditolak' ? 'lo' : a.layanan === 'siap' ? 'info' : 'mid',
    lk = daring(a) && a.tautan;
  const tmp = rn.length
    ? rn
        .map(
          (r) =>
            `<b>${esc(r.nama)}</b> (${r.kapasitas} orang) · Lantai ${r.lantai}${r.area ? ' · ' + esc(r.area) : ''}`,
        )
        .join('<br>')
    : a.lokasi === 'luar'
      ? esc(a.tempat || '-')
      : a.ruang && a.ruang.minta
        ? `<span class="warnc">Menunggu konfirmasi admin</span>${a.ruang.nama ? ' · kebutuhan: ' + esc(a.ruang.nama) : ''}`
        : esc(a.tempat || '-');
  const row = (l, h) => (h ? `<div><dt>${l}</dt><dd>${h}</dd></div>` : '');
  modal(
    `${head(a.judul)}<div class="agt"><span class="tag bt ${esc(a.bentuk || 'offline')}">${BENTUK[a.bentuk] || 'Offline'}</span>${a.mitra ? `<span class="tag info">Dengan mitra</span>` : '<span class="tag na">Internal</span>'}${a.batal ? '<span class="tag lo">Dibatalkan</span>' : ''}</div>
<div class="agbox"><dl class="mrows">${row('Jadwal', esc(jadwal(a)))}${row('Mitra', a.mitra ? esc(a.mitra) : '')}${luring(a) ? row(a.lokasi === 'luar' ? 'Lokasi' : 'Ruangan', tmp) : ''}${daring(a) ? row('Rapat daring', a.tautan ? `<a href="${esc(a.tautan)}" target="_blank" rel="noopener">${esc(a.tautan)}</a>` : 'Tautan belum diisi') : ''}${row('Yang hadir dari tim', `${ps.length} orang${ps.length ? ': ' + esc(ps.map(uName).join(', ')) : ''}`)}${k ? row('Konsumsi', `${k.jumlah} porsi (${esc(k.jenis || '-')})${k.catatan ? ' · ' + esc(k.catatan) : ''} · ${k.siap ? '<span class="okc">sudah dikonfirmasi</span>' : '<span class="warnc">menunggu konfirmasi</span>'}`) : ''}${a.layanan ? row('Status layanan', `<span class="tag ${cl}">${LSTAT[a.layanan]}</span>${a.layananOleh ? ' oleh ' + esc(uName(a.layananOleh)) : ''}`) : ''}${row('Keterangan admin', a.layananCatatan ? esc(a.layananCatatan) : '')}${row('Dibuat oleh', esc(uName(a.oleh)))}</dl></div>
<div class="row act">${lk ? `<a class="btn" href="${esc(a.tautan)}" target="_blank" rel="noopener">Buka tautan rapat ↗</a><button class="btn g" type="button" id="aCp">Salin tautan</button>` : ''}${isLay() && !a.batal && (a.layanan === 'diajukan' || a.layanan === 'diproses') ? '<button class="btn g" type="button" id="aSp">Tandai siap…</button>' : ''}<span style="flex:1"></span>${(a.oleh === me.id || me.role === 'superadmin') && !a.batal ? '<button class="btn g" type="button" id="aE">Ubah jadwal</button><button class="btn d" type="button" id="aX">Batalkan agenda</button>' : ''}<button class="btn g" type="button" data-close>Tutup</button></div>`,
    (b) => {
      let arm = false;
      b.querySelector('#aX')?.addEventListener('click', (e) => {
        if (!arm) {
          arm = true;
          e.target.textContent = 'Klik lagi untuk membatalkan';
          return;
        }
        a.batal = true;
        closeM();
        commit('membatalkan agenda', a.judul);
        toast('Agenda dibatalkan.');
      });
      b.querySelector('#aCp')?.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(a.tautan);
          toast('Tautan rapat tersalin.');
        } catch (e) {
          toast('Salin manual: ' + a.tautan);
        }
      });
      b.querySelector('#aSp')?.addEventListener('click', () => {
        closeM();
        setLay(a.id, 'siap');
      });
      b.querySelector('#aE')?.addEventListener('click', () => {
        closeM();
        newAgenda('', a);
      });
    },
  );
}
function newAgenda(tg0, a0) {
  const R = S.users.filter((u) => (u.aktif && u.role !== 'viewer') || (a0 && (a0.peserta || []).includes(u.id)));
  const sdh = a0 && (a0.layanan === 'siap' || a0.layanan === 'diproses');
  modal(
    `<form id="agF">${head(a0 ? 'Ubah jadwal' : 'Jadwal baru')}${sdh ? `<p class="hintf">Ruangan & konsumsi untuk jadwal ini sudah ${a0.layanan === 'siap' ? 'disiapkan' : 'diproses'} admin. Mengubah tanggal, jam, lokasi, ruangan, atau konsumsi akan mengirim ulang permintaan ke admin untuk dikonfirmasi lagi. Mengubah judul, mitra, tautan, atau tim yang hadir tidak.</p>` : ''}<label for="gJ">Judul<input id="gJ" maxlength="120" required></label>
<div class="g3"><label for="gT">Tanggal<input type="date" id="gT" value="${tg0 || addDays(today(), 1)}" required></label><label for="gM">Mulai<input type="time" id="gM" value="09:00" required></label><label for="gS">Selesai<input type="time" id="gS" value="10:00"></label></div>
<label for="gMt">Dengan mitra (opsional)<input id="gMt" maxlength="120" placeholder="mis. PT Biomassa Nusantara; kosongkan bila rapat internal"></label>
<fieldset class="steps"><legend>Bentuk rapat</legend><div class="rseg">${Object.entries(BENTUK)
      .map(
        ([k, l]) =>
          `<label><input type="radio" name="gB" value="${k}" ${k === 'offline' ? 'checked' : ''}> ${l}</label>`,
      )
      .join('')}</div>
<div id="gLb" hidden><label for="gL">Tautan rapat daring<input id="gL" type="url" maxlength="300" placeholder="https://… (Zoom, Teams, atau Meet)"></label></div>
<div id="gLo"><p class="note" style="margin:10px 0 4px">Lokasi</p><div class="rseg"><label><input type="radio" name="gLk" value="kantor" checked> Di kantor</label><label><input type="radio" name="gLk" value="luar"> Di luar kantor</label></div>
<div id="gKtr"><label class="ck"><input type="checkbox" id="gR" checked> Minta ruangan ke admin (ruangan ditetapkan admin saat konfirmasi)</label><div id="gRb"><label for="gRn">Kebutuhan ruangan (opsional)<input id="gRn" maxlength="100" placeholder="mis. kapasitas 15 orang, perlu layar"></label></div></div>
<div id="gTpb" hidden><label for="gP" id="gPl">Nama tempat dan alamat<input id="gP" maxlength="160"></label></div></div></fieldset>
<fieldset class="steps"><legend>Yang hadir dari tim</legend><label class="ck"><input type="checkbox" id="gAll"> Semua tim</label>${R.map((u) => `<label class="ck"><input type="checkbox" class="gTo" value="${esc(u.id)}" ${u.id === me.id ? 'checked' : ''}> ${esc(u.nama)}</label>`).join('')}</fieldset>
<div id="gKw"><label class="ck"><input type="checkbox" id="gK"> Pesan konsumsi ke admin</label><div id="gKb" class="steps" hidden><div class="g2"><label for="gKn">Jumlah porsi<input type="number" id="gKn" min="1" max="500" step="1"></label><label for="gKj">Jenis<select id="gKj"><option>Snack</option><option>Makan siang</option><option>Makan siang dan snack</option><option>Kopi dan air mineral</option></select></label></div><label for="gKc">Catatan konsumsi<input id="gKc" maxlength="120" placeholder="mis. 2 peserta vegetarian"></label></div></div>
<p class="note bad" id="gE"></p><div class="row act"><button class="btn" type="submit">${a0 ? 'Simpan perubahan' : 'Simpan jadwal'}</button><button class="btn g" type="button" data-close>Batal</button></div></form>`,
    (b) => {
      const q = (x) => b.querySelector(x),
        all = q('#gAll');
      all.onchange = () =>
        b.querySelectorAll('.gTo').forEach((x) => {
          x.checked = all.checked;
        });
      const cnt = () => b.querySelectorAll('.gTo:checked').length,
        bt = () => q('[name=gB]:checked').value,
        lok = () => q('[name=gLk]:checked').value;
      const sync = () => {
        const B = bt(),
          L = lok(),
          off = B !== 'online';
        q('#gLb').hidden = B === 'offline';
        q('#gLo').hidden = !off;
        q('#gKtr').hidden = L !== 'kantor';
        q('#gRb').hidden = !q('#gR').checked;
        const tp = L === 'luar' || !q('#gR').checked;
        q('#gTpb').hidden = !tp;
        q('#gPl').firstChild.textContent = L === 'luar' ? 'Nama tempat dan alamat' : 'Ruangan atau tempat';
        q('#gKw').hidden = !off;
        if (!off) {
          q('#gK').checked = false;
          q('#gKb').hidden = true;
        }
      };
      if (a0) {
        const set = (id, val) => {
          q(id).value = val || '';
        };
        set('#gJ', a0.judul);
        set('#gT', a0.tanggal);
        set('#gM', a0.jam);
        set('#gS', a0.selesai);
        set('#gMt', a0.mitra);
        set('#gL', a0.tautan);
        set('#gP', a0.tempat);
        q(`[name=gB][value=${a0.bentuk || 'offline'}]`).checked = true;
        q(`[name=gLk][value=${a0.lokasi === 'luar' ? 'luar' : 'kantor'}]`).checked = true;
        q('#gR').checked = !!(a0.ruang && a0.ruang.minta);
        set('#gRn', a0.ruang && a0.ruang.nama);
        b.querySelectorAll('.gTo').forEach((x) => {
          x.checked = (a0.peserta || []).includes(x.value);
        });
        const k0 = a0.konsumsi || {};
        q('#gK').checked = !!k0.minta;
        q('#gKb').hidden = !k0.minta;
        if (k0.minta) {
          set('#gKn', k0.jumlah);
          if (k0.jenis) q('#gKj').value = k0.jenis;
          set('#gKc', k0.catatan);
        }
      }
      b.querySelectorAll('[name=gB],[name=gLk],#gR').forEach((x) => x.addEventListener('change', sync));
      sync();
      q('#gK').onchange = (e) => {
        q('#gKb').hidden = !e.target.checked;
        if (e.target.checked && !q('#gKn').value) q('#gKn').value = cnt();
      };
      q('#agF').onsubmit = (e) => {
        e.preventDefault();
        const E = q('#gE'),
          v = (s) => q(s).value.trim();
        const judul = v('#gJ'),
          tg = v('#gT'),
          jm = v('#gM'),
          ps = [...b.querySelectorAll('.gTo:checked')].map((x) => x.value),
          B = bt(),
          off = B !== 'online',
          L = off ? lok() : 'kantor',
          rq = off && L === 'kantor' && q('#gR').checked,
          kq = off && q('#gK').checked,
          tl = B !== 'offline' ? v('#gL') : '',
          tp = off && !rq ? v('#gP') : '';
        if (!judul || !tg || !jm) {
          E.textContent = 'Isi judul, tanggal, dan jam mulai.';
          return;
        }
        if (tg < today() && !(a0 && tg === a0.tanggal)) {
          E.textContent = 'Tanggal tidak boleh sebelum hari ini.';
          return;
        }
        if (v('#gS') && v('#gS') <= jm) {
          E.textContent = 'Jam selesai harus setelah jam mulai.';
          return;
        }
        if (B !== 'offline' && !/^https:\/\/\S+$/i.test(tl)) {
          E.textContent = 'Isi tautan rapat daring yang diawali https://.';
          return;
        }
        if (off && !rq && !tp) {
          E.textContent =
            L === 'luar'
              ? 'Isi nama tempat dan alamat rapat di luar kantor.'
              : 'Isi ruangan atau tempat rapat, atau centang Minta ruangan ke admin.';
          return;
        }
        if (!ps.length) {
          E.textContent = 'Pilih minimal satu orang tim yang hadir.';
          return;
        }
        if (kq && !(+v('#gKn') > 0)) {
          E.textContent = 'Isi jumlah porsi konsumsi.';
          return;
        }
        if (a0) {
          simpanUbahAgenda(a0, {
            judul,
            tanggal: tg,
            jam: jm,
            selesai: v('#gS'),
            tempat: tp,
            mitra: v('#gMt'),
            bentuk: B,
            tautan: tl,
            lokasi: L,
            peserta: ps,
            ruang: { minta: rq, nama: rq ? v('#gRn') : '' },
            konsumsi: {
              minta: kq,
              jumlah: kq ? Math.round(+v('#gKn')) : 0,
              jenis: kq ? v('#gKj') : '',
              catatan: kq ? v('#gKc') : '',
            },
          });
          return;
        }
        const now = new Date().toISOString();
        S.agenda = S.agenda || [];
        S.agenda.push({
          id: uid('a'),
          judul,
          tanggal: tg,
          jam: jm,
          selesai: v('#gS'),
          tempat: tp,
          mitra: v('#gMt'),
          bentuk: B,
          tautan: tl,
          lokasi: L,
          ruangan: [],
          peserta: ps,
          oleh: me.id,
          ruang: { minta: rq, nama: rq ? v('#gRn') : '' },
          konsumsi: {
            minta: kq,
            jumlah: kq ? Math.round(+v('#gKn')) : 0,
            jenis: kq ? v('#gKj') : '',
            catatan: kq ? v('#gKc') : '',
            siap: false,
          },
          layanan: rq || kq ? 'diajukan' : '',
          layananCatatan: '',
          layananOleh: '',
          layananPada: '',
          dibuat: now,
        });
        closeM();
        commit('membuat agenda' + (rq || kq ? ' dan meminta ruangan/konsumsi ke admin' : ''), judul);
        toast(
          rq || kq
            ? 'Jadwal tersimpan. Permintaan ruangan/konsumsi dikirim ke admin.'
            : 'Jadwal tersimpan. Tim yang hadir akan mendapat pengingat H-1 dan hari H.',
        );
      };
    },
  );
}
// Simpan perubahan agenda. Perubahan jadwal/lokasi/ruangan/konsumsi pada agenda yang sudah
// diproses atau siap mengirim ulang permintaan ke admin layanan (status kembali Diajukan).
function simpanUbahAgenda(a, n) {
  const r0 = a.ruang || {},
    k0 = a.konsumsi || {},
    nk = n.konsumsi;
  const jadwalUbah = a.tanggal !== n.tanggal || a.jam !== n.jam || (a.selesai || '') !== n.selesai;
  const lokasiUbah = (a.bentuk || 'offline') !== n.bentuk || (a.lokasi || 'kantor') !== n.lokasi;
  const ruangUbah = !!r0.minta !== n.ruang.minta || (n.ruang.minta && (r0.nama || '') !== n.ruang.nama);
  const konsUbah =
    !!k0.minta !== nk.minta ||
    (nk.minta && (k0.jumlah !== nk.jumlah || (k0.jenis || '') !== nk.jenis || (k0.catatan || '') !== nk.catatan));
  const ubah = Object.keys(n).some((k) => JSON.stringify(a[k] ?? '') !== JSON.stringify(n[k] ?? ''));
  if (!ubah) {
    closeM();
    toast('Tidak ada perubahan.');
    return;
  }
  const minta = n.ruang.minta || nk.minta,
    lay0 = a.layanan;
  let ulang = false;
  Object.assign(a, n, { konsumsi: { ...nk, siap: nk.minta && !(konsUbah || jadwalUbah || lokasiUbah) && !!k0.siap } });
  if (!minta) {
    a.layanan = '';
    a.ruangan = [];
    a.layananCatatan = '';
  } else if (!lay0) {
    a.layanan = 'diajukan';
  } else if (jadwalUbah || lokasiUbah || ruangUbah || konsUbah) {
    if (lay0 !== 'diajukan') ulang = true;
    a.layanan = 'diajukan';
    a.layananCatatan = '';
    if (jadwalUbah || lokasiUbah || !n.ruang.minta) a.ruangan = [];
    a.konsumsi.siap = false;
  }
  if (!n.ruang.minta) a.ruangan = [];
  closeM();
  commit('mengubah agenda' + (ulang ? ' dan mengirim ulang permintaan ruangan/konsumsi' : ''), a.judul);
  toast(
    ulang
      ? 'Jadwal diperbarui. Permintaan ruangan/konsumsi dikirim ulang ke admin untuk dikonfirmasi.'
      : a.layanan === 'diajukan' && !lay0
        ? 'Jadwal diperbarui. Permintaan ruangan/konsumsi dikirim ke admin.'
        : 'Jadwal diperbarui.',
  );
}
const AG = { mode: 'minggu', ref: '', mine: false };
const monday = (d) => {
  const w = new Date(d + 'T00:00:00Z').getUTCDay();
  return addDays(d, -((w + 6) % 7));
};
function vAgenda(v) {
  v.dataset.v = 'agenda';
  const td = today(),
    w0 = new Date(td + 'T00:00:00Z').getUTCDay(),
    tref = w0 === 0 ? addDays(td, 1) : w0 === 6 ? addDays(td, 2) : td;
  if (!AG.ref) AG.ref = tref;
  const ALL = (S.agenda || [])
    .filter((a) => !a.batal && (!AG.mine || agMine(a)))
    .sort((a, b) => (a.tanggal + a.jam).localeCompare(b.tanggal + b.jam));
  const req = isLay()
    ? (S.agenda || [])
        .filter((a) => !a.batal && (a.layanan === 'diajukan' || a.layanan === 'diproses'))
        .sort((a, b) => a.tanggal.localeCompare(b.tanggal))
    : [];
  const pill = (a) =>
    laySum(a)
      ? `<span class="tag ${a.layanan === 'ditolak' ? 'lo' : a.layanan === 'siap' ? 'info' : 'mid'}">Ruangan & konsumsi: ${LSTAT[a.layanan] || '-'}</span>`
      : '';
  const chip = (a) =>
    `<button type="button" class="agc${agMine(a) ? ' agme' : ''}" data-ag="${esc(a.id)}" title="${esc(a.judul + ' · ' + a.jam + (a.selesai ? '–' + a.selesai : '') + ' · ' + tempatOf(a))}"><time>${esc(a.jam)}</time> ${esc(a.judul)}</button>`;
  let body = '',
    label = '';
  if (AG.mode === 'minggu') {
    const m0 = monday(AG.ref),
      D = [...Array(7)].map((_, k) => addDays(m0, k));
    label = `${dmy(D[0])} – ${dmy(D[6])}`;
    body = `<div class="wkc">${D.map((d) => {
      const A = ALL.filter((a) => a.tanggal === d),
        wd = new Date(d + 'T00:00:00Z').getUTCDay();
      return `<div class="wkd${d === td ? ' istd' : ''}${wd === 0 || wd === 6 ? ' we' : ''}"><button type="button" class="wkh" data-dayv="${d}" aria-label="Lihat hari ${dmy(d)}"><b>${HARI[wd]}</b><span>${dmy(d)}</span></button>${A.map((a) => `<button type="button" class="agw${agMine(a) ? ' agme' : ''}" data-ag="${esc(a.id)}"><time>${esc(a.jam)}${a.selesai ? '–' + esc(a.selesai) : ''}</time><b>${esc(a.judul)}</b><span>${esc(tempatOf(a))} · ${(a.peserta || []).length} orang tim</span>${laySum(a) ? `<span class="lay ${a.layanan}">${LSTAT[a.layanan] || ''}</span>` : ''}</button>`).join('') || '<span class="note">–</span>'}</div>`;
    }).join('')}</div>`;
  } else if (AG.mode === 'bulan') {
    const y = +AG.ref.slice(0, 4),
      mo = +AG.ref.slice(5, 7),
      first = AG.ref.slice(0, 8) + '01',
      g0 = monday(first);
    label = `${BLNF[mo - 1]} ${y}`;
    const cells = [...Array(42)].map((_, k) => addDays(g0, k)),
      rows = cells[35].slice(5, 7) !== String(mo).padStart(2, '0') ? 35 : 42;
    body = `<div class="mcal"><div class="mch">${['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((x) => `<span>${x}</span>`).join('')}</div><div class="mcg">${cells
      .slice(0, rows)
      .map((d) => {
        const A = ALL.filter((a) => a.tanggal === d),
          inM = +d.slice(5, 7) === mo;
        return `<div class="mcd${inM ? '' : ' out'}${d === td ? ' istd' : ''}"><button type="button" class="mcn" data-day="${d}" aria-label="Lihat minggu ${dmy(d)}">${+d.slice(8)}</button>${A.slice(0, 3).map(chip).join('')}${A.length > 3 ? `<button type="button" class="lk mcm" data-day="${d}">+${A.length - 3} lagi</button>` : ''}</div>`;
      })
      .join('')}</div></div>`;
  } else {
    const d = AG.ref,
      wd = new Date(d + 'T00:00:00Z').getUTCDay(),
      A = ALL.filter((a) => a.tanggal === d);
    label = `${HARI[wd]}, ${dmy(d)}${d === td ? ' · hari ini' : d === addDays(td, 1) ? ' · besok' : ''}`;
    const card = (a) => {
      const ps = a.peserta || [],
        lk = daring(a) && a.tautan,
        cl = a.layanan === 'ditolak' ? 'lo' : a.layanan === 'siap' ? 'info' : 'mid';
      return `<div class="agd${agMine(a) ? ' agme' : ''}" data-ag="${esc(a.id)}" tabindex="0" role="button" aria-label="${esc(a.judul)}"><div class="agdt"><time>${esc(a.jam)}</time>${a.selesai ? `<span>s.d. ${esc(a.selesai)}</span>` : ''}</div><div class="agdb"><div class="agt"><span class="tag bt ${esc(a.bentuk || 'offline')}">${BENTUK[a.bentuk] || 'Offline'}</span>${a.mitra ? '<span class="tag info">Dengan mitra</span>' : ''}${a.layanan ? `<span class="tag ${cl}">Ruangan & konsumsi: ${LSTAT[a.layanan]}</span>` : ''}</div><h3>${esc(a.judul)}</h3><dl class="mrows">${[
        [luring(a) && a.lokasi === 'luar' ? 'Lokasi' : 'Tempat', tempatOf(a)],
        ['Mitra', a.mitra || ''],
        ['Yang hadir dari tim', ps.length + ' orang' + (ps.length ? ': ' + ps.map(uName).join(', ') : '')],
        ['Dibuat oleh', uName(a.oleh)],
      ]
        .filter((r) => r[1])
        .map(([l, x]) => `<div><dt>${esc(l)}</dt><dd>${esc(x)}</dd></div>`)
        .join(
          '',
        )}</dl>${lk ? `<div class="acts"><a class="btn sm" href="${esc(a.tautan)}" target="_blank" rel="noopener">Buka tautan rapat ↗</a></div>` : ''}</div></div>`;
    };
    body = `<div class="wkd dayv${d === td ? ' istd' : ''}${wd === 0 || wd === 6 ? ' we' : ''}"><div class="wkh"><b>${HARI[wd]}</b><span>${dmy(d)} · ${A.length} agenda</span></div>${A.map(card).join('') || `<div class="empty dayempty"><p>Tidak ada agenda pada tanggal ini.</p>${d >= td ? '<button class="btn g sm" type="button" data-newag>+ Jadwal baru di tanggal ini</button>' : ''}</div>`}</div>`;
  }
  const n =
    AG.mode === 'daftar'
      ? null
      : AG.mode === 'bulan'
        ? ALL.filter((a) => a.tanggal.slice(0, 7) === AG.ref.slice(0, 7)).length
        : AG.mode === 'minggu'
          ? ALL.filter((a) => a.tanggal >= monday(AG.ref) && a.tanggal <= addDays(monday(AG.ref), 6)).length
          : null;
  v.innerHTML = `<div class="bar agbar"><div class="seg" role="group" aria-label="Tampilan agenda">${[
    ['minggu', 'Minggu'],
    ['bulan', 'Bulan'],
    ['daftar', 'Hari'],
  ]
    .map(([k, l]) => `<button type="button" data-am="${k}" aria-pressed="${AG.mode === k}">${l}</button>`)
    .join(
      '',
    )}</div><div class="row" style="gap:6px;align-items:center"><button class="btn g sm" type="button" data-nav="-1" aria-label="Sebelumnya">‹</button><button class="btn g sm" type="button" data-nav="0">${AG.mode !== 'daftar' && (w0 === 0 || w0 === 6) ? 'Minggu depan' : 'Hari ini'}</button><button class="btn g sm" type="button" data-nav="1" aria-label="Berikutnya">›</button>${AG.mode === 'daftar' ? `<input type="date" id="agDay" class="agday" value="${esc(AG.ref)}" aria-label="Pilih tanggal">` : ''}${AG.mode === 'daftar' ? '' : `<b class="aglbl">${esc(label)}</b>`}${n != null ? `<span class="note">${n} agenda</span>` : ''}</div><label class="ck"><input type="checkbox" id="agMine" ${AG.mine ? 'checked' : ''}> Hanya agenda saya</label><span style="flex:1"></span><button class="btn y" type="button" data-newag>+ Jadwal baru</button></div>
${body}<p class="note" style="margin:6px 0 14px">Semua agenda tim tampil di sini. Agenda yang Anda ikuti ditandai garis kuning. Klik agenda untuk melihat rincian, siapa yang hadir, serta status ruangan dan konsumsi.</p>
<div class="two">${isLay() ? `<div class="panel"><h2>Permintaan ruangan & konsumsi</h2><ul class="inbox">${req.map((a) => `<li class="msg mid"><div class="mh"><span class="tag mid">${a.layanan === 'diajukan' ? 'Diajukan oleh ' + esc(uName(a.oleh)) : `${LSTAT[a.layanan]}<span class="by">Diajukan oleh ${esc(uName(a.oleh))}</span>`}</span></div>${rowsH({ judul: a.judul, rows: layRows(a) })}<div class="acts">${a.layanan === 'diajukan' ? `<button class="btn sm" type="button" data-a="lproc" data-r="${esc(a.id)}">Proses</button>` : ''}<button class="btn sm" type="button" data-a="lsiap" data-r="${esc(a.id)}">Tandai siap</button><button class="btn sm g" type="button" data-a="ltolak" data-r="${esc(a.id)}">Tidak tersedia</button></div></li>`).join('') || '<li class="empty">Tidak ada permintaan yang menunggu.</li>'}</ul></div>` : ''}
<div class="panel"><h2>Cara kerja</h2><ul class="howto"><li>Tim yang hadir mendapat pengingat di Kotak masuk sehari sebelumnya dan pada hari H.</li><li>Pilih bentuk rapat: <b>Offline</b>, <b>Online</b>, atau <b>Hybrid</b>. Online dan hybrid wajib menyertakan tautan rapat; tombol <b>Buka tautan rapat</b> muncul di rincian agenda.</li><li>Rapat di kantor: centang <b>Minta ruangan ke admin</b>. Permintaannya masuk ke Kotak masuk admin (${esc(
    layananUsers()
      .map((u) => u.nama)
      .join(', '),
  )}), yang memilih ruangan per lantai (7, 8, 9) dan mengonfirmasi konsumsi saat menandai Siap.</li><li>Rapat di luar kantor: tulis nama tempat dan alamatnya.</li></ul></div></div>`;
  v.onclick = (e) => {
    if (e.target.closest('[data-newag]')) {
      newAgenda(AG.mode === 'daftar' && AG.ref >= td ? AG.ref : '');
      return;
    }
    if (e.target.closest('a')) return;
    const am = e.target.closest('[data-am]');
    if (am) {
      AG.mode = am.dataset.am;
      render();
      return;
    }
    const wh = e.target.closest('[data-dayv]');
    if (wh) {
      AG.ref = wh.dataset.dayv;
      AG.mode = 'daftar';
      render();
      return;
    }
    const nv = e.target.closest('[data-nav]');
    if (nv) {
      const k = +nv.dataset.nav;
      if (!k) AG.ref = AG.mode === 'daftar' ? td : tref;
      else if (AG.mode === 'daftar') AG.ref = addDays(AG.ref, k);
      else if (AG.mode === 'minggu') AG.ref = addDays(AG.ref, 7 * k);
      else {
        let y = +AG.ref.slice(0, 4),
          m = +AG.ref.slice(5, 7) + k;
        if (m < 1) {
          m = 12;
          y--;
        }
        if (m > 12) {
          m = 1;
          y++;
        }
        AG.ref = y + '-' + String(m).padStart(2, '0') + '-01';
      }
      render();
      return;
    }
    const dy = e.target.closest('[data-day]');
    if (dy) {
      AG.ref = dy.dataset.day;
      AG.mode = 'minggu';
      render();
      return;
    }
    const a = e.target.closest('[data-a]');
    if (a) {
      doAct(a.dataset.a, a.dataset.r);
      return;
    }
    const g = e.target.closest('[data-ag]');
    if (g) viewAgenda(g.dataset.ag);
  };
  v.querySelector('#agMine').onchange = (e) => {
    AG.mine = e.target.checked;
    render();
  };
  const dI = v.querySelector('#agDay');
  if (dI)
    dI.onchange = (e) => {
      if (e.target.value) {
        AG.ref = e.target.value;
        render();
      }
    };
  v.onkeydown = (e) => {
    const c = e.target.closest('.agd');
    if (c && e.target === c && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      viewAgenda(c.dataset.ag);
    }
  };
}
