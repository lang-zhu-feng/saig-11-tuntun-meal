'use strict'
module.exports=function parse(input,now){
 const s=input.normalize('NFKC').replace(/两点/g,'二点').replace(/两积分/g,'二积分')
 const atoms='零一二三四五六七八九'
 function number(x){
   if(/^\d+(?:\.\d+)?$/.test(x))return Number(x)
   if(!/^(?:[一二三四五六七八九]?十[一二三四五六七八九]?|[零一二两三四五六七八九])$/.test(x))return NaN
   if(x==='两')return 2
   if(!x.includes('十'))return atoms.indexOf(x)
   const [a,b]=x.split('十')
   return (a?atoms.indexOf(a):1)*10+(b?atoms.indexOf(b):0)
 }
 const tm=s.match(/(后天|明天|明|今天|今)?\s*(上午|中午|下午|晚上|傍晚|晚|早上|早|凌晨)?\s*([零一二两三四五六七八九十\d]+)(?:点(?:钟)?|:)(半|[一三13]刻|[零一二两三四五六七八九十\d]+分?)?(?:以?前|之?前|左右)?/)
 const fees=[...s.matchAll(/(?:跑腿(?:费|积分)?|给|酬谢|愿意付|报酬|奖励)?\s*(?:给|付|是|为)?\s*([负\-零一二两三四五六七八九十\d.]+)\s*(?:个)?(?:虚拟)?积分/g)]
 let deadline=''
 if(tm){
   const day=tm[1]||s.match(/后天|明天|今天|[今明](?=早|晚)/)?.[0]
   const period=tm[2]||s.match(/上午|中午|下午|晚上|傍晚|[明今]晚|早上|[明今]早|凌晨/)?.[0]
   let h=number(tm[3]),m=tm[4]==='半'?30:tm[4]?.endsWith('刻')?number(tm[4][0])*15:number(tm[4]?.replace(/分$/,'')||'0')
   if((/晚|下午/.test(period)&&h<12)||(period==='中午'&&h>=1&&h<=3))h+=12
   if((period==='凌晨'||period==='晚上')&&h===12)h=0
   if(h>=0&&h<24&&m>=0&&m<60&&(period||h>=12||tm[0].includes(':'))&&!tm[0].includes('左右')){
     const d=new Date(now+28800000+(day==='后天'?2:day?.startsWith('明')?1:0)*86400000)
     d.setUTCHours(h,m,0,0);deadline=d.toISOString().slice(0,16)
   }
 }
 const price=fees.length===1?number(fees[0][1]):NaN
 let rest=s
 if(tm)rest=rest.replace(tm[0],',').replace(/(?:今天|明天|后天|明早|明晚|今早|今晚)(?:上午|中午|下午|早上|晚上|傍晚|凌晨)?/g,',')
 for(const f of fees)rest=rest.replace(f[0],',')
 rest=rest.replace(/(?:最晚|截止到?|在|于|跑腿费|愿意付|我出|我给|奖励|酬谢|跑腿)\s*,/g,',')
 const placeMatch=rest.match(/(?:送到|送至|送去|放在|交到|到|交接地[点址]?是?)\s*([^,。?!；;、]+)|(?:在)\s*([^,。?!；;、]+?)\s*(?:见面|交接|取餐|等你)/)
 const place=(placeMatch?.[1]||placeMatch?.[2]||'').replace(/(?:见面|交接|取餐|就行|可以吗|谢谢|吧|前)\s*$/,'').trim()
 if(placeMatch)rest=rest.replace(placeMatch[0],',')
 const food=rest.match(/(?:带|买|取|拿|捎|想吃|想要|来)(?:一?下|上|回|给我)?\s*([^,。?!；;、]+)/)?.[1]?.replace(/(?:送|最晚|在|于|去|吗|呢|吧|呀|谢谢|可以吗)+$/,'').trim()||''
 const item=/^(?:一?份)?(?:饭|餐|午饭|晚饭|早饭|吃的)$/.test(food)?'':food.replace(/^份/,'一份')
 return {item,place,deadline,points:Number.isFinite(price)?price:''}
}
