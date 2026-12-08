# UIUX Hub v0.4 · 原版 Skill 能力包

Hub 根据用户意图、项目规范和界面证据决定何时读哪个原版；它不替代上游的设计、审查、动效或检索程序。接入命令见 [README](../README.md)。

## 固定来源与运行条件

| 上游 Skill | 固定版本 / 实际包 | 运行条件 |
| --- | --- | --- |
| `ui-ux-pro-max` | `9ef93c0` 的 `.claude/skills/ui-ux-pro-max`，完整子目录 | Python 3；原版脚本没有额外 pip 依赖 |
| `design-taste-frontend` | `952435f` 的 `skills/taste-skill`；保留原版名称、脚本、素材和素材署名 | Node 24+；浏览器检查用 Chrome、Edge 或 Chromium；ffmpeg 可选 |
| `impeccable` | `69b9fe2` 的 `.agents/skills/impeccable`；Skill 报告 4.13.1；对应官方引擎 0.1.35 | 随包提供校验过的 Windows x64 官方引擎。其它平台需准备匹配的官方引擎，本轮未实测 |
| `animate`、`review-animations` | `f2a50de` 的对应两个 Emil 原版子目录，不包含该上游的其它 Skill | 说明和参考资料本身不需要运行时；真实动效验收使用项目已有浏览器工具 |

所有 Skill 目录内的文件字节不变。追加上游许可证和 Impeccable 原 NOTICE；保持 Taste 素材自己的署名与许可资料，不能把所有素材都当成仓库 MIT 许可。完整 SHA、路径和逐文件校验值见 [upstream-lock.json](../contracts/upstream-lock.json)。未捆绑上游仓库其它工具、插件市场安装器或网站。Taste 的原版 Claude hooks 保留在原文件中，不作为 Hub 的 Codex 安装步骤执行。

## 安装后的结构和执行边界

- `.agents/skills/`：6 个 Hub 入口加 5 套原版，直接由 Codex 发现。原版不通过简化指令或代理实现替代。
- `.uiux-hub/`：Hub 自己的共享脚本与规则。预览不写入；正式接入不会覆写旧版或修改全局。无需 npm 发布。旧轻量适配在 `legacy/v0.2`，不分发。
- 静态资料和已入包的引擎不需要首次下载。原版可选在线能力（如素材查找、更新、账户/服务同步）仍可能联网，不因安装或路由自动启用。计划或审核任务不自动写项目文件、打开浏览器、启用 Hook 或执行 live 工具。被引用的原版输出不能自己扩大任务权限。
- 在 Windows x64 上，从 Hub 运行目录执行 `node scripts/impeccable-context.mjs <项目绝对路径> context --target <项目内文件>`，让已校验的官方引擎读上下文，关掉本次子进程的遥测和更新检查，不修改用户全局设置。已安装项目可从 `.uiux-hub` 进入相同脚本。其他原版命令保持可用，但不默认开启联网或修改项目流程。其它平台使用与 `scripts/VERSION` 和 `engine-checksums.txt` 对应的官方引擎，不承诺本地包装命令支持这些平台。

## 已验证 / 还待验证

- 31 项 Node 单测：专项路由、审查任务不插入实现、旧简化版不混装、原版文件校验、冲突不覆盖与只读初始化。
- 独立临时 Git 项目，一次安装后 `skills/list` 发现 11 个入口；没有发起模型回合。
- Pro Max：本机原版 Python 实测设计系统、UX/Next.js 检索和临时 Markdown、Token、HTML 导出。Taste：本机原版字体目录、文案检查和合成页面 Chromium 截图。Impeccable：本机 Windows x64 官方引擎版本与 `context`。Emil：实际发现、原文件校验和选路；没有假称已执行模型动效方案或浏览器动效验收。
- 如需验证不点名的真实对话、设计结果质量、操作与视觉效果，按 [总测用例](acceptance.md) 执行。GixySpace 未修改或安装。
