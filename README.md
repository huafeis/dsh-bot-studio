# dsh-bot-studio

> DSH 侧栏里的显示名是「Bot 工作室」。npm 包名 `dsh-bot-studio`。

DeepSeek Harness（DSH）的「Bot 工作室」插件。v0.7.0 提供工作区级的 **Bot 名册、10 个预设 Bot 模板、逐 Bot 模型切换、自定义工作区路径、单聊、可删除的持久群聊与工单状态机**。

兼容 DSH `0.3.0-rc.4` 与 `0.4.0-rc.1`：插件同时读取旧版 `Workspace.path` 与 0.4 的 `workspaceRegistry.environments.mainDirectory()`，因此升级 DSH 后无需迁移数据；`.bot-studio/` 仍位于工作区主目录。

## 安装

在 DSH 的 **插件 → 添加插件** 里填入 `dsh-bot-studio` 即可从 npm 安装；也可以让 Agent 调用 `plugin_manager` 的 `install_bundle`，目标填 `dsh-bot-studio`。

要求 DSH `^0.3.0-rc.4`、Node `^22.19.0 || >=24.0.0`。安装后的数据仍保存在所选工作区的 `.bot-studio/` 下，不写入 profile。

## 当前提供

### 预设 Bot 模板

- 「创建 Bot」表单顶部有「从模板创建」下拉框，内置 10 个模板：总控、产品经理专家、高级开发工程师、交付质量官、调研分析师、投标大师、标书审计官、内容创作专家、多平台运营与分发官、自媒体数据分析与复盘师。
- 选择模板后自动填入：Bot 名称、模型建议、完整的 `BOT.md`；「总控」模板同时自动勾选总控角色。模型建议统一为 `default`，运行时采用当前 DSH 默认模型。创建前仍可修改任何字段。
- 模板是插件内置的只读 Markdown 文件（`templates/*.md`），清单为 `templates/index.json`。Host 通过 `GET /bot-studio/api/templates` 读取它们。
- 若未手动修改模板的 `BOT.md`，创建请求只带 `templateId`，由 Host 从内置文件读取并复制到该 Bot 的 `BOT.md`，字节级一致；若创建前手动改了人格，则保存用户的版本。创建后的 Bot 与模板不再有链接，之后编辑 Bot 的 `BOT.md` 永远不会影响模板或其他 Bot。
- Bot 名称允许重复（方便同一模板创建多个独立实例）。名称仍是群聊 @ 与派单的寻址方式，因此：同一个群不能加入两个同名 Bot；派单给多个同名候选时会返回 `assignee-ambiguous`，要求先消除歧义。身份校验与工单绑定仍使用唯一的 Bot ID。

### Bot 与单聊

- 在左侧栏显示「Bot 工作室」入口，主面板按工作区展示 Bot 名册与群聊。
- 创建 Bot：选择模型、填写 Bot 名称与人格描述，可选「设为总控 Bot」。人格描述会原样写入该 Bot 的 `BOT.md`。
- **模型**：创建表单、「编辑 Bot」对话框都用模型下拉框，按提供方分组列出模型目录中的所有模型。**创建后也可以随时改**：单聊右上角的「模型」下拉框直接切换，保存即调用 `PATCH /bots/:id` 并热切换该 Bot 已存在的 Agent。找不到的模型 ID 可切到「自定义模型 ID…」手动填写。
- **新建时的默认模型**：取当前 DSH 会话正在使用的模型（Host 读取最近活跃的普通会话 Agent 的模型选择）；没有活跃会话时退回 DSH 的全局默认模型。Bot 工作室自己的单聊 / 群聊会话与 subagent 会话被排除，不会把 Bot 的模型当成你的默认值。
- 修改模型的保存会立即切换该 Bot 已存在的实时 Agent（`agent.model.select()`），无需重建会话。
- **工作区**：工作区下拉框末尾有「自定义路径…」，可以填写任意已存在的目录；也可以用「浏览…」调起 DSH 的目录选择器。该目录会被 `workspaceRegistry.create()` 规范化为工作区并加入 DSH 的工作区列表，面板随即切换过去。重复添加同一目录会复用原工作区，不会产生重复项。
- 每个 Bot 有一个独立的 DSH Agent 单聊会话；点击名册中的 Bot，在右侧打开它的单聊。
- 「编辑 BOT.md」保存后，**下一轮对话生效，无需重启**；每一轮提示词组装都会重新读取磁盘文件。
- 单聊 header 的「设为总控 / 取消总控」开关可随时调整总控角色。只有总控 Bot 的 Agent 会获得 `studio_assign` 和 `studio_review_ticket`；也可以在卡片上由人操作工单状态。
- 「删除」会从名册移除该 Bot 的目录和元数据，但保留 DSH 已产生的会话日志。
- 支持中文、英文、DSH 浅色/深色主题和窄屏重排。

