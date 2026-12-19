# educoder-lab-solver（头歌操作系统课程专用）

一份可直接交给 AI Agent 使用的 **Skill 文档**：通过 Chrome DevTools Protocol（CDP）接管已登录的浏览器，把网页里的 VNC 实验桌面当作可读写的命令行，结合对评测脚本的静态分析，完成**头歌（Educoder）平台「操作系统」课程**的实验/实训关卡并提交评测。

> **适用范围**：仅适用于头歌（`educoder.net`）平台操作系统课程的实验/实训题目（Linux 0.11 / Minix 实验环境、bochs、进程与文件系统、Shell、内存管理等）。**其他平台或其他课程不适用**，请勿套用。它不是"答案库"，也不调用任何参考答案接口——所有评测检查串都由 Agent 在**当前实验环境**里实时采集。

## ⚠️ 免责声明（使用前必读）

- 本项目仅用于学习 **浏览器自动化、CDP 调试、VNC/剪贴板桥接、程序静态分析** 等技术，以及**已获授权**的实验/教学环境。
- 将本方法用于刷分、代做作业、绕过考核等行为，可能违反所在学校的学术规范与平台服务条款，可能导致账号被限制、成绩作废等后果，**由使用者自行承担**。
- 作者不对任何滥用行为负责，也不鼓励在任何未授权的平台上使用。
- 本仓库不含任何真实账号、cookie、验证码、班级答案或参考答案接口；文档中的数值均为脱敏的格式示例，请勿照抄。

## 适用范围（硬性）

- ✅ **仅限**：头歌（Educoder，`educoder.net`）平台上的**操作系统课程**实验/实训/作业关卡。
- ❌ **不适用**：其他在线实验/评测平台、学校自建 OJ；头歌平台上的数据库、算法、Web、计算机网络、人工智能等其他课程。
- 超出上述范围时，Agent 应直接说明「本 Skill 仅适用于头歌平台操作系统课程题目」并停止，不要强行套用。

## 它是什么 / 不是什么

| ✅ 是 | ❌ 不是 |
|---|---|
| 一份给 Agent 读的 SOP（`SKILL.md`）+ 5 个零依赖 Node 脚本 | 一键外挂 / 自动答题机 |
| 头歌操作系统课程关卡的调试、分析与自动化流程 | 某个班级、某道题的固定答案，也不适用于其他平台/课程 |
| 需要你自己登录、自己开实验环境 | 不需要账号的破解工具 |

## 前置要求

1. **Chrome** 已登录**头歌平台**，并以 `--remote-debugging-port=9222` 启动（建议独立 `--user-data-dir`，Chrome 136+ 默认目录已禁止远程调试）。
2. 你的课程是**头歌平台上的操作系统课程**，账号已加入对应班级并能正常启动实验环境。
2. **Node.js ≥ 22**（需要全局 `WebSocket` / `fetch`）。低版本可 `npm i ws` 后自行改写，或升级 Node。
3. 一个能**读写本地文件、执行 shell、访问 `127.0.0.1:9222`** 的 Agent（Claude Code、WorkBuddy、Codex CLI 等）。
   - 纯网页聊天 AI 无法读本地文件、控制浏览器，只能当"教练"口述步骤。
   - Codex CLI 等沙箱默认可能禁网络，需要放开 localhost 或使用非沙箱终端。
4. 本机有 **Python 3**（可选，部分实验镜像/字节码解析会用到）。

## 仓库结构

```
educoder-lab-solver/
├── SKILL.md           # 核心：给 Agent 的完整 Skill（SOP + 决策树 + 脚本）
├── scripts/           # 从 SKILL.md 附录 S 抽出的 5 个可直接运行的脚本
│   ├── cdc.mjs        #   直连 9222 的公用连接模块
│   ├── c2.mjs         #   eval / 截图 / 点击
│   ├── remote.mjs     #   通过 VNC 剪贴板执行命令并读回输出
│   ├── sendb64.mjs    #   把本地文件 base64 送进远程剪贴板
│   └── cdp-input.mjs  #   键鼠动作序列 / 截图
├── LICENSE            # MIT
└── README.md
```

## 快速开始

### 1. 启动带调试端口的 Chrome

先完全退出所有 Chrome，再用独立配置目录启动：

```powershell
# Windows PowerShell
& "C:\Program Files\Google\Chrome\Application\chrome.exe" --remote-debugging-port=9222 --remote-allow-origins=* --user-data-dir="$env:USERPROFILE\chrome-debug"
curl.exe http://127.0.0.1:9222/json/version
```

