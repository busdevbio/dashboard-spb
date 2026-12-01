// Kotak masuk: pesan otomatis, review hasil tugas, pesan & penugasan, permintaan (batal, ganti PIC, perpanjangan).
// Classic script: berbagi lingkup global dengan core.js, db.js, dan file js/ lain.
// ---- kotak masuk ----
const snzd = (id) => {
  const m = (S.snz || {})[me.id] || {};
  return m[id] && m[id] > today();
};
function snooze(id, n) {
  S.snz = S.snz || {};
  (S.snz[me.id] = S.snz[me.id] || {})[id] = addDays(today(), n || 1);
  save();
}
function unsnooze(id) {
  if (S.snz && S.snz[me.id]) delete S.snz[me.id][id];
  save();
}
function allMsgs() {
  const L = allMsgs0();
  if (!me || me.role === 'viewer') return L;
  const td = today();
  L.forEach((m) => {
    if (m.id.startsWith('rvw:')) {
      const t = tById(m.id.split(':')[1]),
        w = t && t.diajukanPada ? wdays(t.diajukanPada.slice(0, 10), td) : 0;
      if (w > 1) {
        m.tag = 'Review lewat batas 1 hari kerja · ' + w + ' hari';
        m.c = 'lo';
      }
    }
  });
  if (mgrRecv())
    S.tasks.forEach((t) => {
      if (
        inScope(t) &&
        t.status === 'review' &&
        reviewerOf(t) !== me.id &&
        t.diajukanPada &&
        wdays(t.diajukanPada.slice(0, 10), td) > 1
      )
        L.push({
          id: 'rvl:' + t.id + ':' + t.diajukanPada,
          p: 1,
          tag: 'Review tertunda di ' + uName(reviewerOf(t)),
          c: 'mid',
          sg: t.subgrup,
          d: t.diajukanPada.slice(0, 10),
          teks: `${tcode(t)} ${t.judul} menunggu review ${uName(reviewerOf(t))} sejak ${dmy(t.diajukanPada.slice(0, 10))}.`,
          act: [['task', t.id, 'Buka tugas']],
        });
    });
  L.sort((a, b) => a.p - b.p || (a.d || '9').localeCompare(b.d || '9'));
  // lean: Manager hanya menerima pengecualian untuk tugas orang lain; masa toleransi, terkendala <=5 hari kerja,
  // milestone mendekat, dan "seharusnya mulai" ditangani PIC dan Admin Grup
  const mg = mgrRecv(),
    tk = (m) => {
      const p = m.id.split(':');
      return TASKMSG.includes(p[0]) ? p[1] : '';
    },
    hasAdm = (g) => S.users.some((u) => u.aktif && u.role === 'admin' && (u.grup || []).includes(g));
  const out = L.filter((m) => {
    const p = m.id.split(':')[0];
    if (mg && ['tol', 'blk', 'msn', 'start', 'latex'].includes(p)) {
      const t = tById(m.id.split(':')[1]);
      return !!t && t.pic === me.id;
    }
    if (p === 'note' && me.role === 'superadmin') {
      const n = S.notes.find((x) => x.id === m.id.split(':')[1]);
      if (!n) return false;
      const old = m.id.endsWith(':old');
      return mg ? old || !hasAdm(n.grup) : subs(n.grup).some((x) => x.pj === me.id);
    }
    return true;
  });
  // satu butir per tugas: ambil yang paling mendesak (daftar sudah urut)
  const seen = new Set();
  return out.filter((m) => {
    if (kindOf(m) !== 'act') return true;
    const t = tk(m);
    if (!t) return true;
    if (seen.has(t)) return false;
    seen.add(t);
    return true;
  });
}
const TASKMSG = ['esk', 'msl', 'eskl', 'latex', 'tol', 'blk', 'msn', 'start', 'extmax', 'soon', 'rev', 'asg', 'rvl'];
function allMsgs0() {
  if (!me || me.role === 'viewer') return [];
  const td = today(),
    sa = me.role === 'superadmin',
    adm = me.role === 'admin',
    L = [],
    mg = mgrRecv();
  const rel = (t) => mg || (adm && mine(t.subgrup)) || t.pic === me.id || (sa && t.dibuatOleh === me.id);
  const P = (o) => L.push(o);
  (S.pesan || []).forEach((p) => {
    if (p.ke.includes(me.id) && !(p.baca || {})[me.id])
      P({
        id: 'psn:' + p.id,
        p: 1,
        tag: 'Pesan dari ' + uName(p.dari),
        c: 'info',
        sg: '',
        d: p.at.slice(0, 10),
        teks: p.teks,
        act: [
          ['pread', p.id, 'Tandai sudah dibaca'],
          ['preply', p.id, 'Balas'],
        ],
      });
    if (p.dari === me.id)
      (p.balasan || []).forEach((r, i) =>
        P({
          id: 'rpl:' + p.id + ':' + i,
          p: 2,
          tag: 'Balasan dari ' + uName(r.by),
          c: 'info',
          sg: '',
          d: r.at.slice(0, 10),
          teks: r.teks + ' (atas pesan: ' + p.teks.slice(0, 80) + ')',
          act: [['pview', p.id, 'Lihat percakapan']],
        }),
      );
  });
  (S.req || []).forEach((r) => {
    if (r.jenis !== 'batal') return;
    const t = tById(r.task) || (S.batal || []).find((x) => x.id === r.task);
    if (!t) return;
    if (r.status === 'menunggu' && mg && tById(r.task))
      P({
        id: 'req:' + r.id,
        p: 0,
        tag: 'Permintaan pembatalan tugas',
        by: 'Diajukan oleh ' + uName(r.by),
        judul: tcode(t) + ' ' + t.judul,
        rows: [
          ['PIC', uName(t.pic)],
          ['Alasan', r.alasan || '-'],
        ],
        c: 'mid',
        sg: t.subgrup,
        d: r.at.slice(0, 10),
        teks: `${uName(r.by)} mengajukan pembatalan ${tcode(t)} ${t.judul} (PIC ${uName(t.pic)}). Alasan: ${r.alasan}.`,
        act: [
          ['rok', r.id, 'Setujui pembatalan'],
          ['rno', r.id, 'Tolak'],
          ['task', t.id, 'Buka tugas'],
        ],
      });
    if (r.by === me.id && r.status === 'ditolak')
      P({
        id: 'reqd:' + r.id,
        p: 2,
        tag: 'Pembatalan ditolak',
        c: 'lo',
        sg: t.subgrup,
        d: (r.diputus || '').slice(0, 10),
        teks: `Pengajuan pembatalan ${tcode(t)} ${t.judul} ditolak ${uName(r.oleh)}. Tugas tetap berjalan.`,
        act: [['task', t.id, 'Buka tugas']],
      });
  });
  (S.batal || []).forEach((t) => {
    if (!t.batalPada || Date.now() - new Date(t.batalPada).getTime() > 7 * 864e5 || t.batalOleh === me.id) return;
    if (t.pic === me.id || (mg && t.batalOleh !== me.id) || t.ditugaskanOleh === me.id)
      P({
        id: 'btl:' + t.id,
        p: 2,
        tag: 'Tugas dibatalkan',
        c: 'info',
        sg: t.subgrup,
        d: t.batalPada.slice(0, 10),
        teks: `${tcode(t)} ${t.judul} (PIC ${uName(t.pic)}) dibatalkan ${uName(t.batalOleh)}. Alasan: ${t.batalAlasan}.`,
        act: [['hist', '', 'Lihat Riwayat']],
      });
  });
  (S.req || []).forEach((r) => {
    if (r.jenis === 'batal') return;
    const t = tById(r.task);
    if (!t) return;
    if (r.jenis === 'pic') {
      if (r.status === 'menunggu' && mg)
        P({
          id: 'req:' + r.id,
          p: 0,
          tag: 'Permintaan pengalihan PIC',
          by: 'Diajukan oleh ' + uName(r.by),
          judul: tcode(t) + ' ' + t.judul,
          rows: [
            ['PIC', uName(r.dari) + ' → ' + uName(r.ke)],
            ['Alasan', r.alasan || '-'],
          ],
          c: 'mid',
          sg: t.subgrup,
          d: r.at.slice(0, 10),
          teks: `${uName(r.by)} mengusulkan ${tcode(t)} ${t.judul} dialihkan dari ${uName(r.dari)} ke ${uName(r.ke)}. Alasan: ${r.alasan}.`,
          act: [
            ['rok', r.id, 'Setujui'],
            ['rno', r.id, 'Tolak'],
            ['task', t.id, 'Buka tugas'],
          ],
        });
      if (r.by === me.id && r.status !== 'menunggu')
        P({
          id: 'reqd:' + r.id,
          p: 2,
          tag: 'Pengalihan PIC ' + r.status,
          c: r.status === 'disetujui' ? 'info' : 'lo',
          sg: t.subgrup,
          d: (r.diputus || '').slice(0, 10),
          teks: `Pengalihan ${tcode(t)} ${t.judul} ke ${uName(r.ke)} ${r.status} oleh ${uName(r.oleh)}.`,
          act: [['task', t.id, 'Buka tugas']],
        });
      if (r.status === 'disetujui' && r.dari === me.id && r.by !== me.id)
        P({
          id: 'reqd:' + r.id + ':lama',
          p: 2,
          tag: 'Tugas dialihkan',
          c: 'info',
          sg: t.subgrup,
          d: (r.diputus || '').slice(0, 10),
          teks: `${tcode(t)} ${t.judul} dialihkan dari Anda ke ${uName(r.ke)} oleh ${uName(r.oleh)}.`,
          act: [['task', t.id, 'Buka tugas']],
        });
      return;
    }
    if (r.status === 'menunggu' && mg)
      P({
        id: 'req:' + r.id,
        p: 0,
        tag: 'Permintaan perpanjangan',
        by: 'Diajukan oleh ' + uName(r.by),
        judul: tcode(t) + ' ' + t.judul,
        rows: [
          ['Tenggat', dmy(r.dari) + ' → ' + dmy(r.ke) + ' (+' + dd(r.dari, r.ke) + ' hari)'],
          ['Perpanjangan terpakai', (t.ext || 0) + '/' + MAXEXT],
          ['Alasan', r.alasan || '-'],
        ],
        c: 'mid',
        sg: t.subgrup,
        d: r.at.slice(0, 10),
        teks: `${uName(r.by)} meminta tenggat ${tcode(t)} ${t.judul} digeser dari ${dmy(r.dari)} ke ${dmy(r.ke)} (+${dd(r.dari, r.ke)} hari; perpanjangan terpakai ${t.ext || 0}/${MAXEXT}). Alasan: ${r.alasan}.`,
        act: [
          ['rok', r.id, 'Setujui'],
          ['rno', r.id, 'Tolak'],
          ['task', t.id, 'Buka tugas'],
        ],
      });
    if (r.by === me.id && r.status !== 'menunggu')
      P({
        id: 'reqd:' + r.id,
        p: 2,
        tag: 'Perpanjangan ' + r.status,
        c: r.status === 'disetujui' ? 'info' : 'lo',
        sg: t.subgrup,
        d: (r.diputus || '').slice(0, 10),
        teks: `Permintaan ${tcode(t)} ${t.judul} ke ${dmy(r.ke)} ${r.status} oleh ${uName(r.oleh)}.`,
        act: [['task', t.id, 'Buka tugas']],
      });
  });
  if (me.role === 'pimpinan') {
    S.tasks.forEach((t) => {
      if (
        t.judulUbah &&
        t.judulUbah.oleh !== me.id &&
        t.ditugaskanOleh === me.id &&
        Date.now() - new Date(t.judulUbah.at).getTime() < 7 * 864e5
      )
        P({
          id: 'jdl:' + t.id + ':' + t.judulUbah.at,
          p: 2,
          tag: 'Judul tugas diubah',
          c: 'info',
          sg: t.subgrup,
          d: t.judulUbah.at.slice(0, 10),
          teks: `${uName(t.judulUbah.oleh)} mengubah judul ${tcode(t)} dari "${t.judulUbah.dari}" menjadi "${t.judul}".`,
          act: [['task', t.id, 'Lihat tugas']],
        });
      if (
        (t.dibuatOleh === me.id || t.ditugaskanOleh === me.id) &&
        t.status === 'done' &&
        !(t.ack || {})[me.id] &&
        t.selesaiPada &&
        Date.now() - new Date(t.selesaiPada).getTime() < 14 * 864e5
      )
        P({
          id: 'vpd:' + t.id,
          p: 3,
          tag: 'Tugas dari Anda selesai',
          c: 'info',
          sg: t.subgrup,
          d: t.selesaiPada.slice(0, 10),
          teks: `${tcode(t)} ${t.judul} diselesaikan ${uName(t.pic)}. Hasil: ${t.hasil || '-'}.`,
          act: [
            ['tack', t.id, 'Tandai sudah dilihat'],
            ['task', t.id, 'Buka tugas'],
          ],
        });
    });
    S.tasks.forEach((t) => {
      if (t.status === 'review' && me.id === reviewerOf(t))
        P({
          id: 'rvw:' + t.id + ':' + (t.diajukanPada || ''),
          p: 0,
          tag: 'Review hasil',
          by: 'Diserahkan oleh ' + uName(t.pic),
          judul: tcode(t) + ' ' + t.judul,
          rows: rvwRows(t),
          c: 'mid',
          sg: t.subgrup,
          d: (t.diajukanPada || '').slice(0, 10),
          teks: `${uName(t.pic)} menyerahkan ${tcode(t)} ${t.judul}${t.tenggat ? ' (tenggat ' + dmy(t.tenggat) + ((t.diajukanPada || '').slice(0, 10) > t.tenggat ? ', diserahkan terlambat' : ', tepat waktu') + ')' : ''}. Hasil: ${t.hasil || '-'}.`,
          act: [
            ['rvok', t.id, 'Terima hasil'],
            ['rvback', t.id, 'Kembalikan dengan komentar'],
            ['task', t.id, 'Buka tugas'],
          ],
        });
    });
    agMsgs(P);
    return L.sort((a, b) => a.p - b.p || (a.d || '9').localeCompare(b.d || '9'));
  }
  agMsgs(P);
  {
    const wd = new Date(td + 'T00:00:00Z').getUTCDay();
    if ((wd === 4 || wd === 5) && workers().some((u) => u.id === me.id))
      P({
        id: 'lap:' + monday(td),
        p: 2,
        tag: 'Laporan mingguan',
        c: 'info',
        sg: '',
        d: td,
        teks: 'Laporan progres minggu ini beserta nilainya siap diunduh sebagai PDF.',
        act: [['lap', '', 'Unduh laporan']],
      });
  }
  S.tasks.forEach((t) => {
    if (!inScope(t)) return;
    if (
      t.judulUbah &&
      t.judulUbah.oleh !== me.id &&
      (t.ditugaskanOleh === me.id || (mg && !isAsg(t) && false)) &&
      Date.now() - new Date(t.judulUbah.at).getTime() < 7 * 864e5
    )
      P({
        id: 'jdl:' + t.id + ':' + t.judulUbah.at,
        p: 2,
        tag: 'Judul tugas diubah',
        c: 'info',
        sg: t.subgrup,
        d: t.judulUbah.at.slice(0, 10),
        teks: `${uName(t.judulUbah.oleh)} mengubah judul ${tcode(t)} dari "${t.judulUbah.dari}" menjadi "${t.judul}".`,
        act: [['task', t.id, 'Lihat tugas']],
      });
    if (mg && t.status === 'done' && t.autoTerima && wdays(t.autoTerima.slice(0, 10), td) <= 2 && t.pic !== me.id)
      P({
        id: 'auto:' + t.id + ':' + t.autoTerima,
        p: 2,
        tag: 'Diterima otomatis',
        c: 'info',
        sg: t.subgrup,
        d: t.autoTerima.slice(0, 10),
        teks: `${tcode(t)} ${t.judul} (${uName(t.pic)}) selesai tepat waktu dan diterima otomatis. ${t.kesimpulan || t.hasil || ''}`,
        act: [
          ['autoback', t.id, 'Kembalikan'],
          ['task', t.id, 'Lihat'],
        ],
      });
    if (
      !(mg && t.autoTerima) &&
      t.status === 'done' &&
      t.selesaiPada &&
      Date.now() - new Date(t.selesaiPada).getTime() < 7 * 864e5 &&
      t.pic !== me.id &&
      t.reviewOleh !== me.id &&
      (mg || t.dibuatOleh === me.id || t.ditugaskanOleh === me.id) &&
      !(t.ack || {})[me.id]
    )
      P({
        id: 'done:' + t.id,
        p: 2,
        tag: 'Tugas selesai',
        c: 'info',
        sg: t.subgrup,
        d: t.selesaiPada.slice(0, 10),
        teks: `${tcode(t)} ${t.judul} diselesaikan ${uName(t.pic)} pada ${dmy(t.selesaiPada.slice(0, 10))}. Hasil: ${t.hasil || '-'}.`,
        act: [
          ['tack', t.id, 'Tandai sudah dilihat'],
          ['task', t.id, 'Buka tugas'],
        ],
      });
    if (t.status === 'review' && me.id === reviewerOf(t))
      P({
        id: 'rvw:' + t.id + ':' + (t.diajukanPada || ''),
        p: 0,
        tag: 'Review hasil',
        by: 'Diserahkan oleh ' + uName(t.pic),
        judul: tcode(t) + ' ' + t.judul,
        rows: rvwRows(t),
        c: 'mid',
        sg: t.subgrup,
        d: (t.diajukanPada || '').slice(0, 10),
        teks: `${uName(t.pic)} menyerahkan ${tcode(t)} ${t.judul}${t.tenggat ? ' (tenggat ' + dmy(t.tenggat) + ((t.diajukanPada || '').slice(0, 10) > t.tenggat ? ', diserahkan terlambat' : ', tepat waktu') + ')' : ''}. Hasil: ${t.hasil || '-'}.`,
        act: [
          ['rvok', t.id, 'Terima hasil'],
          ['rvback', t.id, 'Kembalikan dengan komentar'],
          ['task', t.id, 'Buka tugas'],
        ],
      });
    if (t.status !== 'done' && t.status !== 'review' && t.pic === me.id && t.revisi)
      P({
        id: 'rev:' + t.id + ':' + t.revisi.at,
        p: 0,
        tag: 'Perlu revisi dari ' + uName(t.revisi.oleh),
        c: 'lo',
        sg: t.subgrup,
        d: t.tenggat || '9',
        teks: `${tcode(t)} ${t.judul}: ${t.revisi.teks}${t.tenggat ? ' · tenggat ' + dmy(t.tenggat) : ''}`,
        act: [['task', t.id, 'Buka tugas']],
      });
    if (
      t.status === 'done' &&
      t.pic === me.id &&
      t.reviewOleh &&
      t.reviewOleh !== me.id &&
      t.reviewPada &&
      Date.now() - new Date(t.reviewPada).getTime() < 7 * 864e5
    )
      P({
        id: 'rva:' + t.id,
        p: 2,
        tag: 'Hasil diterima',
        c: 'info',
        sg: t.subgrup,
        d: t.reviewPada.slice(0, 10),
        teks: `${tcode(t)} ${t.judul} diterima oleh ${uName(t.reviewOleh)}.`,
        act: [['task', t.id, 'Buka tugas']],
      });
    if (t.status !== 'done' && t.pic === me.id && t.ditugaskanOleh && t.ditugaskanOleh !== me.id && !t.diterima)
      P({
        id: 'asg:' + t.id + ':' + (t.ditugaskanPada || ''),
        p: 1,
        tag: 'Tugas baru dari ' + uName(t.ditugaskanOleh),
        c: 'info',
        sg: t.subgrup,
        d: t.tenggat || '9',
        teks: `${tcode(t)} ${t.judul}${t.tenggat ? ' · tenggat ' + dmy(t.tenggat) : ''}.${t.catatan ? ' ' + t.catatan.slice(0, 140) : ''}`,
        act: [
          ['tterima', t.id, 'Terima tugas'],
          ['task', t.id, 'Buka tugas'],
        ],
      });
    if (t.acc === 'menunggu' && mg)
      P({
        id: 'acc:' + t.id + ':' + t.tenggat,
        p: 0,
        tag: 'Persetujuan durasi lebih dari ' + MAXDUR + ' hari',
        by: 'Diajukan oleh ' + uName(t.dibuatOleh),
        judul: tcode(t) + ' ' + t.judul,
        rows: [
          ['Durasi', dd(t.mulai, t.tenggat) + ' hari (' + dmy(t.mulai) + '–' + dmy(t.tenggat) + ')'],
          ['PIC', uName(t.pic)],
        ],
        c: 'mid',
        sg: t.subgrup,
        d: t.mulai || '9',
        teks: `${uName(t.dibuatOleh)} membuat ${tcode(t)} ${t.judul} dengan durasi ${dd(t.mulai, t.tenggat)} hari (${dmy(t.mulai)}–${dmy(t.tenggat)}). PIC ${uName(t.pic)}.`,
        act: [
          ['aok', t.id, 'Setujui'],
          ['ano', t.id, 'Tolak, batasi ' + MAXDUR + ' hari'],
          ['task', t.id, 'Buka tugas'],
        ],
      });
    if (
      (t.acc === 'disetujui' || t.acc === 'ditolak') &&
      t.accOleh &&
      t.accOleh !== me.id &&
      (t.dibuatOleh === me.id || t.pic === me.id) &&
      t.accPada &&
      Date.now() - new Date(t.accPada).getTime() < 7 * 864e5
    )
      P({
        id: 'accd:' + t.id + ':' + t.accPada,
        p: 2,
        tag: 'Durasi ' + t.acc,
        c: t.acc === 'disetujui' ? 'info' : 'lo',
        sg: t.subgrup,
        d: t.accPada.slice(0, 10),
        teks: `${tcode(t)} ${t.judul}: ${t.acc === 'disetujui' ? 'tenggat disetujui sampai ' + dmy(t.tenggat) : 'durasi ditolak, tenggat dibatasi sampai ' + dmy(t.tenggat) + '. Pecah sisa pekerjaan menjadi tugas mingguan'} oleh ${uName(t.accOleh)}.`,
        act: [['task', t.id, 'Buka tugas']],
      });
    if (t.status === 'done' || t.status === 'review' || !rel(t)) return;
    const c = tcode(t),
      pic = uName(t.pic),
      sg = t.subgrup,
      base = [
        ['task', t.id, 'Buka tugas'],
        ['tl', sg, 'Buka timeline'],
      ];
    const hs0 = (t.terhambatSejak || '').slice(0, 10),
      hb0 = t.status === 'block' && hs0 ? wdays(hs0, td) : 0;
    if (hb0 > 5 && (mg || adm))
      P({
        id: 'esk:' + t.id + ':' + hs0,
        p: 0,
        tag: 'Eskalasi · terkendala ' + hb0 + ' hari kerja',
        judul: c + ' ' + t.judul,
        rows: blkRows(t, hs0),
        c: 'lo',
        sg,
        d: hs0,
        teks: `${c} ${t.judul} terkendala sejak ${dmy(hs0)}${isLate(t) ? ' dan sudah lewat tenggat ' + dmy(t.tenggat) : ''}. Alasan: ${t.alasan || 'belum diisi'}. Dibutuhkan: ${t.butuh || 'belum diisi'}. PIC ${pic}.`,
        act: base,
      });
    else if (t.milestone && isLate(t))
      P({
        id: 'msl:' + t.id + ':' + t.tenggat,
        p: 0,
        tag: 'Milestone terlewat',
        c: 'lo',
        sg,
        d: t.tenggat,
        teks: `${c} ${t.judul} seharusnya tercapai ${dmy(t.tenggat)}, sudah lewat ${dd(t.tenggat, td)} hari. PIC ${pic}.`,
        act: base,
      });
    else if (isLate(t)) {
      const ld = lateDays(t);
      if (ld > TOL) {
        if (mg)
          P({
            id: 'eskl:' + t.id + ':' + t.tenggat,
            p: 0,
            tag: 'Eskalasi · telat ' + ld + ' hari',
            c: 'lo',
            sg,
            d: t.tenggat,
            teks: `${c} ${t.judul} telat ${ld} hari dari tenggat ${dmy(t.tenggat)}, melewati toleransi ${TOL} hari. PIC ${pic}. Perpanjangan terpakai ${t.ext || 0}/${MAXEXT}.`,
            act: base,
          });
        else
          P({
            id: 'latex:' + t.id + ':' + t.tenggat,
            p: 0,
            tag: 'Lewat toleransi · dieskalasi ke Manager',
            c: 'lo',
            sg,
            d: t.tenggat,
            teks: `${c} ${t.judul} telat ${ld} hari dari tenggat ${dmy(t.tenggat)} dan sudah dieskalasi ke Manager. PIC ${pic}.`,
            act: base,
          });
      } else
        P({
          id: 'tol:' + t.id + ':' + t.tenggat + ':' + ld,
          p: 0,
          tag: 'Masa toleransi · hari ke-' + ld + ' dari ' + TOL,
          c: 'mid',
          sg,
          d: t.tenggat,
          teks: `${c} ${t.judul} lewat tenggat ${dmy(t.tenggat)}. Sisa toleransi ${TOL - ld} hari, setelah itu otomatis dieskalasi ke Manager. Perpanjangan terpakai ${t.ext || 0}/${MAXEXT}. PIC ${pic}.`,
          act: base,
        });
    } else if (t.status === 'block') {
      const hs = (t.terhambatSejak || '').slice(0, 10),
        hb = hs ? wdays(hs, td) : 0,
        esc5 = hb > 5;
      P({
        id: 'blk:' + t.id + (esc5 ? ':esk' : ''),
        p: esc5 ? 0 : 1,
        tag: esc5 ? 'Eskalasi · terkendala ' + hb + ' hari kerja' : 'Terkendala',
        judul: c + ' ' + t.judul,
        rows: blkRows(t, hs),
        c: 'lo',
        sg,
        d: t.tenggat || '9',
        teks: `${c} ${t.judul} terkendala${hs ? ' sejak ' + dmy(hs) + ' (' + hb + ' hari kerja)' : ''}. Alasan: ${t.alasan || 'belum diisi'}. Dibutuhkan: ${t.butuh || 'belum diisi'}. PIC ${pic}.`,
        act: base,
      });
    } else if (t.milestone && t.tenggat <= addDays(td, 14)) {
      const w = waiting(t);
      P({
        id: 'msn:' + t.id + ':' + t.tenggat + (w ? ':w' : ''),
        p: 1,
        tag: 'Milestone mendekat',
        c: 'mid',
        sg,
        d: t.tenggat,
        teks: `${c} ${t.judul} jatuh pada ${dmy(t.tenggat)} (${dd(td, t.tenggat)} hari lagi).${w ? ' Prasyarat ' + tcode(w) + ' ' + w.judul + ' belum selesai.' : ''}`,
        act: base,
      });
    } else if (t.status === 'todo' && t.mulai && t.mulai < td && t.pic === me.id && !waiting(t))
      P({
        id: 'start:' + t.id + ':' + t.mulai,
        p: 2,
        tag: 'Seharusnya sudah mulai',
        c: 'mid',
        sg,
        d: t.mulai,
        teks: `${c} ${t.judul} dijadwalkan mulai ${dmy(t.mulai)} tapi statusnya masih belum mulai.`,
        act: base,
      });
    else if (t.pic === me.id && (t.ext || 0) >= MAXEXT && t.tenggat && t.tenggat <= addDays(td, 3))
      P({
        id: 'extmax:' + t.id + ':' + t.tenggat,
        p: 1,
        tag: 'Kesempatan perpanjangan habis',
        c: 'mid',
        sg,
        d: t.tenggat,
        teks: `${c} ${t.judul} bertenggat ${dmy(t.tenggat)} dan sudah ${MAXEXT} kali diperpanjang. Perpanjangan berikutnya perlu persetujuan Manager.`,
        act: base,
      });
    else if (t.pic === me.id && t.tenggat && t.tenggat <= addDays(td, 3))
      P({
        id: 'soon:' + t.id + ':' + t.tenggat,
        p: 2,
        tag: 'Tenggat dekat',
        c: 'mid',
        sg,
        d: t.tenggat,
        teks: `${c} ${t.judul} bertenggat ${dmy(t.tenggat)}${dd(td, t.tenggat) === 0 ? ', hari ini' : ', ' + dd(td, t.tenggat) + ' hari lagi'}.`,
        act: base,
      });
  });
  S.notes.forEach((n) => {
    if (
      n.done ||
      !(sa || mine(n.grup)) ||
      (scope && n.grup !== topId(scope)) ||
      S.tasks.some((t) => t.dariCatatan === n.id)
    )
      return;
    const a = [];
    if (can.create(n.grup)) a.push(['nmk', n.id, 'Jadikan tugas']);
    if (can.tick(n)) a.push(['ndone', n.id, 'Tandai sudah ditindaklanjuti']);
    if (!a.length) return;
    const wd = wdays((n.dibuat || '').slice(0, 10) || n.tanggal, td),
      old = wd > 2;
    P({
      id: 'note:' + n.id + (old ? ':old' : ''),
      p: old ? 0 : n.sumber === 'direksi' || n.sumber === 'vp' ? 1 : 3,
      tag:
        (old ? 'Arahan belum jadi tugas · ' + wd + ' hari kerja · ' : 'Arahan ') +
        srcName(n.sumber) +
        (n.oleh ? ' · ' + uName(n.oleh) : ''),
      c: 'info',
      sg: n.grup,
      d: n.tanggal || '9',
      teks: n.teks,
      act: a,
    });
  });
  return L.sort((a, b) => a.p - b.p || (a.d || '9').localeCompare(b.d || '9'));
}
const msgs = () => allMsgs().filter((m) => !snzd(m.id));
function noteToTask(n) {
  const sg = subs(n.grup).find((s) => can.create(s.id));
  if (!sg) {
    toast('Buat program dulu di grup ini.');
    return;
  }
  openTask(null, {
    tags: ['#arahan', tagSlug(n.sumber)],
    judul: n.teks.slice(0, 160),
    subgrup: sg.id,
    prioritas: 'tinggi',
    catatan: 'Dari catatan ' + srcName(n.sumber) + (n.tanggal ? ' ' + dmy(n.tanggal) : '') + ': ' + n.teks,
    dariCatatan: n.id,
  });
}
function autoBack(id) {
  const t = tById(id);
  if (!t || t.status !== 'done' || !t.autoTerima || !mgrRecv()) return;
  if (wdays(t.autoTerima.slice(0, 10), today()) > 2) {
    toast('Batas 2 hari kerja untuk mengembalikan sudah lewat.');
    return;
  }
  t.status = 'review';
  t.diajukanPada = t.diajukanPada || t.selesaiPada;
  t.selesaiPada = '';
  t.autoTerima = '';
  reviewTask(id, false);
}
function doAct(a, r) {
  if (a === 'autoback') {
    autoBack(r);
    return;
  }
  if (a === 'lap') {
    openLap();
    return;
  }
  if (a === 'hist') {
    RW.showB = true;
    go('riwayat');
    return;
  }
  if (a === 'rvok') {
    reviewTask(r, true);
    return;
  }
  if (a === 'rvback') {
    reviewTask(r, false);
    return;
  }
  if (a === 'tack') {
    const t = tById(r);
    if (t) {
      t.ack = { ...(t.ack || {}), [me.id]: new Date().toISOString() };
      commit('melihat tugas selesai', t.judul);
    }
    return;
  }
  if (a === 'tterima') {
    const t = tById(r);
    if (t) {
      t.diterima = new Date().toISOString();
      commit('menerima tugas dari ' + uName(t.ditugaskanOleh), t.judul);
      toast('Tugas diterima. ' + uName(t.ditugaskanOleh) + ' bisa melihatnya di log.');
    }
    return;
  }
  if (a === 'aok') {
    decideAcc(r, true);
    return;
  }
  if (a === 'ano') {
    decideAcc(r, false);
    return;
  }
  if (a === 'agenda') {
    viewAgenda(r);
    return;
  }
  if (a === 'olink') {
    const g = aById(r);
    if (g && /^https:\/\//i.test(g.tautan || '')) window.open(g.tautan, '_blank', 'noopener');
    return;
  }
  if (a === 'lproc') {
    setLay(r, 'diproses');
    return;
  }
  if (a === 'lsiap') {
    setLay(r, 'siap');
    return;
  }
  if (a === 'ltolak') {
    setLay(r, 'ditolak');
    return;
  }
  if (a === 'pread') readMsg(r);
  else if (a === 'preply') replyMsg(r);
  else if (a === 'pview') viewMsg(r);
  else if (a === 'rok') decideReq(r, true);
  else if (a === 'rno') decideReq(r, false);
  else if (a === 'task') openTask(r);
  else if (a === 'tl') {
    scope = gById(r)?.parent ? r : '';
    go('timeline');
  } else if (a === 'nmk') {
    const n = S.notes.find((x) => x.id === r);
    if (n) noteToTask(n);
  } else if (a === 'ndone') {
    const n = S.notes.find((x) => x.id === r);
    if (n && can.tick(n)) {
      n.done = true;
      n.by = me.id;
      n.at = new Date().toISOString();
      commit('menandai catatan selesai', n.teks);
      toast('Catatan ditandai sudah ditindaklanjuti.');
    }
  }
}
// ---- review hasil tugas ----
function reviewTask(id, ok) {
  const t = tById(id);
  if (!t || t.status !== 'review' || !(me.id === reviewerOf(t) || mgrRecv())) return;
  const now = new Date().toISOString();
  if (ok) {
    Object.assign(t, {
      status: 'done',
      selesaiPada: t.diajukanPada || now,
      reviewOleh: me.id,
      reviewPada: now,
      revisi: null,
      komentar: [...(t.komentar || []), { by: me.id, at: now, teks: 'Hasil diterima.' }],
      diubahOleh: me.id,
      diubahPada: now,
    });
    commit('menerima hasil ' + tcode(t), t.judul);
    toast('Hasil diterima. ' + uName(t.pic) + ' mendapat pemberitahuan.');
    return;
  }
  const def = t.tenggat && t.tenggat > addDays(today(), 2) ? t.tenggat : addDays(today(), 2);
  modal(
    `<form id="rvF">${head('Kembalikan untuk revisi')}<p class="note">${esc(tcode(t) + ' ' + t.judul)} · PIC ${esc(uName(t.pic))}<br>Hasil diserahkan: ${esc(t.hasil || '-')}</p><label for="rvT">Apa yang perlu diperbaiki<textarea id="rvT" maxlength="600" required placeholder="mis. lengkapi dengan jadwal COD dan kebutuhan feedstock per bulan"></textarea></label><label for="rvD">Tenggat revisi<input type="date" id="rvD" value="${def}"></label><p class="note">Tenggat revisi tidak memakai jatah perpanjangan PIC. Skor ketepatan jadwal tetap dihitung dari tenggat awal.</p><div class="row act"><button class="btn" type="submit">Kembalikan</button><button class="btn g" type="button" data-close>Batal</button></div></form>`,
    (b) => {
      b.querySelector('#rvF').onsubmit = (e) => {
        e.preventDefault();
        const tx = b.querySelector('#rvT').value.trim(),
          nd = b.querySelector('#rvD').value;
        if (!tx) return;
        t.status = 'run';
        t.revisi = { oleh: me.id, at: now, teks: tx };
        t.komentar = [...(t.komentar || []), { by: me.id, at: now, teks: 'Dikembalikan untuk revisi: ' + tx }];
        if (nd && nd !== t.tenggat) {
          t.extLog = [...(t.extLog || []), { dari: t.tenggat, ke: nd, by: me.id, at: now, revisi: true }];
          t.tenggat = nd;
        }
        t.diajukanPada = '';
        t.diubahOleh = me.id;
        t.diubahPada = now;
        closeM();
        commit('mengembalikan ' + tcode(t) + ' untuk revisi', tx);
        toast('Dikembalikan ke ' + uName(t.pic) + ' dengan komentar.');
      };
    },
  );
}
const rvwRows = (t) => {
  const sd = (t.diajukanPada || '').slice(0, 10);
  return [
    ['Tenggat', t.tenggat ? dmy(t.tenggat) : ''],
    ['Diserahkan', sd ? dmy(sd) + (t.tenggat ? (sd > t.tenggat ? ' · terlambat' : ' · tepat waktu') : '') : ''],
    ['Hasil', t.hasil || '-'],
  ];
};
const blkRows = (t, hs) => [
  ['Sejak', hs ? dmy(hs) : ''],
  ['Tenggat', t.tenggat ? dmy(t.tenggat) + (isLate(t) ? ' · telat ' + lateDays(t) + ' hari' : '') : ''],
  ['Alasan', t.alasan || 'belum diisi'],
  ['Dibutuhkan', t.butuh || 'belum diisi'],
  ['PIC', uName(t.pic)],
];
function decideAcc(id, ok) {
  const t = tById(id);
  if (!t || t.acc !== 'menunggu' || !can.decide()) return;
  const now = new Date().toISOString();
  t.acc = ok ? 'disetujui' : 'ditolak';
  t.accOleh = me.id;
  t.accPada = now;
  if (!ok) {
    t.tenggat = addDays(t.mulai || today(), MAXDUR);
  }
  t.accKe = t.tenggat;
  t.baseline = t.tenggat;
  t.diubahOleh = me.id;
  t.diubahPada = now;
  commit((ok ? 'menyetujui' : 'menolak') + ' durasi tugas ' + tcode(t), t.judul);
  toast(ok ? 'Durasi disetujui.' : 'Durasi ditolak, tenggat dibatasi ' + MAXDUR + ' hari (' + dmy(t.tenggat) + ').');
}
// ---- pesan, penugasan, persetujuan perpanjangan ----
const pById = (id) => (S.pesan || []).find((p) => p.id === id);
function readMsg(id) {
  const p = pById(id);
  if (!p) return;
  p.baca = p.baca || {};
  p.baca[me.id] = new Date().toISOString();
  commit('membaca pesan dari ' + uName(p.dari), p.teks.slice(0, 80));
}
function thread(p) {
  const ke = p.ke
    .map(
      (i) =>
        `${esc(uName(i))} ${(p.baca || {})[i] ? '<span class="hi">· dibaca ' + esc(wib(p.baca[i])) + '</span>' : '<span class="note">· belum dibaca</span>'}`,
    )
    .join('<br>');
  return `<div class="msg info"><div class="mh"><span class="tag info">Dari ${esc(uName(p.dari))}</span><span class="note">${esc(wib(p.at))}</span></div><p>${esc(p.teks)}</p><p class="note">Kepada:<br>${ke}</p></div>${(p.balasan || []).map((r) => `<div class="msg"><div class="mh"><b>${esc(uName(r.by))}</b><span class="note">${esc(wib(r.at))}</span></div><p>${esc(r.teks)}</p></div>`).join('')}`;
}
function viewMsg(id) {
  const p = pById(id);
  if (!p) return;
  modal(
    `${head('Percakapan')}<div class="inbox">${thread(p)}</div><div class="row act"><button class="btn g" type="button" data-close>Tutup</button></div>`,
  );
}
function replyMsg(id) {
  const p = pById(id);
  if (!p) return;
  modal(
    `<form id="rF">${head('Balas pesan')}<div class="inbox">${thread(p)}</div><label for="rT">Balasan<textarea id="rT" maxlength="1000" required></textarea></label><div class="row act"><button class="btn" type="submit">Kirim balasan</button><button class="btn g" type="button" data-close>Batal</button></div></form>`,
    (b) => {
      b.querySelector('#rF').onsubmit = (e) => {
        e.preventDefault();
        const tx = b.querySelector('#rT').value.trim();
        if (!tx) return;
        const now = new Date().toISOString();
        p.balasan = p.balasan || [];
        p.balasan.push({ by: me.id, teks: tx, at: now });
        p.baca = p.baca || {};
        p.baca[me.id] = now;
        closeM();
        commit('membalas pesan dari ' + uName(p.dari), tx);
        toast('Balasan terkirim.');
      };
    },
  );
}
function cancelTask(t, alasan, by) {
  const now = new Date().toISOString();
  S.tasks = S.tasks.filter((x) => x.id !== t.id);
  S.batal = S.batal || [];
  S.batal.unshift({ ...t, batalOleh: by || me.id, batalPada: now, batalAlasan: alasan, batalStatus: t.status });
  commit('membatalkan tugas ' + tcode(t) + ' · alasan: ' + alasan, t.judul);
}
function askBatal(id, direct) {
  const t = tById(id);
  if (!t) return;
  modal(
    `<form id="bF">${head(direct ? 'Batalkan tugas' : 'Ajukan pembatalan tugas')}<p class="note">${esc(tcode(t) + ' ' + t.judul)} · PIC ${esc(uName(t.pic))}${t.ditugaskanOleh ? ' · diberikan ' + esc(uName(t.ditugaskanOleh)) : ''}</p><label for="bW">Alasan pembatalan (wajib)<input id="bW" maxlength="200" required placeholder="mis. digabung ke tugas 1.3-2, atau arahan VP dibatalkan"></label><p class="note">${direct ? 'Tugas tidak dihapus. Ia keluar dari papan, timeline, dan skor, tetapi tetap tersimpan di Riwayat bagian Dibatalkan beserta alasannya.' + (t.pic !== me.id ? ' PIC mendapat pemberitahuan.' : '') : 'Diputuskan Manager. Sampai disetujui, tugas tetap berjalan.'}</p><div class="row act"><button class="btn ${direct ? 'd' : ''}" type="submit">${direct ? 'Batalkan tugas' : 'Ajukan'}</button><button class="btn g" type="button" data-close>Kembali</button></div></form>`,
    (b) => {
      b.querySelector('#bF').onsubmit = (e) => {
        e.preventDefault();
        const w = b.querySelector('#bW').value.trim();
        if (!w) return;
        closeM();
        if (direct) {
          cancelTask(t, w);
          toast('Tugas dibatalkan dan tersimpan di Riwayat.');
          return;
        }
        S.req = S.req || [];
        S.req.push({
          id: uid('r'),
          jenis: 'batal',
          task: t.id,
          by: me.id,
          at: new Date().toISOString(),
          status: 'menunggu',
          alasan: w,
        });
        commit('mengajukan pembatalan ' + tcode(t) + ' ke Manager', t.judul);
        toast('Pengajuan pembatalan dikirim ke Manager.');
      };
    },
  );
}
function askPic(id) {
  const t = tById(id);
  if (!t) return;
  modal(
    `<form id="aF">${head('Ajukan pengalihan PIC')}<p class="note">${esc(tcode(t) + ' ' + t.judul)} · PIC sekarang ${esc(uName(t.pic))}${t.ditugaskanOleh ? ' · diberikan ' + esc(uName(t.ditugaskanOleh)) : ''}</p><label for="aP">Usulan PIC baru<select id="aP" required>${workers()
      .filter((u) => u.id !== t.pic)
      .map((u) => `<option value="${esc(u.id)}">${esc(u.nama)}</option>`)
      .join(
        '',
      )}</select></label><label for="aW">Alasan<input id="aW" maxlength="200" required placeholder="mis. beban kerja penuh sampai pertengahan Desember"></label><p class="note">Diputuskan Manager. Sampai disetujui, tugas tetap menjadi tanggung jawab PIC sekarang.</p><div class="row act"><button class="btn" type="submit">Ajukan</button><button class="btn g" type="button" data-close>Batal</button></div></form>`,
    (b) => {
      b.querySelector('#aF').onsubmit = (e) => {
        e.preventDefault();
        const ke = b.querySelector('#aP').value,
          w = b.querySelector('#aW').value.trim();
        if (!ke || !w) return;
        S.req = S.req || [];
        S.req.push({
          id: uid('r'),
          jenis: 'pic',
          task: t.id,
          by: me.id,
          at: new Date().toISOString(),
          status: 'menunggu',
          dari: t.pic,
          ke,
          alasan: w,
        });
        closeM();
        commit('mengajukan pengalihan PIC ' + tcode(t) + ' ke ' + uName(ke), t.judul);
        toast('Pengajuan dikirim ke Manager. Tugas tetap dipegang ' + uName(t.pic) + ' sampai diputuskan.');
      };
    },
  );
}
function decideReq(id, ok) {
  {
    const r = (S.req || []).find((x) => x.id === id);
    if (r && r.jenis === 'batal') {
      const t = tById(r.task);
      if (!t || r.status !== 'menunggu' || !can.decide()) return;
      r.status = ok ? 'disetujui' : 'ditolak';
      r.oleh = me.id;
      r.diputus = new Date().toISOString();
      if (ok) {
        cancelTask(t, r.alasan + ' (diajukan ' + uName(r.by) + ')');
        toast('Tugas dibatalkan dan tersimpan di Riwayat.');
      } else {
        commit('menolak pembatalan ' + tcode(t), t.judul);
        toast('Pembatalan ditolak. Tugas tetap berjalan.');
      }
      return;
    }
    if (r && r.jenis === 'pic') {
      const t = tById(r.task);
      if (!t || r.status !== 'menunggu' || !can.decide()) return;
      const now = new Date().toISOString();
      r.status = ok ? 'disetujui' : 'ditolak';
      r.oleh = me.id;
      r.diputus = now;
      if (ok) {
        if (t.status === 'done' || t.status === 'review') {
          r.status = 'ditolak';
          commit('menolak pengalihan PIC (hasil sudah diserahkan)', t.judul);
          toast('Hasil sudah diserahkan, PIC tidak bisa dialihkan.');
          return;
        }
        t.pic = r.ke;
        t.ditugaskanOleh = t.ditugaskanOleh || me.id;
        t.ditugaskanPada = now;
        t.diterima = '';
        t.komentar = [
          ...(t.komentar || []),
          {
            by: me.id,
            at: now,
            teks: 'PIC dialihkan dari ' + uName(r.dari) + ' ke ' + uName(r.ke) + '. Alasan: ' + r.alasan,
          },
        ];
        t.diubahOleh = me.id;
        t.diubahPada = now;
      }
      commit((ok ? 'menyetujui' : 'menolak') + ' pengalihan PIC ' + tcode(t) + ' ke ' + uName(r.ke), t.judul);
      toast(
        ok
          ? 'PIC dialihkan ke ' + uName(r.ke) + '. Ia perlu menerima tugasnya.'
          : 'Pengalihan ditolak. PIC tetap ' + uName(t.pic) + '.',
      );
      return;
    }
  }
  const r = (S.req || []).find((x) => x.id === id),
    t = r && tById(r.task);
  if (!r || !t || r.status !== 'menunggu' || !can.decide()) return;
  const now = new Date().toISOString();
  r.status = ok ? 'disetujui' : 'ditolak';
  r.oleh = me.id;
  r.diputus = now;
  if (ok) {
    t.extLog = [...(t.extLog || []), { dari: r.dari, ke: r.ke, by: r.by, oleh: me.id, at: now, disetujui: true }];
    t.tenggat = r.ke;
    if (t.mulai && t.mulai > t.tenggat) t.mulai = t.tenggat;
    t.diubahOleh = me.id;
    t.diubahPada = now;
  }
  commit((ok ? 'menyetujui' : 'menolak') + ' perpanjangan ' + tcode(t) + ' ke ' + dmy(r.ke), t.judul);
  toast(
    ok
      ? 'Perpanjangan disetujui. Tenggat baru ' + dmy(r.ke) + '.'
      : 'Perpanjangan ditolak. Tenggat tetap ' + dmy(t.tenggat) + '.',
  );
}
function compose(pre) {
  const R = S.users.filter((u) => u.aktif && u.id !== me.id && u.role !== 'viewer'),
    sel = (pre && pre.ke) || [];
  modal(
    `<form id="cF">${head('Kirim pesan ke tim')}<fieldset class="steps"><legend>Kepada</legend><label class="ck"><input type="checkbox" id="cAll"> Semua tim</label>${R.map((u) => `<label class="ck"><input type="checkbox" class="cTo" value="${esc(u.id)}" ${sel.includes(u.id) ? 'checked' : ''}> ${esc(u.nama)} <span class="note">· ${esc(u.jabatan || roleName(u.role))}</span></label>`).join('')}</fieldset>
<label for="cT">Pesan<textarea id="cT" maxlength="1000" required></textarea></label>
${can.assign() ? '<label class="ck"><input type="checkbox" id="cTask"> Jadikan juga tugas untuk setiap penerima</label>' : '<input type="checkbox" id="cTask" hidden>'}
<div id="cTk" class="steps" hidden style="display:flex;flex-direction:column;gap:10px"><label for="cJ">Judul tugas<input id="cJ" maxlength="160"></label><div class="g2"><label for="cS">Program<select id="cS">${subOpts('', (s) => can.create(s.id))}</select></label><label for="cD">Tenggat<input type="date" id="cD" value="${addDays(today(), 7)}"></label></div><label for="cG">Tag (opsional, diisi otomatis)<input id="cG" maxlength="300" placeholder="#rapat-direksi #bio-h2 #bahan-paparan"></label></div>
<p class="note bad" id="cM"></p><div class="row act"><button class="btn" type="submit">Kirim</button><button class="btn g" type="button" data-close>Batal</button></div></form>`,
    (b) => {
      const all = b.querySelector('#cAll');
      all.onchange = () =>
        b.querySelectorAll('.cTo').forEach((x) => {
          x.checked = all.checked;
        });
      const tk = b.querySelector('#cTask');
      tk.onchange = () => {
        b.querySelector('#cTk').hidden = !tk.checked;
        if (tk.checked && !b.querySelector('#cJ').value)
          b.querySelector('#cJ').value = b.querySelector('#cT').value.trim().slice(0, 160);
      };
      b.querySelector('#cF').onsubmit = (e) => {
        e.preventDefault();
        const m = b.querySelector('#cM'),
          ke = [...b.querySelectorAll('.cTo:checked')].map((x) => x.value),
          tx = b.querySelector('#cT').value.trim();
        if (!ke.length) {
          m.textContent = 'Pilih minimal satu penerima.';
          return;
        }
        if (!tx) {
          m.textContent = 'Tulis pesannya.';
          return;
        }
        const now = new Date().toISOString();
        S.pesan = S.pesan || [];
        S.pesan.push({ id: uid('p'), dari: me.id, ke, teks: tx, at: now, baca: {}, balasan: [] });
        let nT = 0;
        if (tk.checked) {
          const j = b.querySelector('#cJ').value.trim() || tx.slice(0, 160),
            sg = b.querySelector('#cS').value,
            dl = b.querySelector('#cD').value;
          if (!sg || !dl) {
            m.textContent = 'Pilih program dan tenggat untuk tugasnya.';
            S.pesan.pop();
            return;
          }
          const tg = fillTags(parseTags(b.querySelector('#cG').value), j, sg);
          ke.filter((i) => {
            const u = uById(i);
            return u && u.role !== 'pimpinan';
          }).forEach((i) => {
            S.tasks.push({
              id: uid('t'),
              no: nextNo(sg),
              subgrup: sg,
              judul: j,
              inisiatif: '',
              status: 'todo',
              prioritas: 'tinggi',
              pic: i,
              mulai: today(),
              tenggat: dl,
              baseline: dl,
              milestone: false,
              menunggu: '',
              terkait: '',
              tautan: '',
              catatan: 'Dari pesan ' + uName(me.id) + ': ' + tx,
              tags: tg,
              ditugaskanOleh: me.id,
              ditugaskanPada: now,
              diterima: '',
              ack: {},
              acc: '',
              langkah: [],
              alasan: '',
              butuh: '',
              hasil: '',
              terhambatSejak: '',
              ext: 0,
              extLog: [],
              dibuatOleh: me.id,
              dibuatPada: now,
              diubahOleh: me.id,
              diubahPada: now,
              selesaiPada: '',
            });
            nT++;
          });
        }
        closeM();
        commit('mengirim pesan ke ' + ke.map(uName).join(', ') + (nT ? ' dan memberi ' + nT + ' tugas' : ''), tx);
        toast('Pesan terkirim' + (nT ? ' dan ' + nT + ' tugas dibuat.' : '.'));
      };
    },
  );
}
let DDS = (() => {
  try {
    return JSON.parse(localStorage.getItem('spbDD') || '{}') || {};
  } catch (e) {
    return {};
  }
})();
const ddH = (k, title, n, body) =>
  `<details class="panel dd" data-dd="${k}"${DDS[k] ? ' open' : ''}><summary><h2>${title}</h2><span class="cnt">${n}</span></summary>${body}</details>`;
function sentPanel() {
  const L0 = (S.pesan || []).filter((p) => p.dari === me.id),
    L = L0.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 6);
  return ddH(
    'pesan',
    'Pesan terkirim',
    L0.length,
    `<ul class="att">${
      L.map((p) => {
        const n = p.ke.filter((i) => (p.baca || {})[i]).length;
        return `<li><button type="button" data-pv="${esc(p.id)}"><b>${esc(p.teks.slice(0, 90))}</b><span>${esc(wib(p.at))} · dibaca ${n}/${p.ke.length}${(p.balasan || []).length ? ' · ' + p.balasan.length + ' balasan' : ''}</span></button></li>`;
      }).join('') || '<li><p class="empty">Belum ada pesan terkirim.</p></li>'
    }</ul>`,
  );
}
function asgPanel() {
  const L = S.tasks
    .filter((t) => t.dibuatOleh === me.id)
    .sort((a, b) => (a.status === 'done') - (b.status === 'done') || (a.tenggat || '9').localeCompare(b.tenggat || '9'))
    .slice(0, 8);
  return `<div class="panel"><h2>Penugasan dari Anda</h2><ul class="att">${L.map((t) => `<li><button type="button" data-t="${esc(t.id)}"><b>${esc(t.judul)}</b><span><span class="code">${esc(tcode(t))}</span> · ${esc(uName(t.pic))} · ${stName(t.status)}${t.tenggat ? ' · tenggat ' + dmy(t.tenggat) : ''}${isLate(t) ? ' · <span class="bad">telat ' + lateDays(t) + ' hari</span>' : ''}</span></button></li>`).join('') || '<li><p class="empty">Belum ada tugas yang Anda berikan.</p></li>'}</ul></div>`;
}
const rowsH = (m) =>
  `${m.judul ? `<p class="mt">${esc(m.judul)}</p>` : ''}<dl class="mrows">${m.rows
    .filter((r) => r[1])
    .map(([l, x]) => `<div><dt>${esc(l)}</dt><dd>${esc(x)}</dd></div>`)
    .join('')}</dl>`;
