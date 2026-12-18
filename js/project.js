// Project customer oriented (spec docs/spec-customer-oriented.md §6.1): Pengaturan › Stakeholder, Lokasi, Template tahap,
// form project (stakeholder & lokasi cari/tambah dengan cek mirip, template, minggu rencana tahap), daftar project di
// Pengaturan › Portofolio & project. Semua tulis lewat RPC (DB.tugas): tambah/ubah/gabung_stakeholder, tambah/ubah/
// gabung_lokasi, tambah_project, ubah_project, jadwalkan_target_kunci, simpan_template_milestone, urutkan_template.
// Hak menulis: Manager (is_manager()); semua peran melihat.

const JENIS_SH = [
  ['pln_group', 'PLN Group'],
  ['bumn_bumd', 'BUMN/BUMD'],
  ['swasta', 'Swasta'],
  ['pemerintah_regulator', 'Pemerintah/regulator'],
  ['akademisi_konsultan', 'Akademisi/konsultan'],
  ['bumdesa_koperasi_kelompok', 'BUMDesa/koperasi/kelompok'],
];
const JENIS_LOK = [
  ['pembangkit', 'Pembangkit'],
  ['kawasan_kabupaten', 'Kawasan/kabupaten'],
  ['fasilitas_pihak_lain', 'Fasilitas pihak lain'],
  ['lainnya', 'Lainnya'],
];
const STATUS_PROJ = [
  ['aktif', 'Aktif'],
  ['ditunda', 'Ditunda'],
  ['dihentikan', 'Dihentikan'],
];
const BATAS_MIRIP = 0.45; // sama dengan saran cari_stakeholder / cari_lokasi di server

// konfigurasi dua master (stakeholder, lokasi): satu set kode tampilan untuk keduanya
const MASTER = {
  sh: {
    judul: 'Stakeholder',
    kecil: 'stakeholder',
    jenis: JENIS_SH,
    alias: true,
    data: () => S.stakeholder || [],
    rpc: ['tambah_stakeholder', 'ubah_stakeholder', 'gabung_stakeholder'],
    dipakai: (g) => g.stakeholder || [],
  },
  lk: {
    judul: 'Lokasi',
    kecil: 'lokasi',
    jenis: JENIS_LOK,
    alias: false,
    data: () => S.lokasi || [],
    rpc: ['tambah_lokasi', 'ubah_lokasi', 'gabung_lokasi'],
    dipakai: (g) => g.lokasi || [],
  },
};
const MS = { sh: { q: '', j: '' }, lk: { q: '', j: '' } };

const isInisiatif = (g) => !!g && g.jenis === 'inisiatif';
const projectsOf = (pf) => subs(pf).filter(isInisiatif);
const masterAktif = (k) => MASTER[k].data().filter((x) => !x.gabung);
const masterById = (k, id) => MASTER[k].data().find((x) => x.id === id);
const jenisLabel = (k, j) => (MASTER[k].jenis.find((x) => x[0] === j) || [j, j])[1];
const templatById = (id) => (S.templat || []).find((t) => t.id === id);
const tahapOf = (tpl, semua) =>
  (S.tahapTpl || []).filter((m) => m.templat === tpl && (semua || m.aktif)).sort((a, b) => a.urutan - b.urutan);
const kunciOf = (prog) => (S.kunci || []).filter((x) => x.prog === prog).sort((a, b) => a.urutanTahap - b.urutanTahap);
const projDipakai = (k, id) => S.groups.filter((g) => isInisiatif(g) && !g.arsip && MASTER[k].dipakai(g).includes(id));

// ---- kemiripan nama (trigram seperti pg_trgm) ----
function trigram(s) {
  const set = new Set();
  String(s || '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .forEach((w) => {
      const x = '  ' + w + ' ';
      for (let i = 0; i < x.length - 2; i++) set.add(x.slice(i, i + 3));
    });
  return set;
}
function skorMirip(teks, nama) {
  const q = String(teks || '')
      .trim()
      .toLowerCase(),
    n = String(nama || '')
      .trim()
      .toLowerCase();
  if (q.length < 2 || !n) return 0;
  if (q === n) return 1;
  // teks yang diketik bagian dari nama (sedang mengetik) = sangat mirip; nama pendek di dalam teks panjang dinilai
  // lewat trigram agar "Pupuk Kujang Cikampk" lebih dekat ke "PT Pupuk Kujang Cikampek" daripada "Pupuk Kujang"
  if (n.includes(q)) return 0.9;
  const A = trigram(q),
    B = trigram(n);
  if (!A.size || !B.size) return 0;
  let s = 0;
  A.forEach((t) => B.has(t) && s++);
  // similarity (Jaccard) dan bagian teks yang ada di nama (mirip word_similarity)
  return Math.max(s / (A.size + B.size - s), A.size >= 4 ? (s / A.size) * 0.9 : 0);
}
// skor sebuah teks terhadap satu stakeholder/lokasi (nama + alias)
const skorItem = (teks, x) => Math.max(skorMirip(teks, x.nama), ...(x.alias || []).map((a) => skorMirip(teks, a)));
function cariMirip(k, teks, kecuali) {
  return masterAktif(k)
    .filter((x) => x.id !== kecuali)
    .map((x) => ({ x, skor: skorItem(teks, x) }))
    .filter((r) => r.skor >= BATAS_MIRIP)
    .sort((a, b) => b.skor - a.skor || a.x.nama.localeCompare(b.x.nama))
    .slice(0, 5);
}
// pasangan mirip di tabel master: untuk tiap baris, item lain yang paling mirip (nama ↔ nama/alias, dua arah)
function pasanganMirip(k) {
  const L = masterAktif(k),
    m = new Map();
  for (const a of L) {
    let best = null;
    for (const b of L) {
      if (a === b) continue;
      const s = Math.max(skorItem(a.nama, b), skorItem(b.nama, a));
      if (s >= BATAS_MIRIP && (!best || s > best.s)) best = { b, s };
    }
    if (best) m.set(a.id, best.b);
  }
  return m;
}

