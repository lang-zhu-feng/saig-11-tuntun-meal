'use strict'
let channel=null,connected=false,activeUser='',latestSeq=0,reconnect=0
function stopAlerts(){
 clearTimeout(reconnect);channel?.abort();channel=null;connected=false
 activeUser='';latestSeq=0;$('#ring').replaceChildren()
}
function connectionLabel(){
 return connected?'实时提醒已连接':'站内信自动同步'
}
function showAlert(kind,seq,ref=''){
 const ring=$('#ring')
 const order=project===11&&/^[0-9a-f]{8}-/i.test(ref)?' · 单号 '+ref.slice(0,8):''
 ring.dataset.seq=String(seq);ring.dataset.ref=ref
 ring.innerHTML='<div>'+bold(project===11?'豚豚提醒你'+order:catalog[project][0]+' · 新消息')+note(kind)+'</div>'+row(btn('checkMail','查看消息'),btn('hideRing','关闭',{},'soft'))
 if(project===11&&document.hidden&&localStorage.getItem('notify-'+state?.u)==='yes'&&window.Notification?.permission==='granted'){
   try{
     const alert=new Notification('豚豚 · 带饭互助',{body:'收到新消息，请打开任务卡核对。',tag:'meal-'+seq})
     alert.onclick=()=>{window.focus();alert.close()}
   }catch{}
 }
}
function connectAlerts(next){
 if(!next.member){if(activeUser)stopAlerts();return}
 if(activeUser!==token){
   stopAlerts();activeUser=token
   latestSeq=next.inbox[0]?.seq||0
   if(next.badges[project])showAlert('有 '+next.badges[project]+' 条未读消息',latestSeq)
   watchInbox(activeUser)
 }
 if(!next.badges[project]||mail)$('#ring').replaceChildren()
 const visible=next.inbox.find(m=>!m.opened&&m.seq===latestSeq)
 if(!mail&&visible&&visible.ref&&$('#ring').dataset.seq===String(latestSeq)&&!$('#ring').dataset.ref){
   $('#ring').dataset.ref=visible.ref
   const title=$('#ring strong')
   if(title&&project===11&&/^[0-9a-f]{8}-/i.test(visible.ref))title.textContent='豚豚提醒你 · 单号 '+visible.ref.slice(0,8)
 }
 const fresh=next.inbox.find(m=>!m.opened&&m.seq>latestSeq)
 if(fresh){latestSeq=fresh.seq;if(!mail)showAlert(fresh.kind,fresh.seq,fresh.ref)}
}
async function watchInbox(identity){
 const stream=channel=new AbortController()
 function status(ok){
   connected=ok
   const label=$('#stream-label')
   if(label)label.textContent=connectionLabel()
 }
 try{
   const r=await fetch('/events',{method:'POST',headers:{'X-Sandbox':identity,'X-Project':String(project),'Last-Event-ID':String(latestSeq)},signal:stream.signal})
   if(!r.ok||!r.body)throw Error()
   if(stream!==channel)return
   status(true)
   const reader=r.body.getReader(),decoder=new TextDecoder()
   let buffer=''
   for(;;){
     const {done,value}=await reader.read()
     if(done||stream!==channel)break
     buffer+=decoder.decode(value,{stream:true})
     let end
     while((end=buffer.indexOf('\n\n'))>=0){
       const event=buffer.slice(0,end);buffer=buffer.slice(end+2)
       const data=event.match(/event: inbox\ndata: (.+)/)
       if(!data)continue
       const {seq,kind}=JSON.parse(data[1])
       if(seq<=latestSeq)continue
       latestSeq=seq
       if(!mail)showAlert(kind,seq)
       if(!busy)window.polling=refresh().finally(()=>window.polling=null)
     }
   }
 }catch{}finally{
   if(stream===channel){
     status(false)
     reconnect=setTimeout(()=>watchInbox(identity),4000)
   }
 }
}
function ruleBox(r){
 const {demo,u,member}=state
 const enabled=localStorage.getItem('notify-'+u)==='yes'&&window.Notification?.permission==='granted'
 const alertOption=member?'<div class="alert-status"><b id="stream-label">'+connectionLabel()+'</b>'+note('匹配通过后，先在页面提醒并保留站内信。')+(window.isSecureContext&&window.Notification?btn('desktop',enabled?'关闭桌面提醒':'开启桌面提醒',{},'soft'):note('当前浏览器使用站内提醒。'))+'</div>':''
 const choose=demo&&u===0?sel('presetWho','隔离测试时设置哪位主人',state.users,0):''
 return '<section id="rule-box"><div class="cardtop"><h2>我的接单规则</h2>'+tag(r.paused?'暂停接单':r.serviceId?'先筛选，再问我':'可发单')+'</div>'+
 note(r.serviceId?Geo11Core.site(r.serviceId).name+' · '+r.start+' 时至 '+r.end+' 时 · '+r.range+' 米内 · 至少 '+r.min+' 积分':'想帮同学带饭？先在下方选服务参考点，保存后才会收到邀请。')+
 fold('设置接单规则',choose+mapField('service',r.serviceId)+row(inp('start','空闲起点（时）',r.start,'number'),inp('end','空闲终点（时）',r.end,'number'))+
 row(inp('min','最低积分',r.min),inp('range','接单半径（米）',r.range,'number'))+
 chk('paused','暂停接收新邀请',r.paused)+note('按送达截止时间判断，含起点、不含终点。更改规则将撤回未答复的邀请。')+
 btn('rule','更新规则',{},'soft'))+alertOption+'</section>'
}
document.addEventListener('change',e=>{
 if(e.target.name!=='presetWho'||!state?.demo)return
 const r=state.presets[Number(e.target.value)]
 const box=$('#rule-box')
 box.querySelector('.point').outerHTML=mapField('service',r.serviceId)
 for(const k of ['start','end','min','range'])box.querySelector('[name='+k+']').value=r[k]
 box.querySelector('[name=paused]').checked=!!r.paused
 for(const x of box.querySelectorAll('input'))x.dataset.dirty='1'
 remember()
})
function group(m){
 const name=i=>state.users[i]||'同学'
 if(m.type==='询问主人')return name(m.to)+'的豚豚 → 主人'
 if(m.from===m.to)return name(m.from)+'的豚豚'
 return name(m.from)+'的豚豚 → '+name(m.to)+'的豚豚'
}
function transcript(o){
 const events=o.messages.slice().reverse()
 const rows=events.map(m=>{
   const p=m.payload,who=m.from===state.u
   const rule=p.preset
   const description=m.a2a?.parts[0].text||[m.type,m.reason].filter(Boolean).join(' · ')
   const checks=p.checks?.map(c=>'<span class="'+(c.pass?'yes':'no')+'">'+(c.pass?'✓ ':'× ')+({distance:'距离',hours:'时段',points:'积分'}[c.key])+'</span>').join('')
   const preset=rule?note('隔离测试预设 · '+(rule.paused?'已暂停 · ':'')+rule.range+' 米内，'+rule.start+'–'+rule.end+' 时，至少 '+rule.min+' 分'):''
   return '<div class="utterance '+(who?'mine':'')+'" data-event="'+esc(m.type)+'"><div class="speaker">'+bold(group(m))+'<span>第 '+m.version+' 版 · '+esc(time(m.time).split(' ').at(-1))+'</span></div>'+
    '<div class="words">'+esc(description)+(checks?'<div class="checks-line">'+checks+'</div>':'')+preset+'</div>'+
    '<button type="button" class="raw" data-json="'+esc(m.messageId)+'">查看 JSON</button></div>'
 }).join('')
 return '<div class="conversation" data-chat="'+esc(o.id)+'"><div class="cardtop"><h2>豚豚怎么商量的</h2><button class="raw" data-protocol>TT/1 协议说明</button></div>'+
 '<div class="meta">按发生顺序 · '+events.length+' 条记录 · 武汉时间</div>'+
 '<div class="chatlog" tabindex="0" aria-label="豚豚协商记录">'+rows+'</div>'+
 '<div class="chat-tools"><button class="raw" data-top>从头看</button><button class="raw" data-bottom>看最新</button><button class="raw" data-export>下载本单 JSON</button></div></div>'
}
function openReport(title,text,extra=''){
 const modal=document.createElement('dialog')
 modal.className='protocol'
 modal.innerHTML='<div class="cardtop"><h2>'+esc(title)+'</h2><button type="button" class="soft" autofocus>关闭</button></div>'+extra+'<pre>'+esc(text)+'</pre>'
 document.body.appendChild(modal)
 modal.querySelector('button').onclick=()=>modal.close()
 modal.onclose=()=>modal.remove()
 modal.showModal()
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button')
 if(!b)return
 if(b.hasAttribute('data-protocol')){
   openReport('TT/1 · 参考 A2A 1.0','Message\n├─ messageId   每条消息的唯一编号\n├─ taskId      同一张互助单\n├─ contextId   本单的会话\n├─ role        发起方或应答方\n├─ parts       对话文字和结构化条件\n└─ metadata    发送人、接收人、时间和请求编号',
    note('豚豚按同一套 JSON 格式邀请和答复。符合主人预设才询问，改约后双方重新确认，最后签收互评。')+
    note('这里使用本地规则和自定义接口。角色名描述通信方向，主人授权单独校验。')+
    '<a class="peer" target="_blank" rel="noopener" href="/protocol.md">完整接入说明</a><a class="peer" target="_blank" rel="noopener" href="/meal.schema.json">JSON Schema</a>')
   return
 }
 const box=b.closest('[data-chat]')
 if(!box)return
 const o=state.tasks.find(t=>t.id===box.dataset.chat),list=box.querySelector('.chatlog')
 if(b.hasAttribute('data-top'))list.scrollTop=0
 if(b.hasAttribute('data-bottom'))list.scrollTop=list.scrollHeight
 if(b.dataset.json){
   const m=o.messages.find(m=>m.messageId===b.dataset.json)
   openReport(m.type+' · '+(m.a2a?'A2A Message':'旧版 TT/1'),JSON.stringify(m.a2a||m,null,2),note(group(m)))
 }
 if(b.hasAttribute('data-export')){
   const dump={protocol:'TT/1',taskId:o.id,messages:o.messages.slice().reverse().map(m=>m.a2a||m)}
   const url=URL.createObjectURL(new Blob([JSON.stringify(dump,null,2)],{type:'application/json'}))
   const a=document.createElement('a');a.href=url;a.download='豚豚协商-'+o.id+'.json';a.click()
   setTimeout(()=>URL.revokeObjectURL(url),1000)
 }
})
async function negotiationAction(a,p,b){
 if(a==='hideRing'){$('#ring').replaceChildren();return true}
 if(a==='checkMail'){
   $('#ring').replaceChildren();remember();mail=true;replyTo=0;await load(true);window.scrollTo(0,0);return true
 }
 if(a==='desktop'){
   const key='notify-'+state.u
   let enabled=localStorage.getItem(key)==='yes'&&Notification.permission==='granted'
   if(!enabled&&await Notification.requestPermission()!=='granted'){notify('未开启桌面通知，站内信仍可使用。');return true}
   localStorage.setItem(key,enabled?'no':'yes')
   b.textContent=enabled?'开启桌面提醒':'关闭桌面提醒'
   notify(enabled?'已关闭桌面提醒。':'已开启。保持页面打开，切换到其他标签页时会提醒。')
   return true
 }
 return false
}

