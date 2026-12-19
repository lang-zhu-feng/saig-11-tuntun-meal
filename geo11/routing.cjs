'use strict'
// No I/O, leases, identity, terms and invitation records come from the caller.
const {site,metres,radius,radii,firstRound}=require('./core.js')
const validUser=u=>Number.isSafeInteger(u)&&u>=0
function selection(value,kind){
 if(!['handoff','service'].includes(kind)||!value||Object.getPrototypeOf(value)!==Object.prototype||
    Object.keys(value).some(k=>!['kind','siteId','confirmed'].includes(k))||value.kind!==kind)
   throw new RangeError('只接收本人选定的公共点编号。')
 const point=site(value.siteId)
 if(value.confirmed!==true)throw new RangeError('请先确认'+(kind==='service'?'服务参考点':'公共交接点')+'。')
 return point.id
}
function canShare(selectionValue,share){
 const id=selection(selectionValue,'handoff')
 if(share!==true)throw new RangeError('请单独同意向受邀同学说明本版交接点。')
 return id
}
// Inputs are trusted server records only. Never serialize the returned user list to a client.
function candidates({handoffId,owner,people,asked=[],round}){
 const centre=site(handoffId),limit=radius(round)
 if(!validUser(owner))throw new TypeError('请先确认发起人身份。')
 const blocked=new Set([...asked,owner]),matched=[]
 for(const p of people){
   if(!p||!validUser(p.u)||blocked.has(p.u)||p.online!==true||p.enabled!==true)continue
   if(!Number.isFinite(p.range)||p.range<0||p.range>700)continue
   let d
   try{d=metres(centre.id,p.serviceId)}catch{continue}
   if(d>limit||d>p.range)continue
   matched.push({u:p.u,distance:d,band:firstRound(d)})
   blocked.add(p.u)
 }
 return matched.sort((a,b)=>a.distance-b.distance||a.u-b.u)
}
function summary(input){
 const counts=radii.map((_,i)=>candidates({...input,round:i+1}).length)
 return {counts}
}
// previous round must be settled by the caller, e.g. after a decline/expiry transaction.
function advance(input){
 const {round,reason,pending}=input
 if(!Number.isInteger(round)||round<0||round>3)throw new RangeError('无法识别上一轮。')
 if(pending!==0||!(round===0?reason==='start':['declined','timeout','offline','filtered'].includes(reason)))
   throw new RangeError('本轮仍在等待答复或尚未结束。')
 for(let i=round+1;i<=3;i++){
   const group=candidates({...input,round:i})
   if(group.length)return {round:i,radius:radius(i),group,done:false}
 }
 return {round:3,radius:700,group:[],done:true}
}
module.exports={selection,canShare,candidates,summary,advance}