```bash
# macOS
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --remote-debugging-port=9222 --remote-allow-origins=* --user-data-dir="$HOME/chrome-debug" >/dev/null 2>&1 &
curl -s http://127.0.0.1:9222/json/version
```

```bash
# Linux
google-chrome --remote-debugging-port=9222 --remote-allow-origins=* --user-data-dir="$HOME/chrome-debug" &
```

在弹出的窗口里**手动登录头歌平台（`educoder.net`）**，打开一次操作系统课程的教学计划页。`/json/version` 返回带 `webSocketDebuggerUrl` 的 JSON 即成功。

### 2. 交给 Agent

任选一种：

- **直接喂文件**：把 `SKILL.md` 发给 Agent，并附上：

  > 请完整阅读这份 Skill，然后按它完成 `<教学计划页 URL>` 里的 `<任务名>`。本机 Chrome 已登录、开着 9222 调试端口，Node ≥ 22。请先按文档自检，再实时采集当前页面/关卡信息，不要照抄文档中的示例数值。

- **作为 Skill 安装**（若你的 Agent 支持 Agent Skills 目录，如 Claude Code / WorkBuddy）：

  ```bash
  # 例：Claude Code 用户级 skill
  mkdir -p ~/.claude/skills/educoder-lab-solver
  cp SKILL.md ~/.claude/skills/educoder-lab-solver/
  ```

  WorkBuddy 同理放到 `~/.workbuddy/skills/educoder-lab-solver/`；其他 Agent 以各自文档为准。之后直接说"用 educoder-lab-solver 做 `<任务名>`"即可。

- **Codex CLI 等**：直接把 `SKILL.md` 内容或路径放进对话，让它"先读文件再执行"。仓库里的 `scripts/` 也可复制到工作目录直接使用。

### 3. 自检

把 `scripts/` 复制到任意英文短路径工作目录：

```bash
cd <工作目录>
node c2.mjs eval - "location.href"
```

能打印出当前标签页 URL，说明浏览器接管已通。随后 Agent 会按 `SKILL.md` 的 7 个检查点（CP1~CP7）执行：找任务页 → 开 VNC 环境 → 侦察评测程序 → 生成结果并自检 → 提交 → 切关 → 回教学计划核对 `N/N`。

## 核心原理（四件套）

1. **CDP 接管**：`/json/list` 找标签页 → attach 到 page target → 用 `Runtime.evaluate` 读页面、`Input.dispatch*` 做真实点击/输入。
2. **VNC 剪贴板桥**：网页 VNC 里的终端无法直接管道通信，于是把命令 base64 写进页面弹窗的 textarea，远程 `xclip` 读出执行；输出再 `xclip` 写回、页面读回。注意全 ASCII、输出先落盘、弹窗判可见。
3. **评测逆向**：先判断判分读的是什么（答案文本 / 静态日志 / script 历史 / 框架重写日志 / 产物镜像），再分析评测程序（如 PyInstaller 解包 + wordcode 手工解析、Minix 0.11 镜像解析）拿到检查串与常量格式。
4. **自检后提交**：按「去空白后的 `in` 检查」「字符串精确相等」等规则在本地逐条自检，全部 `True` 才点评测。

详细步骤、踩坑表和故障决策树都在 `SKILL.md`。

## 常见问题

- **`fetch failed`**：Chrome 没开 9222，或 Agent 沙箱禁止访问 localhost。
- **`WebSocket is not defined`**：Node < 22，升级 Node 或自行改用 `ws` 包。
- **`Unexpected token 'export'`**：脚本没存成 `.mjs`。
- **环境一直显示"正在评测"且出现"最近关闭时间"**：通常是实验环境已关闭、前端请求悬空，刷新后重新点「启动环境」即可（详见 `SKILL.md` §3.2 / §7）。
- **平台上出现风控或警告提示**：立即停止操作，不要尝试绕过。

## 贡献

欢迎提 Issue / PR 补充**头歌平台操作系统课程范围内**不同评测形态（脚本型、其他镜像格式等）的适配经验。其他平台或其他课程的适配不在本项目范围内。提交前请：

- 不要包含任何真实班级 ID、账号、cookie、答案或课程私有信息；
- 新增案例请脱敏为格式示例；
- 修改 `SKILL.md` 附录 S 后请同步更新 `scripts/`，并确认 `node --check` 全部通过。

## License

[MIT](LICENSE)