let composing=false,autoTimer,recognition
root.addEventListener('compositionstart',()=>{composing=true;clearTimeout(autoTimer)})
root.addEventListener('compositionend',e=>{composing=false;scheduleDraft(e.target)})
root.addEventListener('input',e=>scheduleDraft(e.target))
function scheduleDraft(x){
 if(x.name!=='text'||!token||!x.closest('#edit-panel'))return
 clearTimeout(autoTimer)
 const text=x.value.trim()
 if(composing||text.length<3||text.length>150||/\d{11}/.test(text))return
 const identity=token
 autoTimer=setTimeout(async()=>{
   if(!x.isConnected||identity!==token||x.value.trim()!==text||composing||x.closest('section').querySelector('article'))return
   try{
     const d=await call('parse',{text})
     if(!x.isConnected||identity!==token||x.value.trim()!==text||composing||x.closest('section').querySelector('article'))return
     local.text=text;local.draft=d
     const container=document.createElement('div')
     container.innerHTML=editor()
     x.closest('section').append(container.querySelector('article'));prepareForms(x.closest('section'))
     remember()
   }catch(err){if(x.isConnected)notify(err.message)}
 },700)
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-dictate]')
 if(!b)return
 const input=b.closest('section').querySelector('[name=text]')
 if(recognition){recognition.stop();return}
 const hint='此设备暂不能本地识别中文。可用输入法语音键，或直接打字。'
 const Engine=window.SpeechRecognition||window.webkitSpeechRecognition
 if(!Engine||!('processLocally' in Engine.prototype)){input.focus();notify(hint);return}
 try{
   const rec=new Engine()
   rec.lang='zh-CN';rec.processLocally=true;rec.interimResults=false;rec.continuous=false
   if(Engine.available&&await Engine.available({langs:['zh-CN'],processLocally:true})!=='available'){
     input.focus();notify(hint);return
   }
   if(!b.isConnected||recognition)return
   let heard=false
   rec.onstart=()=>{b.textContent='结束录音';notify('正在听，请说餐品、地点、时间和积分。')}
   rec.onresult=e=>{
     if(!b.isConnected)return
     heard=true;input.value=e.results[0][0].transcript
     input.dispatchEvent(new Event('input',{bubbles:true}))
     notify('请核对识别文字。')
     b.closest('section').querySelector('[data-a=parse],[data-a=demo]').click()
   }
   rec.onerror=e=>{heard=true;if(b.isConnected)notify(e.error==='not-allowed'?'未获得麦克风权限，可以直接打字。':hint)}
   rec.onend=()=>{recognition=null;b.textContent='语音输入';if(!heard&&b.isConnected)notify('没有听清，请再试一次。')}
   rec.start();recognition=rec
 }catch{recognition=null;notify(hint)}
})
