'use strict'
const assert=require('node:assert/strict')
const C=require('./core.js'),R=require('./routing.cjs')
const results=[]
function test(label,check){check();results.push(label);console.log('通过',label)}
const person=(u,serviceId,range=700)=>({u,serviceId,online:true,enabled:true,range})
const data={owner:0,handoffId:'tech',people:[person(0,'tech'),person(1,'tech'),person(2,'gate'),person(3,'five'),person(4,'gui'),person(5,'gate',150),person(6,'bad'),{...person(7,'tech'),online:false},{...person(8,'tech'),enabled:false},person(2,'plaza')]}
test('23 个公开地标，编号及 OSM 节点唯一，WGS84 距离对称',()=>{
 assert.equal(C.sites.length,23)
 for(const k of ['id','osm'])assert.equal(new Set(C.sites.map(p=>p[k])).size,23)
 for(const a of C.sites){
   assert(C.inBounds(a));assert.equal(C.nearest(a).id,a.id)
   assert.equal(C.metres(a.id,a.id),0)
   for(const b of C.sites)assert.equal(C.distance(a,b),C.distance(b,a))
 }
 assert(Math.abs(C.metres('tech','gate')-259)<1)
 assert.equal(C.nearest({lat:0,lng:0}),null)
 assert.throws(()=>C.distance({lat:0,lng:Infinity},C.sites[0]))
})
test('150、350、700 米含边界，外侧 1 毫米分入下一轮或排除',()=>{
 for(const [i,r] of C.radii.entries()){
   assert.equal(C.firstRound(r-.001),i+1)
   assert.equal(C.firstRound(r),i+1)
   assert.equal(C.firstRound(r+.001),i===2?null:i+2)
   for(const delta of [-.001,.001]){
     const distance=C.distance({lat:0,lng:0},{lat:(r+delta)/6371000*180/Math.PI,lng:0})
     assert(Math.abs(distance-r-delta)<1e-8);assert.equal(C.firstRound(distance),C.firstRound(r+delta))
   }
 }
 for(const bad of [0,1.2,4,'1',undefined])assert.throws(()=>C.radius(bad))
 for(const bad of [NaN,-1,Infinity])assert.throws(()=>C.firstRound(bad))
})
test('无效公共点、私带坐标、未确认、未独立同意分享均被拒绝',()=>{
 const p={kind:'handoff',siteId:'tech',confirmed:true}
 assert.equal(R.canShare(p,true),'tech')
 for(const invalid of [null,{},[],{...p,siteId:'constructor'},{...p,siteId:'地点'},{...p,latitude:30},{...p,position:{}},{...p,confirmed:1},{...p,kind:'service'}])assert.throws(()=>R.selection(invalid,'handoff'))
 assert.throws(()=>R.canShare(p,false))
 assert.equal(R.selection({...p,kind:'service'},'service'),'tech')
})
test('切换交接点或服务点改变筛选，排除本人、离线、停接、资料无效和超服务范围者',()=>{
 const before=structuredClone(data)
 assert.deepEqual(R.summary(data),{counts:[1,2,3]})
 assert.deepEqual(R.candidates({...data,round:3}).map(p=>p.u),[1,2,3])
 assert.deepEqual(R.candidates({...data,handoffId:'gui',round:1}).map(p=>p.u),[4])
 assert.deepEqual(R.candidates({...data,people:[person(1,'gui')],round:1}),[])
 assert.equal(R.candidates({...data,people:[person(1,'gate',C.metres('tech','gate'))],round:2}).length,1)
 assert.equal(R.candidates({...data,people:[person(1,'gate',C.metres('tech','gate')-.001)],round:2}).length,0)
 assert.deepEqual(data,before)
})
test('拒绝、超时后按轮扩围，不重复邀请，仍在等待时不提前扩围',()=>{
 const asked=[]
 for(const [round,reason] of ['start','declined','timeout'].entries()){
   const next=R.advance({...data,asked,round,pending:0,reason})
   assert.equal(next.radius,C.radii[round])
   assert.deepEqual(next.group.map(p=>p.u),[round+1])
   asked.push(...next.group.map(p=>p.u))
 }
 assert.equal(R.advance({...data,asked,round:3,pending:0,reason:'timeout'}).done,true)
 assert.throws(()=>R.advance({...data,round:1,reason:'declined',pending:1}))
 assert.equal(R.advance({...data,round:0,pending:0,reason:'start',asked:[1,2]}).round,3)
 assert.equal(R.advance({...data,round:1,pending:0,reason:'offline',asked:[1],people:[person(1,'gate')]}).done,true)
})
module.exports=results
