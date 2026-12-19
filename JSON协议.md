# TT/1 · 本机豚豚 JSON 协议

## 怎么读一条消息

TT/1 采用本题自定义路由，消息结构参考 A2A 1.0 的 Message、Part、Role。规范参考 https://a2a-protocol.org/latest/specification/。没有实现外部 Agent Card 发现、完整 A2A HTTP 服务或第三方回调推送。

页面的「查看 JSON」展示本次记录的 a2a 对象。「下载本单 JSON」导出 {protocol,taskId,messages}，messages 由旧到新。单条消息的 JSON Schema 是 meal.schema.json。旧库未迁移的记录仍显示原 TT/1 信封。服务只接受下文的操作指令，发送人身份来自服务端会话。直接上传一条 JSON 记录不能冒充主人确认。

下面是第一轮带饭邀请的示例。实际会话见独立验收/协商记录.json。

```json
{
  "messageId": "invitation-1",
  "taskId": "order-1",
  "contextId": "meal-order-1",
  "role": "ROLE_USER",
  "parts": [
    {"text": "你好，能顺路带一份饺子吗？明天中午十二点半前送到科技门外，5 积分。"},
    {"data": {"type": "邀请", "version": 1, "item": "一份饺子", "place": "科技门外", "deadline": "2030-12-19T12:30", "points": 5, "siteId": "tech", "radius": 150, "round": 1}}
  ],
  "metadata": {"protocol": "TT/1", "from": 20, "to": 22, "time": "2030-12-18T04:00:00Z", "correlationId": "publish-1", "channel": "agent"}
}
```

| 字段 | 如何使用 |
|---|---|
| messageId / taskId / contextId | 唯一消息号、互助单号和会话号。同一单改约时保留后两者。 |
| role | 发起豚豚向对方发出请求用 ROLE_USER，答复用 ROLE_AGENT。本地通知借用 ROLE_AGENT。角色不表示主人已经授权。 |
| parts[0].text | 协商栏中的原文，创建消息时按实际事件生成。 |
| parts[1].data | 接收豚豚读取的结构化字段。type 为操作类型，version 为约定版本，replyTo 连接邀请、规则答复和询问主人。 |
| metadata | 本题的 from 和 to 是虚拟编号，correlationId 对应命令 mid。channel 为 agent（双方通信）、owner（询问主人）、local（本地状态）。time 是 UTC，deadline 是武汉校区时间。 |

### 先筛选再询问

1. 任务卡经主人逐项授权后才开始询问。服务器按轮次查找在线候选，每个候选最多收到一次邀请。接收豚豚直接读取邀请的结构化内容，比较暂停状态、距离、时段和积分。距离不超过半径，截止时间在 [start,end) 时内，积分不低于 min 才通过。日志的 checks 给出三项检查结果。服务参考点、精确距离和规则门槛仅供服务端判断。
2. 不通过时返回「规则拒绝」和原因，不给被筛掉的主人发站内信。通过时先返回「规则通过」，再在接收方生成「询问主人」。注册账号只在本人视角看到询问信息。主人可拒绝、接受或提议新版本。原版本的批准不能沿用到新版本。双方确认同一版后才允许出发、送达。发起人签收，双方独立评价后揭晓。
3. 注册账号在线时，以 POST /events 打开 text/event-stream，带同源 Origin、X-Sandbox、X-Project（当前项目编号，缺省为 11）和 Last-Event-ID（本账号当前项目最后已知 seq，初次为 0）。服务端检查会话后发送 ready，发现新记录发 inbox 事件，例如 data 行为 {"seq":22,"kind":"有同学想请你带饭"}。只传最新序号和类别，客户端再用 state 读取完整收件箱。断线自动重连，同时每约 1.6 秒同步。开着页面并允许通知时可选桌面提醒。关闭页面不能收到系统推送，已入库的记录可重登查看。9 秒离线后尚未回应的邀请会撤回。

## 本地接口

采用题内自定义协议，不提供外部 A2A 发现、跨域传输或统一认证。浏览器与独立 Node 客户端通过同一个本机路由器发消息，路由器在事务内校验身份、任务状态和版本，并写入每只豚豚的收件记录与审计表。

浏览器和本题独立测试客户端均使用相同的路由。独立复测在临时目录建立隔离库，执行 `node acceptance.cjs` 即可查看全程。默认模式只处理本题，无免密身份切换。

## 发起请求

默认地址为 `http://127.0.0.1:8611/api`，使用 POST、同源 Origin 和 Content-Type 为 application/json。先以 register 提交 nick、password、building（虚拟楼栋 0–3），或用 signin 提交已有账号 nick 和 password。成功返回 token。不要记录、导出或转发凭据。其余请求把 token 放入 X-Sandbox 头。8 小时有效，logout 主动退出。password 带 nick、当前 password 和 next，新口令生效后旧会话全部失效，返回新 token。

登录后发送 `{"op":"state"}` 读取本人的 u、profile、tasks、online、users、peers、inbox、badges，并刷新 9 秒在线租约。本人编号从 20 起。浏览器每 1.6 秒核对。接单人须在页面确认自己的服务参考点，保存如下规则。地点字典见 `/geo11/sites.js`，所有编号均由服务端白名单校验。禁止传设备经纬度。

