'use strict';
(function(root,build){
 if(typeof module==='object'&&module.exports)module.exports=build(require('./geo11/core.js'))
 else root.MealCheck=build(root.Geo11Core)
})(globalThis,C=>{
 const clean=x=>typeof x==='string'?x.trim():''
 const nick=x=>clean(x).normalize('NFKC').toLowerCase()
 const count=x=>Array.from(x).length
 const contact=x=>/[@＠]|https?:|(?:微信|电话|手机|qq|vx)\s*[:：\w]|(?:\d[\s().+-]*){7}/iu.test(x.normalize('NFKC'))
 const address=x=>contact(x)||/身份证|学号|寝室号|宿舍号|\d{3,4}\s*(室|寝)|\d{2,3}\.\d{4,}\s*[,， ]/.test(x)
 const pass=x=>typeof x==='string'&&x.trim()&&count(x)>=8&&count(x)<=96
 function account(p,op){
   const errors={},n=nick(p.nick)
   if(!n)errors.nick='请填写昵称。'
   else if(contact(n)&&!(op!=='register'&&/^[\p{Script=Han}a-z0-9_-]{2,16}$/u.test(n)&&!/\d{7}/.test(n)))errors.nick='昵称不能包含联系方式，请换一个昵称。'
   else if(count(n)>16||!/^[\p{L}\p{N}][\p{L}\p{N}\p{M}_-]*$/u.test(n)&&!/^[_-][\p{L}\p{N}_-]*$/u.test(n))errors.nick='请用 1–16 个文字、数字、下划线或短横线。'
   const legacy=op!=='register'&&typeof p.password==='string'&&p.password.length>=8&&p.password.length<=96&&p.password.trim()
   if(!pass(p.password)&&!legacy)errors.password=!clean(p.password)?'请填写口令。':'口令需为 8–96 个字符，请勿使用其他平台的密码。'
   if(op==='password'&&(!pass(p.next)||p.next===p.password))errors.next='请设置与当前口令不同的 8–96 位新口令。'
   if(op==='register'&&(!Number.isInteger(p.building)||p.building<0||p.building>3))errors.building='请选择虚拟楼栋。'
   return errors
 }
 function points(x,label){
   if(!['string','number'].includes(typeof x)||!String(x).trim())return '请填写'+label+'，允许 0。'
   if(Number(x)<0||Number(x)>50)return label+'须在 0 至 50 之间。'
   if(!/^\d{1,6}(\.\d{1,2})?$/.test(String(x).trim()))return label+'请填数字，最多两位小数。'
 }
 function terms(p,now=Date.now()){
   const errors={},item=clean(p.item),place=clean(p.place)
   if(!item)errors.item='请填写要带的餐品。'
   else if(count(item)>60||address(item))errors.item='餐品限 60 字，请删除联系方式或个人资料。'
   if(!place)errors.place='请填写想在哪里交接，或直接选择地图公共点。'
   else if(count(place)>60||address(place))errors.place='请使用公共地标，勿填私人地址或联系方式，最多 60 字。'
   const due=Date.parse(p.deadline+':00+08:00')
   if(!p.deadline)errors.deadline='请选择最晚送达时间（武汉时间）。'
   else if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(p.deadline)||!Number.isFinite(due)||new Date(due+28800000).toISOString().slice(0,16)!==p.deadline)errors.deadline='请填写有效日期和时间。'
   else if(due<=now)errors.deadline='截止时间已过，请改为未来的武汉时间。'
   const issue=points(p.points,'跑腿积分')
   if(issue)errors.points=issue
   return errors
 }
 function consents(p){
   const errors={}
   if(p.money!==true)errors.money='请核对本单虚拟积分并单独同意。'
   if(p.meet!==true)errors.meet='请核对见面时间和公共交接点并同意。'
   if(p.location!==true)errors.location='请单独同意向对方分享本版公共交接点。'
   return errors
 }
 function point(value,kind){
   if(value?.kind!==kind||value.confirmed!==true||!C.sites.some(s=>s.id===value.siteId)||
     Object.keys(value).some(k=>!['kind','siteId','confirmed'].includes(k)))
     return '请在地图或列表中选择并确认'+(kind==='service'?'服务参考点':'公共交接点')+'。'
 }
 function rule(p){
   const errors={}
   for(const [k,a,b,label] of [['start',0,23,'开始时间'],['end',1,24,'结束时间'],['range',0,700,'接单半径']]){
     if(!['number','string'].includes(typeof p[k])||!/^\d+$/.test(String(p[k]).trim())||+p[k]<a||+p[k]>b)
       errors[k]=label+'请填 '+a+'–'+b+' 的整数。'
   }
   if(!errors.start&&!errors.end&&+p.end<=+p.start)errors.end='结束时间要晚于开始时间。'
   const issue=points(p.min,'最低积分')
   if(issue)errors.min=issue
   if(p.paused!==true||p.service!=null){
     const text=point(p.service,'service')
     if(text)errors.service=text
   }
   return errors
 }
 function extra(p,op){
   const errors={}
   for(const [key,max,label] of ({review:[['note',60,'评价']],chat:[['body',240,'留言']],parse:[['text',150,'求助内容']]}[op]||[])){
     if(!clean(p[key])||count(clean(p[key]))>max||address(p[key]))errors[key]='请填写 1–'+max+' 字'+label+'，勿含个人资料。'
   }
   if(op==='chat'&&!(Number(p.to)>0))errors.to='请选择收件人。'
   if(op==='review'&&!/^[1-5]$/.test(String(p.stars)))errors.stars='请填写 1 至 5 的整数星级。'
   return errors
 }
 return {account,nick,terms,consents,rule,point,extra,sensitive:address}
})
