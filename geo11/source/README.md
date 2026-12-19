# 珞珈山片区底图来源

地图数据 © OpenStreetMap contributors。此目录的提取数据以及由此生成的 `sites.js`、`wuhan.js` 地理数据库按 Open Database License 1.0（ODbL）提供。保留署名和许可说明。

- [OpenStreetMap 署名与版权说明](https://www.openstreetmap.org/copyright)
- [ODbL 1.0 全文](https://opendatacommons.org/licenses/odbl/1-0/)
- 地图库使用 Leaflet 1.9.4，发行包来自 npm 的 leaflet 1.9.4，BSD-2-Clause 许可见 [vendor/LICENSE](../vendor/LICENSE)。

## 离线重建

在 geo11 目录运行 `python -B build.py`。仅需 Python 3.10 或以上版本的标准库。脚本读取两份 gzip 压缩 JSON，覆盖 sites.js 和 wuhan.js，无网络访问。路网及建筑提取文件保留绘制所用几何、分类和名称，以及 23 个地标节点，水域提取文件保留东湖关系的成员几何。已剔除无关的独立节点与多余标签。

生成脚本以地标节点原始经纬度为基准，附加便于约见的方位名和编号。每个点保留 osm 节点编号及 sourceName。底图的几何以片区西南角为原点，投影后按四分之一米量化。水域连接为闭合外环和内环，保留道路与公共地标名称，缩放时前端避让重叠标签。未将底图量化值用于候选距离计算。

公开节点标识在分发版中写为 N 加节点编号，构建时还原为数值。

## 原始查询记录

Overpass 入口为 `https://maps.mail.ru/osm/tools/overpass/api/interpreter`。请求参数 data 为下列 Overpass QL。时间为返回的 timestamp_osm_base，校验值对应原始响应，精简后的压缩文件与原始响应字节不同。刷新数据须复核地标、覆盖范围和相关测试。

**campus.json.gz** 数据时间为 2026-12-19T01:46:48Z，原始 SHA256 为 `6347EA9E70B87709EFDE69891DCC74ED068C5C23BC1A8FAEBA0D916ABCDB6875`。

```
[out:json][timeout:30];(way["highway"] (30.522,114.339,30.552,114.378);way["building"] (30.522,114.339,30.552,114.378);way["natural"] (30.522,114.339,30.552,114.378);way["leisure"] (30.522,114.339,30.552,114.378);way["landuse"] (30.522,114.339,30.552,114.378);node["name"] (30.522,114.339,30.552,114.378););out geom;
```

**east-lake.json.gz** 为东湖关系 20174744，数据时间为 2026-12-19T02:06:21Z，原始 SHA256 为 `4681BDAF7D7056E09E1840EBC0800E775C40A694BCFE92BAF51BA627B2F7F45F`。

```
[out:json][timeout:35];rel["natural"="water"]["name"="东湖"] (30.544,114.362,30.548,114.368);out geom;
```
