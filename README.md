# UIUX Hub · Codex 项目级 Skill 套件

**Hub 负责判断用哪个 Skill，原版 Skill 负责实际工作。** v0.4 包含 6 个 Hub 核心入口和 5 个原版专项入口（Pro Max、Taste、Impeccable、Emil 动效设计与审查）。不需要起服务。旧的轻量适配不安装、不参与调度。

## 选一种方式开始

**先体验：**直接用 Codex 打开本仓库根目录，新建会话，不需要安装。想做自然语言测试，按[总测用例](docs/acceptance.md)逐条开始；想明确调用 Hub，则可以先说：

> 用 `$uiux-router` 帮我判断这个页面该怎么做。先看现有设计规范，只给方案，不改文件。

**装到自己的项目：**需要 Node.js 24+。目标项目目录要先存在。从 Hub 根目录运行：

```powershell
node scripts/install-project.mjs "D:/path/to/your-project"             # 只预览
node scripts/install-project.mjs "D:/path/to/your-project" --apply      # 确认后接入
```

npm 可执行入口为 `uiux-hub init [目标目录] [--apply]`。安装本地 npm 包后，可在目标项目目录运行 `uiux-hub init` 预检、`uiux-hub init --apply` 接入；省略目标时使用当前目录。支持 `--help` 和 `--version`。源码中可直接运行：

```powershell
node scripts/cli.mjs init "D:/path/to/your-project"
node scripts/cli.mjs init "D:/path/to/your-project" --apply
```

接入后，用 Codex 打开**目标项目根目录**，新建会话。不会修改已有 `AGENTS.md`、全局配置、项目依赖或界面代码；同名 Skill、已有 `.uiux-hub/` 或旧适配会报告冲突。已装旧版时请先用干净项目或副本测试，本版本不自动迁移或覆盖。尚未发布 npm。

GixySpace 支持按上述流程接入。2026-12-07 已解除安装器对该项目的专门限制；实际安装需获目标项目的写入授权，后续 UI 修改与运行验证按各自任务范围执行。早期只读试点记录保留当时的调查与验证结果。

## 从哪个 Skill 开始

| 想做什么 | 入口与实际执行者 |
| --- | --- |
| 为整个项目定设计规范 | `$uiux-project-init` 先看现状；缺基线时再用 `$ui-ux-pro-max` |
| 不确定该用谁 | `$uiux-router` 先看用户任务与项目线索，再选最小流程 |
| 设计官网或落地页的视觉方向 | `$design-taste-frontend` |
| 查现有页面的视觉层级、布局和一致性 | `$impeccable`，明确「只审查，不改代码」 |
| 新设计一个转场 / 审查已有动效 | `$animate` / `$review-animations` |
| 只改圆角、只改纯后端日志 | 不必调用这些专项 |

原版 Pro Max 需要 Python 3；Taste 的真实浏览器检查需要本机 Chrome、Edge 或 Chromium；Impeccable 的匹配引擎已随包提供 **Windows x64** 版，其它平台见[运行条件](docs/bundle.md)。Emil 的两项指导不单独安装运行时。

**安装 Skill ≠ 写入项目设计规范。** 初始化只在确认具体提案和写入目标后才生成项目 Profile 与设计指南；已有 `docs/uiux/` 不覆盖。

[总测用例](docs/acceptance.md) · [能力包与固定来源](docs/bundle.md) · [HTML 能力说明](docs/uiux-hub-capabilities.html)
