'use strict';
(function(root,make){
 if(typeof module==='object'&&module.exports) module.exports=make(require('./sites.js'))
 else root.Geo11Core=make(root.Geo11Sites)
})(globalThis,function(source){
 const sites=Object.freeze(source.map(p=>Object.freeze({...p})))
 const byId=new Map(sites.map(p=>[p.id,p]))
 const radii=Object.freeze([150,350,700]), R=6371000, rad=Math.PI/180
 const bounds=Object.freeze([30.522,114.339,30.552,114.378])
 function site(id){
   if(!byId.has(id))throw new RangeError('请选择地图列表中的公共点。')
   return byId.get(id)
 }
 function radius(round){
   if(!Number.isInteger(round)||round<1||round>3)throw new RangeError('轮次应为 1、2 或 3。')
   return radii[round-1]
 }
 function distance(a,b){
   for(const p of [a,b]){
     if(!p||!Number.isFinite(p.lat)||!Number.isFinite(p.lng)||Math.abs(p.lat)>90||Math.abs(p.lng)>180)
       throw new RangeError('位置不可用，请手选公共点。')
   }
   const d=Math.sin((b.lat-a.lat)*rad/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((b.lng-a.lng)*rad/2)**2
   return 2*R*Math.asin(Math.sqrt(Math.min(1,d)))
 }
 const metres=(a,b)=>distance(site(a),site(b))
 const inBounds=p=>p.lat>=bounds[0]&&p.lat<=bounds[2]&&p.lng>=bounds[1]&&p.lng<=bounds[3]
 function nearest(p){
   if(!inBounds(p))return null
   return sites.reduce((best,x)=>distance(p,x)<distance(p,best)?x:best)
 }
 function firstRound(m){
   if(!Number.isFinite(m)||m<0)throw new RangeError('距离应为非负数。')
   const i=radii.findIndex(r=>m<=r)
   return i===-1?null:i+1
 }
 return Object.freeze({sites,radii,bounds,site,radius,distance,metres,nearest,firstRound,inBounds})
})
