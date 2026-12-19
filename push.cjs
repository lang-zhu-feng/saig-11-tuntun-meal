'use strict'
// 只推送本账号最新一条通知的序号和类型。正文仍由经鉴权的 state 返回。
module.exports=function watch({req,res,one,hash,check}){
 const key=hash(req.headers['x-sandbox']||'')
 const session=()=>one('select who from sessions where hash=? and until>?',key,Date.now())
 const auth=session()
 check(auth?.who>=20,'请重新登录')
 const u=auth.who,project=Number(req.headers['x-project']??11)
 check(Number.isInteger(project)&&Object.hasOwn(require('./config.cjs').projects,project),'项目编号有误')
 let seq=Number(req.headers['last-event-id']||0)
 check(Number.isSafeInteger(seq)&&seq>=0)
 res.writeHead(200,{'Content-Type':'text/event-stream; charset=utf-8','Cache-Control':'no-cache, no-transform','X-Accel-Buffering':'no'})
 res.write('event: ready\ndata: {}\n\n')
 let ping=Date.now()
 const timer=setInterval(()=>{
   try{
     if(!session()||res.destroyed){clearInterval(timer);res.end();return}
     if(res.writableNeedDrain)return
     const next=one('select seq,kind from inbox where recipient=? and project=? and opened=0 and seq>? order by seq desc limit 1',u,project,seq)
     if(next){
       seq=next.seq
       res.write('id: '+seq+'\nevent: inbox\ndata: '+JSON.stringify(next)+'\n\n')
     }else if(Date.now()-ping>15000){ping=Date.now();res.write(': ping\n\n')}
   }catch{clearInterval(timer);res.end()}
 },350)
 timer.unref()
 res.once('close',()=>clearInterval(timer))
}
