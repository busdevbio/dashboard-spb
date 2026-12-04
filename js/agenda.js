// Agenda: kalender tim, pengingat, layanan ruangan & konsumsi.
// Classic script: berbagi lingkup global dengan core.js, db.js, dan file js/ lain.
// ---- agenda, pengingat, layanan ruangan & konsumsi ----
const aById = (id) => (S.agenda || []).find((a) => a.id === id);
const isLay = () => !!me && layananUsers().some((u) => u.id === me.id);
const agMine = (a) => a.oleh === me.id || (a.peserta || []).includes(me.id);
const LSTAT = { diajukan: 'Diajukan', diproses: 'Sedang diproses', siap: 'Siap', ditolak: 'Tidak tersedia' };
const laySum = (a) =>
  [
    a.ruang && a.ruang.minta ? 'ruangan' + (a.ruang.nama ? ' (' + a.ruang.nama + ')' : '') : '',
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
        teks: `${a.judul}, ${dmy(a.tanggal)} pukul ${a.jam}${a.selesai ? '–' + a.selesai : ''}${tempatOf(a) === 'Daring' ? ' secara daring' : ' di ' + tempatOf(a)}.`,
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
        id: 'lay:' + a.id + ':' + a.layanan,
        p: a.layanan === 'diajukan' ? 0 : 1,
        tag:
          a.layanan === 'diajukan'
            ? 'Permintaan ruangan & konsumsi'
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
    toast(
      a.oleh === me.id
        ? 'Status ruangan & konsumsi diperbarui.'
        : 'Status ruangan & konsumsi diperbarui. Pemohon mendapat pemberitahuan.',
    );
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
<label for="lN">${a.oleh === me.id ? 'Keterangan (opsional)' : 'Keterangan untuk pemohon (opsional)'}<input id="lN" maxlength="160" placeholder="mis. kunci ruangan di resepsionis Lt 8"></label>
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
          E.textContent =
            'Centang konfirmasi konsumsi, atau pilih Tidak tersedia bila konsumsi tidak dapat disediakan.';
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
<div class="row act">${lk ? `<a class="btn" href="${esc(a.tautan)}" target="_blank" rel="noopener">Buka tautan rapat ↗</a><button class="btn g" type="button" id="aCp">Salin tautan</button>` : ''}${isLay() && !a.batal && (a.layanan === 'diajukan' || a.layanan === 'diproses') ? '<button class="btn g" type="button" id="aSp">Tandai siap…</button>' : ''}<span style="flex:1"></span>${isLay() && !a.batal ? '<button class="btn g" type="button" id="aE">Ubah jadwal</button>' : ''}${(a.oleh === me.id || me.role === 'superadmin') && !a.batal ? '<button class="btn d" type="button" id="aX">Batalkan agenda</button>' : ''}<button class="btn g" type="button" data-close>Tutup</button></div>`,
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
  const sdh = a0 && a0.layanan === 'siap' && (a0.ruangan || []).length;
  modal(
    `<form id="agF">${head(a0 ? 'Ubah jadwal' : 'Jadwal baru')}${sdh ? `<p class="hintf">Ruangan sudah ditetapkan. Bila tanggal, jam, atau lokasi diubah, pilihan ruangan dibuka lagi setelah disimpan supaya bisa dicek bentrok.</p>` : ''}<label for="gJ">Judul<input id="gJ" maxlength="120" required></label>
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
        const idBaru = uid('a');
        S.agenda.push({
          id: idBaru,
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
        // pembuat agenda = admin layanan: tidak perlu meminta ke dirinya sendiri, dialog Tandai siap langsung dibuka
        // (bila dibatalkan, permintaan tetap tercatat di Kotak masuk admin layanan)
        const sendiri = (rq || kq) && isLay();
        commit(
          'membuat agenda' +
            (rq || kq ? (sendiri ? ' dengan ruangan/konsumsi' : ' dan meminta ruangan/konsumsi ke admin') : ''),
          judul,
        );
        if (sendiri) {
          setLay(idBaru, 'siap');
          return;
        }
        toast(
          rq || kq
            ? 'Jadwal tersimpan. Permintaan ruangan/konsumsi dikirim ke admin layanan.'
            : 'Jadwal tersimpan. Tim yang hadir akan mendapat pengingat H-1 dan hari H.',
        );
      };
    },
  );
}
// Simpan perubahan agenda oleh admin layanan (pemohon meminta perubahan lewat WA).
// Status layanan tidak direset; bila jadwal/lokasi agenda yang sudah punya ruangan berubah,
// dialog Tandai siap dibuka lagi agar admin mengecek bentrok ruangan.
function simpanUbahAgenda(a, n) {
  const ubah = Object.keys(n).some((k) => JSON.stringify(a[k] ?? '') !== JSON.stringify(n[k] ?? ''));
  if (!ubah) {
    closeM();
    toast('Tidak ada perubahan.');
    return;
  }
  const jadwalUbah = a.tanggal !== n.tanggal || a.jam !== n.jam || (a.selesai || '') !== n.selesai;
  const lokasiUbah = (a.bentuk || 'offline') !== n.bentuk || (a.lokasi || 'kantor') !== n.lokasi;
  const k0 = a.konsumsi || {},
    lay0 = a.layanan;
  Object.assign(a, n, { konsumsi: { ...n.konsumsi, siap: n.konsumsi.minta && !!k0.siap } });
  if (!n.ruang.minta) a.ruangan = [];
  if (!n.ruang.minta && !n.konsumsi.minta) {
    a.layanan = '';
    a.layananCatatan = '';
  } else if (!lay0) a.layanan = 'diajukan';
  const cek = lay0 === 'siap' && n.ruang.minta && (a.ruangan || []).length && (jadwalUbah || lokasiUbah);
  closeM();
  commit('mengubah agenda', a.judul);
  // permintaan ruangan/konsumsi baru ditambahkan admin layanan sendiri: langsung tandai siap
  if (!lay0 && a.layanan === 'diajukan') {
    setLay(a.id, 'siap');
    return;
  }
  if (cek) {
    toast('Jadwal diperbarui. Cek lagi ruangannya untuk jadwal baru.');
    setLay(a.id, 'siap');
  } else toast('Jadwal diperbarui.');
}
// ---- menu Agenda (spec tampilan §8, mockup agenda-jadwal) ----
// mode: jadwal (mulai dari AG.awal, bawaan hari ini) · bulan (AG.ref) · hari (AG.ref).
// pilih = agenda di panel rincian (kosong = agenda terdekat dari jam sekarang); lembar = panel rincian terbuka di HP.
const AG = { mode: 'jadwal', awal: '', ref: '', mine: false, pilih: '', lembar: false };
const monday = (d) => {
  const w = new Date(d + 'T00:00:00Z').getUTCDay();
  return addDays(d, -((w + 6) % 7));
};
const HARI3 = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const dowAg = (d) => new Date(d + 'T00:00:00Z').getUTCDay();
const jamF = (j) => String(j || '').replace(':', '.');
const jamAg = (a) => jamF(a.jam) + (a.selesai ? '–' + jamF(a.selesai) : '');
const jamWib = () => new Date(Date.now() + 7 * 36e5).toISOString().slice(11, 16);
// nama aplikasi rapat dari tautan (kartu & rincian)
const aplikasiRapat = (url) =>
  /zoom\./i.test(url || '')
    ? 'Zoom'
    : /teams\.(microsoft|live)/i.test(url || '')
      ? 'Teams'
      : /meet\.google/i.test(url || '')
        ? 'Google Meet'
        : 'Daring';
