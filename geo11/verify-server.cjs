'use strict'
// Standalone verification only. This file and fixture rows are never loaded by the app.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path')
const {DatabaseSync}=require('node:sqlite')
const {selection,summary}=require('./routing.cjs')
const files=['index.html','page.css','page.js','sites.js','core.js','picker.js','basemap.js','geo11.css','wuhan.js','vendor/leaflet.js','vendor/leaflet.css']
const types={html:'text/html',js:'text/javascript',css:'text/css'}
function start(port=28111){
 const db=new DatabaseSync(':memory:')
 db.exec('CREATE TABLE fixtures(u INTEGER PRIMARY KEY,serviceId TEXT,range INTEGER)')
 const codes='tech tech tech gate luojia south2 library plaza south quanye five hongyi guangba lake gui south3 tian museum hubin news'.split(' ')
 codes.forEach((id,i)=>db.prepare('INSERT INTO fixtures VALUES(?,?,?)').run(i+1,id,i===9?150:700))
 const people=db.prepare('SELECT * FROM fixtures').all().map(row=>({...row,enabled:true,online:true}))
 const app=http.createServer(async(req,res)=>{
   const respond=(status,obj)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(obj))}
   res.setHeader('Cache-Control','no-store')
   res.setHeader('X-Content-Type-Options','nosniff')
   res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
   res.setHeader('Permissions-Policy','geolocation=(self)')
   res.setHeader('Referrer-Policy','no-referrer')
   const host=req.headers.host
   if(!['127.0.0.1:'+port,'localhost:'+port].includes(host))return respond(400,{error:'请使用本机地址。'})
   try{
     if(req.method==='GET'){
       const name=req.url==='/'?'index.html':req.url.slice(1)
       if(!files.includes(name))return respond(404,{error:'找不到该资源。'})
       const body=fs.readFileSync(path.join(__dirname,name))
       res.writeHead(200,{'Content-Type':types[name.split('.').pop()]+'; charset=utf-8'});return res.end(body)
     }
     if(req.method!=='POST'||req.url!=='/preview'||req.headers.origin!=='http://'+host||req.headers['content-type']!=='application/json')return respond(403,{error:'请从本页操作。'})
     let raw=''
     for await(const buf of req){raw+=buf;if(raw.length>256)return respond(413,{error:'请仅提交公共点编号。'})}
     const handoffId=selection(JSON.parse(raw),'handoff')
     return respond(200,summary({people,handoffId,owner:0,asked:[]}))
   }catch{return respond(400,{error:'只允许查询已确认的公共交接点，请重新选择。'})}
 })
 app.on('close',()=>db.close())
 return app.listen(port,'127.0.0.1')
}
module.exports={start}
if(require.main===module){
 const port=Number(process.env.GEO11_PORT||28111)
 start(port).on('listening',()=>console.log('http://127.0.0.1:'+port+'/'))
}
