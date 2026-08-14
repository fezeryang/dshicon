# DSHicon

DeepSeek Harness 前端动态头像插件:一个常驻会话栏下方环境读出带
(`conversation.composer.dock`)的 WebGL2 "ORB" 程序化球体,其调色板
与运动参数随**任务状态**实时变化。

- 执行不同工具 → 按工具名切换配色与流速(终端绿 / 墨蓝 / 紫罗兰 / 青 …)
- 模型深度思考(生成、工具间隙推理)→ 紫罗兰"思维漩涡"形态
- 等待用户(批准 / 计划确认 / 提问)→ 琥珀色急促脉冲
- 任务完成 → 绿色庆祝闪现(约 5 秒)
- 出错 → 暗红低速警示形态(约 6 秒)
- 空闲 → 平静缓慢的蓝紫色循环

## 仓库结构

| 路径 | 说明 |
| --- | --- |
| `assets/orb.js` | ORB 渲染器规范副本(UMD 导出 `Orb.createOrb` / `Orb.DEFAULT_CONFIG`) |
| `src/host.js` | 插件 Host 半区函数体:事件驱动的全局状态机 + RPC `dshicon/status` |
| `src/client.js` | 插件 Client 半区函数体:内联 ORB 副本 + 状态映射 + `conversation.composer.dock` 挂载 |
| `README.md` | 本文档 |

> `src/client.js` 中的 ORB 实现是 `assets/orb.js` 的同步副本(动态插件代码
> 不能使用 `import`)。改动着色器时请两处同步。

## 加载为动态插件

在 DSH 会话中通过 `cordis_define` 定义包:`code.host` 取 `src/host.js`
全文,`code.client` 取 `src/client.js` 全文(两者均为纯 JS 函数体,返回
Cordis 插件对象),然后 `cordis_run` 激活。首次激活客户端代码可能需要在
Run 卡中批准。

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
- **生命周期**:Slot 反注册、轮询 interval、衰减 timeout、ORB 实例
  destroy(含 `WEBGL_lose_context`)均随插件 stop/update 完整回收。

## 许可

ORB 着色器中的 MurmurHash3 finalizer(公有领域)与 OkLab 变换矩阵
(Björn Ottosson,公有领域/MIT)已在上游代码注明出处。
