// Uji ujung-ke-ujung lapisan sinkron db.js terhadap Postgres lokal (skema + RLS yang sama dengan produksi).
// Tugas diubah lewat RPC (DB.tugas); tabel lain lewat simpan per kolom.
// Klien Supabase ditiru: setiap query dijalankan sebagai role "authenticated" dengan JWT pengguna terkait,
// dan hasilnya dikembalikan dalam format JSON seperti PostgREST.
const fs = require('fs'), vm = require('vm'), path = require('path');
const { Pool } = require('pg');
const pool = new Pool({ host: 'localhost', user: 'postgres', password: 'pg', database: 'spb', max: 4 });
const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
const ok = (n, b, x) => { if (b) { pass++; console.log('  ✓', n); } else { fail++; console.log('  ✗', n, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };
const sql = async (q, p) => (await pool.query(q, p)).rows;

async function asUser(uid, fn) {
  const c = await pool.connect();
  try {
    await c.query('begin'); await c.query('set local role authenticated');
    await c.query("select set_config('request.jwt.claims',$1,true)", [JSON.stringify({ sub: uid, role: 'authenticated' })]);
    const r = await fn(c); await c.query('commit'); return r;
  } catch (e) { await c.query('rollback'); throw e; } finally { c.release(); }
}
const qi = s => '"' + s.replace(/"/g, '') + '"';
class Q {
  constructor(ctx, t) { this.ctx = ctx; this.t = t; this.op = 'select'; this.f = {}; this.ret = null; }
  select(c) { if (this.op === 'select') this.cols = c; else this.ret = c; return this; }
  range(a, b) { this.off = a; this.lim = b - a + 1; return this; }
  order(c, o) { this.ord = qi(c) + (o && o.ascending === false ? ' desc' : ' asc'); return this; }
  limit(n) { this.lim = n; return this; }
  insert(r) { this.op = 'insert'; this.rows = [].concat(r); return this; }
  upsert(r, o) { this.op = 'upsert'; this.rows = [].concat(r); this.conf = o.onConflict; return this; }
  update(ch) { this.op = 'update'; this.ch = ch; return this; }
  delete() { this.op = 'delete'; return this; }
  match(o) { Object.assign(this.f, o); return this; }
  eq(k, v) { this.f[k] = v; return this; }
  single() { this.one = true; return this; }
  then(res, rej) { return this.run().then(res, rej); }
  async run() {
    const T = 'public.' + qi(this.t), p = [], where = () => { const w = Object.entries(this.f).map(([k, v]) => { p.push(v); return `${qi(k)} = $${p.length}`; }); return w.length ? ' where ' + w.join(' and ') : ''; };
    let q;
    if (this.op === 'select') q = `select * from ${T}${where()}${this.ord ? ' order by ' + this.ord : ''}${this.lim ? ' limit ' + this.lim : ''}${this.off ? ' offset ' + this.off : ''}`;
    else if (this.op === 'insert' || this.op === 'upsert') {
      const cols = [...new Set(this.rows.flatMap(Object.keys))].map(qi).join(',');
      p.push(JSON.stringify(this.rows));
      q = `insert into ${T} (${cols}) select ${cols} from json_populate_recordset(null::${T}, $1)`;
      if (this.op === 'upsert') q += ` on conflict (${this.conf.split(',').map(qi).join(',')}) do update set ${cols.split(',').map(c => `${c}=excluded.${c}`).join(',')}`;
      q += ' returning *';
    } else if (this.op === 'update') {
      const cols = Object.keys(this.ch).map(qi); p.push(JSON.stringify(this.ch));
      q = `update ${T} set (${cols.join(',')}) = (select ${cols.join(',')} from json_populate_record(null::${T}, $1))`;
      q += where() + ' returning *';
    } else q = `delete from ${T}${where()} returning *`;
    try {
      const rows = await asUser(this.ctx.uid, c => c.query(`with x as (${q}) select coalesce(json_agg(x),'[]')::text j from x`, p).then(r => JSON.parse(r.rows[0].j)));
      if (this.op !== 'select' && !this.ret) return { data: null, error: null };
      return { data: this.one ? rows[0] : rows, error: this.one && !rows.length ? { message: 'not found' } : null };
    } catch (e) { return { data: null, error: { message: e.message } }; }
  }
}
function browser(uid, label) {
  const ctx = { uid, label, errors: [], applied: 0, saved: 0 };
  const sandbox = {
    console, setTimeout, clearTimeout, setInterval: () => 0, crypto: require('crypto').webcrypto,
    document: { addEventListener() {}, getElementById: () => null, visibilityState: 'visible' },
    window: {}, location: {}, navigator: {},
  };
  sandbox.window = sandbox; sandbox.crypto.randomUUID = () => require('crypto').randomUUID();
  sandbox.window.SPB_CONFIG = { url: 'http://lokal', key: 'uji' };
  sandbox.window.supabase = { createClient: () => ({
    from: t => new Q(ctx, t),
    rpc: async (fn, args) => {
      const ks = Object.keys(args || {}), p = ks.map(k => (args[k] !== null && typeof args[k] === 'object' ? JSON.stringify(args[k]) : args[k]));
      try {
        const r = await asUser(uid, c => c.query(`select to_json(public.${qi(fn)}(${ks.map((k, i) => `${qi(k)} => $${i + 1}`).join(', ')})) v`, p));
        return { data: r.rows[0].v, error: null };
      } catch (e) { return { data: null, error: { message: e.message } }; }
    },
    auth: { getSession: async () => ({ data: { session: { user: { id: uid } } } }) },
    channel: () => ({ on() { return this; }, subscribe() {} }),
  }) };
  vm.createContext(sandbox);
  for (const f of ['core.js', 'db.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), sandbox, { filename: f });
  const ev = code => vm.runInContext(code, sandbox);
  ev(`DB.myId=${JSON.stringify(uid)};DB.onError=e=>{__err.push(...e)};DB.onApply=()=>{__ap++};DB.onSaved=()=>{__sv++};`.replace(/__err/g, 'globalThis.__err').replace(/__ap/g, 'globalThis.__ap').replace(/__sv/g, 'globalThis.__sv'));
  sandbox.__err = ctx.errors; sandbox.__ap = 0; sandbox.__sv = 0;
  return {
    ctx, ev, sandbox,
    async load() { ev('DB.apply'); const d = await ev('DB.fetchAll()'); ev('x=>{DB.apply(x);me=uById(DB.myId)}')(d); },
    async save() { ev('save()'); await ev('DB.idle()'); await ev('DB.idle()'); },
    async refresh() { await ev('DB.idle()'); await ev('DB.refresh(true)'); await new Promise(r => setTimeout(r, 50)); },
    diffCount() { return ev('(()=>{let n=0;for(const [k,{r}] of DB._collect()){const o=DB.snap.get(k);if(o===undefined||o!==JSON.stringify(r))n++}for(const k of DB.snap.keys())if(!DB._collect().has(k))n++;return n})()'); },
  };
}

(async () => {
  // --- siapkan pengguna langsung di database (setara Edge Function) ---
  await sql('delete from auth.users');
  const mk = async (email, meta, set) => { const id = (await sql('insert into auth.users(email,raw_user_meta_data) values($1,$2) returning id', [email, meta]))[0].id; await sql(`update pengguna set ${set},aktif=true,wajib_ganti_password=false where id=$1`, [id]); return id; };
  const U = {
    mgr: await mk('akhmad.kunio@plnepi.co.id', { username: 'akhmad.kunio', nama: 'Akhmad Kunio' }, "peran='superadmin',penerima_eskalasi=true,jabatan='Manager Renstra Bio'"),
    sek: await mk('fikri@x.id', { username: 'fikri', nama: 'Fikri' }, "peran='superadmin',layanan=true"),
    vp: await mk('anita@x.id', { username: 'anita.puspitasari', nama: 'Anita Puspitasari' }, "peran='pimpinan'"),
    isna: await mk('isna@x.id', { username: 'isna', nama: 'Isna' }, "peran='anggota'"),
    tut: await mk('tutuko@x.id', { username: 'tutuko', nama: 'Tutuko' }, "peran='anggota'"),
  };
  const M = browser(U.mgr, 'Manager'), I = browser(U.isna, 'Isna'), V = browser(U.vp, 'VP');
  console.log('Memuat');
  await M.load(); await I.load(); await V.load();
  ok('Manager memuat 7 portofolio + 70 program', M.ev('S.groups.length') === 77);
  ok('5 pengguna terbaca, me = Manager', M.ev('S.users.length') === 5 && M.ev('me.nama') === 'Akhmad Kunio');
  ok('tautan & folder dokumen termuat', M.ev('S.tautan.length') === 2 && /BUSDEV/.test(M.ev('S.cfg.folderNama')));
  ok('setelah muat: tidak ada perubahan palsu (Manager)', M.diffCount() === 0, M.diffCount());
  ok('setelah muat: tidak ada perubahan palsu (Isna)', I.diffCount() === 0, I.diffCount());

  console.log('Manager memberi tugas ke Isna (RPC)');
  const rpc = (B, fn, args) => B.ev(`DB.tugas(${JSON.stringify(fn)}, ${JSON.stringify(args)})`);
  const r1 = await rpc(M, 'tambah_tugas', { p_judul: 'Rekap realisasi vs komitmen kontrak Desember', p_program_id: 's13', p_pic_id: U.isna, p_prioritas: true });
  let t = (await sql("select * from tugas where judul like 'Rekap realisasi%'"))[0];
  ok('tugas tersimpan lewat RPC (kode 1.J3-1, PIC Isna, ditugaskan Manager, prioritas)', !!t && r1.kode === '1.J3-1' && t.pic_id === U.isna && t.ditugaskan_oleh === U.mgr && t.prioritas === 'tinggi' && t.keadaan === 'open', t);
  ok('setelah RPC: data dimuat ulang, potret = data lokal', M.ev('S.tasks.length') === 1 && M.diffCount() === 0, M.diffCount());
  ok('tidak ada galat', M.ctx.errors.length === 0, M.ctx.errors);

  console.log('Isna: kendala, tutup tugas (RPC)');
  await I.refresh();
  ok('Isna melihat tugas baru dari Manager', I.ev('S.tasks.length') === 1 && I.ev('tcode(S.tasks[0])') === '1.J3-1');
  await rpc(I, 'set_kendala', { p_id: t.id, p_kendala: 'Data realisasi belum masuk' });
  ok('kendala tersimpan, terbaca sebagai 🚩', I.ev('adaKendala(S.tasks[0])') === true);
  await rpc(I, 'hapus_kendala', { p_id: t.id });
  await rpc(I, 'tutup_tugas', { p_id: t.id, p_hasil: 'selesai', p_catatan: 'Rekap Excel v1', p_tautan: 'https://contoh.sharepoint.com/rekap' });
  t = (await sql('select * from tugas where id=$1', [t.id]))[0];
  ok('ditutup: closed + selesai + menunggu review + catatan & link', t.keadaan === 'closed' && t.hasil_tutup === 'selesai' && t.review === 'menunggu' && t.catatan_tutup === 'Rekap Excel v1' && t.tautan_tutup === 'https://contoh.sharepoint.com/rekap', t);
  ok('kolom lokal: Menunggu review', I.ev('kolomOf(S.tasks[0])') === 'menunggu_review');
  ok('Isna tanpa galat', I.ctx.errors.length === 0, I.ctx.errors);

  console.log('Isna mencoba melanggar aturan');
  let e1 = null;
  try { await rpc(I, 'review_tugas', { p_id: t.id, p_keputusan: 'ok' }); } catch (e) { e1 = e.message; }
  ok('menilai sendiri lewat RPC ditolak', /Hanya Manager/.test(e1 || ''), e1);
  I.ev(`S.tasks[0].judul='diubah tanpa RPC';save()`);
  await I.save();
  ok('tugas tidak lagi disimpan per kolom (judul di server tetap)', (await sql('select judul from tugas where id=$1', [t.id]))[0].judul.startsWith('Rekap realisasi'));
  await I.refresh();
  ok('data lokal Isna dikembalikan dari server', I.ev('S.tasks[0].judul').startsWith('Rekap realisasi'));
  I.ctx.errors.length = 0;

  console.log('Manager mereview, VP & pesan');
  await M.refresh();
  await rpc(M, 'review_tugas', { p_id: t.id, p_keputusan: 'ok' });
  M.ev(`(()=>{const t=S.tasks[0];t.ack={...(t.ack||{}),[me.id]:new Date().toISOString()};save()})()`);
  await M.save();
  t = (await sql('select * from tugas where id=$1', [t.id]))[0];
  ok('Manager ✓ sudah oke lewat RPC + tanda dilihat (simpan per kolom)', t.review === 'ok' && t.direview_oleh === U.mgr && (await sql('select * from tugas_dilihat where tugas_id=$1', [t.id])).length === 1, M.ctx.errors);
  V.ev(`(()=>{S.pesan.push({id:uid(),dari:me.id,ke:[${JSON.stringify(U.isna)},${JSON.stringify(U.mgr)}],teks:'Siapkan satu halaman status Bio-H2',at:new Date().toISOString(),baca:{},balasan:[]});S.notes.push({id:uid(),grup:'g2',sumber:'vp',teks:'Bandingkan harga Bio-H2 terhadap hidrogen grey',tanggal:today(),done:false,by:'',at:'',oleh:me.id,dibuat:new Date().toISOString()});save()})()`);
  await V.save();
  ok('VP: pesan + 2 penerima + arahan tersimpan', (await sql('select * from pesan')).length === 1 && (await sql('select * from pesan_penerima')).length === 2 && (await sql('select * from arahan')).length === 1, V.ctx.errors);
  await I.refresh();
  I.ev(`(()=>{const p=S.pesan[0];p.baca={...p.baca,[me.id]:new Date().toISOString()};p.balasan.push({by:me.id,teks:'Siap, Bu.',at:new Date().toISOString()});save()})()`);
  await I.save();
  ok('Isna: tandai dibaca + balas', (await sql('select * from pesan_penerima where dibaca_pada is not null')).length === 1 && (await sql('select * from pesan_balasan')).length === 1, I.ctx.errors);
  const T = browser(U.tut, 'Tutuko'); await T.load();
  ok('Tutuko (bukan penerima) tidak melihat pesan', T.ev('S.pesan.length') === 0);

  console.log('Agenda, preferensi, tautan, pembatalan');
  I.ev(`(()=>{S.agenda.push({id:uid(),judul:'Rapat koordinasi pemasok',tanggal:addDays(today(),2),jam:'13:30',selesai:'15:00',tempat:'Ruang Lt. 5',peserta:[me.id,${JSON.stringify(U.mgr)}],oleh:me.id,ruang:{minta:true,nama:'Ruang 15 orang'},konsumsi:{minta:true,jumlah:15,jenis:'Snack',catatan:''},layanan:'diajukan',layananCatatan:'',layananOleh:'',layananPada:'',dibuat:new Date().toISOString()});S.snz={[me.id]:{'psn:x':addDays(today(),1)}};S.seen={[me.id]:today()};save()})()`);
  await I.save();
  ok('agenda + 2 peserta + preferensi tersimpan', (await sql('select * from agenda')).length === 1 && (await sql('select * from agenda_peserta')).length === 2 && (await sql('select * from preferensi_pengguna')).length === 1, I.ctx.errors);
  const F = browser(U.sek, 'Fikri'); await F.load();
  F.ev(`(()=>{const a=S.agenda[0];a.layanan='siap';a.layananOleh=me.id;a.layananPada=new Date().toISOString();a.layananCatatan='Ruang Lt. 5, snack 15';a.ruangan=S.ruangan.filter(r=>r.lantai===9).slice(0,2).map(r=>r.id);a.konsumsi.siap=true;S.tautan.push({id:uid(),nama:'Dashboard Kontrak Biomassa',url:'https://contoh.sharepoint.com/kontrak',ket:'Kontrak pemasok'});save()})()`);
  await F.save();
  ok('Fikri memproses layanan + menambah tautan', (await sql("select * from agenda where layanan_status='siap'")).length === 1 && (await sql('select * from agenda_ruangan')).length === 2 && (await sql('select * from agenda where konsumsi_siap')).length === 1 && (await sql('select * from tautan')).length === 3, F.ctx.errors);
  await I.refresh();
  ok('agenda: jam tampil HH:MM, tidak ada perubahan palsu', I.ev('S.agenda[0].jam') === '13:30' && I.diffCount() === 0, I.diffCount());
  ok('agenda: ruangan Lt 9 terbaca pemohon', I.ev("S.agenda[0].ruangan.map(id=>S.ruangan.find(r=>r.id===id).lantai).join()") === '9,9');
  await F.refresh();
  F.ev(`(()=>{const a=S.agenda[0];Object.assign(a,{jam:'14:00',judul:'Rapat koordinasi pemasok cofiring'});save()})()`);
  await F.save();
  ok('admin layanan mengubah jam & judul agenda yang sudah siap: status dan ruangan tetap', (await sql("select * from agenda where layanan_status='siap' and jam_mulai='14:00' and judul='Rapat koordinasi pemasok cofiring'")).length === 1 && (await sql('select * from agenda_ruangan')).length === 2, F.ctx.errors);
  // tugas milik Manager ditutup "tidak bisa": langsung oke, tetap satu daftar tugas
  await M.refresh();
  const r2 = await rpc(M, 'tambah_tugas', { p_judul: 'Tugas yang tidak bisa diselesaikan', p_program_id: 's13' });
  await rpc(M, 'tutup_tugas', { p_id: r2.id, p_hasil: 'tidak_bisa', p_catatan: 'digabung ke 1.J3-1' });
  const b = (await sql("select * from tugas where judul like 'Tugas yang tidak bisa%'"))[0];
  ok('tidak bisa (Manager): closed + oke, tugas tidak terhapus', b && b.keadaan === 'closed' && b.hasil_tutup === 'tidak_bisa' && b.review === 'ok' && b.no === 2, b);
  ok('setelah muat ulang: semua tugas (open & closed) di S.tasks', M.ev('S.tasks.length') === 2 && M.ev("S.tasks.filter(t=>kolomOf(t)==='selesai').length") === 2);
  // hapus arahan & tautan oleh Super Admin
  M.ev(`S.tautan=S.tautan.filter(x=>!/kontrak/.test(x.url));save()`); await M.save();
  ok('hapus tautan tersinkron', (await sql('select * from tautan')).length === 2, M.ctx.errors);
  // pengguna: Manager mengubah nomor WA & jabatan Isna
  M.ev(`Object.assign(uById(${JSON.stringify(U.isna)}),{jabatan:'Officer Renstra Bio',grup:['g1']});save()`); await M.save();
  const pi = (await sql('select * from pengguna where id=$1', [U.isna]))[0];
  ok('profil Isna: jabatan + portofolio fokus (no_wa tidak disentuh)', pi.jabatan === 'Officer Renstra Bio' && pi.no_wa === null && (await sql('select * from pengguna_portofolio')).length === 1, M.ctx.errors);
  { const v = (await asUser(U.vp, c => c.query("select kode,kode_tugas,pic,status,kolom,status_label from v_tugas where kode='1.J3-1'"))).rows[0];
    ok('v_tugas siap dipakai (kode + nama PIC + status closed + kolom selesai)', v?.kode === '1.J3-1' && v.kode_tugas === '1.J3-1' && v.status === 'closed' && v.kolom === 'selesai', v); }

  console.log('Konsistensi akhir');
  for (const x of [M, I, V, F, T]) { await x.refresh(); }
  ok('semua browser: data lokal = server (tanpa selisih)', [M, I, V, F, T].every(x => x.diffCount() === 0), [M, I, V, F, T].map(x => x.diffCount()));
  ok('semua browser melihat jumlah tugas yang sama', new Set([M, I, V, F, T].map(x => x.ev('S.tasks.length'))).size === 1);
  ok('tanpa galat tersisa', [M, I, V, F, T].every(x => x.ctx.errors.length === 0), [M, I, V, F, T].map(x => x.ctx.errors));
  console.log(`\n${pass} lulus, ${fail} gagal`); await pool.end(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