// ---- tab Stakeholder / Lokasi ----
function vStakeholder(v) {
  vMaster(v, 'sh');
}
function vLokasi(v) {
  vMaster(v, 'lk');
}
function vMaster(v, k) {
  v.dataset.v = k === 'sh' ? 'stakeholder' : 'lokasi';
  const C = MASTER[k],
    st = MS[k],
    mgr = mgrRecv(),
    mirip = pasanganMirip(k);
  if (mgr) {
    $('vact').innerHTML = `<button class="btn" type="button" data-mtambah>+ Tambah ${esc(C.kecil)}</button>`;
    $('vact').querySelector('[data-mtambah]').onclick = () => openMaster(k, null);
  }
  const L = masterAktif(k)
    .filter((x) => !st.j || x.jenis === st.j)
    .filter((x) => !st.q || skorItem(st.q, x) >= 0.3)
    .sort((a, b) => a.nama.localeCompare(b.nama));
  const baris = L.map((x) => {
    const n = projDipakai(k, x.id).length,
      mb = mirip.get(x.id);
    return `<tr${mb ? ' class="mrp"' : ''}><td><button class="lk tb-nama" type="button" data-mlihat="${esc(x.id)}">${esc(x.nama)}</button>${
      C.alias && x.alias.length ? `<div class="note">Alias: ${esc(x.alias.join(', '))}</div>` : ''
    }${
      mb
        ? `<div class="mrpk">Mirip: ${esc(mb.nama)}${mgr ? ` <button class="lk" type="button" data-mgabung="${esc(x.id)}|${esc(mb.id)}">Gabungkan</button>` : ''}</div>`
        : ''
    }</td><td data-l="Jenis">${esc(jenisLabel(k, x.jenis))}</td><td class="c" data-l="Project">${n}</td><td class="r">${
      mgr ? `<button class="btn g sm" type="button" data-mubah="${esc(x.id)}">Ubah</button>` : ''
    }</td></tr>`;
  }).join('');
  v.innerHTML = `<div class="panel"><div class="mbar"><label class="mcari">Cari<input type="search" id="mQ" value="${esc(st.q)}" placeholder="Nama${C.alias ? ' atau alias' : ''}"></label><label>Jenis<select id="mJ"><option value="">Semua jenis</option>${C.jenis
    .map(([a, b]) => `<option value="${a}"${st.j === a ? ' selected' : ''}>${esc(b)}</option>`)
    .join('')}</select></label><span class="note">${L.length} ${esc(C.kecil)}</span></div>${
    L.length
      ? `<div class="scroll"><table class="tkr mtbl"><thead><tr><th>Nama</th><th>Jenis</th><th class="c">Project</th><th></th></tr></thead><tbody>${baris}</tbody></table></div>`
      : `<p class="empty">${masterAktif(k).length ? 'Tidak ada yang cocok dengan saringan.' : 'Belum ada ' + esc(C.kecil) + '.'}</p>`
  }</div>`;
  const q = v.querySelector('#mQ');
  q.oninput = () => {
    st.q = q.value;
    const pos = q.selectionStart;
    vMaster(v, k);
    const q2 = v.querySelector('#mQ');
    q2.focus();
    q2.setSelectionRange(pos, pos);
  };
  v.querySelector('#mJ').onchange = (e) => {
    st.j = e.target.value;
    vMaster(v, k);
  };
  v.onclick = (e) => {
    const u = e.target.closest('[data-mubah]'),
      l = e.target.closest('[data-mlihat]'),
      gb = e.target.closest('[data-mgabung]');
    if (u) openMaster(k, u.dataset.mubah);
    else if (l) lihatMaster(k, l.dataset.mlihat);
    else if (gb) {
      const [a, b] = gb.dataset.mgabung.split('|');
      openGabung(k, a, b);
    }
  };
}
// isian nama + jenis (+ alias) dan kotak "Sudah ada yang mirip"; dipakai pop-up dan form project (inline)
function isianMaster(k, x, pre) {
  const C = MASTER[k];
  return `<label for="${pre}N">Nama ${esc(C.kecil)}<input id="${pre}N" maxlength="120" required value="${esc(x ? x.nama : '')}"></label>
<div class="mirip" id="${pre}Mr" hidden></div>
<div class="${C.alias ? 'g2' : ''}"><label for="${pre}J">Jenis ${k === 'sh' ? 'organisasi' : 'lokasi'}<select id="${pre}J" required><option value="">Pilih jenis</option>${C.jenis
    .map(([a, b]) => `<option value="${a}"${x && x.jenis === a ? ' selected' : ''}>${esc(b)}</option>`)
    .join('')}</select></label>${
    C.alias
      ? `<label for="${pre}A">Alias (opsional)<input id="${pre}A" maxlength="200" value="${esc(x ? x.alias.join(', ') : '')}" placeholder="mis. PKC, Pupuk Kujang"></label>`
      : ''
  }</div>`;
}
// cek mirip saat mengetik; onPakai(id) dipanggil saat tombol "Pakai ini" ditekan (null = tanpa tombol)
function ikatMirip(b, k, pre, kecuali, onPakai) {
  const n = b.querySelector('#' + pre + 'N'),
    box = b.querySelector('#' + pre + 'Mr');
  const cek = () => {
    const R = cariMirip(k, n.value, kecuali);
    box.hidden = !R.length;
    box.innerHTML = R.length
      ? `<b>Sudah ada ${esc(MASTER[k].kecil)} yang mirip</b><ul>${R.map(
          (r) =>
            `<li><span>${esc(r.x.nama)}${r.x.alias && r.x.alias.length ? ` <span class="note">(${esc(r.x.alias.join(', '))})</span>` : ''} <span class="note">· ${esc(jenisLabel(k, r.x.jenis))} · ${projDipakai(k, r.x.id).length} project</span></span>${
              onPakai ? `<button class="btn g sm" type="button" data-pakai="${esc(r.x.id)}">Pakai ini</button>` : ''
            }</li>`,
        ).join('')}</ul>`
      : '';
  };
  let t;
  n.addEventListener('input', () => {
    clearTimeout(t);
    t = setTimeout(cek, 150);
  });
  box.addEventListener('click', (e) => {
    const p = e.target.closest('[data-pakai]');
    if (p && onPakai) onPakai(p.dataset.pakai);
  });
  cek();
}
function bacaMaster(b, k, pre) {
  const nama = b.querySelector('#' + pre + 'N').value.trim(),
    jenis = b.querySelector('#' + pre + 'J').value,
    a = b.querySelector('#' + pre + 'A');
  const alias = a
    ? a.value
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean)
    : [];
  if (!nama) return { err: 'Nama ' + MASTER[k].kecil + ' wajib diisi.', f: '#' + pre + 'N' };
  if (!jenis) return { err: 'Pilih jenis ' + (k === 'sh' ? 'organisasi' : 'lokasi') + '.', f: '#' + pre + 'J' };
  return { nama, jenis, alias };
}
// pop-up tambah/ubah stakeholder atau lokasi (Manager)
function openMaster(k, id) {
  if (!mgrRecv()) return;
  const C = MASTER[k],
    x = id ? masterById(k, id) : null;
  modal(
    `<form id="mF">${head((x ? 'Ubah ' : 'Tambah ') + C.kecil)}${isianMaster(k, x, 'mf')}<p class="note bad fmsg" id="mM"></p>
<div class="row act"><button class="btn" type="submit">Simpan</button><button class="btn g" type="button" data-close>Batal</button></div></form>`,
    (b) => {
      ikatMirip(b, k, 'mf', id, x ? null : (pid) => (closeM(), lihatMaster(k, pid)));
      b.querySelector('#mF').onsubmit = (e) => {
        e.preventDefault();
        const r = bacaMaster(b, k, 'mf');
        if (r.err) return ((b.querySelector('#mM').textContent = r.err), b.querySelector(r.f).focus());
        if (!x) {
          const args = { p_nama: r.nama, p_jenis: r.jenis };
          if (C.alias) args.p_alias = r.alias;
          aksiTugas(b, C.rpc[0], args, 'menambah ' + C.kecil, r.nama, C.judul + ' tersimpan.');
          return;
        }
        const ch = {};
        if (r.nama !== x.nama) ch.nama = r.nama;
        if (r.jenis !== x.jenis) ch.jenis = r.jenis;
        if (C.alias && r.alias.join('|') !== x.alias.join('|')) ch.alias = r.alias;
        if (!Object.keys(ch).length) return closeM();
        aksiTugas(b, C.rpc[1], { p_id: x.id, p_perubahan: ch }, 'mengubah ' + C.kecil, r.nama, 'Tersimpan.');
      };
    },
  );
}
// rincian stakeholder/lokasi: semua project terkait
function lihatMaster(k, id) {
  const C = MASTER[k],
    x = masterById(k, id);
  if (!x) return;
  const P = projDipakai(k, id);
  modal(
    `${head(x.nama)}<p class="note">${esc(jenisLabel(k, x.jenis))}${C.alias && x.alias.length ? ' · Alias: ' + esc(x.alias.join(', ')) : ''}</p>
<h3 class="mh3">Project (${P.length})</h3>${
      P.length
        ? `<ul class="plist">${P.map(
            (g) =>
              `<li><span class="code">${esc(g.kode)}</span> ${esc(g.nama)} <span class="note">· ${esc(gById(g.parent)?.nama || '')} · ${esc(statusProjLabel(g.status))}${
                k === 'sh' && g.stakeholder[0] === id ? ' · stakeholder utama' : ''
              }</span></li>`,
          ).join('')}</ul>`
        : '<p class="empty">Belum dipakai di project mana pun.</p>'
    }<div class="row act">${mgrRecv() ? `<button class="btn g" type="button" id="mlU">Ubah</button>` : ''}<button class="btn g" type="button" data-close>Tutup</button></div>`,
    (b) => {
      b.querySelector('#mlU')?.addEventListener('click', () => openMaster(k, id));
    },
  );
}
// gabungkan dua stakeholder/lokasi: pilih yang dipertahankan
function openGabung(k, a, b0) {
  if (!mgrRecv()) return;
  const C = MASTER[k],
    A = masterById(k, a),
    B = masterById(k, b0);
  if (!A || !B) return;
  const opsi = (x, y, cek) =>
    `<label class="ck gbk"><input type="radio" name="gbKe" value="${esc(x.id)}"${cek ? ' checked' : ''}> Pertahankan <b>${esc(x.nama)}</b> <span class="note">(${projDipakai(k, x.id).length} project)</span>; ${esc(y.nama)} digabung ke dalamnya</label>`;
  const nA = projDipakai(k, a).length,
    nB = projDipakai(k, b0).length;
  modal(
    `<form id="gbF">${head('Gabungkan ' + C.kecil)}${opsi(B, A, nB >= nA)}${opsi(A, B, nB < nA)}
<p class="note">Semua project pindah ke ${esc(C.kecil)} yang dipertahankan${C.alias ? ', dan nama yang digabung menjadi alias' : ''}. Yang digabung tidak ditawarkan lagi. Penggabungan bersifat permanen.</p><p class="note bad fmsg"></p>
<div class="row act"><button class="btn" type="submit">Gabungkan</button><button class="btn g" type="button" data-close>Batal</button></div></form>`,
    (b) => {
      b.querySelector('#gbF').onsubmit = (e) => {
        e.preventDefault();
        const ke = b.querySelector('[name=gbKe]:checked').value,
          dari = ke === a ? b0 : a;
        aksiTugas(
          b,
          C.rpc[2],
          { p_dari: dari, p_ke: ke },
          'menggabungkan ' + C.kecil,
          masterById(k, dari).nama + ' → ' + masterById(k, ke).nama,
          C.judul + ' digabung.',
        );
      };
    },
  );
}

