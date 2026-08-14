# DSHicon

![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)

DeepSeek Harness 前端**状态头像插件**:一个 WebGL2 程序化 "ORB" 球体,其调色板与运动参数随任务状态实时变化。默认驻留输入框工具行左侧(36px);**回合运行时瞬移进聊天流的 "Deep diving…" 思考状态行**(24px、领先文字),回合结束回到输入行。

支持两种形态:

- **挂载插件(推荐)** —— 作为 cordis.yml 组合行装入 harness,随宿主进程自动启停;
- **会话内动态插件** —— 通过 `cordis_define` / `cordis_run` 在单个会话中临时装载。

## ✨ 特性

| 状态 | 视觉表现 |
| --- | --- |
| 执行工具 | 按工具名切换配色与流速(终端绿 / 墨蓝 / 紫罗兰 / 青 …) |
| 深度思考 | 紫罗兰"思维漩涡",高流速高湍流 |
| 等待用户 | 琥珀色急促脉冲(批准 / 计划确认 / 提问) |
| 任务完成 | 绿色庆祝闪现(约 5 秒) |
| 出错 | 暗红低速警示形态(约 6 秒) |
| 空闲 | 平静缓慢的蓝紫色循环 |

- 双状态通道:会话 store 即时状态 + Host 事件状态机(400ms 轮询),合并取优
- 多端降级:无 WebGL2 → CSS 渐变圆;`prefers-reduced-motion` → 静止帧;Host 半缺失 → store 三态兜底,不崩溃
- 生命周期完整回收:Slot 反注册、轮询 interval、`MutationObserver`、衰减 timeout、ORB 实例(含 `WEBGL_lose_context`)随插件停止/更新自动清理

## 📦 环境要求

- **DeepSeek Harness**:支持 cordis.yml 组合 + client-modules(`dsh.client` 声明)的版本
- **浏览器**:WebGL2(可选,缺失自动降级);React 18 由 harness 平台提供
- **Node.js ≥ 18**:仅在本地重新构建 client bundle 时需要,部署无需工具链

## 🚀 安装与使用

### 方式 A:挂载插件(推荐,harness 级)

**1. 安装插件包**(任选其一):

```bash
# npm(发布后)
npm install dshicon

# 或直接从 GitHub
npm install github:fezeryang/dshicon

# 或手动:将本仓库目录放入部署的 node_modules/dshicon/
```

**2. 在部署组合补丁中注册**(`cordis.patch.yml` 或主 `cordis.yml`):

```yaml
- insert:
    - id: dshicon
      name: dshicon
```

**3. 生效**:保存后 HMR 热生效(或重启 host),然后**刷新浏览器页面**——输入栏工具行左侧即出现球体。

> 挂载形态的 Host↔Client 通信:Host 半注册 `GET /dshicon/status`(webServer 路由),Client 半以 `fetch` 轮询,不依赖动态 runner。

### 方式 B:会话内动态插件

在 DSH 会话中让 agent 装载(等价于本仓库 `src/host.js` / `src/client.js` 的原始用途):

- `code.host` ← `src/host.js` 全文
- `code.client` ← `src/client.js` 全文
- `cordis_run` 激活,首次激活 Client 代码需在 Run 卡批准

动态形态的 Host↔Client 通信走包私有 RPC(`harness.handle('dshicon/status')` + `host.call`)。

## ✅ 验证

```bash
curl http://<host>:3080/dshicon/status             # 200 + JSON(phase/tool/error/justFinished)
curl http://<host>:3080/plugins/dshicon/client.js  # 200 + JS bundle
```

浏览器侧:打开 **设置 → 插件 → 插件列表**,搜索 `dshicon`,应显示「已启用 · 已挂载」;刷新会话页后输入栏出现 ORB。

## ⏻ 停用与卸载

| 操作 | 做法 |
| --- | --- |
| 临时停用 | 组合行加 `disabled: true`(HMR 热生效,前端列表显示「已停用」) |
| 彻底移除 | 删除组合行,并移除已安装的插件包 |

```yaml
- insert:
    - id: dshicon
      name: dshicon
      disabled: true
```

## 🎨 状态 → 视觉映射

| 优先级 | 状态 | 来源 | 视觉 |
| --- | --- | --- | --- |
| 1 | `waiting`(approval / plan-review / question) | Client 会话 store `pendingInteraction` | 琥珀 `#f59e0b→#7c2d12`,wobble 0.3,2.5s 快速脉冲 |
| 2 | `error` | Host `agent/error`(粘性,客户端 6s 衰减) | 暗红 `#f87171→#450a0a`,低速低湍流 |
| 3 | `done` | Host 运行集排空瞬间(`justFinished`,消费式) | 绿 `#4ade80→#14532d`,高辉光,3s 循环 |
| 4 | `tooling` | Host `tools/execute`/`tools/result` 计数 | 按工具名取调色板,0.7 flow / 0.5 turb |
| 5 | `thinking` | Host 运行中且无活动工具;store `running` 兜底 | 紫罗兰→薄荷 `#8a5cf5→#f0c6ff→#a8f0d0`,高流速 |
| 6 | `idle` | 默认 | 蓝紫 `#7c93d8→#c8d8f0`,10s 慢循环 |

