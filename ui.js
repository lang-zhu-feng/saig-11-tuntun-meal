'use strict'
const askBox=(text,op='parse')=>'<div class="compose"><input aria-label="说说你需要什么" placeholder="如：明天09:22前带饺子到科技门外，给2积分" name="text" value="'+esc(text)+'">'+btn(op,op==='demo'?'请豚豚找人 →':'整理成任务卡')+'</div><div class="voice-line"><button type="button" data-dictate class="raw">语音输入</button><span class="meta">'+(op==='demo'?'只用虚构资料，隔离测试不会自动发单。':'输入后自动整理，核对后才会发出。')+'</span></div>'
function landing(users,i){
 const picking=!!users[i]
 const login=who=>btn('login',(picking?'进入 ':'')+users[who],{who},picking?'':'soft')
 return (picking?'':'<section class="hero"><div><small>单人隔离测试 · 虚拟校园</small><h1>今天，谁能顺路<br>帮我带份饭？</h1>'+note('告诉豚豚你想吃什么。核对任务卡后，它会挨个问附近同学的豚豚。')+askBox('谁能帮我带份饭','demo')+note('你将作为小桥和受邀同学。接单、交接与评价都由你分别操作。')+'</div><img src="/dolphin.svg" alt="端着一碗面的豚豚"></section>')+
 '<section class="join"><div><small>多人模式 · 独立会话</small><h2>'+(picking?'用 '+esc(users[i])+' 的身份加入':'同学也在？一起走一单')+'</h2>'+note(picking?'你只会收到发给这位虚拟同学的邀请。':'各用一个标签页。小桥发单，林柚和星野分别回应。')+'</div><div>'+
 (picking?login(i):row(...[0,1,2].map(login))+fold('使用其他虚拟身份',row(sel('who','20 位虚拟同学',users,3),btn('choose','进入'))))+'</div></section>'
}
const closed=['已取消','已超时','无人可接','互评完成']
function guide({u,users,online,demo,agents,tasks}){
 const active=tasks.length>0
 return '<div class="guide"><div><small>'+(demo?'单人隔离测试 · '+agents+' 个模拟豚豚':'同学互助 · '+online.length+' 人在线')+'</small><h1>'+esc(users[u])+(active?'的带饭进度':'，今天想吃什么？')+'</h1></div><div>'+
 (demo?(u!==0?btn('switch','切回小桥',{who:0},'soft'):note('你在作为发起人，只有手动切换才能替模拟同学作出决定。')):
 state.member?row(btn('mail','给同学留言',{},'soft'),note('在线 · '+online.map(i=>users[i]).join('、'))):[0,1,2].filter(x=>x!==u&&!online.includes(x)).map(x=>another(x,'另开'+users[x])).join('')+note('在线 · '+online.map(i=>users[i]).join('、')))+'</div></div>'
}
function instruction(o,u,users){
 const me=o.a===u,other=users[me?o.b:o.a],s=o.state
 if(s==='待接单')return me?(state.demo?'我已把邀请送到。请切换到受邀同学，听听他们的决定。':'邀请已送到。若本轮无人回应，我会继续寻找，最多到 700 米。'):'这单符合你的接单规则。愿意顺路带一下吗？'
 if(s==='待双方确认')return o.approvals.includes(u)?'你已确认，等'+other+'核对同一版条件。':'对方改了约定。请重新核对这一版。'
 if(s==='已接单')return me?other+' 已接单，正在准备出发。':'你已接单。取好餐、准备出发时告诉'+other+'。'
 if(s==='带饭途中')return me?other+' 正带着餐赶来，请按约定时间到交接点。':'到达约定地点后，通知'+other+'来取餐。'
 if(s==='已送达')return me?other+' 已到达。请见面拿到餐后再签收。':'请等'+other+'本人签收。'
 if(s==='已收货')return o.reviews.some(r=>r.u===u)?'你的评价已保存，等对方评价后一起查看。':'交接完成。请给'+other+'打分并留言。'
 if(s==='互评完成')return '双方都留下了评价，这次互助已完成。'
 if(s==='无人可接')return '700 米内暂时没人能接。可以换个时间，或调整积分再问一次。'
 return s==='已超时'?'等待时间已到，邀请已收回。':'本单已取消，邀请已收回。'
}
const destination=a=>['parse','copy'].includes(a)?'#edit-panel article':a==='rule'?'#rule-box':'#activity'
const feedback=a=>({chat:'留言已发出。',read:'已标为已读。',settings:'助手偏好已保存。',offer:'协作邀请已发出。',rule:'接单规则已更新。',accept:'已接单，请按约交接。',revise:'改约已发出，请等对方确认。',decline:'你已婉拒本次邀请。',cancel:'已取消并撤回邀请。',review:'评价已保存。',depart:'已通知对方你在路上。',deliver:'已通知对方来取餐。',receive:'已签收，请双方互评。',confirm:'已确认这一版约定。'})[a]||'进度已更新。'
actions.parse=async p=>{local.draft=await call('parse',{text:p.text});local.text=p.text;notify('已拆成餐品、交接地点、截止时间和积分，请核对后再发。')}
actions.publish=async p=>{await call('publish',p);$('#ring').replaceChildren();local={};notify('任务已发出。请查看豚豚的询问结果。')}
actions.copy=async p=>{const {item,place,deadline,points}=state.tasks.find(o=>o.id===p.id);local.draft={item,place,deadline,points};notify('请核对草稿后重新确认。')}
actions.discard=async()=>{delete local.draft}
const fields=d=>'<div class="fields">'+inp('item','要带什么',d.item)+inp('place','交接地点 · 以确认的公共点为准',d.place)+inp('deadline','最晚几点到 · 武汉时间',d.deadline,'datetime-local')+inp('points','跑腿积分 · 0 至 50',d.points)+'</div>'+mapField('handoff',d.siteId)
const agree=(party='受邀同学')=>'<div class="checks" data-party="'+party+'">'+['money','meet','location'].map(k=>'<label class="check"><input name="'+k+'" type="checkbox"><span></span></label>').join('')+'</div>'
function editor(){
 const d=local.draft
 return '<section id="edit-panel"><div class="cardtop"><h2>告诉豚豚你的需求</h2><button class="raw" data-protocol>豚豚怎么沟通？</button></div>'+askBox(local.text||'')+
 (d?block('<div class="bubble" role="status"></div>',fields(d),agree(),row(btn('publish','确认并邀请附近同学'),btn('discard','稍后再说',{},'soft'))):
 note('也可以只说“谁能帮我带份饭”，我会问清楚再发。'))+'</section>'
}
function timeline(o){
 const steps=['找同学','已接单','带饭途中','签收','互评']
 const index=({'待接单':0,'待双方确认':0,'已接单':1,'带饭途中':2,'已送达':3,'已收货':4,'互评完成':5})[o.state]
 return index==null?'':'<ol>'+steps.map((s,i)=>'<li class="'+(index>i?'done':index===i?'now':'')+'">'+s+'</li>').join('')+'</ol>'
}
function trail(o){
 if(o.a!==state.u)return ''
 const list=o.messages.slice().reverse().filter(m=>['扩大范围','邀请','寻找结束'].includes(m.type))
 if(!list.length)return ''
 return '<div class="trail">'+bold('豚豚已询问 '+o.invites.length+' 位同学')+list.map(m=>{
   if(m.type==='扩大范围')return '<p class="expand">'+esc(m.reason)+'，扩大到 '+m.payload.radius+' 米</p>'
   if(m.type==='寻找结束')return note(m.reason)
   const i=o.invites.find(i=>i.u===m.to)
   if(!i)return ''
   const response=i.state==='已回应'?(o.state==='待双方确认'?'提出改约':o.state==='已取消'?'已取消':'已接单'):i.state==='待回复'?'符合规则，等主人决定':i.state
   return '<div class="reply"><b>'+esc(state.users[i.u])+' · 第 '+i.round+' 轮'+'</b><span>'+esc(response)+'</span></div>'
 }).join('')+'</div>'
}
function swap(o){
 if(!state.demo)return ''
 const a=o.a===state.u
 const targets=a?o.b!=null?[o.b]:o.invites.filter(i=>i.state==='待回复').map(i=>i.u):[o.a]
 return targets.length?'<div class="swap">'+bold('切换到对方视角')+row(...targets.map(who=>btn('switch','作为'+state.users[who]+' →',{who},'alternate')))+'</div>':''
}
function card(o){
 const {u,users}=state,p={id:o.id,v:o.v},s=o.state,a=o.a===u,b=o.b===u,inv=!a&&!b
 const confirmed=o.approvals.includes(u),ownerEdit=a&&s==='待接单'
 const caption=users[o.a]+' 发起'+(o.b!=null?'　/　'+users[o.b]+(s==='待双方确认'?' 协商中':' 接单'):'')
 return block('<span data-ref="'+esc(o.id)+'"></span><div class="cardtop">'+tag(s)+bold(caption)+'</div>',timeline(o),
 '<h2>'+esc(o.item)+' <span>'+o.points+' 积分</span></h2>',
 '<div class="terms">'+bold(o.place)+note(o.deadline.replace('T',' ')+' 前 · 武汉时间')+'</div>',
 o.siteId?'<button type="button" class="soft order-map" data-view="'+esc(o.siteId)+'" data-round-no="'+(o.round||1)+'">查看交接点地图 · '+(o.v>1&&o.b!=null?'匹配时':'')+'第 '+(o.round||1)+' 轮 / '+(o.radius||150)+' 米</button>':'',
 '<div class="meta">'+esc(o.id)+'　·　第 '+o.v+' 版　·　已确认 '+esc(o.approvals.map(x=>users[x]).join('、'))+'</div>',
 tip(instruction(o,u,users)),o.v>1&&s==='待双方确认'?note(o.messages.find(m=>m.version===o.v&&m.type==='提议改约')?.payload.changes?.join('，')||'请逐项核对本版'): '',['待接单','待双方确认'].includes(s)?due(o.roundUntil||o.exp):'',
 inv||s==='待双方确认'?agree('对方'):'',
 inv?row(btn('accept','按原条件接单',p),btn('decline','这次不方便',p,'warn')):'',
 s==='待双方确认'&&!confirmed?btn('confirm','确认本版条件',p):'',
 inv||s==='待双方确认'||ownerEdit?fold(ownerEdit?'修改本单并重新寻找':'提议改约',note(ownerEdit?'改约后撤回原邀请，不再询问已联系的同学。':'修改后请在上方重新核对三项授权。')+fields(o)+(ownerEdit?agree():'')+btn('revise',ownerEdit?'确认改约并重新邀请':'确认新条件并发给对方',p)):'',
 a&&['已取消','无人可接','已超时'].includes(s)?btn('copy','调整后重新发起',p):'',
 b&&s==='已接单'?btn('depart','取好餐，出发了',p):'',
 b&&['已接单','带饭途中'].includes(s)?btn('deliver','我已送达',p,s==='已接单'?'soft':''):'',
 a&&s==='已送达'?btn('receive','我已拿到餐，确认签收',p):'',
 o.receipt?'<div class="ticket">'+bold(users[o.receipt.by]+' 本人签收')+note(time(o.receipt.at)+' · 交接凭证 '+o.receipt.code)+'</div>':'',
 s==='已收货'&&!o.reviews.some(r=>r.u===u)?row(inp('stars','星级 1–5',5),inp('note','留言','准时，交接顺利'))+btn('review','提交评价',p):'',
 ...o.reviews.map(r=>'<div class="review">'+bold(users[r.u]+'　'+'★'.repeat(r.stars))+note(r.note)+'</div>'),
 state.member&&o.b!=null?btn('reply','给对方留言',{to:a?o.b:o.a},'soft'):'',swap(o),transcript(o),trail(o),
 (a||b)&&['待接单','待双方确认'].includes(s)?btn('cancel','取消本单',p,'warn'):'',
 fold('查看协商记录与 JSON · '+o.messages.length,o.messages.map(m=>note(users[m.from]+' → '+users[m.to]+' · '+m.type+' '+m.reason)+'<pre>'+esc(JSON.stringify(m,null,2))+'</pre>').join('')))
}
function screenView({profile:r,tasks,demo,u}){
 const current=tasks.filter(t=>!closed.includes(t.state)),history=tasks.filter(t=>closed.includes(t.state))
 const feature=current.length?current:[...history.splice(0,1)]
 const edit=(!feature.length||local.draft)&&!(demo&&u!==0)
 const rules=ruleBox(r)
 const activity='<section id="activity">'+(!feature.length?'<h2>暂时没有待办</h2>'+note('可以发起互助或设置接单规则。'):'')+feature.map(card).join('')+(history.length?fold('以往互助 · '+history.length,history.map(card).join('')):'')+'</section>'
 const help='<section class="help"><img src="/dolphin.svg" alt=""><h2>我会先问身边的同学</h2>'+note(demo?'先从 150 米内找起，没人合适再扩大到 350 米、700 米。':'按公开交接点到服务参考点的直线距离，先问 150 米内，再扩大到 350 米、700 米。仅询问在线且已设服务点的同学。')+note('先看主人是否暂停接单，再查距离、空闲时间和最低积分。全部符合才会询问主人。')+(demo&&state.presets?note('隔离测试中，林柚至少 '+state.presets[1].min+' 分，星野至少 '+state.presets[2].min+' 分。可在接单规则中修改。'):'')+'</section>'
 const focus=feature[0],side=focus&&!edit?'<section class="help detail"><img src="/dolphin.svg" alt=""><h2>'+esc(({待接单:'等主人点头',待双方确认:'重新核对约定',已接单:'等取餐出发',带饭途中:'正在送餐',已送达:'见面取餐',已收货:'完成互评',互评完成:'谢谢你顺路帮忙！'})[focus.state]||'可以重新发起')+'</h2>'+note(focus.b!=null?(focus.state==='待双方确认'?'由双方核对同一版条件':'由 '+state.users[focus.b]+' 帮 '+state.users[focus.a]+' 带饭'):focus.a===u?'已问过 '+focus.invites.length+' 位同学，范围 '+(focus.radius||700)+' 米。':'这是 '+state.users[focus.a]+' 发来的邀请。')+'</section>':''
 return '<div class="layout"><div>'+(edit?editor()+(feature.length?activity:''):activity)+'</div><aside>'+(edit?rules+help:side)+(!edit&&!(demo&&u!==0)?fold('再发一单',editor()):'')+(!edit?rules:'')+'</aside></div>'
}