```json
{"op":"rule","mid":"rule-test-001","start":7,"end":22,"min":2,"range":700,"paused":false,"service":{"kind":"service","siteId":"gate","confirmed":true}}
```

发起人调用 parse 得到文字草稿。手选或确认地图推荐的公共点后将 place 替换为目录中的标准名称。确认选点与下列三项授权是独立动作。以下消息表示主人已分别同意。每次授权均绑定本单本版，请勿预先勾选。

```json
{"op":"publish","mid":"cmd-test-001","item":"两份热干面","place":"科技门外","handoff":{"kind":"handoff","siteId":"tech","confirmed":true},"deadline":"2030-12-19T18:00","points":5,"money":true,"meet":true,"location":true}
```

发布返回 id。deadline 为武汉时间，points 为 0 至 50 虚拟积分。除注册、登录、改口令、登出和同步外，每次请求必须有唯一 mid（6 至 80 位字母、数字和连字符）。网络中断时原样重发同一请求，服务器按身份和原文摘要返回首次结果，不重复执行。复用编号更改内容、身份错误、旧版、无权限或状态冲突均返回 HTTP 400 与 error 字段，字段校验错误另含 fields 对象。先同步，再决定是否重新操作。

| op | 另需字段与条件 |
|---|---|
| parse | text，返回四字段草稿，空字段必须补齐 |
| rule | start、end 整点和 min 最低积分。range 取 0–700 整数米，paused 为布尔值，接单时须有 service。本人修改规则会撤回未答复邀请 |
| accept / confirm | id、v、money、meet、location 三项均 true。受邀人接原版或双方确认修改版 |
| revise | id、v，加发布示例所有条款与三项授权。提交人确认新版本，对方另行 confirm |
| decline / cancel | id、v，拒绝邀请或取消协商 |
| depart | id、v，仅已接单的接单方报告出发，进入带饭途中 |
| deliver / receive | id、v，接单方送达后由发起人签收。兼容旧客户端直接从已接单标记送达，签收后任务含 receipt |
| review | id、v、stars（整数 1 至 5）、note（1 至 60 字），每人一次 |

## 路由结果与追溯

任务的 messages 数组按新到旧返回，字段如下。可用独立验收/协商记录.json比对 SQLite 的 messages、versions、invites、approvals、reviews、receipts 表。tasks 中的 v 对应信封 version，mid 对应 correlationId。服务器自动行为沿用触发该轮状态的请求编号，单条消息由 messageId 区分。

```json
{"protocol":"TT/1","messageId":"abcd1234-1","taskId":"abcd5678-1","version":1,"from":1,"to":0,"time":"2026-12-18T09:00:00.000Z","type":"规则拒绝","payload":{},"correlationId":"cmd-test-001","reason":"低于最低积分"}
```

from、to 是发送与接收的虚拟编号。time 是 UTC ISO 时间。type 包括邀请、规则拒绝、拒单、撤回、改约、确认、接单、送达、收货、提交评价、取消和超时等，具体取值以实测 JSON 及 logic.cjs 的 event 调用为准。payload 包含本次必要的任务条款，reason 为拒绝原因。未接或未确认时 10 分钟与截止时间取较早者，过期后重新发起。

## 分轮邀请和改约

服务端采用 WGS84 球面直线距离，地球半径 6,371,000 米。交接点为圆心，先找 150 米内，再找 350 米和 700 米内。只选已确认服务点、未暂停、在线、距离不超过其个人半径的其他账号，按未取整距离判定，含边界。停接、无服务点、距离不符时不发送邀请。时段或积分不符时，接收豚豚回复原因，主人不收到邀请。记录中的 siteId 为本版交接点，round 为实际发起邀请的轮次，radius 为该轮半径。规则检查只含布尔结果。请勿将服务点、真实定位或候选精确距离加入协议。

发起人可见本单 invites 中的 u、state、round、v。在线租约过期撤回待答复邀请。轮次默认等待 90 秒，与整单到期取较早者。全部拒绝、撤回或轮次超时才继续。按任务号与已询问账号去重，不重复打扰。整单超时即结束。退出账号的最后一个会话后不再续约。

发起人在待接单时 revise 将撤回旧邀请，按新地点从第一轮重新匹配，保留本单已询问集合。受邀人在待接单时 revise 进入双方改约，撤回其他邀请，仅当事双方可继续。协商中更改条款产生新版本，先前批准失效。地图显示新约定的地标，轮次记录最初匹配来源，双方已在协商时不另找人。accept 与 confirm 若携带条款，必须和当前版一致。确认后允许 depart、deliver。签收后 receipt.code 为凭证编号，receipt.by 为签收人，receipt.at 为服务端毫秒时间。评价仅在双方各提交一次后相互可见。虚拟积分不触发交易。

## 站内信

chat 传收件人编号 to、1–240 字 body。read 传 seq 标记本人截至该序号的消息已读。ref 在业务通知中为关联单号，kind 为「已发」时用 ref 记录收件人编号。消息通过本机 SSE 提醒，页面同步完整正文。断线后读取 state 恢复。GET /health 返回 tuntun11-ready。独立模式 GET /projects 只返回 11，GET /accounts 为空数组。其他题号、免密登录或身份切换请求均不接受。
