// Tugas: Kanban, Daftar, Tag, kartu tugas, dan editor tugas (Tambah/Ubah).
// Classic script: berbagi lingkup global dengan core.js, db.js, dan file js/ lain.
// ---- tugas: papan & daftar ----
const QK = {
  late: ['Lewat tenggat', isLate],
  block: ['Terkendala', (t) => t.status === 'block'],
  soon: ['Tenggat 7 hari', isSoon],
  done7: ['Selesai 7 hari', doneRecent],
};
function visible() {
  const q = TF.q.trim().toLowerCase(),
    k = QK[TF.quick];
  return S.tasks.filter(
    (t) =>
      inScope(t) &&
      (!TF.pic || t.pic === TF.pic) &&
      (!TF.mine || t.pic === me.id) &&
      (!TF.hide || t.status !== 'done') &&
      (!k || k[1](t)) &&
      (!q ||
        [
          t.judul,
          t.inisiatif,
          t.terkait,
          t.catatan,
          uName(t.pic),
          gById(t.subgrup)?.nama,
          tcode(t),
          (t.tags || []).join(' '),
        ]
          .join(' ')
          .toLowerCase()
          .includes(q)),
  );
}
function vTugas(v) {
  if (v.dataset.v !== 'tugas') {
    v.dataset.v = 'tugas';
    v.innerHTML = `<div class="bar"><input id="tq" type="search" placeholder="Cari kode, tugas, #tag, mitra…" aria-label="Cari tugas"><select id="tpic" aria-label="Saring PIC"></select><label class="ck"><input type="checkbox" id="tmine"> Tugas saya</label><label class="ck"><input type="checkbox" id="thide"> Sembunyikan selesai</label><button class="btn g" type="button" id="tcopy">Bahan rakor</button><button class="btn y" type="button" id="tadd">+ Tambah tugas</button></div><div class="bar" id="tinfo"></div><div class="chips" id="ttags" style="margin-bottom:12px"></div><div id="tbody"></div>`;
    $('tq').value = TF.q;
    let qT;
    $('tq').oninput = (e) => {
      clearTimeout(qT);
      qT = setTimeout(() => {
        TF.q = e.target.value;
        drawTasks();
      }, 150);
    };
    $('tpic').onchange = (e) => {
      TF.pic = e.target.value;
      if (TF.pic) TF.mine = false;
      drawTasks();
    };
    $('tmine').onchange = (e) => {
      TF.mine = e.target.checked;
      if (TF.mine) TF.pic = '';
      drawTasks();
    };
    $('thide').onchange = (e) => {
      TF.hide = e.target.checked;
      drawTasks();
    };
    $('tadd').onclick = () => openTask(null);
    $('tcopy').onclick = () => rakor();
    $('tinfo').onclick = (e) => {
      if (e.target.closest('[data-clr]')) {
        TF.quick = '';
        drawTasks();
      }
    };
    const b = $('tbody');
    b.onclick = (e) => {
      if (e.target.closest('[data-hist]')) {
        go('riwayat');
        return;
      }
      const qa = e.target.closest('[data-qa]');
      if (qa) {
        const t = tById(qa.dataset.qid);
        if (!t) return;
        if (qa.dataset.qa === 'run') {
          setStatus(t, 'run');
          toast('Status diubah ke On progress.');
          return;
        }
        openTask(t.id, { status: qa.dataset.qa === 'done' ? 'done' : 'block' });
        return;
      }
      const mg2 = e.target.closest('[data-merge]');
      if (mg2) {
        const [fr, to] = mg2.dataset.merge.split('|');
        let n = 0;
        S.tasks.forEach((t) => {
          if ((t.tags || []).includes(fr)) {
            t.tags = [...new Set(t.tags.map((x) => (x === fr ? to : x)))];
            n++;
          }
        });
        commit('menggabungkan tag ' + fr + ' ke ' + to + ' (' + n + ' tugas)', '');
        toast('Tag ' + fr + ' digabung ke ' + to + '.');
        return;
      }
      const tg = e.target.closest('[data-tag]');
      if (tg) {
        if (TF.layout === 'tagar') TF.layout = 'papan';
        TF.q = tg.dataset.tag;
        $('tq').value = TF.q;
        drawTasks();
        return;
      }
      const c = e.target.closest('[data-id]');
      if (c) openTask(c.dataset.id);
    };
    $('ttags').onclick = (e) => {
      const tg = e.target.closest('[data-tag]');
      if (!tg) return;
      TF.q = TF.q === tg.dataset.tag ? '' : tg.dataset.tag;
      $('tq').value = TF.q;
      drawTasks();
    };
    b.onkeydown = (e) => {
      const c = e.target.closest('[data-id]');
      if (c && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        openTask(c.dataset.id);
      }
    };
    b.ondragstart = (e) => {
      const c = e.target.closest('.cd');
      if (c) e.dataTransfer.setData('text/plain', c.dataset.id);
    };
    b.ondragover = (e) => {
      const z = e.target.closest('.cl');
      if (!z) return;
      e.preventDefault();
      b.querySelectorAll('.cl.over').forEach((x) => x !== z && x.classList.remove('over'));
      z.classList.add('over');
    };
    b.ondragleave = (e) => {
      const z = e.target.closest('.cl');
      if (z && !z.contains(e.relatedTarget)) z.classList.remove('over');
    };
    b.ondrop = (e) => {
      const z = e.target.closest('.cl');
      if (!z) return;
      e.preventDefault();
      z.classList.remove('over');
      const t = tById(e.dataTransfer.getData('text/plain'));
      if (!t || t.status === z.dataset.st) return;
      if (!can.edit(t)) {
        toast('Anda tidak punya hak mengubah tugas ini.');
        return;
      }
      if (z.dataset.st === 'block' || z.dataset.st === 'done' || z.dataset.st === 'review') {
        openTask(t.id, { status: z.dataset.st === 'review' ? 'done' : z.dataset.st });
        toast(
          z.dataset.st === 'block'
            ? 'Isi alasan terkendala dan apa yang dibutuhkan, lalu simpan.'
            : 'Isi hasil atau bukti selesai, lalu simpan.',
        );
        return;
      }
      setStatus(t, z.dataset.st);
    };
  }
  drawTasks();
}
function setStatus(t, st) {
  const now = new Date().toISOString();
  if (st !== 'block') t.terhambatSejak = '';
  t.status = st;
  t.diubahOleh = me.id;
  t.diubahPada = now;
  t.selesaiPada = st === 'done' ? now : '';
  commit('mengubah status ke ' + stName(st), t.judul);
}
function card(t) {
  const st = t.langkah || [],
    sd = st.filter((x) => x.done).length,
    late = isLate(t),
    soon = isSoon(t),
    w = waiting(t);
  return `<article class="cd${late ? ' late' : ''}" draggable="${can.edit(t)}" data-id="${esc(t.id)}" tabindex="0" role="button" aria-label="${esc(t.judul)}"><div class="ct"><span class="code">${esc(tcode(t))}</span><span class="mp" style="--c:${esc(colorOf(t.subgrup))}">${esc(gById(t.subgrup)?.nama || '')}</span>${t.milestone ? '<span class="pri">Milestone</span>' : t.prioritas === 'tinggi' ? '<span class="pri">Prioritas tinggi</span>' : ''}</div><h3>${esc(t.judul)}</h3>${
    (t.tags || []).length
      ? `<div class="ct">${t.tags
          .slice(0, 4)
          .map((x) => `<button type="button" class="tgc" data-tag="${esc(x)}">${esc(x)}</button>`)
          .join('')}</div>`
      : ''
  }${t.acc === 'menunggu' ? '<p class="note warnc">Menunggu persetujuan durasi dari Manager</p>' : ''}${t.status === 'review' ? `<p class="note warnc">Menunggu review ${esc(uName(reviewerOf(t)))}</p>` : ''}${t.revisi && t.status !== 'done' && t.status !== 'review' ? `<p class="note bad">Perlu revisi: ${esc(t.revisi.teks.slice(0, 90))}</p>` : ''}<div class="cf"><span>${esc(uName(t.pic))}${isAsg(t) ? ` <span class="note">· dari ${esc(uName(t.ditugaskanOleh).split(' ')[0])}</span>` : ' <span class="ownc note">· inisiatif</span>'}</span>${t.tenggat ? `<span class="due${late ? ' bad' : soon ? ' warn' : ''}">${late ? 'Lewat · ' : ''}${dmy(t.tenggat)}</span>` : ''}</div>${isLate(t) ? `<p class="note ${lateDays(t) > TOL ? 'bad' : 'warnc'}">${lateDays(t) > TOL ? 'Lewat toleransi ' + TOL + ' hari · dieskalasi ke Manager' : 'Masa toleransi hari ke-' + lateDays(t) + ' dari ' + TOL}</p>` : ''}${(t.ext || 0) > 0 ? `<p class="note">Perpanjangan ${t.ext}/${MAXEXT}</p>` : ''}${shift(t) > 0 ? `<p class="note warnc">Bergeser +${shift(t)} hari dari tenggat awal ${dmy(t.baseline)}</p>` : ''}${t.status === 'block' && t.alasan ? `<p class="note bad">Terkendala: ${esc(t.alasan)}</p>` : ''}${w ? `<p class="note warnc">Menunggu ${esc(tcode(w))}</p>` : ''}${st.length ? `<div class="pbw"><span class="pb"><i style="width:${Math.round((sd / st.length) * 100)}%"></i></span>${sd}/${st.length} checklist</div>` : ''}${t.pic === me.id && can.edit(t) && (t.status === 'todo' || t.status === 'run' || t.status === 'block') ? `<div class="qa">${t.status === 'run' ? `<button type="button" class="btn sm" data-qa="done" data-qid="${esc(t.id)}">Tandai selesai…</button><button type="button" class="btn sm g" data-qa="block" data-qid="${esc(t.id)}">Terkendala…</button>` : `<button type="button" class="btn sm" data-qa="run" data-qid="${esc(t.id)}">${t.status === 'block' ? 'Lanjutkan' : 'Mulai'}</button>`}</div>` : ''}</article>`;
}
function drawTasks() {
  if (!$('tbody')) return;
  if (TF.layout === 'tagar' && me.role !== 'superadmin') TF.layout = 'papan';
  drawSub();
  $('view')
    .querySelectorAll('[data-lay]')
    .forEach((b) => b.setAttribute('aria-pressed', b.dataset.lay === TF.layout));
  $('tpic').innerHTML = userOpts(TF.pic, 'Semua anggota');
  $('tpic').value = TF.pic;
  $('tmine').checked = TF.mine;
  $('thide').checked = TF.hide;
  $('tadd').disabled = !anyCreate();
  const L = visible(),
    pr = { tinggi: 0, sedang: 1, rendah: 2 },
    sc = scope ? gById(scope) : null;
  $('tinfo').innerHTML =
    `<span class="note">${L.length} tugas${sc ? ' di ' + esc(gLabel(sc)) : ' di semua portofolio'}. ${me.role === 'viewer' ? 'Role Viewer hanya bisa melihat.' : TF.layout === 'papan' ? 'Seret kartu untuk mengubah status (hanya tugas yang boleh Anda ubah).' : 'Klik baris untuk membuka rincian.'}</span>${TF.quick ? `<button type="button" class="chip" aria-pressed="true" data-clr>Saringan: ${esc(QK[TF.quick][0])} ×</button>` : ''}`;
  {
    const cnt = {};
    S.tasks.filter(inScope).forEach((t) =>
      (t.tags || []).forEach((x) => {
        if (!['#rutin', '#prioritas', '#milestone', '#umum'].includes(x)) cnt[x] = (cnt[x] || 0) + 1;
      }),
    );
    const top = Object.entries(cnt)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 16);
    $('ttags').innerHTML = top.length
      ? '<span class="note" style="align-self:center">Tag populer:</span>' +
        top
          .map(
            ([k, n]) =>
              `<button type="button" class="chip" data-tag="${esc(k)}" aria-pressed="${TF.q === k}">${esc(k)} · ${n}</button>`,
          )
          .join('')
      : '';
  }
  if (TF.layout === 'tagar') {
    const T = S.tasks.filter(inScope),
      st = {};
    T.forEach((t) =>
      (t.tags || []).forEach((x) => {
        const o = (st[x] = st[x] || { n: 0, open: 0, g: {} });
        o.n++;
        if (t.status !== 'done') o.open++;
        const g = topId(t.subgrup);
        o.g[g] = (o.g[g] || 0) + 1;
      }),
    );
    const dom = (x) => Object.entries(st[x].g).sort((a, c) => c[1] - a[1])[0][0],
      keys = Object.keys(st);
    const gH = tops()
      .map((g) => {
        const L = keys.filter((x) => dom(x) === g.id).sort((a, c) => st[c].n - st[a].n);
        return L.length
          ? `<div class="panel"><div class="pgh" style="--c:${esc(g.warna)};margin:0 0 8px"><h2 style="margin:0;font-size:16px">${esc(gLabel(g))}</h2><span class="note">${L.length} tag</span></div><div class="chips">${L.map((x) => `<button type="button" class="chip" data-tag="${esc(x)}">${esc(x)} · ${st[x].n}${st[x].open ? ' (' + st[x].open + ' aktif)' : ''}</button>`).join('')}</div></div>`
          : '';
      })
      .join('');
    const nz = (x) => x.replace(/^(pltu|pltgu|pltmg|pltd|pt)-/, '').replace(/-?\d{4}$/, ''),
      sim = [];
    for (let i = 0; i < keys.length; i++)
      for (let j = i + 1; j < keys.length; j++) {
        const a = nz(keys[i].slice(1)),
          c = nz(keys[j].slice(1));
        if (a === c || (a.length >= 5 && c.length >= 5 && lev(a, c) <= 1))
          sim.push(st[keys[i]].n >= st[keys[j]].n ? [keys[j], keys[i]] : [keys[i], keys[j]]);
      }
    const sH = sim.length
      ? `<div class="panel"><h2>Tag mirip</h2><p class="note" style="margin-bottom:8px">Kemungkinan dua tag untuk hal yang sama.${me.role === 'superadmin' ? ' Gabungkan supaya pencarian tidak terpecah.' : ' Super Admin bisa menggabungkannya.'}</p><ul class="att">${sim
          .slice(0, 12)
          .map(
            ([fr, to]) =>
              `<li style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 0"><span class="tgc">${esc(fr)}</span><span class="note">${st[fr].n} tugas</span><span class="note">mirip</span><span class="tgc">${esc(to)}</span><span class="note">${st[to].n} tugas</span>${me.role === 'superadmin' ? `<button type="button" class="lk" data-merge="${esc(fr)}|${esc(to)}">Gabungkan ke ${esc(to)}</button>` : ''}</li>`,
          )
          .join('')}</ul></div>`
      : '';
    $('tbody').innerHTML =
      `<p class="note" style="margin-bottom:10px">Tag dikelompokkan otomatis menurut portofolio tempat tag itu paling sering dipakai. Klik tag untuk melihat tugasnya di papan.</p><div class="stackv">${gH || '<p class="empty">Belum ada tag.</p>'}${sH}</div>`;
    return;
  }
  if (TF.layout === 'daftar') {
    const rows = tops()
      .flatMap((g) => subs(g.id))
      .map((s) => {
        const a = L.filter((t) => t.subgrup === s.id).sort((x, y) =>
          (x.tenggat || '9').localeCompare(y.tenggat || '9'),
        );
        return a.length
          ? `<tr class="gr"><td colspan="7"><span class="code">${esc(s.kode)}</span> ${esc(s.nama)} ${hpill(s.id)}</td></tr>` +
              a
                .map((t) => {
                  const st = t.langkah || [];
                  return `<tr class="rw" data-id="${esc(t.id)}" tabindex="0"><td class="nw code">${esc(tcode(t))}</td><td><b>${esc(t.judul)}</b>${(t.tags || []).length ? '<br>' + t.tags.map((x) => `<button type="button" class="tgc" data-tag="${esc(x)}">${esc(x)}</button>`).join(' ') : ''}${t.milestone ? ' <span class="pri">Milestone</span>' : ''}${waiting(t) ? `<br><span class="note warnc">Menunggu ${esc(tcode(waiting(t)))}</span>` : ''}</td><td>${esc(uName(t.pic))}</td><td><span class="stp"><i class="dot st-${t.status}"></i>${stName(t.status)}</span></td><td class="nw">${dmy(t.mulai)}</td><td class="nw ${isLate(t) ? 'bad' : ''}">${dmy(t.tenggat)}</td><td class="nw">${st.length ? st.filter((x) => x.done).length + '/' + st.length : '—'}</td></tr>`;
                })
                .join('')
          : '';
      })
      .join('');
    $('tbody').innerHTML =
      `<div class="panel scroll" style="padding:0"><table><thead><tr><th>Kode</th><th>Tugas</th><th>PIC</th><th>Status</th><th>Mulai</th><th>Tenggat</th><th>Checklist</th></tr></thead><tbody>${rows || '<tr><td colspan="7" class="empty">Tidak ada tugas pada saringan ini.</td></tr>'}</tbody></table></div>`;
    return;
  }
  const d14 = addDays(today(), -14),
    oldDone = L.filter((t) => t.status === 'done' && (t.selesaiPada || '').slice(0, 10) < d14).length;
  $('tbody').innerHTML = `<div class="board">${ST.filter((s) => !(TF.hide && s[0] === 'done'))
    .map(([k, l]) => {
      const it = L.filter((t) => t.status === k && !(k === 'done' && (t.selesaiPada || '').slice(0, 10) < d14)).sort(
        k === 'done'
          ? (a, b) => (b.selesaiPada || '').localeCompare(a.selesaiPada || '')
          : (a, b) =>
              isLate(b) - isLate(a) ||
              (pr[a.prioritas] ?? 1) - (pr[b.prioritas] ?? 1) ||
              (a.tenggat || '9').localeCompare(b.tenggat || '9'),
      );
      return `<div class="col"><div class="ch"><i class="dot st-${k}"></i><b>${l}</b><span class="n"${k === 'done' ? ' title="Selesai 14 hari terakhir"' : ''}>${it.length}</span></div><div class="cl" data-st="${k}">${it.map(card).join('') || '<p class="empty">Kosong</p>'}${k === 'done' && oldDone ? `<button type="button" class="lk oldd" data-hist>${oldDone} tugas selesai lebih dari 14 hari lalu · lihat Riwayat</button>` : ''}</div></div>`;
    })
    .join('')}</div>`;
}
async function copySum() {
  const L = visible().filter((t) => t.status !== 'done'),
    by = {};
  L.forEach((t) => {
    (by[t.pic] = by[t.pic] || []).push(t);
  });
  let s =
    'Ringkasan Dashboard SPB per ' + dmy(today()) + (scope ? ' — ' + gLabel(gById(scope) || { nama: '' }) : '') + '\n';
  Object.keys(by)
    .sort((a, b) => uName(a).localeCompare(uName(b)))
    .forEach((p) => {
      s += '\n' + uName(p) + ':\n';
      by[p].forEach((t) => {
        s +=
          '- [' +
          tcode(t) +
          '] ' +
          t.judul +
          ' (' +
          stName(t.status) +
          (t.tenggat ? '; tenggat ' + dmy(t.tenggat) : '') +
          (isLate(t) ? '; LEWAT TENGGAT' : '') +
          ')\n';
      });
    });
  if (!L.length) s += '\nTidak ada tugas aktif pada saringan ini.\n';
  try {
    await navigator.clipboard.writeText(tr(s));
    toast('Ringkasan tersalin. Tempel di WhatsApp atau notulen rakor.');
  } catch (e) {
    modal(
      `${head('Salin ringkasan')}<p class="note">Salin teks berikut secara manual.</p><textarea readonly style="min-height:240px">${esc(s)}</textarea>`,
    );
  }
}
// ---- editor tugas ----
function renderSteps(b, ro) {
  b.querySelector('#fSteps').innerHTML =
    steps
      .map(
        (s, i) =>
          `<li class="${s.done ? 'on' : ''}"><label class="ck" style="flex:1"><input type="checkbox" data-i="${i}" ${s.done ? 'checked' : ''} ${ro ? 'disabled' : ''}><span>${esc(s.t)}</span></label>${ro ? '' : `<button type="button" class="x" style="width:36px;height:36px;font-size:20px" data-del="${i}" aria-label="Hapus langkah">×</button>`}</li>`,
      )
      .join('') || '<li class="note">Belum ada item checklist.</li>';
}
function openTask(id, pre) {
  const t = id ? tById(id) : null;
  if (id && !t) return;
  if (!t && !anyCreate()) {
    toast('Role Anda tidak bisa membuat tugas.');
    return;
  }
  const firstSub =
    (
      S.groups.find(
        (g) => g.parent && !g.arsip && can.create(g.id) && (scope ? g.id === scope || g.parent === scope : true),
      ) ||
      S.groups.find((g) => g.parent && !g.arsip && can.create(g.id)) ||
      {}
    ).id || '';
  const d = t
    ? Object.assign({}, t, pre && pre.status ? { status: pre.status } : {})
    : Object.assign(
        {
          judul: '',
          subgrup: firstSub,
          status: 'todo',
          prioritas: 'sedang',
          pic: me.role === 'viewer' ? '' : me.id,
          mulai: today(),
          tenggat: addDays(today(), MAXDUR),
          milestone: false,
          inisiatif: '',
          menunggu: '',
          terkait: '',
          tautan: '',
          catatan: '',
          langkah: [],
        },
        pre || {},
      );
  const selfOnly = !t && !can.assign();
  if (selfOnly) d.pic = me.id;
  const ro = !!t && !can.edit(t),
    dis = ro ? 'disabled' : '',
    lockP = !!t && !ro && !can.pic(t),
    lockC = !!t && !ro && !can.core(t),
    disP = ro || lockP ? 'disabled' : '',
    disC = ro || lockC ? 'disabled' : '',
    disJ = ro || (lockC && !(t && t.pic === me.id && t.status !== 'done' && t.status !== 'review')) ? 'disabled' : '',
    msOk = can.ms(d.subgrup || ''),
    lockMs = !!d.milestone && !msOk,
    disD = ro || lockMs ? 'disabled' : '';
  steps = (d.langkah || []).map((x) => ({ ...x }));
  const deps = S.tasks
    .filter((x) => x.id !== (t && t.id) && topId(x.subgrup) === topId(d.subgrup))
    .sort((a, b) => tcode(a).localeCompare(tcode(b), undefined, { numeric: true }));
  const stH = `<label for="fSt">Status<select id="fSt" ${dis}>${ST.map(([k, l]) => `<option value="${k}"${d.status === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>`;
  const linkH =
    t && /^https:\/\//i.test(t.tautan || '')
      ? `<a href="${esc(t.tautan)}" target="_blank" rel="noopener" style="color:var(--run);font-weight:700">Buka tautan dokumen</a>`
      : '';
  modal(
    `<form id="tF">${head(t ? (ro ? 'Rincian tugas' : 'Ubah tugas') + ' ' + tcode(t) : 'Tambah tugas')}${ro ? '<p class="note">Anda hanya bisa melihat tugas ini. Yang bisa mengubah: PIC, pembuat, pemberi tugas, atau Manager.</p>' : ''}
<label for="fJ">${t ? 'Judul tugas' : 'Apa yang dikerjakan?'}<input id="fJ" maxlength="160" required value="${esc(d.judul)}" placeholder="mis. Negosiasi harga kontrak cangkang PLTU Suralaya" ${disJ}></label>
<div class="g3"><label for="fPic">PIC<select id="fPic" ${disP} ${selfOnly ? 'disabled' : ''}>${userOpts(d.pic, 'Belum ditentukan')}</select></label><label for="fT">Tenggat<input type="date" id="fT" value="${esc(d.tenggat)}" ${disD}></label>${t ? stH : ''}</div>
${lockP && t.status !== 'done' && t.status !== 'review' ? `<p class="note">${lockC ? (t.pic === me.id ? 'Program dan PIC' : 'Judul, program, dan PIC') : 'PIC'} ditetapkan ${t.ditugaskanOleh ? esc(uName(t.ditugaskanOleh)) + ' sebagai pemberi tugas' : 'saat tugas dibuat'}. ${(S.req || []).some((r) => r.jenis === 'pic' && r.task === t.id && r.status === 'menunggu') ? '<b class="warnc">Pengalihan PIC sedang menunggu persetujuan Manager.</b>' : '<button type="button" class="lk" id="fAlih">Ajukan pengalihan PIC ke Manager</button>'}</p>` : ''}${t && (t.status === 'done' || t.status === 'review') && !ro ? '<p class="note">PIC tidak bisa diubah karena hasil sudah diserahkan.</p>' : ''}
${selfOnly ? '<p class="note">Tugas yang Anda buat menjadi tugas Anda sendiri. Penugasan ke anggota lain dilakukan Manager atau VP; minta bantuan rekan lewat kolom "dukungan yang dibutuhkan" saat menandai Terkendala.</p>' : ''}<p class="note" id="fHint" aria-live="polite"></p>
<div class="qsum" id="fSum"></div>
<div id="fBlk" class="steps" style="display:flex;flex-direction:column;gap:10px"><label for="fAl">Kendala <span class="note" id="fAlN">(wajib bila Terkendala; isi juga bila lewat tenggat)</span><input id="fAl" maxlength="200" value="${esc(d.alasan || '')}" ${dis}></label><label for="fBu">Dukungan yang dibutuhkan, dari siapa<input id="fBu" maxlength="200" value="${esc(d.butuh || '')}" placeholder="mis. data kontrak dari fungsi pengadaan" ${dis}></label></div>
<div id="fDn" class="steps"><label for="fH">Hasil (deliverable) dan kesimpulan (wajib) <span class="note">apa yang dihasilkan, apa artinya, dan tindak lanjutnya</span><textarea id="fH" maxlength="800" placeholder="mis. Nota dinas 123/2026 terkirim ke PLN Group. Target 2027 disepakati; tiga PLTU perlu tambahan pasokan, lanjut ke TOR." ${dis}>${esc(d.kesimpulan || d.hasil || '')}</textarea></label><div id="fDnL"></div>${needsReview(d.pic ? d : { pic: me.id }) && !(t && me.id === reviewerOf(t)) ? `<p class="note">Setelah disimpan, hasil dikirim ke ${esc(uName(reviewerOf(t || { pic: d.pic, ditugaskanOleh: '' })))} untuk review. Tugas dihitung selesai setelah hasilnya diterima. Inisiatif rutin yang diserahkan tepat waktu langsung diterima.</p>` : ''}</div>
<div id="fXr" class="steps" hidden><label for="fXw">Alasan perpanjangan untuk Manager<input id="fXw" maxlength="200" placeholder="mis. data dari unit belum masuk"></label></div>
<details class="more" id="fMore" ${ro ? 'open' : ''}><summary>Rincian lainnya <span class="note">program, tag, prioritas, tanggal mulai, milestone, dokumen, checklist</span></summary>
${t ? '' : stH}<div class="g2"><label for="fS">Program<select id="fS" ${disC}>${subOpts(d.subgrup, (s) => can.create(s.id))}</select></label><label for="fP">Prioritas<select id="fP" ${dis}>${[
      ['tinggi', 'Tinggi'],
      ['sedang', 'Sedang'],
      ['rendah', 'Rendah'],
    ]
      .map(([k, l]) => `<option value="${k}"${d.prioritas === k ? ' selected' : ''}>${l}</option>`)
      .join('')}</select></label></div>
<label for="fTg">Tag <span class="note">(kosongkan untuk diisi otomatis; minimal 3)</span><input id="fTg" maxlength="300" value="${esc((d.tags || []).join(' '))}" placeholder="#kontrak #pltu-suralaya #harga" ${dis}></label><div class="hits" id="fTgS"></div>
<div class="g2"><label for="fM0">Mulai<input type="date" id="fM0" value="${esc(d.mulai)}" ${disD}></label><label class="ck" style="align-self:end;min-height:44px"><input type="checkbox" id="fMs" ${d.milestone ? 'checked' : ''} ${ro || !msOk ? 'disabled' : ''}> Milestone</label></div>
<p class="note">${t && t.baseline ? `Tenggat awal (baseline): <b>${dmy(t.baseline)}</b>${shift(t) ? ` · bergeser ${shift(t) > 0 ? '+' : ''}${shift(t)} hari` : ''}. ` : ''}${t && !extFree(t) ? `Perpanjangan terpakai ${t.ext || 0}/${MAXEXT}. ` : ''}${!msOk ? 'Milestone diatur Manager.' : ''}</p>
${t && can.rebase() && !ro ? '<label class="ck"><input type="checkbox" id="fRb"> Jadikan tenggat ini sebagai tenggat awal baru (rebaseline)</label>' : ''}
<label for="fW">Dependensi: menunggu tugas lain selesai (opsional)<select id="fW" ${dis}><option value="">Tidak ada</option>${deps.map((x) => `<option value="${esc(x.id)}"${d.menunggu === x.id ? ' selected' : ''}>${esc(tcode(x) + ' ' + x.judul)}</option>`).join('')}</select></label>
<div class="g2"><label for="fR">Terkait (mitra, PLTU, nomor TOR/kontrak)<input id="fR" maxlength="160" value="${esc(d.terkait)}" ${dis}></label><div id="fLhome"><label for="fL" id="fLlab"><span id="fLt">Tautan dokumen</span><input id="fL" type="url" maxlength="400" placeholder="https://… tautan file di folder BUSDEV BIO Bu Anita" value="${esc(d.tautan)}" ${dis}></label></div></div>
<label for="fC">Catatan<textarea id="fC" maxlength="2000" ${dis}>${esc(d.catatan)}</textarea></label>
<fieldset class="steps"><legend>Checklist</legend><ul id="fSteps"></ul>${ro ? '' : '<div class="row"><input id="fSN" maxlength="200" placeholder="Tambah item checklist, lalu Enter" aria-label="Checklist baru"><button class="btn g sm" type="button" id="fSA">Tambah</button></div>'}</fieldset></details>
${t && (t.komentar || []).length ? `<fieldset class="steps"><legend>Riwayat review dan komentar</legend>${t.komentar.map((k) => `<p class="note"><b>${esc(uName(k.by))}</b> · ${esc(wib(k.at))}<br>${esc(k.teks)}</p>`).join('')}</fieldset>` : ''}${t && t.status === 'review' && (me.id === reviewerOf(t) || mgrRecv()) ? '<div class="row"><button class="btn" type="button" data-rv="ok">Terima hasil</button><button class="btn g" type="button" data-rv="back">Kembalikan dengan komentar</button></div>' : ''}${t && t.status === 'review' && !(me.id === reviewerOf(t) || mgrRecv()) ? `<p class="note warnc">Menunggu review ${esc(uName(reviewerOf(t)))}.</p>` : ''}
<p class="note">${t ? `Dibuat ${esc(uName(t.dibuatOleh))} · ${esc(wib(t.dibuatPada))} — terakhir diubah ${esc(uName(t.diubahOleh))} · ${esc(wib(t.diubahPada))}` : ''} ${linkH}</p>
<p class="note bad" id="fM"></p>
<div class="row act">${ro ? '<button class="btn g" type="button" data-close>Tutup</button>' : `<button class="btn" type="submit">Simpan</button><button class="btn g" type="button" data-close>Batal</button>${t && can.batal(t) ? '<button class="btn d" type="button" id="fD">Batalkan tugas</button>' : ''}${t && !can.batal(t) && t.status !== 'done' && t.status !== 'review' && (t.pic === me.id || can.edit(t)) ? ((S.req || []).some((r) => r.jenis === 'batal' && r.task === t.id && r.status === 'menunggu') ? '<span class="note warnc">Pembatalan menunggu Manager</span>' : '<button class="lk" type="button" id="fDr">Ajukan pembatalan ke Manager</button>') : ''}`}</div></form>`,
    (b) => {
      const fSt = b.querySelector('#fSt'),
        sync2 = () => {
          {
            const dn = fSt.value === 'done' || fSt.value === 'review',
              lab = b.querySelector('#fLlab');
            (dn ? b.querySelector('#fDnL') : b.querySelector('#fLhome')).appendChild(lab);
            b.querySelector('#fLt').textContent = dn ? 'Tautan bukti / evidence (wajib)' : 'Tautan dokumen';
          }
          const fTv = b.querySelector('#fT').value,
            lateNow = !!fTv && fTv < today() && fSt.value !== 'done' && fSt.value !== 'review';
          b.querySelector('#fBlk').hidden = !(fSt.value === 'block' || lateNow);
          b.querySelector('#fDn').hidden = fSt.value !== 'done' && fSt.value !== 'review';
        };
      fSt.addEventListener('change', sync2);
      b.querySelector('#fT').addEventListener('change', sync2);
      sync2();
      b.querySelectorAll('[data-rv]').forEach((x) => {
        x.onclick = () => {
          const ok = x.dataset.rv === 'ok';
          closeM();
          reviewTask(t.id, ok);
        };
      });
      renderSteps(b, ro);
      {
        const fS = b.querySelector('#fS'),
          fJ = b.querySelector('#fJ'),
          fT = b.querySelector('#fT'),
          fM0 = b.querySelector('#fM0'),
          fTg = b.querySelector('#fTg'),
          fMs = b.querySelector('#fMs'),
          hint = b.querySelector('#fHint'),
          sum = b.querySelector('#fSum');
        let touched = !!(t || (pre && pre.subgrup)),
          auto = false;
        fS.addEventListener('change', () => {
          if (!auto) touched = true;
        });
        const live = () => {
          if (!touched && !ro) {
            const g = guessSub(fJ.value, (x) => can.create(x.id));
            if (g && g !== fS.value) {
              auto = true;
              fS.value = g;
              fS.dispatchEvent(new Event('change'));
              auto = false;
            }
          }
          const sg = fS.value,
            have = parseTags(fTg.value),
            tg = have.length >= 3 ? have : fillTags(have, fJ.value + ' ' + b.querySelector('#fR').value, sg),
            sgo = gById(sg);
          sum.innerHTML = `<span class="note">Masuk ke</span> <b>${sgo ? esc(gLabel(sgo)) : '–'}</b>${t || touched ? '' : ' <span class="note">(ditebak dari judul)</span>'} <span class="note">· Tag${have.length >= 3 ? '' : ' otomatis'}</span> ${tg.map((x) => `<span class="tgc">${esc(x)}</span>`).join(' ')} ${ro ? '' : '<button type="button" class="lk" data-more>Ubah</button>'}`;
          const ten = fT.value,
            mul = fMs && fMs.checked ? ten : fM0.value;
          let h = '';
          if (
            !t &&
            ten &&
            mul &&
            !(fMs && fMs.checked) &&
            me.role !== 'superadmin' &&
            me.role !== 'pimpinan' &&
            dd(mul, ten) > MAXDUR
          )
            h = `Durasi ${dd(mul, ten)} hari, lebih dari ${MAXDUR} hari: tugas tersimpan dan dikirim ke Manager untuk persetujuan.`;
          else if (t && !extFree(t) && t.tenggat && ten && ten > t.tenggat) {
            const dl = dd(t.tenggat, ten);
            h =
              dl > TOL || (t.ext || 0) >= MAXEXT
                ? `Perpanjangan ${dl} hari perlu persetujuan Manager (batas ${TOL} hari per kali, ${MAXEXT} kali; terpakai ${t.ext || 0}).`
                : `Perpanjangan ke-${(t.ext || 0) + 1} dari ${MAXEXT} (maks. ${TOL} hari). Tenggat awal tetap dipakai untuk skor.`;
          } else if (t && isLate(t))
            h =
              lateDays(t) > TOL
                ? `Lewat tenggat ${lateDays(t)} hari, sudah dieskalasi ke Manager.`
                : `Lewat tenggat ${lateDays(t)} hari (toleransi ${TOL} hari). Geser tenggat atau tandai Terkendala bila ada kendala.`;
          hint.textContent = h;
          hint.className = 'note' + (h ? ' warnc' : '');
        };
        [fJ, fT, fM0, fTg, b.querySelector('#fR')].forEach((x) => x && x.addEventListener('input', live));
        [fS, fT, fM0, fMs].forEach((x) => x && x.addEventListener('change', live));
        live();
        sum.onclick = (e) => {
          if (e.target.closest('[data-more]')) {
            const m = b.querySelector('#fMore');
            m.open = true;
            fTg.focus();
          }
        };
      }
      b.querySelector('#fAlih')?.addEventListener('click', () => {
        closeM();
        askPic(t.id);
      });
      if (ro) return;
      {
        const inp = b.querySelector('#fTg'),
          box = b.querySelector('#fTgS'),
          drawS = () => {
            const have = new Set(parseTags(inp.value)),
              sg = b.querySelector('#fS').value,
              cnt = {};
            S.tasks.forEach((x) =>
              (x.tags || []).forEach((y) => {
                cnt[y] = (cnt[y] || 0) + (x.subgrup === sg ? 5 : 1);
              }),
            );
            const gs = guessTags([b.querySelector('#fJ').value, b.querySelector('#fR').value].join(' '), sg, '')
              .filter((x) => !have.has(x))
              .slice(0, 6);
            const pop = Object.entries(cnt)
              .sort((a, c) => c[1] - a[1])
              .map((x) => x[0])
              .filter((x) => !have.has(x) && !gs.includes(x))
              .slice(0, 6);
            const chip = (x) => `<button type="button" class="tgc" data-add="${esc(x)}">${esc(x)}</button>`;
            box.innerHTML = ro
              ? ''
              : (gs.length
                  ? '<span class="note">Tebakan:</span>' +
                    gs.map(chip).join('') +
                    (have.size < 3 ? '<button type="button" class="lk" data-auto>Isi otomatis</button>' : '')
                  : '') + (pop.length ? '<span class="note">Populer:</span>' + pop.map(chip).join('') : '');
          };
        drawS();
        inp.addEventListener('input', drawS);
        b.querySelector('#fS').addEventListener('change', drawS);
        const autoFill = () => {
          const have = parseTags(inp.value),
            g = guessTags(
              [b.querySelector('#fJ').value, b.querySelector('#fR').value].join(' '),
              b.querySelector('#fS').value,
              '',
            ).filter((x) => !have.includes(x));
          inp.value = [...have, ...g.slice(0, Math.max(0, 3 - have.length))].join(' ');
          drawS();
        };
        ['#fJ', '#fR'].forEach((s) => b.querySelector(s).addEventListener('input', drawS));
        box.onclick = (e) => {
          if (e.target.closest('[data-auto]')) {
            autoFill();
            return;
          }
          const x = e.target.closest('[data-add]');
          if (!x) return;
          inp.value = (inp.value.trim() + ' ' + x.dataset.add).trim();
          drawS();
        };
      }
      if (pre && pre.status)
        setTimeout(() => {
          (b.querySelector(pre.status === 'block' ? '#fAl' : '#fH') || {}).focus?.();
        }, 60);
      const ms = b.querySelector('#fMs'),
        m0 = b.querySelector('#fM0'),
        syncMs = () => {
          m0.disabled = ms.checked || lockMs;
        };
      ms.onchange = syncMs;
      syncMs();
      const add = () => {
        const i = b.querySelector('#fSN'),
          v = i.value.trim();
        if (!v) return;
        steps.push({ t: v, done: false });
        i.value = '';
        renderSteps(b, false);
        i.focus();
      };
      b.querySelector('#fSA').onclick = add;
      b.querySelector('#fSN').onkeydown = (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          add();
        }
      };
      b.querySelector('#fSteps').onchange = (e) => {
        const i = e.target.dataset.i;
        if (i != null) {
          steps[+i].done = e.target.checked;
          renderSteps(b, false);
        }
      };
      b.querySelector('#fSteps').onclick = (e) => {
        const x = e.target.closest('[data-del]');
        if (x) {
          steps.splice(+x.dataset.del, 1);
          renderSteps(b, false);
        }
      };
      b.querySelector('#fD')?.addEventListener('click', () => {
        closeM();
        askBatal(t.id, true);
      });
      b.querySelector('#fDr')?.addEventListener('click', () => {
        closeM();
        askBatal(t.id, false);
      });
      b.querySelector('#tF').onsubmit = (e) => {
        e.preventDefault();
        const m = b.querySelector('#fM'),
          v = (s) => b.querySelector(s).value.trim();
        const judul = v('#fJ'),
          sg = b.querySelector('#fS').value,
          link = v('#fL'),
          isMs = ms.checked,
          ten = b.querySelector('#fT').value,
          mul = isMs ? ten : b.querySelector('#fM0').value;
        if (!judul) {
          m.textContent = 'Judul tugas wajib diisi.';
          return;
        }
        if (!t && !can.assign() && b.querySelector('#fPic').value !== me.id) {
          m.textContent =
            'Anda hanya bisa membuat tugas untuk diri sendiri. Penugasan ke anggota lain dilakukan Manager atau VP.';
          return;
        }
        if (t && b.querySelector('#fPic').value !== t.pic && !can.pic(t)) {
          m.textContent =
            'PIC hanya bisa diganti Manager, atau VP untuk tugas yang ia berikan. Ajukan pengalihan ke Manager.';
          return;
        }
        if (!sg) {
          m.textContent = 'Pilih program.';
          b.querySelector('#fMore').open = true;
          return;
        }
        if (!t && !can.create(sg)) {
          m.textContent = 'Anda tidak bisa membuat tugas di program ini.';
          return;
        }
        if (t && sg !== t.subgrup && !can.create(sg)) {
          m.textContent = 'Anda tidak bisa memindahkan tugas ke program itu.';
          return;
        }
        if (isMs && !ten) {
          m.textContent = 'Milestone perlu tanggal tenggat.';
          return;
        }
        const tags0 = parseTags(v('#fTg')),
          tags = tags0.length >= 3 ? tags0 : fillTags(tags0, judul + ' ' + v('#fR'), sg);
        const accNeed =
          (!t || !t.tenggat) &&
          me.role !== 'superadmin' &&
          me.role !== 'pimpinan' &&
          !isMs &&
          mul &&
          ten &&
          dd(mul, ten) > MAXDUR;
        const st0 = b.querySelector('#fSt').value,
          al = v('#fAl'),
          hs = v('#fH');
        if (st0 === 'block' && !al) {
          m.textContent = 'Isi kendalanya.';
          return;
        }
        if ((st0 === 'done' || st0 === 'review') && !hs) {
          m.textContent = 'Isi hasil dan kesimpulan.';
          b.querySelector('#fH').focus();
          return;
        }
        if ((st0 === 'done' || st0 === 'review') && !link && !(t && t.status === 'done')) {
          m.textContent = 'Isi tautan bukti (evidence) supaya bisa ditelusuri dan dicek.';
          b.querySelector('#fL').focus();
          return;
        }
        if (isMs && !(t && t.milestone) && !can.ms(sg)) {
          m.textContent = 'Milestone hanya bisa dibuat oleh Manager.';
          return;
        }
        let extInc = 0,
          reqExt = null;
        if (t && !extFree(t) && t.tenggat && ten && ten > t.tenggat) {
          const dl = dd(t.tenggat, ten);
          if (dl > TOL || (t.ext || 0) >= MAXEXT) {
            const why = v('#fXw');
            if (!why) {
              m.textContent = `Perpanjangan ${dl} hari${(t.ext || 0) >= MAXEXT ? ' setelah ' + MAXEXT + ' kali perpanjangan' : ''} perlu persetujuan Manager. Isi alasan di bawah, lalu tekan Simpan lagi untuk mengajukan.`;
              b.querySelector('#fXr').hidden = false;
              b.querySelector('#fXw').focus();
              return;
            }
            reqExt = { dari: t.tenggat, ke: ten, alasan: why };
          } else extInc = 1;
        }
        if (mul && ten && mul > ten) {
          m.textContent = 'Tanggal mulai tidak boleh setelah tenggat.';
          return;
        }
        if (link && !/^https:\/\/\S+$/i.test(link)) {
          m.textContent = 'Tautan harus diawali https://';
          if (!(st0 === 'done' || st0 === 'review')) b.querySelector('#fMore').open = true;
          b.querySelector('#fL').focus();
          return;
        }
        const now = new Date().toISOString();
        let st = b.querySelector('#fSt').value;
        const pic0 = b.querySelector('#fPic').value,
          tmpT = {
            pic: pic0,
            ditugaskanOleh: t
              ? t.pic === pic0
                ? t.ditugaskanOleh
                : pic0 !== me.id
                  ? me.id
                  : ''
              : pic0 && pic0 !== me.id
                ? me.id
                : '',
          };
        let toReview = false,
          auto = false;
        if (
          (st === 'done' || st === 'review') &&
          !(t && t.status === 'done' && st === 'done') &&
          needsReview(tmpT) &&
          me.id !== reviewerOf(tmpT)
        ) {
          if (
            autoOk({
              ...tmpT,
              milestone: isMs,
              prioritas: b.querySelector('#fP').value,
              baseline: t ? t.baseline || t.tenggat : ten,
              tenggat: ten,
            })
          ) {
            st = 'done';
            auto = true;
          } else {
            st = 'review';
            toReview = true;
          }
        } else if (st === 'review') st = 'done';
        const doc = {
          judul,
          subgrup: sg,
          inisiatif: '',
          status: st,
          prioritas: b.querySelector('#fP').value,
          pic: b.querySelector('#fPic').value,
          mulai: mul,
          tenggat: ten,
          milestone: isMs,
          menunggu: b.querySelector('#fW').value,
          terkait: v('#fR'),
          tautan: link,
          catatan: v('#fC'),
          langkah: steps,
          alasan: st === 'block' || (ten && ten < today() && st !== 'done' && st !== 'review') ? v('#fAl') : '',
          butuh: st === 'block' || (ten && ten < today() && st !== 'done' && st !== 'review') ? v('#fBu') : '',
          kesimpulan: st === 'done' || st === 'review' ? v('#fH') : '',
          hasil: st === 'done' || st === 'review' ? v('#fH') : '',
          diubahOleh: me.id,
          diubahPada: now,
        };
        doc.terhambatSejak =
          st === 'block' ? (t && t.status === 'block' && t.terhambatSejak ? t.terhambatSejak : now) : '';
        const rb = b.querySelector('#fRb');
        doc.baseline = !t ? ten : rb && rb.checked ? ten : t.baseline || ten;
        if (reqExt) {
          doc.tenggat = t.tenggat;
          if (doc.mulai && doc.mulai > doc.tenggat) doc.mulai = t.mulai;
        }
        doc.tags = tags;
        if (auto) doc.autoTerima = now;
        else if (st !== 'done') doc.autoTerima = '';
        doc.acc = accNeed ? 'menunggu' : t ? t.acc || '' : '';
        if (accNeed) {
          doc.accOleh = '';
          doc.accPada = '';
          doc.accKe = '';
        }
        if (doc.pic && doc.pic !== me.id && (!t || t.pic !== doc.pic)) {
          doc.ditugaskanOleh = me.id;
          doc.ditugaskanPada = now;
          doc.diterima = '';
        }
        if (t) {
          doc.ext = (t.ext || 0) + extInc;
          if (extInc) doc.extLog = [...(t.extLog || []), { dari: t.tenggat, ke: ten, by: me.id, at: now }];
        } else {
          doc.ext = 0;
          doc.extLog = [];
        }
        if (t) {
          const ch = t.status !== st;
          if (judul !== t.judul) {
            doc.komentar = [
              ...(doc.komentar || t.komentar || []),
              { by: me.id, at: now, teks: 'Judul diubah dari "' + t.judul + '"' },
            ];
            doc.judulUbah = { dari: t.judul, oleh: me.id, at: now };
          }
          if (sg !== t.subgrup) doc.no = nextNo(sg);
          doc.selesaiPada = st === 'done' ? (t.status === 'done' ? t.selesaiPada : t.diajukanPada || now) : '';
          if (st === 'review' && t.status !== 'review') {
            doc.diajukanPada = now;
            doc.komentar = [...(t.komentar || []), { by: me.id, at: now, teks: 'Hasil diserahkan: ' + v('#fH') }];
          }
          if (st === 'done' && t.status !== 'done') {
            doc.reviewOleh = me.id;
            doc.reviewPada = now;
            doc.revisi = null;
          }
          const sh =
            t.tenggat && doc.tenggat && t.tenggat !== doc.tenggat
              ? ' (tenggat ' +
                dmy(t.tenggat) +
                ' → ' +
                dmy(doc.tenggat) +
                (extInc ? ', perpanjangan ' + doc.ext + '/' + MAXEXT : '') +
                ')'
              : '';
          const rbs = rb && rb.checked ? ' · rebaseline' : '';
          Object.assign(t, doc);
          if (reqExt) {
            S.req = S.req || [];
            S.req.push({ id: uid('r'), task: t.id, by: me.id, at: now, status: 'menunggu', ...reqExt });
            addLog('mengajukan perpanjangan ke Manager (' + dmy(reqExt.dari) + ' → ' + dmy(reqExt.ke) + ')', judul);
          }
          closeM();
          commit((ch ? 'mengubah status ke ' + stName(st) : 'memperbarui tugas') + sh + rbs, judul);
        } else {
          S.tasks.push({
            id: uid('t'),
            no: nextNo(sg),
            ...doc,
            selesaiPada: st === 'done' ? now : '',
            diajukanPada: st === 'review' ? now : '',
            komentar: st === 'review' ? [{ by: me.id, at: now, teks: 'Hasil diserahkan: ' + v('#fH') }] : [],
            revisi: null,
            reviewOleh: st === 'done' ? me.id : '',
            reviewPada: st === 'done' ? now : '',
            dibuatOleh: me.id,
            dibuatPada: now,
            dariCatatan: (pre && pre.dariCatatan) || '',
          });
          closeM();
          commit('menambah tugas', judul);
        }
        if (auto) {
          toast(
            'Selesai dan diterima otomatis (inisiatif rutin, tepat waktu). Manager masih bisa mengembalikan dalam 2 hari kerja.',
          );
          return;
        }
        if (toReview) {
          toast('Hasil dikirim ke ' + uName(reviewerOf(tmpT)) + ' untuk review.');
          return;
        }
        if (accNeed) {
          toast(
            'Tugas tersimpan. Durasi ' +
              dd(mul, ten) +
              ' hari melebihi ' +
              MAXDUR +
              ' hari, menunggu persetujuan Manager.',
          );
          return;
        }
        if (reqExt) {
          toast('Permintaan perpanjangan dikirim ke Manager. Tenggat tetap ' + dmy(t.tenggat) + ' sampai disetujui.');
          return;
        }
        const w = doc.menunggu && tById(doc.menunggu);
        toast(
          w && w.tenggat && mul && mul <= w.tenggat && w.status !== 'done'
            ? `Tersimpan. Perhatian: tugas ini dimulai sebelum ${tcode(w)} selesai.`
            : 'Tersimpan.',
        );
      };
    },
  );
}
