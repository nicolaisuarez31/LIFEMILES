// Servidor sin dependencias: autenticación y datos protegidos en el servidor.
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const PORT=process.env.PORT||3000,USER=process.env.APP_USER||'eficacia';
// Contraseña guardada solo como hash scrypt (salt:hash). Para cambiarla: node hash.js NUEVA_CLAVE y definir APP_PASS_HASH.
const PASS_HASH=process.env.APP_PASS_HASH||'836ea4cb1d49e948d86c38dd7481b550:6c4bc9ecc864239206ba31053d9ed3073a20c9752df3c36f5df0a36151479e098ca8a7475069436e8317159461f4f02ba32a356df4145ede0289f8b50e508193';
const CSV=path.join(__dirname,'data','encuestas.csv'),TTL=8*3600e3,sessions=new Map(),fails=new Map();
const ok=(a,b)=>a.length===b.length&&crypto.timingSafeEqual(Buffer.from(a),Buffer.from(b));
function checkPass(p){const[s,h]=PASS_HASH.split(':');const d=crypto.scryptSync(p,Buffer.from(s,'hex'),64).toString('hex');return ok(d,h)}
const H={'Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'",'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','Cache-Control':'no-store'};
const send=(res,c,b,t='text/html; charset=utf-8',x={})=>{res.writeHead(c,{...H,'Content-Type':t,...x});res.end(b)};
const cookies=r=>Object.fromEntries((r.headers.cookie||'').split(';').filter(Boolean).map(c=>{const i=c.indexOf('=');return[c.slice(0,i).trim(),c.slice(i+1)]}));
function session(r){const id=cookies(r).sid,s=id&&sessions.get(id);if(s&&s.exp>Date.now())return s;if(s)sessions.delete(id);return null}
const secure=r=>process.env.NODE_ENV==='production'||r.headers['x-forwarded-proto']==='https';
const ck=(r,v,age)=>`sid=${v}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${age}${secure(r)?'; Secure':''}`;
function body(r){return new Promise((ok,no)=>{let d='';r.on('data',c=>{d+=c;if(d.length>5e3){no();r.destroy()}});r.on('end',()=>ok(d))})}
// CSV (latin-1, separador ;) -> un registro por reporte diario
function parse(t){const R=[];let f='',row=[],q=false;for(let i=0;i<t.length;i++){const c=t[i];if(q){if(c=='"'){if(t[i+1]=='"'){f+='"';i++}else q=false}else f+=c}else if(c=='"')q=true;else if(c==';'){row.push(f);f=''}else if(c=='\n'){row.push(f.replace(/\r$/,''));R.push(row);row=[];f=''}else f+=c}if(f||row.length){row.push(f);R.push(row)}return R}
let cache=null,mt=0;
function data(){const m=fs.statSync(CSV).mtimeMs;if(cache&&m===mt)return cache;mt=m;const R=parse(fs.readFileSync(CSV,'latin1')),h=R[0].map(x=>x.trim()),ix=n=>h.indexOf(n),g={};
for(const r of R.slice(1)){if(r.length<h.length)continue;const id=r[ix('ID RUTA')];(g[id]=g[id]||{rows:[]}).rows.push(r)}
cache=Object.values(g).map(({rows})=>{const a=rows[0],[d,m2,y]=a[ix('FECHA INICIAL')].split('/'),q={};rows.forEach(r=>q[+r[ix('ORDEN PREGUNTA')]]=r[ix('RESPUESTA 2')]);
const n=k=>q[k]!==undefined&&q[k]!==''?parseFloat(q[k].replace(/,/g,'')):null,o={d:`${y}-${m2.padStart(2,'0')}-${d.padStart(2,'0')}`,mes:a[ix('MES')].trim(),u:a[ix('NOMBRE ASESOR')],ph:/\.jpg$/i.test(q[10]||'')?1:0};
[1,2,3,4,5,6,7,8,9,11].forEach(k=>o['q'+k]=n(k));return o}).sort((x,y)=>x.d<y.d?-1:1);return cache}
http.createServer(async(req,res)=>{try{const url=req.url.split('?')[0],s=session(req);
if(req.method==='POST'&&url==='/login'){const ip=req.headers['x-forwarded-for']?.split(',')[0]||req.socket.remoteAddress,f=fails.get(ip)||{n:0,t:0};
if(f.n>=5&&Date.now()-f.t<9e5)return send(res,429,JSON.stringify({error:'Demasiados intentos. Intente en 15 minutos.'}),'application/json');
let b={};try{b=JSON.parse(await body(req))}catch{}
const good=typeof b.user==='string'&&typeof b.pass==='string'&&ok(b.user,USER.padEnd(b.user.length>USER.length?b.user.length:USER.length))&&b.user===USER&&checkPass(b.pass);
if(!good){fails.set(ip,{n:f.n+1,t:Date.now()});return send(res,401,JSON.stringify({error:'Usuario o contraseña incorrectos.'}),'application/json')}
fails.delete(ip);const id=crypto.randomBytes(32).toString('hex');sessions.set(id,{exp:Date.now()+TTL});return send(res,200,'{"ok":true}','application/json',{'Set-Cookie':ck(req,id,TTL/1000)})}
if(req.method==='POST'&&url==='/logout'){const id=cookies(req).sid;sessions.delete(id);return send(res,200,'{"ok":true}','application/json',{'Set-Cookie':ck(req,'',0)})}
if(url==='/api/data'){if(!s)return send(res,401,'{"error":"No autorizado"}','application/json');return send(res,200,JSON.stringify(data()),'application/json')}
if(url==='/'||url==='/index.html')return send(res,200,fs.readFileSync(path.join(__dirname,s?'private/dashboard.html':'public/login.html')));
send(res,404,'No encontrado','text/plain')}catch(e){console.error(e);send(res,500,'Error interno','text/plain')}}).listen(PORT,()=>console.log('Servidor en puerto '+PORT));
