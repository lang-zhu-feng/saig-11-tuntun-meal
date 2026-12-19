'use strict';
(function(){
 const L=window.L,B=window.Geo11Base
 if(!L||!B)return
 // Grid tiles painted from bundled quarter-metre Web Mercator geometry.
 const origin=L.CRS.EPSG3857.project(L.latLng(30.522,114.339))
 const data={}
 for(const [kind,features] of Object.entries(B.layers)){
   data[kind]=features.map(f=>{
     let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity
     const path=new Path2D()
     for(let i=0;i<f.length;i+=2){
       const x=f[i],y=-f[i+1]
       if(i===0)path.moveTo(x,y);else path.lineTo(x,y)
       x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1)
     }
     return {x0,x1,y0,y1,path}
   })
 }
 const lake=new Path2D()
 data.lake.forEach(s=>lake.addPath(s.path))
 const labels=B.labels.map(([text,x,y,k])=>({text,k,pos:L.CRS.EPSG3857.unproject(L.point(origin.x+x/4,origin.y+y/4))}))
 const Ground=L.GridLayer.extend({
   createTile(coords){
     const tile=document.createElement('canvas'),ratio=Math.min(2,window.devicePixelRatio||1)
     tile.width=tile.height=256*ratio
     const ctx=tile.getContext('2d'),z=coords.z
     ctx.fillStyle='#f5f3e9';ctx.fillRect(0,0,tile.width,tile.height)
     const o=L.CRS.EPSG3857.latLngToPoint(L.latLng(30.522,114.339),z).subtract(coords.scaleBy(L.point(256,256)))
     const s=256*2**z/(8*Math.PI*6378137)
     ctx.setTransform(ratio*s,0,0,ratio*s,o.x*ratio,o.y*ratio)
     const left=(-o.x-26)/s,top=(-o.y-26)/s,right=left+308/s,bottom=top+308/s
     ctx.lineJoin=ctx.lineCap='round'
     function paint(key,color,width=0){
       ctx.fillStyle=ctx.strokeStyle=color
       ctx.lineWidth=width/s
       for(const f of data[key]){
         if(f.x1<left||f.y1<top||f.x0>right||f.y0>bottom)continue
         if(width)ctx.stroke(f.path);else ctx.fill(f.path)
       }
     }
     ctx.fillStyle='#aadbe7';ctx.fill(lake,'evenodd')
     paint('green','#d7e6c9');paint('water','#aadbe7');paint('pitch','#b8dcbf')
     paint('roof','#e2ded3')
     if(z>=17)paint('roof','#d4cfc2',0.7)
     const factor=2**((z-16)*0.72)
     if(z>=16)paint('path','#fffdf7',Math.max(1,1.15*factor))
     const roads=[['local',2.45,'#fff'],['road',4,'#fff'],['main',6,'#ffda96']]
     for(const [k,w] of roads)paint(k,k==='main'?'#e5bb7c':'#d9d5c8',w*factor+1.3)
     for(const [k,w,c] of roads)paint(k,c,w*factor)
     return tile
   }
 })
 window.Geo11Ground=function(map){
   const [a,b,c,d]=Geo11Core.bounds
   new Ground({noWrap:true,bounds:[[a,b],[c,d]],attribution:'<a href="https://www.openstreetmap.org/copyright" rel="noreferrer noopener" target="_blank">© OpenStreetMap contributors · ODbL</a>'}).addTo(map)
   const group=L.layerGroup().addTo(map)
   function labelMap(){
     group.clearLayers()
     const z=map.getZoom(),placed=[],size=map.getSize()
     for(const t of labels){
       if(z<15.5&&t.k!=='water'&&!['八一路','东湖南路','珞喻路','樱花大道','珞狮路','天鹅路','广八路','珞珈山路','梅园路','卓刀泉北路','学府路','万林艺术博物馆','老图书馆','卓尔体育馆','宋卿体育馆','行政楼','桂园操场','九一二操场','星湖体育馆','珞珈山路','校史馆','星空广场','珞狮北路','珞南一路','桂园路','松园西路','东湖南路'].includes(t.text))continue
       const v=map.latLngToContainerPoint(t.pos),w=t.text.length*12+8
       if(v.x<w/2||v.y<12||v.x>size.x-w/2||v.y>size.y-20)continue
       if(placed.some(([x,y,width])=>Math.abs(x-v.x)<(width+w)/2+10&&Math.abs(y-v.y)<28))continue
       if(Geo11Core.sites.some(p=>{const q=map.latLngToContainerPoint(p);return Math.abs(q.x-v.x)<w/2+15&&Math.abs(q.y-v.y)<26}))continue
       placed.push([v.x,v.y,w])
       const el=document.createElement('span');el.textContent=t.text
       L.marker(t.pos,{interactive:false,keyboard:false,pane:'geoText',icon:L.divIcon({html:el,className:'g11-label g11-'+t.k,iconSize:[w,18]})}).addTo(group)
     }
   }
   map.createPane('geoText').style.zIndex='370'
   map.on('moveend resize',labelMap);labelMap()
 }
})()

