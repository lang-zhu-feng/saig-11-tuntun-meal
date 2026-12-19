const V=require('./validation.js'),C=require('./geo11/core.js'),R=require('./geo11/routing.cjs')
const {fixtures,roundMs}=require('./config.cjs')
module.exports=({validate,tables,get,put,all,check,uid,str,amount,inform})=>{
 tables('profiles leases tasks versions invites approvals reviews messages demoProfiles')
 const users='小桥 林柚 星野 阿棠 乐意 书禾 白露 汀舟 松风 月明 南星 小雨 初阳 漫漫 海盐 云朵 满月 岛屿 轻舟 青山'.split(' ')
 const defaults=u=>({name:users[u],style:['温柔','直爽','活泼'][u%3],building:['北苑','东苑','南苑','西苑'][u%4],serviceId:C.sites[u===1?0:u===2?1:u].id,start:u<3?7:8+u%5,end:u<3?22:17+u%6,min:u===1?8:u%4,range:700})
 if(fixtures)users.forEach((_,u)=>{if(!get('profiles',u))put('profiles',u,defaults(u))})
 const profile=(room,u)=>room?(get('demoProfiles',room+':'+u)||defaults(u)):get('profiles',u)
 const canSwitch=(room,u)=>u===0||all('tasks').some(o=>o.room===room&&(o.b===u||get('invites',o.id+'-'+u)?.state==='待回复'))
 const online=(t,u)=>all('leases').filter(l=>l.at>t-9000&&(l.u>=20)===(u>=20))
 const parse=require('./parse.cjs')
 const {wire,screen,changes}=require('./protocol.cjs')
 function terms(p,t){
   const issues=V.terms(p,t),bad=V.point(p.handoff,'handoff')
   if(bad)issues.handoff=bad
   else if(C.site(p.handoff.siteId).name!==p.place?.trim?.())issues.handoff='文字地点与公共点不一致，请重新选点确认。'
   validate({...issues,...V.consents(p)})
   const siteId=R.canShare(p.handoff,p.location)
   return {item:p.item.trim(),place:C.site(siteId).name,siteId,points:amount(String(p.points).trim())/100,deadline:p.deadline,due:Date.parse(p.deadline+':00+08:00')}
 }
 function event(o,from,to,type,payload={},reason=''){
   const messageId=uid()
   if(o.siteId)payload={...payload,siteId:o.siteId,round:o.round||1,radius:o.radius||150}
   const message={protocol:'TT/1',messageId,taskId:o.id,version:o.v,from,to,time:new Date().toISOString(),type,payload,correlationId:o.mid,reason}
   message.a2a=wire(message,o.a)
   put('messages',messageId,message)
   if(!o.room)inform(message)
   return message.a2a
 }
 const pending=o=>all('invites').filter(i=>i.id===o.id&&i.state==='待回复')
 function withdraw(o){for(let i of pending(o)){i.state='已撤回';put('invites',i.id+'-'+i.u,i);event(o,o.a,i.u,'撤回')}}
 // A separate rule evaluation and invitation record for each addressed agent.
 function ask(o,u,distance,round){
   const key=o.id+'-'+u
   if(get('invites',key))return
   const r=profile(o.room,u)
   const payload={item:o.item,place:o.place,deadline:o.deadline,points:o.points,round}
   const request=event(o,o.a,u,'邀请',payload)
   const {reason,checks}=screen(r,{...request.parts[1].data,distance})
   put('invites',key,{u,id:o.id,state:reason||'待回复',v:o.v,ruleVersion:r.ruleVersion||0,round})
   const report={checks,round,replyTo:request.messageId}
   if(u<20)report.preset={start:r.start,end:r.end,min:r.min,range:r.range,paused:!!r.paused}
   if(reason){event(o,u,o.a,'规则拒绝',report,reason);return}
   const reply=event(o,u,o.a,'规则通过',report)
   event(o,u,u,'询问主人',{...payload,requester:o.a,replyTo:reply.messageId})
 }
 function dispatch(o,t,reason){
   if(pending(o).length)return
   const asked=all('invites').filter(i=>i.id===o.id).map(i=>i.u)
   const people=(o.room?users.map((_,u)=>u):online(t,o.a).map(l=>l.u)).map(u=>{
     const r=profile(o.room,u)
     return {u,serviceId:r.serviceId,range:r.range,online:true,enabled:!r.paused}
   })
   while((o.round||0)<3){
     const previous=o.radius||0
     o.round=(o.round||0)+1;o.radius=C.radius(o.round)
     if(previous)event(o,o.a,o.a,'扩大范围',{previous,radius:o.radius,round:o.round},reason)
     const group=R.candidates({owner:o.a,handoffId:o.siteId,people,asked,round:o.round})
     for(const {u,distance} of group){ask(o,u,distance,o.round);asked.push(u)}
     if(pending(o).length){
       o.roundUntil=Math.min(o.exp,t+roundMs)
       return
     }
     reason=group.length?'这一圈的豚豚都按主人规则婉拒了':'这一圈没有新的合适服务点'
   }
   o.state='无人可接';delete o.roundUntil
   event(o,o.a,o.a,'寻找结束',{radius:o.radius},reason)
 }
 function expire(o,t){
   const timed=o.roundUntil<=t
   let reason=''
   for(const i of pending(o)){
     const r=profile(o.room,i.u)
     const offline=!o.room&&(get('leases',i.u)?.at||0)<=t-9000
     if(!timed&&!offline&&i.ruleVersion===(r.ruleVersion||0)&&i.v===o.v)continue
     reason=timed?'本轮等待超时':offline?'在线租约已到期':'接单规则或约定已更新'
     i.state=reason;put('invites',o.id+'-'+i.u,i)
     event(o,o.a,i.u,'撤回',{},reason)
   }
   if(reason){dispatch(o,t,reason);put('tasks',o.id,o)}
 }
 function tick(t){
   for(const o of all('tasks')){
     if(!['待接单','待双方确认'].includes(o.state))continue
     if(!o.siteId||o.exp<=t){
       withdraw(o);o.state=o.siteId?'已超时':'已取消';put('tasks',o.id,o)
       const type=o.siteId?'超时':'取消'
       event(o,o.a,o.a,type);if(o.b!=null)event(o,o.a,o.b,type)
     }else if(o.state==='待接单')expire(o,t)
   }
 }
 function act(u,p,t,room){
   const {id,op}=p
   if(['parse','review'].includes(op))validate(V.extra(p,op))
   if(op==='parse')return parse(p.text.trim(),t)
   if(op==='rule'){
     const target=p.presetWho==null?u:Number(p.presetWho)
     check(target===u||room&&u===0&&Number.isInteger(target)&&users[target],'只可设置自己的规则')
     const r=profile(room,target)
     validate(V.rule(p))
     const serviceId=p.service?R.selection(p.service,'service'):null
     check(typeof p.paused==='boolean','请选择接单状态。')
     const fields={serviceId,paused:p.paused,min:amount(String(p.min).trim())/100,start:+p.start,end:+p.end,range:+p.range}
     if(Object.keys(fields).some(k=>fields[k]!==r[k]))r.ruleVersion=(r.ruleVersion||0)+1
     Object.assign(r,fields)
     if(room)put('demoProfiles',room+':'+target,r);else put('profiles',u,r)
     tick(t);return
   }
   function unchanged(o){
     validate(V.consents(p))
     check(!('handoff' in p)||(!V.point(p.handoff,'handoff')&&p.handoff.siteId===o.siteId),'交接点已变，请确认新条件。')
     check(['item','place','deadline','points'].every(k=>!(k in p)||String(p[k])===String(o[k])),'修改过条件，请点「确认新条件并发给对方」。')
   }
   function approve(o){validate(V.consents(p));put('approvals',o.id+'-'+o.v+'-'+u,{id:o.id,v:o.v,u,t,siteId:o.siteId,money:true,meet:true,location:true})}
   if(op==='publish'){
     check(!room||u===0,'请由发起人创建互助单')
     const data=terms(p,t),o={id:uid(),room,a:u,v:1,mid:p.mid,...data,state:'待接单',exp:Math.min(data.due,t+600000)}
     approve(o);put('versions',o.id+'-1',o)
     event(o,u,u,'主人授权',{item:o.item,place:o.place,deadline:o.deadline,points:o.points,money:true,location:true,meet:true})
     dispatch(o,t,'')
     put('tasks',o.id,o);return {id:o.id}
   }
   const o=get('tasks',id);check(typeof id==='string'&&o&&(o.room||'')===room&&o.v===p.v,'条件已变，请同步最新版')
   const participant=o.a===u||o.b===u
   const waiting=o.state==='待接单'&&get('invites',o.id+'-'+u)?.state==='待回复'
   check(participant||waiting,'本轮邀请已失效或你无权操作，请同步最新进度。')
   o.mid=p.mid
   const next=op==='revise'?terms(p,t):null
   const diff=next?changes(o,next):[]
   if(op==='revise')check(diff.length,'请至少修改一项条件，原条件请直接确认。')
   const other=o.a===u?o.b:o.a,role=participant
   if(op==='revise'&&u===o.a&&o.state==='待接单'){
     withdraw(o)
     Object.assign(o,next,{v:o.v+1,round:0,radius:0,exp:Math.min(next.due,t+600000)})
     delete o.roundUntil
     approve(o);put('versions',id+'-'+o.v,o)
     event(o,u,u,'提议改约',{...next,changes:diff,restart:true})
     dispatch(o,t,'已修改约定');put('tasks',id,o);return
   }
   if(op==='cancel'){
     check(role&&['待接单','待双方确认'].includes(o.state));withdraw(o);o.state='已取消'
   }else if(['accept','decline','revise'].includes(op)&&o.state==='待接单'){
     const i=get('invites',id+'-'+u);check(i?.state==='待回复'&&i.v===o.v&&o.exp>t&&o.roundUntil>t&&i.round===o.round,'本轮邀请已失效，请同步最新进度。')
     i.state=op==='decline'?'主人拒绝':'已回应';put('invites',id+'-'+u,i)
     if(op==='decline'){
       event(o,u,o.a,'拒单',{},'这次不方便')
       dispatch(o,t,'本轮已没有等待回复的同学')
       put('tasks',id,o);return
     }
     else{
       o.b=u;withdraw(o);delete o.roundUntil
       if(op==='accept'){unchanged(o);approve(o);o.state='已接单'}
       else{Object.assign(o,next);o.v++;o.state='待双方确认';o.exp=Math.min(o.due,t+600000);approve(o);put('versions',id+'-'+o.v,o)}
     }
   }else if(role&&op==='revise'&&o.state==='待双方确认'){
     Object.assign(o,next);o.v++;o.exp=Math.min(o.due,t+600000);approve(o);put('versions',id+'-'+o.v,o)
   }else if(role&&op==='confirm'&&o.state==='待双方确认'){
     check(!get('approvals',id+'-'+o.v+'-'+u),'你已确认，请等另一位主人。');unchanged(o);approve(o);if([o.a,o.b].every(x=>get('approvals',id+'-'+o.v+'-'+x)))o.state='已接单'
   }else if(op==='depart'&&o.b===u&&o.state==='已接单')o.state='带饭途中'
   else if(op==='deliver'&&o.b===u&&['带饭途中','已接单'].includes(o.state)){o.state='已送达';o.deliveredAt=t}
   else if(op==='receive'&&u===o.a&&o.state==='已送达'){o.state='已收货';o.receipt={code:uid(),at:t,by:u}}
   else if(op==='review'&&role&&o.state==='已收货'){
     const stars=Number(p.stars)
     check(!get('reviews',id+'-'+u)&&Number.isInteger(stars)&&stars>=1&&stars<=5)
     put('reviews',id+'-'+u,{id,u,stars,note:p.note.trim(),t});if(get('reviews',id+'-'+other))o.state='互评完成'
   }else check(false)
   event(o,u,other??u,({cancel:'取消',revise:'提议改约',confirm:'确认条款',accept:'接单',depart:'带饭途中',deliver:'已送达',receive:'确认收货',review:'提交评价'})[op],{item:o.item,place:o.place,points:o.points,deadline:o.deadline,state:o.state,...(op==='revise'?{changes:diff}:{})},op==='decline'?'这次不方便':'')
   put('tasks',id,o)
 }
 function view(u,t,room){
   if(!room)put('leases',u,{u,at:t})
   const tasks=all('tasks').filter(o=>(o.room||'')===room)
   const invites=all('invites'),messages=all('messages'),reviews=all('reviews'),approvals=all('approvals')
   return {profile:profile(room,u),demo:!!room,session:room.slice(0,12),online:room?[]:online(t,u).map(l=>l.u),
     agents:room?users.length:0,presets:room&&u===0?users.map((_,i)=>profile(room,i)):undefined,
     tasks:tasks.filter(o=>o.a===u||o.b===u||get('invites',o.id+'-'+u)?.state==='待回复')
     .map(({room:_,...o})=>({...o,
       invites:u===o.a?invites.filter(i=>i.id===o.id).map(({u,state,round,v})=>({u,state,round,v})).reverse():[],
       approvals:approvals.filter(a=>a.id===o.id&&a.v===o.v).map(a=>a.u),
       messages:messages.filter(m=>m.taskId===o.id&&(m.from===u||m.to===u||u===o.a&&(m.type!=='询问主人'||m.to<20))),
       reviews:reviews.filter(r=>r.id===o.id&&(o.state==='互评完成'||u===r.u))}))}
 }
 return {users,tick,view,act,canSwitch}
}
