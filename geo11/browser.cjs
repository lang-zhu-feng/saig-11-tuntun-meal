'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const {chromium}=require('playwright'),{start}=require('./verify-server.cjs')
const port=Number(process.env.GEO11_PORT||28111),url='http://127.0.0.1:'+port+'/'
const output=path.join(__dirname,'evidence')
fs.mkdirSync(output,{recursive:true})
const report={time:new Date().toISOString(),scope:'独立模块，本机隔离端口和内存 SQLite，20 份虚拟规则。允许定位使用 Edge 自动化坐标，未使用真实设备位置。',unit:require('./test.cjs'),browser:[],api:[],errors:[]}
const pass=label=>{console.log('通过',label);report.browser.push(label)}
let browser,server
const wait=(p,sel,text)=>p.waitForFunction(([s,t])=>document.querySelector(s)?.textContent.includes(t),[sel,text])
const click=(p,s)=>p.locator(s).first().click()
const select=(p,id)=>p.selectOption('.g11-edit select',id)
const confirm=p=>click(p,'.g11-save')
const choose=async(p,id)=>{await select(p,id);await confirm(p)}
const width=async p=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'横向溢出')
async function shot(p,name){
 await p.mouse.move(1,1);await p.evaluate(()=>window.scrollTo(0,0))
 await p.waitForTimeout(360);await width(p)
 await p.screenshot({path:path.join(output,name+'.png'),fullPage:true})
}
async function page(opts={},hook){
 const ctx=await browser.newContext({viewport:{width:1366,height:1024},...opts})
 const p=await ctx.newPage()
 p.setDefaultTimeout(6500)
 p.on('pageerror',e=>report.errors.push(e.message))
 p.on('request',r=>{
   if(!r.url().startsWith(url)&&!r.url().startsWith('http://geo11.invalid/'))report.errors.push('非本地请求')
   if(r.method()==='POST'){
     if(!r.url().endsWith('/preview'))report.errors.push('未知请求')
     const body=r.postDataJSON()
     if(Object.keys(body).sort().join(',')!=='confirmed,kind,siteId'||body.confirmed!==true||body.kind!=='handoff'||!require('./core.js').sites.find(s=>s.id===body.siteId))report.errors.push('提交了非预期字段')
     else report.api.push(body)
   }
 })
 if(hook)await hook(p,ctx)
 await p.goto(url)
 return p
}
async function main(){
 server=start(port)
 await require('node:events').once(server,'listening')
 browser=await chromium.launch({channel:'msedge',args:['--no-proxy-server']})
 report.edge=browser.version()
 const near={latitude:30.53440123,longitude:114.35513091,accuracy:12}
 const a=await page({permissions:['geolocation'],geolocation:near},async p=>{
   await p.addInitScript(()=>{
     const g=navigator.geolocation,original=g.getCurrentPosition.bind(g)
     window.requestCount=0
     g.getCurrentPosition=(...args)=>{window.requestCount++;return original(...args)}
     g.watchPosition=()=>{throw Error('禁止持续定位')}
   })
 })
 assert.equal(await a.evaluate(()=>window.requestCount),0)
 assert.equal(await a.locator('.g11-pin').count(),23)
 assert(await a.locator('.g11-map canvas').count()>=4)
 assert(await a.evaluate(()=>[...document.querySelectorAll('.g11-map canvas')].some(tile=>{
   const pixels=tile.getContext('2d').getImageData(0,0,256,256).data
   const palette=new Set()
   for(let i=0;i<pixels.length;i+=148)palette.add(pixels.slice(i,i+3).join())
   return palette.size>20
 })))
 await confirm(a);await wait(a,'.g11-check','请先')
 assert(await a.locator('.g11-edit select').evaluate(x=>x===document.activeElement))
 await click(a,'.g11-geo')
 await wait(a,'.g11-ref','科技门外')
 assert.equal(await a.inputValue('.g11-edit select'),'')
 assert.equal(report.api.length,0)
 await shot(a,'01-本机地标参考')
 await click(a,'.g11-ref button')
 assert.equal(report.api.length,0)
 await confirm(a);await wait(a,'#summary','3 位')
 assert.equal(await a.locator('.leaflet-overlay-pane path').count(),3)
 assert.deepEqual(await a.locator('.bar strong').allTextContents(),['3 人','8 人','13 人'])
 await shot(a,'02-科技门三轮')
 const marker='.g11-pin[title="科技门外"]'
 const before=await a.locator(marker).boundingBox()
 const box=await a.locator('.g11-map').boundingBox()
 await a.mouse.move(box.x+180,box.y+155);await a.mouse.down()
 await a.mouse.move(box.x+268,box.y+198,{steps:20});await a.mouse.up()
 await a.waitForTimeout(430)
 const after=await a.locator(marker).boundingBox()
 assert(Math.abs(after.x-before.x)>35)
 await click(a,'.g11-fit');await a.waitForTimeout(270)
 const px=()=>a.locator('.leaflet-overlay-pane path').first().evaluate(e=>e.getBoundingClientRect().width)
 const small=await px()
 await click(a,'.leaflet-control-zoom-in');await a.waitForTimeout(330)
 assert(await px()>small*1.5)
 await click(a,'.leaflet-control-zoom-out');await a.waitForTimeout(320)
 await click(a,'[data-round="2"]');await wait(a,'#summary','8 位')
 await click(a,'[data-round="3"]');await wait(a,'#summary','13 位')
 await click(a,'[data-kind="service"]')
 await click(a,'.g11-pin[title="校大门站旁"]');await confirm(a)
 await wait(a,'#distance','259 米')
 assert.equal(report.api.length,1)
 await choose(a,'gui');await wait(a,'#distance','超出')
 await click(a,'[data-kind="handoff"]')
 await select(a,'hubin');await wait(a,'#handoff','尚未确认')
 assert.equal(await a.locator('.bar').count(),0)
 await confirm(a);await wait(a,'#summary','1 位')
 assert.deepEqual(await a.locator('.bar strong').allTextContents(),['1 人','2 人','3 人'])
 await shot(a,'03-湖滨改点')
 assert(await a.evaluate(()=>{
   const frame=document.querySelector('.g11-map').getBoundingClientRect()
   const tips=[...document.querySelectorAll('.g11-tip:not([hidden])')]
   return tips.length===2&&tips.every(el=>el.getBoundingClientRect().left>=frame.left&&el.getBoundingClientRect().right<=frame.right)
 }))
 assert.equal(await a.evaluate(()=>window.requestCount),1)
 assert(await a.evaluate(()=>localStorage.length===0&&sessionStorage.length===0&&!document.cookie))
 const html=await a.content()
 for(const k of ['latitude','longitude'])assert(!html.includes(String(near[k])))
 pass('底图真实像素、地图拖动、控件缩放、3 个范围圈、地图点选及列表修正，科技门与湖滨人数分别为 3/8/13 和 1/2/3')
 pass('空选聚焦后修正，自动化允许定位只推荐地标，手选和服务点均未发请求。无应用存储及页面精确定位')
 await a.context().setGeolocation({latitude:40,longitude:116,accuracy:10})
 await click(a,'.g11-geo');await wait(a,'.g11-ref','范围内')
 assert.equal(await a.inputValue('.g11-edit select'),'hubin')
 await a.context().setGeolocation({...near,accuracy:500})
 await click(a,'.g11-geo');await wait(a,'.g11-ref','误差较大')
 await a.reload();await wait(a,'#handoff','尚未确认')
 assert.equal(await a.evaluate(()=>window.requestCount),0)
 pass('自动化武汉外、精度不足保留手选，刷新后不主动定位、不恢复未保存选择')
 const m=await page({viewport:{width:375,height:812},isMobile:true,hasTouch:true},async(p,ctx)=>{
   const cdp=await ctx.newCDPSession(p)
   await cdp.send('Browser.setPermission',{permission:{name:'geolocation'},setting:'denied',origin:url.slice(0,-1),browserContextId:(await cdp.send('Target.getTargetInfo')).targetInfo.browserContextId})
 })
 await m.tap('.g11-geo');await wait(m,'.g11-ref','未获定位权限')
 await shot(m,'04-手机拒绝定位')
 await choose(m,'tech');await wait(m,'#summary','3 位')
 await click(m,'[data-kind="service"]');await choose(m,'plaza')
 await wait(m,'#distance','346 米')
 await click(m,'[data-round="2"]');await wait(m,'#summary','8 位')
 await shot(m,'05-手机双点')
 await m.setViewportSize({width:320,height:780});await width(m)
 await m.context().setOffline(true)
 await wait(m,'.g11-net','离线')
 await click(m,'[data-kind="handoff"]')
 await choose(m,'library');await wait(m,'#summary','重试')
 await wait(m,'#handoff','图书馆')
 await shot(m,'06-断网手选')
 assert(await m.evaluate(()=>[...document.querySelectorAll('.g11-rings button')].every(b=>b.scrollWidth<=b.clientWidth&&b.offsetHeight<48)))
 await m.context().setOffline(false)
 await m.waitForFunction(()=>navigator.onLine)
 await click(m,'#retry');await wait(m,'#summary','1 位')
 pass('Edge 权限拒绝，375/320 px 无横向溢出，断网保留手选，恢复后重试成功')
 const h=await page({viewport:{width:390,height:824},isMobile:true},async p=>{
   await p.route('http://geo11.invalid/**',async r=>{
     const u=new URL(r.request().url())
     const response=await fetch(url+(u.pathname==='/'?'index.html':u.pathname.slice(1)))
     await r.fulfill({status:response.status,contentType:response.headers.get('content-type'),body:Buffer.from(await response.arrayBuffer())})
   })
 })
 await h.goto('http://geo11.invalid/')
 assert.equal(await h.evaluate(()=>isSecureContext),false)
 await click(h,'.g11-geo');await wait(h,'.g11-ref','不安全')
 await select(h,'tech');await wait(h,'.g11-check','待确认')
 await shot(h,'07-手机HTTP提示')
 pass('浏览器拦截的非安全 HTTP 域名仅由本机返还页面，无法定位时仍能手动选点')
 const late=await page({},p=>p.addInitScript(()=>{
   navigator.geolocation.getCurrentPosition=(f,err)=>{window.late=f;window.timeout=err}
 }))
 await click(late,'.g11-geo');await click(late,'.g11-ref button')
 await late.evaluate(x=>late({coords:x}),near)
 assert.equal(await late.textContent('.g11-ref'),'')
 await click(late,'.g11-geo');await late.evaluate(()=>window.timeout({code:3}))
 await wait(late,'.g11-ref','超时')
 await click(late,'.g11-geo');await select(late,'hubin')
 await late.evaluate(x=>window.late({coords:x}),near)
 assert.equal(await late.inputValue('.g11-edit select'),'hubin')
 assert.equal(await late.textContent('.g11-ref'),'')
 pass('取消、超时重试及手选后迟到的定位回调均不覆盖用户选择')
 await click(late,'.g11-geo');await late.evaluate(x=>window.late({coords:x}),near)
 await click(late,'.g11-ref button:last-child')
 assert.equal(await late.textContent('.g11-ref'),'')
 assert.equal(await late.inputValue('.g11-edit select'),'hubin')
 const fixed=await late.evaluate(x=>{
   const host=document.body.appendChild(document.createElement('div'))
   host.style.width='290px'
   const picker=Geo11.create(host,{kind:'service',fixedKind:true,round:2,lockRound:true,initial:{handoff:'gate',service:'tech'}})
   const locked=[...host.querySelectorAll('[data-round]')].every(b=>b.disabled)
   picker.choose('gate')
   const invalid=picker.get()===null
   picker.confirm()
   const detail=host.querySelector('.g11-detail').textContent
   const dual=!!host.querySelector('.g11-dot.both')
   const round=host.querySelector('.g11-badge').textContent
   let blocked=false
   try{picker.switchKind('handoff')}catch{blocked=true}
   const geo=host.querySelector('.g11-geo'),ref=host.querySelector('.g11-ref')
   geo.click();picker.destroy();window.late({coords:x})
   return locked&&invalid&&dual&&blocked&&round.includes('350')&&detail.includes(' 0 米')&&!host.children.length&&!ref.textContent
 },near)
 assert(fixed)
 pass('清除定位参考、固定角色及轮次、两点重合、组件销毁后忽略迟到定位')
 let resume,arrived
 const held=new Promise(ok=>{resume=ok}),received=new Promise(ok=>{arrived=ok})
 const slow=await page({},p=>p.route('**/preview',async r=>{
   if(r.request().postDataJSON().siteId!=='tech')return r.continue()
   arrived();await held
   await r.fulfill({json:{counts:[3,8,13]}}).catch(()=>{})
 }))
 await choose(slow,'tech');await received
 await choose(slow,'hubin');await wait(slow,'#summary','1 位')
 resume();await slow.waitForTimeout(250)
 assert.deepEqual(await slow.locator('.bar strong').allTextContents(),['1 人','2 人','3 人'])
 pass('改点后迟到的旧人数不会覆盖新选点')
 const missing=await page({},p=>p.route('**/wuhan.js',r=>r.abort()))
 await wait(missing,'#picker','底图未载入');await choose(missing,'tech');await wait(missing,'#summary','3 位')
 pass('底图文件缺失时保留选点列表与筛选')
 const post=async body=>fetch(url+'preview',{method:'POST',headers:{'content-type':'application/json',origin:url.slice(0,-1)},body:JSON.stringify(body)})
 for(const q of [{confirmed:false},{siteId:'bad'},{coords:[0,0]},{kind:'service'}]){
   assert.equal((await post({kind:'handoff',siteId:'tech',confirmed:true,...q})).status,400)
 }
 const ok=await post({kind:'handoff',siteId:'tech',confirmed:true})
 assert.deepEqual(await ok.json(),{counts:[3,8,13]})
 pass('预览接口拒绝未确认、无效编号、坐标字段、错误位置类型，响应只有各轮人数')
 assert.deepEqual(report.errors,[])
 fs.writeFileSync(path.join(output,'results.json'),JSON.stringify(report,null,2))
}
main().catch(e=>{console.error(e,report.errors);process.exitCode=1}).finally(async()=>{await browser?.close();server?.close()})
