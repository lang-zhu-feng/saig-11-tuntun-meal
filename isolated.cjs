'use strict'
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path')
const {spawn}=require('node:child_process'),{once}=require('node:events')
const assert=require('node:assert/strict')
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const port=Number(process.env.MEAL_TEST_PORT||28111)
assert(port>=20000&&port<=65535)
const url='http://127.0.0.1:'+port
const work=fs.mkdtempSync(path.join(__dirname,'.check-'))
const dir=path.join(work,'app'),data=path.join(work,'data')
require('./release.cjs').copy(dir)
let server,browser
const errors=[]
const environment=extra=>({...process.env,TUNTUN_DATA:data,TUNTUN_PORT:String(port),TUNTUN_HOST:'127.0.0.1',TUNTUN_COMPAT:'0',TUNTUN_FIXTURES:'0',TUNTUN_HEADLESS:'1',TUNTUN_ROUND_MS:'90000',...extra})
async function start(extra={}){
 server=spawn(process.execPath,['server.cjs'],{cwd:dir,env:environment(extra),stdio:['ignore','pipe','inherit'],windowsHide:true})
 await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('隔离服务启动失败')})])
 assert.equal(await (await fetch(url+'/health')).text(),'tuntun11-ready')
}
async function stop(){
 if(server&&server.exitCode===null&&server.signalCode===null){const exited=once(server,'exit');server.kill();await exited}
 server=null
}
async function init(){
 await start()
 browser=await chromium.launch({channel:'msedge',args:['--no-proxy-server']})
 return browser.version()
}
async function finish(){
 await browser?.close();await stop()
 if(path.dirname(work)===__dirname&&path.basename(work).startsWith('.check-'))fs.rmSync(work,{recursive:true,force:true,maxRetries:5,retryDelay:300})
}
async function open(width=1280,colorScheme='light',suffix='/',height=900,options={}){
 const ctx=await browser.newContext({viewport:{width,height},colorScheme,isMobile:width<=390,hasTouch:width<=390,...options})
 const p=await ctx.newPage()
 p.setDefaultTimeout(9000)
 p.on('pageerror',e=>{errors.push(e.message);console.log('页面异常',e.message)})
 p.on('request',r=>{if(!r.url().startsWith(url+'/')&&!r.url().startsWith('blob:'))errors.push('外部请求')
   if(r.method()==='POST'&&r.url().endsWith('/api')&&/latitude|longitude|accuracy|30\.53440123|114\.35513091/i.test(r.postData()||''))errors.push('设备位置字段')})
 await p.goto(url+suffix)
 await p.waitForSelector('[name=nick]')
 return p
}
const key=(p,a)=>p.locator('[data-a="'+a+'"]:visible').first()
const field=(p,k)=>p.locator('[name="'+k+'"]:visible').first()
const fill=(p,k,v)=>field(p,k).fill(String(v))
const idle=p=>p.waitForFunction(()=>ready&&!busy)
async function click(p,a){
 await idle(p);await key(p,a).click();await idle(p)
}
const act=(p,op,data={})=>p.evaluate(([op,data])=>call(op,data),[op,data])
const sync=p=>click(p,'sync')
const state=p=>act(p,'state')
const wait=(p,sel,text)=>p.waitForFunction(([s,t])=>document.querySelector(s)?.textContent.includes(t),[sel,text])
async function register(p,name,password=crypto.randomUUID()){
 await fill(p,'nick',name);await fill(p,'password',password);await click(p,'register')
 await p.waitForSelector('#rule-box');await p.waitForFunction(()=>connected)
 return password
}
async function choose(p,k,id){
 await p.locator('[data-pick="'+k+'"]:visible').first().click()
 await pickOpen(p,id)
}
async function pickOpen(p,id){
 await p.locator('dialog .g11-edit select').selectOption(id)
 await p.locator('dialog .g11-save').click()
 await p.waitForSelector('.map-dialog',{state:'detached'})
}
async function rule(p,id,min=0){
 await p.locator('#rule-box summary').click()
 await choose(p,'service',id);await fill(p,'min',min);await click(p,'rule')
 await p.waitForFunction(id=>state.profile.serviceId===id,id)
}
async function checks(p){
 for(const k of ['money','meet','location'])await field(p,k).check()
}
async function width(p){
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&[...document.querySelectorAll('dialog')].every(x=>x.scrollWidth<=x.clientWidth+1)),'意外横向滚动')
}
module.exports={url,dir,data,work,environment,start,stop,init,finish,pause,open,register,click,idle,field,key,fill,state,wait,sync,act,choose,pickOpen,rule,checks,width,errors}
