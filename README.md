# DSHicon

DeepSeek Harness 前端动态头像插件:一个 WebGL2 "ORB" 程序化球体,其调色板
与运动参数随**任务状态**实时变化。默认驻留在输入框工具行左侧
(`conversation.input.left`,36px);**当回合运行时,球体瞬移进聊天流的
"Deep diving..." 思考状态行**(思考链内、文字之前,缩到 24px),回合结束后
回到输入行。

- 执行不同工具 → 按工具名切换配色与流速(终端绿 / 墨蓝 / 紫罗兰 / 青 …)
- 模型深度思考(生成、工具间隙推理)→ 紫罗兰"思维漩涡"形态
- 等待用户(批准 / 计划确认 / 提问)→ 琥珀色急促脉冲
- 任务完成 → 绿色庆祝闪现(约 5 秒)
- 出错 → 暗红低速警示形态(约 6 秒)
- 空闲 → 平静缓慢的蓝紫色循环

## 仓库结构

| 路径 | 说明 |
| --- | --- |
| `package.json` | 可安装的插件包清单:`dsh.client` 声明 + `exports["./client"]`(挂载型) |
| `index.js` | 挂载型 Host 半:ESM 具名导出 `apply`,事件状态机 + webServer 路由 `/dshicon/status` |
| `src/host.js` | 动态型 Host 半区函数体(cordis_define 用):状态机 + RPC `dshicon/status` |
| `src/client.js` | 动态型 Client 半区函数体(cordis_define 用) |
| `src/client.mounted.js` | 挂载型 Client 半源码(与 `client.js` 同步,状态源改为 `fetch('/dshicon/status')`) |
| `dist/client.js` | 挂载型 Client bundle(构建产物,`__ModuleLoader__.load` 格式,随包分发) |
| `scripts/build-client.mjs` | 从 `src/client.mounted.js` 重新生成 `dist/client.js` 的构建脚本 |
| `assets/orb.js` | ORB 渲染器规范副本(UMD 导出 `Orb.createOrb` / `Orb.DEFAULT_CONFIG`) |
| `README.md` | 本文档 |

> `src/client.js` / `src/client.mounted.js` 中的 ORB 实现是 `assets/orb.js` 的同步副本
> (动态插件代码不能使用 `import`)。改动着色器时请三处同步。

## 加载为动态插件

在 DSH 会话中通过 `cordis_define` 定义包:`code.host` 取 `src/host.js`
全文,`code.client` 取 `src/client.js` 全文(两者均为纯 JS 函数体,返回
Cordis 插件对象),然后 `cordis_run` 激活。首次激活客户端代码可能需要在
Run 卡中批准。动态形态下 Host↔Client 走包私有 RPC(`harness.handle` +
`host.call`)。

## 安装为挂载插件(推荐,供其他 DeepSeek Harness 使用)

