/* Dashboard SPB · lapisan data Supabase
 * - Memuat seluruh data dari database ke model S yang dipakai tampilan.
 * - save(): membandingkan S dengan potret terakhir dari server, lalu mengirim HANYA kolom yang berubah
 *   (insert / update / delete per tabel). Aturan akses diperiksa server (RLS + trigger).
 * - Tugas TIDAK disimpan per kolom: semua aksi tugas lewat fungsi RPC (DB.tugas), dipakai juga bot WA.
 * - Perubahan dari orang lain masuk lewat Realtime, lalu tampilan dimuat ulang otomatis.
 */
(function () {
  const C = window.SPB_CONFIG || {};
  const siap = !!(C.url && C.key && !/GANTI/i.test(C.url + C.key) && window.supabase);
  const SB = siap
    ? window.supabase.createClient(C.url, C.key, {
        auth: { persistSession: true, autoRefreshToken: true, storageKey: 'spb-auth' },
      })
    : null;

  // ---- konversi nilai: tampilan memakai '' untuk kosong, database memakai null ----
  const N = (v) => (v === '' || v === undefined ? null : v);
  const E = (v) => (v == null ? '' : String(v));
  const TS = (v) => (v ? new Date(v).toISOString() : '');
  const DT = (v) => (v ? String(v).slice(0, 10) : '');
  const T5 = (v) => (v ? String(v).slice(0, 5) : '');
  const B = (v) => !!v;
  const idOf = (o) => o._id || (o._id = uid());
  const by = (L, k) => {
    const m = new Map();
    (L || []).forEach((r) => {
      const x = r[k];
      if (!m.has(x)) m.set(x, []);
      m.get(x).push(r);
    });
    return m;
  };

  // =================================================================
  // 1) database -> S
  // =================================================================
  function build(d, myId) {
    const pp = by(d.pengguna_portofolio, 'pengguna_id');
    const users = d.pengguna.map((r) => ({
      id: r.id,
      username: r.username,
      email: r.email,
      nama: r.nama,
      jabatan: r.jabatan,
      role: r.peran,
      grup: (pp.get(r.id) || []).map((x) => x.portofolio_id),
      eskalasi: r.penerima_eskalasi,
      tim: E(r.tim_id),
      layanan: r.layanan,
      aktif: r.aktif,
      mustChange: r.wajib_ganti_password,
      login: TS(r.login_terakhir),
      wa: E(r.no_wa),
      salt: '',
      pw: '',
    }));
    const groups = [
      ...d.portofolio.map((r) => ({
        id: r.id,
        kode: r.kode,
        nama: r.nama,
        warna: r.warna,
        warnaGelap: r.warna_gelap || '',
        parent: '',
        deskripsi: r.deskripsi,
        pj: E(r.pj_id),
        target: '',
        wajib: r.wajib_target !== false,
        arsip: r.arsip,
        urut: r.urut,
      })),
      ...d.program.map((r) => ({
        id: r.id,
        kode: r.kode,
        nama: r.nama,
        warna: '',
        parent: r.portofolio_id,
        deskripsi: r.deskripsi,
        pj: E(r.pj_id),
        target: DT(r.target),
        arsip: r.arsip,
        urut: r.urut,
        // project customer oriented (hanya dibaca; tulis lewat RPC tambah_project / ubah_project)
        jenis: r.jenis || 'jenis_pekerjaan_lama',
        template: E(r.template_id),
        picProj: E(r.pic_id),
        status: r.status || 'aktif',
        alasanStatus: E(r.alasan_status),
        dibuatPada: TS(r.dibuat_pada),
      })),
    ];
    const dl = by(d.tugas_dilihat, 'tugas_id');
    // semua tugas (open dan closed) dalam satu daftar; kolom lama (tag, checklist, dependensi, durasi,
    // perpanjangan, status lama) tidak dimuat lagi
    const tasks = d.tugas.map((r) => ({
      id: r.id,
      no: r.no,
      subgrup: r.program_id,
      judul: r.judul,
      prioritas: r.prioritas,
      pic: E(r.pic_id),
      mulai: DT(r.mulai),
      tenggat: DT(r.tenggat),
      baseline: DT(r.tenggat_awal),
      milestone: r.milestone,
      tautan: r.tautan,
      catatan: r.catatan,
      alasan: r.kendala,
      terhambatSejak: TS(r.terkendala_sejak),
      keadaan: r.keadaan || 'open',
      hasilTutup: E(r.hasil_tutup),
      catatanTutup: E(r.catatan_tutup),
      tautanTutup: E(r.tautan_tutup),
      ditutupPada: TS(r.ditutup_pada),
      ditutupOleh: E(r.ditutup_oleh),
      review: E(r.review),
      reviewCatatan: E(r.review_catatan),
      reviewOleh: E(r.direview_oleh),
      reviewPada: TS(r.direview_pada),
      ditugaskanOleh: E(r.ditugaskan_oleh),
      ditugaskanPada: TS(r.ditugaskan_pada),
      judulUbah:
        r.judul_lama != null
          ? { dari: r.judul_lama, oleh: E(r.judul_diubah_oleh), at: TS(r.judul_diubah_pada) }
          : undefined,
      sumber: E(r.sumber),
      dariCatatan: E(r.dari_arahan_id),
      dibuatOleh: r.dibuat_oleh,
      dibuatPada: TS(r.dibuat_pada),
      diubahOleh: E(r.diubah_oleh),
      diubahPada: TS(r.diubah_pada),
      target: E(r.target_id),
      jenisKerja: E(r.jenis_pekerjaan),
      ack: Object.fromEntries((dl.get(r.id) || []).map((x) => [x.pengguna_id, TS(x.pada)])),
    }));
    // target mingguan (hanya dibaca; tulis lewat RPC tambah/ubah/hapus_target, tandai/batal_tercapai, putuskan_target)
    const semuaTarget = (d.target_mingguan || []).map((r) => ({
      id: r.id,
      prog: r.program_id,
      minggu: DT(r.minggu),
      no: r.no,
      sasaran: r.sasaran,
      selesaiBila: r.selesai_bila,
      counterpart: r.counterpart || '',
      lokasi: r.lokasi || '',
      pic: E(r.pic_id),
      manager: E(r.manager_id),
      milestone: B(r.milestone),
      hasil: E(r.hasil),
      otomatis: B(r.tercapai_otomatis),
      catatanEval: E(r.catatan_evaluasi),
      evalOleh: E(r.dievaluasi_oleh),
      evalPada: TS(r.dievaluasi_pada),
      asal: E(r.asal_id),
      kaliDibawa: r.kali_dibawa || 0,
      dibuatOleh: E(r.dibuat_oleh),
      dibuatPada: TS(r.dibuat_pada),
      jenis: r.jenis || 'pendukung',
      tahap: E(r.template_milestone_id),
      urutanTahap: r.urutan_tahap || 0,
      menuju: E(r.menuju_id),
      bukti: E(r.bukti_url),
    }));
    // target kunci (tahap project) dipisah ke S.kunci sampai menu Portofolio › Project terpasang (langkah 4):
    // minggunya boleh kosong dan belum dikenal menu target mingguan, Kotak masuk, sidebar, dan laporan.
    const targets = semuaTarget.filter((x) => x.jenis !== 'kunci'),
      kunci = semuaTarget.filter((x) => x.jenis === 'kunci');
    // project customer oriented: master stakeholder/lokasi, template tahap (hanya dibaca; tulis lewat RPC)
    const shProg = by(d.program_stakeholder, 'program_id'),
      lkProg = by(d.program_lokasi, 'program_id');
    groups.forEach((g) => {
      if (!g.parent) return;
      g.stakeholder = (shProg.get(g.id) || []).sort((a, b) => a.urutan - b.urutan).map((x) => x.stakeholder_id);
      g.lokasi = (lkProg.get(g.id) || []).map((x) => x.lokasi_id);
    });
    const stakeholder = (d.stakeholder || []).map((r) => ({
      id: r.id,
      nama: r.nama,
      alias: r.alias || [],
      jenis: r.jenis,
      gabung: E(r.digabung_ke),
    }));
    const lokasi = (d.lokasi || []).map((r) => ({ id: r.id, nama: r.nama, jenis: r.jenis, gabung: E(r.digabung_ke) }));
    const templat = (d.template_tahap || [])
      .sort((a, b) => a.urut - b.urut)
      .map((r) => ({ id: r.id, nama: r.nama, aktif: r.aktif }));
    const tahapTpl = (d.template_milestone || [])
      .sort((a, b) => a.template_id.localeCompare(b.template_id) || a.urutan - b.urutan)
      .map((r) => ({
        id: r.id,
        templat: r.template_id,
        urutan: r.urutan,
        nama: r.nama,
        outcome: r.outcome_baku,
        buktiWajib: B(r.bukti_wajib),
        buktiKet: E(r.bukti_ket),
        aktif: B(r.aktif),
        diubahOleh: E(r.diubah_oleh),
        diubahPada: TS(r.diubah_pada),
      }));
    const req = d.permintaan.map((r) => {
      const o = {
        id: r.id,
        task: r.tugas_id,
        by: r.diajukan_oleh,
        at: TS(r.diajukan_pada),
        status: r.status,
        alasan: r.alasan,
        oleh: E(r.diputus_oleh),
        diputus: TS(r.diputus_pada),
      };
      if (r.jenis === 'pic') Object.assign(o, { jenis: 'pic', dari: E(r.dari_pic), ke: E(r.ke_pic) });
      else if (r.jenis === 'batal') o.jenis = 'batal';
      else Object.assign(o, { dari: DT(r.dari_tanggal), ke: DT(r.ke_tanggal) });
      return o;
    });
    const notes = d.arahan.map((r) => ({
      id: r.id,
      grup: r.portofolio_id,
      sumber: r.sumber,
      teks: r.teks,
      tanggal: DT(r.tanggal),
      done: r.selesai,
      by: E(r.selesai_oleh),
      at: TS(r.selesai_pada),
      oleh: E(r.dicatat_oleh),
      dibuat: TS(r.dibuat_pada),
    }));
    const ps = by(d.agenda_peserta, 'agenda_id'),
      ar = by(d.agenda_ruangan, 'agenda_id');
    const ruangan = (d.ruangan || [])
      .sort((a, b) => a.lantai - b.lantai || a.urut - b.urut || a.nama.localeCompare(b.nama))
      .map((r) => ({ id: r.id, nama: r.nama, kapasitas: r.kapasitas, lantai: r.lantai, area: r.area, aktif: r.aktif }));
    const agenda = d.agenda.map((r) => ({
      id: r.id,
      judul: r.judul,
      tanggal: DT(r.tanggal),
      jam: T5(r.jam_mulai),
      selesai: T5(r.jam_selesai),
      tempat: r.tempat,
      peserta: (ps.get(r.id) || []).map((x) => x.pengguna_id),
      oleh: r.dibuat_oleh,
      ruang: { minta: r.minta_ruang, nama: r.ruang_nama },
      konsumsi: {
        minta: r.minta_konsumsi,
        jumlah: r.konsumsi_jumlah,
        jenis: r.konsumsi_jenis,
        catatan: r.konsumsi_catatan,
        siap: r.konsumsi_siap,
      },
      mitra: E(r.mitra),
      bentuk: r.bentuk || 'offline',
      tautan: E(r.tautan_rapat),
      lokasi: r.lokasi || 'kantor',
      ruangan: (ar.get(r.id) || []).map((x) => x.ruangan_id),
      layanan: E(r.layanan_status),
      layananCatatan: r.layanan_catatan,
      layananOleh: E(r.layanan_oleh),
      layananPada: TS(r.layanan_pada),
      dibuat: TS(r.dibuat_pada),
      batal: r.batal,
    }));
    const pn = by(d.pesan_penerima, 'pesan_id'),
      pb = by(d.pesan_balasan, 'pesan_id');
    const pesan = d.pesan.map((r) => {
      const rc = pn.get(r.id) || [];
      return {
        id: r.id,
        dari: r.pengirim_id,
        teks: r.teks,
        at: TS(r.dibuat_pada),
        ke: rc.map((x) => x.pengguna_id),
        baca: Object.fromEntries(rc.filter((x) => x.dibaca_pada).map((x) => [x.pengguna_id, TS(x.dibaca_pada)])),
        balasan: (pb.get(r.id) || [])
          .sort((a, b) => a.dibuat_pada.localeCompare(b.dibuat_pada))
          .map((x) => ({ _id: x.id, by: x.penulis_id, teks: x.teks, at: TS(x.dibuat_pada) })),
      };
    });
    const tautan = d.tautan
      .sort((a, b) => a.urut - b.urut)
      .map((r) => ({ id: r.id, nama: r.nama, url: r.url, ket: r.keterangan }));
    const cfgRow = d.pengaturan.find((r) => r.kunci === 'folder_dokumen');
    const sahRow = d.pengaturan.find((r) => r.kunci === 'template_tahap_sah');
    const pref = d.preferensi_pengguna.find((r) => r.pengguna_id === myId);
    return {
      v: 15,
      users,
      tim: (d.tim || []).sort((a, b) => a.urut - b.urut).map((r) => ({ id: r.id, nama: r.nama })),
      groups,
      tasks,
      targets,
      kunci,
      stakeholder,
      lokasi,
      templat,
      tahapTpl,
      tplSah: sahRow ? sahRow.nilai : null,
      req,
      notes,
      agenda,
      ruangan,
      pesan,
      tautan,
      cfg: cfgRow ? cfgRow.nilai : { folderNama: 'BUSDEV BIO', folderUrl: '' },
      snz: myId ? { [myId]: (pref && pref.tunda) || {} } : {},
      seen: myId && pref && pref.aturan_dilihat ? { [myId]: DT(pref.aturan_dilihat) } : {},
      log: d.log_aktivitas.map((r) => ({
        _id: r.id,
        at: TS(r.dibuat_pada),
        by: E(r.pengguna_id),
        aksi: r.aksi,
        judul: r.judul,
      })),
      lnkv2: 1,
    };
  }

  // =================================================================
  // 2) S -> baris database (urutan = urutan simpan; induk lebih dulu)
  // =================================================================
  const SPEC = [
    {
      t: 'pengguna',
      pk: ['id'],
      ins: false,
      rows: () =>
        S.users.map((u) => ({
          id: u.id,
          nama: u.nama,
          jabatan: E(u.jabatan),
          peran: u.role,
          penerima_eskalasi: B(u.eskalasi),
          tim_id: N(u.tim),
          layanan: B(u.layanan),
          wajib_ganti_password: B(u.mustChange),
        })),
    },
    {
      t: 'portofolio',
      pk: ['id'],
      rows: () =>
        S.groups
          .filter((g) => !g.parent)
          .map((g) => ({
            id: g.id,
            kode: g.kode,
            nama: g.nama,
            warna: g.warna || '#1f6fd1',
            warna_gelap: g.warnaGelap || null,
            deskripsi: E(g.deskripsi),
            pj_id: N(g.pj),
            urut: g.urut || 0,
            wajib_target: g.wajib !== false,
            arsip: B(g.arsip),
          })),
    },
    {
      t: 'program',
      pk: ['id'],
      rows: () =>
        S.groups
          .filter((g) => g.parent)
          .map((g) => ({
            id: g.id,
            portofolio_id: g.parent,
            kode: g.kode,
            nama: g.nama,
            deskripsi: E(g.deskripsi),
            pj_id: N(g.pj),
            target: N(g.target),
            urut: g.urut || 0,
            arsip: B(g.arsip),
          })),
    },
    {
      t: 'pengguna_portofolio',
      pk: ['pengguna_id', 'portofolio_id'],
      upd: false,
      del: true,
      rows: () => S.users.flatMap((u) => (u.grup || []).map((g) => ({ pengguna_id: u.id, portofolio_id: g }))),
    },
    {
      t: 'arahan',
      pk: ['id'],
      del: true,
      rows: () =>
        S.notes.map((n) => ({
          id: n.id,
          portofolio_id: n.grup,
          sumber: n.sumber || 'internal',
          teks: n.teks,
          tanggal: N(n.tanggal),
          dicatat_oleh: N(n.oleh),
          selesai: B(n.done),
          selesai_oleh: N(n.by),
          selesai_pada: N(n.at),
          dibuat_pada: N(n.dibuat) || undefined,
        })),
    },
    {
      t: 'tugas_dilihat',
      pk: ['tugas_id', 'pengguna_id'],
      upd: false,
      rows: () =>
        S.tasks.flatMap((t) =>
          Object.entries(t.ack || {}).map(([u, at]) => ({ tugas_id: t.id, pengguna_id: u, pada: N(at) || undefined })),
        ),
    },
    {
      t: 'permintaan',
      pk: ['id'],
      rows: () =>
        (S.req || []).map((r) => {
          const j = r.jenis === 'pic' ? 'pic' : r.jenis === 'batal' ? 'batal' : 'perpanjangan';
          return {
            id: r.id,
            jenis: j,
            tugas_id: r.task,
            diajukan_oleh: r.by,
            diajukan_pada: N(r.at) || undefined,
            status: r.status || 'menunggu',
            dari_tanggal: j === 'perpanjangan' ? N(r.dari) : null,
            ke_tanggal: j === 'perpanjangan' ? N(r.ke) : null,
            dari_pic: j === 'pic' ? N(r.dari) : null,
            ke_pic: j === 'pic' ? N(r.ke) : null,
            alasan: E(r.alasan),
            diputus_oleh: N(r.oleh),
            diputus_pada: N(r.diputus),
          };
        }),
    },
    {
      t: 'agenda',
      pk: ['id'],
      rows: () =>
        (S.agenda || []).map((a) => ({
          id: a.id,
          judul: a.judul,
          tanggal: a.tanggal,
          jam_mulai: a.jam,
          jam_selesai: N(a.selesai),
          tempat: E(a.tempat),
          dibuat_oleh: a.oleh,
          minta_ruang: B(a.ruang && a.ruang.minta),
          ruang_nama: E(a.ruang && a.ruang.nama),
          minta_konsumsi: B(a.konsumsi && a.konsumsi.minta),
          konsumsi_jumlah: (a.konsumsi && a.konsumsi.jumlah) || 0,
          konsumsi_jenis: E(a.konsumsi && a.konsumsi.jenis),
          konsumsi_catatan: E(a.konsumsi && a.konsumsi.catatan),
          konsumsi_siap: B(a.konsumsi && a.konsumsi.siap),
          mitra: E(a.mitra),
          bentuk: a.bentuk || 'offline',
          tautan_rapat: E(a.tautan),
          lokasi: a.lokasi || 'kantor',
          layanan_status: N(a.layanan),
          layanan_catatan: E(a.layananCatatan),
          layanan_oleh: N(a.layananOleh),
          layanan_pada: N(a.layananPada),
          batal: B(a.batal),
          dibuat_pada: N(a.dibuat) || undefined,
        })),
    },
    {
      t: 'agenda_peserta',
      pk: ['agenda_id', 'pengguna_id'],
      upd: false,
      del: true,
      rows: () => (S.agenda || []).flatMap((a) => (a.peserta || []).map((u) => ({ agenda_id: a.id, pengguna_id: u }))),
    },
    {
      t: 'agenda_ruangan',
      pk: ['agenda_id', 'ruangan_id'],
      upd: false,
      del: true,
      rows: () => (S.agenda || []).flatMap((a) => (a.ruangan || []).map((r) => ({ agenda_id: a.id, ruangan_id: r }))),
    },
    {
      t: 'pesan',
      pk: ['id'],
      upd: false,
      rows: () =>
        (S.pesan || []).map((p) => ({
          id: p.id,
          pengirim_id: p.dari,
          teks: p.teks,
          dibuat_pada: N(p.at) || undefined,
        })),
    },
    {
      t: 'pesan_penerima',
      pk: ['pesan_id', 'pengguna_id'],
      rows: () =>
        (S.pesan || []).flatMap((p) =>
          (p.ke || []).map((u) => ({ pesan_id: p.id, pengguna_id: u, dibaca_pada: N((p.baca || {})[u]) })),
        ),
    },
    {
      t: 'pesan_balasan',
      pk: ['id'],
      upd: false,
      rows: () =>
        (S.pesan || []).flatMap((p) =>
          (p.balasan || []).map((x) => ({
            id: idOf(x),
            pesan_id: p.id,
            penulis_id: x.by,
            teks: x.teks,
            dibuat_pada: N(x.at) || undefined,
          })),
        ),
    },
    {
      t: 'tautan',
      pk: ['id'],
      del: true,
      rows: () =>
        (S.tautan || []).map((x, i) => ({ id: x.id, nama: x.nama, url: x.url, keterangan: E(x.ket), urut: i })),
    },
    {
      t: 'pengaturan',
      pk: ['kunci'],
      upsert: true,
      rows: () =>
        (S.cfg ? [{ kunci: 'folder_dokumen', nilai: S.cfg }] : []).concat(
          S.tplSah ? [{ kunci: 'template_tahap_sah', nilai: S.tplSah }] : [],
        ),
    },
    {
      t: 'preferensi_pengguna',
      pk: ['pengguna_id'],
      upsert: true,
      rows: () =>
        DB.myId
          ? [{ pengguna_id: DB.myId, tunda: (S.snz || {})[DB.myId] || {}, aturan_dilihat: N((S.seen || {})[DB.myId]) }]
          : [],
    },
    {
      t: 'log_aktivitas',
      pk: ['id'],
      upd: false,
      rows: () =>
        (S.log || [])
          .filter((l) => DB.myId && l.by === DB.myId)
          .map((l) => ({
            id: idOf(l),
            pengguna_id: l.by,
            aksi: l.aksi,
            judul: E(l.judul),
            dibuat_pada: N(l.at) || undefined,
          })),
    },
  ];
  const clean = (r) => {
    const o = {};
    for (const k in r) if (r[k] !== undefined) o[k] = r[k];
    return o;
  };
  const keyOf = (sp, r) => sp.t + '|' + sp.pk.map((k) => r[k]).join('|');
  function collect() {
    const m = new Map();
    for (const sp of SPEC)
      for (const r0 of sp.rows()) {
        const r = clean(r0);
        m.set(keyOf(sp, r), { sp, r });
      }
    return m;
  }

  // =================================================================
  // 3) memuat, menyimpan, sinkron
  // =================================================================
  const DB = {
    ok: siap,
    sb: SB,
    gen: 0,
    snap: new Map(),
    busy: () => false,
    onApply: null,
    onError: null,
    onSaved: null,
    myId: '',
  };
  const TABEL = [
    'pengguna',
    'pengguna_portofolio',
    'tim',
    'portofolio',
    'program',
    'arahan',
    'tugas',
    'target_mingguan',
    'template_tahap',
    'template_milestone',
    'stakeholder',
    'lokasi',
    'program_stakeholder',
    'program_lokasi',
    'tugas_dilihat',
    'permintaan',
    'agenda',
    'agenda_peserta',
    'agenda_ruangan',
    'ruangan',
    'pesan',
    'pesan_penerima',
    'pesan_balasan',
    'tautan',
    'pengaturan',
    'preferensi_pengguna',
  ];
  async function ambil(t) {
    const out = [];
    for (let i = 0; ; i += 1000) {
      const { data, error } = await SB.from(t)
        .select('*')
        .range(i, i + 999);
      if (error) throw new Error(t + ': ' + error.message);
      out.push(...data);
      if (data.length < 1000) break;
    }
    return out;
  }
  DB.fetchAll = async function () {
    const res = await Promise.all(TABEL.map(ambil));
    const d = Object.fromEntries(TABEL.map((t, i) => [t, res[i]]));
    const lg = await SB.from('log_aktivitas').select('*').order('dibuat_pada', { ascending: false }).limit(300);
    d.log_aktivitas = lg.error ? [] : lg.data;
    return d;
  };
  DB.apply = function (d) {
    S = build(d, DB.myId);
    if (me) me = S.users.find((u) => u.id === me.id) || null;
    DB.snap = new Map([...collect()].map(([k, v]) => [k, JSON.stringify(v.r)]));
  };

  let queue = Promise.resolve(),
    flushing = false,
    dirty = false;
  DB.save = function () {
    DB.gen++;
    dirty = true;
    if (!flushing) {
      flushing = true;
      queue = queue.then(flushLoop);
    }
  };
  DB.idle = () => queue;
  DB.pending = () => flushing || dirty;
  async function flushLoop() {
    try {
      while (dirty) {
        dirty = false;
        await flush();
      }
    } finally {
      flushing = false;
    }
  }
  const pkObj = (sp, r) => Object.fromEntries(sp.pk.map((k) => [k, r[k]]));
  async function flush() {
    if (!SB || !S) return;
    const cur = collect(),
      errs = [];
    let changed = 0;
    for (const sp of SPEC) {
      const ins = [],
        ups = [];
      for (const [k, { sp: s2, r }] of cur) {
        if (s2 !== sp) continue;
        const old = DB.snap.get(k);
        if (old === undefined) {
          if (sp.ins !== false) ins.push([k, r]);
          continue;
        }
        const js = JSON.stringify(r);
        if (js === old || sp.upd === false) continue;
        const o = JSON.parse(old),
          ch = {};
        for (const f in r) if (JSON.stringify(r[f]) !== JSON.stringify(o[f])) ch[f] = r[f];
        if (Object.keys(ch).length) ups.push([k, r, ch]);
      }
      if (ins.length) {
        const rows = ins.map((x) => x[1]);
        const q = sp.upsert ? SB.from(sp.t).upsert(rows, { onConflict: sp.pk.join(',') }) : SB.from(sp.t).insert(rows);
        const { error } = await q;
        if (error) errs.push(sp.t + ': ' + error.message);
        else {
          ins.forEach(([k, r]) => DB.snap.set(k, JSON.stringify(r)));
          changed += rows.length;
        }
      }
      for (const [k, r, ch] of ups) {
        const q = sp.upsert
          ? SB.from(sp.t)
              .upsert(r, { onConflict: sp.pk.join(',') })
              .select(sp.pk[0])
          : SB.from(sp.t).update(ch).match(pkObj(sp, r)).select(sp.pk[0]);
        const { data, error } = await q;
        if (error) errs.push(sp.t + ': ' + error.message);
        else if (!data || !data.length) errs.push(sp.t + ': perubahan ditolak (tidak punya hak)');
        else {
          DB.snap.set(k, JSON.stringify(r));
          changed++;
        }
      }
    }
    for (const sp of [...SPEC].reverse()) {
      if (!sp.del) continue;
      for (const [k, old] of DB.snap) {
        if (!k.startsWith(sp.t + '|') || cur.has(k)) continue;
        const { data, error } = await SB.from(sp.t)
          .delete()
          .match(pkObj(sp, JSON.parse(old)))
          .select(sp.pk[0]);
        if (error) errs.push(sp.t + ': ' + error.message);
        else if (!data || !data.length) errs.push(sp.t + ': penghapusan ditolak (tidak punya hak)');
        else {
          DB.snap.delete(k);
          changed++;
        }
      }
    }
    if (errs.length) {
      DB.onError && DB.onError(errs);
      DB.refresh(true);
    } else if (changed) {
      DB.onSaved && DB.onSaved(changed);
      later();
    }
  }

  // ---- muat ulang dari server (Realtime, interval, kembali ke tab) ----
  let refreshing = false,
    again = false,
    pending = null,
    pendingGen = 0,
    tmr = 0;
  const later = () => {
    clearTimeout(tmr);
    tmr = setTimeout(() => DB.refresh(), 700);
  };
  DB.refresh = async function (force) {
    if (!SB || !DB.myId) return;
    if (refreshing) {
      again = true;
      return;
    }
    refreshing = true;
    try {
      await queue;
      const g = DB.gen,
        d = await DB.fetchAll();
      if (g !== DB.gen && !force) {
        again = true;
        return;
      }
      pending = d;
      pendingGen = DB.gen;
      tryApply();
    } catch (e) {
      console.warn('Muat ulang gagal', e);
    } finally {
      refreshing = false;
      if (again) {
        again = false;
        setTimeout(() => DB.refresh(), 300);
      }
    }
  };
  function tryApply() {
    if (!pending) return;
    if (DB.busy()) {
      setTimeout(tryApply, 700);
      return;
    }
    if (pendingGen !== DB.gen) {
      pending = null;
      DB.refresh();
      return;
    }
    const d = pending;
    pending = null;
    DB.apply(d);
    DB.onApply && DB.onApply();
  }
  DB.live = function () {
    if (!SB) return;
    SB.channel('spb-semua').on('postgres_changes', { event: '*', schema: 'public' }, later).subscribe();
    setInterval(() => DB.refresh(), 90000);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') DB.refresh();
    });
  };

  // =================================================================
  // 4) login & akun
  // =================================================================
  DB.session = async () => (SB ? (await SB.auth.getSession()).data.session : null);
  DB.signIn = async function (user, pw) {
    // login hanya dengan username; alamat email internal dicari di server
    const un = String(user || '')
      .trim()
      .toLowerCase();
    if (!/^[a-z0-9._-]{3,40}$/.test(un)) throw new Error('Username atau password salah.');
    const { data: email, error: e0 } = await SB.rpc('email_login', { p_username: un });
    if (e0) throw new Error('Server tidak bisa dihubungi. Coba lagi.');
    if (!email) throw new Error('Username atau password salah.');
    const { data, error } = await SB.auth.signInWithPassword({ email, password: pw });
    if (error)
      throw new Error(
        /banned/i.test(error.message)
          ? 'Akun ini dinonaktifkan. Hubungi Super Admin.'
          : /rate|many/i.test(error.message)
            ? 'Terlalu banyak percobaan. Tunggu sebentar.'
            : 'Username atau password salah.',
      );
    return data.session;
  };
  DB.profile = async function (id) {
    const { data, error } = await SB.from('pengguna').select('*').eq('id', id).single();
    if (error) throw new Error(error.message);
    return data;
  };
  DB.markLogin = (id) => SB.from('pengguna').update({ login_terakhir: new Date().toISOString() }).eq('id', id);
  DB.changePassword = async function (email, oldPw, newPw) {
    const a = await SB.auth.signInWithPassword({ email, password: oldPw });
    if (a.error) throw new Error('Password saat ini salah.');
    const b = await SB.auth.updateUser({ password: newPw });
    if (b.error) throw new Error('Gagal mengganti password: ' + b.error.message);
    const c = await SB.from('pengguna').update({ wajib_ganti_password: false }).eq('id', a.data.user.id);
    if (c.error) throw new Error(c.error.message);
  };
  DB.signOut = () => (SB ? SB.auth.signOut() : Promise.resolve());
  DB.admin = async function (aksi, body) {
    const { data, error } = await SB.functions.invoke('admin-pengguna', { body: Object.assign({ aksi }, body || {}) });
    if (error) {
      let m = error.message;
      try {
        const j = await error.context.json();
        if (j && j.error) m = j.error;
      } catch (_) {}
      throw new Error(m);
    }
    return data;
  };
  // ---- aksi tugas & target lewat fungsi RPC (tambah_tugas, ubah_tugas, geser_tenggat, set_kendala, hapus_kendala,
  //      tutup_tugas, review_tugas, tambah_target, ubah_target, hapus_target, tandai_tercapai, batal_tercapai, putuskan_target). Validasi & hak akses di server; setelah berhasil data dimuat ulang. ----
  DB.tugas = async function (fn, args) {
    if (!SB) throw new Error('Belum terhubung ke database');
    await queue;
    const { data, error } = await SB.rpc(fn, Object.assign({ p_sumber: 'web' }, args));
    if (error) throw new Error(error.message);
    DB.gen++;
    try {
      DB.apply(await DB.fetchAll());
      DB.onApply && DB.onApply();
    } catch (e) {
      DB.refresh(true);
    }
    return data;
  };
  DB._build = build;
  DB._collect = collect;
  DB._spec = SPEC;
  DB._flush = flush;
  window.DB = DB;
})();