### 群聊：只有被 @ 的成员才被唤醒

- 「创建群聊」从已有 Bot 中选择至少两个成员，并填写群名。
- 群聊头部有「删除群聊」：确认后释放该群的成员 Agent 并删除 `groups/<id>/` 目录。成员 Bot、它们的单聊、以及工作区工单都不受影响；引用该群的工单仍留在任务列表里。
- 群聊消息与成员关系持久化到工作区，切换工作区或重启后恢复。
- 发送一条群聊消息时，Host 用成员名称解析 `@` 提及（成员名长的优先匹配，并检查 ASCII 标识符边界）。**没有 @ 就没有任何 Agent 调用**；只 @ 一个成员时，其他成员不被唤醒，也不做广播。同一轮里多个被 @ 的成员按出现顺序串行回复。
- 每个群成员有一个**独立的群聊 DSH Agent 会话**，与它的单聊会话分开；该会话在第一次被 @ 时懒创建 / 恢复。因此不 @ 的成员既不会产生模型调用，也不会产生群聊会话。
- 群聊面板左侧是消息流，下方/右侧固定显示本工作区的工单；被 @ 的 Bot 只看到自上次回复以来的未读群消息。
- 群聊发送不是流式输出。同一群一次只有一轮发送在处理，期间 composer 被禁用。
- 「刷新」会重读名册与群列表，同时重新加载当前打开的单聊或群聊（含消息和工单）。
- 消息当前是纯文本；不提供文件上传或富文本渲染（模型回复里的 Markdown 以文本显示）。

### 工单：总控派单、证据提交、验收 / 退回

状态机：

```text
pending ──start──▶ in_progress ──submit(evidence)──▶ pending_acceptance
                                                        │
                                    approve ────────────┼──▶ done
                                                        └── return(feedback) ──▶ returned
returned ──start──▶ in_progress
```

- 总控 Bot 的 Agent 作用域里注册 `studio_assign`（标题、负责人 Bot 名称、验收标准列表、描述）。创建后生成形如 `T-0001` 的工单，初始 `pending`。
- 所有 Bot 的 Agent 作用域里注册：
  - `studio_start_ticket(ticket_id)`：只有负责人可调用，仅允许 `pending` / `returned → in_progress`；
  - `studio_submit_ticket(ticket_id, evidence)`：只有负责人可调用，仅允许 `in_progress → pending_acceptance`；证据必填，可以是文件路径或清晰的文字说明。
- 只有总控 Bot 注册 `studio_review_ticket(ticket_id, decision, feedback?)`：`pending_acceptance → done`（approve）或 `pending_acceptance → returned`（return）。
- 工具的每次执行都会重新从磁盘读取 Bot 元数据并校验角色与负责人，所以取消总控或修改归属后的旧 Agent 不能绕过权限。参数由工具实现手动校验（原生 `ctx.tools.register` 接收标准 JSON Schema）。
- 群聊右侧「任务工单」始终显示本工作区的全部工单、状态、负责人、描述、验收标准、已提交证据与可用操作。
- 单聊里被指派的 Bot 会看到「我的工单」卡片；总控 Bot 会看到「工作区工单」。人可以直接在卡片上开始处理、提交证据、验收或退回；退回意见可选。总控 / 负责人身份也写入每轮动态系统提示词，因此模型能看到最新工单状态。
- 工单创建与每次状态流转都写入 `tickets.json` 的 `history`（时间、from/to、操作者）。`done` 是终态。

## 数据布局

所有 Bot、群聊与工单数据保存在**当前选择的工作区**下，不在插件安装目录或 `$DSH_HOME`：