这是按 [Cordis 教程 01-first-plugin](https://deepseek-harness.github.io/deepseek-harness/en/develop/cordis-tutorial/01-first-plugin)
约定封装的形态:插件是一个 npm 包,Host 半具名导出 `apply`,Client 半通过
`package.json` 的 `dsh.client` 声明交给 harness 的 client-modules 系统装载。

**在目标部署上:**

1. 安装插件包(任选其一):
   - 发布到 npm 后:`npm install dshicon`
   - 本地路径:`npm install <本仓库路径>`(或把整个目录放进部署的 `node_modules/dshicon`)
2. 在部署的 host 组合补丁(`cordis.patch.yml` 或主 `cordis.yml`)里加一行:

   ```yaml
   - insert:
       - id: dshicon
         name: dshicon
   ```

3. 重启或等待 HMR 热生效;浏览器刷新页面。输入栏工具行左侧会出现 36px
   球体,运行时瞬移到 "Deep diving…" 状态行。

挂载形态的差异:

- Host 半注册 `GET /dshicon/status`(webServer 路由)代替包私有 RPC,
  Client 半用 `fetch('/dshicon/status')` 轮询,不依赖动态 runner。
- 事件观察基于作用域链:本组合行的 ctx 无 scope tag,能收到所有 agent
  作用域事件(`agent/status`、`agent/disposed`、`agent/error`、
  `tools/execute`、`tools/result`),与动态形态一致。
- `dsh.client` 声明 `"immediately": true` 让 bundle 在页面启动即装载;
  `inject: ["timer"]` 声明 client 计时器依赖。
- 重新生成 Client bundle:`node scripts/build-client.mjs`(`dist/client.js`
  已随包分发,无需工具链)。

## 状态 → 视觉映射

| 优先级 | 状态 | 来源 | 视觉 |
| --- | --- | --- | --- |
| 1 | `waiting`(approval / plan-review / question) | Client 会话 store `pendingInteraction` | 琥珀 `#f59e0b→#7c2d12`,wobble 0.3,2.5s 快速脉冲 |
| 2 | `error` | Host `agent/error`(粘性,客户端 6s 衰减) | 暗红 `#f87171→#450a0a`,低速低湍流 |
| 3 | `done` | Host 运行集排空瞬间(`justFinished`,消费式) | 绿 `#4ade80→#14532d`,高辉光,3s 循环 |
| 4 | `tooling` | Host `tools/execute`/`tools/result` 计数 | 按工具名取调色板,0.7 flow / 0.5 turb |
| 5 | `thinking` | Host 运行中且无活动工具;store `running` 兜底 | 紫罗兰→薄荷 `#8a5cf5→#f0c6ff→#a8f0d0`,高流速 |
| 6 | `idle` | 默认 | 蓝紫 `#7c93d8→#c8d8f0`,10s 慢循环 |

工具调色板(未列出的工具用粉色默认值):

`bash`/`pwsh` → `#34d399→#065f46` · `write`/`edit` → `#60a5fa→#1e3a8a` ·
`read`/`grep`/`glob` → `#a78bfa→#4c1d95` · `web_search`/`web_fetch` →
`#22d3ee→#155e75` · `skill` → `#f9a8d4→#831843` · `subagent`/`subagent_fork`
→ `#fbbf24→#78350f` · `workflow` → `#fb923c→#7c2d12` · `todo_write` →
`#94a3b8→#1e293b` · 默认 → `#f472b6→#831843`

## 调优

所有 ORB 参数集中在 `src/client.js` 的 `BASE` / `CONFIGS` /
`TOOL_PALETTES` 常量中。`orb.update()` 只做浅合并,因此每次传入的配置
必须包含全部 22 个键(用 `mergeConfig` 合并即可)。参数含义见
`assets/orb.js` 头部注释与 `DEFAULT_CONFIG`。

## 架构说明

- **放置(Placement)**:基座在 `conversation.input.left`(输入工具行)。运行回合
  时 DSH 在聊天流列(`[data-chat-flow]`)内渲染内部组件 `TurnStatus`("Deep
  diving..." 行)——**该区域没有对外插槽**,因此球体改用一个命令式创建的宿主元素
  (`.dshorb-host`)+ `MutationObserver`(配合 350ms 轮询兜底)在两处之间**瞬移**:
  运行时 `insertBefore` 到思考状态行的首个子节点前(领先文字),回合结束后回到输入行。
  宿主元素非 React 托管,搬运不触发协调;React 回收该节点时由观察者重新挂回。
  `.dshorb-dock:empty` 让球体瞬移走后输入行不留空位。
- **双通道状态**:会话级即时状态来自 `useSessions` 快照选择器(running /
  pendingInteraction);细粒度阶段(thinking / tooling / error / 完成闪现)
  来自 Host 半区的事件状态机,Client 每 400ms 经包私有 RPC 拉取。
- **事件接线**:`agent/status`(运行集)、`agent/disposed`(防泄漏)、
  `agent/error`、`tools/execute`(waterfall 透传 +1)、`tools/result`(emit −1)。
  全部只提取叶子标量,不持有 live 对象。
- **全局聚合**:任意会话 / 子代理的活动都会计入;按当前会话过滤是规划中的
  v2 能力(RPC 已可携带参数)。
- **降级**:无 WebGL2 → CSS 渐变圆(配色仍随状态切换);系统开启
  `prefers-reduced-motion` → 静止帧;Host 半区缺失 → 仅剩 idle/running/
  waiting 三态,不崩溃。
- **生命周期**:Slot 反注册、RPC 轮询 interval、放置协调的 `MutationObserver`
  + 轮询、衰减 timeout、ORB 实例 destroy(含 `WEBGL_lose_context`)均随插件
  stop/update 完整回收。

## 许可

ORB 着色器中的 MurmurHash3 finalizer(公有领域)与 OkLab 变换矩阵
(Björn Ottosson,公有领域/MIT)已在上游代码注明出处。