function msgH(m, sn) {
  const g = gById(m.sg);
  return `<li class="msg ${m.c}"><div class="mh"><span class="tag ${m.c}">${esc(m.tag)}${m.by ? `<span class="by">${esc(m.by)}</span>` : ''}</span><span class="note">${g ? esc(gLabel(g)) : ''}</span></div>${m.rows ? rowsH(m) : `<p>${esc(m.teks)}</p>`}<div class="acts">${m.act.map(([a, r, l], i) => `<button type="button" class="btn sm ${i ? 'g' : ''}" data-a="${a}" data-r="${esc(r)}">${esc(l)}</button>`).join('')}${sn ? `<button type="button" class="lk" data-uns="${esc(m.id)}">Kembalikan</button>` : kindOf(m) === 'info' ? `<button type="button" class="lk" data-snz="${esc(m.id)}" data-perm="1">Tutup</button>` : `<button type="button" class="lk" data-snz="${esc(m.id)}">Tunda sampai besok</button>`}</div></li>`;
}
let KB = '';
const GOLD = [
  [
    'Satu tugas, satu PIC, satu tenggat',
    'Tenggat paling lama seminggu. Pekerjaan yang lebih panjang dipecah per minggu.',
  ],
  [
    'Ada kendala? Tandai Terkendala dan tulis sebabnya',
    'Tulis juga apa yang dibutuhkan dan dari siapa, supaya bisa dibantu.',
  ],
  [
    'Selesai? Lampirkan hasilnya',
    'Nomor surat, nama dokumen, atau tautan. Reviewer menerima atau mengembalikan dengan komentar.',
  ],
];
const goldH = () => `<ol class="gold">${GOLD.map(([a, b]) => `<li><b>${a}</b><span>${b}</span></li>`).join('')}</ol>`;
const DIG = [
  ['done', 'Tugas selesai'],
  ['vpd', 'Tugas dari Anda selesai'],
  ['rva', 'Hasil Anda diterima'],
  ['accd', 'Keputusan durasi'],
  ['reqd', 'Keputusan atas permintaan Anda'],
  ['layd', 'Ruangan & konsumsi'],
  ['rpl', 'Balasan pesan'],
  ['jdl', 'Judul tugas diubah'],
  ['auto', 'Diterima otomatis · bisa dikembalikan sampai 2 hari kerja'],
  ['lap', 'Laporan mingguan'],
  ['btl', 'Tugas dibatalkan'],
  ['rem', 'Pengingat agenda'],
  ['soon', 'Tenggat 3 hari ke depan'],
];
function digestH(L) {
  if (!L.length) return '<p class="empty">Belum ada notifikasi baru.</p>';
  const pf = (m) => m.id.split(':')[0];
  return `<div class="dig">${DIG.map(([k, l]) => {
    const a = L.filter((m) => pf(m) === k);
    return a.length
      ? `<div class="dg"><h3 class="h3">${l} <span class="cnt">${a.length}</span></h3><ul>${a
          .map(
            (m) =>
              `<li><span>${esc(m.teks)}</span><span class="dga">${m.act
                .slice(0, 2)
                .map(
                  ([a, r, l]) => `<button type="button" class="lk" data-a="${a}" data-r="${esc(r)}">${esc(l)}</button>`,
                )
                .join('')}</span></li>`,
          )
          .join('')}</ul></div>`
      : '';
  }).join(
    '',
  )}</div><div class="row act"><button type="button" class="btn g sm" data-digok>Tandai semua sudah dilihat</button></div>`;
}
const ontime = (t) => !!t.diajukanPada && (!t.tenggat || t.diajukanPada.slice(0, 10) <= t.tenggat);
function bulkReview(ids) {
  const now = new Date().toISOString();
  let n = 0;
  ids.forEach((id) => {
    const t = tById(id);
    if (!t || t.status !== 'review' || !(me.id === reviewerOf(t) || mgrRecv())) return;
    Object.assign(t, {
      status: 'done',
      selesaiPada: t.diajukanPada || now,
      reviewOleh: me.id,
      reviewPada: now,
      revisi: null,
      komentar: [...(t.komentar || []), { by: me.id, at: now, teks: 'Hasil diterima (terima sekaligus).' }],
      diubahOleh: me.id,
      diubahPada: now,
    });
    n++;
  });
  if (n) {
    commit('menerima ' + n + ' hasil tugas sekaligus', '');
    toast(n + ' hasil diterima. PIC masing-masing mendapat pemberitahuan.');
  }
}
const kindOf = (m) =>
  /^(req|acc|lay|rvw):/.test(m.id)
    ? 'acc'
    : /^(done|accd|reqd|layd|rpl|rem|vpd|rva|soon|btl|lap|auto|jdl):/.test(m.id)
      ? 'info'
      : 'act';
