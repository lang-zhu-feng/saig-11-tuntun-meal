'use strict'
// TT/1 封装 A2A 1.0 Message。邀请方是本轮客户端，答复方是本轮服务端。
function wire(m,owner){
 const {taskId,messageId,from,to,time,type,version,payload,reason,correlationId}=m
 const p=payload
 const terms=()=>[p.item,p.place,(p.deadline||'').replace('T',' ')+' 前',p.points+' 积分'].join(' · ')
 const lines={
  '主人授权':()=> '主人已核对本版积分、见面时间和交接位置。我现在开始找附近的豚豚。',
  '邀请':()=> '你好，能帮忙带一下吗？'+terms()+'。第 '+p.round+' 轮，交接点周围 '+p.radius+' 米内。',
  '规则拒绝':()=> '这单不合适，'+reason+'。我就不打扰主人了。',
  '规则通过':()=> '距离、时段和积分都符合主人预设，我先问问主人，请等回复。',
  '询问主人':()=> '有人想请你顺路带饭。'+terms()+'。你愿意接单吗？也可以改约或婉拒。',
  '扩大范围':()=>reason+'，我把范围从 '+p.previous+' 米扩大到 '+p.radius+' 米。',
  '寻找结束':()=>reason+'。这次还没找到合适的同学。',
  '撤回':()=> '这次邀请已撤回。'+(reason||'不用再作决定了。'),
  '拒单':()=> '我问过主人了，这次不方便，请再问问其他同学。',
  '接单':()=> '主人同意原条件。'+terms()+'。双方确认好了！',
  '提议改约':()=>p.restart?'主人已改约，旧邀请已撤回。'+p.changes.join('，')+'。按新地点重新寻找。':'主人想改一下，'+(p.changes||[]).join('，')+'。第 '+version+' 版由我方确认，请你家主人核对。',
  '确认条款':()=> '我家主人也同意第 '+version+' 版。'+terms()+'。双方已确认。',
  '带饭途中':()=> '主人取好餐出发了，我会在送达时提醒你。',
  '已送达':()=> '已到'+p.place+'。拿到餐后请主人签收。',
  '确认收货':()=> '主人确认拿到餐了，谢谢！现在可以分别评价。',
  '提交评价':()=>p.state==='互评完成'?'双方均已评价，可以查看两条评价了。':'主人已提交评价。等另一方也提交后再一起揭晓。',
  '取消':()=> '主人取消了这单，约定已失效。',
  '超时':()=> '等待已超时，这一版不再接受确认。'
 }
 const text=lines[type]?.()||type
 return {messageId,taskId,contextId:'meal-'+taskId,role:from===owner&&from!==to?'ROLE_USER':'ROLE_AGENT',
  parts:[{text},{data:{type,version,...payload,...(reason?{reason}:{})}}],
  metadata:{protocol:'TT/1',from,to,time,correlationId,channel:type==='询问主人'?'owner':from===to?'local':'agent'}}
}
function screen(profile,p){
 const hour=Number(p.deadline.slice(11,13))
 const checks=[
   {key:'distance',pass:p.distance<=profile.range},
   {key:'hours',pass:hour>=profile.start&&hour<profile.end},
   {key:'points',pass:p.points>=profile.min}
 ]
 const reason=profile.paused?'主人已暂停接单':!checks[0].pass?'超出接单范围':!checks[1].pass?'不在空闲时间':!checks[2].pass?'低于最低积分':''
 return {checks,reason}
}
function changes(o,next){
 return Object.entries({item:'餐品',place:'地点',deadline:'时间',points:'积分'}).filter(([k])=>o[k]!==next[k])
  .map(([k,label])=>label+'从「'+String(o[k]).replace('T',' ')+'」改为「'+String(next[k]).replace('T',' ')+'」')
}
module.exports={wire,screen,changes}
