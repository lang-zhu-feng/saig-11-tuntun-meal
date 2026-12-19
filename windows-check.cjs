'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process')
if(!process.env.MEAL_TEST_PORT)process.env.MEAL_TEST_PORT='28112'
const h=require('./isolated.cjs')
const log=[]
function launch(file){
 const result=spawnSync('cmd.exe',['/d','/c',file],{input:'\r\n',cwd:h.dir,env:h.environment(),windowsHide:true,timeout:30000})
 if(result.status!==0)throw Error('启动脚本异常 '+file+' '+result.stderr)
 log.push(file)
}
async function run(){
 try{
   launch('启动.cmd')
   assert.equal((await (await fetch(h.url+'/mode')).json()).shared,false)
   assert.equal(await (await fetch(h.url+'/health')).text(),'tuntun11-ready')
   assert(fs.existsSync(path.join(h.data,'orders.sqlite')))
   launch('启动.cmd')
 }finally{
   if(fs.existsSync(path.join(h.data,'local-'+process.env.MEAL_TEST_PORT+'.pid')))launch('停止.cmd')
 }
 await h.pause(700)
 await assert.rejects(fetch(h.url+'/health'))
 console.log('已验证隔离运行和关闭',log)
 fs.mkdirSync(path.join(__dirname,'独立验收'),{recursive:true})
 fs.writeFileSync(path.join(__dirname,'独立验收','Windows启动.json'),JSON.stringify({time:new Date().toISOString(),node:process.version,url:h.url,log,headless:true,health:'tuntun11-ready',sqlite:true,closed:true},null,2))
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(h.finish)