// ---- tab Template tahap ----
function vTemplate(v) {
  v.dataset.v = 'template';
  const mgr = mgrRecv(),
    sah = S.tplSah;
  if (mgr && !sah) {
    $('vact').innerHTML = '<button class="btn" type="button" data-sahkan>Sahkan template</button>';
    $('vact').querySelector('[data-sahkan]').onclick = () => {
      S.tplSah = { oleh: me.id, pada: new Date().toISOString() };
      commit('mengesahkan template tahap', 'Template tahap');
      toast('Template tahap disahkan.');
    };
  }
  v.innerHTML = `${
    sah
      ? `<p class="note tplsah">Disahkan ${esc(uName(sah.oleh))} · ${esc(dmy(String(sah.pada).slice(0, 10)))}. Perubahan tahap hanya berlaku untuk project yang dibuat sesudahnya.</p>`
      : '<p class="tplbel"><span class="lb wait">Perlu disahkan Manager</span> Tahap di bawah masih contoh awal. Periksa nama, outcome, dan bukti tiap tahap sebelum project nyata dibuat.</p>'
  }<div class="tplg">${(S.templat || [])
    .map((t) => {
      const L = tahapOf(t.id, true);
      const n = S.groups.filter((g) => isInisiatif(g) && !g.arsip && g.template === t.id).length;
      return `<div class="panel tplp"><div class="tplh"><h2>${esc(t.nama)}</h2><span class="note">${L.filter((m) => m.aktif).length} tahap · ${n} project</span>${
        mgr ? `<button class="btn g sm" type="button" data-ttambah="${esc(t.id)}">+ Tahap</button>` : ''
      }</div>${
        L.length
          ? `<ol class="tpll">${L.map(
              (m, i) =>
                `<li class="${m.aktif ? '' : 'mati'}"><span class="tpln">◆ ${m.urutan}</span><div><b>${esc(m.nama)}</b>${m.aktif ? '' : ' <span class="lb">Nonaktif</span>'}<div class="note">${esc(m.outcome)}</div><div class="note">${
                  m.buktiWajib ? 'Bukti wajib' + (m.buktiKet ? ': ' + esc(m.buktiKet) : '') : 'Bukti tidak wajib'
                }</div></div>${
                  mgr
                    ? `<div class="acts"><button class="btn g sm" type="button" data-tnaik="${esc(m.id)}" aria-label="Naikkan tahap ${m.urutan}" title="Naikkan" ${i ? '' : 'disabled'}>↑</button><button class="btn g sm" type="button" data-tturun="${esc(m.id)}" aria-label="Turunkan tahap ${m.urutan}" title="Turunkan" ${i < L.length - 1 ? '' : 'disabled'}>↓</button><button class="btn g sm" type="button" data-tubah="${esc(m.id)}">Ubah</button></div>`
                    : ''
                }</li>`,
            ).join('')}</ol>`
          : '<p class="empty">Tanpa tahap. Project dengan template ini tidak punya target kunci.</p>'
      }</div>`;
    })
    .join('')}</div>`;
  v.onclick = (e) => {
    const tb = e.target.closest('[data-ttambah]'),
      ub = e.target.closest('[data-tubah]'),
      ur = e.target.closest('[data-tnaik],[data-tturun]');
    if (tb) openTahap(null, tb.dataset.ttambah);
    else if (ub) openTahap(ub.dataset.tubah);
    else if (ur) {
      const m = (S.tahapTpl || []).find((x) => x.id === (ur.dataset.tnaik || ur.dataset.tturun)),
        L = tahapOf(m.templat, true),
        i = L.indexOf(m),
        j = i + (ur.dataset.tnaik ? -1 : 1);
      if (j < 0 || j >= L.length) return;
      [L[i], L[j]] = [L[j], L[i]];
      DB.tugas('urutkan_template', { p_template_id: m.templat, p_ids: L.map((x) => x.id) })
        .then(() => {
          addLog('mengubah urutan tahap', templatById(m.templat)?.nama || m.templat);
          save();
        })
        .catch((er) => toast(er.message));
    }
  };
}
function openTahap(id, tpl) {
  if (!mgrRecv()) return;
  const m = id ? (S.tahapTpl || []).find((x) => x.id === id) : null,
    t = templatById(m ? m.templat : tpl);
  modal(
    `<form id="thF">${head((m ? 'Ubah tahap' : 'Tambah tahap') + ' · ' + (t ? t.nama : ''))}
<label for="thN">Nama tahap<input id="thN" maxlength="120" required value="${esc(m ? m.nama : '')}"></label>
<label for="thO">Outcome<textarea id="thO" rows="2" maxlength="500" required>${esc(m ? m.outcome : '')}</textarea></label>
<label class="ck"><input type="checkbox" id="thB" ${!m || m.buktiWajib ? 'checked' : ''}> Bukti wajib saat ditandai tercapai</label>
<label for="thK">Jenis bukti (opsional)<input id="thK" maxlength="200" value="${esc(m ? m.buktiKet : '')}" placeholder="mis. Berita acara TVV"></label>
${m ? `<label class="ck"><input type="checkbox" id="thA" ${m.aktif ? 'checked' : ''}> Aktif (dipakai untuk project baru)</label>` : ''}
<p class="note">Perubahan hanya berlaku untuk project yang dibuat sesudahnya.</p><p class="note bad fmsg"></p>
<div class="row act"><button class="btn" type="submit">Simpan</button><button class="btn g" type="button" data-close>Batal</button></div></form>`,
    (b) => {
      b.querySelector('#thF').onsubmit = (e) => {
        e.preventDefault();
        const nama = b.querySelector('#thN').value.trim(),
          out = b.querySelector('#thO').value.trim();
        if (!nama || !out) return (b.querySelector('.fmsg').textContent = 'Nama tahap dan outcome wajib diisi.');
        aksiTugas(
          b,
          'simpan_template_milestone',
          {
            p_id: m ? m.id : null,
            p_template_id: t.id,
            p_nama: nama,
            p_outcome_baku: out,
            p_bukti_wajib: b.querySelector('#thB').checked,
            p_bukti_ket: b.querySelector('#thK').value.trim(),
            p_aktif: m ? b.querySelector('#thA').checked : true,
          },
          m ? 'mengubah tahap template' : 'menambah tahap template',
          t.nama + ' · ' + nama,
          'Tahap tersimpan.',
        );
      };
    },
  );
}