const ruangSingkat = (a) =>
  ruangOf(a)
    .map((r) => r.nama + ' Lt. ' + r.lantai)
    .join(', ');
// tempat singkat di kartu: "Cofiring Lt. 7", "Luar kantor, Serang", "Zoom", "Cofiring Lt. 7 + Teams"
const tempatAg = (a) => {
  const p = [];
  if (luring(a))
    p.push(
      a.lokasi === 'luar' ? 'Luar kantor' + (a.tempat ? ', ' + a.tempat : '') : ruangSingkat(a) || a.tempat || 'Kantor',
    );
  if (daring(a)) p.push(aplikasiRapat(a.tautan));
  return p.join(' + ');
};
// lokasi lengkap di panel rincian
const lokasiAg = (a) => {
  const p = [];
  if (luring(a))
    p.push(
      a.lokasi === 'luar'
        ? 'Luar kantor, ' + (a.tempat || '-')
        : 'Kantor, ' +
            (ruangSingkat(a) ||
              (a.ruang && a.ruang.minta ? 'ruangan menunggu konfirmasi' : a.tempat || 'ruangan belum ditentukan')),
    );
  if (daring(a)) p.push('Daring, ' + aplikasiRapat(a.tautan));
  return p.join(' + ');
};
// label status layanan: ruangan (bila diminta) atau konsumsi saja
const labelLay = (a) => {
  if (!a.layanan) return null;
  const r = a.ruang && a.ruang.minta;
  if (a.layanan === 'siap') return ['ok', r ? 'Ruangan siap' : 'Konsumsi siap'];
  if (a.layanan === 'ditolak') return ['bad', r ? 'Ruangan tidak tersedia' : 'Konsumsi tidak tersedia'];
  return ['wait', r ? 'Menunggu ruangan' : 'Menunggu konsumsi'];
};
const labelAg = (a) => {
  const l = labelLay(a),
    b = a.bentuk || 'offline';
  return `<span class="agl ${esc(b)}">${BENTUK[b] || 'Offline'}</span>${l ? `<span class="agl ${l[0]}">${l[1]}</span>` : ''}`;
};
// kolom Jadwal: dari awal sampai 4 hari kerja; Sabtu–Minggu tanpa agenda digabung jadi satu strip tipis
function kolomJadwal(awal, ALL) {
  const out = [];
  let d = awal,
    kerja = 0;
  for (let i = 0; kerja < 4 && i < 14; i++, d = addDays(d, 1)) {
    const A = ALL.filter((a) => a.tanggal === d),
      wd = dowAg(d);
    if (wd !== 0 && wd !== 6) {
      out.push({ d, A });
      kerja++;
    } else if (A.length) out.push({ d, A });
    else {
      const l = out[out.length - 1];
      if (l && l.kosong) l.d2 = d;
      else out.push({ kosong: true, d, d2: d });
    }
  }
  return out;
}
// agenda terdekat dari jam sekarang (panel rincian saat menu dibuka)
const agTerdekat = (ALL) => {
  const td = today(),
    j = jamWib();
  return ALL.find((a) => a.tanggal > td || (a.tanggal === td && endOf(a) > j)) || null;
};
// teks undangan untuk disalin (WA/email)
const undangan = (a) =>
  [
    a.judul,
    'Waktu: ' + HARI[dowAg(a.tanggal)] + ', ' + dmy(a.tanggal) + ', ' + jamAg(a) + ' WIB',
    'Lokasi: ' + lokasiAg(a),
    daring(a) && a.tautan ? 'Tautan rapat: ' + a.tautan : '',
    a.mitra ? 'Mitra: ' + a.mitra : '',
    (a.peserta || []).length ? 'Yang hadir dari tim: ' + a.peserta.map(uName).join(', ') : '',
  ]
    .filter(Boolean)
    .join('\n');
