'use strict'
// Exact allowlist. Never copy a data directory or a developer profile.
const fs=require('node:fs'),path=require('node:path')
const files=['启动.cmd','停止.cmd','local.ps1','server.cjs','storage.cjs','config.cjs','members.cjs','parse.cjs','protocol.cjs','push.cjs','logic.cjs',
 'index.html','style.css','theme.css','main.js','ui.js','space.js','forms.js','validation.js','negotiation.js','dolphin.svg','JSON协议.md','meal.schema.json',
 ...['sites.js','core.js','picker.js','basemap.js','wuhan.js','routing.cjs','geo11.css','vendor/leaflet.js','vendor/leaflet.css','vendor/LICENSE','source/README.md','vendor/images/layers.png','vendor/images/layers-2x.png','vendor/images/marker-icon.png','vendor/images/marker-icon-2x.png','vendor/images/marker-shadow.png'].map(x=>'geo11/'+x)]
function copy(dir){
 fs.mkdirSync(dir,{recursive:true})
 for(const file of files){
   const to=path.join(dir,file)
   fs.mkdirSync(path.dirname(to),{recursive:true})
   fs.copyFileSync(path.join(__dirname,file),to,fs.constants.COPYFILE_EXCL)
 }
}
module.exports={files,copy}