const KTABS = [
  ['acc', 'Persetujuan', 'Keputusan yang menunggu Anda'],
  ['act', 'Perlu tindakan', 'Tugas, arahan, dan pesan yang perlu ditindaklanjuti'],
  [
    'info',
    'Notifikasi',
    'Ringkasan kabar hari ini: tugas selesai, keputusan, balasan, pengingat jadwal, dan tenggat dekat. Tidak perlu ditindaklanjuti satu per satu',
  ],
];
function mgrPanel() {
  const M = S.users.find((u) => u.aktif && u.eskalasi);
  if (!M || M.id === me.id) return '';
  const td = today(),
    A = S.tasks
      .filter((t) => t.pic === M.id && t.status !== 'done')
      .sort((a, b) => (a.tenggat || '9').localeCompare(b.tenggat || '9')),
    dn = S.tasks.filter(
      (t) => t.pic === M.id && t.status === 'done' && t.selesaiPada && t.selesaiPada.slice(0, 10) >= addDays(td, -7),
    ).length;
  return ddH(
    'mgr',
    'Yang sedang dikerjakan Manager',
    A.length,
    `<p class="note" style="margin-bottom:6px">${esc(M.nama)} · ${A.length} tugas aktif · ${dn} selesai 7 hari terakhir. Aturan tenggat dan laporan yang sama berlaku untuk Manager.</p><ul class="att">${
      A.slice(0, 5)
        .map(
          (t) =>
            `<li><button type="button" data-t="${esc(t.id)}"><b>${esc(t.judul)}</b><span><span class="code">${esc(tcode(t))}</span> · ${LSTN[t.status]} · ${dmy(t.tenggat)}${isLate(t) ? ' · <span class="bad">telat ' + lateDays(t) + ' hari</span>' : ''}${shift(t) > 0 ? ' · bergeser +' + shift(t) + ' hari' : ''}</span></button></li>`,
        )
        .join('') || '<li><p class="empty">Tidak ada tugas aktif.</p></li>'
    }</ul>`,
  );
}
function vKotak(v) {
  v.dataset.v = 'kotak';
  const A = allMsgs(),
    L = A.filter((m) => !snzd(m.id)),
    Z = A.filter((m) => snzd(m.id) && kindOf(m) !== 'info'),
    td = today();
  const G = {
    acc: L.filter((m) => kindOf(m) === 'acc'),
    act: L.filter((m) => kindOf(m) === 'act'),
    info: L.filter((m) => kindOf(m) === 'info'),
  };
  const k = KB && G[KB] ? KB : G.acc.length ? 'acc' : G.act.length ? 'act' : 'info';
  const rel = (t) => me.role === 'superadmin' || (me.role === 'admin' && mine(t.subgrup)) || t.pic === me.id;
  const wk = S.tasks
    .filter(
      (t) => inScope(t) && rel(t) && t.status !== 'done' && t.tenggat && t.tenggat >= td && t.tenggat <= addDays(td, 6),
    )
    .sort((a, b) => a.tenggat.localeCompare(b.tenggat));
  const ag = (S.agenda || [])
    .filter((a) => !a.batal && agMine(a) && a.tanggal >= td && a.tanggal <= addDays(td, 7))
    .sort((a, b) => (a.tanggal + a.jam).localeCompare(b.tanggal + b.jam));
  const tab = KTABS.find((x) => x[0] === k);
  const bulk =
    k === 'acc'
      ? G.acc
          .filter((m) => m.id.startsWith('rvw:'))
          .map((m) => tById(m.id.split(':')[1]))
          .filter((t) => t && ontime(t))
      : [];
  const seenG = (S.seen || {})[me.id];
  v.innerHTML = `<div class="row" style="justify-content:flex-end;margin-bottom:10px">${anyCreate() ? '<button class="btn y" type="button" data-new>+ Tambah tugas</button>' : ''}${can.assign() ? '<button class="btn" type="button" data-asg>+ Beri tugas</button>' : ''}${can.msg() ? '<button class="btn" type="button" data-cmp>+ Kirim pesan</button>' : ''}${me.role !== 'anggota' ? '<button class="btn g" type="button" data-rakor>Bahan rakor</button>' : ''}${workers().some((u) => u.id === me.id) ? '' : '<button class="btn g" type="button" data-lap>Laporan mingguan</button>'}</div>
${seenG ? '' : `<div class="panel goldp"><div class="row" style="justify-content:space-between;align-items:center"><h2 style="margin:0">Cukup ingat 3 hal ini</h2><button class="btn sm" type="button" data-gok>Mengerti</button></div>${goldH()}<p class="note">Aturan lain (toleransi tenggat, persetujuan, eskalasi) dijalankan sistem dan muncul di Kotak masuk saat diperlukan.</p></div>`}
<div class="two"><div class="panel"><div class="seg ibx" role="tablist" aria-label="Kotak masuk">${KTABS.map(([key, l]) => `<button type="button" role="tab" data-kb="${key}" aria-pressed="${k === key}">${l}<span class="nb2${key !== 'info' && G[key].length ? ' on' : ''}">${G[key].length}</span></button>`).join('')}</div>
<p class="note" style="margin:10px 0">${tab[2]}.</p>
${bulk.length ? `<div class="bulk"><span>${bulk.length} hasil diserahkan tepat waktu.</span><button type="button" class="btn sm" data-bulk="${esc(bulk.map((t) => t.id).join(','))}">Terima semua yang tepat waktu (${bulk.length})</button></div>` : ''}
${k === 'info' ? digestH(G.info) : `<ul class="inbox">${G[k].map((m) => msgH(m, false)).join('') || `<li class="empty">${k === 'acc' ? 'Tidak ada persetujuan yang menunggu.' : 'Tidak ada yang perlu ditindaklanjuti.'}</li>`}</ul>`}
${
  k !== 'info' && Z.filter((m) => kindOf(m) === k).length
    ? `<details><summary>Ditunda sampai besok<span class="cnt">${Z.filter((m) => kindOf(m) === k).length}</span></summary><ul class="inbox">${Z.filter(
        (m) => kindOf(m) === k,
      )
        .map((m) => msgH(m, true))
        .join('')}</ul></details>`
    : ''
}</div>
${
  workers().some((u) => u.id === me.id)
    ? (() => {
        const m0 = monday(td),
          W = wkScore(me.id, m0, addDays(m0, 6)),
          P = perf(me.id),
          I = initStat(me.id);
        return (
          `<div class="stackv"><div class="panel kin"><div class="row" style="justify-content:space-between;align-items:center"><h2 style="margin:0">Kinerja saya</h2><button type="button" class="lk" data-lap>Laporan mingguan</button></div><div class="kin3"><div><span>Nilai minggu ini</span><b class="${scl(W.skor)}">${W.skor ?? '–'}</b><small>/ 20</small></div><div><span>Skor kinerja 90 hari</span><b class="${scl(P.skor)}">${P.cukup ? P.skor : '–'}</b><small>${P.cukup ? '/ 20' : 'data belum cukup'}</small></div><div><span>Inisiatif diterima</span><b>${I.acc}</b><small>90 hari</small></div></div></div>` +
          mgrPanel()
        );
      })()
    : '<div class="stackv">'
}${ddH('agenda', 'Agenda 7 hari ke depan', ag.length, `<ul class="att">${ag.map((a) => `<li><button type="button" data-ag="${esc(a.id)}"><b>${esc(a.judul)}</b><span>${dmy(a.tanggal)} ${esc(a.jam)} · ${esc(tempatOf(a))}</span></button></li>`).join('') || '<li><p class="empty">Tidak ada agenda.</p></li>'}</ul>`)}
${ddH('tenggat', 'Tenggat 7 hari ke depan', wk.length, `<ul class="att">${wk.map((t) => `<li><button type="button" data-t="${esc(t.id)}"><b>${esc(t.judul)}</b><span><span class="code">${esc(tcode(t))}</span> · ${dmy(t.tenggat)} · ${esc(uName(t.pic))}${t.milestone ? ' · milestone' : ''}</span></button></li>`).join('') || '<li><p class="empty">Tidak ada tenggat minggu ini.</p></li>'}</ul>`)}
${can.msg() ? sentPanel() : ''}</div></div>`;
  v.onclick = (e) => {
    const sm = e.target.closest('details[data-dd]>summary');
    if (sm) {
      const d = sm.parentElement;
      DDS[d.dataset.dd] = !d.open;
      try {
        localStorage.setItem('spbDD', JSON.stringify(DDS));
      } catch (x) {}
      return;
    }
    const kb = e.target.closest('[data-kb]');
    if (kb) {
      KB = kb.dataset.kb;
      render();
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
    if (e.target.closest('[data-new]')) {
      openTask(null);
      return;
    }
    if (e.target.closest('[data-rakor]')) {
      rakor();
      return;
    }
    if (e.target.closest('[data-lap]')) {
      openLap();
      return;
    }
    if (e.target.closest('[data-gok]')) {
      S.seen = S.seen || {};
      S.seen[me.id] = today();
      save();
      render();
      return;
    }
    if (e.target.closest('[data-digok]')) {
      G.info.forEach((m) => {
        S.snz = S.snz || {};
        (S.snz[me.id] = S.snz[me.id] || {})[m.id] = addDays(today(), 3650);
      });
      save();
      render();
      toast('Semua notifikasi ditandai sudah dilihat.');
      return;
    }
    const bk = e.target.closest('[data-bulk]');
    if (bk) {
      if (!bk.dataset.arm) {
        bk.dataset.arm = '1';
        bk.textContent = 'Klik lagi untuk menerima ' + bk.dataset.bulk.split(',').length + ' hasil';
        return;
      }
      bulkReview(bk.dataset.bulk.split(','));
      return;
    }
    const pv = e.target.closest('[data-pv]');
    if (pv) {
      viewMsg(pv.dataset.pv);
      return;
    }
    const ag2 = e.target.closest('[data-ag]');
    if (ag2) {
      viewAgenda(ag2.dataset.ag);
      return;
    }
    const a = e.target.closest('[data-a]'),
      s = e.target.closest('[data-snz]'),
      u = e.target.closest('[data-uns]'),
      t = e.target.closest('[data-t]');
    if (a) {
      doAct(a.dataset.a, a.dataset.r);
      return;
    }
    if (s) {
      snooze(s.dataset.snz, s.dataset.perm ? 3650 : 1);
      render();
      return;
    }
    if (u) {
      unsnooze(u.dataset.uns);
      render();
      return;
    }
    if (t) openTask(t.dataset.t);
  };
}