**工具调色板**(未列出的工具使用粉色默认值):

| 工具 | 配色 |
| --- | --- |
| `bash` / `pwsh` | `#34d399→#065f46` |
| `write` / `edit` | `#60a5fa→#1e3a8a` |
| `read` / `grep` / `glob` | `#a78bfa→#4c1d95` |
| `web_search` / `web_fetch` | `#22d3ee→#155e75` |
| `skill` | `#f9a8d4→#831843` |
| `subagent` / `subagent_fork` | `#fbbf24→#78350f` |
| `workflow` | `#fb923c→#7c2d12` |
| `todo_write` | `#94a3b8→#1e293b` |
| 默认 | `#f472b6→#831843` |

## ⚙️ 调优

所有 ORB 参数集中在 `src/client.js`(及 `src/client.mounted.js`)的 `BASE` / `CONFIGS` / `TOOL_PALETTES` 常量中:

- `BASE` —— 全部 22 个参数的默认值
- `CONFIGS` —— 按状态(thinking / waiting / done / error / idle)的覆盖
- `TOOL_PALETTES` —— 按工具名的配色覆盖

`orb.update()` 仅做浅合并,每次传入的配置必须包含全部 22 个键(用 `mergeConfig` 合并即可)。参数含义见 `assets/orb.js` 头部注释与 `DEFAULT_CONFIG`。

## 📁 目录结构

| 路径 | 说明 |
| --- | --- |
| `index.js` | 挂载型 Host 半:ESM 具名导出 `apply`,事件状态机 + webServer 路由 `/dshicon/status` |
| `package.json` | 插件包清单:`dsh.client` 声明 + `exports["./client"]` |
| `src/host.js` | 动态型 Host 半函数体(cordis_define 用):状态机 + RPC `dshicon/status` |
| `src/client.js` | 动态型 Client 半函数体(cordis_define 用) |
| `src/client.mounted.js` | 挂载型 Client 半源码(与 `client.js` 同步,状态源为 `fetch('/dshicon/status')`) |
| `dist/client.js` | 挂载型 Client bundle(构建产物,`__ModuleLoader__.load` 格式,随包分发) |
| `scripts/build-client.mjs` | 从 `src/client.mounted.js` 重新生成 `dist/client.js` |
| `assets/orb.js` | ORB 渲染器规范副本(UMD 导出 `Orb.createOrb` / `Orb.DEFAULT_CONFIG`) |

> ⚠️ `assets/orb.js`、`src/client.js`、`src/client.mounted.js` 中的 ORB 实现为同步副本(动态插件代码不能使用 `import`),改动着色器时需三处同步。

## 🏗️ 架构说明

- **放置(Placement)**:基座在 `conversation.input.left`(输入工具行)。运行回合时 DSH 在聊天流列(`[data-chat-flow]`)内渲染内部组件 `TurnStatus`("Deep diving…" 行)——该区域**没有对外插槽**,因此球体使用命令式创建的宿主元素(`.dshorb-host`)+ `MutationObserver`(配合轮询兜底)在两处之间瞬移。宿主元素非 React 托管,搬运不触发协调;`.dshorb-dock:empty` 让瞬移后输入行不留空位。
- **双通道状态**:会话级即时状态来自 `useSessions` 快照选择器(running / `pendingInteraction`);细粒度阶段(thinking / tooling / error / 完成闪现)来自 Host 半事件状态机,Client 每 400ms 拉取。
- **事件接线**:`agent/status`(运行集)、`agent/disposed`(防泄漏)、`agent/error`、`tools/execute`(waterfall 透传 +1)、`tools/result`(emit −1)。全部只提取叶子标量,不持有 live 对象。
- **全局聚合**:任意会话 / 子代理的活动都会计入;按当前会话过滤为规划中的 v2 能力。
- **作用域可达性**:挂载形态下组合行 ctx 无 scope tag,可接收全部 agent 作用域事件(`agent/*`、`tools/*`);`agentEvents` 自动注入 `agent` 字段,`exec.name` 提供工具名。

## 🛠️ 开发

```bash
# 重新构建 client bundle
node scripts/build-client.mjs

# 改动着色器后,同步三处:assets/orb.js / src/client.js / src/client.mounted.js

# 发布到 npm(需先补全 npm 账号配置)
npm publish
```

## 📄 许可

[MIT](LICENSE)。着色器中的 MurmurHash3 finalizer(公有领域)与 OkLab 变换矩阵(Björn Ottosson,公有领域/MIT)已在源码中注明出处。
