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
    // ---- tab Tugas (penyederhanaan 01/12/2026) ----
    'Cari kode, judul, catatan…': 'Search code, title, notes…',
    'Semua program': 'All programs',
    'Saring program': 'Filter program',
    'Saring anggota': 'Filter member',
    'Prioritas saja': 'Priority only',
    'Dari': 'From',
    'Sampai': 'To',
    'Minggu ini': 'This week',
    'Bulan ini': 'This month',
    '3 bulan': '3 months',
    'Rentang cepat': 'Quick range',
    'Klik kartu untuk membuka form Ubah tugas.': 'Click a card to open the Edit task form.',
    'Selesai 14 hari terakhir': 'Done in the last 14 days',
    'Buka link di tab baru': 'Open link in a new tab',
    'Ubah kendala': 'Edit blocker',
    'Tandai kendala': 'Flag a blocker',
    'Sudah oke': 'Approved',
    'Belum oke': 'Not yet OK',
    '✓ Sudah oke': '✓ Approved',
    '↩ Belum oke': '↩ Not yet OK',
    'Tidak bisa': 'Could not be done',
    'Tidak bisa diselesaikan': 'Could not be completed',
    'Kolom': 'Column',
    'Deadline': 'Deadline',
    'Apa yang dikerjakan?': 'What needs to be done?',
    'mis. Normalisasi harga kontrak ke Rp/ton franco PLTU':
      'e.g. Normalise contract prices to Rp/ton delivered to the power plant',
    'Program ditebak dari judul. Ganti bila kurang tepat.':
      'Program guessed from the title. Change it if it is not right.',
    'PIC terkunci.': 'PIC is locked.',
    'Tugas yang Anda buat menjadi tugas Anda sendiri. Penugasan ke anggota lain dilakukan Manager atau VP.':
      'Tasks you create are assigned to you. Only the Manager or VP assigns tasks to other members.',
    'Jadikan deadline ini sebagai deadline awal baru (rebaseline)':
      'Make this deadline the new original deadline (rebaseline)',
    '◆ Milestone (diatur Manager)': '◆ Milestone (set by the Manager)',
    'Catatan (opsional)': 'Notes (optional)',
    'Link file (opsional)': 'File link (optional)',
    '↗ Buka link file': '↗ Open file link',
    '↗ Link hasil': '↗ Result link',
    'Ubah / teratasi': 'Edit / resolved',
    '🚩 Kendala': '🚩 Blocker',
    'Tutup tugas': 'Close task',
    'Menunggu review Manager': 'Awaiting Manager review',
    'Apa kendalanya dan butuh bantuan siapa?': 'What is the blocker and whose help is needed?',
    'Kendala teratasi': 'Blocker resolved',
    'Kendala teratasi.': 'Blocker resolved.',
    'Kendala wajib diisi.': 'The blocker must be filled in.',
    'Kendala tersimpan 🚩': 'Blocker saved 🚩',
    'Hasil': 'Result',
    '(opsional)': '(optional)',
    '(wajib: alasan tidak bisa diselesaikan)': '(required: why it could not be completed)',
    'Hasil, kesimpulan, atau tindak lanjut': 'Result, conclusion, or follow-up',
    'Alasan tugas tidak bisa diselesaikan': 'Why the task could not be completed',
    'Tugas milik Manager langsung dianggap oke.': "The Manager's own tasks are approved right away.",
    'Setelah ditutup, tugas masuk Menunggu review dan dinilai Manager.':
      'Once closed, the task moves to Awaiting review and is assessed by the Manager.',
    'Catatan (alasan) wajib diisi bila tugas tidak bisa diselesaikan.':
      'A note (reason) is required when the task could not be completed.',
    'Tugas ditutup dan langsung oke.': 'Task closed and approved.',
    'Tugas ditutup. Menunggu review Manager.': 'Task closed. Awaiting Manager review.',
    'Review tugas': 'Task review',
    '(wajib bila dikembalikan)': '(required when sending back)',
    'Catatan review': 'Review note',
    'Catatan review wajib diisi bila tugas dikembalikan.': 'A review note is required when sending a task back.',
    'Oke = alasan diterima; belum oke = tugas dilanjutkan':
      'Approved = reason accepted; not yet OK = the task continues',
    'Apa yang perlu diperbaiki': 'What needs to be fixed',
    'Judul wajib diisi.': 'The title is required.',
    'Pilih program.': 'Choose a program.',
    'Pilih PIC.': 'Choose a PIC.',
    'Isi tanggal mulai dan deadline.': 'Fill in the start date and deadline.',
    'Deadline harus sama dengan atau setelah tanggal mulai.': 'The deadline must be on or after the start date.',
    'Link harus diawali https://': 'Links must start with https://',
    'Tampilkan yang sudah ditutup': 'Show closed tasks',
    '🚩 garis merah putus-putus: ada kendala': '🚩 dashed red line: has a blocker',
    'Bingkai merah: lewat deadline': 'Red frame: past deadline',
    'Garis tipis: deadline awal': 'Thin line: original deadline',
    'Geser batang untuk memindahkan jadwal, tarik ujung kiri atau kanan untuk mengubah tanggal mulai atau deadline (tercatat di riwayat). Klik batang untuk membuka rincian.':
      'Drag a bar to move the schedule; drag its left or right end to change the start date or deadline (recorded in the history). Click a bar to open the details.',
    'Cari kode, judul, catatan, PIC…': 'Search code, title, notes, PIC…',
    'Tugas ditutup': 'Closed tasks',
    'Milestone ditutup': 'Milestones closed',
    'Terlambat dari deadline awal': 'Late against the original deadline',
    'Tugas ditutup per minggu, 12 minggu terakhir. Tepat waktu = ditutup pada atau sebelum deadline awal.':
      'Tasks closed per week, last 12 weeks. On time = closed on or before the original deadline.',
    'Ditutup': 'Closed',
    'Direview oleh': 'Reviewed by',
    'Tidak ada tugas ditutup pada saringan ini.': 'No closed tasks match this filter.',
    'Tugas open tim': 'Open team tasks',
    'Tugas open per orang': 'Open tasks per person',
    'Tugas open': 'Open tasks',
    '★ Prioritas': '★ Priority',
    'Lewat deadline': 'Past deadline',
    'Lebih dari 7 tugas open': 'More than 7 open tasks',
    'Tugas ditutup dan sudah oke per minggu, 4 minggu terakhir': 'Tasks closed and approved per week, last 4 weeks',
    'Jumlah tugas open yang berjalan bersamaan per hari (tugas lewat deadline dihitung setiap hari sampai ditutup). Hijau 1–3, kuning 4–6, merah 7 atau lebih.':
      'Number of open tasks running at the same time per day (past-deadline tasks count every day until closed). Green 1–3, yellow 4–6, red 7 or more.',
    'Kolom Kanban diturunkan otomatis dari data: Belum dimulai, On progress, Menunggu review, Selesai (14 hari terakhir; sisanya di Riwayat). Pakai tombol di kartu untuk kendala dan menutup tugas.':
      'Kanban columns are derived from the data: Not started, In progress, Awaiting review, Done (last 14 days; the rest is in History). Use the card buttons to flag blockers and close tasks.',
    'Jadwal tugas dan milestone per program. Geser batang untuk mengubah mulai atau deadline.':
      'Task and milestone schedule per program. Drag a bar to change the start or deadline.',
    'Semua tugas yang sudah ditutup: Selesai dan Tidak bisa, yang sudah oke maupun yang menunggu review.':
      'All closed tasks: Done and Could not be done, both approved and awaiting review.',
    'Siapa memegang apa dan kapan beban menumpuk. Tim bekerja lintas portofolio.':
      'Who holds what and when the workload piles up. The team works across portfolios.',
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
    'Jejak siapa mengubah apa, tersimpan di server dan tidak bisa diubah atau dihapus pengguna. Ditampilkan 300 terakhir.':
      'Who changed what, stored on the server and cannot be edited or deleted by users. Showing the latest 300.',
    'Dashboard SPB': 'SPB Dashboard',
    'Prototipe': 'Prototype',
    'Menu utama': 'Main menu',
    'Sub-menu': 'Sub-menu',
    'Kotak masuk': 'Inbox',
    'Tugas': 'Tasks',
    'Agenda': 'Calendar',
    'Portofolio': 'Portfolio',
    'Pengaturan': 'Settings',
    'Program': 'Programs',
    'Arahan & catatan': 'Directives & notes',
    'Kanban': 'Kanban',
    'Daftar': 'List',
    'Tag': 'Tags',
    'Timeline': 'Timeline',
    'Riwayat': 'History',
    'Beban kerja': 'Workload',
    'Ringkasan eksekutif': 'Executive summary',
    'Portofolio & program': 'Portfolios & programs',
    'Pengguna': 'Users',
    'Aktivitas': 'Activity log',
    'Aturan & hak akses': 'Rules & access',
    'Persetujuan': 'Approvals',
    'Perlu tindakan': 'Action needed',
    'Notifikasi': 'Notifications',
    'Lanjutkan': 'Continue',
    'Lanjutkan →': 'Continue →',
    '+ Tambah tugas': '+ Add task',
    '+ Beri tugas': '+ Assign task',
    '+ Kirim pesan': '+ Send message',
    '+ Jadwal baru': '+ New event',
    '+ Beri arahan': '+ Add directive',
    '+ Tambah catatan': '+ Add note',
    '+ Tambah pengguna': '+ Add user',
    '+ Portofolio': '+ Portfolio',
    '+ Program': '+ Program',
    'Tambah tugas': 'Add task',
    'Beri tugas': 'Assign task',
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
    'Checklist': 'Checklist',
    'Kendala': 'Blocker',
    'Isu': 'Issues',
    'Isu & kendala': 'Issues & blockers',
    'Kesimpulan': 'Conclusion',
    'Inisiatif': 'Initiative',
    'Inisiatif sendiri': 'Self-initiated',
    'inisiatif sendiri': 'self-initiated',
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
    'Terkendala': 'Blocked',
    'Menunggu review': 'Awaiting review',
    'Selesai': 'Done',
    'Delay': 'Delayed',
    'At risk': 'At risk',
    'On track': 'On track',
    'Belum ada tugas': 'No tasks yet',
    'Status program': 'Program status',
    'Tautan penting': 'Key links',
    'Kelola tautan': 'Manage links',
    'Belum ada tautan.': 'No links yet.',
    'Kinerja saya': 'My performance',
    'Nilai minggu ini': "This week's score",
    'Skor kinerja 90 hari': '90-day performance score',
    'Inisiatif diterima': 'Initiatives accepted',
    '90 hari': '90 days',
    '/ 20': '/ 20',
    'data belum cukup': 'not enough data',
    'Yang sedang dikerjakan Manager': 'What the Manager is working on',
    'Agenda 7 hari ke depan': 'Next 7 days',
    'Tenggat 7 hari ke depan': 'Due in the next 7 days',
    'Pesan terkirim': 'Sent messages',
    'Belum ada pesan terkirim.': 'No messages sent yet.',
    'Tidak ada agenda.': 'No events.',
    'Tidak ada tenggat minggu ini.': 'Nothing due this week.',
    'Tidak ada tugas aktif.': 'No active tasks.',
    'Cukup ingat 3 hal ini': 'Just remember these 3 things',
    'Mengerti': 'Got it',
    'Tiga aturan emas': 'Three golden rules',
    'Satu tugas, satu PIC, satu tenggat': 'One task, one PIC, one due date',
    'Tenggat paling lama seminggu. Pekerjaan yang lebih panjang dipecah per minggu.':
      'Due dates are at most one week out. Longer work is split into weekly tasks.',
    'Ada kendala? Tandai Terkendala dan tulis sebabnya': 'Blocked? Mark it Blocked and say why',
    'Tulis juga apa yang dibutuhkan dan dari siapa, supaya bisa dibantu.':
      'Also note what support you need and from whom, so others can help.',
    'Selesai? Lampirkan hasilnya': 'Done? Attach the deliverable',
    'Nomor surat, nama dokumen, atau tautan. Reviewer menerima atau mengembalikan dengan komentar.':
      'Letter number, document name, or link. The reviewer accepts it or returns it with comments.',
    'Aturan lain (toleransi tenggat, persetujuan, eskalasi) dijalankan sistem dan muncul di Kotak masuk saat diperlukan.':
      'All other rules (due-date grace period, approvals, escalation) are enforced by the system and appear in your Inbox when needed.',
    'Hanya tiga ini yang perlu diingat tim. Aturan lain dijalankan sistem dan muncul di Kotak masuk saat diperlukan.':
      'These three are all the team needs to remember. Other rules are enforced by the system and appear in the Inbox when needed.',
    'Keputusan yang menunggu Anda.': 'Decisions waiting for you.',
    'Tugas, arahan, dan pesan yang perlu ditindaklanjuti.': 'Tasks, directives and messages that need follow-up.',
    'Ringkasan kabar hari ini: tugas selesai, keputusan, balasan, pengingat jadwal, dan tenggat dekat. Tidak perlu ditindaklanjuti satu per satu.':
      "Today's digest: completed tasks, decisions, replies, event reminders and upcoming due dates. No need to act on each one.",
    'Hal yang perlu Anda tangani, urut dari yang paling mendesak.': 'What needs your attention, most urgent first.',
    'Jadwal': 'Schedule',
    'Ruangan': 'Room',
    'Konsumsi': 'Catering',
    'Catatan konsumsi': 'Catering notes',
    'Tempat': 'Venue',
    'Ruangan & konsumsi': 'Room & catering',
    'Diserahkan': 'Submitted',
    'Durasi': 'Duration',
    'Dibutuhkan': 'Needed',
    'Sejak': 'Since',
    'Perpanjangan terpakai': 'Extensions used',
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
    'Dibatalkan': 'Cancelled',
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
    'Centang konfirmasi konsumsi, atau pilih Tidak tersedia bila konsumsi tidak bisa disediakan.':
      'Tick the catering confirmation, or choose Not available if catering cannot be provided.',
    'Tidak ada persetujuan yang menunggu.': 'No pending approvals.',
    'Tidak ada yang perlu ditindaklanjuti.': 'Nothing needs follow-up.',
    'Belum ada notifikasi baru.': 'No new notifications.',
    'Tandai semua sudah dilihat': 'Mark all as seen',
    'Semua beres': 'All clear',
    'Buka tugas': 'Open task',
    'Buka timeline': 'Open timeline',
    'Tunda sampai besok': 'Snooze until tomorrow',
    'Kembalikan': 'Restore',
    'Tandai sudah dibaca': 'Mark as read',
    'Lihat percakapan': 'View conversation',
    'Lihat agenda': 'View event',
    'Lihat tugas': 'View task',
    'Terima tugas': 'Accept task',
    'Terima hasil': 'Accept deliverable',
    'Kembalikan dengan komentar': 'Return with comments',
    'Jadikan tugas': 'Turn into task',
    'Tandai sudah ditindaklanjuti': 'Mark as followed up',
    'Proses': 'Process',
    'Tandai siap': 'Mark ready',
    'Tidak tersedia': 'Not available',
    'Siap': 'Ready',
    'Diajukan': 'Submitted',
    'Sedang diproses': 'In process',
    'Unduh laporan': 'Download report',
    'Review hasil': 'Deliverable review',
    'Permintaan perpanjangan': 'Extension request',
    'Permintaan pengalihan PIC': 'PIC reassignment request',
    'Permintaan pembatalan tugas': 'Task cancellation request',
    'Diterima otomatis': 'Auto-accepted',
    'Tugas selesai': 'Task completed',
    'Hasil diterima': 'Deliverable accepted',
    'Tugas dibatalkan': 'Task cancelled',
    'Judul tugas diubah': 'Task title changed',
    'Milestone terlewat': 'Milestone missed',
    'Milestone mendekat': 'Milestone approaching',
    'Tenggat dekat': 'Due soon',
    'Seharusnya sudah mulai': 'Should have started',
    'Kesempatan perpanjangan habis': 'No extensions left',
    'Lewat toleransi · dieskalasi ke Manager': 'Past grace period · escalated to Manager',
    'Pengingat agenda': 'Event reminder',
    'Balasan pesan': 'Message replies',
    'Laporan mingguan siap': 'Weekly report ready',
    'Hasil Anda diterima': 'Your deliverables accepted',
    'Keputusan durasi': 'Duration decisions',
    'Keputusan atas permintaan Anda': 'Decisions on your requests',
    'Ruangan & konsumsi': 'Room & catering',
    'Tenggat 3 hari ke depan': 'Due in the next 3 days',
    'Tugas dari Anda selesai': 'Tasks you assigned are done',
    'Diterima otomatis · bisa dikembalikan sampai 2 hari kerja':
      'Auto-accepted · can be returned within 2 working days',
    'Rincian lainnya': 'More details',
    'Apa yang dikerjakan?': 'What needs to be done?',
    'Judul tugas': 'Task title',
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
    '(wajib bila Terkendala; isi juga bila lewat tenggat)': '(required when Blocked; also fill in when past due)',
    'Dukungan yang dibutuhkan, dari siapa': 'Support needed, and from whom',
    'Alasan perpanjangan untuk Manager': 'Reason for extension (for the Manager)',
    'Mulai': 'Start',
    'Dependensi: menunggu tugas lain selesai (opsional)': 'Dependency: waiting for another task (optional)',
    'Tidak ada': 'None',
    'Terkait (mitra, PLTU, nomor TOR/kontrak)': 'Related (partner, power plant, TOR/contract no.)',
    'Tambah item checklist, lalu Enter': 'Add a checklist item, then press Enter',
    'Belum ada item checklist.': 'No checklist items yet.',
    'Checklist baru': 'New checklist item',
    'Jadikan tenggat ini sebagai tenggat awal baru (rebaseline)': 'Make this the new baseline due date (rebaseline)',
    'Riwayat review dan komentar': 'Review history and comments',
    'Batalkan tugas': 'Cancel task',
    'Ajukan pembatalan ke Manager': 'Request cancellation from Manager',
    'Ajukan pengalihan PIC ke Manager': 'Request PIC reassignment from Manager',
    'PIC ditetapkan saat tugas dibuat.': 'PIC was set when the task was created.',
    'Milestone diatur Manager.': 'Milestones are managed by the Manager.',
    'Tandai selesai…': 'Mark done…',
    'Terkendala…': 'Blocked…',
    'Tag (opsional, diisi otomatis)': 'Tags (optional, auto-filled)',
    'Jadikan juga tugas untuk setiap penerima': 'Also create a task for each recipient',
    'Semua tim': 'Whole team',
    'Kirim pesan ke tim': 'Send message to team',
    'Kanban': 'Kanban',
    'Tugas saya': 'My tasks',
    'Sembunyikan selesai': 'Hide done',
    'Semua anggota': 'All members',
    'Saring PIC': 'Filter by PIC',
    'Cari tugas': 'Search tasks',
    'Tag populer:': 'Popular tags:',
    'Tag mirip': 'Similar tags',
    'mirip': 'similar',
    'Skala waktu': 'Time scale',
    'Minggu': 'Week',
    'Bulan': 'Month',
    'Kuartal': 'Quarter',
    'Ke hari ini': 'Go to today',
    'Tampilkan selesai': 'Show done',
    'Ciutkan semua': 'Collapse all',
    'Bentangkan semua': 'Expand all',
    'Garis putus-putus: menunggu tugas lain': 'Dashed line: waiting on another task',
    'Bingkai merah: lewat tenggat': 'Red border: past due',
    'Garis tipis: tenggat awal (baseline)': 'Thin line: baseline due date',
    'Batang abu-abu di baris program: rentang jadwal dan % selesai':
      'Grey bar on program row: schedule span and % done',
    'Geser batang untuk memindahkan jadwal, tarik ujung kiri atau kanan untuk mengubah tanggal mulai atau tenggat. Klik batang untuk membuka rincian.':
      'Drag a bar to reschedule; drag its left or right edge to change the start or due date. Click a bar to open details.',
    'Cari riwayat': 'Search history',
    'Cari judul, hasil, #tag, mitra, PIC…': 'Search title, deliverable, #tag, partner, PIC…',
    'Cari kode, tugas, #tag, mitra…': 'Search code, task, #tag, partner…',
    '30 hari terakhir': 'Last 30 days',
    '3 bulan terakhir': 'Last 3 months',
    '12 bulan terakhir': 'Last 12 months',
    'Salin ringkasan': 'Copy summary',
    'Tugas selesai': 'Tasks done',
    'Tepat waktu': 'On time',
    'tepat waktu': 'on time',
    'Milestone tercapai': 'Milestones met',
    'Rata-rata per minggu': 'Average per week',
    '12 minggu terakhir': 'last 12 weeks',
    'Tren penyelesaian': 'Completion trend',
    'Terlambat dari tenggat awal': 'Late against baseline',
    'Dibatalkan': 'Cancelled',
    'Bukti:': 'Evidence:',
    'buka tautan': 'open link',
    'Tautan bukti belum diisi': 'Evidence link missing',
    'Kendala belum diisi': 'Blocker not filled in',
    'Kesimpulan belum diisi': 'Conclusion not filled in',
    'Tugas aktif tim': 'Team active tasks',
    'Rata-rata per orang': 'Average per person',
    'Tugas tanpa PIC': 'Tasks without a PIC',
    'Temuan': 'Findings',
    'Beban dan kinerja per orang': 'Workload and performance per person',
    'Tugas aktif per status': 'Active tasks by status',
    'Poin beban': 'Load points',
    'Sebaran portofolio': 'Portfolio spread',
    'Lewat tenggat': 'Past due',
    'Selesai 4 minggu': 'Done, last 4 weeks',
    'Peta beban 10 hari kerja ke depan': 'Load map, next 10 working days',
    'Cara menghitung skor kinerja tugas': 'How the task performance score is calculated',
    'Lebih dari 7 tugas berjalan': 'More than 7 tasks in progress',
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
    'Semua agenda tim tampil di sini. Agenda yang Anda ikuti ditandai garis kuning. Klik agenda untuk melihat rincian, siapa yang hadir, serta status ruangan dan konsumsi.':
      'All team events appear here. Events you attend have a yellow marker. Click an event to see details, who attends, and room and catering status.',
    'Kalender tim per minggu atau per bulan, pengingat otomatis, serta permintaan ruangan dan konsumsi ke admin.':
      'Team calendar by week or month, automatic reminders, and room and catering requests to the admin.',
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
    'Gambaran portofolio untuk VP dan Direksi: kesehatan program, milestone, dan hal yang perlu perhatian atau keputusan.':
      'Portfolio overview for the VP and Board: program status, milestones, and items needing attention or decisions.',
    'Perlu perhatian atau keputusan': 'Needs attention or a decision',
    'Program delay': 'Programs delayed',
    'Program on track': 'Programs on track',
    'Milestone jatuh tempo tercapai': 'Due milestones met',
    'Arahan belum ditindaklanjuti': 'Directives not yet followed up',
    'Capaian 30 hari terakhir': 'Achievements, last 30 days',
    'Milestone 90 hari ke depan': 'Milestones, next 90 days',
    'Penugasan dari Anda': 'Tasks you assigned',
    'Tidak ada program delay atau at risk.': 'No programs delayed or at risk.',
    'Cara menghitung skor': 'How the score is calculated',
    '5 minggu terakhir': 'Last 5 weeks',
    'Belum ada milestone terjadwal': 'No milestones scheduled',
    'Belum ada milestone jatuh tempo': 'No milestones due yet',
    'Belum ada tugas jatuh tempo': 'No tasks due yet',
    'Tidak ada tugas aktif': 'No active tasks',
    'menunggu prasyarat': 'waiting for prerequisite',
    'Ketepatan jadwal': 'Schedule adherence',
    'Pencapaian milestone': 'Milestone achievement',
    'Kelancaran': 'Flow',
    'Kelengkapan rencana': 'Plan completeness',
    'Skor kesehatan program (1–20)': 'Program health score (1–20)',
    'Arahan Direksi dan VP, hasil rakor, temuan audit. Centang bila sudah ditindaklanjuti, atau jadikan tugas agar ada PIC, tanggal, dan muncul di timeline.':
      'Directives from the Board and VP, meeting outcomes, audit findings. Tick when followed up, or turn into a task so it gets a PIC, a date, and appears on the timeline.',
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
    'Tautan ini muncul sebagai petunjuk setiap kali anggota menandai tugas Selesai.':
      'This link appears as a hint whenever a member marks a task Done.',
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
    'Mengeksekusi tugas di portofolio mana pun': 'Executes tasks in any portfolio',
    'Hanya melihat': 'View only',
    'Memberi arahan dan tugas langsung ke tim (memilih PIC dan tenggat).':
      'Gives directives and assigns tasks directly to the team (choosing PIC and due date).',
    'Memantau Ringkasan eksekutif dan memutuskan isu yang dibawa Manager.':
      'Monitors the Executive summary and decides on issues raised by the Manager.',
    'Tidak mengubah tugas yang dibuat orang lain.': 'Does not edit tasks created by others.',
    'Memberi tugas, mengalihkan PIC, menetapkan milestone, dan rebaseline.':
      'Assigns tasks, reassigns PICs, sets milestones, and rebaselines.',
    'Menangani eskalasi dan memimpin rakor dengan Bahan rakor.':
      'Handles escalations and runs the weekly meeting using the Meeting brief.',
    'Mengelola pengguna, grup, dan program.': 'Manages users, portfolios and programs.',
    'Satu-satunya yang menyetujui pengecualian aturan.': 'The only person who approves exceptions to the rules.',
    'Membuat tugasnya sendiri secara terbuka: tugas Manager terlihat tim di papan dan Kotak masuk, dan laporan mingguannya bisa diunduh tim.':
      "Creates own tasks openly: the Manager's tasks are visible to the team on the board and Inbox, and the team can download the Manager's weekly report.",
    'Mencatat arahan VP atau Direksi dan butir rakor ke Arahan & catatan, untuk dijadikan tugas oleh Manager.':
      'Records VP or Board directives and meeting points in Directives & notes, for the Manager to turn into tasks.',
    'Mengelola agenda serta memproses permintaan ruangan dan konsumsi (Proses, Siap, Tidak tersedia).':
      'Manages the calendar and processes room and catering requests (In process, Ready, Not available).',
    'Mengerjakan tugas administrasi yang diberikan Manager atau VP: persuratan, persekot, manajemen risiko, notulen, pelaporan.':
      'Handles administrative tasks assigned by the Manager or VP: correspondence, cash advances, risk management, minutes, reporting.',
    'Mengunduh laporan mingguan semua orang dan tim untuk VP.':
      'Downloads weekly reports for everyone and the team for the VP.',
    'Membantu akun pengguna (buat akun, reset password).': 'Supports user accounts (create accounts, reset passwords).',
    'Tidak menambah atau memberi tugas. Kebutuhan tugas baru dicatat sebagai arahan, lalu Manager menjadikannya tugas.':
      'Does not create or assign tasks. New work is recorded as a directive, and the Manager turns it into a task.',
    'Memperbarui status minimal setiap Jumat; menandai Terkendala beserta sebab dan kebutuhannya.':
      'Updates status at least every Friday; marks tasks Blocked with the cause and support needed.',
    'Menyerahkan hasil dan kesimpulan beserta tautan file di folder BUSDEV BIO saat selesai.':
      'Submits the deliverable and conclusion with a link to the file in the BUSDEV BIO folder when done.',
    'Mengajukan ke Manager bila perlu: perpanjangan di luar toleransi, pengalihan PIC, atau pembatalan.':
      'Requests from the Manager when needed: extensions beyond the grace period, PIC reassignment, or cancellation.',
    'Tidak memberi tugas ke rekan. Butuh bantuan rekan: tulis di kolom "dukungan yang dibutuhkan".':
      'Does not assign tasks to peers. Need a colleague\'s help? Write it in "support needed".',
    'Melihat Ringkasan eksekutif, kartu program, timeline, dan riwayat.':
      'Views the Executive summary, program cards, timeline and history.',
    'Tidak bisa mengubah apa pun.': 'Cannot change anything.',
    'Membuat tugas untuk diri sendiri': 'Create own tasks',
    'Memberi tugas ke orang lain (memilih PIC)': 'Assign tasks to others (choose PIC)',
    'Mengubah judul tugas berjalan': 'Change title of an ongoing task',
    'Mengubah PIC atau program tugas berjalan': 'Change PIC or program of an ongoing task',
    'Memperbarui status, hasil, dan checklist': 'Update status, deliverable and checklist',
    'Memperpanjang tenggat': 'Extend due date',
    'Membatalkan tugas (tidak ada hapus)': 'Cancel tasks (no deletion)',
    'Mereview dan menerima hasil': 'Review and accept deliverables',
    'Menyetujui pengecualian aturan': 'Approve rule exceptions',
    'Milestone dan rebaseline': 'Milestones and rebaseline',
    'Mencatat arahan': 'Record directives',
    'Mengirim pesan ke tim': 'Send messages to the team',
    'Agenda dan permintaan ruangan/konsumsi': 'Calendar and room/catering requests',
    'Melihat skor kinerja tugas': 'See task performance scores',
    'Mengunduh laporan mingguan (PDF)': 'Download weekly reports (PDF)',
    'Mengelola pengguna dan grup': 'Manage users and portfolios',
    'Semua tugas': 'All tasks',
    'Tugas yang ia berikan': 'Tasks they assigned',
    'Tugasnya sendiri': 'Own tasks',
    'Ajukan ke Manager': 'Request from Manager',
    'Tugas buatannya; selebihnya ajukan': 'Own tasks; request others',
    'Tugasnya; tercatat dan pemberi tugas diberi tahu': 'Own tasks; logged and the assigner is notified',
    'Membuat dan memproses': 'Create and process',
    'Miliknya': 'Own only',
    'Miliknya dan milik Manager': "Own and the Manager's",
    'Semua orang dan tim': 'Everyone and team',
    'Hasil inisiatif rutin yang tepat waktu': 'Deliverables of routine initiatives submitted on time',
    'Diterima otomatis; Manager bisa mengembalikan': 'Auto-accepted; the Manager can return it',
    'Hasil tugas dari VP/Manager, milestone, prioritas tinggi, atau terlambat':
      'Deliverables of tasks from VP/Manager, milestones, high priority, or late',
    'Pemberi tugas (VP atau Manager); selebihnya Manager': 'The assigner (VP or Manager); otherwise the Manager',
    'Durasi tugas lebih dari 7 hari': 'Task duration over 7 days',
    'Sebelum tugas dimulai': 'Before the task starts',
    'Sebelum tenggat lewat': 'Before the due date passes',
    'Pengalihan PIC': 'PIC reassignment',
    'Manager (VP langsung untuk tugas yang ia berikan)': 'Manager (the VP directly for tasks they assigned)',
    'Secepatnya': 'As soon as possible',
    'Pembatalan tugas dari orang lain': 'Cancelling a task assigned by someone else',
    'Arahan VP, Direksi, atau rakor': 'VP, Board or meeting directives',
    'Manager menjadikannya tugas': 'The Manager turns it into a task',
    'Otomatis dieskalasi ke Manager': 'Automatically escalated to the Manager',
    'Otomatis': 'Automatic',
    'Ruangan dan konsumsi': 'Room and catering',
    'Sebelum hari H': 'Before the day',
    'Matriks progres minggu ini': "This week's progress matrix",
    'Matriks progres tim': 'Team progress matrix',
    'Ringkasan tim': 'Team summary',
    'Selesai minggu ini & kesimpulan': 'Completed this week & conclusions',
    'Rencana kerja minggu depan': "Next week's work plan",
    'Inisiatif tim minggu ini': 'Team initiatives this week',
    'Diberikan Manager/VP': 'Assigned by Manager/VP',
    'Tugas & kondisi': 'Task & condition',
    'Dukungan dibutuhkan': 'Support needed',
    'Ketepatan selesai': 'On-time completion',
    'Poin selesai minggu ini': 'Points completed this week',
    'Tidak ada isu minggu ini.': 'No issues this week.',
    'Belum ada tugas selesai minggu ini.': 'No tasks completed this week.',
    'Belum ada tugas terjadwal minggu depan.': 'No tasks scheduled for next week.',
    'Belum ada tugas inisiatif sendiri minggu ini.': 'No self-initiated tasks this week.',
    'Tidak ada aktivitas tugas minggu ini.': 'No task activity this week.',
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
    'Terkendala, perlu dukungan': 'Blocked, needs support',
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
    'Jadwal tugas dan milestone per program.': 'Task and milestone schedule per program.',
    'Arahan dan catatan tindak lanjut per grup.': 'Directives and follow-up notes per portfolio.',
    'Siapa memegang apa, kapan beban menumpuk, dan skor kinerja tugas. Tim bekerja lintas portofolio.':
      'Who holds what, when workload peaks, and task performance scores. The team works across portfolios.',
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
    'Kembalikan semua akun, portofolio, dan tugas ke kondisi awal peragaan. Semua perubahan di browser ini akan hilang.':
      'Restore all accounts, portfolios and tasks to the demo starting state. All changes in this browser will be lost.',
    'Jejak siapa mengubah apa. Pada versi produksi, jejak ini disimpan di server dan tidak bisa dihapus pengguna.':
      'Who changed what. In production this log is stored on the server and cannot be deleted by users.',
    'Catatan dan arahan': 'Notes and directives',
    'Centang': 'Tick',
    'Mode baca: Viewer': 'Read-only: Viewer',
    'Persetujuan durasi lebih dari 7 hari': 'Approval for duration over 7 days',
    'Menunggu persetujuan durasi dari Manager': 'Awaiting duration approval from the Manager',
    'Ajukan': 'Submit',
    'Ajukan pengalihan PIC': 'Request PIC reassignment',
    'Usulan PIC baru': 'Proposed new PIC',
    'Alasan': 'Reason',
    'Alasan pembatalan (wajib)': 'Reason for cancellation (required)',
    'Ajukan pembatalan tugas': 'Request task cancellation',
    'Kembalikan untuk revisi': 'Return for revision',
    'Apa yang perlu diperbaiki': 'What needs fixing',
    'Tenggat revisi': 'Revision due date',
    'Terima semua yang tepat waktu': 'Accept all on-time',
    'Tag dikelompokkan otomatis menurut portofolio tempat tag itu paling sering dipakai. Klik tag untuk melihat tugasnya di papan.':
      'Tags are grouped automatically by the portfolio where each tag is used most. Click a tag to see its tasks on the board.',
    'Kemungkinan dua tag untuk hal yang sama. Gabungkan supaya pencarian tidak terpecah.':
      'Probably two tags for the same thing. Merge them so searches are not split.',
    'Struktur dua tingkat': 'Two-level structure',
    'Laporan progres mingguan': 'Weekly progress report',
    'Tren': 'Trend',
    'Hasil': 'Deliverable',
    'Bukti: tautan tersedia di dashboard': 'Evidence: link available in the dashboard',
    'Diberikan · tepat waktu': 'Assigned · on time',
    'Inisiatif sendiri · tepat waktu': 'Self-initiated · on time',
    'Skor ini indikator disiplin eksekusi tugas di dashboard,':
      'This score indicates task-execution discipline in the dashboard,',
    'bukan pengganti penilaian kinerja formal': 'not a replacement for formal performance appraisal',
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
    'Program owner (penanggung jawab)': 'Program owner',
    '. Ia tidak menangkap kualitas pekerjaan yang tidak tercatat sebagai tugas.':
      '. It does not capture the quality of work that is not recorded as a task.',
    ': T semua tenggat minggu itu tepat waktu, S sebagian, M semua meleset, – tidak ada tenggat.':
      ': T = everything due that week on time, S = some, M = all missed, – = nothing due.',
    ': hasil diserahkan pada atau sebelum tenggat awal bernilai penuh, telat sampai 3 hari bernilai setengah, lebih dari itu nol. Tugas yang lewat tenggat dan belum diserahkan ikut dihitung.':
      ': deliverables submitted on or before the baseline count in full, up to 3 days late count half, later counts zero. Past-due tasks not yet submitted are included.',
    ': hasil yang diterima reviewer tanpa revisi bernilai penuh, satu kali revisi setengah, dua kali atau lebih nol.':
      ': accepted without revision counts in full, one revision counts half, two or more count zero.',
    ': porsi milestone jatuh tempo yang tercapai.': ': share of due milestones that were met.',
    ': porsi tugas aktif yang punya PIC, tanggal mulai, dan tenggat.':
      ': share of active tasks that have a PIC, start date and due date.',
    ': porsi tugas aktif yang tidak lewat toleransi, tidak telat mulai, dan sudah diterima paling lambat 1 hari kerja setelah ditugaskan.':
      ': share of active tasks that are not past the grace period, not late to start, and were accepted within 1 working day of assignment.',
    ': porsi tugas aktif yang tidak terkendala dan tidak menunggu tugas lain.':
      ': share of active tasks that are not blocked and not waiting on another task.',
    ': porsi tugas bertenggat 14 hari ke depan yang berjalan normal.':
      ': share of tasks due in the next 14 days that are on course.',
    ': porsi tugas yang sudah jatuh tempo dan selesai pada atau sebelum tenggat.':
      ': share of due tasks completed on or before the due date.',
    ': review hasil yang masuk paling lambat 1 hari kerja.': ': review incoming deliverables within 1 working day.',
    'Anda hanya bisa melihat tugas ini. Yang bisa mengubah: PIC, pembuat, pemberi tugas, atau Manager.':
      'You can only view this task. It can be edited by the PIC, its creator, the assigner, or the Manager.',
    'Anggota contoh · Anggota tim': 'Sample member · Team member',
    'Grup · program · tugas': 'Portfolio · program · task',
    'Hak akses dan aturan main': 'Access rights and rules',
    'Jika tidak berpindah otomatis,': 'If you are not redirected automatically,',
    'klik di sini': 'click here',
    'Kartu setiap program. Skor 1–20 dihitung otomatis dari tenggat dan milestone, bukan dari jumlah centang.':
      'One card per program. The 1–20 score is calculated from due dates and milestones, not from how many items are ticked.',
    'Manager, Admin & Sekretaris, dan VP melihat skor dan laporan mingguan semua orang; anggota tim hanya miliknya sendiri.':
      "The Manager, Admin & Secretary and VP see everyone's scores and weekly reports; team members see only their own.",
    'PIC, status, tanggal mulai dan tenggat, dependensi, progres checklist':
      'PIC, status, start and due dates, dependencies, checklist progress',
    'Pesan Kotak masuk': 'Inbox messages',
    'Pesan konsumsi': 'Request catering',
    'Pesan ruangan': 'Request a room',
    'Pilih grup atau program': 'Choose a portfolio or program',
    'Semua (sesuai role)': 'All (by role)',
    'Semua tugas dalam tampilan Kanban atau daftar. Seret kartu, atau pakai tombol di kartu, untuk mengubah status. Kolom Selesai berisi 14 hari terakhir; sisanya di Riwayat.':
      'All tasks as a Kanban board or list. Drag a card, or use the buttons on it, to change status. The Done column shows the last 14 days; the rest is in History.',
    'Setiap porsi diubah ke skala 1–20 (1 = 0%, 20 = 100%). Skor program adalah rata-rata atribut yang punya data. Jumlah tugas yang dicentang tidak dihitung, sehingga memecah pekerjaan menjadi tugas kecil tidak menaikkan skor.':
      "Each share is converted to a 1–20 scale (1 = 0%, 20 = 100%). A program's score is the average of the attributes that have data. The number of ticked tasks is not counted, so splitting work into small tasks does not raise the score.",
    'Skor 1–20 per orang dari tugas yang ia pegang sebagai PIC dalam':
      'A 1–20 score per person from the tasks they held as PIC in the',
    'Skor baru muncul bila ada minimal 3 tugas yang dinilai. Perpanjangan tenggat tidak menaikkan skor karena yang dipakai tenggat awal. Memecah pekerjaan menjadi tugas kecil juga tidak menaikkan skor, karena yang dinilai porsi, bukan jumlah.':
      'A score appears once at least 3 tasks can be assessed. Extending a due date does not raise the score because the baseline is used. Splitting work into small tasks does not raise it either, because shares are assessed, not counts.',
    'Struktur dua tingkat bernomor seperti WBS: portofolio (1, 2) berisi program (1.1, 1.2, …). Setiap tugas berada di satu program dan mendapat kode otomatis, misalnya 1.2-3. Status program (RAG) dihitung otomatis:':
      'A numbered two-level structure like a WBS: portfolios (1, 2) contain programs (1.1, 1.2, …). Each task belongs to one program and gets an automatic code, e.g. 1.2-3. Program status (RAG) is calculated automatically:',
    'Tugas yang Anda buat menjadi tugas Anda sendiri. Penugasan ke anggota lain dilakukan Manager atau VP; minta bantuan rekan lewat kolom "dukungan yang dibutuhkan" saat menandai Terkendala.':
      'Tasks you create are assigned to you. Assigning work to others is done by the Manager or VP; ask colleagues for help in "support needed" when marking a task Blocked.',
    'Tugas, milestone, dan timeline': 'Tasks, milestones and timeline',
    'atau': 'or',
    'bcrypt atau Argon2 di server; sesi cookie HttpOnly + Secure.':
      'bcrypt or Argon2 on the server; HttpOnly + Secure session cookies.',
    'bila ada milestone lewat tenggat atau target terlewati,': 'when a milestone is past due or a target is missed,',
    'bila ada tugas lewat tenggat atau terkendala, selebihnya': 'when a task is past due or blocked, otherwise',
    'dihitung di server dari data, sehingga sama untuk semua perangkat.':
      'calculated on the server from the data, so it is the same on every device.',
    'masih memakai password sementara dari Super Admin. Buat password baru sebelum membuka dashboard.':
      'is still using a temporary password from the Super Admin. Create a new password before opening the dashboard.',
    'mis. Nota dinas 123/2026 terkirim ke PLN Group. Target 2027 disepakati; tiga PLTU perlu tambahan pasokan, lanjut ke TOR.':
      'e.g. Memo 123/2026 sent to PLN Group. 2027 target agreed; three power plants need extra supply, next step is the TOR.',
    'program, tag, prioritas, tanggal mulai, milestone, dokumen, checklist':
      'program, tags, priority, start date, milestone, documents, checklist',
    'tidak masuk ke skor, supaya orang tidak terdorong memecah pekerjaan menjadi banyak tugas kecil. Yang ditampilkan: jumlah tugas buatan sendiri dan berapa yang selesai serta diterima reviewer dalam 90 hari.':
      'is not part of the score, so people are not tempted to split work into many small tasks. Shown instead: the number of self-created tasks and how many were done and accepted by the reviewer in 90 days.',
  };
  // ---- frasa di dalam kalimat (urut dari yang paling panjang) ----
  const PH = [
    [/^Tersimpan (\S+) · sama untuk semua pengguna\.$/, 'Saved $1 · the same for everyone.'],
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
      /Sisa toleransi (\d+) hari, setelah itu otomatis dieskalasi ke Manager\./g,
      '$1 days of grace left, then automatically escalated to the Manager.',
    ],
    [
      /telat (\d+) hari dari tenggat (\S+) dan sudah dieskalasi ke Manager/g,
      '$1 days late against due date $2 and escalated to the Manager',
    ],
    [
      /telat (\d+) hari dari tenggat (\S+), melewati toleransi (\d+) hari/g,
      '$1 days late against due date $2, beyond the $3-day grace period',
    ],
    [/ terkendala sejak (\S+) dan sudah lewat tenggat (\S+)\./g, ' blocked since $1 and past due date $2.'],
    [/ terkendala sejak (\S+)/g, ' blocked since $1'],
    [/Terkendala sejak (\S+)/g, 'Blocked since $1'],
    [/ lewat tenggat (\S+)\. /g, ' past due date $1. '],
    [/ bertenggat (\S+), (\d+) hari lagi\./g, ' due $1, in $2 days.'],
    [/ bertenggat (\S+), hari ini\./g, ' due $1, today.'],
    [/ seharusnya tercapai (\S+), sudah lewat (\d+) hari\./g, ' was due $1, now $2 days overdue.'],
    [/ dijadwalkan mulai (\S+) tapi statusnya masih belum mulai\./g, ' was scheduled to start $1 but has not started.'],
    [/ selesai tepat waktu dan diterima otomatis\./g, ' was completed on time and auto-accepted.'],
    [/ diselesaikan (.+?) pada (\S+)\. Hasil:/g, ' completed by $1 on $2. Deliverable:'],
    [/ diterima oleh (.+)\.$/g, ' accepted by $1.'],
    [
      /(.+?) meminta tenggat (.+?) digeser dari (\S+) ke (\S+) \(\+(\d+) hari; perpanjangan terpakai (\d+)\/(\d+)\)\. Alasan:/g,
      '$1 asks to move the due date of $2 from $3 to $4 (+$5 days; extensions used $6/$7). Reason:',
    ],
    [
      /(.+?) menyerahkan (.+?) \(tenggat (\S+), tepat waktu\)\. Hasil:/g,
      '$1 submitted $2 (due $3, on time). Deliverable:',
    ],
    [
      /(.+?) menyerahkan (.+?) \(tenggat (\S+), diserahkan terlambat\)\. Hasil:/g,
      '$1 submitted $2 (due $3, submitted late). Deliverable:',
    ],
    [/(.+?) membuat (.+?) dengan durasi (\d+) hari/g, '$1 created $2 with a duration of $3 days'],
    [
      /(.+?) mengusulkan (.+?) dialihkan dari (.+?) ke (.+?)\. Alasan:/g,
      '$1 proposes reassigning $2 from $3 to $4. Reason:',
    ],
    [/(.+?) mengajukan pembatalan (.+?) \(PIC (.+?)\)\. Alasan:/g, '$1 requests cancelling $2 (PIC $3). Reason:'],
    [/(.+?) mengubah judul (\S+) dari /g, '$1 changed the title of $2 from '],
    [/" menjadi "/g, '" to "'],
    [/ dibatalkan (.+?)\. Alasan:/g, ' cancelled by $1. Reason:'],
    [/Perpanjangan terpakai (\d+)\/(\d+)/g, 'Extensions used $1/$2'],
    [/perpanjangan terpakai (\d+)\/(\d+)/g, 'extensions used $1/$2'],
    [/Masa toleransi · hari ke-(\d+) dari (\d+)/g, 'Grace period · day $1 of $2'],
    [/Masa toleransi hari ke-(\d+) dari (\d+)/g, 'Grace period day $1 of $2'],
    [/Lewat toleransi (\d+) hari · dieskalasi ke Manager/g, 'Past the $1-day grace period · escalated to Manager'],
    [/Eskalasi · telat (\d+) hari/g, 'Escalation · $1 days late'],
    [/Eskalasi · terkendala (\d+) hari kerja/g, 'Escalation · blocked $1 working days'],
    [/Review lewat batas (\d+) hari kerja · (\d+) hari/g, 'Review overdue (limit $1 working day) · $2 days'],
    [/Review tertunda di /g, 'Review pending with '],
    [/Arahan belum jadi tugas · (\d+) hari kerja · /g, 'Directive not yet a task · $1 working days · '],
    [/Bergeser \+(\d+) hari dari tenggat awal (\S+)/g, 'Moved +$1 days from baseline $2'],
    [/bergeser \+(\d+) hari/g, 'moved +$1 days'],
    [/Lewat tenggat (\d+) hari, sudah dieskalasi ke Manager\./g, '$1 days past due, already escalated to the Manager.'],
    [
      /Lewat tenggat (\d+) hari \(toleransi (\d+) hari\)\. Geser tenggat atau tandai Terkendala bila ada kendala\./g,
      '$1 days past due (grace period $2 days). Move the due date, or mark it Blocked if something is in the way.',
    ],
    [
      /Durasi (\d+) hari, lebih dari (\d+) hari: tugas tersimpan dan dikirim ke Manager untuk persetujuan\./g,
      'Duration $1 days, more than $2: the task is saved and sent to the Manager for approval.',
    ],
    [
      /Perpanjangan ke-(\d+) dari (\d+) \(maks\. (\d+) hari\)\. Tenggat awal tetap dipakai untuk skor\./g,
      'Extension $1 of $2 (max. $3 days). The baseline is still used for scoring.',
    ],
    [
      /Perpanjangan (\d+) hari perlu persetujuan Manager \(batas (\d+) hari per kali, (\d+) kali; terpakai (\d+)\)\./g,
      'An extension of $1 days needs Manager approval (limit $2 days each, $3 times; used $4).',
    ],
    [
      /Setelah disimpan, hasil dikirim ke (.+?) untuk review\. Tugas dihitung selesai setelah hasilnya diterima\. Inisiatif rutin yang diserahkan tepat waktu langsung diterima\./g,
      'After saving, the deliverable goes to $1 for review. The task counts as done once accepted. Routine initiatives submitted on time are accepted automatically.',
    ],
    [/Tenggat awal \(baseline\):/g, 'Baseline due date:'],
    [/(\d+) tugas di semua portofolio\./g, '$1 tasks across all portfolios.'],
    [/(\d+) tugas di /g, '$1 tasks in '],
    [
      /Seret kartu untuk mengubah status \(hanya tugas yang boleh Anda ubah\)\./g,
      'Drag cards to change status (only tasks you may edit).',
    ],
    [/Klik baris untuk membuka rincian\./g, 'Click a row to open details.'],
    [
      /(\d+) tugas selesai lebih dari (\d+) hari lalu · lihat Riwayat/g,
      '$1 tasks done more than $2 days ago · see History',
    ],
    [/(\d+) hasil diserahkan tepat waktu\./g, '$1 deliverables submitted on time.'],
    [/Terima semua yang tepat waktu \((\d+)\)/g, 'Accept all on-time ($1)'],
    [/Klik lagi untuk menerima (\d+) hasil/g, 'Click again to accept $1 deliverables'],
    [/(\d+) persetujuan/g, '$1 approvals'],
    [/(\d+) tindakan/g, '$1 actions'],
    [/(\d+) notifikasi/g, '$1 notifications'],
    [
      /(\d+) tugas aktif · (\d+) selesai 7 hari terakhir\. Aturan tenggat dan laporan yang sama berlaku untuk Manager\./g,
      '$1 active tasks · $2 done in the last 7 days. The same due-date and reporting rules apply to the Manager.',
    ],
    [/Milestone tercapai (\d+) dari (\d+)/g, 'Milestones met $1 of $2'],
    [/semua portofolio/g, 'all portfolios'],
    [/Semua portofolio/g, 'All portfolios'],
    [/Seluruh portofolio /g, 'Whole portfolio '],
    [
      /(\d+) program delay dan (\d+) at risk dari (\d+) program; (\d+) dari (\d+) milestone jatuh tempo tercapai\./g,
      '$1 programs delayed and $2 at risk out of $3; $4 of $5 due milestones met.',
    ],
    [/Seluruh (\d+) program on track\./g, 'All $1 programs on track.'],
    [/(\d+) program delay/g, '$1 programs delayed'],
    [/ program delay/g, ' programs delayed'],
    [/(\d+) delay\b/g, '$1 delayed'],
    [/(\d+) at risk/g, '$1 at risk'],
    [/(\d+) on track/g, '$1 on track'],
    [/(\d+) program\b/g, '$1 programs'],
    [/(\d+) tugas aktif/g, '$1 active tasks'],
    [/(\d+) belum dimulai/g, '$1 not started'],
    [/(\d+) on progress/g, '$1 in progress'],
    [/(\d+) terkendala/g, '$1 blocked'],
    [/(\d+) menunggu review/g, '$1 awaiting review'],
    [
      /(\d+) dari (\d+) tugas yang tenggat awalnya sudah lewat selesai tepat waktu/g,
      '$1 of $2 tasks past their baseline were done on time',
    ],
    [/(\d+) dari (\d+) milestone jatuh tempo tercapai tepat waktu/g, '$1 of $2 due milestones met on time'],
    [/(\d+) dari (\d+) tugas aktif terkendala atau menunggu/g, '$1 of $2 active tasks blocked or waiting'],
    [
      /(\d+) dari (\d+) tugas aktif punya PIC, tanggal mulai, dan tenggat/g,
      '$1 of $2 active tasks have a PIC, start date and due date',
    ],
    [
      /(\d+) dari (\d+) tugas bertenggat (\d+) hari ke depan berjalan normal/g,
      '$1 of $2 tasks due in the next $3 days are on course',
    ],
    [/Tidak ada tenggat (\d+) hari ke depan/g, 'Nothing due in the next $1 days'],
    [/Milestone berikutnya: /g, 'Next milestone: '],
    [/Kesiapan (\d+) hari ke depan/g, 'Readiness, next $1 days'],
    [/(\d+)\/(\d+) checklist/g, '$1/$2 checklist'],
    [/Perpanjangan (\d+)\/(\d+)/g, 'Extensions $1/$2'],
    [/(\S+)–(\S+): semua (\d+) tepat waktu/g, '$1–$2: all $3 on time'],
    [/(\S+)–(\S+): (\d+) dari (\d+) tepat waktu/g, '$1–$2: $3 of $4 on time'],
    [/(\S+)–(\S+): (\d+) tenggat meleset/g, '$1–$2: $3 missed'],
    [/(\S+)–(\S+): tidak ada tenggat/g, '$1–$2: nothing due'],
    [/: (\d+) tugas berjalan bersamaan pada (\S+)\./g, ': $1 tasks running at the same time on $2.'],
    [
      /: (\d+) tugas lewat tenggat\. Cek apakah perlu dibantu atau dialihkan\./g,
      ': $1 tasks past due. Check whether they need help or reassignment.',
    ],
    [
      /: (\d+) tugas inisiatif sendiri selesai dan diterima dalam (\d+) hari, tertinggi di tim\./g,
      ': $1 self-initiated tasks done and accepted in $2 days, the highest on the team.',
    ],
    [
      / belum punya tugas aktif 2 minggu ke depan, bisa menerima tugas baru\./g,
      ' has no active tasks in the next 2 weeks and can take new work.',
    ],
    [/(\d+) tugas aktif belum punya PIC\./g, '$1 active tasks have no PIC.'],
    [/Di atas kapasitas \(lebih dari (\d+) tugas\)/g, 'Over capacity (more than $1 tasks)'],
    [/Diberikan · inisiatif \((\d+) hari\)/g, 'Assigned · initiative ($1 days)'],
    [/(\d+) diberikan · /g, '$1 assigned · '],
    [/(\d+) inisiatif \((\d+)%\)/g, '$1 initiative ($2%)'],
    [/(\d+) inisiatif selesai dan diterima/g, '$1 initiatives done and accepted'],
    [/Data belum cukup \((\d+)\)/g, 'Not enough data ($1)'],
    [/Tenggat ≤(\d+) hari/g, 'Due ≤$1 days'],
    [/Selesai (\d+) minggu/g, 'Done, $1 weeks'],
    [/Skor kinerja (\d+) hari/g, '$1-day performance score'],
    [
      /Jumlah tugas yang berjalan bersamaan per hari \(tugas lewat tenggat dihitung setiap hari sampai selesai\)\. Hijau (\d+)–(\d+), kuning (\d+)–(\d+), merah (\d+) atau lebih\./g,
      'Number of tasks running at the same time each day (past-due tasks count every day until done). Green $1–$2, yellow $3–$4, red $5 or more.',
    ],
    [
      /Tugas selesai per minggu, (\d+) minggu terakhir\. Arahkan kursor ke batang untuk angka\./g,
      'Tasks done per week, last $1 weeks. Hover a bar for the numbers.',
    ],
    [/(\d+) tepat waktu · (\d+) terlambat/g, '$1 on time · $2 late'],
    [/(\d+) selesai · (\d+)% tepat waktu · (\d+) milestone/g, '$1 done · $2% on time · $3 milestones'],
    [/(\d+) selesai · (\d+)% tepat waktu/g, '$1 done · $2% on time'],
    [/(\d+) tugas · tidak dihitung dalam skor/g, '$1 tasks · not counted in scores'],
    [/ · diberikan /g, ' · assigned by '],
    [/ · inisiatif sendiri/g, ' · self-initiated'],
    [/ · tepat waktu/g, ' · on time'],
    [/telat (\d+) hari dari tenggat awal/g, '$1 days late against baseline'],
    [/telat (\d+) hari/g, '$1 days late'],
    [/ · diterima otomatis/g, ' · auto-accepted'],
    [/dibatalkan (.+?) saat (\S+)/g, 'cancelled by $1 while $2'],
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
    [/Matriks progres per tugas · /g, 'Progress matrix by task · '],
    [/Selesai minggu ini & kesimpulan · /g, 'Completed this week & conclusions · '],
    [/Isu & kendala · /g, 'Issues & blockers · '],
    [/Rencana kerja minggu depan · /g, "Next week's work plan · "],
    [/Laporan progres mingguan · /g, 'Weekly progress report · '],
    [/Disusun otomatis dari Dashboard SPB per /g, 'Generated from the SPB Dashboard on '],
    [/ · Bidang SPB Bio · PLN EPI/g, ' · SPB Bio Division · PLN EPI'],
    [/Tim Bidang SPB Bio/g, 'SPB Bio Division team'],
    [
      /Dinilai dari (\d+) tugas yang jatuh tempo atau diserahkan minggu ini; (\d+) tepat waktu, (\d+) dari (\d+) diterima tanpa revisi\./g,
      'Based on $1 tasks due or submitted this week; $2 on time, $3 of $4 accepted without revision.',
    ],
    [
      /Dinilai dari (\d+) tugas yang jatuh tempo atau diserahkan minggu ini; (\d+) tepat waktu\./g,
      'Based on $1 tasks due or submitted this week; $2 on time.',
    ],
    [/Belum ada tugas yang jatuh tempo atau diserahkan minggu ini\./g, 'No tasks due or submitted this week.'],
    [/Ketepatan waktu \((\d+)%\)/g, 'Timeliness ($1%)'],
    [/Mutu hasil \((\d+)%\)/g, 'Quality ($1%)'],
    [/Disiplin \((\d+)%\)/g, 'Discipline ($1%)'],
    [/Ketepatan (\S+) · Mutu (\S+) · Disiplin (\S+)/g, 'Timeliness $1 · Quality $2 · Discipline $3'],
    [/Nilai (\d+) minggu terakhir/g, 'Score, last $1 weeks'],
    [/Inisiatif (\d+) hari/g, 'Initiatives, $1 days'],
    [/ dibuat · (\d+) selesai dan diterima reviewer/g, ' created · $1 done and accepted by reviewer'],
    [/milestone\/prioritas tinggi = (\d+)/g, 'milestone/high priority = $1'],
    [/(\d+) dari (\d+) tugas selesai/g, '$1 of $2 tasks done'],
    [/ tepat waktu · poin /g, ' on time · points '],
    [
      /Nilai (\d+)–(\d+): ketepatan waktu (\d+)%, mutu hasil (\d+)%, disiplin (\d+)%\. Diberikan\/Inisiatif\/Selesai\/Isu dihitung untuk minggu /g,
      'Score $1–$2: timeliness $3%, quality $4%, discipline $5%. Assigned/Initiative/Done/Issues are counted for the week of ',
    ],
    [/Tenggat atau mulai /g, 'Due or starting '],
    [
      /\+(\d+) tugas lainnya tidak ditampilkan; lihat Dashboard SPB\./g,
      '+$1 more tasks not shown; see the SPB Dashboard.',
    ],
    [/\+(\d+) (\S+) lainnya tidak ditampilkan; lihat Dashboard SPB\./g, '+$1 more not shown; see the SPB Dashboard.'],
    [/Pratinjau · (\d+) slide/g, 'Preview · $1 slides'],
    [/(\d+) minggu lalu · /g, '$1 weeks ago · '],
    [/Minggu ini · /g, 'This week · '],
    [/Minggu lalu · /g, 'Last week · '],
    [
      /Maksimal (\d+) slide 16:9: ringkasan dan nilai, matriks progres, tugas selesai beserta kesimpulannya, isu dan kendala, serta rencana kerja minggu depan\. Tekan Unduh PDF, lalu pilih "Simpan sebagai PDF" di jendela cetak\./g,
      'Up to $1 slides (16:9): summary and score, progress matrix, completed tasks with conclusions, issues and blockers, and next week\'s work plan. Press Download PDF, then choose "Save as PDF" in the print dialog.',
    ],
    [
      /Disusun otomatis dari dashboard per (\S+)\. Capaian (\S+)–(\S+), rencana sampai (\S+)\./g,
      'Generated from the dashboard on $1. Achievements $2–$3, plan through $4.',
    ],
    [/Perpanjangan (\S+) (.+?): (\S+) → (\S+) \((.+?)\)/g, 'Extension $1 $2: $3 → $4 ($5)'],
    [/Review hasil (\S+) (.+?) oleh (.+?), diserahkan (\S+)/g, 'Deliverable review $1 $2 by $3, submitted $4'],
    [/Durasi (\d+) hari /g, 'Duration $1 days '],
    [/Pesan dari /g, 'Message from '],
    [/Balasan dari /g, 'Reply from '],
    [/Tugas baru dari /g, 'New task from '],
    [/Perlu revisi dari /g, 'Revision requested by '],
    [/Perlu revisi: /g, 'Needs revision: '],
    [/Terkendala: /g, 'Blocked: '],
    [/Pengingat · hari ini /g, 'Reminder · today '],
    [/Pengingat · besok /g, 'Reminder · tomorrow '],
    [/Arahan /g, 'Directive '],
    [
      /Pengalihan PIC (disetujui|ditolak)/g,
      (m, a) => 'PIC reassignment ' + (a === 'disetujui' ? 'approved' : 'rejected'),
    ],
    [/Perpanjangan (disetujui|ditolak)/g, (m, a) => 'Extension ' + (a === 'disetujui' ? 'approved' : 'rejected')],
    [/Durasi (disetujui|ditolak)/g, (m, a) => 'Duration ' + (a === 'disetujui' ? 'approved' : 'rejected')],
    [/Pembatalan ditolak/g, 'Cancellation rejected'],
    [/Tugas dialihkan/g, 'Task reassigned'],
    [/ pukul /g, ' at '],
    [/ (\d+) peserta/g, ' $1 participants'],
    [/ (\d+) orang tim hadir/g, ' $1 team members attending'],
    [/(^|· )(\d+) orang tim/g, '$1$2 team members'],
    [/ · oleh /g, ' · by '],
    [/Dibuat (.+?) · Peserta: /g, 'Created by $1 · Participants: '],
    [
      /Dibuat (.+?) · (\S+), (\S+) — terakhir diubah (.+?) · (\S+), (\S+)/g,
      'Created by $1 · $2, $3 — last edited by $4 · $5, $6',
    ],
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
    [/Ubah tugas /g, 'Edit task '],
    [/Rincian tugas /g, 'Task details '],
    [/Tugas baru/g, 'New task'],
    [/Tambah tugas/g, 'Add task'],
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
      /Membuat tugas untuk dirinya sendiri \(PIC otomatis dirinya\), maksimal (\d+) hari per tugas\./g,
      'Creates tasks for themselves (PIC is automatically themselves), at most $1 days per task.',
    ],
    [
      /Menerima tugas dari Manager atau VP paling lambat (\d+) hari kerja\./g,
      'Accepts tasks from the Manager or VP within $1 working day.',
    ],
    [
      /Menerjemahkan arahan VP, Direksi, dan rakor menjadi tugas paling lambat (\d+) hari kerja, lalu menunjuk PIC\./g,
      'Turns VP, Board and meeting directives into tasks within $1 working days, and appoints a PIC.',
    ],
    [
      /Memutuskan permintaan: durasi lebih dari (\d+) hari, perpanjangan di luar toleransi, pengalihan PIC, dan pembatalan tugas\./g,
      'Decides on requests: durations over $1 days, extensions beyond the grace period, PIC reassignment, and task cancellation.',
    ],
    [
      /Mereview hasil paling lambat (\d+) hari kerja untuk tugas yang ia berikan, milestone, prioritas tinggi, dan yang terlambat\. Inisiatif rutin tepat waktu diterima otomatis dan bisa ia kembalikan dalam (\d+) hari kerja\./g,
      'Reviews deliverables within $1 working day for tasks they assigned, milestones, high priority and late tasks. Routine on-time initiatives are auto-accepted and can be returned within $2 working days.',
    ],
    [
      /Mereview hasil tugas yang ia berikan paling lambat (\d+) hari kerja: terima atau kembalikan dengan komentar\./g,
      'Reviews deliverables of tasks they assigned within $1 working day: accept or return with comments.',
    ],
    [
      /Maks\. (\d+) hari per kali, (\d+) kali; lebih dari itu ajukan/g,
      'Max. $1 days each, $2 times; request beyond that',
    ],
    [/Perpanjangan lebih dari (\d+) hari, atau ke-(\d+) kalinya/g, 'Extension of more than $1 days, or the $2rd time'],
    [
      /Terkendala lebih dari (\d+) hari kerja, atau telat lebih dari (\d+) hari/g,
      'Blocked more than $1 working days, or more than $2 days late',
    ],
    [
      /: buka Kotak masuk, tangani butir dari atas sampai bersih\./g,
      ': open the Inbox and work through it from the top until it is clear.',
    ],
    [
      /: review hasil yang masuk paling lambat (\d+) hari kerja\./g,
      ': review incoming deliverables within $1 working day.',
    ],
    [
      /: anggota tim memperbarui status dan checklist semua tugasnya\./g,
      ': team members update the status and checklist of all their tasks.',
    ],
    [
      /: dibuka dari Bahan rakor; bahas hanya yang terkendala, lewat tenggat, dan keputusan yang dibutuhkan\./g,
      ': run from the Meeting brief; discuss only blocked and past-due items and decisions needed.',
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
    // ---- tab Tugas (penyederhanaan 01/12/2026) ----
    [/ ?Klik kartu untuk membuka form Ubah tugas\./, ' Click a card to open the Edit task form.'],
    [
      /^(Selesai|Menunggu review) · (Selesai|Tidak bisa)$/,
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
    [/^Ubah tugas (\S+)$/, 'Edit task $1'],
    [/^Rincian tugas (\S+)$/, 'Task details $1'],
    [/^Kendala (\d+\.\d+-\d+)$/, 'Blocker $1'],
    [/^Tutup tugas (\d+\.\d+-\d+)$/, 'Close task $1'],
    [/^Deadline awal (\S+) \(bergeser ([+-]?\d+) hari\)$/, 'Original deadline $1 (shifted $2 days)'],
    [/^Deadline awal (\S+)$/, 'Original deadline $1'],
    [/^↩ Catatan Manager: /, '↩ Manager note: '],
    [/^Catatan: /, 'Notes: '],
    [
      /^(\d+) tugas ditutup lebih dari 14 hari lalu · lihat Riwayat$/,
      '$1 tasks closed more than 14 days ago · see History',
    ],
    [/ · rentang (\S*) – (\S*)\. /, ' · range $1 – $2. '],
    [/^Tugas (\S+) tersimpan\.$/, 'Task $1 saved.'],
    [/^Sudah oke\. (.+) mendapat pemberitahuan\.$/, 'Approved. $1 has been notified.'],
    [/^Dikembalikan ke (.+)\.$/, 'Sent back to $1.'],
    [/^telat (\d+) hari dari deadline awal$/, '$1 days late against the original deadline'],
    [/^(\d+) selesai · (\d+) tidak bisa$/, '$1 done · $2 could not be done'],
    [
      /^(\d+) tugas belum punya tanggal dan tidak tampil di timeline\.$/,
      '$1 tasks have no dates and are not shown on the timeline.',
    ],
    [
      /memegang (\d+)% tugas open tim \((\d+) dari (\d+)\)\. Pertimbangkan membagi tugas baru ke anggota lain\./,
      'holds $1% of the open team tasks ($2 of $3). Consider giving new tasks to other members.',
    ],
    [
      /: (\d+) tugas lewat deadline\. Cek apakah perlu dibantu atau dialihkan\./,
      ': $1 tasks past deadline. Check whether they need help or reassignment.',
    ],
    [/: (\d+) tugas ada kendala 🚩\./, ': $1 tasks have a blocker 🚩.'],
    [
      /belum punya tugas open 2 minggu ke depan, bisa menerima tugas baru\./,
      'has no open tasks in the next 2 weeks and can take new tasks.',
    ],
    [/^(\d+) tugas open belum punya PIC\.$/, '$1 open tasks have no PIC.'],
    [/^Lewat · /, 'Overdue · '],
    [/^Menunggu (\d+\.\d+-\d+)$/, 'Waiting for $1'],
    [/^Prioritas tinggi$/, 'High priority'],
    [/^Tenggat awal /, 'Baseline due '],
    [/^Tenggat dalam (\d+) hari ke depan$/, 'Due in the next $1 days'],
    [/^Tenggat dalam /, 'Due within '],
    [
      /: (\d+) tugas lewat tenggat\. Cek apakah perlu dibantu atau dialihkan\./,
      ': $1 tasks past due. Check whether they need help or reassignment.',
    ],
    [
      /(\d+) dari (\d+) tugas aktif punya PIC, tanggal mulai, dan tenggat/,
      '$1 of $2 active tasks have a PIC, start date and due date',
    ],
    [/(\d+) dari (\d+) tugas aktif terkendala atau menunggu/, '$1 of $2 active tasks blocked or waiting'],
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
    [/^Persetujuan durasi lebih dari (\d+) hari$/, 'Approval for duration over $1 days'],
    [
      /^program (\S+) membaca Monitoring Kontrak Bio yang sudah ada di server bioenergi-plnepi\.bio\./,
      'program $1 reads the existing Bio Contract Monitoring on the bioenergi-plnepi.bio server.',
    ],
    [
      /^(Belum dimulai|On progress|Terkendala|Menunggu review|Selesai): (\d+)$/,
      (m, a, b) =>
        ({
          'Belum dimulai': 'Not started',
          'On progress': 'In progress',
          'Terkendala': 'Blocked',
          'Menunggu review': 'Awaiting review',
          'Selesai': 'Done',
        })[a] +
        ': ' +
        b,
    ],
    [
      /(^|\s)· (Belum dimulai|On progress|Terkendala|Menunggu review|Selesai)(?= ·|$)/g,
      (m, a, b) =>
        a +
        '· ' +
        {
          'Belum dimulai': 'Not started',
          'On progress': 'In progress',
          'Terkendala': 'Blocked',
          'Menunggu review': 'Awaiting review',
          'Selesai': 'Done',
        }[b],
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
    [/Jumlah tugas selesai per minggu, (\d+) minggu terakhir/, 'Tasks done per week, last $1 weeks'],
    [/Minimal (\d+) tugas jatuh tempo dalam (\d+) hari/, 'At least $1 tasks due within $2 days'],
    [/Prioritas tinggi dan milestone bernilai (\d+)/, 'High priority and milestones count as $1'],
    [/Tolak, batasi (\d+) hari/, 'Reject, limit to $1 days'],
    [
      /Tugas yang dibuat dalam (\d+) hari: diberikan Manager\/VP vs dibuat sendiri; diterima = inisiatif yang selesai dan diterima reviewer/,
      'Tasks created in $1 days: assigned by Manager/VP vs self-created; accepted = initiatives done and accepted by the reviewer',
    ],
    [
      /\(batas (\d+) hari, milestone, rebaseline, wajib alasan\/bukti\) diperiksa di server pada setiap permintaan\./,
      '($1-day limit, milestones, rebaseline, required reasons/evidence) are checked on the server on every request.',
    ],
    [/milestone "(.+?)" lewat (\d+) hari/g, 'milestone "$1" $2 days overdue'],
    [/target program (\S+) terlewati/g, 'program target $1 missed'],
    [/(\d+) tugas lewat tenggat/g, '$1 tasks past due'],
    [/(\d+) tugas terkendala/g, '$1 tasks blocked'],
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
    [/(^|\s)· inisiatif$/, '$1· initiative'],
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
    [/ tugas\b/g, ' tasks'],
    [/^tugas\b/, 'tasks'],
    [/(\d+) hari kerja/g, '$1 working days'],
    [/(\d+) hari terakhir/g, 'last $1 days'],
    [/(\d+) minggu terakhir/g, 'last $1 weeks'],
    [/(\d+) bulan terakhir/g, 'last $1 months'],
    [/(\d+) hari ke depan/g, 'next $1 days'],
    [/(\d+) dari (\d+)/g, '$1 of $2'],
    [/\b1 days\b/g, '1 day'],
    [/\b1 working days\b/g, '1 working day'],
    [/\b1 tasks\b/g, '1 task'],
    [/\b1 active tasks\b/g, '1 active task'],
    [/\b1 programs\b/g, '1 program'],
    [/\b1 events\b/g, '1 event'],
    [/\b1 initiatives\b/g, '1 initiative'],
    [/^(\d+) selesai$/, '$1 done'],
    [/^(\d+) agenda$/, '$1 events'],
    [/^(\d+) diberikan ·$/, '$1 assigned ·'],
    [/^(\d+) inisiatif$/, '$1 initiatives'],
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
  const ATTR = ['placeholder', 'title', 'aria-label'];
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
