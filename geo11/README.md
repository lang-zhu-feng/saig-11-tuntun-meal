# 第 11 题 · 公共点地图与附近匹配

本目录保留独立地图、纯计算规则和本机验证页。正式应用已通过 forms.js、logic.cjs 和 protocol.cjs 接入。下文为组件接口说明。验证页与正式账号、订单和消息分离，正式业务用上一级目录的启动.cmd。

## 启动与检查

在此目录用 Node.js 24 运行 `node verify-server.cjs`，或双击 `启动地图.cmd`。浏览器打开 `http://127.0.0.1:28111/`，按 Ctrl+C 停止。验证服务只绑定回环地址，使用独立的内存 SQLite，停止后释放。若端口被占用，可在当前 PowerShell 设置 `$env:GEO11_PORT='28112'` 再启动。无需密钥或网络底图。

1. 空选直接确认，检查提示和焦点。拖动地图、滚轮缩放或使用加减控件。点地标或用列表选“科技门外”，再点“确认交接点”。实线标出当前轮次，虚线标出另外两轮。“总览范围”恢复三圈视图。
2. 依次点 150、350、700 米，20 份隔离规则对应的累计人数为 3、8、13。改为“湖滨食堂站旁”后，确认状态和旧人数立即清空，重新确认后为 1、2、3。此页仅预览范围，不邀请任何人。
3. 交接点选科技门外，服务参考点选校大门站旁，直线约 259 米，第二轮覆盖。改为桂园食堂站旁则在 700 米外。服务点只影响自己作为接单人的匹配条件，不改变自己发单时的其他候选人数。
4. “定位一次”须本人点击。可以取消或清除参考。推荐结果须主动选用并再次确认。拒绝授权、手机非安全 HTTP、区外、超时、精度不足均可改用列表。页面已载入后断网仍能拖动和手选，恢复连接后点“重新计算”。没有网络且无法连接本机服务时，直接打开 index.html 可用本地地图和手选，人数需连接验证服务。刷新验证页会清空选点。

### 复测

先停止单独启动的验证服务。在此目录执行 `node test.cjs` 仅测纯计算。执行 `node browser.cjs` 或双击 `复测.cmd` 运行全套测试。测试需要已安装 Edge 和 Playwright 1.62.1，安装方式见上一级目录的 README.md。

脚本自启并关闭验证服务，覆盖本目录 `evidence/results.json` 和 7 张 PNG。定位允许、拒绝、区外和异常均通过 Edge 自动化或受控回调验证。手机检查使用模拟视口，非安全 HTTP 页面由浏览器拦截并在本机提供。未采集真人位置，未在实体手机或现场核查通行情况。测试结果不代表正式订单已联调。

## 前端接入

将下列资源按顺序加入同源静态文件白名单，保留 vendor 目录结构和许可。独立页的 page.js、page.css、index.html、verify-server.cjs、测试、构建输入和证据均无需挂入产品路由。避免通过服务端任意开放整个目录。

```html
<link rel="stylesheet" href = "./geo11/vendor/leaflet.css">
<link rel="stylesheet" href = "./geo11/geo11.css">
<div id="meeting-map"></div>
<script src="./geo11/vendor/leaflet.js"></script>
<script src="./geo11/sites.js"></script>
<script src="./geo11/core.js"></script>
<script src="./geo11/wuhan.js"></script>
<script src="./geo11/basemap.js"></script>
<script src="./geo11/picker.js"></script>
```

示例中 `resetMeetingAndSharing`、`renderChoice` 由调用方实现。挂载节点由组件独占，重新挂载或退出账号时先执行 `destroy()`。

```js
const picker = Geo11.create(document.querySelector('#meeting-map'), {
  kind: 'handoff', fixedKind: true, lockRound: true, round: 1,
  onInvalidate(kind) {
    if (kind === 'handoff') resetMeetingAndSharing()
  },
  onConfirm(point) { renderChoice(point) }
})
// 提交时读取当前值。空值时展示具体错误，不自动确认。
const handoff = picker.get('handoff')
```

- `kind` 可选 `handoff` 或 `service`。接单设置用后者，设 `fixedKind:true` 可禁切换。两种模式均可手选、改选和清空。地图空白处只吸附 80 米内的目录地标。
- `initial:{handoff:'tech',service:'gate'}` 只用于回填已由本人确认且仍有效的公共点编号。不要据此勾选分享、见面或积分同意框。只能回填当前账号自己的服务点。
- `choose(id)` 修改草稿，`choose(null)` 清空。变化触发 `onInvalidate(kind)` 并废止旧确认。即使换回原点也须重新确认。`confirm()` 仅绑定本人明确操作。确认按钮触发 `onConfirm`，返回示例为 `{"kind":"handoff","siteId":"tech","confirmed":true}`。`get(kind)` 未确认时返回 null。
- `switchKind(kind)` 切换类型，`fit()` 总览。预览可通过 `onRound(n)` 监听手动切轮。正式订单设 `lockRound:true`，按服务端状态调用 `setRound(1..3)`，用户缩放和拖动不推进订单。改点时，锁定模式的轮次由接入方同步重置。
- 切换身份、订单或版本后丢弃旧响应。渲染消息前按收件人裁剪数据。避免全局表单采集、埋点或日志记录定位提示及输入内容。

