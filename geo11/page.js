'use strict';
(function(){
 const el=id=>document.getElementById(id),C=Geo11Core
 let round=1,counts=null,revision=0,controller
 const picker=Geo11.create(el('picker'),{
   onInvalidate(k){
     if(k==='handoff'){round=1;clear();el('summary').textContent='交接点已变，请确认新地点再查看人数。'}
     show()
   },
   onConfirm(p){
     show()
     if(p.kind==='handoff')preview()
   },
   onRound(n){round=n;show()}
 })
 function show(){
   const a=picker.get('handoff'),b=picker.get('service')
   for(const key of ['handoff','service']){
     const p=picker.get(key);el(key).textContent=p?C.site(p.siteId).name:'尚未确认'
   }
   if(a&&b){
     const m=C.metres(a.siteId,b.siteId),band=C.firstRound(m)
     el('distance').textContent='我的服务点距交接点约 '+Math.round(m)+' 米。'+(band?'第 '+band+' 轮起覆盖。':'超出 700 米服务范围。')
   }else el('distance').textContent=b?'已选择接单参考点，可继续选择交接点。':'想帮别人带饭时，可单独设置服务参考点。'
   el('round').textContent=a?'第 '+round+' 轮':''
   if(!counts)return
   el('summary').textContent=C.radius(round)+' 米内有 '+counts[round-1]+' 位候选同学'
   el('bars').replaceChildren()
   counts.forEach((count,i)=>{
     const row=document.createElement('div');row.className='bar'+(i+1===round?' active':'')
     const track=document.createElement('div'),line=document.createElement('i'),num=document.createElement('strong')
     line.style.width=(count*5)+'%';track.append(line);num.textContent=count+' 人'
     row.append(C.radii[i]+' 米',track,num);el('bars').append(row)
   })
 }
 function clear(){
   controller?.abort();revision++;counts=null;el('bars').replaceChildren();el('retry').hidden=true
 }
 async function preview(){
   const chosen=picker.get('handoff')
   if(!chosen)return
   clear()
   const rev=revision
   el('summary').textContent='正在核对匹配范围…'
   controller=new AbortController()
   const abort=controller,timer=setTimeout(()=>abort.abort(),5000)
   try{
     if(location.protocol==='file:'||!navigator.onLine)throw Error()
     const res=await fetch('./preview',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(chosen),signal:abort.signal,credentials:'omit',redirect:'error'})
     if(!res.ok)throw Error()
     const result=await res.json()
     if(rev!==revision)return
     if(!Array.isArray(result.counts)||result.counts.length!==3||!result.counts.every(x=>Number.isInteger(x)&&x>=0&&x<=20))throw Error()
     counts=result.counts;show()
   }catch{
     if(rev!==revision)return
     el('summary').textContent='暂时无法计算人数。已保留本页选点，请检查本地服务后重试。'
     el('retry').hidden=false
   }finally{clearTimeout(timer)}
 }
 el('retry').onclick=preview
})()
