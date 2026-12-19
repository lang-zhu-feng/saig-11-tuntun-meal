'use strict'
const path=require('node:path'),os=require('node:os')
const env=process.env
const port=Number(env.TUNTUN_PORT||8611),host=env.TUNTUN_HOST||'127.0.0.1'
if(!Number.isInteger(port)||port<1||port>65535)throw Error('端口无效')
const shared=false
const fixtures=env.TUNTUN_FIXTURES==='1'
const root=path.resolve(env.TUNTUN_DATA||path.join(env.LOCALAPPDATA||os.homedir(),'Tuntun11'))
if(fixtures&&(!env.TUNTUN_DATA||host!=='127.0.0.1'||port===8611||shared))throw Error('隔离验收需要独立目录、本机独立端口')
const projects={11:['带饭互助','发起人','接单人','公共交接点']}
const roundMs=Math.min(180000,Math.max(1000,Number(env.TUNTUN_ROUND_MS)||90000))
module.exports={port,host,root,projects,shared,fixtures,roundMs}