```text
<workspace>/
└── .bot-studio/
    ├── bots/
    │   └── bot-<uuid>/
    │       ├── BOT.md               # 人格描述，同时是动态系统提示词来源
    │       └── meta.json            # 模型、提供方、单聊会话 ID、总控标记等
    ├── groups/
    │   └── group-<uuid>/
    │       ├── group.json           # 群名、成员 Bot ID、群专用 sessionId、seen 游标
    │       └── messages.json        # 用户 / Bot 群消息与 @ 记录
    └── tickets.json                 # 全部工单、验收标准、证据、反馈和流转历史
```

`meta.json` 示例：

```json
{
  "formatVersion": 1,
  "id": "bot-1f2e3d4c-...",
  "name": "总控Bot",
  "provider": "deepseek-account",
  "model": "deepseek-v4.1-flash",
  "sessionId": "0a1b2c3d-...",
  "controller": true,
  "templateId": "controller",
  "createdAt": "2026-12-22T07:00:00.000Z",
  "updatedAt": "2026-12-22T07:00:00.000Z"
}
```

`tickets.json` 的关键字段：

```json
{
  "id": "T-0001",
  "title": "验证回复",
  "assignee": "执行Bot",
  "assigneeBotId": "bot-...",
  "createdBy": "总控Bot",
  "status": "pending_acceptance",
  "description": "...",
  "acceptance": ["..."],
  "evidence": "verification/T-0001-evidence.txt — 已收到...",
  "feedback": null,
  "history": [{ "at": "...", "from": "in_progress", "to": "pending_acceptance", "by": "执行Bot" }]
}
```

## 为什么有插件自建部分

检查 DSH `0.3.0-rc.4` 的内置多 Agent 能力后：

- `subagent` / `subagent_fork` / `workflow` 负责委派子 Agent 或并行 fan-out，不提供持久群成员与 `@` 路由。
- `send_message` / `list_agents` 是 Agent 树里的点对点消息，不是可恢复的群聊房间。
- `agentTeams` 的任务板绑定当前 Lead Session，状态是 `pending / in_progress / completed / deleted`，字段侧重 subject、blockedBy、writeScopes；没有验收标准、证据、`pending_acceptance / returned` 等业务状态。

因此群成员关系、消息日志、`@` 解析与工单状态机由插件自建；Agent 会话、模型调用、工具注册和 Session 持久化复用 DSH。

## DSH 集成

- Host 入口是 `lib/index.js`；只导入本插件文件和 `node:*` 内置模块，没有第三方运行时 `dependencies`，也不需要构建步骤。`inject` 包含 `agents`、`llm`、`systemPrompt`、`tools`、`workspaceRegistry`、`sessionPersistence`、`agentDefaultModel`。
- Agent 会话通过 `ctx.agents.create()` 创建、`ctx.agents.resume()` 恢复，不自行调用 LLM。
- 单聊和群聊消息通过 `agent.followup()` 送入 DSH Agent，`await agent.whenIdle()` 后从会话日志读取本轮回复。
- 新会话均以 `origin: 'side'` 创建，只属于 Bot 工作室，不在左侧普通会话列表中生成重复行。
- 单聊与群聊 Agent 的 `setup` 里注册 Agent 作用域的 `agentCtx.systemPrompt.section()`：
  - `bot-studio:persona` 每轮重读 `BOT.md`；
  - `bot-studio:tickets` 每轮从磁盘读取最新工单（总控看未完成的全量，其他 Bot 只看自己负责的未完成工单）；
  - 用 `agentCtx.tools.register()` 注册 Agent 作用域的 `studio_*` 工具。
- 浏览器端只通过 DSH 运行时模块表的 `require('react')` 使用 React，不打包 React，也不引用 `@deepseek-ai/*` 客户端 UI 包。
- 界面文字由 `ctx.locale` 的 `bot-studio` 命名空间提供；样式只使用 DSH 主题变量。

## HTTP API

DSH 的 Web 载体在 `/bot-studio/api` 提供需要认证的 HTTP 路由。DSH Desktop 的静态页面如果使用其进程内 Fetch 桥，客户端会自动回退到同一处理器注册的 `/api/bot-studio` 桥接入口（`POST { action, payload }`）。

