// Server uji UI: menyajikan file dashboard apa adanya, tetapi vendor/supabase.js diganti klien tiruan
// yang meneruskan setiap query ke Postgres lokal (sebagai role authenticated + JWT pengguna).
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const { Pool } = require('pg');
const pool = new Pool({ host: 'localhost', user: 'postgres', password: 'pg', database: 'spb', max: 4 });
const ROOT = path.join(__dirname, '..'), PORT = +process.env.PORT || 8790;
const qi = s => '"' + String(s).replace(/"/g, '') + '"';
async function run(uid, b) {
  const T = 'public.' + qi(b.t), p = [], where = () => { const w = Object.entries(b.f || {}).map(([k, v]) => { p.push(v); return `${qi(k)} = $${p.length}`; }); return w.length ? ' where ' + w.join(' and ') : ''; };
  let q;
  if (b.op === 'select') q = `select * from ${T}${where()}${b.ord ? ' order by ' + qi(b.ord[0]) + (b.ord[1] ? ' desc' : '') : ''}${b.lim ? ' limit ' + (+b.lim) : ''}${b.off ? ' offset ' + (+b.off) : ''}`;
  else if (b.op === 'insert' || b.op === 'upsert') {
    const cols = [...new Set(b.rows.flatMap(Object.keys))].map(qi).join(','); p.push(JSON.stringify(b.rows));
    q = `insert into ${T} (${cols}) select ${cols} from json_populate_recordset(null::${T}, $1)`;
    if (b.op === 'upsert') q += ` on conflict (${b.conf.split(',').map(qi).join(',')}) do update set ${cols.split(',').map(c => `${c}=excluded.${c}`).join(',')}`;
    if (b.ret) q += ' returning *';
    else return runPlain(uid, q, p);
  } else if (b.op === 'update') { const cols = Object.keys(b.ch).map(qi); p.push(JSON.stringify(b.ch)); q = `update ${T} set (${cols.join(',')}) = (select ${cols.join(',')} from json_populate_record(null::${T}, $1))${where()} returning *`; }
  else if (b.op === 'delete') q = `delete from ${T}${where()} returning *`;
  else if (b.op === 'rpc') { // argumen bernama seperti PostgREST: fn(p_a => $1, p_b => $2)
    const ks = Object.keys(b.args || {});
    ks.forEach(k => { const v = b.args[k]; p.push(v !== null && typeof v === 'object' && !(Array.isArray(v) && v.every(x => x === null || typeof x !== 'object')) ? JSON.stringify(v) : v); }); // larik nilai (uuid[]) dikirim apa adanya
    q = `select public.${qi(b.fn)}(${ks.map((k, i) => `${qi(k)} => $${i + 1}`).join(', ')}) as v`;
  }
  const c = await pool.connect();
  try {
    await c.query('begin');
    if (uid) { await c.query('set local role authenticated'); await c.query("select set_config('request.jwt.claims',$1,true)", [JSON.stringify({ sub: uid, role: 'authenticated' })]); }
    else await c.query('set local role anon');
    const r = await c.query(`with x as (${q}) select coalesce(json_agg(x),'[]')::text j from x`, p);
    await c.query('commit');
    return { data: JSON.parse(r.rows[0].j) };
  } catch (e) { await c.query('rollback'); return { error: { message: e.message } }; } finally { c.release(); }
}
async function runPlain(uid, q, p) {
  const c = await pool.connect();
  try {
    await c.query('begin');
    if (uid) { await c.query('set local role authenticated'); await c.query("select set_config('request.jwt.claims',$1,true)", [JSON.stringify({ sub: uid, role: 'authenticated' })]); }
    else await c.query('set local role anon');
    await c.query(q, p); await c.query('commit'); return { data: [] };
  } catch (e) { await c.query('rollback'); return { error: { message: e.message } }; } finally { c.release(); }
}
async function admin(uid, b) { // tiruan Edge Function admin-pengguna
  const me = (await pool.query('select peran,aktif from pengguna where id=$1', [uid])).rows[0];
  if (!me || me.peran !== 'superadmin' || !me.aktif) return { error: { message: 'Hanya Super Admin' } };
  const temp = 'Sementara' + crypto.randomInt(100, 999);
  if (b.aksi === 'buat') {
    const dom = 'plnepi.co.id';
    const id = (await pool.query('insert into auth.users(email,raw_user_meta_data) values($1,$2) returning id', [b.username + '@' + dom, { username: b.username, nama: b.nama }])).rows[0].id;
    await pool.query('update pengguna set username=$2,nama=$3,jabatan=$4,peran=$5,aktif=true,wajib_ganti_password=true where id=$1', [id, b.username, b.nama, b.jabatan || '', b.peran]);
    for (const g of b.grup || []) await pool.query('insert into pengguna_portofolio values($1,$2)', [id, g]);
    return { data: { id, password_sementara: temp } };
  }
  if (b.aksi === 'reset_password') { await pool.query('update pengguna set wajib_ganti_password=true where id=$1', [b.id]); return { data: { password_sementara: temp } }; }
  if (b.aksi === 'set_aktif') { await pool.query('update pengguna set aktif=$2 where id=$1', [b.id, b.aktif]); return { data: { ok: true } }; }
  return { error: { message: 'aksi?' } };
}
const MOCK = `
var supabase=(function(){
  const post=(u,b)=>fetch(u,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b)}).then(r=>r.json());
  const sess=()=>{try{return JSON.parse(localStorage.getItem('spb-auth'))}catch(e){return null}};
  class Q{constructor(t){this.b={t,op:'select',f:{}};this.ret=false}
    select(){if(this.b.op!=='select')this.ret=true;return this} range(a,z){this.b.off=a;this.b.lim=z-a+1;return this}
    order(c,o){this.b.ord=[c,o&&o.ascending===false];return this} limit(n){this.b.lim=n;return this}
    insert(r){this.b.op='insert';this.b.rows=[].concat(r);return this} upsert(r,o){this.b.op='upsert';this.b.rows=[].concat(r);this.b.conf=o.onConflict;return this}
    update(c){this.b.op='update';this.b.ch=c;return this} delete(){this.b.op='delete';return this}
    match(o){Object.assign(this.b.f,o);return this} eq(k,v){this.b.f[k]=v;return this} single(){this.one=true;return this}
    then(a,z){const s=sess();return post('/__q',{uid:s&&s.user.id,b:Object.assign({},this.b,{ret:this.ret})}).then(r=>{if(r.error)return{data:null,error:r.error};if(this.b.op!=='select'&&!this.ret)return{data:null,error:null};return{data:this.one?r.data[0]:r.data,error:this.one&&!r.data.length?{message:'not found'}:null}}).then(a,z)}}
  return {createClient:()=>({
    from:t=>new Q(t),
    rpc:(fn,args)=>{const s=sess();return post('/__q',{uid:s&&s.user.id,b:{op:'rpc',fn,args}}).then(r=>({data:r.data?r.data[0].v:null,error:r.error||null}))},
    auth:{getSession:async()=>({data:{session:sess()}}),
      signInWithPassword:async({email,password})=>{const r=await post('/__login',{email,password});if(r.error)return{data:{},error:r.error};localStorage.setItem('spb-auth',JSON.stringify(r.session));return{data:{session:r.session,user:r.session.user},error:null}},
      updateUser:async()=>({data:{},error:null}),signOut:async()=>{localStorage.removeItem('spb-auth');return{}}},
    functions:{invoke:async(n,{body})=>{const s=sess();const r=await post('/__fn',{uid:s&&s.user.id,b:body});return r.error?{data:null,error:{message:r.error.message,context:{json:async()=>({error:r.error.message})}}}:{data:r.data,error:null}}},
    channel:()=>({on(){return this},subscribe(){}})
  })}})();`;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
http.createServer(async (req, res) => {
  const url = req.url.split('?')[0];
  if (req.method === 'POST') {
    let body = ''; for await (const ch of req) body += ch; const j = JSON.parse(body); let out;
    if (url === '/__q') out = await run(j.uid, j.b);
    else if (url === '/__fn') out = await admin(j.uid, j.b);
    else if (url === '/__login') { const u = (await pool.query('select id from auth.users where email=$1', [j.email])).rows[0]; out = u && j.password === 'Rahasia123' ? { session: { user: { id: u.id, email: j.email } } } : { error: { message: 'Invalid login credentials' } }; }
    res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify(out));
  }
  if (url === '/vendor/supabase.js') { res.writeHead(200, { 'content-type': 'text/javascript' }); return res.end(MOCK); }
  if (url === '/config.js') { res.writeHead(200, { 'content-type': 'text/javascript' }); return res.end("window.SPB_CONFIG={url:'http://lokal.test',key:'uji'};"); }
  const f = path.join(ROOT, url === '/' ? 'index.html' : url);
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
}).listen(PORT, () => console.log('ui-server ' + PORT));
