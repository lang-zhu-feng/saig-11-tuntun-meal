'use strict'
// One validation path for generated cards, edited conditions and native autofill.
const field=(box,k)=>box.querySelector('[name="'+k+'"]')
const control=(box,k)=>box.querySelector('[data-pick="'+k+'"]')||field(box,k)
function mapField(kind,id){
 const label=kind==='service'?'服务参考点':'公共交接点'
 return '<div class="point"><input type="hidden" name="'+kind+'" value="'+esc(id)+'"><button type="button" class="soft" data-pick="'+kind+'">地图选'+label+'</button><span></span></div>'
}
const pointChoice=(kind,id)=>id?{kind,siteId:id,confirmed:true}:null
function pointText(box){
 for(const x of box.querySelectorAll('.point input')){
   const site=Geo11Core.sites.find(s=>s.id===x.value)
   x.parentElement.querySelector('span').textContent=site?'已确认 · '+site.name:x.name==='service'?'仅用于匹配，保存规则后生效。':'请选择并确认公开地标。'
 }
}
function values(box){
 const p={}
 for(const x of box.querySelectorAll('[name]'))p[x.name]=x.type==='checkbox'?x.checked:x.value
 for(const k of ['handoff','service'])if(k in p)p[k]=pointChoice(k,p[k])
 return p
}
let errSeq=0
function errorAt(box,k,message){
 const x=control(box,k)
 if(!x)return
 const old=box.querySelector('[data-issue="'+k+'"]')
 if(!message){old?.remove();x.removeAttribute('aria-invalid');x.removeAttribute('aria-describedby');return}
 const node=old||document.createElement('div')
 if(!old){
   node.className='issue';node.dataset.issue=k;node.id='issue-'+(++errSeq)
   const container=x.closest('.check,.point,.compose')
   if(container)container.after(node)
   else x.after(node)
 }
 node.textContent=message
 x.setAttribute('aria-invalid','true');x.setAttribute('aria-describedby',node.id)
}
function focusProblem(node){
 if(!node)return
 for(let x=node.parentElement;x;x=x.parentElement)if(x.tagName==='DETAILS')x.open=true
 node.focus({preventScroll:true});node.scrollIntoView({block:'center'})
}
function reportFields(box,errors,focus){
 for(const node of box.querySelectorAll('[data-issue]'))if(!errors[node.dataset.issue])errorAt(box,node.dataset.issue,'')
 for(const [k,msg] of Object.entries(errors))errorAt(box,k,msg)
 const first=box.querySelector('[aria-invalid=true]')
 if(first&&focus)focusProblem(first)
 return !Object.keys(errors).length
}
function showFailure(box,b,err){
 if(/重新登录/.test(err.message)&&token){clearSession();mode='signin';load(true).catch(()=>{});notify('会话已结束，请重新登录。');return}
 if(err.fields){reportFields(box,err.fields,true);return}
 const node=document.createElement('div')
 node.className='issue action-issue';node.setAttribute('role','alert')
 node.textContent=err.message||'暂时无法提交，请重试。'
 b.after(node);focusProblem(b)
}
function syncCard(box,force=false){
 if(!field(box,'item'))return
 const place=field(box,'place'),id=field(box,'handoff')
 if(id.value&&Geo11Core.sites.find(s=>s.id===id.value)?.name!==place.value.trim()){
   id.value='';id.dataset.dirty='1'
 }
 const p=values(box),sig=JSON.stringify([p.item,p.place,p.deadline,p.points,p.handoff])
 const changed=box.dataset.sig&&box.dataset.sig!==sig
 if(changed){
   for(const k of ['money','meet','location']){field(box,k).checked=false;p[k]=false}
   if(box.closest('#edit-panel')){
     local.draft={item:p.item,place:p.place,points:p.points,deadline:p.deadline,siteId:id.value}
   }
   for(const k of ['item','place','points','deadline','handoff'])field(box,k).dataset.dirty='1'
   remember()
 }
 if(changed||!box.dataset.sig||force){
   box.dataset.sig=sig
   pointText(box)
   const checks=box.querySelector('.checks'),name=p.handoff?p.place:'待确认的公共点'
   const labels={
     money:'我同意「'+(p.item||'待填餐品')+'」的 '+(p.points||'待填')+' 虚拟积分',
     meet:'我同意见面 · '+name+' · '+(p.deadline.replace('T',' ')||'待填时间')+' 前（武汉时间）',
     location:'我同意向'+checks.dataset.party+'分享本版交接点「'+name+'」'
   }
   for(const [k,s] of Object.entries(labels))field(box,k).nextElementSibling.textContent=s
   const bubble=box.querySelector('.bubble')
   const errors=MealCheck.terms(p)
   if(bubble){
     const list=Object.keys(errors).map(k=>({item:'餐品',place:'交接地点',deadline:'截止时间',points:'积分'})[k])
     bubble.innerHTML=list.length?bold('请核对'+list.join('、'))+note(Object.values(errors).join(' ')):bold('四项已填写')+note(p.handoff?'请核对下方三项授权，确认后再邀请。':'请从地图或列表确认公共交接点。')
   }
   if(box.dataset.tried)reportFields(box,issuesFor(box.dataset.tried,p),false)
 }
}
function issuesFor(a,p){
 const V=MealCheck
 if(['register','signin','password'].includes(a))return V.account({...p,nick:a==='password'?state.users[state.u]:p.nick,building:Number(p.building)},a)
 if(a==='rule')return V.rule(p)
 if(['publish','revise','confirm','accept'].includes(a)){
   const e=V.terms(p),bad=V.point(p.handoff,'handoff')
   if(bad)e.handoff=bad
   return {...e,...V.consents(p)}
 }
 return V.extra(p,a)
}
function checkBefore(a,p,box){
 box.querySelectorAll('.action-issue').forEach(x=>x.remove())
 if(!['register','signin','password','rule','parse','chat','review','publish','revise','confirm','accept'].includes(a)||project!==11&&a!=='register'&&a!=='signin')return true
 if(['publish','revise','confirm','accept'].includes(a)){
   syncCard(box,true)
   Object.assign(p,values(box))
   if(a==='accept'||a==='confirm'){
     const o=state.tasks.find(x=>x.id===p.id)
     if(['item','place','deadline','points'].some(k=>String(o[k])!==p[k])||o.siteId!==p.handoff?.siteId)
       throw Error('已修改条件，请展开「提议改约」并确认新条件。')
   }
 }
 if(a==='rule')p.service=pointChoice('service',p.service)
 box.dataset.tried=a
 return reportFields(box,issuesFor(a,p),true)
}
function prepareForms(container=root){
 pointText(container)
 for(const x of container.querySelectorAll('[name=item]'))syncCard(x.closest('article'),true)
}
function inputChanged(e){
 const x=e.target
 if(!x.name)return
 const box=x.closest('article,section')
 if(!box)return
 box.querySelectorAll('.action-issue').forEach(n=>n.remove())
 if(['item','place','deadline','points'].includes(x.name))syncCard(box,true)
 if(x.name==='text'&&box.querySelector('[data-issue=text]'))errorAt(box,'text',MealCheck.extra({text:x.value},'parse').text)
 if(box.dataset.tried){
   const issues=issuesFor(box.dataset.tried,values(box))
   if(x.name==='nick'||x.name==='password')errorAt(box,'password',issues.password)
   errorAt(box,x.name,issues[x.name])
   if(x.name==='start')errorAt(box,'end',issues.end)
 }
}
root.addEventListener('input',inputChanged)
root.addEventListener('change',inputChanged)
setInterval(()=>{
 if(!token||mail||project!==11||document.hidden)return
 for(const x of root.querySelectorAll('[name=item]'))syncCard(x.closest('article'))
},350)
root.addEventListener('click',e=>{
 const button=e.target.closest('[data-pick],[data-view]')
 if(!button)return
 const view=button.dataset.view,kind=button.dataset.pick||'handoff'
 const box=button.closest('article,section'),x=field(box,kind)
 const initial=view||x?.value
 const modal=document.createElement('dialog')
 modal.className='map-dialog'
 modal.setAttribute('aria-label',view?'交接点地图':kind==='service'?'设置服务参考点':'选择公共交接点')
 modal.innerHTML='<div class="cardtop"><h2>'+esc(modal.getAttribute('aria-label'))+'</h2><button type="button" class="soft" autofocus>关闭</button></div><div class="picker"></div>'
 document.body.appendChild(modal);modal.showModal()
 modal.querySelector('button').onclick=()=>modal.close()
 const picker=Geo11.create(modal.querySelector('.picker'),{
   kind,fixedKind:true,readOnly:!!view,lockRound:!!view,round:Number(button.dataset.roundNo||1),
   initial:initial?{[kind]:initial}:{},
   onConfirm(p){
     if(view||!x.isConnected)return
     x.value=p.siteId;x.dataset.dirty='1'
     if(kind==='handoff'){
       field(box,'place').value=Geo11Core.site(p.siteId).name
       syncCard(box,true)
     }
     pointText(box);errorAt(box,kind,'');remember();modal.close()
   }
 })
 if(!view&&!initial&&kind==='handoff'){
   const match=Geo11Core.sites.find(s=>s.name===field(box,'place').value.trim())
   if(match)picker.choose(match.id)
 }
 modal.onclose=()=>{picker.destroy();modal.remove();if(button.isConnected)button.focus({preventScroll:true})}
})
