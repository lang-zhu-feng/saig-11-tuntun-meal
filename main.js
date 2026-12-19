'use strict'
const $=s=>document.querySelector(s),root=$('#root')
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const btn=(a,s,p={},alt='')=>'<button class="'+alt+'" data-a="'+a+'" data-p="'+esc(JSON.stringify(p))+'">'+esc(s)+'</button>'
const inp=(k,l,v='',type='text')=>'<label>'+esc(l)+'<input name="'+k+'" type="'+type+'" value="'+esc(v)+'"></label>'
const sel=(k,l,opts,v)=>'<label>'+esc(l)+'<select name="'+k+'">'+opts.map((s,i)=>'<option value="'+i+'" '+(i===Number(v)?'selected':'')+'>'+esc(s)+'</option>').join('')+'</select></label>'
const chk=(k,l,v=false)=>'<label class="check"><input name="'+k+'" type="checkbox" '+(v?'checked':'')+'>'+esc(l)+'</label>'
const row=(...xs)=>'<div class="row">'+xs.join('')+'</div>',panel=(s,...xs)=>'<section><h2>'+esc(s)+'</h2>'+xs.join('')+'</section>'
const tag=s=>'<em>'+esc(s)+'</em>',block=(...xs)=>'<article>'+xs.join('')+'</article>',note=s=>'<p>'+esc(s)+'</p>',bold=s=>'<strong>'+esc(s)+'</strong>'
const fold=(s,b)=>'<details><summary>'+esc(s)+'</summary>'+b+'</details>',time=t=>new Date(t).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false})
let state,local={},busy=false,last='',token=sessionStorage.tuntun||'',actions={},ready=false
let offline=false
const jumpTo=(node,focus=false)=>{
 if(!node)return
 if(focus){node.tabIndex=-1;node.focus({preventScroll:true})}
 node.scrollIntoView({block:'start'})
}
function notify(s){$('#notice').textContent=s}
function another(who,txt){
 return '<a class="peer" href="/#role-'+who+'" target="_blank" rel="noopener">'+esc(txt)+' ↗</a>'
}
const tip=s=>'<p class="next">'+esc(s)+'</p>'
const due=t=>'<time data-until="'+t+'"></time>'
function countdown(){for(const x of document.querySelectorAll('time[data-until]')){
 const s=Math.ceil((Number(x.dataset.until)-Date.now())/1000)
 x.textContent=s>0?'剩余 '+(s>=60?Math.floor(s/60)+' 分 ':'')+s%60+' 秒':'时间已到，请同步进度'
}}
setInterval(countdown,1000)
function entry(){
 const match=location.hash.match(/^#role-(\d+)$/)
 return match?Number(match[1]):-1
}
const pendingKey='step-'+location.port
async function call(op,p={}){
 const mutation=!['password','register','signin','login','logout','parse','state'].includes(op)&&!p.mid
 if(!['login','logout','register','signin'].includes(op))p={...p,project}
 const mid=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')
 let id=mid
 if(mutation){
  const digest=JSON.stringify([state?.u,state?.session,op,p])
  const previous=JSON.parse(sessionStorage.getItem(pendingKey)||'{}')
  id=previous[digest]||mid;previous[digest]=id
  sessionStorage.setItem(pendingKey,JSON.stringify(previous))
  try{return await request(op,p,id)}
  finally{if(!offline){delete previous[digest];sessionStorage.setItem(pendingKey,JSON.stringify(previous))}}
 }
 return request(op,p,id)
}
async function request(op,p,mid){
 const controller=new AbortController(),alarm=setTimeout(()=>controller.abort(),10000)
 let a
 try{
  const r=await fetch('/api',{method:'POST',signal:controller.signal,headers:{'Content-Type':'application/json','X-Sandbox':token},body:JSON.stringify({op,mid,...p})})
  a=await r.json()
  if(offline){offline=false;notify('连接已恢复。请先核对进度，再决定是否重试。')}
 }catch{
  offline=true
  throw Error('连接中断。请保留此页，恢复后同步核对。同样内容再次提交会沿用原编号。')
 }finally{clearTimeout(alarm)}
 if(a.error)throw Object.assign(Error(a.error),{fields:a.fields});return a
}
function draftKey(s=state){return 'form-'+location.port+'-'+(s.project||11)+'-'+(s.session||'')+'-'+s.u+'-'+(mail?'mail-'+replyTo:'work')}
function fieldKey(x){
 const box=x.closest('article,section'),a=box?.querySelector('button[data-a]')
 return JSON.stringify([a?.dataset.a,a?.dataset.p,x.name||x.id])
}
function remember(){
 const data={}
 for(const x of root.querySelectorAll('[data-dirty]')){
  if(x.type!=='checkbox'&&x.type!=='password'&&(!['body','note','text','item','place'].includes(x.name)||!MealCheck.sensitive(x.value)))data[fieldKey(x)]=x.value
 }
 const clean={...local,draft:local.draft&&{...local.draft}}
 if(clean.text&&MealCheck.sensitive(clean.text))delete clean.text
 if(clean.draft)for(const k of ['item','place'])if(MealCheck.sensitive(clean.draft[k]||''))clean.draft[k]=''
 sessionStorage.setItem(draftKey(),JSON.stringify({data,local:clean}))
}
function restore(){
 const saved=JSON.parse(sessionStorage.getItem(draftKey())||'{}')
 for(const x of root.querySelectorAll('[name],#batch')){
  const v=saved.data?.[fieldKey(x)]
  if(v!==undefined&&x.type!=='checkbox'){x.value=v;x.dataset.dirty='1'}
 }
}
function render(){
 const {u,users,demo}=state
 $('#me').innerHTML=state.member?accountBar(state):row(tag((demo?'作为 ':'')+users[u]),btn('sync','同步',{},'soft'),btn('logout',demo?'退出隔离测试':'切换身份',{},'soft'))
 root.innerHTML=mail?mailbox(state):project!==11?workspace(state):guide(state)+screenView(state)
 restore();prepareForms();countdown();ready=true
 for(const log of root.querySelectorAll('.chatlog')){
   if(log.querySelector('[data-event="接单"],[data-event="提议改约"],[data-event="确认收货"],[data-event="提交评价"]'))log.scrollTop=log.scrollHeight
 }
}
async function load(force=false){
 if(!catalog[11]){
   const flags=await (await fetch('/mode')).json()
   compat=flags.shared;fixtureMode=flags.fixtures
   if(!compat){project=11;reference=''}
   catalog=await (await fetch('/projects')).json();brand()
 }
 if(!token){
  stopAlerts()
  const users=fixtureMode?await (await fetch('/accounts')).json():[],i=entry()
  $('#me').innerHTML=''
  root.innerHTML=accountHome(users,i)
  ready=true
  if(project===11&&users[i])root.querySelector('[data-a=login]').focus()
  return
 }
 const next=await call('state'),key=JSON.stringify(next)
 connectAlerts(next)
 if(force||key!==last){
  if(!force&&(document.querySelector('dialog[open]')||root.querySelector('input:focus, select:focus, textarea:focus, details[open], [data-dirty]'))){
   if(next.member)$('#me').innerHTML=accountBar(next)
   notify('有新进度。点顶部「同步」保留文字并刷新，勾选项需重新确认。');return
  }
  if(!ready)local=JSON.parse(sessionStorage.getItem(draftKey(next))||'{}').local||{}
  state=next;last=key;render()
 }
}
root.oninput=e=>{
 if(!token||e.target.type==='password'||!e.target.name)return
 if(e.target.name==='text'){const old=e.target.closest('section').querySelector('article');if(old){old.remove();delete local.draft}local.text=e.target.value}
 e.target.dataset.dirty='1'
 if(['body','to'].includes(e.target.name)){
   const approve=e.target.closest('section')?.querySelector('input[name=approve]')
   if(approve)approve.checked=false
 }

 remember()
}
root.onkeydown=e=>{
 if(!token&&e.key==='Enter'&&e.target.name==='password'){e.preventDefault();root.querySelector('[data-a='+mode+']').click();return}
 if(e.key==='Enter'&&!e.isComposing&&e.target.name==='text'){
   e.preventDefault()
   e.target.closest('section').querySelector('[data-a=parse],[data-a=demo]').click()
 }
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('button[data-a]');if(!b)return
 if(busy){if(window.polling){await window.polling;if(b.isConnected)b.click()}return}
 busy=true;const a=b.dataset.a,p=JSON.parse(b.dataset.p)
 const box=b.closest('article,section')||root
 if(['register','signin','password','parse','demo','choose','chat','rule','review','offer','counter','settings','publish','accept','confirm','revise'].includes(a)){
  for(const x of box.querySelectorAll('[name]'))if(!Object.hasOwn(p,x.name))p[x.name]=x.type==='checkbox'?x.checked:x.value
 }
 try{
  notify('')
  if(await negotiationAction(a,p,b))return
  if(!checkBefore(a,p,box))return
  if(['signinTab','registerTab'].includes(a)){
   const nick=root.querySelector('[name=nick]').value
   mode=a==='signinTab'?'signin':'register'
   await load(true);root.querySelector('[name=nick]').value=nick
   return
  }else if(['signin','register'].includes(a)){
   sessionStorage.tuntun=token=(await call(a,{nick:p.nick,password:p.password,building:Number(p.building)})).token
   ready=false;mode='signin';notify(a==='register'?'账号已创建。可以发单，也可以先设置服务参考点接单。':'登录成功，可继续查看进度。')
  }else if(a==='password'){
   sessionStorage.tuntun=token=(await call('password',{nick:state.users[state.u],password:p.password,next:p.next})).token
   notify('口令已更新，其他设备已退出。')
  }else if(a==='toSpace'){
   switchSpace(p.n,true)
  }else if(['mail','reply','locate'].includes(a)){
   remember();mail=a==='reply'||(a==='mail'&&!mail);replyTo=p.to||0
   await load(true)
   if(a==='locate'){
     const x=[...root.querySelectorAll('[data-ref]')].find(e=>e.dataset.ref===p.id)
     if(x){if(x.closest('details'))x.closest('details').open;jumpTo(x.closest('article'),true)}
     else notify('请同步最新进度。')
   }else if(a==='reply'){jumpTo($('#write'));$('#write input').focus()}
   else window.scrollTo(0,0)
   return
  }else if(a==='demo'){
   const input=p.text.trim()
   if(!input||input.length>150||/\d{11}/.test(input))throw Error('请用 150 字以内的虚构求助，不含联系方式。')
   sessionStorage.tuntun=token=(await call('login',{who:0,demo:true})).token
   await load(true)
   await actions.parse({text:input});remember()
  }else if(a==='switch'){
   const res=await call('switch',{who:p.who})
   clearSession();sessionStorage.tuntun=token=res.token
  }else if(a==='login'||a==='choose'){
   if(a==='choose')p.who=Number(p.who)
   sessionStorage.tuntun=token=(await call('login',{who:p.who})).token
   history.replaceState(null,'',location.pathname)
  }else if(a==='logout'){await call('logout');sessionStorage.removeItem(pendingKey);sessionStorage.removeItem(draftKey());clearSession()}
  else if(a!=='sync'){
   if(a==='settings')p.role=Number(p.role)
   if(['offer','chat'].includes(a))p.to=Number(p.to)
   if(actions[a]){if(await actions[a](p,b)===false)return}
   else {const r=await call(a,p);notify(r.msg||feedback(a,p,r))}
   if(a==='offer'){reference='';history.replaceState(null,'','#space-'+project)}
   for(const x of box.querySelectorAll('[data-dirty]'))delete x.dataset.dirty
   if(a==='publish'||a==='discard')delete $('#edit-panel [name=text]').dataset.dirty
   remember()
  }
  await load(true)
  if(['register','signin','login','logout','choose','switch','demo'].includes(a)){
    window.scrollTo(0,0)
    if(a==='demo'&&innerWidth<651)jumpTo(root.querySelector('.bubble'))
    return
  }
  if(a==='sync'){notify('已同步。勾选项请重新核对。');return}
  const target=destination(a,p)
  if(target)jumpTo(root.querySelector(target),true)
 }catch(err){showFailure(box,b,err)}
 finally{busy=false}
})
function clearSession(){document.querySelectorAll('dialog[open]').forEach(d=>d.close());stopAlerts();mail=false;replyTo=0;token='';state=null;last='';ready=false;local={};sessionStorage.removeItem('tuntun')}
async function refresh(){
 if(busy)return;busy=true
 try{if(token||!ready)await load(!ready)}
 catch(e){
  if(/重新选择|重新登录/.test(e.message)){clearSession();mode='signin';await load();notify('会话已结束，请重新登录。')}
  else notify('连接中断，请检查本机服务。恢复后会自动同步。')
 }
 finally{busy=false}
}
window.addEventListener('load',()=>{refresh();setInterval(()=>{if((token||!ready)&&!busy){window.polling=refresh().finally(()=>window.polling=null)}},1600)})