// ---- daftar project di Pengaturan › Portofolio & project ----
const statusProjLabel = (s) => (STATUS_PROJ.find((x) => x[0] === s) || [s, s])[1];
function barisProject(s) {
  const sh = (s.stakeholder || []).map((id) => masterById('sh', id)).filter(Boolean),
    lk = (s.lokasi || []).map((id) => masterById('lk', id)).filter(Boolean),
    t = templatById(s.template),
    K = kunciOf(s.id),
    lulus = K.filter((x) => x.hasil === 'tercapai').reduce((a, x) => Math.max(a, x.urutanTahap), 0);
  return `<div class="sgl prj${s.status !== 'aktif' ? ' pudar' : ''}"><span class="code">${esc(s.kode)}</span><div><b>${esc(s.nama)}</b>${
    s.status !== 'aktif' ? ` <span class="lb wait">${esc(statusProjLabel(s.status))}</span>` : ''
  }<div class="p">${[
    sh.length ? esc(sh[0].nama) + (sh.length > 1 ? ' +' + (sh.length - 1) : '') : '',
    lk.map((x) => esc(x.nama)).join(', '),
    s.picProj ? 'PIC ' + esc(uName(s.picProj)) : '',
    t ? esc(t.nama) + (K.length ? ' · tahap ' + lulus + '/' + K.length : '') : '',
  ]
    .filter(Boolean)
    .join(
      ' · ',
    )}</div>${s.status !== 'aktif' && s.alasanStatus ? `<div class="p">Alasan: ${esc(s.alasanStatus)}</div>` : ''}</div><div class="acts">${
    mgrRecv() ? `<button class="btn g sm" type="button" data-pubah="${esc(s.id)}">Ubah</button>` : ''
  }</div></div>`;
}

