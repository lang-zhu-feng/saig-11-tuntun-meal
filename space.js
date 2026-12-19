'use strict'
let project=Number(location.hash.match(/^#space-(0?[1-9]|[12]\d|3[0-4])(?:\/|$)/)?.[1]||11)
let reference=''
try{
 const raw=decodeURIComponent(location.hash.split('/')[1]||'')
 if(/^[\p{Script=Han}\w-]{1,36}$/u.test(raw)&&!/[0-9]{7}/.test(raw))reference=raw
}catch{}
let catalog={},mail=false,replyTo=0,mode='register',compat=false,fixtureMode=false
const memberName=n=>n===11?'我的豚豚':'协作助手'
function brand(){
 const n=project,title=catalog[n]?.[0]||'带饭互助'
 document.title=title+' · '+(n===11?'豚豚帮我带饭':'项目协作')
 $('.brand').innerHTML='<b>'+(n===11?'豚':n)+'</b>'+esc(n===11?'豚豚帮我带饭':title)
 $('footer').innerHTML=(n===11?'武汉市青年卡 · 同学互助　/　只用虚构资料和虚拟积分，每单最多 50 分。<br>豚豚插图由 AI 辅助绘制':'项目协作仅记录双方约定，原业务仍在原项目内操作。')+'　请勿填写真实资料、联系方式或其他平台的密码。'
}
function accountPanel(){
 const [name,a,b,hint]=catalog[project]||['带饭互助']
 const meal=project===11,reg=mode==='register'
 return (reference?tip('准备关联虚拟编号 '+reference+'，登录后可核对并编辑。'):'')+'<section class="access"><div><small>'+(meal?'武汉市青年卡　/　同学互助':'项目 '+project+'　/　'+esc(a)+' × '+esc(b))+'</small><h1>'+(meal?'让你的豚豚<br>去问问谁顺路':esc(name))+'</h1>'+
 note(meal?'豚豚会先看你的接单规则，合适再问你。':'用同一账号在各项目协作，邀请和消息按项目分开保存。')+
 (meal?'<img src="/dolphin.svg" alt="捧着面碗的豚豚">':'<div class="example">'+bold('本题可以这样协作')+note(hint)+'</div>')+
 '</div><article><div class="tabs">'+btn('signinTab','登录',{},reg?'soft':'')+btn('registerTab','注册账号',{},reg?'':'soft')+'</div>'+
 '<label>昵称<input name="nick" autocomplete="username" placeholder="1–16 个字符，可用单个汉字"></label>'+
 '<label>口令<input name="password" type="password" autocomplete="'+(reg?'new':'current')+'-password" placeholder="8–96 个字符，请单独设置"></label>'+
 (reg?sel('building','虚拟楼栋 · 不用于定位',['北苑','东苑','南苑','西苑'],0):'')+
 btn(reg?'register':'signin',reg?'创建账号并进入':'登录并进入',{},'wide')+
 note('请用化名。其他同学可见昵称和在线状态，楼栋仅作虚拟资料。')+'</article></section>'
}
function spaces(s){
 if(!compat)return ''
 const counts=s?.badges||{}
 return '<label class="spaces"><span>切换项目</span><select aria-label="切换项目" id="spaces">'+Object.entries(catalog).map(([n,[name]])=>'<option value="'+n+'" '+(+n===project?'selected':'')+'>#'+n+'　'+esc(name)+(counts[n]?' · '+counts[n]+' 未读':'')+'</option>').join('')+'</select></label>'
}
function accountHome(users,i){
 brand()
 $('#me').innerHTML=spaces()
 if(!fixtureMode)return accountPanel()
 if(i>=0&&users[i]&&project===11)return landing(users,i)
 return accountPanel()+(project===11?'<div class="separator">免注册隔离测试 · 与个人账号隔离</div>'+landing(users,i):'')
}
function accountBar(s){
 const total=Object.values(s.badges).reduce((a,b)=>a+b,0)
 return row(spaces(s),tag(s.users[s.u]+(project===11?'的豚豚':'')),btn('mail',mail?'返回工作区':'消息'+(total?' · '+total:''),{},total&&!mail?'alternate':'soft'),btn('sync','同步',{},'soft'),btn('logout','退出',{},'soft'))
}
function toSelect(peers,auto=false){
 return '<label>收件人<select name="to">'+(auto?'<option value="0">助手自动匹配在线成员</option>':'<option value="0">选择项目成员</option>')+peers.map(p=>'<option value="'+p.u+'" '+(!auto&&p.u===replyTo?'selected':'')+'>'+esc(state.users[p.u])+(p.live?' · 在线':' · 离线')+'</option>').join('')+'</select></label>'
}
function securityPanel(){
 return '<section class="security">'+fold('账号管理 · 修改口令',inp('password','当前口令','','password')+inp('next','新口令，至少 8 位','','password')+note('更新后其他设备和标签页需重新登录。')+btn('password','保存新口令'))+'</section>'
}
function mailbox(s){
 const count=s.badges[project]||0, peers=s.peers
 const compose='<section id="write">'+smallTitle('项目内留言')+(peers.length?
   toSelect(peers)+inp('body','给对方捎句话')+btn('chat','发送留言')+note('对方离线也能收到。留言不会替你接单或确认条件。'):
   note('等另一位成员用独立账号进入本项目后，就可以相互留言。'))+'</section>'
 const history=s.inbox.map(m=>{
   const sent=m.kind==='已发',peer=sent?Number(m.ref):m.sender
   const who=s.users[peer]||'助手'
   const related=!sent&&m.ref&&(project!==11||s.tasks.some(o=>o.id===m.ref))
   return '<article class="message'+(m.opened?'':' fresh')+'"><div class="cardtop">'+bold((sent?'发给 ':'')+(peer===s.u?memberName(project):who)+' · '+m.kind)+(!m.opened?tag('未读'):'')+'</div>'+
     note(m.content)+'<div class="meta">'+time(m.at)+(m.ref&&!sent?'　#'+esc(m.ref.slice(0,8)):'')+'</div>'+
     row(related?btn('locate','查看进度',{id:m.ref},'soft'):'',peer!==s.u?btn('reply','回复',{to:peer},'soft'):'')+'</article>'
 }).join('')
 return '<div class="guide"><h1>消息中心</h1>'+btn('mail','返回工作区',{},'soft')+'</div><div class="layout"><div><section><div class="cardtop"><h2>本项目 · '+count+' 条未读</h2>'+(count?btn('read','全部标为已读',{seq:s.inbox[0].seq},'soft'):'')+'</div>'+(history||note('还没有消息。邀请、答复和留言都会保存在这里。'))+'</section></div><aside>'+compose+securityPanel()+otherMail(s)+'</aside></div>'
}
const smallTitle=t=>'<h2>'+esc(t)+'</h2>'
function otherMail(s){
 if(!compat)return ''
 const list=Object.entries(s.badges).filter(([n])=>Number(n)!==project)
 return list.length?'<section class="security">'+fold('其他项目未读 · '+list.length+' 个项目',row(...list.map(([n,c])=>btn('toSpace',catalog[n][0]+' · '+c,{n:+n},'soft'))))+'</section>':''
}
function job(o,s){
 const p={id:o.id,version:o.version},mine=o.author===s.u,a=o.a===s.u,waiting=o.stage==='待确认'
 const pending=waiting?(mine?'已确认，等待对方决定':'对方提出了约定，请核对后决定'):o.stage==='已确认'?(a?'等待对方交付':'处理后请提交验收'):o.stage==='待验收'?(a?'请核对成果后验收':'等待发起人验收'):'协作已结束'
 return '<article data-ref="'+esc(o.id)+'"><div class="cardtop">'+tag(o.stage)+bold(s.users[o.a]+' → '+s.users[o.b])+'</div>'+tip(o.body)+
 '<div class="meta">#'+esc(o.id.slice(0,8))+'　·　第 '+o.version+' 版　·　'+time(o.at)+'</div>'+note(pending)+
 (waiting?row(!mine?btn('agree','同意本版约定',{...p,approve:true}):'',btn('reject',mine?'撤回':'婉拒',p,'warn'))+
 fold('提出修改',inp('body','新约定',o.body)+btn('counter','确认并发出修改',{...p,approve:true})):
 o.stage==='已确认'&&!a?btn('submit','提交验收',p):o.stage==='待验收'&&a?btn('finish','确认已完成',p):'')+
 btn('reply','给对方留言',{to:a?o.b:o.a},'soft')+'</article>'
}
function workspace(s){
 const [name,a,b,hint]=catalog[project],roles=[a,b],r=s.agent.role
 const others=s.peers.filter(p=>p.live&&p.available&&p.role!==r)
 const live=s.peers.filter(p=>p.live)
 const rules=panel('我的协作助手',sel('role','我的角色',roles,r)+chk('available','接收其他角色的邀请',s.agent.available)+btn('settings','保存偏好',{},'soft')+note('只匹配本项目中在线、愿意接收邀请的另一方。角色只用于匹配。'))
 const form=panel('邀请'+roles[1-r]+'协作',note('助手找到 '+others.length+' 位合适的成员。')+toSelect(others,true)+inp('body','事项与约定 · 可填写虚拟单号',(reference?'【'+reference+'】':'')+hint)+chk('approve','我已核对，允许向选中的一人发送')+btn('offer','确认并邀请'))
 const jobs=panel('协作进度',s.work.map(o=>job(o,s)).join('')||note('暂无协作。双方确认同一版约定后，由受邀方提交，发起方验收。'))
 return '<div class="guide"><div><small>'+esc(roles[r])+'　/　'+(live.length+1)+' 人在线</small><h1>'+esc(name)+'</h1></div>'+btn('mail','查看消息',{},'soft')+'</div><div class="layout"><div id="activity">'+(s.work.length?jobs+form:form+jobs)+'</div><aside>'+rules+panel('项目成员',s.peers.map(p=>'<div class="reply">'+bold(s.users[p.u]+' · '+roles[p.role])+btn('reply',p.live?'在线 · 留言':'离线 · 留言',{to:p.u},'soft')+'</div>').join('')||note('邀请同伴在另一台设备或标签页进入同一个项目。'))+otherMail(s)+'</aside></div>'
}
function switchSpace(n,openMail=false){
 if(!compat||!catalog[n])return
 if(token&&state)remember()
 stopAlerts()
 reference='';project=n;mail=openMail;replyTo=0;ready=false;last='';local={};state=null
 root.innerHTML='';$('#me').innerHTML=''
 history.replaceState(null,'','#space-'+n)
 brand();window.scrollTo(0,0)
}
document.addEventListener('change',async e=>{
 if(e.target.id!=='spaces')return
 if(window.polling)await window.polling
 if(busy)return
 busy=true
 try{switchSpace(Number(e.target.value));await load(true);notify('')}catch(err){notify(err.message)}finally{busy=false}
})
