// Dashboard SPB — lapisan dua bahasa (ID/EN).
// Antarmuka ditulis dalam Bahasa Indonesia; bila bahasa EN dipilih, teks antarmuka diterjemahkan saat tampil.
// Data yang diketik pengguna (judul tugas, nama, catatan, nama program) tidak diterjemahkan.
(function () {
  const LANG = (() => {
    try {
      return localStorage.getItem('spbLang') === 'en' ? 'en' : 'id';
    } catch (e) {
      return 'id';
    }
  })();
  window.LANG = LANG;
  window.setLang = (l) => {
    try {
      localStorage.setItem('spbLang', l);
    } catch (e) {}
    location.reload();
  };
  let DATA = new Set();
  window.i18nSync = (S) => {
    if (LANG !== 'en' || !S) return;
    const D = new Set();
    const a = (x) => {
      if (x && typeof x === 'string') D.add(x.trim());
    };
    (S.tasks || []).forEach((t) => {
      a(t.judul);
      a(t.hasil);
      a(t.kesimpulan);
      a(t.alasan);
      a(t.butuh);
      a(t.catatan);
      a(t.terkait);
    });
    (S.users || []).forEach((u) => {
      a(u.nama);
      a(u.jabatan);
    });
    (S.notes || []).forEach((n) => a(n.teks));
    (S.agenda || []).forEach((x) => {
      a(x.judul);
      a(x.tempat);
      a(x.layananCatatan);
      a(x.ruang && x.ruang.nama);
      a(x.konsumsi && x.konsumsi.catatan);
      a(x.mitra);
      a(x.tautan);
    });
    (S.pesan || []).forEach((p) => {
      a(p.teks);
      (p.balasan || []).forEach((b) => a(b.teks));
    });
    (S.groups || []).forEach((g) => {
      a(g.nama);
      a(g.deskripsi);
    });
    (S.targets || []).forEach((g) => {
      a(g.sasaran);
      a(g.selesaiBila);
      a(g.catatanEval);
    });
    (S.stakeholder || []).forEach((x) => {
      a(x.nama);
      (x.alias || []).forEach(a);
    });
    (S.lokasi || []).forEach((x) => a(x.nama));
    (S.tahapTpl || []).forEach((x) => {
      a(x.nama);
      a(x.outcome);
      a(x.buktiKet);
    });
    (S.templat || []).forEach((x) => a(x.nama));
    (S.tautan || []).forEach((l) => {
      a(l.nama);
      a(l.ket);
    });
    (S.batal || []).forEach((t) => {
      a(t.judul);
      a(t.batalAlasan);
    });
    DATA = D;
  };
  if (LANG !== 'en') {
    window.tr = (s) => s;
    return;
  }

  // ---- teks utuh ----
  const EX = {
    // ---- target mingguan: menu Portofolio, form target & evaluasi, form tugas ----
    // ---- target mingguan langkah 3: Ringkasan eksekutif, tab Tugas, Kotak masuk, sidebar, rakor, laporan, aturan ----
    'Target minggu ini': "This week's targets",
    'tercapai': 'achieved',
    'Kendala 🚩': 'Blockers 🚩',
    'Progres target minggu ini': "This week's target progress",
    'Peta project': 'Project map',
    'Open': 'Open',
    'Lewat': 'Overdue',
    'Aktivitas terakhir': 'Last activity',
    'Milestone ◆ 90 hari ke depan': 'Milestones ◆, next 90 days',
    'Capaian 30 hari': 'Achievements, last 30 days',
    'Tidak ada yang perlu perhatian.': 'Nothing needs attention.',
    'Belum ada milestone tercapai atau activity prioritas diterima dalam 30 hari terakhir.':
      'No milestones achieved or priority activities accepted in the last 30 days.',
    'Belum ada project dengan target minggu ini atau activity open.':
      'No projects with targets this week or open activities.',
    'Semua target': 'All targets',
    'Target minggu ini ': "This week's targets ",
    'Kelompokkan per target': 'Group by target',
    'Target': 'Target',
    'Untuk target': 'For a target',
    'Di luar target': 'Outside targets',
    'Persentase activity open yang tidak dikaitkan ke target mingguan':
      'Share of open activities not linked to a weekly target',
    'Keputusan akhir minggu': 'End-of-week decision',
    'Target perlu keputusan': 'Targets need a decision',
    'Belum ada target minggu ini': 'No targets this week yet',
    'Buka Portofolio': 'Open Portfolio',
    'Putuskan di Portofolio': 'Decide in Portfolio',
    'Lihat target': 'View target',
    'Target lanjutan': 'Carried-over target',
    'Target baru': 'New target',
    'Target tercapai': 'Target achieved',
    'Activity dipindah ke target baru': 'Activity moved to a new target',
    'Target yang Anda pegang': 'Targets you own',
    'Activity project ini': "This project's activities",
    'Wajib target': 'Target required',
    'Naikkan': 'Move up',
    'Turunkan': 'Move down',
    'Aturan target mingguan': 'Weekly target rules',
    'Tercapai otomatis (semua activity diterima)': 'Achieved automatically (all activities accepted)',
    'Tidak ada target.': 'No targets.',
    'belum tercapai': 'not yet achieved',
    '· lewat': '· overdue',
    'Target mingguan': 'Weekly targets',
    'Ke minggu ini': 'Back to this week',
    'Peta target': 'Target map',
    '+ Tambah target': '+ Add target',
    'Tambah target': 'Add target',
    'Tercapai': 'Achieved',
    'Tidak tercapai': 'Not achieved',
    'Rencana': 'Planned',
    'Berjalan': 'This week',
    'Outcome:': 'Done when:',
    'Outcome': 'Outcome',
    'Belum ada activity untuk target ini.': 'No activities for this target yet.',
    'Ubah target': 'Edit target',
    'Hapus target': 'Delete target',
    'Dilanjutkan ke': 'Carried over to',
    'Buat target pertama minggu ini': "Create this week's first target",
    'Target = hasil yang ingin dicapai satu project dalam satu minggu (Senin–Jumat), dengan Outcome yang bisa dicek, plus counterpart dan lokasi bila ada. Activity dikaitkan ke target lewat form activity.':
      'A target = the result one project aims to achieve in one week (Monday–Friday), with a checkable Outcome, plus counterpart and location when relevant. Activities are linked to a target in the activity form.',
    'Belum ada target minggu ini.': 'No targets this week yet.',
    'Selesai · diterima': 'Done · accepted',
    'Tidak dapat diselesaikan · diterima': 'Could not be completed · accepted',
    '8 minggu': '8 weeks',
    'Kuartal ini': 'This quarter',
    '6 bulan': '6 months',
    'Belum ada target dalam rentang ini.': 'No targets in this range.',
    'Cara membaca': 'How to read',
    'Pilih project': 'Choose a project',
    'Nama target': 'Target name',
    '(hasil yang ingin dicapai, bukan aktivitas)': '(the result to achieve, not an activity)',
    'PIC target': 'Target PIC',
    '◆ Milestone': '◆ Milestone',
    '(boleh sampai 52 minggu ke depan; target biasa 8 minggu)': '(up to 52 weeks ahead; regular targets 8 weeks)',
    'Portofolio dan project tidak dapat diganti karena sudah ada activity yang tertaut.':
      'The portfolio and project cannot be changed because activities are already linked.',
    'Target yang sudah punya activity tidak dapat dihapus.': 'A target that already has activities cannot be deleted.',
    'mis. HoA PNRE siap paraf': 'e.g. PNRE HoA ready for initials',
    // ---- 04/12/2026: tema menggantikan program; form target (Nama target, Counterpart, Lokasi, Outcome) ----
    'Pilih portofolio.': 'Choose a portfolio.',
    'Pilih portofolio dulu': 'Choose a portfolio first',
    'Counterpart': 'Counterpart',
    'Counterpart:': 'Counterpart:',
    'Lokasi:': 'Location:',
    'mis. TOR KKP Hub Lamongan final': 'e.g. final TOR for the Lamongan Hub KKP',
    'mis. EBTKE, PIP, PT BEST': 'e.g. EBTKE, PIP, PT BEST',
    'mis. PLTU Suralaya, PLTGU Belawan': 'e.g. PLTU Suralaya, PLTGU Belawan',
    'mis. TOR final disetujui VP dan dikirim ke TVV': 'e.g. final TOR approved by the VP and sent to TVV',
    'Penanggung jawab': 'Owner',
    'mis. draft HoA final sudah dikirim ke PNRE dan disetujui legal':
      'e.g. final HoA draft sent to PNRE and approved by legal',
    'Nama target wajib diisi.': 'Target name is required.',
    'Outcome wajib diisi.': 'Outcome is required.',
    'Lihat di Minggu ini': 'Show in This week',
    'Hasil:': 'Result:',
    'Untuk target': 'For target',
    'Tanpa target': 'No target',
    'Tanpa target ✕': 'No target ✕',
    'Project diam (> 14 hari)': 'Idle projects (> 14 days)',
    '⚠ Project diam:': '⚠ Idle projects:',
    'Pilih minggu': 'Choose week',
    'Minggu sebelumnya': 'Previous week',
    'Minggu berikutnya': 'Next week',
    'Rentang peta': 'Map range',
    'Tampilan': 'View',
    'Project diam': 'Idle project',
    'Dilanjutkan dari minggu sebelumnya': 'Carried over from the previous week',
    // ---- target langkah 2b: tercapai kapan saja, keputusan akhir minggu ----
    'Target mingguan per project: hasil yang ingin dicapai minggu ini dan progres activity-nya. Target tercapai otomatis saat semua activity-nya diterima, atau ditandai Manager; mulai Jumat Manager memutuskan target yang belum tercapai.':
      'Weekly targets per project: the result to achieve this week and activity progress. A target is achieved automatically when all its activities are accepted, or marked by the Manager; from Friday the Manager decides on targets not yet achieved.',
    'Perlu keputusan': 'Needs decision',
    'Dilanjutkan': 'Carried over',
    'Tandai tercapai': 'Mark achieved',
    // ---- tampilan baru langkah 2: papan minggu, kartu ringkas, Peta target ----
    'Otomatis, semua activity diterima': 'Automatic, all activities accepted',
    'Ditandai Manager': 'Marked by Manager',
    'Batalkan': 'Undo',
    'activity untuk target sudah diterima': 'target activities accepted',
    'kendala aktif': 'active blockers',
    'hari kerja tersisa': 'working days left',
    'perlu keputusan': 'need a decision',
    'Belum': 'Not yet',
    'hari ini': 'today',
    'minggu ini': 'this week',
    'Dilanjutkan ke minggu berikutnya': 'Carried over to next week',
    'activity diterima': 'activities accepted',
    'batalkan': 'undo',
    'Batalkan tercapai': 'Undo achieved',
    'Lanjutkan ke minggu depan': 'Carry over to next week',
    'Minggu target sudah lewat, target belum tercapai.': 'The target week is over and the target is not achieved.',
    'Bila target belum tercapai minggu ini:': 'If the target is not achieved this week:',
    'Keputusan': 'Decision',
    'Simpan keputusan': 'Save decision',
    'Pilih keputusan.': 'Choose a decision.',
    'Catatan wajib diisi bila target tidak tercapai.': 'A note is required when the target is not achieved.',
    'Apa yang belum tercapai dan kenapa': 'What was not achieved and why',
    'Keputusan tersimpan.': 'Decision saved.',
    'Putuskan…': 'Decide…',
    'PIC target wajib diisi.': 'Target PIC is required.',
    '(wajib)': '(required)',
    '(opsional)': '(optional)',
    'Tercapai otomatis: semua activity diterima': 'Achieved automatically: all activities accepted',
    // ---- langkah 4: Kotak masuk, Program, rakor, laporan, aturan ----
    'Satu activity, satu PIC, satu deadline': 'One activity, one PIC, one deadline',
    'Deadline boleh digeser bila perlu; deadline awal tetap tercatat.':
      'Deadlines may be moved when needed; the original deadline stays on record.',
    'Tandai kendala sejak dini': 'Flag blockers early',
    'Uraikan kendala serta dukungan yang dibutuhkan dan dari siapa.':
      'Describe the blocker and the support needed, and from whom.',
    'Selesaikan dengan catatan hasil; Manager menilai':
      "Done or can't be done? Close it with a note; the Manager reviews",
    'Lampirkan link hasil bila ada. Manager memberi ✓ Terima atau ↩ Kembalikan dengan catatan.':
      'Attach a result link if there is one. The Manager gives ✓ Accept or ↩ Return with a note.',
    'Eskalasi dan pengingat dijalankan sistem dan muncul di Kotak masuk saat diperlukan.':
      'Escalations and reminders are run by the system and appear in the Inbox when needed.',
    'Hanya tiga ini yang perlu diingat tim. Eskalasi dan pengingat dijalankan sistem dan muncul di Kotak masuk saat diperlukan.':
      'These three are all the team needs to remember. Escalations and reminders are run by the system and appear in the Inbox when needed.',
    'Activity saya': 'My activities',
    'Activity open': 'Open activities',
    'Selesai 7 hari': 'Done, 7 days',
    'Perlu review': 'Needs review',
    'Deadline dekat': 'Deadline soon',
    'Deadline 3 hari ke depan': 'Deadline in the next 3 days',
    'Deadline 7 hari ke depan': 'Deadlines in the next 7 days',
    'Keputusan pengalihan PIC': 'PIC reassignment decisions',
    'Tidak ada deadline minggu ini.': 'No deadlines this week.',
    'Jadikan juga activity untuk setiap penerima (prioritas)': 'Also make it an activity for each recipient (priority)',
    'Pilih project dan deadline (hari ini atau sesudahnya) untuk activity-nya.':
      'Choose a project and a deadline (today or later) for the activity.',
    'Activity sudah ditutup, PIC tidak dapat dialihkan.': 'The activity is closed; the PIC cannot be reassigned.',
    'Cara membaca status program': 'How to read program status',
    'activity open': 'open activities',
    '🚩 kendala': '🚩 blockers',
    'lewat deadline': 'past deadline',
    'Belum ada milestone terjadwal': 'No milestone scheduled yet',
    'Selesai & diterima 7 hari terakhir': 'Done & accepted, last 7 days',
    'Keputusan dibutuhkan': 'Decisions needed',
    'Ringkasan': 'Summary',
    'Ditutup minggu ini': 'Closed this week',
    'Ditutup (Selesai / Tidak dapat diselesaikan)': 'Closed (Done / Could not be completed)',
    'Selesai minggu ini': 'Done this week',
    'Rencana minggu depan': 'Plan for next week',
    'Belum ada activity ditutup minggu ini.': 'No activities closed this week yet.',
    'Tidak ada kendala atau activity lewat deadline.': 'No blockers or past-deadline activities.',
    'Belum ada activity terjadwal minggu depan.': 'No activities scheduled next week yet.',
    'Maksimal 4 slide 16:9: ringkasan, selesai minggu ini beserta catatannya, kendala dan lewat deadline, serta rencana minggu depan. Tekan Unduh PDF, lalu pilih "Simpan sebagai PDF" di jendela cetak.':
      'Up to 4 slides (16:9): summary, done this week with notes, blockers and past-deadline activities, and next week\'s plan. Press Download PDF, then choose "Save as PDF" in the print window.',
    'Tepat waktu': 'On time',
    'Menunggu review': 'Awaiting review',
    'Awal kuartal / bila perlu': 'Start of quarter / when needed',
    'Manager menilai ✓ Terima / ↩ Kembalikan': 'The Manager reviews: ✓ Accept / ↩ Return',
    'Activity ditutup (Selesai atau Tidak dapat diselesaikan)': 'Activity closed (Done or Could not be completed)',
    'Milestone dan rebaseline': 'Milestones and rebaselining',
    'Memberi arahan dan activity langsung ke tim (memilih PIC dan deadline).':
      'Gives directions and activities straight to the team (choosing the PIC and deadline).',
    'Mengalihkan PIC activity yang ia berikan.': 'Reassigns the PIC of activities they assigned.',
    'Tidak menilai hasil activity: semua activity yang ditutup dinilai Manager.':
      'Does not review activity results: every closed activity is reviewed by the Manager.',
    'Menilai setiap activity yang ditutup (Selesai atau Tidak dapat): ✓ Terima atau ↩ Kembalikan dengan catatan, paling lambat 1 hari kerja.':
      "Reviews every closed activity (Done or Couldn't be done): ✓ Accept or ↩ Return with a note, within 1 working day.",
    'Memutuskan permintaan pengalihan PIC.': 'Decides PIC reassignment requests.',
    'Menangani eskalasi (lewat deadline lebih dari 3 hari, kendala lebih dari 5 hari kerja) dan memimpin rakor dengan Bahan rakor.':
      'Handles escalations (more than 3 days past deadline, a blocker older than 5 working days) and leads the coordination meeting with the Meeting brief.',
    'Activity milik Manager sendiri langsung diterima saat ditutup.':
      "The Manager's own activities are accepted as soon as they are closed.",
    'Menggeser deadline bila perlu; setiap pergeseran tercatat dan deadline awal tetap disimpan.':
      'Moves deadlines when needed; every change is recorded and the original deadline is kept.',
    'Menandai kendala beserta bantuan yang dibutuhkan.': 'Flags blockers with the help needed.',
    'Menyelesaikan activity: Selesai atau Tidak dapat diselesaikan, selalu dengan catatan (hasil yang dicapai atau alasan). Lampirkan link hasil bila ada.':
      "Closes activities: Done or Couldn't be done, always with a note (what was achieved or the reason). Attaches a result link if there is one.",
    'Mengajukan pengalihan PIC ke Manager bila perlu.': 'Asks the Manager to reassign the PIC when needed.',
    'Tidak memberi activity ke rekan. Butuh bantuan rekan: tulis di kendala.':
      "Does not assign activities to colleagues. Need a colleague's help? Write it in the blocker.",
    'Mengubah judul, project, mulai, deadline, catatan, link': 'Change title, project, start, deadline, notes, link',
    'Menandai dan menghapus kendala': 'Flag and clear blockers',
    'Menyelesaikan activity (Selesai / Tidak dapat diselesaikan)':
      'Complete activities (Done / Could not be completed)',
    'Menilai activity yang ditutup (✓ / ↩)': 'Review closed activities (✓ / ↩)',
    'Lewat deadline lebih dari 3 hari, atau kendala lebih dari 5 hari kerja':
      'More than 3 days past deadline, or a blocker older than 5 working days',
    'Folder bersama untuk file kerja tim; tautkan file ke activity lewat kolom Link.':
      "The team's shared folder for working files; link files to activities with the Link field.",
    'username + password lewat Supabase Auth (password di-hash di server). Supabase mewajibkan alamat email, jadi setiap akun diberi alamat internal otomatis username@domain-unit yang tidak dipakai untuk mengirim email. Akun dibuat dan direset lewat Edge Function admin-pengguna.':
      'username + password via Supabase Auth (passwords are hashed on the server). Supabase requires an email address, so every account gets an automatic internal address username@unit-domain that is never used to send email. Accounts are created and reset through the admin-pengguna Edge Function.',
    'setiap perubahan langsung disimpan; perubahan orang lain masuk otomatis lewat Realtime.':
      "every change is saved straight away; other people's changes arrive automatically through Realtime.",
    'kolom pengguna.no_wa sudah disiapkan; bot memanggil fungsi RPC yang sama dengan sumber = wa.':
      'the pengguna.no_wa column is ready; the bot calls the same RPC functions with sumber = wa.',
    'Pilih bentuk rapat:': 'Choose the meeting format:',
    'Rapat di luar kantor: tulis nama tempat dan alamatnya.':
      'Meeting outside the office: write the venue name and address.',
    // ---- tab Tugas (penyederhanaan 01/12/2026) ----
    'Hapus activity': 'Delete activity',
    'Hapus permanen': 'Delete permanently',
    '(wajib)': '(required)',
    'Alasan menghapus ': 'Reason for deleting ',
    'Alasan menghapus': 'Reason for deleting',
    'mis. activity uji coba': 'e.g. test activity',
    'Alasan menghapus wajib diisi.': 'A reason for deleting is required.',
    'Activity dan seluruh riwayatnya dihapus permanen. Yang tersisa hanya catatan di menu Aktivitas (kode, judul, PIC, alasan).':
      'The activity and its whole history are deleted permanently. Only an entry in the Activity menu remains (code, title, PIC, reason).',
    'Cari kode, judul, catatan…': 'Search code, title, notes…',
    'Semua project': 'All projects',
    'Saring project': 'Filter project',
    'Saring anggota': 'Filter member',
    'Prioritas saja': 'Priority only',
    'Dari': 'From',
    'Sampai': 'To',
    'Minggu ini': 'This week',
    'Bulan ini': 'This month',
    '3 bulan': '3 months',
    'Rentang cepat': 'Quick range',
    'Selesai 14 hari terakhir': 'Done in the last 14 days',
    'Buka link di tab baru': 'Open link in a new tab',
    'Ubah kendala': 'Edit blocker',
    'Tandai kendala': 'Flag a blocker',
    'Diterima': 'Accepted',
    'Terima': 'Accept',
    '✓ Terima': '✓ Accept',
    '↩ Kembalikan': '↩ Return',
    'Activity diterima': 'Activity accepted',
    'Activity Anda dikembalikan': 'Your activity was returned',
    'Batal tunda': 'Unsnooze',
    'Tidak dapat': 'Could not be done',
    'Tidak dapat diselesaikan': 'Could not be completed',
    'Kolom': 'Column',
    'Deadline': 'Deadline',
    'Apa yang dikerjakan?': 'What needs to be done?',
    'mis. Normalisasi harga kontrak ke Rp/ton franco PLTU':
      'e.g. Normalise contract prices to Rp/ton delivered to the power plant',
    'Project ditebak dari judul. Ganti bila kurang tepat.':
      'Project guessed from the title. Change it if it is not right.',
    'PIC terkunci.': 'PIC is locked.',
    'Activity yang Anda buat menjadi activity Anda sendiri. Penugasan ke anggota lain dilakukan Manager atau VP.':
      'Activities you create are assigned to you. Only the Manager or VP assigns activities to other members.',
    'Jadikan deadline ini sebagai deadline awal baru (rebaseline)':
      'Make this deadline the new original deadline (rebaseline)',
    '◆ Milestone (diatur Manager)': '◆ Milestone (set by the Manager)',
    'Catatan (opsional)': 'Notes (optional)',
    'Link file (opsional)': 'File link (optional)',
    '↗ Buka link file': '↗ Open file link',
    '↗ Link hasil': '↗ Result link',
    'Ubah / teratasi': 'Edit / resolved',
    '🚩 Kendala': '🚩 Blocker',
    'Selesaikan': 'Complete',
    'Sembunyikan activity': 'Hide activities',
    'Menunggu review Manager': 'Awaiting Manager review',
    'Apa kendalanya dan butuh bantuan siapa?': 'What is the blocker and whose help is needed?',
    'Kendala teratasi': 'Blocker resolved',
    'Kendala teratasi.': 'Blocker resolved.',
    'Kendala wajib diisi.': 'The blocker must be filled in.',
    'Kendala tersimpan.': 'Blocker saved.',
    'Hasil': 'Result',
    '(opsional)': '(optional)',
    '(wajib: alasan tidak dapat diselesaikan)': '(required: why it could not be completed)',
    '(wajib: hasil yang dicapai)': '(required: what was achieved)',
    'Hasil, kesimpulan, atau tindak lanjut': 'Result, conclusion, or follow-up',
    'Alasan activity tidak dapat diselesaikan': 'Why the activity could not be completed',
    'Activity milik Manager langsung diterima.': "The Manager's own activities are accepted right away.",
    'Setelah ditutup, activity masuk Menunggu review dan dinilai Manager.':
      'Once closed, the activity moves to Awaiting review and is assessed by the Manager.',
    'Catatan (alasan) wajib diisi bila activity tidak dapat diselesaikan.':
      'A note (reason) is required when the activity could not be completed.',
    'Catatan (hasil) wajib diisi saat menyelesaikan activity.':
      'A note (result) is required when completing an activity.',
    'Activity diselesaikan dan langsung diterima.': 'Activity completed and accepted.',
    'Activity diselesaikan. Menunggu review Manager.': 'Activity completed. Awaiting Manager review.',
    'Review activity': 'Activity review',
    '(wajib bila dikembalikan)': '(required when returning)',
    'Catatan review': 'Review note',
    'Catatan review wajib diisi bila activity dikembalikan.': 'A review note is required when returning an activity.',
    'Terima = alasan diterima; Kembalikan = activity dilanjutkan':
      'Accept = reason accepted; Return = the activity continues',
    'Apa yang perlu diperbaiki': 'What needs to be fixed',
    'Judul wajib diisi.': 'The title is required.',
    'Pilih project.': 'Choose a project.',
    'Pilih PIC.': 'Choose a PIC.',
    'Isi tanggal mulai dan deadline.': 'Fill in the start date and deadline.',
    'Deadline harus sama dengan atau setelah tanggal mulai.': 'The deadline must be on or after the start date.',
    'Link harus diawali https://': 'Links must start with https://',
    'Tampilkan yang sudah ditutup': 'Show closed activities',
    '🚩 garis merah putus-putus: ada kendala': '🚩 dashed red line: has a blocker',
    'Bingkai merah: lewat deadline': 'Red frame: past deadline',
    'Garis tipis: deadline awal': 'Thin line: original deadline',
    'Geser batang untuk memindahkan jadwal, tarik ujung kiri atau kanan untuk mengubah tanggal mulai atau deadline (tercatat di riwayat). Klik batang untuk membuka rincian.':
      'Drag a bar to move the schedule; drag its left or right end to change the start date or deadline (recorded in the history). Click a bar to open the details.',
    'Cari kode, judul, catatan, PIC…': 'Search code, title, notes, PIC…',
    'Activity ditutup': 'Closed activities',
    'Milestone ditutup': 'Milestones closed',
    'Terlambat dari deadline awal': 'Late against the original deadline',
    'Activity ditutup per minggu, 12 minggu terakhir. Tepat waktu = ditutup pada atau sebelum deadline awal.':
      'Activities closed per week, last 12 weeks. On time = closed on or before the original deadline.',
    'Ditutup': 'Closed',
    'Direview oleh': 'Reviewed by',
    'Tidak ada activity ditutup pada saringan ini.': 'No closed activities match this filter.',
    'Activity open tim': 'Open team activities',
    'Activity open per orang': 'Open activities per person',
    'Activity open': 'Open activities',
    '★ Prioritas': '★ Priority',
    'Lewat deadline': 'Past deadline',
    'Lebih dari 7 activity open': 'More than 7 open activities',
    'Activity ditutup dan diterima per minggu, 4 minggu terakhir':
      'Activities closed and accepted per week, last 4 weeks',
    'Jumlah activity open yang berjalan bersamaan per hari (activity lewat deadline dihitung setiap hari sampai ditutup). Hijau 1–3, kuning 4–6, merah 7 atau lebih.':
      'Number of open activities running at the same time per day (past-deadline activities count every day until closed). Green 1–3, yellow 4–6, red 7 or more.',
    'Semua activity yang sudah ditutup: Selesai dan Tidak dapat diselesaikan, yang sudah diterima maupun yang menunggu review.':
      'All closed activities: Done and Could not be done, both accepted and awaiting review.',
    'Siapa memegang apa dan kapan beban menumpuk. Tim bekerja lintas portofolio. Semua anggota dari kedua tim selalu tampil (tanpa saringan tim), dengan label tim di samping nama.':
      'Who holds what and when the workload piles up. The team works across portfolios. All members of both teams are always shown (no team filter), with a team label next to the name.',
    'Jadwal diperbarui.': 'Schedule updated.',
    'Username atau email': 'Username or email',
    'Kontak': 'Contact',
    'Email': 'Email',
    'Nomor WhatsApp (opsional, untuk bot WA)': 'WhatsApp number (optional, for the WA bot)',
    'Membuat akun…': 'Creating account…',
    'Klik lagi untuk reset': 'Click again to reset',
    'Data tersimpan di server dan sama untuk semua pengguna.':
      'Data is stored on the server and is the same for everyone.',
    'Belum punya akun atau lupa password? Hubungi Super Admin (Manager atau Admin & Sekretaris VP).':
      'No account yet or forgot your password? Contact a Super Admin (the Manager or the VP Admin & Secretary).',
    'Belum terhubung ke database': 'Not connected to the database',
    'Jejak siapa mengubah apa, tersimpan di server dan tidak dapat diubah atau dihapus pengguna. Ditampilkan 300 terakhir.':
      'Who changed what, stored on the server and cannot be edited or deleted by users. Showing the latest 300.',
    'Dashboard SPB': 'SPB Dashboard',
    'Prototipe': 'Prototype',
    'Menu utama': 'Main menu',
    'Sub-menu': 'Sub-menu',
    'Kotak masuk': 'Inbox',
    'Activity': 'Activities',
    'Agenda': 'Calendar',
    'Portofolio': 'Portfolio',
    'Pengaturan': 'Settings',
    'Project': 'Project',
    'Arahan & catatan': 'Directives & notes',
    'Kanban': 'Kanban',
    'Daftar': 'List',
    'Timeline': 'Timeline',
    'Riwayat': 'History',
    'Beban kerja': 'Workload',
    'Ringkasan eksekutif': 'Executive summary',
    'Portofolio & project': 'Portfolios & projects',
    'Pengguna': 'Users',
    'Aktivitas': 'Activity log',
    'Aturan & hak akses': 'Rules & access',
    'Panduan': 'Guide',
    'Tema & data': 'Theme & data',
    'Bahan rakor & laporan mingguan': 'Meeting brief & weekly report',
    'Label "Tercapai" diikuti tanggal target tercapai (DD/MM/YY).':
      'The "Achieved" label is followed by the date the target was achieved (DD/MM/YYYY).',
    'Tema terang (bawaan) atau gelap dipilih lewat tombol bulan/matahari di bilah atas dan disimpan di browser ini. Di HP, menu, pilihan portofolio, tema, dan bahasa dibuka lewat tombol ☰.':
      'Choose the light (default) or dark theme with the moon/sun button in the top bar; the choice is saved in this browser. On a phone, the menu, portfolio choice, theme and language open from the ☰ button.',
    'Tema terang': 'Light theme',
    'Tema gelap': 'Dark theme',
    'Ganti ke tema terang': 'Switch to light theme',
    'Ganti ke tema gelap': 'Switch to dark theme',
    'Direktorat Biomassa': 'Biomass Directorate',
    'target tercapai': 'targets achieved',
    'kendala': 'blockers',
    'Kelola': 'Manage',
    'Buka menu': 'Open menu',
    'Tutup menu': 'Close menu',
    'Menu samping': 'Side menu',
    'Ringkasan minggu ini': 'This week at a glance',
    'Menu akun: ganti password atau keluar': 'Account menu: change password or sign out',
    'Pilih portofolio atau project': 'Choose a portfolio or project',
    'Hanya kendala ✕': 'Blockers only ✕',
    'Hanya lewat deadline ✕': 'Past deadline only ✕',
    'Warna sekarang': 'Current colour',
    'Hijau': 'Green',
    'Arang': 'Charcoal',
    'Cokelat': 'Brown',
    'Toska': 'Teal',
    'Oranye': 'Orange',
    'Biru': 'Blue',
    'Abu-abu': 'Grey',
    'Semua orang': 'Everyone',
    'Saya': 'Me',
    'Kendala dan lewat deadline paling atas': 'Blockers and overdue on top',
    'Saringan lain': 'More filters',
    'Saringan lain: cari, project, prioritas': 'More filters: search, project, priority',
    'dinilai Manager': 'reviewed by Manager',
    '14 hari terakhir': 'last 14 days',
    'Perlu keputusan Anda': 'Needs your decision',
    'Perlu tindakan Anda': 'Needs your action',
    'Info': 'Info',
    'Agenda hari ini': "Today's agenda",
    'Deadline sampai Jumat': 'Deadlines through Friday',
    'Tidak ada agenda hari ini.': 'No agenda today.',
    'Tidak ada deadline sampai Jumat.': 'No deadlines through Friday.',
    'Belum ada info baru.': 'No new info.',
    'Tandai ditindaklanjuti': 'Mark as followed up',
    'Kirim pesan': 'Send message',
    'Buka bukti': 'Open evidence',
    'Ditunda sampai besok': 'Snoozed until tomorrow',
    'Tutup info': 'Dismiss info',
    'Dikembalikan': 'Returned',
    'Tidak ada yang menunggu keputusan Anda.': 'Nothing awaits your decision.',
    'Tidak ada yang menunggu tindakan Anda.': 'Nothing awaits your action.',
    'Semua info ditandai sudah dilihat.': 'All info marked as seen.',
    'Lanjutkan ke minggu depan atau tetapkan tidak tercapai.': 'Carry over to next week or mark as not achieved.',
    'Arahan VP': 'VP directive',
    'Arahan Direksi': 'Board directive',
    'Arahan Rapat / rakor': 'Meeting directive',
    'Arahan Audit / BPK': 'Audit directive',
    'Arahan Internal tim': 'Team directive',
    ', ruangan siap': ', room ready',
    ', menunggu ruangan': ', awaiting room',
    'Persetujuan': 'Approvals',
    'Perlu tindakan': 'Action needed',
    'Notifikasi': 'Notifications',
    'Lanjutkan': 'Continue',
    'Lanjutkan →': 'Continue →',
    '+ Tambah activity': '+ Add activity',
    '+ Beri activity': '+ Assign activity',
    '+ Kirim pesan': '+ Send message',
    '+ Jadwal baru': '+ New event',
    '+ Beri arahan': '+ Add directive',
    '+ Tambah catatan': '+ Add note',
    '+ Tambah pengguna': '+ Add user',
    '+ Portofolio': '+ Portfolio',
    '+ Project': '+ Project',
    'Tambah activity': 'Add activity',
    'Beri activity': 'Assign activity',
    'Kirim pesan ke tim': 'Send message to team',
    'Bahan rakor': 'Meeting brief',
    'Laporan mingguan': 'Weekly report',
    'Laporan mingguan (PDF)': 'Weekly report (PDF)',
    'Laporan progres mingguan': 'Weekly progress report',
    'Ganti password': 'Change password',
    'Keluar': 'Sign out',
    'Simpan': 'Save',
    'Batal': 'Cancel',
    'Tutup': 'Close',
    'Kirim': 'Send',
    'Hapus': 'Delete',
    'Ubah': 'Edit',
    'Kembali': 'Back',
    'Tambah': 'Add',
    'Setujui': 'Approve',
    'Tolak': 'Reject',
    'Balas': 'Reply',
    'Lihat': 'View',
    'Ya': 'Yes',
    'ya': 'yes',
    'Semua': 'All',
    'Total': 'Total',
    'Nama': 'Name',
    'Role': 'Role',
    'Status': 'Status',
    'Kode': 'Code',
    'Judul': 'Title',
    'Jenis': 'Type',
    'Tanggal': 'Date',
    'Mulai': 'Start',
    'Untuk': 'For',
    'Kepada': 'To',
    'Peserta': 'Participants',
    'Periode': 'Period',
    'Keterangan': 'Description',
    'Catatan': 'Notes',
    'Sumber': 'Source',
    'Pesan': 'Message',
    'Password': 'Password',
    'Username': 'Username',
    'Akun': 'Account',
    'Aktif': 'Active',
    'Grup': 'Portfolio',
    'Tenggat': 'Due date',
    'PIC': 'PIC',
    'Prioritas': 'Priority',
    'Tinggi': 'High',
    'Sedang': 'Medium',
    'Rendah': 'Low',
    'Milestone': 'Milestone',
    'Kendala': 'Blocker',
    'Isu': 'Issues',
    'Isu & kendala': 'Issues & blockers',
    'Kesimpulan': 'Conclusion',
    'Diberikan': 'Assigned',
    'Baru': 'New',
    'Nilai': 'Score',
    'Anggota': 'Member',
    'VP': 'VP',
    'Manager': 'Manager',
    'Viewer': 'Viewer',
    'Super Admin': 'Super Admin',
    'Anggota tim': 'Team member',
    'Admin & Sekretaris': 'Admin & Secretary',
    'Admin & Sekretaris VP': 'VP Admin & Secretary',
    'Pimpinan (lihat + arahan)': 'Leadership (view + directives)',
    'Manager (Super Admin)': 'Manager (Super Admin)',
    'Belum dimulai': 'Not started',
    'On progress': 'In progress',
    'Menunggu review': 'Awaiting review',
    'Selesai': 'Done',
    'Belum ada activity': 'No activities yet',
    'Tautan penting': 'Key links',
    'Kelola tautan': 'Manage links',
    'Belum ada tautan.': 'No links yet.',
    '90 hari': '90 days',
    '/ 20': '/ 20',
    'data belum cukup': 'not enough data',
    'Agenda 7 hari ke depan': 'Next 7 days',
    'Tenggat 7 hari ke depan': 'Due in the next 7 days',
    'Pesan terkirim': 'Sent messages',
    'Belum ada pesan terkirim.': 'No messages sent yet.',
    'Tidak ada agenda.': 'No events.',
    'Tidak ada tenggat minggu ini.': 'Nothing due this week.',
    'Cukup ingat 3 hal ini': 'Just remember these 3 things',
    'Mengerti': 'Got it',
    'Tiga aturan emas': 'Three golden rules',
    'Tenggat paling lama seminggu. Pekerjaan yang lebih panjang dipecah per minggu.':
      'Due dates are at most one week out. Longer work is split into weekly activities.',
    'Tulis juga apa yang dibutuhkan dan dari siapa, supaya bisa dibantu.':
      'Also note what support you need and from whom, so others can help.',
    'Selesai? Lampirkan hasilnya': 'Done? Attach the deliverable',
    'Nomor surat, nama dokumen, atau tautan. Reviewer menerima atau mengembalikan dengan komentar.':
      'Letter number, document name, or link. The reviewer accepts it or returns it with comments.',
    'Hanya tiga ini yang perlu diingat tim. Aturan lain dijalankan sistem dan muncul di Kotak masuk saat diperlukan.':
      'These three are all the team needs to remember. Other rules are enforced by the system and appear in the Inbox when needed.',
    'Keputusan yang menunggu Anda.': 'Decisions waiting for you.',
    'Jadwal': 'Schedule',
    'Ruangan': 'Room',
    'Konsumsi': 'Catering',
    'Catatan konsumsi': 'Catering notes',
    'Tempat': 'Venue',
    'Ruangan & konsumsi': 'Room & catering',
    'Diserahkan': 'Submitted',
    'Dibutuhkan': 'Needed',
    'Sejak': 'Since',
    'belum diisi': 'not filled in',
    'Permintaan ruangan & konsumsi': 'Room & catering request',
    'Bentuk': 'Format',
    'Perubahan jadwal (jam, tanggal, judul) disampaikan ke admin lewat WA; admin yang mengubahnya lewat tombol':
      'Schedule changes (time, date, title) go to the admin via WhatsApp; the admin edits the event with the',
    'di rincian agenda.': 'button in the event details.',
    'Jadwal diperbarui. Cek lagi ruangannya untuk jadwal baru.':
      'Event updated. Check the room again for the new schedule.',
    'Ruangan sudah ditetapkan. Bila tanggal, jam, atau lokasi diubah, pilihan ruangan dibuka lagi setelah disimpan supaya bisa dicek bentrok.':
      'A room is already assigned. If the date, time or location changes, room selection opens again after saving so you can check for clashes.',
    'Ubah jadwal': 'Edit event',
    'Simpan perubahan': 'Save changes',
    'Tidak ada perubahan.': 'No changes.',
    'Jadwal diperbarui.': 'Event updated.',
    'Yang hadir dari tim': 'Attending from the team',
    'Pilih minimal satu orang tim yang hadir.': 'Choose at least one team member who will attend.',
    'Keterangan (opsional)': 'Note (optional)',
    'Bila agenda dibuat oleh admin layanan sendiri, pemilihan ruangan (Tandai siap) langsung terbuka setelah jadwal disimpan, tanpa permintaan ke dirinya sendiri.':
      'If the service admin creates the event, room selection (Mark ready) opens right after saving, without a request to themselves.',
    'Status ruangan & konsumsi diperbarui.': 'Room & catering status updated.',
    'Status ruangan & konsumsi diperbarui. Pemohon mendapat pemberitahuan.':
      'Room & catering status updated. The requester has been notified.',
    'Jadwal tersimpan. Permintaan ruangan/konsumsi dikirim ke admin layanan.':
      'Schedule saved. The room/catering request has been sent to the service admin.',
    'Jadwal tersimpan. Tim yang hadir akan mendapat pengingat H-1 dan hari H.':
      'Event saved. Team members attending get a reminder the day before and on the day.',
    'Hari': 'Day',
    'Pilih tanggal': 'Choose date',
    'Tidak ada agenda pada tanggal ini.': 'No events on this date.',
    '+ Jadwal baru di tanggal ini': '+ New event on this date',
    'Mitra': 'Partner',
    'Lokasi': 'Location',
    'Kebutuhan ruangan': 'Room needs',
    'Keterangan admin': 'Admin notes',
    'Rapat daring': 'Online meeting',
    'Status layanan': 'Service status',
    'Dibuat oleh': 'Created by',
    'Pemohon': 'Requested by',
    'Agenda': 'Event',
    'Internal': 'Internal',
    'Dengan mitra': 'With partner',
    'Dengan mitra (opsional)': 'With partner (optional)',
    'Bentuk rapat': 'Meeting format',
    'Tautan rapat daring': 'Online meeting link',
    'Di kantor': 'At the office',
    'Di luar kantor': 'Outside the office',
    'Minta ruangan ke admin (ruangan ditetapkan admin saat konfirmasi)':
      'Request a room from admin (admin assigns the room on confirmation)',
    'Kebutuhan ruangan (opsional)': 'Room needs (optional)',
    'Nama tempat dan alamat': 'Venue name and address',
    'Ruangan atau tempat': 'Room or venue',
    'Buka tautan rapat': 'Open meeting link',
    'Buka tautan rapat ↗': 'Open meeting link ↗',
    'Salin tautan': 'Copy link',
    'Tautan rapat tersalin.': 'Meeting link copied.',
    'Tandai siap…': 'Mark ready…',
    'Tautan belum diisi': 'Link not provided',
    'Menunggu konfirmasi admin': 'Awaiting admin confirmation',
    'sudah dikonfirmasi': 'confirmed',
    'menunggu konfirmasi': 'awaiting confirmation',
    'Pilih ruangan (boleh lebih dari satu)': 'Choose rooms (more than one allowed)',
    'Konsumsi sudah dikonfirmasi': 'Catering confirmed',
    'Vendor atau keterangan konsumsi (opsional)': 'Caterer or catering notes (optional)',
    'Keterangan untuk pemohon (opsional)': 'Notes for the requester (optional)',
    'Belum ada ruangan dipilih.': 'No room selected yet.',
    'Pilih minimal satu ruangan.': 'Choose at least one room.',
    'Ruangan menunggu konfirmasi': 'Room awaiting confirmation',
    'Daring': 'Online',
    'Belum disebut, pilih saat konfirmasi': 'Not specified, choose on confirmation',
    'Isi tautan rapat daring yang diawali https://.': 'Enter an online meeting link starting with https://.',
    'Jam selesai harus setelah jam mulai.': 'End time must be after start time.',
    'Isi nama tempat dan alamat rapat di luar kantor.': 'Enter the venue name and address for the off-site meeting.',
    'Isi ruangan atau tempat rapat, atau centang Minta ruangan ke admin.':
      'Enter the room or venue, or tick Request a room from admin.',
    'Centang konfirmasi konsumsi, atau pilih Tidak tersedia bila konsumsi tidak dapat disediakan.':
      'Tick the catering confirmation, or choose Not available if catering cannot be provided.',
    'Tidak ada persetujuan yang menunggu.': 'No pending approvals.',
    'Tidak ada yang perlu ditindaklanjuti.': 'Nothing needs follow-up.',
    'Belum ada notifikasi baru.': 'No new notifications.',
    'Tandai semua sudah dilihat': 'Mark all as seen',
    'Semua beres': 'All clear',
    'Buka activity': 'Open activity',
    'Tunda sampai besok': 'Snooze until tomorrow',
    'Kembalikan': 'Return',
    'Tandai sudah dibaca': 'Mark as read',
    'Lihat percakapan': 'View conversation',
    'Lihat agenda': 'View event',
    'Lihat activity': 'View activity',
    'Jadikan activity': 'Turn into activity',
    'Tandai sudah ditindaklanjuti': 'Mark as followed up',
    'Proses': 'Process',
    'Tandai siap': 'Mark ready',
    'Tidak tersedia': 'Not available',
    'Siap': 'Ready',
    'Diajukan': 'Submitted',
    'Sedang diproses': 'In process',
    'Unduh laporan': 'Download report',
    'Permintaan pengalihan PIC': 'PIC reassignment request',
    'Judul activity diubah': 'Activity title changed',
    'Milestone terlewat': 'Milestone missed',
    'Milestone mendekat': 'Milestone approaching',
    'Tenggat dekat': 'Due soon',
    'Pengingat agenda': 'Event reminder',
    'Balasan pesan': 'Message replies',
    'Laporan mingguan siap': 'Weekly report ready',
    'Keputusan atas permintaan Anda': 'Decisions on your requests',
    'Ruangan & konsumsi': 'Room & catering',
    'Tenggat 3 hari ke depan': 'Due in the next 3 days',
    'Rincian lainnya': 'More details',
    'Apa yang dikerjakan?': 'What needs to be done?',
    'Judul activity': 'Activity title',
    'Belum ditentukan': 'Not assigned',
    'Masuk ke': 'Goes to',
    '(ditebak dari judul)': '(guessed from title)',
    'Tebakan:': 'Suggested:',
    'Populer:': 'Popular:',
    'Isi otomatis': 'Auto-fill',
    'Hasil (deliverable) dan kesimpulan (wajib)': 'Deliverable and conclusion (required)',
    'apa yang dihasilkan, apa artinya, dan tindak lanjutnya': 'what was produced, what it means, and next steps',
    'Tautan bukti / evidence (wajib)': 'Evidence link (required)',
    'Tautan dokumen': 'Document link',
    'Dukungan yang dibutuhkan, dari siapa': 'Support needed, and from whom',
    'Mulai': 'Start',
    'Tidak ada': 'None',
    'Terkait (mitra, PLTU, nomor TOR/kontrak)': 'Related (partner, power plant, TOR/contract no.)',
    'Jadikan tenggat ini sebagai tenggat awal baru (rebaseline)': 'Make this the new baseline due date (rebaseline)',
    'Riwayat review dan komentar': 'Review history and comments',
    'Ajukan pengalihan PIC ke Manager': 'Request PIC reassignment from Manager',
    'Milestone diatur Manager.': 'Milestones are managed by the Manager.',
    'Tandai selesai…': 'Mark done…',
    'Jadikan juga activity untuk setiap penerima': 'Also create an activity for each recipient',
    'Semua tim': 'Whole team',
    'Kirim pesan ke tim': 'Send message to team',
    'Kanban': 'Kanban',
    'Activity saya': 'My activities',
    'Sembunyikan selesai': 'Hide done',
    'Semua anggota': 'All members',
    'Saring PIC': 'Filter by PIC',
    'Cari activity': 'Search activities',
    'mirip': 'similar',
    'Skala waktu': 'Time scale',
    'Minggu': 'Week',
    'Bulan': 'Month',
    'Kuartal': 'Quarter',
    'Ke hari ini': 'Go to today',
    'Tampilkan selesai': 'Show done',
    'Ciutkan semua': 'Collapse all',
    'Bentangkan semua': 'Expand all',
    'Bingkai merah: lewat tenggat': 'Red border: past due',
    'Garis tipis: tenggat awal (baseline)': 'Thin line: baseline due date',
    'Batang abu-abu di baris program: rentang jadwal dan % selesai':
      'Grey bar on program row: schedule span and % done',
    'Geser batang untuk memindahkan jadwal, tarik ujung kiri atau kanan untuk mengubah tanggal mulai atau tenggat. Klik batang untuk membuka rincian.':
      'Drag a bar to reschedule; drag its left or right edge to change the start or due date. Click a bar to open details.',
    'Cari riwayat': 'Search history',
    '30 hari terakhir': 'Last 30 days',
    '3 bulan terakhir': 'Last 3 months',
    '12 bulan terakhir': 'Last 12 months',
    'Salin ringkasan': 'Copy summary',
    'Tepat waktu': 'On time',
    'tepat waktu': 'on time',
    'Milestone tercapai': 'Milestones met',
    'Rata-rata per minggu': 'Average per week',
    '12 minggu terakhir': 'last 12 weeks',
    'Tren penyelesaian': 'Completion trend',
    'Terlambat dari tenggat awal': 'Late against baseline',
    'Bukti:': 'Evidence:',
    'buka tautan': 'open link',
    'Tautan bukti belum diisi': 'Evidence link missing',
    'Kendala belum diisi': 'Blocker not filled in',
    'Kesimpulan belum diisi': 'Conclusion not filled in',
    'Rata-rata per orang': 'Average per person',
    'Activity tanpa PIC': 'Activities without a PIC',
    'Temuan': 'Findings',
    'Poin beban': 'Load points',
    'Sebaran portofolio': 'Portfolio spread',
    'Lewat tenggat': 'Past due',
    'Selesai 4 minggu': 'Done, last 4 weeks',
    'Peta beban 10 hari kerja ke depan': 'Load map, next 10 working days',
    'Hari ini': 'Today',
    'Minggu depan': 'Next week',
    'Hanya agenda saya': 'Only my events',
    'Tampilan agenda': 'Calendar view',
    'Sebelumnya': 'Previous',
    'Berikutnya': 'Next',
    'Jadwal baru': 'New event',
    'Simpan jadwal': 'Save event',
    'Permintaan ruangan & konsumsi': 'Room & catering requests',
    'Tidak ada permintaan yang menunggu.': 'No pending requests.',
    'Cara kerja': 'How it works',
    'Batalkan agenda': 'Cancel event',
    'Hanya agenda yang saya hadiri': 'Only events I attend',
    'Ke bulan ini': 'Back to this month',
    'Tambah agenda': 'Add event',
    'Waktu': 'Time',
    'Salin undangan': 'Copy invitation',
    'Undangan tersalin.': 'Invitation copied.',
    'Agenda dibatalkan.': 'Event cancelled.',
    'Klik lagi untuk membatalkan': 'Click again to cancel',
    'Tidak ada agenda': 'No events',
    'Tidak ada agenda mendatang.': 'No upcoming events.',
    'Belum ada': 'None yet',
    'Ruangan siap': 'Room ready',
    'Menunggu ruangan': 'Awaiting room',
    'Ruangan tidak tersedia': 'Room not available',
    'Konsumsi siap': 'Catering ready',
    'Menunggu konsumsi': 'Awaiting catering',
    'Konsumsi tidak tersedia': 'Catering not available',
    'Rincian agenda': 'Event details',
    'Tutup rincian': 'Close details',
    'Rentang agenda': 'Event range',
    'Geser satu hari ke belakang': 'Back one day',
    'Geser satu hari ke depan': 'Forward one day',
    'Bulan sebelumnya': 'Previous month',
    'Bulan berikutnya': 'Next month',
    'besok': 'tomorrow',
    'Pesan ruangan ke admin': 'Request a room from admin',
    'Pesan konsumsi ke admin': 'Request catering from admin',
    'Ruangan yang diinginkan': 'Preferred room',
    'Jumlah porsi': 'Number of servings',
    'Catatan konsumsi': 'Catering notes',
    'Tempat atau tautan rapat daring': 'Venue or online meeting link',
    'Snack': 'Snacks',
    'Makan siang': 'Lunch',
    'Makan siang dan snack': 'Lunch and snacks',
    'Kopi dan air mineral': 'Coffee and water',
    'Belum ada jadwal.': 'No events yet.',
    'Tim yang hadir mendapat pengingat di Kotak masuk sehari sebelumnya dan pada hari H.':
      'Team members attending get an Inbox reminder the day before and on the day.',
    'Admin menandai Proses, Siap, atau Tidak tersedia, dan pemohon otomatis mendapat pemberitahuan.':
      'The admin marks it In process, Ready or Not available, and the requester is notified automatically.',
    'Sen': 'Mon',
    'Sel': 'Tue',
    'Rab': 'Wed',
    'Kam': 'Thu',
    'Jum': 'Fri',
    'Sab': 'Sat',
    'Min': 'Sun',
    'Senin': 'Monday',
    'Selasa': 'Tuesday',
    'Rabu': 'Wednesday',
    'Kamis': 'Thursday',
    'Jumat': 'Friday',
    'Sabtu': 'Saturday',
    'Gambaran portofolio untuk VP dan Direksi: target minggu ini, milestone, dan hal yang perlu perhatian atau keputusan.':
      "Portfolio overview for the VP and Board: this week's targets, milestones, and items needing attention or decisions.",
    'Perlu perhatian atau keputusan': 'Needs attention or a decision',
    'Milestone jatuh tempo tercapai': 'Due milestones met',
    'Arahan belum ditindaklanjuti': 'Directives not yet followed up',
    'Penugasan dari Anda': 'Activities you assigned',
    '5 minggu terakhir': 'Last 5 weeks',
    'Belum ada milestone terjadwal': 'No milestones scheduled',
    'Belum ada milestone jatuh tempo': 'No milestones due yet',
    'Ketepatan jadwal': 'Schedule adherence',
    'Pencapaian milestone': 'Milestone achievement',
    'Kelancaran': 'Flow',
    'Kelengkapan rencana': 'Plan completeness',
    'Tupoksi per role': 'Roles and responsibilities',
    'Siapa boleh apa': 'Who can do what',
    'Siapa memutuskan apa': 'Who decides what',
    'Ritme kerja': 'Work rhythm',
    'Tim saat ini': 'Current team',
    'Kegiatan': 'Activity',
    'Kejadian': 'Event',
    'Yang memutuskan': 'Decided by',
    'Batas waktu': 'Deadline',
    'Role Anda:': 'Your role:',
    'Catatan teknis untuk pengembang': 'Technical notes for developers',
    'Folder dokumen tim': 'Team document folder',
    'Nama folder': 'Folder name',
    'Tautan folder': 'Folder link',
    'Nama tautan': 'Link name',
    'Alamat tautan': 'Link address',
    'Keterangan singkat (opsional)': 'Short description (optional)',
    'Tampil di sidebar dan terbuka di tab baru.': 'Shown in the sidebar and opened in a new tab.',
    'Tampil di sidebar dan terbuka di tab baru. Tambah atau hapus di sini.':
      'Shown in the sidebar and opened in a new tab. Add or remove links here.',
    'Tiga aturan emas, siapa boleh melakukan apa, dan aturan yang dijalankan sistem.':
      'Three golden rules, who can do what, and the rules the system enforces.',
    'Tim bersifat umum: setiap anggota bisa bekerja di portofolio mana pun.':
      'The team is shared: every member can work in any portfolio.',
    'Setiap pagi': 'Every morning',
    'Setiap hari': 'Every day',
    'Jumat': 'Friday',
    'Senin, rakor mingguan': 'Monday, weekly meeting',
    'Akhir bulan': 'End of month',
    'Awal kuartal': 'Start of quarter',
    'Menetapkan arah dan prioritas': 'Sets direction and priorities',
    'Mengatur jalannya pekerjaan tim': "Runs the team's work",
    'Administrasi dan kesekretariatan': 'Administration and secretariat',
    'Mengeksekusi activity di portofolio mana pun': 'Executes activities in any portfolio',
    'Hanya melihat': 'View only',
    'Memantau Ringkasan eksekutif dan memutuskan isu yang diajukan Manager.':
      'Monitors the Executive summary and decides on issues raised by the Manager.',
    'Menangani eskalasi dan memimpin rakor dengan Bahan rakor.':
      'Handles escalations and runs the weekly meeting using the Meeting brief.',
    'Mengelola pengguna, portofolio, dan project.': 'Manages users, portfolios and projects.',
    'Satu-satunya yang menyetujui pengecualian aturan.': 'The only person who approves exceptions to the rules.',
    'Mencatat arahan VP atau Direksi dan butir rakor ke Arahan & catatan, untuk dijadikan activity oleh Manager.':
      'Records VP or Board directives and meeting points in Directives & notes, for the Manager to turn into activities.',
    'Mengelola agenda serta memproses permintaan ruangan dan konsumsi (Proses, Siap, Tidak tersedia).':
      'Manages the calendar and processes room and catering requests (In process, Ready, Not available).',
    'Mengerjakan activity administrasi yang diberikan Manager atau VP: persuratan, persekot, manajemen risiko, notulen, pelaporan.':
      'Handles administrative activities assigned by the Manager or VP: correspondence, cash advances, risk management, minutes, reporting.',
    'Mengunduh laporan mingguan semua orang dan tim untuk VP.':
      'Downloads weekly reports for everyone and the team for the VP.',
    'Membantu akun pengguna (buat akun, reset password).': 'Supports user accounts (create accounts, reset passwords).',
    'Tidak menambah atau memberi activity. Kebutuhan activity baru dicatat sebagai arahan, lalu Manager menjadikannya activity.':
      'Does not create or assign activities. New work is recorded as a directive, and the Manager turns it into an activity.',
    'Menyerahkan hasil dan kesimpulan beserta tautan file di folder BUSDEV BIO saat selesai.':
      'Submits the deliverable and conclusion with a link to the file in the BUSDEV BIO folder when done.',
    'Melihat Ringkasan eksekutif, kartu program, timeline, dan riwayat.':
      'Views the Executive summary, program cards, timeline and history.',
    'Tidak dapat mengubah apa pun.': 'Cannot change anything.',
    'Membuat activity untuk diri sendiri': 'Create own activities',
    'Memberi activity ke orang lain (memilih PIC)': 'Assign activities to others (choose PIC)',
    'Memperpanjang tenggat': 'Extend due date',
    'Mereview dan menerima hasil': 'Review and accept deliverables',
    'Menyetujui pengecualian aturan': 'Approve rule exceptions',
    'Milestone dan rebaseline': 'Milestones and rebaseline',
    'Mencatat arahan': 'Record directives',
    'Mengirim pesan ke tim': 'Send messages to the team',
    'Agenda dan permintaan ruangan/konsumsi': 'Calendar and room/catering requests',
    'Mengunduh laporan mingguan (PDF)': 'Download weekly reports (PDF)',
    'Mengelola pengguna dan grup': 'Manage users and portfolios',
    'Semua activity': 'All activities',
    'Activity yang ia berikan': 'Activities they assigned',
    'Ajukan ke Manager': 'Request from Manager',
    'Membuat dan memproses': 'Create and process',
    'Miliknya': 'Own only',
    'Miliknya dan milik Manager': "Own and the Manager's",
    'Semua orang dan tim': 'Everyone and team',
    'Sebelum tenggat lewat': 'Before the due date passes',
    'Pengalihan PIC': 'PIC reassignment',
    'Manager (VP langsung untuk activity yang ia berikan)': 'Manager (the VP directly for activities they assigned)',
    'Secepatnya': 'As soon as possible',
    'Arahan VP, Direksi, atau rakor': 'VP, Board or meeting directives',
    'Manager menjadikannya activity': 'The Manager turns it into an activity',
    'Otomatis dieskalasi ke Manager': 'Automatically escalated to the Manager',
    'Otomatis': 'Automatic',
    'Ruangan dan konsumsi': 'Room and catering',
    'Sebelum hari H': 'Before the day',
    'Ringkasan tim': 'Team summary',
    'Selesai minggu ini & kesimpulan': 'Completed this week & conclusions',
    'Rencana kerja minggu depan': "Next week's work plan",
    'Diberikan Manager/VP': 'Assigned by Manager/VP',
    'Dukungan dibutuhkan': 'Support needed',
    'Ketepatan selesai': 'On-time completion',
    'Poin selesai minggu ini': 'Points completed this week',
    'Tidak ada isu minggu ini.': 'No issues this week.',
    'Belum ada activity terjadwal minggu depan.': 'No activities scheduled for next week.',
    'Seluruh tim': 'Whole team',
    'Unduh PDF': 'Download PDF',
    'Salin teks': 'Copy text',
    'Cetak / simpan PDF': 'Print / save as PDF',
    'Minggu ini': 'This week',
    'Minggu lalu': 'Last week',
    'Salin untuk WhatsApp atau notulen. Untuk PDF, pilih "Simpan sebagai PDF" di jendela cetak.':
      'Copy for WhatsApp or minutes. For a PDF, choose "Save as PDF" in the print dialog.',
    'Keputusan yang dibutuhkan': 'Decisions needed',
    'Capaian 7 hari terakhir': 'Achievements, last 7 days',
    'Tenggat 7 hari ke depan': 'Due in the next 7 days',
    'Tidak ada catatan minggu ini.': 'Nothing to note this week.',
    'Tidak ada.': 'None.',
    'Ganti password': 'Change password',
    'Buat password baru': 'Create a new password',
    'Password saat ini': 'Current password',
    'Password baru': 'New password',
    'Ulangi password baru': 'Repeat new password',
    'Simpan password': 'Save password',
    'Minimal 8 karakter, berisi huruf dan angka.': 'At least 8 characters, with letters and numbers.',
    'Masuk': 'Sign in',
    'Membuka dashboard…': 'Opening dashboard…',
    'Akun contoh untuk peragaan': 'Demo accounts',
    'Simpan dan buka dashboard': 'Save and open dashboard',
    'Prototipe dengan data contoh. Akun dan data hanya tersimpan di browser ini.':
      'Prototype with sample data. Accounts and data are stored only in this browser.',
    'Prototipe ini menyimpan akun dan data hanya di browser ini, supaya alurnya bisa dicoba. Pada versi produksi, login dan role diperiksa di server.':
      'This prototype stores accounts and data only in this browser so the flow can be tried. In production, login and roles are checked on the server.',
    'Monitoring dan project management Bidang Perencanaan dan Pemasaran, Direktorat Biomassa PLN EPI. Setiap orang masuk dengan akun dan password masing-masing, dan hak aksesnya mengikuti role.':
      'Monitoring and project management for the Planning & Marketing Division, Biomass Directorate, PLN EPI. Everyone signs in with their own account and password, and access follows their role.',
    'Kelola akun, role, dan password.': 'Manage accounts, roles and passwords.',
    'Jejak perubahan oleh pengguna.': 'Changes made by users.',
    'Struktur portofolio dan program bernomor.': 'Numbered structure of portfolios and programs.',
    'Arahan dan catatan tindak lanjut per grup.': 'Directives and follow-up notes per portfolio.',
    'Jejak pekerjaan yang sudah selesai: tren per minggu, ringkasan per bulan, dan pencarian hasil kerja lama.':
      'Record of completed work: weekly trend, monthly summary, and search across past deliverables.',
    'Login terakhir': 'Last sign-in',
    'Belum pernah': 'Never',
    'Nonaktifkan': 'Deactivate',
    'Reset password': 'Reset password',
    'Password sementara': 'Temporary password',
    'Reset data contoh': 'Reset sample data',
    'Penerima eskalasi': 'Receives escalations',
    'Data contoh': 'Sample data',
    'Hanya Super Admin. Pengguna baru mendapat password sementara yang wajib diganti saat login pertama.':
      'Super Admin only. New users get a temporary password that must be changed at first sign-in.',
    'Jejak siapa mengubah apa. Pada versi produksi, jejak ini disimpan di server dan tidak dapat dihapus pengguna.':
      'Who changed what. In production this log is stored on the server and cannot be deleted by users.',
    'Catatan dan arahan': 'Notes and directives',
    'Centang': 'Tick',
    'Mode baca: Viewer': 'Read-only: Viewer',
    'Ajukan': 'Submit',
    'Ajukan pengalihan PIC': 'Request PIC reassignment',
    'Usulan PIC baru': 'Proposed new PIC',
    'Alasan': 'Reason',
    'Apa yang perlu diperbaiki': 'What needs fixing',
    'Tenggat revisi': 'Revision due date',
    'Struktur dua tingkat': 'Two-level structure',
    'Laporan progres mingguan': 'Weekly progress report',
    'Tren': 'Trend',
    'Hasil': 'Deliverable',
    'Bukti: tautan tersedia di dashboard': 'Evidence: link available in the dashboard',
    'Diberikan · tepat waktu': 'Assigned · on time',
    'Siapa yang melihat:': 'Who can see it:',
    'mis. Negosiasi harga kontrak cangkang PLTU Suralaya':
      'e.g. Negotiate palm-kernel-shell contract price, PLTU Suralaya',
    'mis. data dari unit belum masuk': 'e.g. data from the unit not yet received',
    'mis. data kontrak dari fungsi pengadaan': 'e.g. contract data from procurement',
    'https://… tautan file di folder BUSDEV BIO Bu Anita': "https://… link to the file in Bu Anita's BUSDEV BIO folder",
    'https://… tautan folder BUSDEV BIO': 'https://… BUSDEV BIO folder link',
    'Hari': 'Day',
    'Kartu setiap program.': 'One card per program.',
    'Sub-menu': 'Sub-menu',
    'Penanggung jawab (opsional)': 'Owner (optional)',
    ': T semua tenggat minggu itu tepat waktu, S sebagian, M semua meleset, – tidak ada tenggat.':
      ': T = everything due that week on time, S = some, M = all missed, – = nothing due.',
    ': porsi milestone jatuh tempo yang tercapai.': ': share of due milestones that were met.',
    'Anda hanya bisa melihat activity ini. Yang bisa mengubah: PIC, pembuat, pemberi activity, atau Manager.':
      'You can only view this activity. It can be edited by the PIC, its creator, the assigner, or the Manager.',
    'Anggota contoh · Anggota tim': 'Sample member · Team member',
    'Grup · program · activity': 'Portfolio · program · activity',
    'Hak akses dan aturan main': 'Access rights and rules',
    'Jika tidak berpindah otomatis,': 'If you are not redirected automatically,',
    'klik di sini': 'click here',
    'Pesan Kotak masuk': 'Inbox messages',
    'Pesan konsumsi': 'Request catering',
    'Pesan ruangan': 'Request a room',
    'Pilih portofolio atau project': 'Choose a portfolio or project',
    'Semua (sesuai role)': 'All (by role)',
    'Struktur dua tingkat bernomor seperti WBS: portofolio (1, 2) berisi project, yaitu jenis pekerjaan (1.1 Kajian, 1.2 TOR, …). Setiap activity berada di satu project dan mendapat kode otomatis, misalnya 1.2-3. Target mingguan per project dibuat Manager di menu Portofolio.':
      'A numbered two-level structure like a WBS: portfolios (1, 2) contain projects, i.e. kinds of work (1.1 Study, 1.2 TOR, …). Each activity belongs to one project and gets an automatic code, e.g. 1.2-3. Weekly targets per project are set by the Manager in the Portfolio menu.',
    'Activity, milestone, dan timeline': 'Activities, milestones and timeline',
    'atau': 'or',
    'bcrypt atau Argon2 di server; sesi cookie HttpOnly + Secure.':
      'bcrypt or Argon2 on the server; HttpOnly + Secure session cookies.',
    'bila ada milestone lewat tenggat atau target terlewati,': 'when a milestone is past due or a target is missed,',
    'dihitung di server dari data, sehingga sama untuk semua perangkat.':
      'calculated on the server from the data, so it is the same on every device.',
    'masih memakai password sementara dari Super Admin. Buat password baru sebelum membuka dashboard.':
      'is still using a temporary password from the Super Admin. Create a new password before opening the dashboard.',
    'mis. Nota dinas 123/2026 terkirim ke PLN Group. Target 2027 disepakati; tiga PLTU perlu tambahan pasokan, lanjut ke TOR.':
      'e.g. Memo 123/2026 sent to PLN Group. 2027 target agreed; three power plants need extra supply, next step is the TOR.',

    // ---- tampilan baru langkah 5: HP, Kotak masuk, Agenda, Aturan target, Panduan ----
    'Saring target': 'Filter by target',
    'Jadwal agenda': 'Agenda schedule',
    'mis. PT Biomassa Nusantara; kosongkan bila rapat internal':
      'e.g. PT Biomassa Nusantara; leave empty for an internal meeting',
    'https://… (Zoom, Teams, atau Meet)': 'https://… (Zoom, Teams, or Meet)',
    'mis. kapasitas 15 orang, perlu layar': 'e.g. capacity 15 people, needs a screen',
    'Hanya Manager': 'Only the Manager',
    'yang membuat, mengubah, menghapus, menandai tercapai, dan memutuskan target. VP dan anggota melihat; anggota mengaitkan activity-nya ke target.':
      'creates, edits, deletes, marks achieved, and decides targets. The VP and members view; members link their activities to a target.',
    'Satu target = satu project, satu minggu': 'One target = one project, one week',
    '(Senin–Jumat), dengan nama target, counterpart dan lokasi (opsional),':
      '(Monday–Friday), with a target name, counterpart and location (optional),',
    ', dan PIC. Direncanakan paling jauh 8 minggu ke depan.': ', and a PIC. Planned at most 8 weeks ahead.',
    'Tercapai kapan saja': 'Achieved at any time',
    ': otomatis saat semua activity untuk target itu ditutup dan diterima Manager, atau ditandai Manager. Tercapai otomatis kembali berjalan bila ada activity baru atau activity-nya dibuka lagi.':
      ': automatically when all activities for the target are closed and accepted by the Manager, or marked by the Manager. An automatic achievement goes back to in progress when a new activity is added or an activity is reopened.',
    '(mulai Jumat, hanya untuk target yang belum tercapai):': '(from Friday, only for targets not yet achieved):',
    '(target baru, activity open ikut pindah, hitungan dilanjutkan bertambah) atau':
      '(a new target; open activities move with it and the carried-over count goes up) or',
    '(catatan wajib). Target minggu lalu yang belum diputuskan muncul di Kotak masuk Manager sampai diputuskan.':
      '(note required). Last week’s undecided targets appear in the Manager’s Inbox until decided.',
    '= target penting, boleh sampai 52 minggu ke depan. Centang milestone di activity tidak dipakai lagi.':
      '= an important target, up to 52 weeks ahead. The milestone checkbox on activities is no longer used.',
    'Activity tanpa target tetap boleh (rutin, administrasi). Target tidak diberi angka penilaian; yang ditampilkan hanya fakta: tercapai x dari y, dilanjutkan n kali.':
      'Activities without a target are still allowed (routine, administration). Targets are not rated; only facts are shown: x of y achieved, carried over n×.',
    'Target mingguan dibuat (nama target, Outcome, PIC; ◆ milestone)':
      'Weekly target created (target name, Outcome, PIC; ◆ milestone)',
    'Sebelum Senin minggu target': 'Before Monday of the target week',
    'Semua activity untuk target ditutup dan diterima Manager':
      'All activities for the target closed and accepted by the Manager',
    'Target tercapai otomatis (sistem)': 'Target achieved automatically (system)',
    'Target sudah tercapai walau activity belum semua diterima':
      'Target already achieved although not all activities are accepted',
    'Manager menandai tercapai (bisa ditarik kembali)': 'The Manager marks it achieved (can be withdrawn)',
    'Target belum tercapai di akhir minggu': 'Target not achieved at the end of the week',
    'Manager: lanjutkan ke minggu depan (activity open ikut pindah) atau tidak tercapai (catatan wajib)':
      'Manager: carry over to next week (open activities move with it) or not achieved (note required)',
    'Bila perlu': 'When needed',
    'Jumat s.d. Senin berikutnya': 'Friday to the following Monday',
    ': dibuka dari Bahan rakor; mulai dari hasil target minggu lalu, lalu target minggu ini, kendala, lewat deadline, dan keputusan yang dibutuhkan. Manager memutuskan target minggu lalu yang belum diputuskan dan memastikan setiap portofolio wajib target punya target minggu ini.':
      ': opened from Meeting brief; start with last week’s target results, then this week’s targets, blockers, overdue activities, and decisions needed. The Manager decides last week’s undecided targets and makes sure every portfolio that requires targets has a target this week.',
    ': Manager menetapkan target milestone ◆ (boleh sampai 52 minggu ke depan).':
      ': the Manager sets ◆ milestone targets (up to 52 weeks ahead).',
    ': anggota tim menutup activity yang selesai, menggeser deadline yang perlu, dan menandai kendala. Manager memutuskan target yang belum tercapai: lanjutkan ke minggu depan atau tidak tercapai.':
      ': team members close finished activities, move deadlines that need it, and flag blockers. The Manager decides targets not yet achieved: carry over to next week or not achieved.',
    'Memberi activity, mengalihkan PIC, dan rebaseline.': 'Assigns activities, reassigns PICs, and rebaselines.',
    'Menetapkan target mingguan per project (wajib Outcome dan PIC; milestone ◆ untuk target penting), menandai target tercapai, dan mulai Jumat memutuskan target yang belum tercapai: lanjutkan ke minggu depan atau tidak tercapai.':
      'Sets weekly targets per project (Outcome and PIC required; ◆ milestone for important targets), marks targets achieved, and from Friday decides targets not yet achieved: carry over to next week or not achieved.',
    'Satu-satunya yang menilai hasil activity dan membuat atau memutuskan target mingguan.':
      'The only one who reviews activity results and creates or decides weekly targets.',
    'Membuat activity untuk dirinya sendiri (PIC otomatis dirinya), dikaitkan ke target mingguan bila ada.':
      'Creates activities for themselves (PIC is automatically themselves), linked to a weekly target if there is one.',
    'Melihat Ringkasan eksekutif, target mingguan, Peta target, dan riwayat.':
      'Views the Executive summary, weekly targets, the Target map, and history.',
    'Membuat, mengubah, dan menghapus target mingguan': 'Create, edit, and delete weekly targets',
    'Menandai target tercapai dan keputusan akhir minggu (lanjutkan / tidak tercapai)':
      'Mark targets achieved and the end-of-week decision (carry over / not achieved)',
    'Mengaitkan activity ke target': 'Link activities to a target',
    'Status target': 'Target status',
    'Dilanjutkan n kali': 'Carried over n times',
    ': berapa kali target ini sudah dilanjutkan dari minggu sebelumnya.':
      ': how many times this target has been carried over from a previous week.',
    'Papan minggu': 'Week board',
    ': ada activity open, tetapi tidak ada activity yang dibuat, diubah, atau ditutup lebih dari 14 hari.':
      ': has open activities, but no activity was created, edited, or closed for more than 14 days.',
    'Activity di luar target': 'Activities outside targets',
    ': activity open yang tidak dikaitkan ke target (rutin, administrasi). Tetap boleh.':
      ': open activities not linked to a target (routine, administration). Still allowed.',
    ': target penting; boleh direncanakan sampai 52 minggu ke depan (target biasa 8 minggu).':
      ': an important target; can be planned up to 52 weeks ahead (regular targets 8 weeks).',
    'Minta ruangan ke admin': 'Request a room from the admin',
    'muncul di rincian agenda.': 'appears in the agenda details.',
    'untuk melihat activity-nya.': 'to see its activities.',
    'Monitoring dan project management Bidang Perencanaan dan Pemasaran, Direktorat Biomassa PLN EPI.':
      'Monitoring and project management for the Planning and Marketing Division, Biomass Directorate, PLN EPI.',

    'Panel kiri "Perlu keputusan Anda" (Manager) atau "Perlu tindakan Anda": penilaian activity, pengalihan PIC, arahan, permintaan ruangan, target yang perlu diputuskan, activity lewat deadline. Yang paling lama di atas; angka di bawah judul halaman dan di badge merah sidebar.':
      'Left panel "Needs your decision" (Manager) or "Needs your action": activity reviews, PIC reassignments, directives, room requests, targets that need a decision, overdue activities. Oldest first; the count is under the page title and on the red sidebar badge.',
    'Panel "Info": kabar terbaru (activity baru, activity diterima, deadline dekat, keputusan, balasan, pengingat jadwal), terbaru di atas. Tutup per butir dengan ×, atau Tandai semua sudah dilihat.':
      'The "Info" panel: latest news (new activities, accepted activities, deadlines soon, decisions, replies, schedule reminders), newest first. Close each item with ×, or Mark all as seen.',
    'Tunda sampai besok memindahkan butir ke bagian "Ditunda sampai besok" di bawah panel.':
      'Snooze until tomorrow moves an item to the "Snoozed until tomorrow" section below the panel.',
    'Kolom kanan: Agenda hari ini (agenda terdekat disorot), Deadline sampai Jumat, dan Pesan terkirim. Beri activity, Kirim pesan, dan Laporan mingguan ada di kanan judul halaman.':
      "Right column: Today's agenda (the next event is highlighted), Deadlines through Friday, and Sent messages. Assign activity, Send message, and Weekly report are to the right of the page title.",
    'Kolom Kanban diturunkan otomatis dari data: Belum dimulai, On progress, Menunggu review, Selesai (14 hari terakhir, atau sesuai rentang Dari–Sampai; sisanya di Riwayat).':
      'Kanban columns are derived automatically from the data: Not started, On progress, Awaiting review, Done (last 14 days, or the From–To range; the rest is in History).',
    'Klik kartu untuk membuka form activity. Kendala, Selesaikan, dan penilaian Manager (Terima / Kembalikan) dilakukan dari form itu.':
      "Click a card to open the activity form. Blockers, Complete, and the Manager's review (Accept / Return) are done from that form.",
    'Saringan: Target, tim, Dari–Sampai, dan Saringan lain (cari, project, prioritas). Centang "Kendala dan lewat deadline paling atas" mengurutkan kartu yang bermasalah ke atas; bila dimatikan, urut deadline.':
      'Filters: Target, team, From–To, and More filters (search, project, priority). "Blockers and overdue first" puts problem cards on top; when off, cards are sorted by deadline.',
    'Kotak kendala dan lewat deadline di sidebar, dan klik nama di Beban kerja, membuka Activity dengan saringan sementara (tanda "Hanya … ✕"). Angka di sidebar selalu semua tim, tidak ikut saringan tim.':
      'The blocker and overdue boxes in the sidebar, and clicking a name in Workload, open Activities with a temporary filter (an "Only … ✕" chip). Sidebar numbers always cover all teams and ignore the team filter.',
    'Jadwal: kolom paling kiri hari ini; ‹ › menggeser satu hari, Ke hari ini kembali. Tampil 4 hari kerja; Sabtu–Minggu tanpa agenda dirapatkan menjadi strip tipis.':
      'Schedule: the leftmost column is today; ‹ › shifts one day, Go to today returns. 4 working days are shown; an empty Saturday–Sunday collapses into a thin strip.',
    'Klik kartu agenda untuk melihat rinciannya di panel kanan (di HP: lembar dari bawah): waktu, lokasi, konsumsi, mitra, yang hadir dari tim, dan tombol sesuai peran. Bulan dan Hari untuk melihat sebulan atau satu tanggal.':
      'Click an event card to see its details in the right panel (on a phone: a sheet from the bottom): time, location, catering, partners, attendees from the team, and buttons for your role. Month and Day show a month or a single date.',
    'Centang "Hanya agenda yang saya hadiri" untuk menyembunyikan agenda lain.':
      'Tick "Only events I attend" to hide other events.',
    'Di HP semua menu tersusun bertumpuk tanpa geser ke samping: kolom Kanban dan hari Agenda bertumpuk, tabel activity menjadi baris (judul; PIC · deadline · status), tabel Aturan dan Pengguna menjadi kartu. Tabel yang lebar (Peta target, peta beban) bisa digeser di dalam kotaknya sendiri.':
      'On a phone every menu is stacked with no sideways scrolling: Kanban columns and Agenda days stack, activity tables become rows (title; PIC · deadline · status), and the Rules and Users tables become cards. Wide tables (Target map, workload map) scroll inside their own box.',
    // ---- 04/12/2026: saringan tim & Beban kerja per Manager pemberi (spec dua-manager-tim, sesi 3) ----
    'Saring tim': 'Filter by team',
    'Per tim': 'By team',
    'Dieskalasi': 'Escalated',
    'Dari VP / lainnya': 'From VP / others',
    'Inisiatif sendiri': 'Self-initiated',
    'Warna batang activity open': 'Open activity bar colours',
    'Anggota tim hanya melihat activity yang ia kerjakan sendiri (PIC dirinya). Manager, VP, dan Sekretaris VP memilih tim: Semua · Renstra · Pengbis, menurut tim asal PIC. Bawaan Manager = timnya sendiri, VP dan Sekretaris VP = Semua. Activity yang diberikan Manager ke anggota tim lain tampil di tim anggota itu. Pilihan tim berlaku juga di Riwayat dan disimpan di browser ini.':
      "Team members only see activities they work on themselves (they are the PIC). Managers, the VP, and the VP Secretary pick a team: All · Renstra · Pengbis, by the PIC's home team. A Manager's default is their own team; the VP and VP Secretary default to All. An activity a Manager gives to a member of the other team shows under that member's team. The team choice also applies to History and is saved in this browser.",
    'Batang Activity open dipecah menurut pemberi activity: warna per Manager pemberi, VP / lainnya, dan abu-abu muda untuk inisiatif sendiri (dibuat PIC sendiri). Keterangan warna di atas tabel. Panel ini pengaman agar anggota tidak kelebihan activity dari dua Manager.':
      'The Open activities bar is split by who assigned them: one colour per assigning Manager, VP / others, and light grey for self-initiated work (created by the PIC). The colour key is above the table. This panel is the safeguard against members getting overloaded by two Managers.',
    'Saringan tim Semua · Renstra · Pengbis di kanan judul halaman, untuk semua akun (bawaan Semua). Berlaku untuk Minggu ini, Peta target, papan minggu, dan angka di dalam tab, menurut tim Manager penanggung jawab target. Activity di luar target ikut tim asal PIC. Sel Peta target tetap sama, tanpa tanda tim. Sidebar tidak ikut saringan.':
      "The All · Renstra · Pengbis team filter to the right of the page title is available to every account (default All). It applies to This week, Target map, the week board, and the numbers in the tab, by the team of the target's responsible Manager. Activities outside targets follow the PIC's home team. Target map cells stay the same, with no team mark. The sidebar ignores the filter.",
    'Ringkasan eksekutif punya saringan tim sendiri (bawaan Semua): target menurut tim Manager penanggung jawab, activity menurut tim asal PIC. Saat Semua, tabel "Per tim" membandingkan kedua tim dalam jumlah (bukan persentase).':
      'The Executive summary has its own team filter (default All): targets by the responsible Manager\'s team, activities by the PIC\'s home team. With All selected, the "By team" table compares both teams in raw counts (not percentages).',
    // ---- 04/12/2026: dua Manager dan tim (spec dua-manager-tim, sesi 2) ----
    'Tim': 'Team',
    'Tanpa tim': 'No team',
    'Tim saat ini': 'Current team',
    'Manager penanggung jawab': 'Responsible Manager',
    'Manager penanggung jawab:': 'Responsible Manager:',
    'Manager penanggung jawab saat ini': 'The current responsible Manager',
    'Manager penanggung jawab target dialihkan': "A target's responsible Manager is reassigned",
    'Sebelum target tercapai atau diputuskan': 'Before the target is achieved or decided',
    'Pilih Manager penanggung jawab.': 'Choose the responsible Manager.',
    'Tembusan eskalasi': 'Escalation copy',
    'Manager Renstra dan Manager Pengbis': 'Renstra Manager and Pengbis Manager',
    'Memberi activity ke anggota tim mana pun (lintas tim: Manager tim asal anggota itu mendapat info di Kotak masuk), mengalihkan PIC, dan rebaseline.':
      "Assigns activities to members of any team (across teams: the member's home-team Manager gets a notice in the Inbox), reassigns PICs, and rebaselines.",
    'Menetapkan target mingguan di portofolio dan project mana pun (wajib Outcome, PIC, dan Manager penanggung jawab; milestone ◆ untuk target penting), menandai target tercapai, dan mulai Jumat memutuskan target yang belum tercapai: lanjutkan ke minggu depan atau tidak tercapai.':
      'Sets weekly targets in any portfolio and project (Outcome, PIC, and responsible Manager required; milestone ◆ for important targets), marks targets achieved, and from Friday decides targets not yet achieved: carry over to next week or not achieved.',
    'Menilai activity yang ia berikan, serta activity yang dibuat sendiri atau diberikan VP kepada anggota timnya: ✓ Terima atau ↩ Kembalikan dengan catatan, paling lambat 1 hari kerja.':
      "Reviews the activities they assigned, plus self-created and VP-assigned activities of their team's members: ✓ Accept or ↩ Return with a note, within 1 working day.",
    'Memutuskan permintaan pengalihan PIC untuk activity yang ia berikan atau milik anggota timnya.':
      "Decides PIC reassignment requests for activities they assigned or that belong to their team's members.",
    'Menangani eskalasi anggota timnya (lewat deadline lebih dari 3 hari, kendala lebih dari 5 hari kerja) dan memimpin rakor dengan Bahan rakor.':
      "Handles escalations of their team's members (more than 3 days past deadline, blocker for more than 5 working days) and leads the coordination meeting with the Meeting brief.",
    'Hanya Manager yang menilai hasil activity dan membuat atau memutuskan target mingguan. Hak Manager berlaku di semua tim; tim hanya menentukan ke Kotak masuk siapa butir dikirim.':
      "Only Managers review activity results and create or decide weekly targets. A Manager's rights apply across all teams; the team only decides whose Inbox an item goes to.",
    'Manager pemberi activity menilai ✓ Terima / ↩ Kembalikan; activity yang dibuat PIC sendiri atau diberikan VP dinilai Manager tim asal PIC':
      "The assigning Manager reviews ✓ Accept / ↩ Return; self-started or VP-assigned activities are reviewed by the PIC's home-team Manager",
    'Manager pemberi activity atau Manager tim asal PIC (VP langsung untuk activity yang ia berikan)':
      "The assigning Manager or the PIC's home-team Manager (the VP directly for activities they assigned)",
    'Manager memberi activity ke anggota tim lain': 'A Manager assigns an activity to a member of another team',
    'Info ke Manager tim asal anggota itu': "Notice to that member's home-team Manager",
    'Otomatis dieskalasi ke Manager tim asal PIC (tembusan ke Manager pemberi activity bila berbeda)':
      "Automatically escalated to the PIC's home-team Manager (copy to the assigning Manager if different)",
    'Target mingguan dibuat (nama target, Outcome, PIC, Manager penanggung jawab; ◆ milestone)':
      'Weekly target created (target name, Outcome, PIC, responsible Manager; ◆ milestone)',
    'Manager (Kotak masuk Manager penanggung jawab): lanjutkan ke minggu depan (activity open ikut pindah) atau tidak tercapai (catatan wajib)':
      "Manager (in the responsible Manager's Inbox): carry over to next week (open activities move along) or not achieved (note required)",
    ', PIC, dan': ', PIC, and',
    '(bawaan: pembuatnya; dialihkan hanya oleh Manager penanggung jawab saat ini). Keputusan akhir minggu masuk ke Kotak masuk Manager penanggung jawab. Direncanakan paling jauh 8 minggu ke depan.':
      "(default: its creator; reassigned only by the current responsible Manager). End-of-week decisions go to the responsible Manager's Inbox. Planned at most 8 weeks ahead.",
    'Dua Manager: butir dikirim ke Manager yang dituju. Review activity ke Manager pemberi activity (activity yang dibuat PIC sendiri atau diberikan VP ke Manager tim asal PIC); eskalasi ke Manager tim asal PIC, dengan tembusan ke Manager pemberi activity bila berbeda; pengalihan PIC ke Manager pemberi activity dan Manager tim asal PIC; keputusan target ke Manager penanggung jawab target. Bila Manager memberi activity ke anggota tim lain, Manager tim asal anggota itu mendapat info. PIC yang belum punya tim: butirnya masuk ke semua Manager.':
      "Two Managers: items go to the Manager concerned. Activity reviews go to the assigning Manager (self-started or VP-assigned activities to the PIC's home-team Manager); escalations to the PIC's home-team Manager, with a copy to the assigning Manager if different; PIC reassignments to the assigning Manager and the PIC's home-team Manager; target decisions to the target's responsible Manager. When a Manager assigns an activity to a member of another team, that member's home-team Manager gets a notice. A PIC without a team: their items go to all Managers.",
    'Tim (Renstra, Pengbis, atau Tanpa tim) = tim asal pengguna. Menentukan Manager yang menerima review, eskalasi, dan pengalihan PIC activity orang itu. VP dan Sekretaris VP tanpa tim. Manager adalah Super Admin dengan centang penerima eskalasi; boleh lebih dari satu.':
      "Team (Renstra, Pengbis, or No team) = the user's home team. It decides which Manager receives reviews, escalations, and PIC reassignments of that person's activities. The VP and the VP's Secretary have no team. A Manager is a Super Admin with the receives-escalations box ticked; there can be more than one.",
    '(bawaan: pembuatnya), terlihat di rincian target; hanya Manager itu yang bisa mengalihkannya ke Manager lain.':
      '(default: its creator), shown in the target details; only that Manager can reassign it to another Manager.',
    // ---- project customer oriented: Pengaturan › Portofolio & project, Stakeholder, Lokasi, Template tahap ----
    'Stakeholder': 'Stakeholders',
    'Template tahap': 'Stage templates',
    'Tambah project': 'Add project',
    'Nama project': 'Project name',
    'PIC project': 'Project PIC',
    'Pilih PIC': 'Select PIC',
    'Pilih portofolio': 'Select portfolio',
    'Cari': 'Search',
    'Semua jenis': 'All types',
    'Utama': 'Main',
    'Pakai ini': 'Use this',
    'Gabungkan': 'Merge',
    'Gabungkan stakeholder': 'Merge stakeholders',
    'Gabungkan lokasi': 'Merge locations',
    '+ Tambah stakeholder': '+ Add stakeholder',
    '+ Tambah lokasi': '+ Add location',
    'Tambah stakeholder': 'Add stakeholder',
    'Tambah lokasi': 'Add location',
    'Ubah stakeholder': 'Edit stakeholder',
    'Ubah lokasi': 'Edit location',
    'Tambah stakeholder baru': 'Add new stakeholder',
    'Tambah lokasi baru': 'Add new location',
    'Simpan stakeholder': 'Save stakeholder',
    'Simpan lokasi': 'Save location',
    'Nama stakeholder': 'Stakeholder name',
    'Nama lokasi': 'Location name',
    'Jenis organisasi': 'Organisation type',
    'Jenis lokasi': 'Location type',
    'Alias (opsional)': 'Alias (optional)',
    'Pilih jenis': 'Select type',
    'Sudah ada stakeholder yang mirip': 'Similar stakeholders already exist',
    'Sudah ada lokasi yang mirip': 'Similar locations already exist',
    'Belum ada stakeholder dipilih.': 'No stakeholder selected yet.',
    'Belum ada lokasi dipilih.': 'No location selected yet.',
    'Belum dipakai di project mana pun.': 'Not used in any project yet.',
    'Belum ada project.': 'No projects yet.',
    'PLN Group': 'PLN Group',
    'BUMN/BUMD': 'SOE/regional SOE',
    'Swasta': 'Private',
    'Pemerintah/regulator': 'Government/regulator',
    'Pembangkit': 'Power plant',
    'Kawasan/kabupaten': 'Area/regency',
    'Fasilitas pihak lain': 'Third-party facility',
    'Lainnya': 'Other',
    'Ditunda': 'On hold',
    'Dihentikan': 'Stopped',
    'Perlu disahkan Manager': 'Needs Manager approval',
    'Sahkan template': 'Sign off templates',
    '+ Tahap': '+ Stage',
    'Ubah tahap': 'Edit stage',
    'Tambah tahap': 'Add stage',
    'Nama tahap': 'Stage name',
    'Bukti wajib saat ditandai tercapai': 'Evidence required when marked achieved',
    'Jenis bukti (opsional)': 'Evidence type (optional)',
    'Aktif (dipakai untuk project baru)': 'Active (used for new projects)',
    'Perubahan hanya berlaku untuk project yang dibuat sesudahnya.':
      'Changes apply only to projects created afterwards.',
    'Nonaktif': 'Inactive',
    'Bukti tidak wajib': 'Evidence not required',
    'Tanpa tahap': 'No stages',
    'Tanpa tahap. Project dengan template ini tidak punya target kunci.':
      'No stages. Projects with this template have no key targets.',
    'Belum dijadwalkan': 'Not scheduled',
    'Minggu rencana tiap tahap (opsional, maks. 52 minggu ke depan).':
      'Planned week for each stage (optional, up to 52 weeks ahead).',
    'Template ini tanpa tahap: project tidak punya target kunci.':
      'This template has no stages: the project has no key targets.',
    'Template terkunci: sudah ada tahap yang tercapai atau diputuskan.':
      'Template locked: a stage has already been achieved or decided.',
    'Alasan wajib diisi bila project tidak aktif.': 'A reason is required when the project is not active.',
    'Nama project wajib diisi.': 'Project name is required.',
    'Pilih PIC project.': 'Select the project PIC.',
    'Stakeholder wajib diisi (minimal satu).': 'At least one stakeholder is required.',
    'Lokasi wajib diisi (minimal satu).': 'At least one location is required.',
    'Pilih template tahap.': 'Select a stage template.',
    'Jenis pekerjaan lama (dipetakan)': 'Former work types (mapped)',
    'Tahap di bawah masih contoh awal. Periksa nama, outcome, dan bukti tiap tahap sebelum project nyata dibuat.':
      'The stages below are initial examples. Check each stage name, outcome, and evidence before real projects are created.',
    'Komersial / offtake': 'Commercial / offtake',
    'Pengembangan fasilitas': 'Facility development',
    'Internal / kajian': 'Internal / study',
    'Stakeholder dan Lokasi': 'Stakeholders and Locations',
    'Portofolio (1, 2, …) berisi project. Project adalah rangkaian pekerjaan untuk stakeholder dan lokasi tertentu, misalnya 6.1 Bio-H2 PKC Cikampek. Setiap activity berada di satu project dan mendapat kode otomatis, misalnya 6.1-3.':
      'Portfolios (1, 2, …) contain projects. A project is a body of work for particular stakeholders and locations, for example 6.1 Bio-H2 PKC Cikampek. Every activity belongs to one project and gets an automatic code, for example 6.1-3.',
    'Manager menambah project lewat + Project: nama, portofolio, PIC, stakeholder (boleh lebih dari satu; yang pertama = stakeholder utama, urutan diubah dengan ↑), lokasi, dan template tahap. Ketik untuk mencari stakeholder atau lokasi yang sudah ada (nama atau alias); bila belum ada, pilih "+ Tambah … baru". Bila ada nama yang mirip, dashboard menawarkan "Pakai ini" agar tidak tercatat dua kali.':
      'Managers add a project with + Project: name, portfolio, PIC, stakeholders (more than one allowed; the first is the main stakeholder, reorder with ↑), locations, and stage template. Type to search existing stakeholders or locations (name or alias); if none exists, choose "+ Add … new". When a similar name exists, the dashboard offers "Use this" so it is not recorded twice.',
    'Setiap tahap template menjadi target kunci ◆ project itu. Minggu rencana tiap tahap boleh diisi sekarang atau nanti (paling jauh 52 minggu ke depan). Template tidak bisa diganti setelah ada tahap yang tercapai atau diputuskan.':
      'Each template stage becomes a key target ◆ of the project. The planned week of each stage can be filled in now or later (up to 52 weeks ahead). The template cannot be changed once a stage has been achieved or decided.',
    'Status project: Aktif, Ditunda, Dihentikan. Selain Aktif wajib disertai alasan; project yang tidak aktif tampil pudar dan tidak menerima target atau activity baru.':
      'Project status: Active, On hold, Stopped. Anything other than Active needs a reason; inactive projects are shown faded and accept no new targets or activities.',
    'Project lama (jenis pekerjaan: Kajian, TOR, …) dikelompokkan di "Jenis pekerjaan lama (dipetakan)" sampai datanya dipindah ke project baru. Kodenya kini N.Jk, misalnya 1.J2-3.':
      'Former projects (work types: Study, TOR, …) are grouped under "Former work types (mapped)" until their data is moved to new projects. Their codes are now N.Jk, for example 1.J2-3.',
    'Manager mengatur portofolio yang wajib punya target mingguan.':
      'Managers set which portfolios must have weekly targets.',
    'Daftar bersama stakeholder (mitra, offtaker, regulator) dan lokasi (pembangkit, kawasan, fasilitas pihak lain) yang dipakai semua project. Cari berdasarkan nama atau alias, saring per jenis. Klik nama untuk melihat project yang memakainya.':
      'Shared lists of stakeholders (partners, offtakers, regulators) and locations (power plants, areas, third-party facilities) used by all projects. Search by name or alias, filter by type. Click a name to see the projects that use it.',
    'Hanya Manager yang menambah, mengubah, dan menggabungkan. Baris yang namanya mirip dengan baris lain ditandai "Mirip: …". Gabungkan memindah semua project ke data yang dipertahankan; nama yang digabung menjadi alias (stakeholder). Penggabungan bersifat permanen.':
      'Only Managers add, edit, and merge. Rows whose name is similar to another row are marked "Similar: …". Merge moves all projects to the record that is kept; the merged name becomes an alias (stakeholders). A merge is permanent.',
    'Tiga template: Komersial / offtake, Pengembangan fasilitas, Internal / kajian (tanpa tahap). Tiap tahap punya nama, outcome, dan keterangan apakah bukti wajib saat ditandai tercapai.':
      'Three templates: Commercial / offtake, Facility development, Internal / study (no stages). Each stage has a name, an outcome, and whether evidence is required when it is marked achieved.',
    'Manager mengubah, menambah, menonaktifkan, dan mengurutkan tahap (↑ ↓). Perubahan hanya berlaku untuk project yang dibuat sesudahnya. Selama belum disahkan, tahap ditandai "Perlu disahkan Manager"; tekan Sahkan template setelah isinya diperiksa.':
      'Managers edit, add, deactivate, and reorder stages (↑ ↓). Changes apply only to projects created afterwards. Until signed off, the stages are marked "Needs Manager sign-off"; press Sign off templates once the content has been checked.',
  };
  // ---- frasa di dalam kalimat (urut dari yang paling panjang) ----
  const PH = [
    [
      /^(\d+) hal menunggu (keputusan|tindakan) Anda, yang paling lama di atas\.$/,
      (m, n, k) =>
        `${n} item${n === '1' ? '' : 's'} awaiting your ${k === 'keputusan' ? 'decision' : 'action'}, oldest first.`,
    ],
    [/^lewat (\d+) hari$/, '$1 days overdue'],
    [/^Mirip: (.+)$/, 'Similar: $1'],
    [
      /^(\d+) (stakeholder|lokasi)$/,
      (m, n, k) => n + (k === 'lokasi' ? ' location' : ' stakeholder') + (n === '1' ? '' : 's'),
    ],
    [/^diterima (\d\d\/\d\d)$/, 'accepted $1'],
    [/^ditutup (\d\d\/\d\d)$/, 'closed $1'],
    [/^tidak selesai (\d\d\/\d\d)$/, 'not completed $1'],
    [/^Review tertunda (\d+) hari kerja$/, 'Review delayed $1 working days'],
    [/^Lewat deadline (\d+) hari$/, '$1 days past deadline'],
    [/^Eskalasi, lewat deadline (\d+) hari$/, 'Escalation, $1 days past deadline'],
    [/^Eskalasi, kendala (\d+) hari kerja$/, 'Escalation, blocker $1 working days'],
    [/^(\d+) target belum tercapai minggu ini$/, '$1 targets not yet achieved this week'],
    [/^dan (\d+) activity lain$/, 'and $1 more activities'],
    [/^Tersimpan (\S+)$/, 'Saved $1'],
    [/^Perubahan tidak tersimpan: /, 'Change not saved: '],
    [/\. Data dimuat ulang dari server\.$/, '. Data reloaded from the server.'],
    [
      /^(Senin|Selasa|Rabu|Kamis|Jumat|Sabtu|Minggu), /,
      (m) =>
        ({
          Senin: 'Monday',
          Selasa: 'Tuesday',
          Rabu: 'Wednesday',
          Kamis: 'Thursday',
          Jumat: 'Friday',
          Sabtu: 'Saturday',
          Minggu: 'Sunday',
        })[m.slice(0, -2)] + ', ',
    ],
    [
      /telat (\d+) hari dari tenggat (\S+) dan sudah dieskalasi ke Manager/g,
      '$1 days late against due date $2 and escalated to the Manager',
    ],
    [/ lewat tenggat (\S+)\. /g, ' past due date $1. '],
    [/ bertenggat (\S+), (\d+) hari lagi\./g, ' due $1, in $2 days.'],
    [/ bertenggat (\S+), hari ini\./g, ' due $1, today.'],
    [/ seharusnya tercapai (\S+), sudah lewat (\d+) hari\./g, ' was due $1, now $2 days overdue.'],
    [/ dijadwalkan mulai (\S+) tapi statusnya masih belum mulai\./g, ' was scheduled to start $1 but has not started.'],
    [/ diselesaikan (.+?) pada (\S+)\. Hasil:/g, ' completed by $1 on $2. Deliverable:'],
    [/ diterima oleh (.+)\.$/g, ' accepted by $1.'],
    [
      /(.+?) menyerahkan (.+?) \(tenggat (\S+), tepat waktu\)\. Hasil:/g,
      '$1 submitted $2 (due $3, on time). Deliverable:',
    ],
    [
      /(.+?) menyerahkan (.+?) \(tenggat (\S+), diserahkan terlambat\)\. Hasil:/g,
      '$1 submitted $2 (due $3, submitted late). Deliverable:',
    ],
    [
      /(.+?) mengusulkan (.+?) dialihkan dari (.+?) ke (.+?)\. Alasan:/g,
      '$1 proposes reassigning $2 from $3 to $4. Reason:',
    ],
    [/(.+?) mengubah judul (\S+) dari /g, '$1 changed the title of $2 from '],
    [/" menjadi "/g, '" to "'],
    [/Eskalasi · telat (\d+) hari/g, 'Escalation · $1 days late'],
    [/Review lewat batas (\d+) hari kerja · (\d+) hari/g, 'Review overdue (limit $1 working day) · $2 days'],
    [/Review tertunda di /g, 'Review pending with '],
    [/Arahan belum jadi activity · (\d+) hari kerja · /g, 'Directive not yet an activity · $1 working days · '],
    [/Bergeser \+(\d+) hari dari tenggat awal (\S+)/g, 'Moved +$1 days from baseline $2'],
    [/bergeser \+(\d+) hari/g, 'moved +$1 days'],
    [/Lewat tenggat (\d+) hari, sudah dieskalasi ke Manager\./g, '$1 days past due, already escalated to the Manager.'],
    [/Tenggat awal \(baseline\):/g, 'Baseline due date:'],
    [/(\d+) activity di semua portofolio\./g, '$1 activities across all portfolios.'],
    [/(\d+) activity di /g, '$1 activities in '],
    [
      /Seret kartu untuk mengubah status \(hanya activity yang boleh Anda ubah\)\./g,
      'Drag cards to change status (only activities you may edit).',
    ],
    [/Klik baris untuk membuka rincian\./g, 'Click a row to open details.'],
    [
      /(\d+) activity selesai lebih dari (\d+) hari lalu · lihat Riwayat/g,
      '$1 activities done more than $2 days ago · see History',
    ],
    [/(\d+) hasil diserahkan tepat waktu\./g, '$1 deliverables submitted on time.'],
    [/Klik lagi untuk menerima (\d+) hasil/g, 'Click again to accept $1 deliverables'],
    [/(\d+) persetujuan/g, '$1 approvals'],
    [/(\d+) tindakan/g, '$1 actions'],
    [/(\d+) notifikasi/g, '$1 notifications'],
    [
      /(\d+) activity aktif · (\d+) selesai 7 hari terakhir\. Aturan tenggat dan laporan yang sama berlaku untuk Manager\./g,
      '$1 active activities · $2 done in the last 7 days. The same due-date and reporting rules apply to the Manager.',
    ],
    [/Milestone tercapai (\d+) dari (\d+)/g, 'Milestones met $1 of $2'],
    [/semua portofolio/g, 'all portfolios'],
    [/Semua portofolio/g, 'All portfolios'],
    [/Seluruh portofolio /g, 'Whole portfolio '],
    [/(\d+) project\b/g, '$1 projects'],
    [/(\d+) activity aktif/g, '$1 active activities'],
    [/(\d+) belum dimulai/g, '$1 not started'],
    [/(\d+) on progress/g, '$1 in progress'],
    [/(\d+) menunggu review/g, '$1 awaiting review'],
    [
      /(\d+) dari (\d+) activity yang tenggat awalnya sudah lewat selesai tepat waktu/g,
      '$1 of $2 activities past their baseline were done on time',
    ],
    [/(\d+) dari (\d+) milestone jatuh tempo tercapai tepat waktu/g, '$1 of $2 due milestones met on time'],
    [
      /(\d+) dari (\d+) activity aktif punya PIC, tanggal mulai, dan tenggat/g,
      '$1 of $2 active activities have a PIC, start date and due date',
    ],
    [
      /(\d+) dari (\d+) activity bertenggat (\d+) hari ke depan berjalan normal/g,
      '$1 of $2 activities due in the next $3 days are on course',
    ],
    [/Tidak ada tenggat (\d+) hari ke depan/g, 'Nothing due in the next $1 days'],
    [/Milestone berikutnya: /g, 'Next milestone: '],
    [/Kesiapan (\d+) hari ke depan/g, 'Readiness, next $1 days'],
    [/(\S+)–(\S+): semua (\d+) tepat waktu/g, '$1–$2: all $3 on time'],
    [/(\S+)–(\S+): (\d+) dari (\d+) tepat waktu/g, '$1–$2: $3 of $4 on time'],
    [/(\S+)–(\S+): (\d+) tenggat meleset/g, '$1–$2: $3 missed'],
    [/(\S+)–(\S+): tidak ada tenggat/g, '$1–$2: nothing due'],
    [/: (\d+) activity berjalan bersamaan pada (\S+)\./g, ': $1 activities running at the same time on $2.'],
    [
      /: (\d+) activity lewat tenggat\. Cek apakah perlu dibantu atau dialihkan\./g,
      ': $1 activities past due. Check whether they need help or reassignment.',
    ],
    [/(\d+) activity aktif belum punya PIC\./g, '$1 active activities have no PIC.'],
    [/Di atas kapasitas \(lebih dari (\d+) activity\)/g, 'Over capacity (more than $1 activities)'],
    [/(\d+) diberikan · /g, '$1 assigned · '],
    [/Data belum cukup \((\d+)\)/g, 'Not enough data ($1)'],
    [/Tenggat ≤(\d+) hari/g, 'Due ≤$1 days'],
    [/Selesai (\d+) minggu/g, 'Done, $1 weeks'],
    [
      /Jumlah activity yang berjalan bersamaan per hari \(activity lewat tenggat dihitung setiap hari sampai selesai\)\. Hijau (\d+)–(\d+), kuning (\d+)–(\d+), merah (\d+) atau lebih\./g,
      'Number of activities running at the same time each day (past-due activities count every day until done). Green $1–$2, yellow $3–$4, red $5 or more.',
    ],
    [
      /Activity selesai per minggu, (\d+) minggu terakhir\. Arahkan kursor ke batang untuk angka\./g,
      'Activities done per week, last $1 weeks. Hover a bar for the numbers.',
    ],
    [/(\d+) tepat waktu · (\d+) terlambat/g, '$1 on time · $2 late'],
    [/(\d+) selesai · (\d+)% tepat waktu · (\d+) milestone/g, '$1 done · $2% on time · $3 milestones'],
    [/(\d+) selesai · (\d+)% tepat waktu/g, '$1 done · $2% on time'],
    [/ · diberikan /g, ' · assigned by '],
    [/ · tepat waktu/g, ' · on time'],
    [/telat (\d+) hari dari tenggat awal/g, '$1 days late against baseline'],
    [/telat (\d+) hari/g, '$1 days late'],
    [/Alasan: /g, 'Reason: '],
    [/Dibutuhkan: /g, 'Needed: '],
    [/; sebab: /g, '; cause: '],
    [/; butuh: /g, '; needs: '],
    [/ \(hasil: /g, ' (deliverable: '],
    [/Hasil: /g, 'Deliverable: '],
    [/; tenggat /g, '; due '],
    [/ · tenggat /g, ' · due '],
    [/ · menunggu /g, ' · waiting for '],
    [/ · geser untuk mengubah jadwal/g, ' · drag to reschedule'],
    [/Menunggu review /g, 'Awaiting review by '],
    [/Ringkasan & nilai · /g, 'Summary & score · '],
    [/Selesai minggu ini & kesimpulan · /g, 'Completed this week & conclusions · '],
    [/Isu & kendala · /g, 'Issues & blockers · '],
    [/Rencana kerja minggu depan · /g, "Next week's work plan · "],
    [/Laporan progres mingguan · /g, 'Weekly progress report · '],
    [/Disusun otomatis dari Dashboard SPB per /g, 'Generated from the SPB Dashboard on '],
    [/ · Bidang SPB Bio · PLN EPI/g, ' · SPB Bio Division · PLN EPI'],
    [/Tim Bidang SPB Bio/g, 'SPB Bio Division team'],
    [
      /Dinilai dari (\d+) activity yang jatuh tempo atau diserahkan minggu ini; (\d+) tepat waktu, (\d+) dari (\d+) diterima tanpa revisi\./g,
      'Based on $1 activities due or submitted this week; $2 on time, $3 of $4 accepted without revision.',
    ],
    [
      /Dinilai dari (\d+) activity yang jatuh tempo atau diserahkan minggu ini; (\d+) tepat waktu\./g,
      'Based on $1 activities due or submitted this week; $2 on time.',
    ],
    [/Belum ada activity yang jatuh tempo atau diserahkan minggu ini\./g, 'No activities due or submitted this week.'],
    [/Ketepatan waktu \((\d+)%\)/g, 'Timeliness ($1%)'],
    [/Mutu hasil \((\d+)%\)/g, 'Quality ($1%)'],
    [/Disiplin \((\d+)%\)/g, 'Discipline ($1%)'],
    [/Ketepatan (\S+) · Mutu (\S+) · Disiplin (\S+)/g, 'Timeliness $1 · Quality $2 · Discipline $3'],
    [/Nilai (\d+) minggu terakhir/g, 'Score, last $1 weeks'],
    [/ dibuat · (\d+) selesai dan diterima reviewer/g, ' created · $1 done and accepted by reviewer'],
    [/milestone\/prioritas tinggi = (\d+)/g, 'milestone/high priority = $1'],
    [/(\d+) dari (\d+) activity selesai/g, '$1 of $2 activities done'],
    [/ tepat waktu · poin /g, ' on time · points '],
    [/Tenggat atau mulai /g, 'Due or starting '],
    [
      /\+(\d+) activity lainnya tidak ditampilkan; lihat Dashboard SPB\./g,
      '+$1 more activities not shown; see the SPB Dashboard.',
    ],
    [/\+(\d+) (\S+) lainnya tidak ditampilkan; lihat Dashboard SPB\./g, '+$1 more not shown; see the SPB Dashboard.'],
    [/Pratinjau · (\d+) slide/g, 'Preview · $1 slides'],
    [/(\d+) minggu lalu · /g, '$1 weeks ago · '],
    [/Minggu ini · /g, 'This week · '],
    [/Minggu lalu · /g, 'Last week · '],
    [
      /Disusun otomatis dari dashboard per (\S+)\. Capaian (\S+)–(\S+), rencana sampai (\S+)\./g,
      'Generated from the dashboard on $1. Achievements $2–$3, plan through $4.',
    ],
    [/Pesan dari /g, 'Message from '],
    [/Balasan dari /g, 'Reply from '],
    [/Activity baru dari /g, 'New activity from '],
    [/Perlu revisi dari /g, 'Revision requested by '],
    [/Perlu revisi: /g, 'Needs revision: '],
    [/Pengingat · hari ini /g, 'Reminder · today '],
    [/Pengingat · besok /g, 'Reminder · tomorrow '],
    [/Arahan /g, 'Directive '],
    [
      /Pengalihan PIC (disetujui|ditolak)/g,
      (m, a) => 'PIC reassignment ' + (a === 'disetujui' ? 'approved' : 'rejected'),
    ],
    [/Activity dialihkan/g, 'Activity reassigned'],
    [/ pukul /g, ' at '],
    [/ (\d+) peserta/g, ' $1 participants'],
    [/ (\d+) orang tim hadir/g, ' $1 team members attending'],
    [/(^|· )(\d+) orang tim/g, '$1$2 team members'],
    // Agenda › Jadwal: kartu, label rentang, strip akhir pekan, panel rincian
    [/, (\d+) orang tim/g, ', $1 team members'],
    [
      /(^|s\.d\. |until |–)(Sen|Sel|Rab|Kam|Jum|Sab|Min)(?=[ –])/g,
      (m, a, h) => a + { Sen: 'Mon', Sel: 'Tue', Rab: 'Wed', Kam: 'Thu', Jum: 'Fri', Sab: 'Sat', Min: 'Sun' }[h],
    ],
    [/^s\.d\. /, 'to '],
    [/, tanpa agenda$/, ', no events'],
    [/^Luar kantor/, 'Off-site'],
    [/^Kantor, /, 'Office, '],
    [/^Kantor( \+|$)/, 'Office$1'],
    [/^Daring, /, 'Online, '],
    [/ \+ Daring, /g, ' + Online, '],
    [/ruangan menunggu konfirmasi/g, 'room awaiting confirmation'],
    [/ruangan belum ditentukan/g, 'room not set'],
    [/^(\d+) porsi/, '$1 servings'],
    [/, sudah dikonfirmasi$/, ', confirmed'],
    [/, menunggu konfirmasi$/, ', awaiting confirmation'],
    [/, ditandai /g, ', marked by '],
    [/ · oleh /g, ' · by '],
    [/Dibuat (.+?) · Peserta: /g, 'Created by $1 · Participants: '],
    [/ — diubah terakhir oleh (.+?) · (\S+), (\S+)$/, ' — last edited by $1 · $2, $3'],
    [/ — diubah terakhir · (\S+), (\S+)$/, ' — last edited · $1, $2'],
    [/^Dibuat oleh (.+?) · (\S+), (\S+)/, 'Created by $1 · $2, $3'],
    [/^Dibuat · (\S+), (\S+)/, 'Created · $1, $2'],
    [/Keterangan admin: /g, 'Admin note: '],
    [/Ruangan & konsumsi: /g, 'Room & catering: '],
    [/Ruangan & konsumsi · /g, 'Room & catering · '],
    [/ruangan \(/g, 'room ('],
    [/ dan konsumsi (\d+) porsi \(/g, ' and catering for $1 ('],
    [/konsumsi (\d+) porsi \(/g, 'catering for $1 ('],
    [/ meminta /g, ' requests '],
    [/ untuk "/g, ' for "'],
    [/ · hari ini/g, ' · today'],
    [/ · besok/g, ' · tomorrow'],
    [/ · dibaca (\d+)\/(\d+)/g, ' · read $1/$2'],
    [/(\d+) balasan/g, '$1 replies'],
    [/ \(saya\)/g, ' (me)'],
    [/ \(atas pesan: /g, ' (re: '],
    [/Ciutkan /g, 'Collapse '],
    [/Bentangkan /g, 'Expand '],
    [/Gabungkan ke /g, 'Merge into '],
    [/Lihat minggu /g, 'View week '],
    [/Ubah activity /g, 'Edit activity '],
    [/Rincian activity /g, 'Activity details '],
    [/Activity baru/g, 'New activity'],
    [/Tambah activity/g, 'Add activity'],
    [/Selesai (\d+) hari terakhir/g, 'Done in the last $1 days'],
    [/tertua (\d+) hari/g, 'oldest $1 days'],
    [/\bJanuari\b/g, 'January'],
    [/\bFebruari\b/g, 'February'],
    [/\bMaret\b/g, 'March'],
    [/\bMei\b/g, 'May'],
    [/\bJuni\b/g, 'June'],
    [/\bJuli\b/g, 'July'],
    [/\bAgustus\b/g, 'August'],
    [/\bOktober\b/g, 'October'],
    [/\bDesember\b/g, 'December'],
    [/^Okt (\d)/, 'Oct $1'],
    [/^Des (\d)/, 'Dec $1'],
    [/^Agu (\d)/, 'Aug $1'],
    [
      /Membuat activity untuk dirinya sendiri \(PIC otomatis dirinya\), maksimal (\d+) hari per activity\./g,
      'Creates activities for themselves (PIC is automatically themselves), at most $1 days per activity.',
    ],
    [
      /Menerjemahkan arahan VP, Direksi, dan rakor menjadi activity paling lambat (\d+) hari kerja, lalu menunjuk PIC\./g,
      'Turns VP, Board and meeting directives into activities within $1 working days, and appoints a PIC.',
    ],
    [
      /Maks\. (\d+) hari per kali, (\d+) kali; lebih dari itu ajukan/g,
      'Max. $1 days each, $2 times; request beyond that',
    ],
    [
      /: buka Kotak masuk, tindak lanjuti butir dari atas sampai tuntas\./g,
      ': open the Inbox and work through it from the top until it is clear.',
    ],
    [
      /: Ringkasan eksekutif dan Riwayat dibahas bersama VP\./g,
      ': review the Executive summary and History with the VP.',
    ],
    [/: Manager menetapkan milestone\./g, ': the Manager sets milestones.'],
    [/Minimal (\d+) karakter, berisi huruf dan angka\./g, 'At least $1 characters, with letters and numbers.'],
    [/, semua dengan password/g, ', all with password'],
    [/\. Klik untuk mengisi\./g, '. Click to fill in.'],
  ];
  const PH0 = [
    // saringan tim (sesi 3)
    [/^Dari (.+) \(Manager( .+)?\)$/, 'From $1 (Manager$2)'],
    [/^Target (M\d\d.*?) tercapai$/, 'Target $1 achieved'],
    [/^(\d+) dari (\d+)$/, '$1 of $2'],
    [/^Hanya (.+) ✕$/, 'Only $1 ✕'],
    [/^Belum ada target tim (\S+) minggu ini untuk (.+)\.$/, 'No Team $1 targets this week yet for $2.'],
    [/^Belum ada target tim (\S+) (M\d\d.*?) untuk (.+)\.$/, 'No Team $1 targets in $2 yet for $3.'],
    [/^Tidak ada target tim (\S+) (M\d\d.*?) untuk (.+)\.$/, 'No Team $1 targets in $2 for $3.'],
    [/^Belum ada target tim (\S+) dalam rentang ini\.$/, 'No Team $1 targets in this range yet.'],
    [/(\d+) activity tim (\S+) di semua portofolio\./g, '$1 Team $2 activities across all portfolios.'],
    [/(\d+) activity tim (\S+) di /g, '$1 Team $2 activities in '],
    [/(\d+) activity Anda di semua portofolio\./g, '$1 of your activities across all portfolios.'],
    [/(\d+) activity Anda di /g, '$1 of your activities in '],
    // ---- dua Manager dan tim ----
    [/^Manager (.+?) memberi activity ke (.+?) \(tim (.+?)\): /, 'Manager $1 assigned work to $2 ($3 team): '],
    [/^Manager (.+) memberi activity ke (.+)$/, 'Manager $1 assigned work to $2'],
    [/ lewat deadline (\d+) hari; dieskalasi ke (.+)\.$/, ' $1 days past deadline; escalated to $2.'],
    [/ terkendala (\d+) hari kerja; dieskalasi ke (.+)\.$/, ' blocked for $1 working days; escalated to $2.'],
    [/^Manager penanggung jawab hanya bisa dialihkan oleh (.+)\.$/, 'Only $1 can reassign the responsible Manager.'],
    [
      /^Pengajuan dikirim ke (.+)\. Activity tetap dipegang (.+) sampai diputuskan\.$/,
      'Request sent to $1. The activity stays with $2 until decided.',
    ],
    [/^Tembusan eskalasi: /, 'Escalation copy: '],
    [/^Akun dibuat, tetapi tim belum tersimpan: /, 'Account created, but the team was not saved: '],
    // ---- langkah 5: kalimat yang harus diterjemahkan utuh sebelum aturan kata umum ----
    [/^(\d+) activity open di luar target$/, '$1 open activities outside targets'],
    [
      /^(\d+) target minggu lalu perlu diputuskan$/,
      (m, n) => `${n} target${n === '1' ? '' : 's'} from last week need${n === '1' ? 's' : ''} a decision`,
    ],
    [/^Lanjutkan atau tetapkan tidak tercapai: (.+)\.$/, 'Carry over or mark as not achieved: $1.'],
    [/^Dari (.+)\. Belum dijadikan activity\.$/, 'From $1. Not yet turned into an activity.'],
    [
      /^Ditutup oleh (.+?) dengan hasil (Selesai|Tidak dapat diselesaikan)(?:, untuk target (.+?))?(, melewati deadline)?\.$/,
      (m, a, h, t, l) =>
        `Closed by ${a} as ${h === 'Selesai' ? 'Done' : 'Could not be completed'}${t ? ', for target ' + t : ''}${l ? ', past the deadline' : ''}.`,
    ],
    [/^(.+) \((\d\d\/\d\d\/\d{4})\): siap oleh (.+?)\.(.*)$/, '$1 ($2): ready by $3.$4'],
    [
      /^Deadline dekat: (.+) deadline (\S+), (\d+) hari lagi\.$/,
      (m, a, d, n) => `Deadline soon: ${a} due ${d}, in ${n} day${n === '1' ? '' : 's'}.`,
    ],
    [
      /^(Sabtu|Minggu) (\S+) dan (Sabtu|Minggu) (\S+): tidak ada agenda$/,
      (m, a, x, b, y) =>
        `${a === 'Sabtu' ? 'Saturday' : 'Sunday'} ${x} and ${b === 'Sabtu' ? 'Saturday' : 'Sunday'} ${y}: no events`,
    ],
    [/^Lihat jadwal mulai (\S+)$/, 'View schedule from $1'],
    [/^Papan minggu (.+)$/, 'Week board $1'],
    [/^Perlu keputusan (M\d+)/, 'Needs a decision $1'],
    [/^Outcome: /, 'Done when: '],
    [/^oleh (.+?)( ·)?$/, 'by $1$2'],
    [
      /^: (\d+) activity memiliki kendala\.?$/,
      (m, n) => `: ${n} activit${n === '1' ? 'y has' : 'ies have'} a blocker.`,
    ],
    [
      /^(\d+) dari (\d+) activity diterima\. (\d+) kendala, (sisa (\d+) hari kerja|(\d+) perlu keputusan)\.$/,
      (m, a, b, k, x, h, p) =>
        `${a} of ${b} activities accepted. ${k} blocker${k === '1' ? '' : 's'}, ${h !== undefined ? h + ' working day' + (h === '1' ? '' : 's') + ' left' : p + ' need a decision'}.`,
    ],
    // ---- target mingguan langkah 3 ----
    [/(\d+) activity open\b/g, '$1 open activities'],
    [
      / · (Rencana|Berjalan|Tercapai|Perlu keputusan|Tidak tercapai)$/,
      (m, a) =>
        ' · ' +
        {
          Rencana: 'Planned',
          Berjalan: 'This week',
          Tercapai: 'Achieved',
          'Perlu keputusan': 'Needs decision',
          'Tidak tercapai': 'Not achieved',
        }[a],
    ],
    [
      /^(Tim \S+ · )?Target (M\d\d(?: \d{4})?): (?:(\d+) dari (\d+) tercapai|belum ada target)/,
      (m, p, w, a, b) =>
        (p ? 'Team ' + p.slice(4) : '') + 'Target ' + w + ': ' + (a ? a + ' of ' + b + ' achieved' : 'no targets yet'),
    ],
    [
      /minggu lalu (\d+) dari (\d+) tercapai \((\d+) dilanjutkan, (\d+) tidak tercapai(?:, (\d+) perlu keputusan)?\)/,
      (m, a, b, c, d, e) =>
        `last week ${a} of ${b} achieved (${c} carried over, ${d} not achieved${e ? ', ' + e + ' need a decision' : ''})`,
    ],
    [/ · (\d+) dieskalasi/, ' · $1 escalated'],
    [/(\d+) dari (\d+) milestone jatuh tempo tercapai/, '$1 of $2 due milestones met'],
    [/^· (\d+) > 5 hari kerja$/, '· $1 > 5 working days'],
    [/^· (\d+) > 3 hari$/, '· $1 > 3 days'],
    [/^\/ (\d+) tercapai$/, '/ $1 achieved'],
    [
      /^minggu lalu: dilanjutkan (\d+) · tidak tercapai (\d+) · perlu keputusan (\d+)$/,
      'last week: carried over $1 · not achieved $2 · needs decision $3',
    ],
    [/^Lihat semua di Portofolio \((\d+) lainnya\)$/, 'See all in Portfolio ($1 more)'],
    [/^Dilanjutkan (\d+) kali · /, (m, a) => 'Carried over ' + a + (a === '1' ? ' time · ' : ' times · ')],
    [/^Tidak tercapai (M\S+)(: )?/, 'Not achieved $1$2'],
    [/^Perlu keputusan (M\S+) · (\d+) activity open/, 'Needs decision $1 · $2 open activities'],
    [/^Milestone jatuh tempo (M\S+) belum tercapai/, 'Milestone due $1 not achieved'],
    [/^Project diam: tidak ada perubahan activity sejak (\S+)$/, 'Idle project: no activity changes since $1'],
    [/^Kendala (\d+) hari kerja: /, 'Blocker $1 working days: '],
    [/^Lewat deadline (\d+) hari · PIC /, '$1 days past deadline · PIC '],
    [/ · PIC /g, ' · PIC '],
    [/^Activity open$/, 'Open activities'],
    [/^Activity open /, 'Open activities '],
    [/^ · lewat $/, ' · overdue '],
    [
      /^(\d+) target belum tercapai minggu ini: lanjutkan ke minggu depan atau tidak tercapai\?$/,
      '$1 targets not achieved this week: carry over to next week or mark not achieved?',
    ],
    [
      /^(\d+) target (minggu lalu|minggu sebelumnya) perlu diputuskan: lanjutkan atau tetapkan tidak tercapai\. /,
      (m, n, w) =>
        n +
        ' targets from ' +
        (w === 'minggu lalu' ? 'last week' : 'earlier weeks') +
        ' need a decision: carry over or mark as not achieved. ',
    ],
    [
      /^Belum ada target (M\S+) \((\S+)\) di portofolio yang wajib punya target\.$/,
      'No targets yet for $1 ($2) in portfolios that require targets.',
    ],
    [/^Anda PIC target (\S+): /, 'You are the PIC of target $1: '],
    [/ \(lanjutan dari (\S+)\)\.$/, ' (carried over from $1).'],
    [
      /^Target (\S+) tercapai otomatis \(semua activity diterima\): /,
      'Target $1 achieved automatically (all activities accepted): ',
    ],
    [/^Target (\S+) tercapai \(ditandai (.+?)\): /, 'Target $1 achieved (marked by $2): '],
    [
      /: activity dipindah ke (\S+) karena target (\S+) dilanjutkan ke minggu berikutnya\.$/,
      ': activity moved to $1 because target $2 was carried over to the next week.',
    ],
    [/^Hasil target minggu lalu \((\S+)\)$/, "Last week's target results ($1)"],
    [/^Target minggu ini \((\S+)\)$/, "This week's targets ($1)"],
    [/^HASIL TARGET MINGGU LALU/, "LAST WEEK'S TARGET RESULTS"],
    [/^TARGET MINGGU INI/, "THIS WEEK'S TARGETS"],
    [
      /^(\d+) dari (\d+) target tercapai · (\d+) dilanjutkan · (\d+) tidak tercapai · (\d+) perlu keputusan$/,
      '$1 of $2 targets achieved · $3 carried over · $4 not achieved · $5 need a decision',
    ],
    [/^Target tercapai (\d+) dari (\d+)$/, 'Targets achieved $1 of $2'],
    [/^ \(target dengan PIC (.+)\)$/, ' (targets with PIC $1)'],
    [/^Activity dengan mulai atau deadline (\S+) – (\S+)$/, 'Activities starting or due $1 – $2'],
    [/^(\d+) di luar target$/, '$1 outside targets'],
    [
      / · (wajib|tidak wajib) target mingguan · /,
      (m, a) => (a === 'wajib' ? ' · weekly targets required · ' : ' · weekly targets not required · '),
    ],
    // ---- target mingguan ----
    [/^dilanjutkan (\d+) kali$/, (m, a) => 'carried over ' + a + (a === '1' ? ' time' : ' times')],
    [/^(\d+) dari (\d+) target tercapai$/, '$1 of $2 targets achieved'],
    [/^(\d+)\/(\d+) target tercapai$/, '$1/$2 targets achieved'],
    [/^(\d+) activity open di luar target$/, '$1 open activities outside targets'],
    [
      /^Activity untuk target: (\d+) dari (\d+) diterima · 🚩 (\d+) kendala(?: · sisa (\d+) hari kerja)?$/,
      (m, a, b, k, h) =>
        `Activities for targets: ${a} of ${b} accepted · 🚩 ${k} blockers` + (h ? ` · ${h} working days left` : ''),
    ],
    [
      /^(\d+) tercapai · (\d+) dilanjutkan · (\d+) tidak tercapai · (\d+) perlu keputusan$/,
      '$1 achieved · $2 carried over · $3 not achieved · $4 need a decision',
    ],
    [/^Tercapai (\d\d\/\d\d\/\d{4})$/, 'Achieved $1'],
    [/^Tercapai (\d\d\/\d\d\/\d\d)$/, 'Achieved $1'],
    [/^Dilanjutkan (\d+) kali$/, (m, a) => 'Carried over ' + a + (a === '1' ? ' time' : ' times')],
    [/^(\d+) kendala$/, '$1 blocked'],
    [/^(\d+)\/(\d+) tercapai$/, '$1/$2 achieved'],
    [/^(\d+) target$/, '$1 targets'],
    [/^(\d+) project$/, '$1 projects'],
    [/^Masih ada (\d+) activity open$/, 'Still $1 open activities'],
    [/^Project diam: (.+)$/, 'Idle projects: $1'],
    [/^Belum ada target minggu ini untuk (.+)\.$/, 'No targets this week yet for $1.'],
    [/^Belum ada target (M\d\d.*?) untuk (.+)\.$/, 'No targets in $1 yet for $2.'],
    [/^Tidak ada target (M\d\d.*?) untuk (.+)\.$/, 'No targets in $1 for $2.'],
    [/^Tidak ada target (M\d\d.*)$/, 'No targets in $1'],
    [/^Belum ada target (M\d\d.*)$/, 'No targets in $1 yet'],
    [/^Dilanjutkan ke (.+)$/, 'Carried over to $1'],
    [/^Belum ada target minggu ini: (.+)$/, 'No targets this week yet: $1'],
    [/^Belum ada target (M\d\d.*?): (.+)$/, 'No targets in $1 yet: $2'],
    [/^Tidak ada target (M\d\d.*?): (.+)$/, 'No targets in $1: $2'],
    [/^diputuskan (.+) · (.+)$/, 'decided by $1 · $2'],
    [/^Keputusan target (.+)$/, 'Decision on target $1'],
    [/^Keputusan tersimpan\. Dilanjutkan ke (.+)\.$/, 'Decision saved. Carried over to $1.'],
    [/^Target (.+) ditandai tercapai\.$/, 'Target $1 marked achieved.'],
    [/^Status tercapai (.+) ditarik kembali\.$/, 'Achieved status of $1 undone.'],
    [/^Ditandai tercapai oleh (.+)$/, 'Marked achieved by $1'],
    [/^\(target baru; (\d+) activity open ikut pindah\)$/, '(new target; $1 open activities move with it)'],
    [/(\d+)\/(\d+) activity diterima/g, '$1/$2 activities accepted'],
    [/^⚠ Project diam: tidak ada perubahan activity sejak (\S+)$/, '⚠ Idle project: no activity changes since $1'],
    [/^Masih ada (\d+) activity open di target ini\.$/, 'Still $1 open activities in this target.'],
    [/ \(minggu ini\)$/, ' (this week)'],
    [/^Ubah target (.+)$/, 'Edit target $1'],
    [/^Lanjutan dari (.+)$/, 'Carried over from $1'],
    [/^Target (.+) tersimpan\.$/, 'Target $1 saved.'],
    [/^Target (.+) dihapus\.$/, 'Target $1 deleted.'],
    [
      /^Lebih dari (\d+) target (\S+)\. Yakin semuanya prioritas\? Tekan Simpan sekali lagi untuk tetap menyimpan\.$/,
      'More than $1 targets in $2. Are they all priorities? Press Save again to save anyway.',
    ],
    [
      /^Deadline di luar minggu target (\S+) \(Jumat (\S+)\)\. Tetap bisa disimpan\.$/,
      'Deadline is outside target week $1 (Friday $2). You can still save.',
    ],
    [/^Milestone ◆ tercapai (\d+) dari (\d+)/, 'Milestones ◆ met $1 of $2'],
    [
      /^(\d+) project · (\d+) activity open · 🚩 (\d+) · lewat (\d+)$/,
      '$1 projects · $2 open activities · 🚩 $3 · overdue $4',
    ],
    [/ — tidak ada aktivitas sejak (\S+)$/, ' — no activity since $1'],
    [/^Target (M\d+.*)$/, 'Target $1'],
    [/^Hapus activity (\d+\.\d+-\d+)$/, 'Delete activity $1'],
    [/^Activity (\d+\.\d+-\d+) dihapus\.$/, 'Activity $1 deleted.'],
    [/^PIC (.+) · ditutup (\S+) · $/, 'PIC $1 · closed $2 · '],
    // ---- langkah 4 ----
    [/^Eskalasi · lewat deadline (\d+) hari$/, 'Escalation · $1 days past deadline'],
    [/^Eskalasi · kendala (\d+) hari kerja$/, 'Escalation · blocker $1 working days'],
    [/^Review tertunda · (\d+) hari kerja$/, 'Review overdue · $1 working days'],
    [/^Lewat deadline (\d+) hari · dieskalasi ke Manager$/, '$1 days past deadline · escalated to the Manager'],
    [/^Lewat deadline (\d+) hari$/, '$1 days past deadline'],
    [/^↩ Dikembalikan (.+)$/, '↩ Returned by $1'],
    [/^Ditutup oleh (.+)$/, 'Closed by $1'],
    [/ · lewat (\d+) hari$/, ' · $1 days past'],
    [/^lewat (\d+) hari$/, '$1 days past'],
    [/^sejak (\S+)$/, 'since $1'],
    [/^(\d+) activity ada kendala 🚩$/, '$1 activities have a blocker 🚩'],
    [/^(\d+) activity lewat deadline$/, '$1 activities past deadline'],
    [
      /^Ditutup minggu ini: (\d+) selesai · (\d+) tidak dapat diselesaikan\.$/,
      "Closed this week: $1 done · $2 couldn't be done.",
    ],
    [/^Mulai atau deadline (\S+) – (\S+)$/, 'Start or deadline $1 – $2'],
    [
      /^(Ringkasan|Selesai minggu ini|Kendala & lewat deadline|Rencana minggu depan) · (.+)$/,
      (m, a, b) =>
        ({
          'Ringkasan': 'Summary',
          'Selesai minggu ini': 'Done this week',
          'Kendala & lewat deadline': 'Blockers & past deadline',
          'Rencana minggu depan': 'Plan for next week',
        })[a] +
        ' · ' +
        (b === 'Tim' ? 'Team' : b),
    ],
    [/^Belum ada milestone tercapai dalam /, 'No milestones achieved in the '],
    [/^Tidak ada milestone /, 'No milestones in the '],
    [
      /^: Manager menilai activity yang ditutup paling lambat 1 hari kerja\.$/,
      ': the Manager reviews closed activities within 1 working day.',
    ],
    [
      /^: anggota tim menutup activity yang selesai, menggeser deadline yang perlu, dan menandai kendala\.$/,
      ': team members close finished activities, move deadlines that need it, and flag blockers.',
    ],
    [
      /^: dibuka dari Bahan rakor; bahas hanya kendala, lewat deadline, dan keputusan yang dibutuhkan\.$/,
      ': opened from the Meeting brief; discuss only blockers, past deadlines, and decisions needed.',
    ],
    [
      /^\. Online dan hybrid wajib menyertakan tautan rapat; tombol$/,
      '. Online and hybrid meetings need a meeting link; the',
    ],
    // ---- tab Tugas (penyederhanaan 01/12/2026) ----
    [/ ?Klik kartu untuk membuka form Ubah activity\./, ' Click a card to open the Edit activity form.'],
    [
      /^(Selesai|Menunggu review) · (Selesai|Tidak dapat diselesaikan)$/,
      (m, a, b) =>
        (a === 'Selesai' ? 'Done' : 'Awaiting review') + ' · ' + (b === 'Selesai' ? 'Done' : 'Could not be done'),
    ],
    [/^Terjadwal /, 'Scheduled '],
    [/^ditutup (\S+)$/, 'closed $1'],
    [/ · ditutup (\S+) ·$/, ' · closed $1 ·'],
    [/^Ditutup (\S+)$/, 'Closed $1'],
    [/^ oleh (.+) · $/, ' by $1 · '],
    [/ · sejak (\d\d\/\d\d(?:\/\d{4})?) ?$/, ' · since $1 '],
    [
      /^Sejak (\S+)\. Kendala lebih dari 5 hari kerja dieskalasi ke Manager\.$/,
      'Since $1. Blockers older than 5 working days are escalated to the Manager.',
    ],
    [/^Ubah activity (\S+)$/, 'Edit activity $1'],
    [/^Rincian activity (\S+)$/, 'Activity details $1'],
    [/^Kendala (\d+\.\d+-\d+)$/, 'Blocker $1'],
    [/^Tutup activity (\d+\.\d+-\d+)$/, 'Close activity $1'],
    [/^Deadline awal (\S+) \(bergeser ([+-]?\d+) hari\)$/, 'Original deadline $1 (shifted $2 days)'],
    [/^Deadline awal (\S+)$/, 'Original deadline $1'],
    [/^↩ Catatan Manager: /, '↩ Manager note: '],
    [/^Catatan: /, 'Notes: '],
    [
      /^(\d+) activity ditutup lebih dari 14 hari lalu · lihat Riwayat$/,
      '$1 activities closed more than 14 days ago · see History',
    ],
    [/ · rentang (\S*) – (\S*)\. /, ' · range $1 – $2. '],
    [/^Activity (\S+) tersimpan\.$/, 'Activity $1 saved.'],
    [/^Diterima\. (.+) mendapat pemberitahuan\.$/, 'Accepted. $1 has been notified.'],
    [
      /^Activity Anda diterima: (.+) \((selesai|tidak dapat diselesaikan)\), oleh (.+)\.$/,
      (m, a, h, b) =>
        `Your activity was accepted: ${a} (${h === 'selesai' ? 'done' : 'could not be completed'}), by ${b}.`,
    ],
    [
      /^(.+) \((.+), (selesai|tidak dapat diselesaikan)\) diterima oleh (.+)\.$/,
      (m, a, p, h, b) => `${a} (${p}, ${h === 'selesai' ? 'done' : 'could not be completed'}) accepted by ${b}.`,
    ],
    [/^Diterima \((.+)\)$/, 'Accepted ($1)'],
    [/^Dikembalikan ke (.+)\.$/, 'Returned to $1.'],
    [/^terlambat (\d+) hari dari deadline awal$/, '$1 days late against the original deadline'],
    [/^(\d+) selesai · (\d+) tidak dapat diselesaikan$/, '$1 done · $2 could not be completed'],
    [
      /^(\d+) activity belum punya tanggal dan tidak tampil di timeline\.$/,
      '$1 activities have no dates and are not shown on the timeline.',
    ],
    [
      /memegang (\d+)% activity open tim \((\d+) dari (\d+)\)\. Pertimbangkan membagi activity baru ke anggota lain\./,
      'holds $1% of the open team activities ($2 of $3). Consider giving new activities to other members.',
    ],
    [
      /: (\d+) activity lewat deadline\. Periksa apakah perlu dukungan atau pengalihan PIC\./,
      ': $1 activities past deadline. Check whether they need support or a PIC reassignment.',
    ],
    [/: (\d+) activity ada kendala 🚩\./, ': $1 activities have a blocker 🚩.'],
    [/^(\d+) activity open belum punya PIC\.$/, '$1 open activities have no PIC.'],
    [
      / belum memiliki activity open dalam 2 minggu ke depan dan dapat menerima activity baru\.$/,
      ' has no open activities in the next 2 weeks and can take on new activities.',
    ],
    [
      /\. Geser deadline, tandai kendala, atau selesaikan activity\.$/,
      '. Move the deadline, flag a blocker, or complete the activity.',
    ],
    [/ secara daring\.$/, ' online.'],
    [/^Lewat · /, 'Overdue · '],
    [/^Menunggu (\d+\.\d+-\d+)$/, 'Waiting for $1'],
    [/^Prioritas tinggi$/, 'High priority'],
    [/^Tenggat awal /, 'Baseline due '],
    [/^Tenggat dalam (\d+) hari ke depan$/, 'Due in the next $1 days'],
    [/^Tenggat dalam /, 'Due within '],
    [
      /: (\d+) activity lewat tenggat\. Cek apakah perlu dibantu atau dialihkan\./,
      ': $1 activities past due. Check whether they need help or reassignment.',
    ],
    [
      /(\d+) dari (\d+) activity aktif punya PIC, tanggal mulai, dan tenggat/,
      '$1 of $2 active activities have a PIC, start date and due date',
    ],
    [/^Permintaan ruangan & konsumsi · /, 'Room & catering request · '],
    [/^Diajukan oleh /, 'Submitted by '],
    [/^Lantai (\d+)$/, 'Floor $1'],
    [/^Lantai (\d+) · /, 'Floor $1 · '],
    [/ · Lantai (\d+)/g, ' · Floor $1'],
    [/^Dipilih: /, 'Selected: '],
    [/^s\.d\. /, 'until '],
    [/ · (\d+) agenda$/, ' · $1 events'],
    [/^Lihat hari /, 'View day '],
    [/^Terpakai /, 'In use '],
    [/\((\d+) orang\)/g, '($1 people)'],
    [/\(Lt (\d+)\)/g, '(Fl $1)'],
    [/ · dengan /g, ' · with '],
    [/ · mitra$/, ' · partner'],
    [/ · kebutuhan: /, ' · needs: '],
    [/^ oleh /, ' by '],
    [/^Konsumsi: /, 'Catering: '],
    [/^Diserahkan oleh /, 'Submitted by '],
    [/^(\d+) porsi \(/, '$1 servings ('],
    [/^(\d+) orang/, '$1 people'],
    [/ \(\+(\d+) hari\)$/, ' (+$1 days)'],
    [/^(\d+) hari \((\S+)\)$/, '$1 days ($2)'],
    [/ · terlambat$/, ' · late'],
    [
      /^program (\S+) membaca Monitoring Kontrak Bio yang sudah ada di server bioenergi-plnepi\.bio\./,
      'program $1 reads the existing Bio Contract Monitoring on the bioenergi-plnepi.bio server.',
    ],
    [
      /(^|\s)· (Diajukan|Sedang diproses|Siap|Tidak tersedia)$/g,
      (m, a, b) =>
        a +
        '· ' +
        {
          'Diajukan': 'Submitted',
          'Sedang diproses': 'In process',
          'Siap': 'Ready',
          'Tidak tersedia': 'Not available',
        }[b],
    ],
    [
      /^(Belum|Semua|Selesai) \((\d+)\)$/,
      (m, a, b) => ({ Belum: 'Open', Semua: 'All', Selesai: 'Done' })[a] + ' (' + b + ')',
    ],
    [/\(kosongkan untuk diisi otomatis; minimal (\d+)\)/, '(leave empty to auto-fill; at least $1)'],
    [/\. Milestone dan prioritas tinggi berbobot (\d+)\./, '. Milestones and high priority weigh $1.'],
    [/^\/ (\d+) selesai$/, '/ $1 done'],
    [
      /Halaman (\d+) dari (\d+)\. Setelah berhasil masuk, Anda langsung dibawa ke halaman dashboard\./,
      'Page $1 of $2. After signing in you go straight to the dashboard.',
    ],
    [/Jumlah activity selesai per minggu, (\d+) minggu terakhir/, 'Activities done per week, last $1 weeks'],
    [/Minimal (\d+) activity jatuh tempo dalam (\d+) hari/, 'At least $1 activities due within $2 days'],
    [/Prioritas tinggi dan milestone bernilai (\d+)/, 'High priority and milestones count as $1'],
    [/Tolak, batasi (\d+) hari/, 'Reject, limit to $1 days'],
    [
      /\(batas (\d+) hari, milestone, rebaseline, wajib alasan\/bukti\) diperiksa di server pada setiap permintaan\./,
      '($1-day limit, milestones, rebaseline, required reasons/evidence) are checked on the server on every request.',
    ],
    [/milestone "(.+?)" lewat (\d+) hari/g, 'milestone "$1" $2 days overdue'],
    [/target program (\S+) terlewati/g, 'program target $1 missed'],
    [/(\d+) activity lewat tenggat/g, '$1 activities past due'],
    [/mis\. (.+) atau kapasitas (\d+) orang/, 'e.g. $1 or room for $2 people'],
    [
      /saat membuat jadwal\. Permintaannya langsung masuk ke Kotak masuk admin \((.+?)\)\./,
      "when creating an event. The request goes straight to the admin's Inbox ($1).",
    ],
    [/(\d\d:\d\d(?:–\d\d:\d\d)?) di /g, '$1, '],
    [/Ruangan\/konsumsi: /g, 'Room/catering: '],
    [/ · Admin Grup: belum ada/g, ''],
    [/Admin Grup: /g, 'Portfolio admin: '],
    [/(\d+)% selesai/g, '$1% done'],
    [/(^|\s)· dari (\S+)$/, '$1· from $2'],
    [/(^|\s)dibuat · (\d+) selesai dan diterima reviewer/, '$1created · $2 done and accepted by reviewer'],
    [/\bInternal tim\b/g, 'Internal team'],
    [/(^|· |Directive )Direksi\b/g, '$1Board'],
    [/(^|\s)Rakor\b(?= ·| \()/g, '$1Meeting'],
    [/ · dicatat /g, ' · recorded by '],
    [
      /\((Makan siang dan snack|Makan siang|Snack|Kopi dan air mineral)\)/g,
      (m, a) =>
        '(' +
        {
          'Makan siang dan snack': 'lunch and snacks',
          'Makan siang': 'lunch',
          'Snack': 'snacks',
          'Kopi dan air mineral': 'coffee and water',
        }[a] +
        ')',
    ],
    [/· Admin & Sekretaris VP$/, '· VP Admin & Secretary'],
    [/· Anggota tim$/, '· Team member'],
    [/· Pimpinan \(VP\)$/, '· Leadership (VP)'],
  ];
  const PH2 = [
    [/ activity\b/g, ' activities'],
    [/^activity\b/, 'activities'],
    [/(\d+) hari kerja/g, '$1 working days'],
    [/(\d+) hari terakhir/g, 'last $1 days'],
    [/(\d+) minggu terakhir/g, 'last $1 weeks'],
    [/(\d+) bulan terakhir/g, 'last $1 months'],
    [/(\d+) hari ke depan/g, 'next $1 days'],
    [/(\d+) dari (\d+)/g, '$1 of $2'],
    [/\b1 days\b/g, '1 day'],
    [/\b1 working days\b/g, '1 working day'],
    [/\b1 activities\b/g, '1 activity'],
    [/\b1 active activities\b/g, '1 active activity'],
    [/\b1 projects\b/g, '1 project'],
    [/\b1 events\b/g, '1 event'],
    [/\b1 initiatives\b/g, '1 initiative'],
    [/^(\d+) selesai$/, '$1 done'],
    [/^(\d+) agenda$/, '$1 events'],
    [/^(\d+) diberikan ·$/, '$1 assigned ·'],
    // ---- langkah 5 ----
    [/Ruangan menunggu konfirmasi/g, 'Room awaiting confirmation'],
    [/ \+ Daring\b/g, ' + Online'],
    [/, Daring\.$/, ', Online.'],
    [/ · Daring$/, ' · Online'],
    [/, ruangan siap$/, ', room ready'],
    [/: Siap$/, ': Ready'],
    [
      / \((Tercapai|Dilanjutkan|Tidak tercapai|Berjalan|Perlu keputusan|Rencana)\)$/,
      (m, a) =>
        ' (' +
        {
          Tercapai: 'Achieved',
          Dilanjutkan: 'Carried over',
          'Tidak tercapai': 'Not achieved',
          Berjalan: 'In progress',
          'Perlu keputusan': 'Needs a decision',
          Rencana: 'Planned',
        }[a] +
        ')',
    ],
    [/ — Tercapai, /g, ' — Achieved, '],
    [/ — Dilanjutkan ke /g, ' — Carried over to '],
    [/ — Tidak tercapai/g, ' — Not achieved'],
    [/ — Perlu keputusan$/, ' — Needs a decision'],
    [/Tercapai otomatis \(semua activities diterima\)/g, 'Achieved automatically (all activities accepted)'],
    [/; belum tercapai$/, '; not yet achieved'],
    [/; dilanjutkan (\d+) kali/g, (m, a) => '; carried over ' + a + (a === '1' ? ' time' : ' times')],
    [/ · lewat (\d+)$/, ' · overdue $1'],
    [/; sejak /g, '; since '],
    [/; lewat deadline (\d+) hari/g, '; overdue $1 days'],
    [/, selesai\), ditutup /g, ', done), closed '],
    [/, tidak_bisa\), ditutup /g, ', could not be completed), closed '],
    [/\(target dengan PIC (.+?)\)/g, '(targets with PIC $1)'],
    [/ · (\d+) belum tercapai$/, ' · $1 not yet achieved'],
    [/\(target baru; (\d+) open activities ikut pindah\)/, '(a new target; $1 open activities move with it)'],
    [/^((?:No targets|No target)[^.]*?),? dan /, (m, a) => a + (a.includes(',') ? ', and ' : ' and ')],
  ];
  const tx1 = (s) => {
    const lead = s.match(/^\s*/)[0],
      trail = s.match(/\s*$/)[0],
      t = s.trim();
    if (!t || t[0] === '#' || DATA.has(t) || !/[A-Za-z]/.test(t)) return s;
    if (Object.prototype.hasOwnProperty.call(EX, t)) return lead + EX[t] + trail;
    let o = t;
    for (const L of [PH0, PH, PH2]) for (const [a, b] of L) o = o.replace(a, b);
    return lead + o + trail;
  };
  const tx = (s) => String(s).split('\n').map(tx1).join('\n');
  window.tr = tx;
  const ATTR = ['placeholder', 'title', 'aria-label', 'data-l'];
  function walk(n) {
    if (!n) return;
    if (n.nodeType === 3) {
      const p = n.parentNode;
      if (p && /^(SCRIPT|STYLE|TEXTAREA|NOSCRIPT)$/.test(p.nodeName)) return;
      if (n.__tr === n.nodeValue) return;
      const DN = {
        Minggu: 'Sunday',
        Senin: 'Monday',
        Selasa: 'Tuesday',
        Rabu: 'Wednesday',
        Kamis: 'Thursday',
        Jumat: 'Friday',
        Sabtu: 'Saturday',
      };
      const v =
        (p &&
          p.parentNode &&
          p.parentNode.classList &&
          p.parentNode.classList.contains('wkh') &&
          DN[n.nodeValue.trim()]) ||
        tx(n.nodeValue);
      if (v !== n.nodeValue) n.nodeValue = v;
      n.__tr = n.nodeValue;
      return;
    }
    if (n.nodeType !== 1 && n.nodeType !== 11) return;
    if (n.nodeType === 1) {
      if (/^(SCRIPT|STYLE)$/.test(n.nodeName)) return;
      for (const a of ATTR) {
        const v = n.getAttribute && n.getAttribute(a);
        if (v) {
          const w = tx(v);
          if (w !== v) n.setAttribute(a, w);
        }
      }
      if (n.nodeName === 'TEXTAREA') return;
      if (n.nodeName === 'INPUT' && /^(button|submit)$/.test(n.type) && n.value) n.value = tx(n.value);
    }
    for (const c of n.childNodes) walk(c);
  }
  window.i18nWalk = walk;
  document.documentElement.lang = 'en';
  const start = () => {
    walk(document.body);
    if (document.title) document.title = tx(document.title);
    new MutationObserver((ms) => {
      for (const m of ms) {
        if (m.type === 'characterData') walk(m.target);
        else m.addedNodes.forEach(walk);
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  };
  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start);
})();
