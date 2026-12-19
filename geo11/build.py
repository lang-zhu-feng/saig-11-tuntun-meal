"""离线底图构建，仅使用公开的 OSM 数据导出文件。python -B build.py 或指定路网与水域两份 JSON"""
import sys,json,math,collections,pathlib,gzip
base=pathlib.Path(__file__).resolve().parent
def read(file):
    data=pathlib.Path(file).read_bytes()
    return json.loads(gzip.decompress(data) if str(file).endswith('.gz') else data)
def publish(file,key,payload):
    value=json.dumps(payload,ensure_ascii=False,separators=(',',':'))
    (base/file).write_text("'use strict';\nif(typeof module==='object'&&module.exports) module.exports="+value+";\nelse globalThis."+key+"="+value+";\n" if key=='Geo11Sites' else "'use strict';\nglobalThis."+key+"="+value+";\n",encoding='utf-8')
files=sys.argv[1:] or [base/'source'/'campus.json.gz',base/'source'/'east-lake.json.gz']
osm,lake=map(read,files)
assert not osm.get('remark') and not lake.get('remark')
nodes={int(str(x['id']).removeprefix('N')):x for x in osm['elements'] if x['type']=='node'}
# 引用公开地标，附会面方位，校门只约门外。
chosen=[
 ('tech',3186610000,'科技门外'),('gate',2787756192,'校大门站旁'),('luojia',13613667148,'珞珈门外'),
 ('south2',3631666752,'珞南二门外'),('library',10743419109,'信息学部图书馆站旁'),('plaza',13700720842,'星空广场纪念石'),
 ('south',13613667169,'珞南门外'),('quanye',1406775209,'劝业场站旁'),('five',2787756190,'文理学部五教站旁'),
 ('hongyi',13613667157,'弘毅门外'),('guangba',1370768020,'八一路广八路站旁'),('lake',10743419110,'落英湖站旁'),
 ('gui',2787756188,'桂园食堂站旁'),('south3',13613667172,'珞南三门外'),('tian',2787756187,'田园食堂站旁'),
 ('museum',13246670885,'校史馆外'),('hubin',2787756178,'湖滨食堂站旁'),('news',2787756181,'新闻学院站旁'),
 ('city',2787756183,'城市设计学院站旁'),('east',1370767623,'东湖村站旁'),('cha',1379619944,'天鹅路茶港站旁'),
 ('one',9558228576,'信息学部一教站旁'),('luoyu',2787756160,'珞喻二门站旁')]
sites=[dict(id=i,name=name,lat=nodes[n]['lat'],lng=nodes[n]['lon'],osm=n,sourceName=nodes[n]['tags']['name']) for i,n,name in chosen]
publish('sites.js','Geo11Sites',sites)
# EPSG:3857 metres relative to the southwest corner, quantised to 0.25 m.
def merc(y):return math.asinh(math.tan(math.radians(y)))
def xy(p):
    return (round(6378137*4*math.radians(p['lon']-114.339)),round(6378137*4*(merc(p['lat'])-merc(30.522))))
def rings(parts):
    parts=[list(map(xy,p)) for p in parts]
    while parts:
        ring=parts.pop()
        while ring[0]!=ring[-1]:
            for i,q in enumerate(parts):
                if q[-1]==ring[-1]:q.reverse()
                if q[0]==ring[-1]:
                    ring+=q[1:];parts.pop(i);break
            else:raise ValueError('东湖岸线未闭合')
        yield ring
layers=collections.defaultdict(list)
for x in lake['elements']:
    if x['id']!=20174744:continue
    for role in ('outer','inner'):
        for ring in rings([m['geometry'] for m in x['members'] if m['role']==role]):
            layers['lake'].append([v for pt in ring for v in pt])
assert layers['lake']
labels={}
routes=[]
for x in osm['elements']:
    if x['type']!='way':continue
    t=x['tags']; road=t.get('highway'); name=t.get('name','')
    if road:
        if road in ('construction','corridor','proposed') or t.get('tunnel')=='yes' or t.get('indoor')=='yes': continue
        if road in ('footway','cycleway','path','steps'):k='path'
        elif road in ('service','pedestrian','residential','unclassified'):k='local'
        elif road in ('primary','trunk','secondary'):k='main'
        else:k='road'
    elif t.get('building'):k='roof'
    elif t.get('natural')=='water':k='water'
    elif t.get('landuse') in ['grass','forest','recreation_ground','flowerbed'] or t.get('natural') in ['wood','scrub'] or t.get('leisure')=='park':k='green'
    elif t.get('leisure') in ('pitch','track','stadium','playground'):k='pitch'
    else:continue
    pts=[xy(p) for p in x['geometry']]
    if not road and pts[0]!=pts[-1]:continue
    layers[k].append([v for pt in pts for v in pt])
    if not name or len(name)>11:continue
    if road:
        length=sum(math.dist(a,b) for a,b in zip(pts[:-1],pts[1:]))
        if length<330:continue
        px,py=pts[len(pts)//2]
        if 0<=px<=17366 and 0<=py<=15510:routes.append((length,name,px,py))

    elif any(w in name for w in ['湖','操场','博物馆','教学楼','广场','体育馆','图书馆','艺术馆','行政楼','体育场','校史馆','礼堂','学院大楼']) and '舍' not in name and '小区' not in name and '公司' not in name:
        if '湖' in name and k!='water':continue
        labels[name]=(0,round(sum(q[0] for q in pts[:-1])/(len(pts)-1)),round(sum(q[1] for q in pts[:-1])/(len(pts)-1)),k)
for length,name,x,y in sorted(routes,reverse=True):
    if any(v[3]=='road' and k.split('|')[0]==name and math.hypot(v[1]-x,v[2]-y)<2300 for k,v in labels.items()):continue
    labels[name+'|'+str(len(labels))]=(length,x,y,'road')
labels['东湖']=(0,*xy({'lat':30.548,'lon':114.366}),'water')
publish('wuhan.js','Geo11Base',dict(stamp=osm['osm3s']['timestamp_osm_base'],layers=layers,labels=[[k.split('|')[0],*v[1:]] for k,v in sorted(labels.items(),key=lambda a:-a[1][0])]))
print(len(sites),len(labels),{k:len(v) for k,v in layers.items()})
