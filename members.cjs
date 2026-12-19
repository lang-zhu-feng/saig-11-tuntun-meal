'use strict'
const crypto=require('node:crypto')
const derive=require('node:util').promisify(crypto.scrypt)
const {projects,shared}=require('./config.cjs')
const V=require('./validation.js')
module.exports=({validate,db,one,run,rows,put,get,hash,check,issue,transact,app})=>{
 db.exec(`CREATE TABLE IF NOT EXISTS members(
   u INTEGER PRIMARY KEY, nick TEXT UNIQUE, salt TEXT, proof TEXT, created INTEGER);
 CREATE TABLE IF NOT EXISTS agents(
   u INTEGER, project INTEGER, role INTEGER, available INTEGER, seen INTEGER,
   PRIMARY KEY(u,project));
 CREATE TABLE IF NOT EXISTS inbox(
   seq INTEGER PRIMARY KEY, project INTEGER, recipient INTEGER, sender INTEGER,
   kind TEXT, ref TEXT, content TEXT, at INTEGER, opened INTEGER DEFAULT 0);
 CREATE INDEX IF NOT EXISTS mailbox ON inbox(recipient,project,seq);
 CREATE INDEX IF NOT EXISTS directory ON agents(project,seen);
 CREATE TABLE IF NOT EXISTS handoffs(
   id TEXT PRIMARY KEY, project INTEGER, a INTEGER, b INTEGER, author INTEGER,
   body TEXT, version INTEGER, stage TEXT, at INTEGER);
 CREATE INDEX IF NOT EXISTS scope ON handoffs(project,at);`)
 const attempts=new Map()
 let deriving=0
 async function authenticate(p,ip,token){
   const nick=V.nick(p.nick)
   const errors=V.account(p,p.op)
   if(!errors.nick&&p.op==='register'&&one('select 1 from members where nick=?',nick))errors.nick='这个昵称已被使用，请换一个或直接登录。'
   validate(errors)
   const now=Date.now()
   for(const [k,v] of attempts)if(v.until<=now)attempts.delete(k)
   const bucket=attempts.get(ip)||{until:now+60000,count:0}
   attempts.set(ip,bucket)
   check(++bucket.count<=30&&deriving<6,'请求较多，请稍后重试')
   const current=one('select * from members where nick=?',nick)
   const changing=p.op==='password'
   const salt=current?.salt||crypto.randomBytes(16).toString('hex')
   let proof,nextProof,nextSalt
   deriving++
   try{
     proof=await derive(p.password,salt,64)
     if(changing){
       nextSalt=crypto.randomBytes(16).toString('hex')
       nextProof=await derive(p.next,nextSalt,64)
     }
   }finally{deriving--}
   return transact(()=>{
     let u=current?.u
     if(p.op==='register'){
       if(one('select 1 from members where nick=?',nick))validate({nick:'这个昵称已被使用，请换一个或直接登录。'})
       check(Number.isInteger(p.building)&&p.building>=0&&p.building<4,'请选择虚拟楼栋')
       u=one('select coalesce(max(u),19)+1 as id from members').id
       run('insert into members values(?,?,?,?,?)',u,nick,salt,proof.toString('hex'),now)
       put('profiles',u,{name:nick,style:['温柔','直爽','活泼'][u%3],building:['北苑','东苑','南苑','西苑'][p.building],start:7,end:22,min:0,range:700})
     }else{
       if(!current||!one('select 1 from members where u=? and proof=?',u,current.proof)||!crypto.timingSafeEqual(proof,Buffer.from(current.proof,'hex')))validate({password:'昵称或口令不正确，请检查后重试。'})
       if(changing){
         check(one('select 1 from sessions where who=? and hash=? and until>?',u,hash(token),Date.now()),'请重新登录')
         run('update members set proof=?,salt=? where u=?',nextProof.toString('hex'),nextSalt,u)
         run('delete from sessions where who=?',u)
       }
     }
     return issue(u,'',now)
   })
 }
 function names(project,u){
   const roster={}
   for(const x of rows('select m.u,m.nick from members m join agents g on m.u=g.u where g.project=?',project))roster[x.u]=x.nick
   return roster
 }
 function join(u,n,now){
   run('insert into agents values(?,?,?,?,?) on conflict(u,project) do update set seen=excluded.seen',u,n,n===11?1:0,1,now)
 }
 function state(u,n,now){
   join(u,n,now)
   const agent=one('select role,available from agents where u=? and project=?',u,n)
   const peers=rows('select u,role,available,seen>? as live from agents where project=? and u<>? order by live desc,u',now-9000,n,u)
   const badges=Object.fromEntries(rows('select project,count(*) as total from inbox where recipient=? and opened=0 group by project',u).map(r=>[r.project,r.total]))
   if(!shared)for(const k in badges)if(k!=='11')delete badges[k]
   const inbox=rows('select * from inbox where recipient=? and project=? order by seq desc',u,n)
   const work=rows('select * from handoffs where project=? and (a=? or b=?) order by at desc',n,u,u)
   return {member:true,project:n,projects,users:names(n,u),agent,peers,badges,inbox,work}
 }
 function send(n,from,to,kind,ref,content,t){
   run('insert into inbox(project,recipient,sender,kind,ref,content,at) values(?,?,?,?,?,?,?)',n,to,from,kind,ref,content,t)
 }
 function meal(m){
   if(m.to<20||['主人授权','邀请','规则通过'].includes(m.type))return
   let label=m.type
   if(label==='询问主人'){
     const i=get('invites',m.taskId+'-'+m.to)
     if(i?.state!=='待回复')return
     label='有同学想请你带饭'
   }
   const {item,place,deadline,points}=m.payload
   const body=[item,place,deadline?.replace('T',' '),points==null?'':points+' 积分',m.reason].filter(Boolean).join(' · ')
   send(11,m.payload.requester??m.from,m.to,label,m.taskId,m.a2a?.parts[0].text||body||'请查看互助进度',Date.now())
 }
 function act(u,n,p,t){
   const agent=one('select * from agents where project=? and u=?',n,u)
   check(agent,'请先进入本项目')
   const clean=(s,max=240)=>{
     check(typeof s==='string'&&s.trim()&&Array.from(s.trim()).length<=max&&!/\d{11}/.test(s),'请填写 1–'+max+' 字虚构内容，不含联系方式')
     return s.trim()
   }
   if(p.op==='read'){
     check(Number.isSafeInteger(p.seq)&&p.seq>0)
     run('update inbox set opened=? where project=? and recipient=? and opened=0 and seq<=?',t,n,u,p.seq)
     return
   }
   if(p.op==='settings'){
     check(n!==11&&[0,1].includes(p.role)&&typeof p.available==='boolean')
     run('update agents set role=?,available=? where u=? and project=?',p.role,+p.available,u,n)
     return
   }
   if(p.op==='chat'){
     if(n===11)validate(V.extra(p,'chat'))
     check(Number.isSafeInteger(p.to)&&p.to!==u&&one('select 1 from agents where project=? and u=?',n,p.to),'请先选择同一项目的收件人')
     const body=clean(p.body)
     send(n,u,p.to,'留言','',body,t)
     run("insert into inbox(project,recipient,sender,kind,ref,content,at,opened) values(?,?,?,'已发',?,?,?,?)",n,u,u,String(p.to),body,t,t)
     return
   }
   check(n!==11,'请使用带饭任务卡')
   if(p.op==='offer'){
     check(p.approve===true,'请核对协作内容后确认')
     const body=clean(p.body)
     const candidates=rows('select u from agents where project=? and role<>? and available=1 and u<>? and seen>? order by seen desc,u',n,agent.role,u,t-9000)
     const b=p.to===0?candidates[0]?.u:candidates.find(c=>c.u===p.to)?.u
     check(b,'暂时没有在线且愿意接收的对方角色，可先留言')
     const id=crypto.randomUUID()
     run("insert into handoffs values(?,?,?,?,?,?,1,'待确认',?)",id,n,u,b,u,body,t)
     send(n,u,b,'协作邀请',id,body,t)
     return {id}
   }
   const o=one('select * from handoffs where id=? and project=? and (a=? or b=?)',String(p.id),n,u,u)
   check(o&&o.version===p.version,'协作内容已更新，请重新核对')
   const to=o.a===u?o.b:o.a
   let kind
   if(p.op==='counter'&&o.stage==='待确认'){
     check(p.approve===true,'请先确认修改')
     o.body=clean(p.body);o.version++;o.author=u;kind='提出修改'
   }else if(p.op==='agree'&&o.stage==='待确认'&&o.author!==u){
     check(p.approve===true,'请先核对本版内容')
     kind=o.stage='已确认'
   }else if(p.op==='reject'&&o.stage==='待确认'){
     kind=o.stage=o.author===u?'已撤回':'已婉拒'
   }else if(p.op==='submit'&&o.stage==='已确认'&&o.b===u){
     kind=o.stage='待验收'
   }else if(p.op==='finish'&&o.stage==='待验收'&&o.a===u){
     kind=o.stage='已完成'
   }else check(false)
   run('update handoffs set body=?,version=?,stage=?,author=?,at=? where id=?',o.body,o.version,o.stage,o.author,t,o.id)
   send(n,u,to,kind,o.id,'第 '+o.version+' 版 · '+o.body,t)
 }
 return {authenticate,state,act,meal,projects}
}