// panel rincian di kanan Jadwal (berganti saat kartu diklik, tanpa pindah halaman)
function panelAgenda(a) {
  if (!a) return `<aside class="agp" id="agp"><p class="note">Tidak ada agenda mendatang.</p></aside>`;
  const k = a.konsumsi && a.konsumsi.minta ? a.konsumsi : null,
    ps = a.peserta || [],
    lk = daring(a) && a.tautan,
    bolehSiap = isLay() && !a.batal && (a.layanan === 'diajukan' || a.layanan === 'diproses');
  const ket = a.layananCatatan
    ? esc(a.layananCatatan) +
      (a.layananOleh
        ? ` <span class="agpo">${esc(uPendek(a.layananOleh))}${a.layananPada ? ', ' + esc(dmyJam(a.layananPada)) : ''}</span>`
        : '')
    : a.layanan === 'siap' && a.layananOleh
      ? `${labelLay(a)[1]}, ditandai ${esc(uPendek(a.layananOleh))}${a.layananPada ? ', ' + esc(dmyJam(a.layananPada)) : ''}.`
      : '';
  return `<aside class="agp${AG.lembar ? ' buka' : ''}" id="agp" aria-label="Rincian agenda"><button type="button" class="agpx" data-agtutup aria-label="Tutup rincian">${ikon('tutup')}</button><div class="agls">${labelAg(a)}</div><h2>${esc(a.judul)}</h2><dl class="agpr"><dt>Waktu</dt><dd class="num">${esc(HARI[dowAg(a.tanggal)] + ', ' + dmy(a.tanggal) + ', ' + jamAg(a))}</dd><dt>Lokasi</dt><dd>${esc(lokasiAg(a))}</dd><dt>Konsumsi</dt><dd>${k ? esc(k.jumlah + ' porsi' + (k.jenis ? ' ' + k.jenis : '')) + (k.siap ? ', sudah dikonfirmasi' : ', menunggu konfirmasi') : 'Tidak ada'}</dd><dt>Mitra</dt><dd>${a.mitra ? esc(a.mitra) : 'Tidak ada'}</dd></dl><div class="agph"><span>Yang hadir dari tim</span><div class="agpp">${ps.map((u) => `<span class="agpu" title="${esc(uName(u))}">${avatar(u)}${esc(uPendek(u))}</span>`).join('') || '<span class="note">Belum ada</span>'}</div></div>${ket ? `<div class="agpk">${ket}</div>` : ''}<div class="agpa">${lk ? `<a class="btn" href="${esc(a.tautan)}" target="_blank" rel="noopener">Buka tautan rapat${ikon('keluar')}</a>` : ''}${bolehSiap ? `<button class="btn${lk ? ' g' : ''}" type="button" data-agx="siap">Tandai siap</button><button class="btn g" type="button" data-agx="tolak">Tidak tersedia</button>` : ''}${isLay() && !a.batal ? '<button class="btn g" type="button" data-agx="ubah">Ubah jadwal</button>' : ''}<button class="btn g" type="button" data-agx="salin">Salin undangan</button></div>${(a.oleh === me.id || me.role === 'superadmin') && !a.batal ? '<button class="tglk tglk2 agpb" type="button" data-agx="batal">Batalkan agenda</button>' : ''}</aside>`;
}
// tanggal-jam singkat "02/12 15.30" (WIB)
const dmyJam = (ts) => {
  const d = new Date(Date.parse(ts) + 7 * 36e5).toISOString();
  return d.slice(8, 10) + '/' + d.slice(5, 7) + ' ' + d.slice(11, 13) + '.' + d.slice(14, 16);
};
function vAgenda(v) {
  v.dataset.v = 'agenda';
  const td = today();
  if (!AG.awal) AG.awal = td;
  if (!AG.ref) AG.ref = td;
  if (AG.mode === 'minggu') AG.mode = 'jadwal';
  if (AG.mode === 'daftar') AG.mode = 'hari';
  const ALL = (S.agenda || [])
    .filter((a) => !a.batal && (!AG.mine || agMine(a)))
    .sort((a, b) => (a.tanggal + a.jam).localeCompare(b.tanggal + b.jam));
  const chip = (a) =>
    `<button type="button" class="agc${agMine(a) ? ' agme' : ''}" data-ag="${esc(a.id)}" title="${esc(a.judul + ' · ' + a.jam + (a.selesai ? '–' + a.selesai : '') + ' · ' + tempatOf(a))}"><time>${esc(a.jam)}</time> ${esc(a.judul)}</button>`;
  let body = '',
    label = '',
    kini = true;
  if (AG.mode === 'jadwal') {
    const K = kolomJadwal(AG.awal, ALL),
      H = K.filter((c) => !c.kosong),
      d0 = H[0].d,
      d1 = H[H.length - 1].d;
    kini = AG.awal === td;
    label = `<b>${HARI3[dowAg(d0)]} ${dmy(d0).slice(0, 5)}</b> <span>s.d. ${HARI3[dowAg(d1)]} ${dmy(d1)}</span>`;
    let a = AG.pilih && ALL.find((x) => x.id === AG.pilih);
    if (!a) {
      a = agTerdekat(ALL) || ALL.find((x) => x.tanggal >= AG.awal) || null;
      AG.pilih = a ? a.id : '';
    }
    const kartu = (x) =>
      `<button type="button" class="agv${x.id === AG.pilih ? ' on' : ''}" data-agp="${esc(x.id)}" aria-pressed="${x.id === AG.pilih}"><span class="agvj num">${esc(jamAg(x))}</span><b>${esc(x.judul)}</b><span class="agvt">${esc(tempatAg(x))}, ${(x.peserta || []).length} orang tim</span><span class="agls">${labelAg(x)}</span></button>`;
    const kolom = (c) => {
      if (c.kosong) {
        const dua = c.d2 !== c.d,
          t = dua
            ? `${HARI3[dowAg(c.d)]}–${HARI3[dowAg(c.d2)]} ${dmy(c.d).slice(0, 2)}–${dmy(c.d2).slice(0, 5)}, tanpa agenda`
            : `${HARI3[dowAg(c.d)]} ${dmy(c.d).slice(0, 5)}, tanpa agenda`,
          tt = dua
            ? `${HARI[dowAg(c.d)]} ${dmy(c.d).slice(0, 5)} dan ${HARI[dowAg(c.d2)]} ${dmy(c.d2).slice(0, 5)}: tidak ada agenda`
            : `${HARI[dowAg(c.d)]} ${dmy(c.d).slice(0, 5)}: tidak ada agenda`;
        return `<div class="agst" title="${esc(tt)}"><span>${esc(t)}</span></div>`;
      }
      return `<div class="agk${c.d === td ? ' istd' : ''}"><button type="button" class="agkh" data-dayv="${c.d}" aria-label="Lihat hari ${HARI[dowAg(c.d)]} ${dmy(c.d)}"><b>${HARI[dowAg(c.d)]}</b><span class="num">${dmy(c.d).slice(0, 5)}</span></button>${c.A.map(kartu).join('') || '<p class="agkos">Tidak ada agenda</p>'}</div>`;
    };
    body = `<div class="agj"><section class="agjk" aria-label="Jadwal agenda"><div class="agg" style="grid-template-columns:${K.map((c) => (c.kosong ? '36px' : 'minmax(0, 1fr)')).join(' ')}">${K.map(kolom).join('')}</div></section>${panelAgenda(a)}</div>`;
  } else if (AG.mode === 'bulan') {
    const y = +AG.ref.slice(0, 4),
      mo = +AG.ref.slice(5, 7),
      first = AG.ref.slice(0, 8) + '01',
      g0 = monday(first);
    kini = AG.ref.slice(0, 7) === td.slice(0, 7);
    label = `<b>${BLNF[mo - 1]} ${y}</b>`;
    const cells = [...Array(42)].map((_, k) => addDays(g0, k)),
      rows = cells[35].slice(5, 7) !== String(mo).padStart(2, '0') ? 35 : 42;
    body = `<div class="mcal"><div class="mch">${['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((x) => `<span>${x}</span>`).join('')}</div><div class="mcg">${cells
      .slice(0, rows)
      .map((d) => {
        const A = ALL.filter((a) => a.tanggal === d),
          inM = +d.slice(5, 7) === mo;
        return `<div class="mcd${inM ? '' : ' out'}${d === td ? ' istd' : ''}"><button type="button" class="mcn" data-day="${d}" aria-label="Lihat jadwal mulai ${dmy(d)}">${+d.slice(8)}</button>${A.slice(0, 3).map(chip).join('')}${A.length > 3 ? `<button type="button" class="lk mcm" data-day="${d}">+${A.length - 3} lagi</button>` : ''}</div>`;
      })
      .join('')}</div></div>`;
  } else {
    const d = AG.ref,
      wd = dowAg(d),
      A = ALL.filter((a) => a.tanggal === d);
    kini = d === td;
    label = `<b>${HARI3[wd]} ${dmy(d)}</b>${d === td ? ' <span>hari ini</span>' : d === addDays(td, 1) ? ' <span>besok</span>' : ''}`;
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
  // kanan kepala halaman: ‹ rentang › · Ke hari ini · Tambah agenda (mockup agenda-jadwal)
  const geser =
    AG.mode === 'bulan'
      ? ['Bulan sebelumnya', 'Bulan berikutnya']
      : ['Geser satu hari ke belakang', 'Geser satu hari ke depan'];
  const act = $('vact');
  act.innerHTML = `<div class="agbar"><span class="pfmg agnav" role="group" aria-label="Rentang agenda"><button type="button" data-nav="-1" aria-label="${geser[0]}">${ikon('kiri')}</button><span class="pfml num">${label}</span><button type="button" data-nav="1" aria-label="${geser[1]}">${ikon('kanan')}</button></span>${AG.mode === 'hari' ? `<input type="date" id="agDay" class="agday" value="${esc(AG.ref)}" aria-label="Pilih tanggal">` : ''}<button class="btn g" type="button" data-nav="0"${kini ? ' disabled' : ''}>${AG.mode === 'bulan' ? 'Ke bulan ini' : 'Ke hari ini'}</button><button class="btn" type="button" data-newag>${ikon('tambah')}Tambah agenda</button></div>`;
  v.innerHTML = `<label class="ck agmine"><input type="checkbox" id="agMine" ${AG.mine ? 'checked' : ''}> Hanya agenda yang saya hadiri</label>
${body}
`;
  const klik = (e) => {
    if (e.target.closest('[data-newag]')) {
      newAgenda(AG.mode === 'hari' && AG.ref >= td ? AG.ref : '');
      return;
    }
    if (e.target.closest('a')) return;
    const wh = e.target.closest('[data-dayv]');
    if (wh) {
      AG.ref = wh.dataset.dayv;
      AG.mode = 'hari';
      render();
      return;
    }
    const nv = e.target.closest('[data-nav]');
    if (nv) {
      const k = +nv.dataset.nav;
      if (AG.mode === 'jadwal') AG.awal = k ? addDays(AG.awal, k) : td;
      else if (!k) AG.ref = td;
      else if (AG.mode === 'hari') AG.ref = addDays(AG.ref, k);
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
      AG.awal = dy.dataset.day;
      AG.mode = 'jadwal';
      AG.pilih = '';
      render();
      return;
    }
    const a = e.target.closest('[data-a]');
    if (a) {
      doAct(a.dataset.a, a.dataset.r);
      return;
    }
    // Jadwal: kartu → panel rincian berganti (HP: lembar dari bawah)
    const p = e.target.closest('[data-agp]');
    if (p) {
      AG.pilih = p.dataset.agp;
      AG.lembar = true;
      render();
      return;
    }
    if (e.target.closest('[data-agtutup]')) {
      AG.lembar = false;
      $('agp')?.classList.remove('buka');
      return;
    }
    const x = e.target.closest('[data-agx]');
    if (x) {
      aksiPanel(x, aById(AG.pilih));
      return;
    }
    const g = e.target.closest('[data-ag]');
    if (g) viewAgenda(g.dataset.ag);
  };
  v.onclick = klik;
  act.onclick = klik;
  v.querySelector('#agMine').onchange = (e) => {
    AG.mine = e.target.checked;
    render();
  };
  const dI = act.querySelector('#agDay');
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
// tombol di panel rincian Jadwal: Tandai siap, Ubah jadwal, Salin undangan, Batalkan (klik dua kali)
async function aksiPanel(x, a) {
  if (!a) return;
  const k = x.dataset.agx;
  if (k === 'siap' || k === 'tolak') setLay(a.id, k === 'siap' ? 'siap' : 'ditolak');
  else if (k === 'ubah') newAgenda('', a);
  else if (k === 'salin') {
    const t = undangan(a);
    try {
      await navigator.clipboard.writeText(t);
      toast('Undangan tersalin.');
    } catch (e) {
      toast('Salin manual: ' + t);
    }
  } else if (k === 'batal') {
    if (!x.dataset.arm) {
      x.dataset.arm = '1';
      x.textContent = 'Klik lagi untuk membatalkan';
      return;
    }
    a.batal = true;
    AG.pilih = '';
    commit('membatalkan agenda', a.judul);
    toast('Agenda dibatalkan.');
  }
}
// cara kerja agenda, ditampilkan di Pengaturan › Panduan
function panduanAgenda() {
  return `<li>Tim yang hadir mendapat pengingat di Kotak masuk sehari sebelumnya dan pada hari H.</li><li>Pilih bentuk rapat: <b>Offline</b>, <b>Online</b>, atau <b>Hybrid</b>. Online dan hybrid wajib menyertakan tautan rapat; tombol <b>Buka tautan rapat</b> muncul di rincian agenda.</li><li>Rapat di kantor: centang <b>Minta ruangan ke admin</b>. Permintaannya masuk ke Kotak masuk admin (${esc(
    layananUsers()
      .map((u) => u.nama)
      .join(', '),
  )}), yang memilih ruangan per lantai (7, 8, 9) dan mengonfirmasi konsumsi saat menandai Siap.</li><li>Bila agenda dibuat oleh admin layanan sendiri, pemilihan ruangan (Tandai siap) langsung terbuka setelah jadwal disimpan, tanpa permintaan ke dirinya sendiri.</li><li>Rapat di luar kantor: tulis nama tempat dan alamatnya.</li><li>Perubahan jadwal (jam, tanggal, judul) disampaikan ke admin lewat WA; admin yang mengubahnya lewat tombol <b>Ubah jadwal</b> di rincian agenda.</li>`;
}