| 方法与路径 | 作用 |
|---|---|
| `GET /bot-studio/api/catalog` | 当前默认模型、提供方与可用模型目录 |
| `GET /bot-studio/api/session` | 新建 Bot 的模型建议：`{ suggestedModel, source: "session" \| "default" \| "none" }` |
| `POST /bot-studio/api/workspaces` | `{ path }`：把已存在的目录加入 DSH 工作区并返回 `{ workspace }` |
| `GET /bot-studio/api/templates` | 内置模板清单：`id`、`name`、`description`、`modelSuggestion`、`controller`、完整 `botMd` |
| `GET /bot-studio/api/bots?workspaceId=…` | 列出 Bot 名册 |
| `POST /bot-studio/api/bots` | 创建 Bot：`{ workspaceId, name, model, provider?, templateId?, botMd?, controller? }`；未给 `botMd` 时由 `templateId` 复制内置模板，若给 `botMd` 则保存用户覆盖值 |
| `GET /bot-studio/api/bots/:id?workspaceId=…` | 读取 Bot、`BOT.md`、单聊历史与相关工单 |
| `PATCH /bot-studio/api/bots/:id` | 修改 `{ workspaceId, name?, provider?, model?, botMd?, controller? }` |
| `DELETE /bot-studio/api/bots/:id?workspaceId=…` | 释放该 Bot 的 Agent 并移除名册目录 |
| `POST /bot-studio/api/bots/:id/messages` | 单聊发送 `{ workspaceId, text }`，等待回复并返回历史与相关工单 |
| `GET /bot-studio/api/groups?workspaceId=…` | 列出群聊 |
| `POST /bot-studio/api/groups` | 创建群聊 `{ workspaceId, name, memberIds }`（至少 2 个已有 Bot） |
| `GET /bot-studio/api/groups/:id?workspaceId=…` | 群聊、消息与工作区全部工单 |
| `DELETE /bot-studio/api/groups/:id?workspaceId=…` | 删除群聊房间；成员 Bot、单聊与工单保留 |
| `POST /bot-studio/api/groups/:id/messages` | 发群消息 `{ workspaceId, text }`；仅被 @ 的成员串行回复；返回 `{ group, messages, tickets, errors }` |
| `GET /bot-studio/api/tickets?workspaceId=…` | 列出工作区工单 |
| `POST /bot-studio/api/tickets/:id/start` | `pending` / `returned → in_progress` |
| `POST /bot-studio/api/tickets/:id/submit` | `{ workspaceId, evidence }`，`in_progress → pending_acceptance` |
| `POST /bot-studio/api/tickets/:id/review` | `{ workspaceId, decision: "approve" \| "return", feedback? }` |

HTTP API 的工单操作是当前用户通过界面发起的人工操作（无 `actorBotId`）。Agent 只能通过其 Agent 作用域里的 `studio_*` 工具操作，并会带 actor 进行负责人/总控校验。

所有接口使用 JSON；成功响应为 `{ "ok": true, ... }`，失败响应为 `{ "ok": false, "error": { "code": "...", "message": "..." } }`。HTTP 状态的业务错误包括 400 校验、403 角色 / 负责人不符、404 不存在、409 非法状态流转或群正忙。

## 安装

在 DSH 的 **插件 → 添加插件** 中选择本目录；或者让 Agent 调用 `plugin_manager` 的 `install_bundle`，目标填本目录的绝对路径。更新源码后，本地链接安装会由 DSH 的 HMR 重新加载插件；若没有自动重新激活，可在插件页重新启用或重启 DSH。

## 文件

```text
bot-studio/
├── package.json
├── cordis.patch.yml
├── icon.svg
├── locale/
│   ├── en.json
│   └── zh.json
├── templates/
│   ├── index.json     # 模板 id / 名称 / 模型建议 / controller 标记
│   └── *.md           # 10 份只读 BOT.md 原文
├── lib/
│   ├── client.js      # 浏览器端名册、表单、单聊、群聊、工单面板
│   ├── index.js       # Host 入口与路由注册
│   ├── index.d.ts     # 类型声明
│   ├── routes.js      # HTTP 与 Desktop Fetch 桥接适配
│   ├── service.js     # 目录存储、Agent 会话、群聊、工单与 Agent 工具
│   └── templates.js   # 内置模板清单的只读加载
└── README.md
```
