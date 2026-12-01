// Uji ujung-ke-ujung lapisan sinkron db.js terhadap Postgres lokal (skema + RLS yang sama dengan produksi).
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
    rpc: async () => ({ data: null, error: null }),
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
  ok('Manager memuat 4 portofolio + 22 program', M.ev('S.groups.length') === 26);
  ok('5 pengguna terbaca, me = Manager', M.ev('S.users.length') === 5 && M.ev('me.nama') === 'Akhmad Kunio');
  ok('tautan & folder dokumen termuat', M.ev('S.tautan.length') === 2 && /BUSDEV/.test(M.ev('S.cfg.folderNama')));
  ok('setelah muat: tidak ada perubahan palsu (Manager)', M.diffCount() === 0, M.diffCount());
  ok('setelah muat: tidak ada perubahan palsu (Isna)', I.diffCount() === 0, I.diffCount());

  console.log('Manager memberi tugas ke Isna');
  M.ev(`(()=>{const now=new Date().toISOString();S.tasks.push({id:uid(),no:nextNo('s13'),subgrup:'s13',judul:'Rekap realisasi vs komitmen kontrak Desember',inisiatif:'',status:'todo',prioritas:'tinggi',pic:${JSON.stringify(U.isna)},mulai:today(),tenggat:addDays(today(),5),baseline:addDays(today(),5),milestone:false,menunggu:'',terkait:'PLTU Suralaya',tautan:'',catatan:'',tags:['#kontrak','#harga','#pltu-suralaya'],ditugaskanOleh:me.id,ditugaskanPada:now,diterima:'',ack:{},acc:'',langkah:[{t:'Tarik data realisasi',done:false}],alasan:'',butuh:'',hasil:'',terhambatSejak:'',ext:0,extLog:[],dibuatOleh:me.id,dibuatPada:now,diubahOleh:me.id,diubahPada:now,selesaiPada:''});addLog('menambah tugas','Rekap realisasi')})()`);
  await M.save();
  let t = (await sql("select * from tugas where judul like 'Rekap realisasi%'"))[0];
  ok('tugas tersimpan di server', !!t && t.pic_id === U.isna && t.no === 1 && t.ditugaskan_oleh === U.mgr, t);
  ok('checklist tersimpan sebagai tabel anak', (await sql('select * from tugas_checklist where tugas_id=$1', [t.id])).length === 1);
  ok('log aktivitas tersimpan', (await sql("select * from log_aktivitas where aksi='menambah tugas'")).length === 1);
  ok('tidak ada galat', M.ctx.errors.length === 0, M.ctx.errors);
  ok('setelah simpan: potret = data lokal', M.diffCount() === 0, M.diffCount());

  console.log('Isna menerima, mengerjakan, menyerahkan hasil');
  await I.refresh();
  ok('Isna melihat tugas baru dari Manager', I.ev('S.tasks.length') === 1 && I.ev('tcode(S.tasks[0])') === '1.3-1');
  I.ev(`(()=>{const t=S.tasks[0],now=new Date().toISOString();t.diterima=now;t.status='run';t.langkah[0].done=true;t.langkah.push({t:'Bandingkan dengan komitmen',done:true});save()})()`);
  await I.save();
  I.ev(`(()=>{const t=S.tasks[0],now=new Date().toISOString();Object.assign(t,{status:'review',hasil:'Rekap Excel v1',kesimpulan:'Rekap Excel v1',tautan:'https://contoh.sharepoint.com/rekap',diajukanPada:now,komentar:[...(t.komentar||[]),{by:me.id,at:now,teks:'Hasil diserahkan: Rekap Excel v1'}]});commit2()})()`.replace('commit2()', 'save()'));
  await I.save();
  t = (await sql('select * from tugas where id=$1', [t.id]))[0];
  ok('status review + hasil + tautan bukti di server', t.status === 'review' && t.hasil === 'Rekap Excel v1' && !!t.diajukan_pada && !!t.diterima_pada, t);
  ok('2 butir checklist, keduanya selesai', (await sql('select * from tugas_checklist where tugas_id=$1 and selesai', [t.id])).length === 2);
  ok('komentar tersimpan', (await sql('select * from tugas_komentar where tugas_id=$1', [t.id])).length === 1);
  ok('Isna tanpa galat', I.ctx.errors.length === 0, I.ctx.errors);

  console.log('Isna mencoba melanggar aturan (alihkan PIC sendiri)');
  I.ev(`S.tasks[0].pic=${JSON.stringify(U.tut)};save()`);
  await I.save(); await new Promise(r => setTimeout(r, 150));
  ok('server menolak, galat dilaporkan ke layar', I.ctx.errors.some(e => /PIC hanya/.test(e)), I.ctx.errors);
  ok('PIC di server tetap Isna', (await sql('select pic_id from tugas where id=$1', [t.id]))[0].pic_id === U.isna);
  await I.refresh();
  ok('data lokal Isna dikembalikan dari server', I.ev('S.tasks[0].pic') === U.isna);
  I.ctx.errors.length = 0;

  console.log('Manager mereview, VP & pesan');
  await M.refresh();
  M.ev(`(()=>{const t=S.tasks[0],now=new Date().toISOString();Object.assign(t,{status:'done',selesaiPada:t.diajukanPada,reviewOleh:me.id,reviewPada:now,komentar:[...t.komentar,{by:me.id,at:now,teks:'Hasil diterima.'}]});t.ack={...(t.ack||{}),[me.id]:now};save()})()`);
  await M.save();
  t = (await sql('select * from tugas where id=$1', [t.id]))[0];
  ok('diterima Manager: done, direview_oleh, 2 komentar, tanda dilihat', t.status === 'done' && t.direview_oleh === U.mgr && (await sql('select * from tugas_komentar where tugas_id=$1', [t.id])).length === 2 && (await sql('select * from tugas_dilihat where tugas_id=$1', [t.id])).length === 1);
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
  // pembatalan oleh Manager (sama dengan cancelTask di dashboard)
  await M.refresh();
  M.ev(`(()=>{const now=new Date().toISOString();S.tasks.push({id:uid(),no:2,subgrup:'s13',judul:'Tugas yang akan dibatalkan',status:'todo',prioritas:'sedang',pic:me.id,mulai:today(),tenggat:addDays(today(),3),baseline:'',milestone:false,menunggu:'',terkait:'',tautan:'',catatan:'',tags:[],ditugaskanOleh:'',ditugaskanPada:'',diterima:'',ack:{},acc:'',langkah:[],alasan:'',butuh:'',hasil:'',terhambatSejak:'',ext:0,extLog:[],dibuatOleh:me.id,dibuatPada:now,selesaiPada:''});save()})()`);
  await M.save();
  M.ev(`(()=>{const t=S.tasks.find(x=>x.judul.startsWith('Tugas yang akan'));S.tasks=S.tasks.filter(x=>x!==t);S.batal.unshift({...t,batalOleh:me.id,batalPada:new Date().toISOString(),batalAlasan:'digabung ke 1.3-1',batalStatus:t.status});save()})()`);
  await M.save();
  const b = (await sql("select * from tugas where judul like 'Tugas yang akan%'"))[0];
  ok('pembatalan = status batal + alasan, tugas tidak terhapus', b && b.status === 'batal' && b.alasan_batal === 'digabung ke 1.3-1' && b.no === 2, b);
  await M.refresh();
  ok('setelah muat ulang: tugas batal muncul di S.batal', M.ev('S.batal.length') === 1 && M.ev('S.tasks.length') === 1);
  // hapus arahan & tautan oleh Super Admin
  M.ev(`S.tautan=S.tautan.filter(x=>!/kontrak/.test(x.url));save()`); await M.save();
  ok('hapus tautan tersinkron', (await sql('select * from tautan')).length === 2, M.ctx.errors);
  // pengguna: Manager mengubah nomor WA & jabatan Isna
  M.ev(`Object.assign(uById(${JSON.stringify(U.isna)}),{jabatan:'Officer Renstra Bio',grup:['g1']});save()`); await M.save();
  const pi = (await sql('select * from pengguna where id=$1', [U.isna]))[0];
  ok('profil Isna: jabatan + portofolio fokus (no_wa tidak disentuh)', pi.jabatan === 'Officer Renstra Bio' && pi.no_wa === null && (await sql('select * from pengguna_portofolio')).length === 1, M.ctx.errors);
  { const v = (await asUser(U.vp, c => c.query("select kode,kode_tugas,pic,status,kolom,status_label from v_tugas where status_lama='done'"))).rows[0];
    ok('v_tugas siap dipakai (kode + nama PIC + status closed + kolom selesai)', v?.kode === '1.3-1' && v.kode_tugas === '1.3-1' && v.status === 'closed' && v.kolom === 'selesai', v); }

  console.log('Konsistensi akhir');
  for (const x of [M, I, V, F, T]) { await x.refresh(); }
  ok('semua browser: data lokal = server (tanpa selisih)', [M, I, V, F, T].every(x => x.diffCount() === 0), [M, I, V, F, T].map(x => x.diffCount()));
  ok('semua browser melihat jumlah tugas yang sama', new Set([M, I, V, F, T].map(x => x.ev('S.tasks.length+S.batal.length'))).size === 1);
  ok('tanpa galat tersisa', [M, I, V, F, T].every(x => x.ctx.errors.length === 0), [M, I, V, F, T].map(x => x.ctx.errors));
  console.log(`\n${pass} lulus, ${fail} gagal`); await pool.end(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
