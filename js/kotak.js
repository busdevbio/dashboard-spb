// Kotak masuk (spec penyederhanaan §8): butir tugas, review Manager, pesan & penugasan, pengalihan PIC.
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
  // satu butir "perlu tindakan" per tugas: ambil yang paling mendesak (daftar sudah urut)
  const seen = new Set();
  return L.filter((m) => {
    if (kindOf(m) !== 'act') return true;
    const p = m.id.split(':');
    if (!TASKMSG.includes(p[0])) return true;
    if (seen.has(p[1])) return false;
    seen.add(p[1]);
    return true;
  });
}
const TASKMSG = ['esk', 'rev', 'late'];
const pemberiOf = (t) => t.ditugaskanOleh || t.dibuatOleh;
function allMsgs0() {
  if (!me || me.role === 'viewer') return [];
  const td = today(),
    sa = me.role === 'superadmin',
    L = [],
    mg = mgrRecv(),
    baru = (ts, n) => !!ts && Date.now() - new Date(ts).getTime() < n * 864e5;
  const P = (o) => L.push(o);
  (S.pesan || []).forEach((p) => {
    if (p.ke.includes(me.id) && !(p.baca || {})[me.id])
      P({
        id: 'psn:' + p.id,
        p: 1,
        tag: 'Pesan dari ' + uName(p.dari),
        jenis: 'Pesan',
        judul: p.teks,
        ket: 'Dari ' + uName(p.dari) + '.',
        ts: p.at,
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
          ts: r.at,
          c: 'info',
          sg: '',
          d: r.at.slice(0, 10),
          teks: r.teks + ' (atas pesan: ' + p.teks.slice(0, 80) + ')',
          act: [['pview', p.id, 'Lihat percakapan']],
        }),
      );
  });
  // pengalihan PIC: permintaan (Manager) dan keputusan (pengaju, PIC lama)
  (S.req || []).forEach((r) => {
    if (r.jenis !== 'pic') return;
    const t = tAny(r.task);
    if (!t) return;
    // penerima: Manager pemberi activity + Manager tim asal PIC (mgrTujuan, core.js)
    if (r.status === 'menunggu' && mg && mgrTujuan(t, 'pic').includes(me.id))
      P({
        id: 'req:' + r.id,
        p: 0,
        tag: 'Permintaan pengalihan PIC',
        jenis: 'Pengalihan PIC',
        ts: r.at,
        ket: `${uName(r.by)} meminta activity dialihkan ${r.dari && r.dari !== r.by ? 'dari ' + uName(r.dari) + ' ' : ''}ke ${uName(r.ke)}${r.alasan ? ' karena ' + r.alasan.replace(/[.\s]+$/, '') : ''}.`,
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
          ['task', t.id, 'Buka activity'],
        ],
      });
    if (r.by === me.id && r.status !== 'menunggu' && baru(r.diputus, 7))
      P({
        id: 'reqd:' + r.id,
        p: 2,
        tag: 'Pengalihan PIC ' + r.status,
        ts: r.diputus,
        c: r.status === 'disetujui' ? 'info' : 'lo',
        sg: t.subgrup,
        d: (r.diputus || '').slice(0, 10),
        teks: `Pengalihan ${tcode(t)} ${t.judul} ke ${uName(r.ke)} ${r.status} oleh ${uName(r.oleh)}.`,
        act: [['task', t.id, 'Buka activity']],
      });
    if (r.status === 'disetujui' && r.dari === me.id && r.by !== me.id && baru(r.diputus, 7))
      P({
        id: 'reqd:' + r.id + ':lama',
        p: 2,
        tag: 'Activity dialihkan',
        ts: r.diputus,
        c: 'info',
        sg: t.subgrup,
        d: (r.diputus || '').slice(0, 10),
        teks: `${tcode(t)} ${t.judul} dialihkan dari Anda ke ${uName(r.ke)} oleh ${uName(r.oleh)}.`,
        act: [['task', t.id, 'Buka activity']],
      });
  });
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
        teks: 'Laporan progres minggu ini siap diunduh sebagai PDF.',
        act: [['lap', '', 'Unduh laporan']],
      });
  }
  // ---- target mingguan (spec target §8) ----
  {
    const mi = mingguIni(),
      wd = new Date(td + 'T00:00:00Z').getUTCDay(),
      TA = (S.targets || []).filter(tgAktif);
    if (mg) {
      // Jumat (s.d. Minggu): target minggu ini yang belum tercapai → bawa atau tidak tercapai
      // keputusan target → Manager penanggung jawab (mgrTarget, core.js)
      const milik = (x) => mgrTarget(x).includes(me.id);
      const belum = targetMg(mi).filter((x) => !x.hasil && milik(x));
      if ((wd === 5 || wd === 6 || wd === 0) && belum.length)
        P({
          id: 'tgjm:' + mi,
          p: 1,
          tag: 'Keputusan akhir minggu',
          jenis: 'Target',
          judul: `${belum.length} target belum tercapai minggu ini`,
          ket: 'Bawa ke minggu depan atau tutup sebagai tidak tercapai.',
          c: 'mid',
          sg: '',
          d: td,
          teks: `${belum.length} target belum tercapai minggu ini: bawa ke minggu depan atau tidak tercapai?`,
          act: [['tgmg', mi, 'Buka Portofolio']],
        });
      // mulai Senin, tetap muncul sampai diputuskan: target minggu lalu (atau lebih lama) yang belum tercapai
      const pk = TA.filter((x) => !x.hasil && x.minggu < mi && milik(x)).sort((a, b) =>
        a.minggu.localeCompare(b.minggu),
      );
      if (pk.length) {
        const lalu = pk.every((x) => x.minggu === addDays(mi, -7));
        P({
          id: 'tgpk:' + mi,
          p: 0,
          tag: 'Target perlu keputusan',
          jenis: 'Target',
          judul: `${pk.length} target ${pk.every((x) => x.minggu === addDays(mi, -7)) ? 'minggu lalu' : 'minggu sebelumnya'} perlu diputuskan`,
          ket: `Bawa atau tutup sebagai tidak tercapai: ${pk
            .slice(0, 3)
            .map((x) => kodeTarget(x))
            .join(', ')}${pk.length > 3 ? ', …' : ''}.`,
          c: 'lo',
          sg: '',
          d: pk[0].minggu,
          teks: `${pk.length} target ${lalu ? 'minggu lalu' : 'minggu sebelumnya'} perlu diputuskan: bawa atau tutup (tidak tercapai). ${pk
            .slice(0, 3)
            .map((x) => kodeTarget(x))
            .join(', ')}${pk.length > 3 ? ', …' : ''}`,
          act: [['tgmg', pk[0].minggu, 'Putuskan di Portofolio']],
        });
      }
      // Senin–Jumat: belum ada target sama sekali minggu ini di portofolio yang wajib target
      const wj = tops()
        .filter((g) => g.wajib && (!scope || g.id === topId(scope)))
        .map((g) => g.id);
      if (wd >= 1 && wd <= 5 && wj.length && !targetMg(mi).some((x) => wj.includes(topId(x.prog))))
        P({
          id: 'tg0:' + mi,
          p: 1,
          tag: 'Belum ada target minggu ini',
          jenis: 'Target',
          judul: 'Belum ada target minggu ini',
          ket: `${mgLabel(mi)} (${mgRentang(mi)}) di portofolio yang wajib punya target.`,
          c: 'mid',
          sg: '',
          d: td,
          teks: `Belum ada target ${mgLabel(mi)} (${mgRentang(mi)}) di portofolio yang wajib punya target.`,
          act: [
            ['tgadd', mi, '+ Tambah target'],
            ['tgmg', mi, 'Buka Portofolio'],
          ],
        });
    }
    // PIC target: target baru / dibawa / tercapai (7 hari terakhir, bukan oleh dirinya sendiri)
    TA.forEach((x) => {
      if (x.pic !== me.id) return;
      const kd = kodeTarget(x);
      if (x.dibuatOleh !== me.id && baru(x.dibuatPada, 7))
        P({
          id: 'tgp:' + x.id,
          p: 2,
          tag: x.asal ? 'Target dibawa' : 'Target baru',
          ts: x.dibuatPada,
          c: 'info',
          sg: x.prog,
          d: (x.dibuatPada || '').slice(0, 10),
          teks: `Anda PIC target ${kd}: ${x.sasaran}${x.asal ? ` (dibawa ${x.kaliDibawa}× dari ${kodeTarget(tgById(x.asal))})` : ''}.`,
          act: [['tgbuka', x.id, 'Lihat target']],
        });
      if (x.hasil === 'tercapai' && (x.otomatis || x.evalOleh !== me.id) && baru(x.evalPada, 7))
        P({
          id: 'tgok:' + x.id + ':' + x.evalPada,
          p: 2,
          tag: 'Target tercapai',
          ts: x.evalPada,
          warna: 'ok',
          c: 'info',
          sg: x.prog,
          d: (x.evalPada || '').slice(0, 10),
          teks: `Target ${kd} tercapai${x.otomatis ? ' otomatis (semua activity diterima)' : ' (ditandai ' + uName(x.evalOleh) + ')'}: ${x.sasaran}.`,
          act: [['tgbuka', x.id, 'Lihat target']],
        });
    });
    // PIC tugas yang dipindah karena targetnya dibawa ke minggu berikutnya
    S.tasks.forEach((t) => {
      const x = t.pic === me.id && t.target ? tgById(t.target) : null;
      if (!x || !x.asal || !tgAktif(x) || x.dibuatOleh === me.id || !baru(x.dibuatPada, 7)) return;
      if (!t.dibuatPada || t.dibuatPada >= x.dibuatPada) return;
      P({
        id: 'tgpd:' + t.id + ':' + x.id,
        p: 2,
        tag: 'Activity dipindah ke target baru',
        ts: x.dibuatPada,
        c: 'info',
        sg: t.subgrup,
        d: (x.dibuatPada || '').slice(0, 10),
        teks: `${tcode(t)} ${t.judul}: activity dipindah ke ${kodeTarget(x)} karena target ${kodeTarget(tgById(x.asal))} dibawa ke minggu berikutnya.`,
        act: [['task', t.id, 'Buka activity']],
      });
    });
  }
  S.tasks.forEach((t) => {
    if (!inScope(t)) return;
    const c = tcode(t),
      pic = uName(t.pic),
      sg = t.subgrup,
      buka = [['task', t.id, 'Buka activity']];
    // judul diubah orang lain → pemberi tugas
    if (
      t.judulUbah &&
      t.judulUbah.oleh !== me.id &&
      pemberiOf(t) === me.id &&
      t.pic !== me.id &&
      baru(t.judulUbah.at, 7)
    )
      P({
        id: 'jdl:' + t.id + ':' + t.judulUbah.at,
        p: 2,
        tag: 'Judul activity diubah',
        ts: t.judulUbah.at,
        c: 'info',
        sg,
        d: t.judulUbah.at.slice(0, 10),
        teks: `${uName(t.judulUbah.oleh)} mengubah judul ${c} dari "${t.judulUbah.dari}" menjadi "${t.judul}".`,
        act: [['task', t.id, 'Lihat activity']],
      });
    if (!isOpen(t)) {
      // perlu review (✓ / ↩) → Manager pemberi activity, atau Manager tim asal PIC (mgrTujuan, core.js);
      // tertunda bila lebih dari 1 hari kerja
      if (t.review === 'menunggu' && mg && mgrTujuan(t, 'review').includes(me.id)) {
        const hk = hkSejak(t.ditutupPada);
        P({
          id: 'rvw:' + t.id + ':' + t.ditutupPada,
          p: 0,
          tag: hk > 1 ? 'Review tertunda · ' + hk + ' hari kerja' : 'Perlu review',
          jenis: hk > 1 ? 'Review tertunda ' + hk + ' hari kerja' : 'Review activity',
          ts: t.ditutupPada,
          ket: `Ditutup ${uPendek(t.ditutupOleh || t.pic)} sebagai ${hasilName(t.hasilTutup)}${t.target && tgById(t.target) ? ', untuk target ' + kodeTarget(tgById(t.target)) : ''}${t.tenggat && tglTutup(t) > base(t) ? ', terlambat dari deadline' : ''}.`,
          cat: t.catatanTutup ? (t.hasilTutup === 'tidak_bisa' ? 'Alasan: ' : 'Hasil: ') + t.catatanTutup : '',
          bukti: /^https:\/\/\S+$/i.test(t.tautanTutup || '') ? t.tautanTutup : '',
          by: 'Ditutup oleh ' + uName(t.ditutupOleh || t.pic),
          judul: c + ' ' + t.judul,
          rows: [
            ['Hasil', hasilName(t.hasilTutup)],
            [
              'Ditutup',
              dmy(tglTutup(t)) + (t.tenggat ? (tglTutup(t) > base(t) ? ' · terlambat' : ' · tepat waktu') : ''),
            ],
            ['Catatan', t.catatanTutup || '–'],
            ['PIC', pic],
          ],
          c: hk > 1 ? 'lo' : 'mid',
          sg,
          d: tglTutup(t),
          teks: `${pic} menutup ${c} ${t.judul} (${hasilName(t.hasilTutup)}).`,
          act: [
            ['rvok', t.id, '✓ Terima'],
            ['rvback', t.id, '↩ Kembalikan'],
            ['task', t.id, 'Buka activity'],
          ],
        });
      }
      // sudah oke → PIC dan pemberi tugas (bukan penilainya sendiri)
      if (
        t.review === 'ok' &&
        t.reviewOleh !== me.id &&
        baru(t.reviewPada, 7) &&
        (t.pic === me.id || (pemberiOf(t) === me.id && t.pic !== me.id))
      )
        P({
          id: 'ok:' + t.id + ':' + t.reviewPada,
          p: 2,
          tag: 'Activity diterima',
          ts: t.reviewPada,
          warna: 'ok',
          c: 'info',
          sg,
          d: (t.reviewPada || '').slice(0, 10),
          teks:
            t.pic === me.id
              ? `Activity Anda diterima: ${c} ${t.judul} (${hasilName(t.hasilTutup).toLowerCase()}), oleh ${uName(t.reviewOleh)}.`
              : `${c} ${t.judul} (${pic}, ${hasilName(t.hasilTutup).toLowerCase()}) diterima oleh ${uName(t.reviewOleh)}.`,
          act: buka,
        });
      return;
    }
    // tugas baru diberikan → PIC (info, tanpa Terima)
    if (t.pic === me.id && t.ditugaskanOleh && t.ditugaskanOleh !== me.id && baru(t.ditugaskanPada, 7))
      P({
        id: 'asg:' + t.id + ':' + t.ditugaskanPada,
        p: 1,
        tag: 'Activity baru dari ' + uName(t.ditugaskanOleh),
        ts: t.ditugaskanPada,
        c: 'info',
        sg,
        d: (t.ditugaskanPada || '').slice(0, 10),
        teks: `${c} ${t.judul}${t.tenggat ? ' · deadline ' + dmy(t.tenggat) : ''}.${t.catatan ? ' ' + t.catatan.slice(0, 140) : ''}`,
        act: buka,
      });
    // penugasan lintas tim → Manager tim asal PIC (info, selain Manager pemberi)
    if (mg && baru(t.ditugaskanPada, 7) && mgrTujuan(t, 'lintas').includes(me.id))
      P({
        id: 'lt:' + t.id + ':' + t.ditugaskanPada,
        p: 2,
        tag: 'Manager ' + uName(t.ditugaskanOleh) + ' memberi activity ke ' + uName(t.pic),
        ts: t.ditugaskanPada,
        c: 'info',
        sg,
        d: (t.ditugaskanPada || '').slice(0, 10),
        teks: `Manager ${uName(t.ditugaskanOleh)} memberi activity ke ${pic} (tim ${timName(timOf(t.pic))}): ${c} ${t.judul}${t.tenggat ? ' · deadline ' + dmy(t.tenggat) : ''}.`,
        act: buka,
      });
    // dikembalikan (↩ + catatan) → PIC
    if (t.pic === me.id && t.reviewCatatan && t.reviewOleh && t.reviewOleh !== me.id)
      P({
        id: 'rev:' + t.id + ':' + t.reviewPada,
        p: 0,
        tag: '↩ Dikembalikan ' + uName(t.reviewOleh),
        jenis: 'Activity Anda dikembalikan',
        ts: t.reviewPada,
        judul: c + ' ' + t.judul,
        ket: `${uPendek(t.reviewOleh)}: ${t.reviewCatatan}${t.tenggat ? ' Deadline ' + dmy(t.tenggat) + '.' : ''}`,
        c: 'lo',
        sg,
        d: t.tenggat || '9',
        teks: `${c} ${t.judul}: ${t.reviewCatatan}${t.tenggat ? ' · deadline ' + dmy(t.tenggat) : ''}`,
        act: buka,
      });
    const ld = lateDays(t),
      kdh = adaKendala(t) ? hkSejak(t.terhambatSejak) : 0;
    // eskalasi → Manager tim asal PIC (aturan isEskalasi & mgrTujuan, core.js); tembusan info ke Manager pemberi
    if (mg && isEskalasi(t) && tembusanEsk(t) === me.id)
      P({
        id: 'eskt:' + t.id + ':' + (ld > 3 ? 'd' + t.tenggat : 'k' + t.terhambatSejak.slice(0, 10)),
        p: 2,
        tag: 'Tembusan eskalasi',
        c: 'info',
        sg,
        d: td,
        teks: `Tembusan eskalasi: ${c} ${t.judul} (PIC ${pic}) ${ld > 3 ? 'lewat deadline ' + ld + ' hari' : 'terkendala ' + kdh + ' hari kerja'}; dieskalasi ke ${mgrTujuan(t, 'eskalasi').map(uName).join(', ')}.`,
        act: buka,
      });
    if (mg && isEskalasi(t) && mgrTujuan(t, 'eskalasi').includes(me.id))
      P({
        id: 'esk:' + t.id + ':' + (ld > 3 ? 'd' + t.tenggat : 'k' + t.terhambatSejak.slice(0, 10)),
        p: 0,
        tag: ld > 3 ? 'Eskalasi · lewat deadline ' + ld + ' hari' : 'Eskalasi · kendala ' + kdh + ' hari kerja',
        jenis: ld > 3 ? 'Eskalasi, lewat deadline ' + ld + ' hari' : 'Eskalasi, kendala ' + kdh + ' hari kerja',
        ket: `PIC ${pic}. Deadline ${dmy(t.tenggat)}${ld ? ', lewat ' + ld + ' hari' : ''}.${adaKendala(t) ? ' Kendala: ' + t.alasan.replace(/[.\s]+$/, '') + '.' : ''}`,
        judul: c + ' ' + t.judul,
        rows: [
          ['Deadline', dmy(t.tenggat) + (ld ? ' · lewat ' + ld + ' hari' : '')],
          ['Kendala', adaKendala(t) ? t.alasan + ' · sejak ' + dmy(tglWIB(t.terhambatSejak)) : ''],
          ['PIC', pic],
        ],
        c: 'lo',
        sg,
        d: t.tenggat || '9',
        teks: `${c} ${t.judul} (PIC ${pic})`,
        act: [...buka, ['tprog', sg, 'Activity project ini']],
      });
    if (t.pic !== me.id) return;
    // lewat deadline → PIC
    if (ld > 0)
      P({
        id: 'late:' + t.id + ':' + t.tenggat,
        p: 0,
        tag: 'Lewat deadline ' + ld + ' hari' + (ld > 3 ? ' · dieskalasi ke Manager' : ''),
        jenis: 'Lewat deadline ' + ld + ' hari',
        judul: c + ' ' + t.judul,
        ket: `Deadline ${dmy(t.tenggat)}${ld > 3 ? ', dieskalasi ke Manager' : ''}. Geser deadline, tandai kendala, atau tutup activity-nya.`,
        c: ld > 3 ? 'lo' : 'mid',
        sg,
        d: t.tenggat,
        teks: `${c} ${t.judul} lewat deadline ${dmy(t.tenggat)}. Geser deadline, tandai kendala, atau tutup activity-nya.`,
        act: buka,
      });
    // deadline 3 hari ke depan → PIC
    else if (t.tenggat && t.tenggat <= addDays(td, 3))
      P({
        id: 'soon:' + t.id + ':' + t.tenggat,
        p: 2,
        tag: 'Deadline dekat',
        c: 'mid',
        sg,
        d: t.tenggat,
        teks: `${c} ${t.judul} deadline ${dmy(t.tenggat)}${dd(td, t.tenggat) === 0 ? ', hari ini' : ', ' + dd(td, t.tenggat) + ' hari lagi'}.`,
        act: buka,
      });
  });
  // arahan belum jadi tugas
  S.notes.forEach((n) => {
    if (
      n.done ||
      !(sa || mine(n.grup)) ||
      (scope && n.grup !== topId(scope)) ||
      S.tasks.some((t) => t.dariCatatan === n.id)
    )
      return;
    if (sa) {
      // Manager: arahan yang lama atau portofolio tanpa Admin Grup; Super Admin lain: program yang ia pegang
      const lama = wdays((n.dibuat || '').slice(0, 10) || n.tanggal, td) > 2,
        hasAdm = S.users.some((u) => u.aktif && u.role === 'admin' && (u.grup || []).includes(n.grup));
      if (mg ? !(lama || !hasAdm) : !subs(n.grup).some((x) => x.pj === me.id)) return;
    }
    const a = [];
    if (can.create(n.grup)) a.push(['nmk', n.id, 'Jadikan activity']);
    if (can.tick(n)) a.push(['ndone', n.id, 'Tandai sudah ditindaklanjuti']);
    if (!a.length) return;
    const wd = wdays((n.dibuat || '').slice(0, 10) || n.tanggal, td),
      old = wd > 2;
    P({
      id: 'note:' + n.id + (old ? ':old' : ''),
      p: old ? 0 : n.sumber === 'direksi' || n.sumber === 'vp' ? 1 : 3,
      jenis: 'Arahan ' + srcName(n.sumber),
      ts: n.dibuat,
      judul: n.teks,
      ket: `${n.oleh ? 'Dari ' + uName(n.oleh) + '. ' : ''}Belum dijadikan activity${old ? ', ' + wd + ' hari kerja' : ''}.`,
      tag:
        (old ? 'Arahan belum jadi activity · ' + wd + ' hari kerja · ' : 'Arahan ') +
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
// arahan → tugas: prioritas = ya, tanpa tag; program ditebak dari teks arahan di portofolionya
function noteToTask(n) {
  const ok = (s) => s.parent === n.grup && can.create(s.id),
    sg = guessProg(n.teks, ok) || (subs(n.grup).find((s) => can.create(s.id)) || {}).id;
  if (!sg) {
    toast('Buat project dulu di portofolio ini.');
    return;
  }
  openTask(null, {
    judul: n.teks.slice(0, 160),
    subgrup: sg,
    prioritas: 'tinggi',
    catatan: 'Dari arahan ' + srcName(n.sumber) + (n.tanggal ? ' ' + dmy(n.tanggal) : '') + ': ' + n.teks,
    dariCatatan: n.id,
  });
}
function doAct(a, r) {
  if (a === 'lap') return openLap();
  if (a === 'rvok') return openReview(r, 'ok');
  if (a === 'rvback') return openReview(r, 'back');
  if (a === 'agenda') return viewAgenda(r);
  if (a === 'olink') {
    const g = aById(r);
    if (g && /^https:\/\//i.test(g.tautan || '')) window.open(g.tautan, '_blank', 'noopener');
    return;
  }
  if (a === 'lproc') return setLay(r, 'diproses');
  if (a === 'lsiap') return setLay(r, 'siap');
  if (a === 'ltolak') return setLay(r, 'ditolak');
  if (a === 'pread') readMsg(r);
  else if (a === 'preply') replyMsg(r);
  else if (a === 'pview') viewMsg(r);
  else if (a === 'rok') decideReq(r, true);
  else if (a === 'rno') decideReq(r, false);
  else if (a === 'task') openTask(r);
  else if (a === 'tprog') pfKeTugas(r, '');
  else if (a === 'tgbuka') bukaTarget(r);
  else if (a === 'tgadd') openTarget(null, { minggu: r });
  else if (a === 'tgmg') {
    PF.mode = 'minggu';
    PF.minggu = r;
    PF.buka = '';
    pfSimpan();
    go('program');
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
// ---- pesan ----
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
function askPic(id) {
  const t = tAny(id);
  if (!t) return;
  modal(
    `<form id="aF">${head('Ajukan pengalihan PIC')}<p class="note">${esc(tcode(t) + ' ' + t.judul)} · PIC sekarang ${esc(uName(t.pic))}${t.ditugaskanOleh ? ' · diberikan ' + esc(uName(t.ditugaskanOleh)) : ''}</p><label for="aP">Usulan PIC baru<select id="aP" required>${workers()
      .filter((u) => u.id !== t.pic)
      .map((u) => `<option value="${esc(u.id)}">${esc(u.nama)}</option>`)
      .join(
        '',
      )}</select></label><label for="aW">Alasan<input id="aW" maxlength="200" required placeholder="mis. beban kerja penuh sampai pertengahan Desember"></label><p class="note">Diputuskan Manager. Sampai disetujui, activity tetap menjadi tanggung jawab PIC sekarang.</p><div class="row act"><button class="btn" type="submit">Ajukan</button><button class="btn g" type="button" data-close>Batal</button></div></form>`,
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
        toast(
          'Pengajuan dikirim ke ' +
            (mgrTujuan(t, 'pic').map(uName).join(', ') || 'Manager') +
            '. Activity tetap dipegang ' +
            uName(t.pic) +
            ' sampai diputuskan.',
        );
      };
    },
  );
}
function decideReq(id, ok) {
  const r = (S.req || []).find((x) => x.id === id),
    t = r && tAny(r.task);
  if (!r || !t || r.jenis !== 'pic' || r.status !== 'menunggu' || !can.decide()) return;
  const now = new Date().toISOString(),
    putus = (st) => {
      r.status = st;
      r.oleh = me.id;
      r.diputus = now;
    };
  if (!ok) {
    putus('ditolak');
    commit('menolak pengalihan PIC ' + tcode(t) + ' ke ' + uName(r.ke), t.judul);
    toast('Pengalihan ditolak. PIC tetap ' + uName(t.pic) + '.');
    return;
  }
  if (!isOpen(t)) {
    putus('ditolak');
    commit('menolak pengalihan PIC (activity sudah ditutup)', t.judul);
    toast('Activity sudah ditutup, PIC tidak bisa dialihkan.');
    return;
  }
  DB.tugas('ubah_tugas', { p_id: t.id, p_perubahan: { pic_id: r.ke } })
    .then(() => {
      const r2 = (S.req || []).find((x) => x.id === id);
      if (r2) {
        r2.status = 'disetujui';
        r2.oleh = me.id;
        r2.diputus = now;
      }
      commit('menyetujui pengalihan PIC ' + tcode(t) + ' ke ' + uName(r.ke), t.judul);
      toast('PIC dialihkan ke ' + uName(r.ke) + '.');
    })
    .catch((e) => toast(e.message));
}
function compose(pre) {
  const R = S.users.filter((u) => u.aktif && u.id !== me.id && u.role !== 'viewer'),
    sel = (pre && pre.ke) || [];
  modal(
    `<form id="cF">${head('Kirim pesan ke tim')}<fieldset class="steps"><legend>Kepada</legend><label class="ck"><input type="checkbox" id="cAll"> Semua tim</label>${R.map((u) => `<label class="ck"><input type="checkbox" class="cTo" value="${esc(u.id)}" ${sel.includes(u.id) ? 'checked' : ''}> ${esc(u.nama)} <span class="note">· ${esc(u.jabatan || roleName(u.role))}</span></label>`).join('')}</fieldset>
<label for="cT">Pesan<textarea id="cT" maxlength="1000" required></textarea></label>
${can.assign() ? '<label class="ck"><input type="checkbox" id="cTask"> Jadikan juga activity untuk setiap penerima (prioritas)</label>' : '<input type="checkbox" id="cTask" hidden>'}
<div id="cTk" class="steps" hidden style="display:flex;flex-direction:column;gap:10px"><label for="cJ">Judul activity<input id="cJ" maxlength="300"></label><div class="g2"><label for="cS">Project<select id="cS">${subOpts('', (s) => can.create(s.id))}</select></label><label for="cD">Deadline<input type="date" id="cD" value="${addDays(today(), 7)}"></label></div></div>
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
        if (tk.checked && !b.querySelector('#cJ').value) {
          const tx = b.querySelector('#cT').value.trim();
          b.querySelector('#cJ').value = tx.slice(0, 160);
          const g = guessProg(tx, (s) => can.create(s.id));
          if (g) b.querySelector('#cS').value = g;
        }
      };
      b.querySelector('#cF').onsubmit = async (e) => {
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
        const j = b.querySelector('#cJ').value.trim() || tx.slice(0, 160),
          sg = b.querySelector('#cS').value,
          dl = b.querySelector('#cD').value,
          picT = tk.checked
            ? ke.filter((i) => {
                const u = uById(i);
                return u && u.role !== 'pimpinan';
              })
            : [];
        if (tk.checked && (!sg || !dl || dl < today())) {
          m.textContent = 'Pilih project dan deadline (hari ini atau sesudahnya) untuk activity-nya.';
          return;
        }
        const now = new Date().toISOString();
        S.pesan = S.pesan || [];
        S.pesan.push({ id: uid(), dari: me.id, ke, teks: tx, at: now, baca: {}, balasan: [] });
        closeM();
        commit('mengirim pesan ke ' + ke.map(uName).join(', '), tx);
        let nT = 0;
        for (const i of picT) {
          try {
            await DB.tugas('tambah_tugas', {
              p_judul: j,
              p_program_id: sg,
              p_pic_id: i,
              p_mulai: today(),
              p_tenggat: dl,
              p_prioritas: true,
              p_catatan: 'Dari pesan ' + uName(me.id) + ': ' + tx,
            });
            nT++;
          } catch (err) {
            toast('Activity untuk ' + uName(i) + ' gagal dibuat: ' + err.message);
          }
        }
        if (nT) {
          addLog('memberi ' + nT + ' activity dari pesan', j);
          save();
        }
        toast('Pesan terkirim' + (nT ? ' dan ' + nT + ' activity dibuat.' : '.'));
      };
    },
  );
}
function asgPanel() {
  const L = S.tasks
    .filter((t) => t.dibuatOleh === me.id || t.ditugaskanOleh === me.id)
    .sort((a, b) => !isOpen(a) - !isOpen(b) || (a.tenggat || '9').localeCompare(b.tenggat || '9'))
    .slice(0, 8);
  return `<div class="panel"><h2>Penugasan dari Anda</h2><ul class="att">${L.map((t) => `<li><button type="button" data-t="${esc(t.id)}"><b>${esc(t.judul)}</b><span><span class="code">${esc(tcode(t))}</span> · ${esc(uName(t.pic))} · ${kolName(kolomOf(t))}${t.tenggat ? ' · deadline ' + dmy(t.tenggat) : ''}${isLate(t) ? ' · <span class="bad">lewat ' + lateDays(t) + ' hari</span>' : ''}${adaKendala(t) ? ' · ' + bendera() : ''}</span></button></li>`).join('') || '<li><p class="empty">Belum ada activity yang Anda berikan.</p></li>'}</ul></div>`;
}
const rowsH = (m) =>
  `${m.judul ? `<p class="mt">${esc(m.judul)}</p>` : ''}<dl class="mrows">${m.rows
    .filter((r) => r[1])
    .map(([l, x]) => `<div><dt>${esc(l)}</dt><dd>${esc(x)}</dd></div>`)
    .join('')}</dl>`;
const GOLD = [
  ['Satu activity, satu PIC, satu deadline', 'Deadline boleh digeser bila perlu; deadline awal tetap tercatat.'],
  ['Ada kendala? Tandai kendala dan tulis butuh bantuan apa', 'Tulis juga dari siapa bantuannya, supaya bisa dibantu.'],
  [
    'Selesai atau tidak bisa? Tutup dengan catatan, Manager menilai',
    'Lampirkan link hasil bila ada. Manager memberi ✓ Terima atau ↩ Kembalikan dengan catatan.',
  ],
];
const goldH = () => `<ol class="gold">${GOLD.map(([a, b]) => `<li><b>${a}</b><span>${b}</span></li>`).join('')}</ol>`;
const kindOf = (m) =>
  /^(req|lay|rvw):/.test(m.id)
    ? 'acc'
    : /^(asg|lt|eskt|ok|soon|jdl|reqd|layd|rpl|rem|lap|tgp|tgok|tgpd):/.test(m.id)
      ? 'info'
      : 'act';
// ---- tampilan Kotak masuk (spec tampilan §7, mockup kotak-masuk) ----
// jenis butir keputusan/tindakan → warna label & kotak ikon (pur ungu, wait amber, run biru, teal, bad merah)
const KM_JENIS = {
  note: ['pur', 'arahan'],
  rvw: ['wait', 'cek'],
  req: ['run', 'alih'],
  lay: ['teal', 'ruang'],
  esk: ['bad', 'bendera'],
  late: ['bad', 'jam'],
  rev: ['wait', 'ubah'],
  psn: ['run', 'pesan'],
  tgpk: ['run', 'portofolio'],
  tgjm: ['run', 'portofolio'],
  tg0: ['run', 'portofolio'],
  rem: ['run', 'agenda'],
};
// tombol utama butir (paling kanan); tombol lain sekunder di depannya. "Buka tugas" lewat judul.
const KM_UTAMA = ['rvok', 'rok', 'nmk', 'lsiap', 'preply', 'tgmg'];
const KM_LABEL = { rvok: 'Terima', rvback: 'Kembalikan', ndone: 'Catat saja', tgadd: 'Tambah target' };
const kmPf = (m) => m.id.split(':')[0];
// waktu butir: "dd/mm hh.mm" (WIB) bila ada cap waktu, selain itu "dd/mm"
function kmWaktu(m) {
  if (m.ts) {
    const w = wib(m.ts);
    if (w) return w.slice(0, 5) + ' ' + w.slice(-5).replace(':', '.');
  }
  return m.d && m.d.length >= 10 ? tglPendek(m.d) : '';
}
const kmKunci = (m) => (m.ts ? new Date(m.ts).toISOString() : m.d || '9');
function kmTombol(m) {
  const A = m.act || [],
    u = A.find((x) => KM_UTAMA.includes(x[0])) || A[0],
    lain = A.filter((x) => x !== u && !(x[0] === 'task' && u && u[0] !== 'task')),
    b = (x, kelas) =>
      `<button type="button" class="btn${kelas}" data-a="${x[0]}" data-r="${esc(x[1])}">${esc(KM_LABEL[x[0]] || x[2])}</button>`;
  return u ? lain.map((x) => b(x, ' g')).join('') + b(u, '') : '';
}
function kmButir(m, tunda) {
  const pf = kmPf(m),
    [w, ik] = KM_JENIS[pf] || ['run', 'info'],
    tk = (m.act || []).find((x) => x[0] === 'task'),
    judul = m.judul || m.teks,
    ket = m.ket != null ? m.ket : m.judul ? m.teks : m.by || '';
  return `<li class="kmi"><span class="kmik ${w}" aria-hidden="true">${ik === 'bendera' ? bendera() : ikon(ik)}</span><div class="kmb"><div class="kmm"><span class="kmj ${w}">${esc(m.jenis || m.tag)}</span><span class="kmw num">${esc(kmWaktu(m))}</span>${tunda ? `<button type="button" class="kmt" data-uns="${esc(m.id)}">Batal tunda</button>` : `<button type="button" class="kmt" data-snz="${esc(m.id)}">Tunda sampai besok</button>`}</div>${tk ? `<button type="button" class="kmh" data-a="task" data-r="${esc(tk[1])}">${esc(judul)}</button>` : `<div class="kmh">${esc(judul)}</div>`}${ket ? `<div class="kmk">${esc(ket)}</div>` : ''}${m.rows && !m.ket ? rowsH({ rows: m.rows }) : ''}${m.cat || m.bukti ? `<div class="kmc">${esc(m.cat || '')}${m.bukti ? ` <a href="${esc(m.bukti)}" target="_blank" rel="noopener">Buka bukti</a>` : ''}</div>` : ''}</div><div class="kma">${kmTombol(m)}</div></li>`;
}
// titik warna butir Info: hijau = tercapai/oke, merah = ditolak/kendala, biru = lainnya
const kmTitik = (m) => (m.warna === 'ok' ? 'ok' : m.c === 'lo' ? 'bad' : 'run');
// butir Info yang teksnya belum menyebut jenisnya diberi awalan label (mis. "Tugas baru dari …: ")
const KM_AWALAN = ['asg', 'soon', 'rem', 'rpl'];
function kmInfo(m) {
  const a = (m.act || [])[0],
    teks = (KM_AWALAN.includes(kmPf(m)) ? m.tag + ': ' : '') + m.teks;
  return `<li class="kmn"><span class="kmd ${kmTitik(m)}" aria-hidden="true"></span>${a ? `<button type="button" class="kmx" data-a="${a[0]}" data-r="${esc(a[1])}" title="${esc(a[2])}">${esc(teks)}</button>` : `<span class="kmx">${esc(teks)}</span>`}<span class="kmw num">${esc(kmWaktu(m))}</span><button type="button" class="kmz" data-snz="${esc(m.id)}" data-perm="1" aria-label="Tutup info" title="Tutup">${ikon('tutup')}</button></li>`;
}
// kolom kanan: agenda hari ini (yang terdekat dari jam sekarang disorot)
function kmAgenda() {
  const td = today(),
    L = (S.agenda || [])
      .filter((a) => !a.batal && agMine(a) && a.tanggal === td)
      .sort((a, b) => a.jam.localeCompare(b.jam)),
    jm = wib(new Date().toISOString()).slice(-5).replace('.', ':'),
    dekat = L.find((a) => (a.selesai || a.jam) >= jm) || null;
  return `<section class="panel kmr"><h2>Agenda hari ini</h2>${
    L.map((a) => {
      const st =
          luring(a) && a.lokasi !== 'luar' && a.ruang && a.ruang.minta
            ? a.layanan === 'siap'
              ? ', ruangan siap'
              : ', menunggu ruangan'
            : '',
        tp = luring(a) ? tempatOf(a) : BENTUK[a.bentuk] || '';
      return `<div class="kag${a === dekat ? ' now' : ''}"><span class="kagj num">${esc(a.jam.replace(':', '.'))}</span><div><button type="button" class="kagt" data-ag="${esc(a.id)}">${esc(a.judul)}</button><div class="kagk">${esc(tp + st)}</div>${daring(a) && a.tautan ? `<a class="kagl" href="${esc(a.tautan)}" target="_blank" rel="noopener">Buka tautan rapat</a>` : ''}</div></div>`;
    }).join('') || '<p class="empty">Tidak ada agenda hari ini.</p>'
  }</section>`;
}
// kolom kanan: deadline sampai Jumat (minggu ini; Sabtu/Minggu → Jumat depan), lewat deadline paling atas
function kmDeadline() {
  const td = today(),
    j0 = jumatOf(monday(td)),
    jm = td > j0 ? addDays(j0, 7) : j0,
    rel = (t) => me.role === 'superadmin' || (me.role === 'admin' && mine(t.subgrup)) || t.pic === me.id,
    L = S.tasks
      .filter((t) => inScope(t) && rel(t) && isOpen(t) && t.tenggat && t.tenggat <= jm)
      .sort((a, b) => a.tenggat.localeCompare(b.tenggat));
  return `<section class="panel kmr"><h2>Deadline sampai Jumat</h2>${
    L.length
      ? `<div class="kdl2">${L.slice(0, 10)
          .map(
            (t) =>
              `<button type="button" data-t="${esc(t.id)}" title="${esc(tcode(t) + ' · ' + uName(t.pic))}">${esc(t.judul)}</button>${isLate(t) ? `<span class="lb bad num">lewat ${lateDays(t)} hari</span>` : `<span class="kdd num">${tglPendek(t.tenggat)}</span>`}`,
          )
          .join('')}</div>${L.length > 10 ? `<p class="note">dan ${L.length - 10} activity lain</p>` : ''}`
      : '<p class="empty">Tidak ada deadline sampai Jumat.</p>'
  }</section>`;
}
function sentPanel() {
  const L0 = (S.pesan || []).filter((p) => p.dari === me.id),
    L = L0.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 5);
  return L0.length
    ? `<section class="panel kmr"><h2>Pesan terkirim</h2><ul class="att">${L.map((p) => {
        const n = p.ke.filter((i) => (p.baca || {})[i]).length;
        return `<li><button type="button" data-pv="${esc(p.id)}"><b>${esc(p.teks.slice(0, 90))}</b><span>${esc(wib(p.at))} · dibaca ${n}/${p.ke.length}${(p.balasan || []).length ? ' · ' + p.balasan.length + ' balasan' : ''}</span></button></li>`;
      }).join('')}</ul></section>`
    : '';
}
function vKotak(v) {
  v.dataset.v = 'kotak';
  const A = allMsgs(),
    L = A.filter((m) => !snzd(m.id)),
    urut = (a, b) => kmKunci(a).localeCompare(kmKunci(b)),
    K = L.filter((m) => kindOf(m) !== 'info').sort(urut),
    I = L.filter((m) => kindOf(m) === 'info').sort((a, b) => kmKunci(b).localeCompare(kmKunci(a))),
    Z = A.filter((m) => snzd(m.id) && kindOf(m) !== 'info'),
    mg = mgrRecv() || K.some((m) => kindOf(m) === 'acc'),
    kata = mg ? 'keputusan' : 'tindakan';
  // kanan kepala halaman: Beri tugas · Kirim pesan · Laporan mingguan
  $('vact').innerHTML =
    `<div class="tgact">${can.assign() ? '<button class="btn g" type="button" data-asg>Beri activity</button>' : ''}${can.msg() ? '<button class="btn g" type="button" data-cmp>Kirim pesan</button>' : ''}<button class="btn g" type="button" data-lap>Laporan mingguan</button></div>`;
  $('vsub').textContent = K.length
    ? `${K.length} hal menunggu ${kata} Anda, yang paling lama di atas.`
    : `Tidak ada yang menunggu ${kata} Anda.`;
  $('vsub').hidden = false;
  v.innerHTML = `<div class="kmg"><div class="kml"><section class="panel kmp"><div class="kmph"><h2>Perlu ${kata} Anda</h2>${K.length ? `<span class="kmbad num">${K.length}</span>` : ''}</div><ul class="kml0">${K.map((m) => kmButir(m, false)).join('') || `<li class="empty">Tidak ada yang menunggu ${kata} Anda.</li>`}</ul>${Z.length ? `<details class="kmz0"><summary>Ditunda sampai besok <span class="num">${Z.length}</span></summary><ul class="kml0">${Z.map((m) => kmButir(m, true)).join('')}</ul></details>` : ''}</section><section class="panel kmp"><div class="kmph"><h2>Info</h2>${I.length ? '<button type="button" class="kmall" data-digok>Tandai semua sudah dilihat</button>' : ''}</div><ul class="kml0">${I.map(kmInfo).join('') || '<li class="empty">Belum ada info baru.</li>'}</ul></section></div><aside class="kmside">${kmAgenda()}${kmDeadline()}${can.msg() ? sentPanel() : ''}</aside></div>`;
  const klik = (e) => {
    if (e.target.closest('[data-cmp]')) return compose();
    if (e.target.closest('[data-asg]')) return openTask(null, { pic: '' });
    if (e.target.closest('[data-lap]')) return openLap();
    if (e.target.closest('[data-digok]')) {
      S.snz = S.snz || {};
      I.forEach((m) => {
        (S.snz[me.id] = S.snz[me.id] || {})[m.id] = addDays(today(), 3650);
      });
      save();
      render();
      toast('Semua info ditandai sudah dilihat.');
      return;
    }
    const pv = e.target.closest('[data-pv]');
    if (pv) return viewMsg(pv.dataset.pv);
    const ag2 = e.target.closest('[data-ag]');
    if (ag2) return viewAgenda(ag2.dataset.ag);
    const a = e.target.closest('[data-a]'),
      s = e.target.closest('[data-snz]'),
      u = e.target.closest('[data-uns]'),
      t = e.target.closest('[data-t]');
    if (a) return doAct(a.dataset.a, a.dataset.r);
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
  v.onclick = klik;
  $('vact').onclick = klik;
}
