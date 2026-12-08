# v0.1 试点记录 — 2026-12-03（Asia/Shanghai）

## GixySpace：严格只读

取证来自本地工作树（HEAD 短 SHA `5404487`，工作树已有用户改动），不是 GitHub 最新状态或生产环境。没有向该目录写入 Profile、安装 Skill、改配置、启动服务、调用 API、跑浏览器或访问图库/数据库。

| 发现 | 证据与边界 |
| --- | --- |
| 产品方向是 AI 短剧，不继承旧番茄工作台。`/chat` 是已有创作 AI 能力基座。 | 根 `AGENTS.md`、`docs/architecture/rebuild/project-context.md`、Web `src/app/chat/page.tsx`。基座不等于完整制作管线。 |
| 当前工作树已经有分镜入口、粗剪相关实现及本地验收记录。 | Web `src/app/storyboards/page.tsx`、`playwright.rough-cut.config.ts`、`docs/specs/short-drama-rough-cut/README.md`。Spec 记载离线和隔离验收及本机启用，完整真实样稿证据仍待补；这次只读试点不复验这些历史结果。 |
| 先复用现有 UI 基线，不重复引入组件、图标、通知或浏览器工具。 | Web `components.json`、`src/components/ui/`、`src/styles/tokens.css`、`/foundation`、`playwright.config.ts` 及 `package.json`。默认桌面范围来自根规则，不能自动扩成移动验收。 |

[只读草案](../examples/pilots/gixyspace-draft.json)认定产品定位和桌面范围有文档；对**当前这一轮**仍只问首要使用者、优先打磨的路径、体验取舍。不把已有功能等同于用户选定的首轮优先级。建议首个真实 UI 任务考虑「带图分镜 → 导出粗剪」，重点检查保存修订、失败恢复、避免重复提交和下载反馈；这不是产品授权或样式变更。

## Dashboard：独立对照

[样例](../examples/dashboard/index.html)与[提案](../examples/pilots/dashboard-proposal.json)从现有说明中取得用户、目标和主要流程，初始化没有再问四项核心问题。它优先考虑扫描密度、行内状态、键盘及失败重试，延期装饰性动效与图表；和 GixySpace 的创作连续性及媒体状态不同。临时副本单测演练了预览不写、拒绝过期指纹、确认后写入两个文件、保留已有约定和只读阻塞。原样例目录没有生成 Profile。

## 验证矩阵

| 项目 | 结论 |
| --- | --- |
| Node 单测 | 通过，覆盖规则、条件审查、缺失能力、适应问答、证据、预览、写入、冲突及链接路径边界。 |
| 本机 Codex 发现 | 通过，独立空 `CODEX_HOME` 的 `skills/list` 发现本仓库 6 个已启用的 repo Skills。没有请求模型。 |
| 路由走查 | 小视觉调整只走实现；新页面走设计、实现、验证；复杂交互增加审查；纯后端跳过。单测输入是已分类意图，不衡量模型理解自然语言的准确率。 |
| Dashboard Chromium | 真实桌面视口、离线 fixture。进入队列页、Tab 定位、键盘重试、拒绝重复触发、失败后保留焦点、恢复可操作并最终入队均通过。未做移动、读屏实测或跨浏览器保证。 |
| 新会话自然语言端到端 | 未执行独立模型回合；自动触发、分类和多轮问答需单独盲测。README 提供可直接使用的测试请求。 |
| GixySpace 写入、服务和浏览器 | 有意不做，超出只读试点授权。 |

补充：Skill Creator 随附的 Python `quick_validate.py` 因本机 Python 缺少 PyYAML 未能运行，未为此安装依赖。当前格式检查证据是仓库单测和本机 Codex 实际解析；这两项均已通过。
