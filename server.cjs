'use strict'
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const {port,host,projects,fixtures,shared}=require('./config.cjs')
const n=11,json=JSON.stringify
const {db,run,one,rows,tables,all,get,put,transact}=require('./storage.cjs')
function validate(fields){
 if(Object.keys(fields).length)throw Object.assign(Error(Object.values(fields)[0]),{expected:true,fields})
}
const uid=()=>crypto.randomUUID(),hash=x=>crypto.createHash('sha256').update(x).digest('hex')
function check(ok,msg='当前身份或状态不能执行此操作'){if(!ok)throw Object.assign(new Error(msg),{expected:true})}
function str(v,max=60){check(typeof v==='string'&&v.trim()&&v.length<=max&&!/\d{11}/.test(v),'请填写虚拟内容，最多 '+max+' 字，不含联系方式');return v.trim()}
function amount(v,min=0,max=5000){check(/^\d{1,6}(\.\d{1,2})?$/.test(String(v))&&['number','string'].includes(typeof v),'积分最多两位小数');const x=Math.round(Number(v)*100);check(x>=min&&x<=max,'积分范围 '+min/100+' 至 '+max/100);return x}
const app=require('./logic.cjs')({validate,inform:m=>members.meal(m),db,run,one,rows,tables,all,get,put,uid,check,str,amount})
const members=require('./members.cjs')({validate,db,one,run,rows,get,put,hash,check,issue,transact,app})
const tick=()=>transact(()=>app.tick?.(Date.now()))
tick();setInterval(()=>{try{tick()}catch(e){console.error(e.code)}},500).unref()
tables('rooms')
function issue(who,room,now){
 const token=crypto.randomBytes(24).toString('hex')
 run('delete from sessions where until<?',now)
 run('delete from rooms where k not in (select hash from sessions)')
 run('insert into sessions values(?,?,?)',hash(token),who,now+28800000)
 if(room)put('rooms',hash(token),room)
 return {token}
}
function api(p,token){
 const now=Date.now()
 if(p.op==='login'){
   check(fixtures,'请先注册或登录。')
   check(Number.isInteger(p.who)&&app.users[p.who])
   if(p.demo===true)check(p.who===0)
   return issue(p.who,p.demo===true?crypto.randomUUID():'',now)
 }
 const a=one('select who from sessions where hash=? and until>?',hash(token),now)
 check(a&&(a.who>=20||fixtures),'会话已结束，请重新登录。')
 const u=a.who,room=get('rooms',hash(token))||''
 if(p.op==='switch'){
   check(fixtures&&!shared)
   check(room&&Number.isInteger(p.who)&&app.canSwitch(room,p.who),'仅可切换至本次演练中受邀的主人')
   run('delete from sessions where hash=?',hash(token))
   return issue(p.who,room,now)
 }
 if(p.op==='logout'){
   run('delete from sessions where hash=?',hash(token))
   if(u>=20&&!one('select 1 from sessions where who=? and until>?',u,now)){
     run('delete from leases where k=?',String(u))
     run('update agents set seen=0 where u=?',u)
   }
   return {}
 }
 const n=p.project??11
 check(Number.isInteger(n)&&Object.hasOwn(members.projects,n)&&(u>=20||n===11))
 if(p.op==='state'){
   if(u<20)return {u,users:app.users,...app.view(u,now,room)}
   return {u,...(n===11?app.view(u,now,''):{}),...members.state(u,n,now)}
 }
 check(typeof p.mid==='string'&&/^[a-zA-Z0-9-]{6,80}$/.test(p.mid)&&/^[a-zA-Z]{2,20}$/.test(p.op),'需要合法消息编号和操作')
 const old=one('select * from receipts where mid=?',p.mid),digest=hash(json(room?[room,p]:p))
 if(old){check(old.who===u&&old.digest===digest,'消息编号已使用');return JSON.parse(old.result)}
 const shared=n!==11||['read','chat','settings'].includes(p.op)
 if(shared)check(u>=20)
 const v=(shared?members.act(u,n,p,now):app.act(u,p,now,room))||{ok:true}
 run('insert into receipts values(?,?,?,?)',p.mid,u,digest,json(v))
 run('insert into audit(at,who,op,mid) values(?,?,?,?)',now,u,p.op,p.mid)
 return v
}
const types={'/negotiation.js':'negotiation.js','/protocol.md':'JSON协议.md','/meal.schema.json':'meal.schema.json','/space.js':'space.js','/':'index.html','/main.js':'main.js','/ui.js':'ui.js','/style.css':'style.css','/dolphin.svg':'dolphin.svg'}
for(const f of ['vendor/leaflet.css','vendor/leaflet.js','sites.js','core.js','wuhan.js','basemap.js','picker.js','geo11.css'])types['/geo11/'+f]='geo11/'+f
for(const f of ['validation.js','forms.js','theme.css','index.html'])types['/'+f]=f
check(host==='127.0.0.1'||/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)&&require('node:net').isIPv4(host),'请选择本机的局域网地址')
require('node:http').createServer(async(req,res)=>{
 res.setHeader('Permissions-Policy','geolocation=(self)')
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' blob: data:; frame-ancestors 'none'; style-src 'self' 'unsafe-inline'")
 res.setHeader('Content-Type','application/json; charset=utf-8')
 try{
   const h=req.headers.host
   check(h===host+':'+port||(host==='127.0.0.1'&&h==='localhost:'+port))
   if(req.method==='GET'){
    if(req.url==='/health')return res.end('tuntun'+n+'-ready')
    if(req.url==='/mode')return res.end(json({shared,fixtures,version:'R3'}))
    if(req.url==='/projects')return res.end(json(members.projects))
    if(req.url==='/accounts')return res.end(json(fixtures?app.users:[]))
    check(Object.hasOwn(types,req.url))
    const f=types[req.url]
    res.setHeader('Content-Type',({md:'text/plain',json:'application/json',html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml'})[f.split('.').at(-1)]+'; charset=utf-8')
    return res.end(fs.readFileSync(path.join(__dirname,f)))
   }
   if(req.method==='POST'&&req.url==='/events'){
     check(req.headers.origin==='http://'+h)
     return require('./push.cjs')({req,res,one,hash,check})
   }
   check(req.method==='POST'&&req.url==='/api'&&req.headers.origin==='http://'+h&&req.headers['content-type']==='application/json')
   let raw='';req.setEncoding('utf8');for await(const piece of req){raw+=piece;check(raw.length<=24000)}
   const p=JSON.parse(raw);check(p&&typeof p.op==='string')
   check(!Object.keys(p).some(k=>/^(lat|lon|lng|latitude|longitude|coords|position|accuracy|coordinates|serviceId|handoffId)$/i.test(k)),'只接收本人确认的公共点。')
   if(['register','signin','password'].includes(p.op))return res.end(json(await members.authenticate(p,req.socket.remoteAddress,req.headers['x-sandbox']||'')))
   tick()
   res.end(json(transact(()=>api(p,req.headers['x-sandbox']||''))))
 }catch(e){if(!e.expected)console.error(e.code||e.name);res.writeHead(400);res.end(json({fields:e.expected?e.fields:undefined,error:e.expected?e.message:'格式有误或暂时无法处理'}))}
}).listen(port,host,()=>console.log('http://'+host+':'+port))
