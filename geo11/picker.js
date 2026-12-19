'use strict';
(function(){
 const C=window.Geo11Core
 const title={handoff:'交接点',service:'服务参考点'}
 function create(host,options={}){
   if(!host||!C)throw Error('请先载入公共点目录。')
   let kind=options.kind||'handoff', round=options.round??1
   if(!Object.hasOwn(title,kind))throw Error('请选择交接或服务模式。')
   C.radius(round)
   const saved={handoff:null,service:null}
   for(const k of Object.keys(saved)){
     if(options.initial?.[k])saved[k]=C.site(options.initial[k]).id
   }
   const draft={...saved}
   let active=true,serial=0,map,circles,marks=[],observer,expected=null
   host.innerHTML=`<div class="g11">
    <div class="g11-modes" role="group" aria-label="设置位置">
     <button type="button" data-kind="handoff">交接点</button><button type="button" data-kind="service">服务参考点</button>
    </div>
    <p class="g11-help"></p>
    <div class="g11-toolbar">
     <button type="button" class="g11-geo"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="6"/><circle cx="10" cy="10" r="2"/><path d="M10 1v3m0 12v3M1 10h3m12 0h3"/></svg>定位一次</button>
     <button type="button" class="g11-fit">总览范围</button>
     <button type="button" class="g11-back">回到选点</button>
    </div>
    <div class="g11-ref" role="status"></div>
    <div class="g11-net" role="status"></div>
    <div class="g11-frame"><div class="g11-map" role="region" aria-label="武汉大学珞珈山片区公共点地图，可拖动、缩放和点选"></div>
     <div class="g11-badge"></div>
    </div>
    <div class="g11-legend"><span><i></i>公共点</span><span><i></i>交接点</span><span><i></i>服务点</span></div>
    <div class="g11-rings" role="group" aria-label="查看各轮半径"></div>
    <p class="g11-detail"></p>
    <div class="g11-edit">
     <label><span></span><select></select></label>
     <button type="button" class="g11-save"></button>
    </div>
    <div class="g11-check" role="status"></div>
    <p class="g11-fine">定位仅在此页推荐附近地标，不记录设备位置。请约在可安全停留的公共区域，校门外见面，遵守现场通行规定。</p>
   </div>`
   const find=sel=>host.querySelector(sel),el=s=>find('.g11-'+s)
   const select=find('select'),check=el('check')
   select.add(new Option('请选择公共点',''))
   C.sites.forEach(p=>select.add(new Option(p.name,p.id)))
   const modeButtons=[...host.querySelectorAll('[data-kind]')]
   el('modes').hidden=!!options.fixedKind
   function hint(text,bad=false){
     check.textContent=text;check.classList.toggle('g11-error',bad)
     select.setAttribute('aria-invalid',String(bad))
   }
   function invalidate(){
     serial++;expected=null
     el('geo').disabled=false;el('ref').replaceChildren()
   }
   function get(k=kind){
     if(!Object.hasOwn(saved,k))throw Error('未知位置类型')
     return saved[k]&&draft[k]===saved[k]?{kind:k,siteId:saved[k],confirmed:true}:null
   }
   function focusSite(id,zoom){
     if(map&&id)map.setView(C.site(id),zoom??Math.max(16,map.getZoom()),{animate:false})
   }
   function centre(){return draft.handoff&&C.site(draft.handoff)}
   function fit(){
     if(!map)return
     const c=centre()
     if(c)map.fitBounds(L.latLng(c).toBounds(1440),{padding:[12,12],maxZoom:17,animate:false})
     else if(draft.service)focusSite(draft.service,16)
     else map.fitBounds(C.sites.map(p=>[p.lat,p.lng]),{padding:[24,28],animate:false})
   }
   function choose(id,focus=true){
     if(options.readOnly)return
     if(id)C.site(id)
     const different=draft[kind]!==id
     invalidate()
     if(different){
       draft[kind]=id||null;saved[kind]=null
       if(kind==='handoff'&&!options.lockRound)round=1
     }
     render()
     if(focus&&id){if(kind==='handoff')fit();else focusSite(id)}
     if(different)options.onInvalidate?.(kind)
   }
   function switchKind(k){
     if(!Object.hasOwn(title,k)||options.fixedKind&&kind!==k)throw Error('位置类型不可切换。')
     invalidate();kind=k;render()
     if(draft[k])focusSite(draft[k])
   }
   function setRound(n){
     C.radius(n);round=n;render()
   }
   function ringButtons(){
     el('rings').replaceChildren()
     C.radii.forEach((r,i)=>{
       const button=document.createElement('button')
       button.type='button';button.dataset.round=i+1
       button.textContent='第'+['一','二','三'][i]+'轮 · '+r+' 米'
       button.setAttribute('aria-pressed',String(i+1===round))
       button.disabled=!!options.lockRound||!centre()
       button.onclick=()=>{
         setRound(i+1);options.onRound?.(round)
         if(map&&centre())map.fitBounds(L.latLng(centre()).toBounds(r*2.1),{padding:[24,24],maxZoom:18,animate:false})
       }
       el('rings').append(button)
     })
   }
   function placeTips(){
     const size=map.getSize()
     for(const [p,m] of marks){
       const tip=m.getTooltip()
       if(!tip?.options.permanent)continue
       const v=map.latLngToContainerPoint(p),node=tip.getElement()
       if(!node)continue
       node.hidden=v.x<0||v.y<0||v.x>size.x||v.y>size.y
       if(node.hidden)continue
       const margin=node.offsetWidth/2+5
       let dir=p.id===draft.handoff?'top':'bottom'
       if(v.y<55)dir='bottom'
       if(v.y>size.y-75)dir='top'
       if(v.x<margin)dir='right'
       else if(v.x>size.x-margin)dir='left'
       if(dir===tip.options.direction)continue
       tip.options.direction=dir
       tip.options.offset={top:[0,-12],bottom:[0,12],right:[12,0],left:[-12,0]}[dir]
       tip.update()
     }
   }
   function paint(){
     if(!map)return
     circles.clearLayers()
     const c=centre()
     if(c)for(let i=2;i>=0;i--){
       const hot=i===round-1
       L.circle(c,{radius:C.radii[i],color:hot?'#086857':'#438876',weight:hot?3:1.6,dashArray:hot?null:'6 5',
         opacity:hot?1:.88,fillOpacity:hot ? .10 : .018,interactive:false}).addTo(circles)
     }
     for(const [p,m] of marks){
       const a=p.id===draft.handoff,b=p.id===draft.service,selected=a||b
       const type=a&&b?'both':a?'handoff':b?'service':'ordinary'
       const badge=type==='both'?'双':a?'交':b?'服':''
       const label=document.createElement('span');label.className='g11-dot '+type;label.textContent=badge
       m.setIcon(L.divIcon({html:label,className:'g11-pin',iconSize:[30,30]}))
       m.setZIndexOffset(selected?1200:0)
       const node=m.getElement();node?.setAttribute('aria-label',(options.readOnly?'':'选择')+p.name)
       if(m.getTooltip())m.unbindTooltip()
       const text=document.createElement('span');text.textContent=p.name
       m.bindTooltip(text,{permanent:selected,direction:a?'top':b?'bottom':'auto',offset:a?[0,-12]:b?[0,12]:[0,0],className:'g11-tip'})
     }
     placeTips()
   }
   function render(){
     const handoff=kind==='handoff'
     modeButtons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.kind===kind)))
     el('help').textContent=handoff?'选择双方见面的公共点。改点后请重新确认，再单独授权分享。':'选择你方便接单的公共点。仅用于匹配，不会向其他人显示。'
     el('badge').textContent=centre()?('第 '+round+' 轮　'+C.radius(round)+' 米'):'武汉 · 珞珈山'
     el('back').disabled=!draft[kind]||!map
     el('fit').disabled=!map
     el('save').textContent='确认'+title[kind]
     find('.g11-edit span').textContent='手选'+title[kind]
     select.value=draft[kind]||''
     const n=draft[kind]?C.site(draft[kind]).name:''
     hint(n?(get()?'已确认'+title[kind]+' · '+n:'待确认 · '+n):'点地图上的圆点，或从列表选取。')
     el('detail').textContent=centre()?'三圈均以交接点为圆心。显示直线距离，不代表步行路程。':'选好交接点后，地图将显示三轮直线范围。'
     const serviceOnly=!handoff&&options.fixedKind&&!centre()
     el('rings').hidden=!!serviceOnly
     if(serviceOnly)el('detail').textContent='以所选公共点为接单参考。接单范围按它与订单交接点之间的直线距离计算。'
     if(centre()&&draft.service){
       const d=C.metres(draft.handoff,draft.service),band=C.firstRound(d)
       el('detail').textContent='两点直线约 '+Math.round(d)+' 米，'+(band?'第 '+band+' 轮可覆盖。':'超出 700 米。')+'实际步行距离可能更长。'
     }
     ringButtons();paint()
   }
   function confirm(){
     if(!draft[kind]){
       hint('请先在地图或列表选一个'+title[kind]+'。',true);select.focus();return null
     }
     invalidate()
     saved[kind]=draft[kind]
     const result=get();render();options.onConfirm?.(result)
     return result
   }
   function network(){
     el('net').textContent=!navigator.onLine?'当前离线，仍可用本地地图手选，联网后再同步。':''
   }
   function locate(){
     invalidate()
     const out=el('ref'),t=serial,k=kind
     const valid=()=>active&&t===serial&&kind===k
     const fail=msg=>{if(valid()){out.textContent=msg+' 可从地图或列表手选。';el('geo').disabled=false}}
     if(!window.isSecureContext)return fail('当前连接不安全，浏览器无法定位。手机请使用 HTTPS。')
     if(!navigator.geolocation)return fail('此浏览器不支持定位。')
     out.textContent='正在获取一次位置，仅在本机查找附近公共点。'
     const stop=document.createElement('button');stop.textContent='取消';stop.type='button';stop.onclick=invalidate;out.append(stop)
     el('geo').disabled=true
     function suggest(point){
       expected=point.id
       out.textContent='附近地标 · '+point.name+'。定位有误差，请核对。'
       const use=document.createElement('button');use.type='button';use.textContent='选为'+title[k]
       use.onclick=()=>{if(valid()&&expected)choose(expected)}
       const clear=document.createElement('button');clear.type='button';clear.textContent='清除参考';clear.onclick=invalidate
       out.append(use,clear)
     }
     try{
       navigator.geolocation.getCurrentPosition(pos=>{
         if(!valid())return
         el('geo').disabled=false
         const {latitude:lat,longitude:lng,accuracy}=pos.coords
         if(!Number.isFinite(lat)||!Number.isFinite(lng)||!Number.isFinite(accuracy)||accuracy<0)return fail('设备未返回有效位置。')
         if(!C.inBounds({lat,lng}))return fail('定位不在武汉珞珈山底图范围内，未更改选点。')
         if(accuracy>300)return fail('定位误差较大，无法可靠推荐。')
         const nearest=C.nearest({lat,lng})
         if(!nearest||C.distance({lat,lng},nearest)>700)return fail('附近 700 米未收录公共点。')
         suggest(nearest)
       },err=>fail(({1:'未获定位权限，请在浏览器中允许后重试。',2:'设备暂时无法定位，请检查定位服务。',3:'定位超时，请重试。'})[err.code]||'定位失败，请重试。'),
       {enableHighAccuracy:false,maximumAge:0,timeout:8000})
     }catch{fail('无法请求定位，请检查浏览器权限。')}
   }
   modeButtons.forEach(b=>b.onclick=()=>switchKind(b.dataset.kind))
   select.onchange=()=>choose(select.value||null)
   if(options.readOnly){
     for(const part of ['geo','edit','check','fine'])el(part).hidden=true
   }
   el('geo').onclick=locate;el('save').onclick=confirm
   el('fit').onclick=fit;el('back').onclick=()=>focusSite(draft[kind])
   window.addEventListener('online',network);window.addEventListener('offline',network)
   network()
   if(window.L&&window.Geo11Ground){
     const [a,b,c,d]=C.bounds
     map=L.map(el('map'),{maxBounds:[[a,b],[c,d]],maxBoundsViscosity:1,zoomSnap:.25,minZoom:14.5,maxZoom:18.5,
       zoomAnimation:false,fadeAnimation:false,markerZoomAnimation:false,attributionControl:false})
     map.setView(centre()||C.site(draft.service||'tech'),16,{animate:false})
     L.control.attribution({prefix:false}).addTo(map)
     L.control.scale({imperial:false,maxWidth:86}).addTo(map)
     Geo11Ground(map)
     circles=L.layerGroup().addTo(map)
     for(const p of C.sites){
       const marker=L.marker(p,{keyboard:!options.readOnly,interactive:!options.readOnly,title:p.name,alt:p.name,icon:L.divIcon({className:'g11-pin'}),riseOnHover:true}).addTo(map)
       marker.on('click',()=>choose(p.id,false))
       marks.push([p,marker])
     }
     map.on('moveend resize',placeTips)
     if(!options.readOnly)map.on('click',e=>{
       const n=C.nearest(e.latlng)
       if(n&&C.distance(n,e.latlng)<=80)choose(n.id,false)
       else hint('这里没有可选公共点。请点圆点或从列表选择，现有选择已保留。',true)
     })
     if(window.ResizeObserver){
       observer=new ResizeObserver(()=>{if(active)map.invalidateSize({pan:false})});observer.observe(el('map'))
     }
   }else{
     el('frame').hidden=true;el('legend').hidden=true
     el('help').before(Object.assign(document.createElement('p'),{textContent:'底图未载入，请从下方列表手选公共点。'}))
   }
   render()
   if(options.readOnly)el('help').textContent='公共交接点 · '+C.site(saved.handoff).name+'。可拖动、缩放查看周边。'
   if(centre())fit()
   return Object.freeze({get,confirm,choose,switchKind,setRound,fit,
     destroy(){
       active=false;invalidate();observer?.disconnect()
       window.removeEventListener('online',network);window.removeEventListener('offline',network)
       map?.remove();host.replaceChildren()
     }
   })
 }
 window.Geo11=Object.freeze({create})
})()