## 后端接入

主服务可直接 `require('./geo11/routing.cjs')`，无数据库依赖。下面的 `body` 为请求内容，`state` 为服务器已校验的订单、会话、授权和邀请记录。应先校验账号权限、任务版本、当前状态、截止时间与请求幂等性，再在同一事务内计算及写入。

```js
const R = require('./geo11/routing.cjs')
// 修改本人服务设置时，服务端由登录会话确定归属账号
function servicePoint(body) {
  return R.selection(body.service, 'service')
}
// 发单或扩围时使用本版已确认的条款与独立分享授权
function nextGroup(state) {
  const handoffId = R.canShare(state.handoff, state.shareApproved)
  return R.advance({
    owner: state.owner, handoffId, people: state.people,
    round: state.round, asked: state.asked, pending: state.pending,
    reason: state.reason
  })
}
```

- `selection` 仅允许 kind、siteId、confirmed 三个字段，校验目录编号及明确确认。禁止转发设备经纬度、精度、任意地址或他人的服务点。`canShare` 额外要求独立分享授权为 true。它们只做数据校验，身份和授权的真实性由主服务核验。定位授权、选点确认、见面、积分和向受邀人分享均相互独立。
- 修改交接点后废止旧版见面、分享及其他受影响的同意。取消旧版待回复邀请、拒收旧版确认，重新核对并授权后才能按新点筛选。已邀请集合按订单保留，避免改点后重复打扰。已接单改约按双方重新确认流程处理。
- `people` 为服务端从账号设置、在线状态和接单规则得到的记录数组，例如 `{u:7,serviceId:'gate',online:true,enabled:true,range:350}`。u 和 owner 均为非负安全整数。账号标识若为字符串须先在服务端映射为稳定唯一整数。缺少已确认服务点或未启用接单的账号不参与。时间、积分等其他接单规则由主业务筛选。
- `candidates({...state,handoffId,round})` 取指定轮内候选。距离须同时满足本轮半径与个人 range 上限，排除本人、离线、已询问和无效记录。输出按直线距离、编号排序。服务端独享 u、distance、band 列表。禁止将列表、精确距离、服务点或他人坐标返回前端。`summary` 返回三轮累计人数，仅用在虚拟数据验证页，正式服务避免开放可反复查询小群体精确人数的接口。
- `advance` 首次传 `round:0, pending:0, reason:'start', asked:[]`。本轮所有待回复都已结算后，传已完成轮次、未回复数 0 及 declined、timeout、offline、filtered 之一。可跳过无候选轮次。结果含 round、radius、group、done。done 为 true 表示已找遍三轮。整单逾期、已接、已取消时不可再调用扩围，轮次超时仅结束该轮。
- 主服务在事务内保存轮次、版本、轮次时限和邀请记录，按订单与接收账号去重。将本次实际已询问的账号加入 asked，重启后从记录恢复。在事务内复查并发状态，避免重复执行。同一轮仍有人待回复时不可扩围。此模块不计时、不发消息、不代替用户同意。

## 地图与隐私边界

WGS84 地标目录由前后端共用。距离使用半径 6,371,000 米的球面公式，按未取整值判断 ≤150、≤350、≤700 米。地图使用 Leaflet 圆和 Web Mercator 投影，显示值才取整。距离不包含绕路、门禁或步行时间。

本地底图覆盖武汉大学珞珈山片区及周边，纬度 30.522 至 30.552，经度 114.339 至 114.378。收录 23 个公共地标。校门外、车站旁等为建议约见方位，坐标锚定地标，现场可达性和开放情况须双方核实。校外或区外可手动选择目录中的点。

仅在点击定位时调用一次 getCurrentPosition。误差超过 300 米、区外或 700 米内无公共点时不推荐。只在本机计算最近地标，不画设备位置、不持续定位，不将设备坐标写入请求、日志或存储。取消后忽略迟到结果，浏览器自身权限需在浏览器设置管理。独立页只提交已确认的交接点编号、类型和确认标记。定位需要浏览器安全上下文，生产接入需允许同源 geolocation，避免引入外部瓦片或分析脚本。

地图数据及许可见 [source/README.md](source/README.md)，Leaflet 许可见 [vendor/LICENSE](vendor/LICENSE)。