// ---- form project (Manager) ----
function openProject(id, pf) {
  if (!mgrRecv()) return;
  const g = id ? gById(id) : null;
  if (id && !isInisiatif(g)) return;
  const F = {
    sh: g ? [...(g.stakeholder || [])] : [],
    lk: g ? [...(g.lokasi || [])] : [],
    tpl: g ? g.template : '',
    rencana: {},
  };
  const K = g ? kunciOf(g.id) : [],
    tplKunci = g && K.some((x) => x.hasil),
    adaAkt = g && S.tasks.some((t) => t.subgrup === g.id),
    mi = mingguIni(),
    maks = addDays(mi, 52 * 7 + 4);
  K.forEach((x) => {
    F.rencana[x.id] = x.minggu || '';
  });
  const pfOpts = tops()
    .map(
      (x) =>
        `<option value="${esc(x.id)}"${(g ? g.parent : pf) === x.id ? ' selected' : ''}>${esc(gLabel(x))}</option>`,
    )
    .join('');
  modal(
    `<form id="pjF" class="pjf">${head(g ? 'Ubah project ' + g.kode : 'Tambah project')}
<label for="pjN">Nama project<input id="pjN" maxlength="80" required value="${esc(g ? g.nama : '')}" placeholder="mis. BioCNG Belawan"></label>
<div class="g2"><label for="pjPf">Portofolio<select id="pjPf" required ${adaAkt ? 'disabled' : ''}><option value="">Pilih portofolio</option>${pfOpts}</select>${
      adaAkt ? '<span class="note">Tidak bisa diganti: project sudah punya activity.</span>' : ''
    }</label><label for="pjP">PIC project<select id="pjP" required>${userOpts(g ? g.picProj : '', 'Pilih PIC')}</select></label></div>
<fieldset class="pjm"><legend>Stakeholder</legend><div id="pjShL" class="pjch"></div>
<div class="pjc"><input id="pjShQ" type="search" autocomplete="off" aria-label="Cari stakeholder" placeholder="Cari atau tambah stakeholder"><div class="pjs" id="pjShS" hidden></div></div><div id="pjShB" class="pjbaru" hidden></div></fieldset>
<fieldset class="pjm"><legend>Lokasi</legend><div id="pjLkL" class="pjch"></div>
<div class="pjc"><input id="pjLkQ" type="search" autocomplete="off" aria-label="Cari lokasi" placeholder="Cari atau tambah lokasi"><div class="pjs" id="pjLkS" hidden></div></div><div id="pjLkB" class="pjbaru" hidden></div></fieldset>
${
  g
    ? `<div class="g2"><label for="pjSt">Status<select id="pjSt">${STATUS_PROJ.map(([a, b]) => `<option value="${a}"${g.status === a ? ' selected' : ''}>${esc(b)}</option>`).join('')}</select></label><label for="pjAl" id="pjAlW"${g.status === 'aktif' ? ' hidden' : ''}>Alasan<input id="pjAl" maxlength="500" value="${esc(g.alasanStatus || '')}"></label></div>`
    : ''
}
<fieldset class="pjm"><legend>Template tahap</legend><div class="tplk" role="radiogroup">${(S.templat || [])
      .filter((t) => t.aktif || t.id === F.tpl)
      .map(
        (t) =>
          `<label class="tplc"><input type="radio" name="pjT" value="${esc(t.id)}"${F.tpl === t.id ? ' checked' : ''}${tplKunci && t.id !== F.tpl ? ' disabled' : ''}><b>${esc(t.nama)}</b><span class="note">${tahapOf(t.id).length ? tahapOf(t.id).length + ' tahap' : 'Tanpa tahap'}</span></label>`,
      )
      .join(
        '',
      )}</div>${tplKunci ? '<p class="note">Template terkunci: sudah ada tahap yang tercapai atau diputuskan.</p>' : ''}<div id="pjTh"></div></fieldset>
<p class="note bad fmsg" id="pjM"></p>
<div class="row act"><button class="btn" type="submit">Simpan</button><button class="btn g" type="button" data-close>Batal</button></div></form>`,
    (b) => {
      const q = (s) => b.querySelector(s),
        msg = q('#pjM');
      // daftar terpilih (chip); stakeholder pertama = Utama, bisa diurutkan
      const gambarChip = (k) => {
        const L = F[k],
          el = q(k === 'sh' ? '#pjShL' : '#pjLkL');
        el.innerHTML = L.length
          ? L.map((id, i) => {
              const x = masterById(k, id);
              return `<span class="pjchip">${k === 'sh' && i === 0 ? '<span class="lb run">Utama</span>' : ''}${esc(x ? x.nama : '?')}${
                k === 'sh' && i
                  ? `<button class="lk" type="button" data-pnaik="${k}|${i}" aria-label="Jadikan lebih utama" title="Naikkan">↑</button>`
                  : ''
              }<button class="x" type="button" data-phapus="${k}|${i}" aria-label="Hapus ${esc(x ? x.nama : '')}">×</button></span>`;
            }).join('')
          : `<span class="note">Belum ada ${k === 'sh' ? 'stakeholder' : 'lokasi'} dipilih.</span>`;
      };
      const pilih = (k, id) => {
        if (!F[k].includes(id)) F[k].push(id);
        const pre = k === 'sh' ? '#pjSh' : '#pjLk';
        q(pre + 'Q').value = '';
        q(pre + 'S').hidden = true;
        q(pre + 'B').hidden = true;
        q(pre + 'B').innerHTML = '';
        gambarChip(k);
      };
      // saran saat mengetik + tombol tambah baru (isian inline, dengan cek mirip)
      const ikatCari = (k) => {
        const pre = k === 'sh' ? '#pjSh' : '#pjLk',
          inp = q(pre + 'Q'),
          box = q(pre + 'S');
        const saran = () => {
          const t = inp.value.trim();
          if (t.length < 2) return (box.hidden = true);
          const R = masterAktif(k)
            .filter((x) => !F[k].includes(x.id))
            .map((x) => ({ x, s: skorItem(t, x) }))
            .filter((r) => r.s >= 0.3)
            .sort((a, z) => z.s - a.s)
            .slice(0, 6);
          box.hidden = false;
          box.innerHTML =
            R.map(
              (r) =>
                `<button type="button" class="pjo" data-ppilih="${esc(r.x.id)}">${esc(r.x.nama)}${r.x.alias && r.x.alias.length ? ` <span class="note">(${esc(r.x.alias.join(', '))})</span>` : ''} <span class="note">· ${esc(jenisLabel(k, r.x.jenis))}</span></button>`,
            ).join('') +
            `<button type="button" class="pjo baru" data-pbaru>+ Tambah ${esc(MASTER[k].kecil)} baru "${esc(t)}"</button>`;
        };
        inp.addEventListener('input', saran);
        inp.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            const f = box.querySelector('[data-ppilih]');
            if (f) pilih(k, f.dataset.ppilih);
          }
        });
        box.addEventListener('click', (e) => {
          const p = e.target.closest('[data-ppilih]');
          if (p) return pilih(k, p.dataset.ppilih);
          if (e.target.closest('[data-pbaru]')) bukaBaru(k, inp.value.trim());
        });
      };
      const bukaBaru = (k, nama) => {
        const pre = k === 'sh' ? 'pjSh' : 'pjLk',
          ib = 'nb' + k,
          w = q('#' + pre + 'B');
        q('#' + pre + 'S').hidden = true;
        w.hidden = false;
        w.innerHTML = `<b>Tambah ${esc(MASTER[k].kecil)} baru</b>${isianMaster(k, { nama, jenis: '', alias: [] }, ib)}<p class="note bad" id="${ib}M"></p><div class="row"><button class="btn sm" type="button" id="${ib}S">Simpan ${esc(MASTER[k].kecil)}</button><button class="btn g sm" type="button" id="${ib}X">Batal</button></div>`;
        ikatMirip(w, k, ib, null, (id) => pilih(k, id));
        w.querySelector('#' + ib + 'X').onclick = () => {
          w.hidden = true;
          w.innerHTML = '';
        };
        w.querySelector('#' + ib + 'S').onclick = async (e) => {
          const r = bacaMaster(w, k, ib);
          if (r.err) return ((w.querySelector('#' + ib + 'M').textContent = r.err), w.querySelector(r.f).focus());
          e.target.disabled = true;
          try {
            const args = { p_nama: r.nama, p_jenis: r.jenis };
            if (MASTER[k].alias) args.p_alias = r.alias;
            const x = await DB.tugas(MASTER[k].rpc[0], args);
            addLog('menambah ' + MASTER[k].kecil, r.nama);
            pilih(k, x.id);
          } catch (er) {
            e.target.disabled = false;
            w.querySelector('#' + ib + 'M').textContent = er.message;
          }
        };
        w.querySelector('#' + ib + 'N').focus();
      };
      b.addEventListener('click', (e) => {
        const h = e.target.closest('[data-phapus]'),
          n = e.target.closest('[data-pnaik]');
        if (h) {
          const [k, i] = h.dataset.phapus.split('|');
          F[k].splice(+i, 1);
          gambarChip(k);
        } else if (n) {
          const [k, i] = n.dataset.pnaik.split('|');
          [F[k][i - 1], F[k][i]] = [F[k][i], F[k][i - 1]];
          gambarChip(k);
        }
      });
      // daftar tahap template + minggu rencana (boleh kosong)
      const gambarTahap = () => {
        const w = q('#pjTh');
        if (!F.tpl) return (w.innerHTML = '');
        const sama = g && F.tpl === g.template,
          L = sama
            ? K.map((x) => ({ key: x.id, urutan: x.urutanTahap, nama: x.sasaran, hasil: x.hasil, minggu: x.minggu }))
            : tahapOf(F.tpl).map((m) => ({ key: 'u' + m.urutan, urutan: m.urutan, nama: m.nama, hasil: '' }));
        w.innerHTML = L.length
          ? `<p class="note">Minggu rencana tiap tahap (opsional, maks. 52 minggu ke depan).</p><ol class="pjtl">${L.map(
              (m) =>
                `<li><span>◆ ${m.urutan} ${esc(m.nama)}</span>${
                  m.hasil
                    ? `<span class="lb ${m.hasil === 'tercapai' ? 'ok' : 'bad'}">${m.hasil === 'tercapai' ? 'Tercapai' : 'Tidak tercapai'}</span>`
                    : `<label class="pjmg"><span class="sr">Minggu rencana ◆ ${m.urutan}</span><input type="date" data-rmg="${esc(m.key)}" min="${mi}" max="${maks}" value="${esc(F.rencana[m.key] || '')}"></label><span class="note" data-rlb="${esc(m.key)}">${F.rencana[m.key] ? esc(mgLabel(senin(F.rencana[m.key]))) : 'Belum dijadwalkan'}</span>`
                }</li>`,
            ).join('')}</ol>`
          : '<p class="note">Template ini tanpa tahap: project tidak punya target kunci.</p>';
      };
      b.addEventListener('change', (e) => {
        if (e.target.name === 'pjT') {
          F.tpl = e.target.value;
          gambarTahap();
        } else if (e.target.dataset.rmg) {
          F.rencana[e.target.dataset.rmg] = e.target.value;
          q(`[data-rlb="${e.target.dataset.rmg}"]`).textContent = e.target.value
            ? mgLabel(senin(e.target.value))
            : 'Belum dijadwalkan';
        } else if (e.target.id === 'pjSt') q('#pjAlW').hidden = e.target.value === 'aktif';
      });
      gambarChip('sh');
      gambarChip('lk');
      ikatCari('sh');
      ikatCari('lk');
      gambarTahap();
      q('#pjF').onsubmit = async (e) => {
        e.preventDefault();
        msg.textContent = '';
        const nama = q('#pjN').value.trim(),
          pf2 = q('#pjPf').value,
          pic = q('#pjP').value;
        if (!nama) return ((msg.textContent = 'Nama project wajib diisi.'), q('#pjN').focus());
        if (!pf2) return ((msg.textContent = 'Pilih portofolio.'), q('#pjPf').focus());
        if (!pic) return ((msg.textContent = 'Pilih PIC project.'), q('#pjP').focus());
        if (!F.sh.length) return ((msg.textContent = 'Stakeholder wajib diisi (minimal satu).'), q('#pjShQ').focus());
        if (!F.lk.length) return ((msg.textContent = 'Lokasi wajib diisi (minimal satu).'), q('#pjLkQ').focus());
        if (!F.tpl) return (msg.textContent = 'Pilih template tahap.');
        for (const [kk, d] of Object.entries(F.rencana))
          if (d && (d < mi || d > maks))
            return (msg.textContent = 'Minggu rencana tahap harus antara minggu ini dan 52 minggu ke depan.');
        const ganti = !g || F.tpl !== g.template;
        const rencana = {};
        if (ganti)
          tahapOf(F.tpl).forEach((m) => {
            if (F.rencana['u' + m.urutan]) rencana[m.urutan] = F.rencana['u' + m.urutan];
          });
        if (!g) {
          aksiTugas(
            b,
            'tambah_project',
            {
              p_portofolio_id: pf2,
              p_nama: nama,
              p_stakeholder: F.sh,
              p_lokasi: F.lk,
              p_pic_id: pic,
              p_template_id: F.tpl,
              p_rencana: rencana,
            },
            'menambah project',
            nama,
            (r) => 'Project ' + (r && r.kode ? r.kode + ' ' : '') + 'tersimpan.',
          );
          return;
        }
        const ch = {};
        if (nama !== g.nama) ch.nama = nama;
        if (pf2 !== g.parent) ch.portofolio_id = pf2;
        if (pic !== g.picProj) ch.pic_id = pic;
        if (F.sh.join() !== (g.stakeholder || []).join()) ch.stakeholder = F.sh;
        if (F.lk.slice().sort().join() !== (g.lokasi || []).slice().sort().join()) ch.lokasi = F.lk;
        const st = q('#pjSt').value,
          al = q('#pjAl').value.trim();
        if (st !== g.status) ch.status = st;
        if (st !== 'aktif' && al !== (g.alasanStatus || '')) ch.alasan_status = al;
        if (st !== 'aktif' && !al)
          return ((msg.textContent = 'Alasan wajib diisi bila project tidak aktif.'), q('#pjAl').focus());
        if (ganti) {
          ch.template_id = F.tpl;
          ch.rencana = rencana;
        }
        // jadwal target kunci yang ada (template tidak diganti): jadwalkan_target_kunci per tahap yang berubah
        const jadwal = ganti
          ? []
          : K.filter((x) => !x.hasil && (F.rencana[x.id] || '') !== (x.minggu || '')).map((x) => [x, F.rencana[x.id]]);
        if (!Object.keys(ch).length && !jadwal.length) return closeM();
        const btns = [...b.querySelectorAll('button')];
        btns.forEach((x) => (x.disabled = true));
        try {
          if (Object.keys(ch).length) await DB.tugas('ubah_project', { p_id: g.id, p_perubahan: ch });
          for (const [x, d] of jadwal) await DB.tugas('jadwalkan_target_kunci', { p_id: x.id, p_minggu: d || null });
          closeM();
          addLog('memperbarui project', g.kode + ' ' + nama);
          save();
          toast('Tersimpan.');
        } catch (er) {
          btns.forEach((x) => (x.disabled = false));
          msg.textContent = er.message;
        }
      };
    },
  );
}
