// 对正在运行的本机沙盒创建一笔新互助，使用三个独立虚拟身份。
const assert=require('node:assert/strict'),base='http://127.0.0.1:'+(process.env.TUNTUN_PORT||28113)
async function agent(who){
 let token=''
 async function send(op,p={}){
  const request={op,mid:crypto.randomUUID(),...p}
  const res=await fetch(base+'/api',{method:'POST',headers:{origin:base,'content-type':'application/json','x-sandbox':token},body:JSON.stringify(request)})
  const data=await res.json();if(!res.ok)throw Error(data.error)
  if(op!=='login'&&op!=='state')console.log(JSON.stringify({request,data}))
  return data
 }
 token=(await send('login',{who})).token
 await send('state')
 return send
}
;(async()=>{
 assert.equal((await (await fetch(base+'/mode')).json()).fixtures,true,'仅允许使用隔离验收服务')
 const [a,b,c]=await Promise.all([0,1,2].map(agent))
 const draft=await a('parse',{text:'明晚六点前带两份热干面到科技门外，跑腿给五积分'})
 const payload={...draft,handoff:{kind:'handoff',siteId:'tech',confirmed:true},mid:crypto.randomUUID(),money:true,meet:true,location:true}
 const {id}=await a('publish',payload);assert.equal((await a('publish',payload)).id,id)
 const task=async fn=>(await fn('state')).tasks.find(o=>o.id===id)
 assert(await task(c),'星野未收到邀请，请在新的测试库运行')
 await c('accept',{id,v:1,money:true,meet:true,location:true})
 await c('deliver',{id,v:1});await a('receive',{id,v:1})
 await a('review',{id,v:1,stars:5,note:'准时送达'});await c('review',{id,v:1,stars:4,note:'交接清楚'})
 const o=await task(a);assert.equal(o.reviews.length,2);console.log(JSON.stringify(o,null,2))
 await Promise.all([a,b,c].map(x=>x('logout')))
})().catch(e=>{console.error(e);process.exitCode=1})
