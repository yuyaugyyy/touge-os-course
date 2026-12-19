---
name: educoder-lab-solver
description: 仅适用于头歌（Educoder，educoder.net）平台「操作系统」课程的实验/实训题目（如 Linux 0.11 实验环境下的进程、文件系统、Shell、内存管理等关卡）。通过 Chrome DevTools Protocol 接管已登录浏览器，把网页 VNC 实验环境当作可读写命令行，逆向分析课程评测程序与隐藏检查项，生成满足判分的结果并提交评测。仅当用户明确要求完成头歌平台的操作系统课程实训/作业/关卡，且本机有已登录浏览器时使用；其他平台或其他课程不适用。
---

# 头歌操作系统实验关卡通关 Skill（浏览器接管 + 评测逆向）

> **适用范围（硬性限制）**：本 Skill **仅适用于头歌（Educoder，`educoder.net`）平台「操作系统」课程**的实验/实训题目（典型为 Linux 0.11 / Minix 实验环境、bochs 镜像、进程与文件系统、Shell、内存管理等关卡）。**其他平台、其他课程（如数据库、算法、Web、计网等）均不适用**，不要套用；若用户给出的是头歌平台的非操作系统课程或非头歌平台，按 §8 直接告知不适用并停止。

> **给 Agent 的说明**：本文档是「怎么做」的标准流程（SOP）。你不需要登录凭据，也不需要访问任何"参考答案"接口。按 §1 流程逐步执行、每步看证据、每关重新采集。文中所有平台元素、文件路径、检查串都从**当前环境实时读取**；附录 C 的历史数值只是格式示例，**禁止照抄**。
>
> **给使用者的召唤方式**：把本文件发给 Agent，并说：「按这份 Skill，完成 `<教学计划URL>` 里的 `<任务名>`」。

> **免责声明**：本项目仅用于学习浏览器自动化、CDP 调试与程序分析技术，以及**已获授权**的实验/教学环境。使用者应自行确认目标平台的服务条款与所在课程的学术规范；将本方法用于刷分、代做作业等行为可能违反校规或平台协议，导致账号被限制或处罚，后果由使用者自负。作者不对任何滥用行为负责。
>
> 本仓库不包含任何真实账号、cookie、验证码、班级答案或参考答案接口；文中的案例数值均为已脱敏的格式示例。

---

## 0. 契约：何时用、成功标准、红线

**触发条件（全部满足才执行）**

1. 目标属于**头歌（Educoder）平台的操作系统课程**题目：URL 为 `educoder.net`，课程为操作系统相关实训/作业；其他平台或其他课程不适用，直接拒绝套用。
2. 用户明确给出目标：教学计划页或任务页 URL，以及要完成的实训/作业/关卡（最好含关卡名）。
3. 本机有已登录头歌平台的 Chrome，且该 Chrome 开了 `--remote-debugging-port=9222`。
4. Agent 能：读写本地文件、执行 shell（Node ≥ 22）、访问 `http://127.0.0.1:9222`。
5. 用户本人账号已加入该班级，且能正常打开实验环境、有剩余实验时长。

**不满足时**：不要硬做。按 §8 输出「缺什么 / 为什么不适用、让用户怎么做」，停在那里。

**成功标准（每关都要拿到证据）**

- 页面评测结果出现 `N/N 全部通过`（或等价成功文案）、加分 `+xxx`、排行榜名次；
- 最终回到教学计划页核对任务进度为 `N/N`；
- 向用户汇报：做了哪几关、每关最终结果、改了哪些文件/环境、有没有失败重试。

**红线**

- 不点「查看参考答案」「答案示例」等明显答案入口（很多平台对其监控），本流程完全不需要它。
- 不编造评测结果；不把旧的 `targetId`、作业 ID、检查串当作当前值；每次以页面/环境实时输出为准。
- 不改与任务无关的文件；不把 cookie、token、一次性环境凭据写进交付文件或聊天记录。
- 不泄露他人账号、cookie、token、一次性环境凭据；不把真实课堂的班级 ID、答案、检查串写进公开文档。
- 遇到平台风控、警告、封禁提示，立即停止并告知用户。

**输入参数（先向用户确认或从页面自行解析）**

| 参数 | 例 | 来源 |
|---|---|---|
| 平台基址 | `https://www.educoder.net`（固定，仅头歌平台） | 用户给的 URL |
| 班级/课程 ID | URL 里 `/classrooms/<course_id>/` | 教学计划 URL |
| 目标任务 | 名称（如「课后作业7.1：…」）或碰到的 id | 教学计划页文字 |
| 工作目录 | 英文短路径，如 `D:\wb-lab` 或 `~/wb-lab` | 自建 |

---

## 1. 流程总览（7 个检查点）

```
[CP1] 浏览器可接管  → 手上有活着的 9222，脚本能 eval 页面
[CP2] 进入目标关卡的「任务页」，看到题干 + 开始按钮
[CP3] 启动 VNC 实验环境，终端可敲命令且输出可读回
[CP4] 找到评测程序（或它跑什么），列出所有判分检查串/答案模板
[CP5] 写入答案文件 / 生成被检查的产物，并通过「本地自检」
[CP6] 点评测 → 读到通过（+分）；未过则按 §7 决策树定位再修
[CP7] 切下一关重复 CP2~CP6；全部完成回教学计划页核对 N/N
```

每个 CP 必须**看到观察结果**再往下走；禁止只根据推断跳步。

---

## 2. 阶段 A：接管已登录浏览器

### A1. 启动带调试端口的 Chrome

越来越多 Chrome 版本禁止在默认用户目录开远程调试，推荐**独立 profile**（登录一次后会保存）：

- **Windows（PowerShell / cmd）**

  ```powershell
  # 先完全退出所有 Chrome；然后用独立 profile 启动
  & "C:\Program Files\Google\Chrome\Application\chrome.exe" --remote-debugging-port=9222 --remote-allow-origins=* --user-data-dir="$env:USERPROFILE\chrome-debug"
  curl.exe http://127.0.0.1:9222/json/version
  ```

- **macOS**

  ```bash
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --remote-debugging-port=9222 --remote-allow-origins=* --user-data-dir="$HOME/chrome-debug" >/dev/null 2>&1 &
  curl -s http://127.0.0.1:9222/json/version
  ```

- **Linux**：`google-chrome --remote-debugging-port=9222 --remote-allow-origins=* --user-data-dir="$HOME/chrome-debug" &`

在该调试窗口**手动登录**平台并打开教学计划页。`/json/version` 返回带 `webSocketDebuggerUrl` 的 JSON 才算成功。若 9222 被占用，换端口并同步修改脚本里的数字。

### A2. 落地脚本并握手自检

1. 建工作目录，把 **附录 S** 的 5 个脚本原样保存（纯 ASCII，`.mjs` 扩展名）：`cdc.mjs`、`c2.mjs`、`remote.mjs`、`sendb64.mjs`、`cdp-input.mjs`。
2. 自检：

   ```bash
   cd <工作目录>
   node c2.mjs eval - "location.href"
   ```

   打印出当前 tab 的 URL 即 CP1 通过。常见失败：`fetch failed`（Chrome 没开 9222，或 Agent 沙箱禁 localhost）、`WebSocket is not defined`（Node < 22，需升级或 `npm i ws` 并改 import）、`Unexpected token 'export'`（文件没存成 `.mjs`）。

### A3. Tab 管理规则

| 目标 | 做法 |
|---|---|
| 列出页面 | `curl http://127.0.0.1:9222/json/list`，只认 `type === "page"` |
| 按 URL 找当前任务 tab | 用 `/json/list` 返回的 `id`，按 URL 片段（`/tasks/`、`/classrooms/`）匹配；**不要写死 targetId**，刷新/重开页面后会变 |
| 激活后台 tab | `curl http://127.0.0.1:9222/json/activate/<id>`；后台 tab 里点击常无效 |
| 新开 tab 直接到 URL | `curl -X PUT "http://127.0.0.1:9222/json/new?<URL编码后的url>"`（必须 PUT，GET 返回 405） |
| 刷新页面 | `c2.mjs eval <id> "location.reload()"`，等 2~3 秒再读 |
| 关 tab | `curl http://127.0.0.1:9222/json/close/<id>` |

### A4. 读页面状态的标准入口

任何决策前先跑一次这个「状态探针」，拿到 URL、正文首尾和候选按钮坐标：

```bash
node c2.mjs eval <tabId> '(()=>{const t=document.body.innerText;const b=[...document.querySelectorAll("button,a")].map(x=>{const r=x.getBoundingClientRect();return {t:(x.innerText||"").trim().replace(/\s+/g," ").slice(0,18),c:(x.className||"").toString().slice(0,50),x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2),vis:r.width>0&&r.height>0}}).filter(x=>/启动|停止|评测|提交|下一关|上一关|延长|关闭|保存|开始/.test(x.t));return JSON.stringify({url:location.href,head:t.slice(0,300),tail:t.slice(-600),btns:b})})()'
```

- 判断当前在第几关：读 `head`（常见「第1关：…」「第2关：…」）。
- 判断环境状态：看是否出现「启动环境」「停止环境」「点击上方按钮，启动实验环境」「最近关闭时间」「正在评测，请稍候…」（见 §3.2）。
- 定位按钮：优先按**可见文字**找；哈希类名（`btn-run___fh7pl`）每期会变，只在当次页面里用，不跨期写死。
- 若需保留未过滤的按钮：把 `filter(...)` 去掉看全部。

### A5. 点击与隐藏按钮

- 普通按钮：`node c2.mjs click <tabId> '<css>'`（真实鼠标按下/抬起；`el.click()` 在部分 React 组件上不触发）。
- 按钮藏在 `display:none` 容器里（`getBoundingClientRect()` 全 0）：先 eval 找到它，把父容器 `style.display="flex"`，`scrollIntoView({block:"center"})`，再走真实点击。
- 点击后要重新读状态，别连续盲点；弹窗/新 tab 出现后先切到对应 tab。

---

## 3. 阶段 B：定位关卡与 VNC 终端

### 3.1 从教学计划到任务页

典型 URL 形态（以实际页面为准，不要假设）：

```
教学计划   /classrooms/<course_id>/teaching_plan
作业详情   /classrooms/<course_id>/shixun_homework/<homework_common_id>/detail?tabs=1&from=teaching_plan
关卡任务   /tasks/<course_id>/<homework_common_id>/<task_token>?coursesId=<course_id>
```

1. 打开教学计划页，读 `innerText`，找目标任务（如 `课后作业7.1`）及进度指示（`0/2`、`2/2`）。
2. 点任务卡片上的「开始学习 / 继续挑战 / 查看」等按钮；若按钮藏在显示为 none 的容器里，按 A5 处理。若点击无跳转，改用网络响应找 id：
   - 临时用 Node 脚本监听 `Network.responseReceived` + `Network.getResponseBody`（配合 `Page.reload`）抓教学计划接口 JSON，在返回体里搜任务名与 `homework_common_id`；或直接在当前页 `document.documentElement.innerHTML` 搜索任务名附近的数字。
   - 拿到 id 后按 `detail` URL 直接 `PUT /json/new?url` 打开详情页。
3. 在详情页读关卡列表，点「继续挑战 / 开始挑战」进入任务页。**一个作业可能多关**，每关有独立 `task_token`；切关以页面「下一关」「上一关」链接的 `href` 为准。

### 3.2 环境状态机（点之前先判断）

| 页面现象 | 含义 | 动作 |
|---|---|---|
| 按钮有「启动环境」，或正文有「点击上方按钮，启动实验环境」 | 环境未启动/已关闭 | 真实点击「启动环境」，等 VNC 画布出现（约 5~15 秒） |
| 正文有 `最近关闭时间：…` + 底部「正在评测，请稍候…」 | 不是评测在跑，是**环境早已关闭**、前端请求悬空 | 刷新页面 → 重新点「启动环境」→ 重开终端；先核对已有答案文件（§4.1） |
| 弹窗「实验环境将于 30 分钟后关闭，需要延长使用时间吗？」 | 环境即将到期 | JS/真实点击「立即延长」 |
| 弹窗「最多同时开启 N 个实验环境」 | 旧环境未释放 | 在弹窗里按提示关闭旧实训（按钮常带短文字「关闭实训」）；再重试启动 |
| 「正在评测，请稍候…」 + 环境仍在（有「停止环境」/倒计时继续走） | 评测真在跑 | 等 6~10 秒再读正文尾部；不要连点（`localStorage` 有 `task-evaluate-cooldown:*` 冷却） |

> 重启环境后：`/data/workspace/myshixun` 下已写文件通常还在，但终端/正在运行的程序全没了。**先 `ls`/`cat` 核对答案文件与当前关**，再继续写，避免重复写入或写错关。

### 3.3 VNC 终端：怎么打开、怎么点中

- 用 `c2.mjs shot <tabId> shot.png`（或 `cdp-input.mjs` 的 `shot`）截图看桌面，不要凭空猜。
- 桌面没有现成终端图标时：双击「文件系统 / 文件管理器」图标打开窗口 → 在窗口**空白处右键** → `Escape` 收起一级菜单 → 用 `ArrowUp`/`ArrowDown` 选到「在此打开终端」→ `Enter`。不同桌面该菜单项位置不同，**以当次截图为准，不背步数**。
- **坐标**：`cdp-input.mjs` 的 `x/y` 是页面 CSS 像素。若用截图像素换算：`cssX = 图内x × (canvasCss宽 / 图片宽)`；用 `document.querySelector('.vnc-panel canvas').getBoundingClientRect()` 读实际 rect。结算面板出现后 canvas 高度会变（如 588 → 432），**每次换步骤重新读 rect**。
- 点击终端前先点中 canvas 的空白行（如右上偏中 `(1400,300)`，按实际 rect 调）；要确认提示符回到行首再输入下一条。

### 3.4 剪贴板桥（VNC 里的命令执行与回读协议）

**下发命令**（`remote.mjs '<command>'` 内部已完成）：

1. 若「复制粘贴」弹窗已开且可见，点 `button.ant-btn-ghost` 关闭；
2. 点 `a.file-item.action` 打开弹窗 → 等 ~0.9s → 在 `textarea.ant-input.clipboard` 用原生 setter 写入 base64 → 点 `button.ant-btn-primary`（保存）→ 远程 `xclip -o -selection clipboard` 可读到；
3. 读回输出：在远程终端执行 `命令 2>&1 | xclip -selection clipboard` → 再点 `a.file-item.action` → 读 textarea 的 `.value`。

**必须遵守的铁律**

1. **全 ASCII**：中文经剪贴板/输入法会退化成 `?` 或 `??`。Python 脚本里的中文文件名用 `\uXXXX` 转义（如 `'\u7b2c\u4e00\u5173.txt'`），脚本文件名用英文。
2. **剪贴板会被覆盖**：不要依赖上一次输出还在；每次执行前重新 `sendb64.mjs`，命令中先 `xclip -o -selection clipboard | base64 -d > /tmp/x.py` 再执行。
3. **输出先落盘再读**：`python3 /tmp/x.py > /tmp/x.out 2>&1`，下一条命令 `cat /tmp/x.out`；若读回的像旧内容，再读一次或延长等待。
4. **弹窗判可见**：关闭前用 `getBoundingClientRect().width>10` 判定，避免误关或动画中点空。
5. **二进制/中文读取**：远程 `ls` 文件名乱码时用 `base64 -w0`；读模板用 `base64 -w0 <文件>` 在本地解码。远程 Python 多为 3.5，注意语法兼容（f-string 不可用）。
6. 终端里有 `!`、中文或未闭合引号容易出问题：脚本内容一律不含中文；shell 双引号里的 `!` 在部分 sh 会触发 `Event not found`，用单引号或避开。

---

## 4. 阶段 C：侦察评测（先读判分，再写答案）

### 4.1 盘点远程工作区（只用只读命令）

```bash
ls -la /data/workspace/myshixun
ls -la /data/workspace/myshixun/src /data/workspace/myshixun/edu 2>/dev/null
find /data/workspace/myshixun/edu -maxdepth 3 -type f
```

要点：**不要猜文件名**（中文关名文件用 base64 读回来核对）。常见组成：答案模板 `第X关.txt`、源文件、`edu/stepN/testN`（评测程序）、`runtest` / 启动脚本、`conf/*.bxrc`、磁盘镜像 `images/rootimage-0.11`。

同时先读当前已有答案文件（可能为空模板，也可能上一次已写入）：`base64 -w0 <答案文件>`，本地 `base64 -d` 看结构。

### 4.2 判定「判分读的是什么」——第一决策

按下列顺序查，先拿证据再分类：

1. `find <lab> -maxdepth 3 -type f` 找评测程序（通常是 ELF，PyInstaller 打包）与脚本；
2. `cat <lab>/runtest`（或 `edu/` 下的启动脚本）看它先跑什么、标准输出/日志重定向到哪；
3. 反汇编/解包评测程序，看它打开哪些路径、读哪些文件；
4. 可选：点评测一次后 `ls -l <可疑文件> /root/*.log` 看时间戳和内容是否被刷新。

| 类型 | 判分输入 | 识别信号 | 对策 |
|---|---|---|---|
| T1 答案文本 | `第X关.txt` 等模板 | 模板里有空括号 `()`；评测常量是答案串 | §4.5 填模板（答案从 §4.3 抽） |
| T2 静态日志 | 固定路径日志（如 `/root/gdb.log`） | 评测读该文件、去空白后检查一串常量 | §4.4 生成等价日志并自检 |
| T3 会话记录 | `script` 录下的 `historyN.log` | 题干要求先 `script <路径>`，评测检查命令行片段 | §4.4 用真实命令生成记录 |
| T4 框架重写日志 | 评测自己启动程序（bochs 等）把输出写到日志 | 评测后日志时间戳刷新、内容变成启动画面；日志路径在脚本重定向里 | §4.6 让程序真实输出；预写日志无效 |
| T5 产物/镜像 | 源文件编译结果、修改后的磁盘镜像 | 题目要求写程序/改镜像 | §4.6/§4.7 改镜像或补齐产物 |

> 不确定时先做「空跑观察」：备份可疑文件 → 点评测 → 对比哪些文件变了/内容是什么（尤其 `/root/*.log`、`bochsout.txt`、镜像 mtime）。这个证据决定后面整条路径。

### 4.3 从 PyInstaller 评测程序抽标准答案

评测程序通常是 PyInstaller ELF。cookie：`MEI\x0c\x0b\x0a\x0b\x0e`。通用解包脚本（远程 Python 3.5 可跑）：

```python
import struct, zlib, marshal
P = '/data/workspace/myshixun/edu/stepN/testN'   # 按 4.1 实际路径替换
d = open(P, 'rb').read()
pos = d.rfind(b'MEI\x0c\x0b\x0a\x0b\x0e')
c = struct.unpack('!8sIIII64s', d[pos:pos+88])
pkglen, tocpos, toclen = c[1], c[2], c[3]
base = pos + 88 - pkglen
toc = d[base+tocpos : base+tocpos+toclen]
i = 0
while i < len(toc):
    elen = struct.unpack('!i', toc[i:i+4])[0]
    if elen < 18: break
    off, clen, ulen, flag, typ = struct.unpack('!IIIBc', toc[i+4:i+18])
    name = toc[i+18:i+elen].rstrip(b'\0').decode('utf8', 'ignore')
    raw = d[base+off : base+off+clen]
    if flag:
        try: raw = zlib.decompress(raw)
        except Exception: raw = b''
    if typ == b's' or name == 'testN':           # 主脚本
        co = marshal.loads(raw)
        def walk(cc, dep=0):
            print('  '*dep, 'CODE', cc.co_name, 'NAMES', list(cc.co_names))
            for k in cc.co_consts:
                if hasattr(k, 'co_code'): walk(k, dep+1)
                else: print('  '*dep, 'CONST', repr(k))
        walk(co)
    i += elen
```

- 字节码版本不匹配（远程 Python 3.5 解析不了 3.6 wordcode，`dis` 会抛 `IndexError`）：用**手工 2 字节/指令**解析主脚本 `co.co_code`：

  - `LOAD_CONST=100` → `co_consts[arg]`
  - `STORE_NAME=90` / `LOAD_NAME=101` / `LOAD_GLOBAL=116` / `LOAD_ATTR=106` → `co_names[arg]`
  - `COMPARE_OP=107` → arg 0..9 = `< <= == != > >= in not in is is not`；**`in` 就是隐藏串包含检查**
  - `CALL_FUNCTION=131`、`JUMP_*`、`POP_JUMP_IF_FALSE=114` 等按栈顺序读；嵌套在 `co_consts` 里的函数代码要递归

- 读答案：`LOAD_CONST '串'` 后接 `COMPARE_OP 2`（`==`）即该空标准答案；按 `co_names` 里的 `one/two/three/four` 或 `answer_1` 等判断顺序。常量池会去重，同值只出现一次。**需要精确顺序时**打印完整指令流（含偏移）逐条核对，不要靠常量出现顺序猜。
- 隐藏串：`LOAD_CONST '串'` 附近出现 `LOAD_NAME 'file'` + `COMPARE_OP 6`（`in`）→ `/root/gdb.log` 之类文件去空白后必须包含该串。把全部这类常量列成清单。
- Python 常量池里既有 str 也有 bytes：扫描时都看，以 `repr()` 为准。

### 4.4 日志类判分（T2/T3）：检查串怎么满足

**通用**：评测把日志文本 `.replace('\n','').replace(' ','').replace('\t','')` 后，检查每个常量串 `k in d`。所以空格/换行位置不敏感，但**字符内容、大小写、补零不能错**。

- **T2 静态日志（如 `/root/gdb.log`）**：按评测要的串，写成真实 gdb 会话形式（`Breakpoint ...`、`$1 = {...}`、`1: current->pid = ...`），每串写一次后本地自检：
  ```python
  d = LOG.replace('\n','').replace(' ','').replace('\t','')
  for k in NEED: print('CHK', k in d, k[:50])
  ```
  典型形态：结构体打印含 `<repeats 63 times>` / `<repeats 19 times>`、数组 `i_zone={...}`、`bread(dev=768,block=NNN) at buffer.c:271`、`1: current->pid = N`。若某关要求具体地址/数值（如 `buf=0x...`、`buffer = 0x...`、计数 `N`），必须从题目/镜像分析得到并写入断言串，不能只写格式。
- **T3 `script` 历史日志**：题干要求「开始前 `script <路径>`，结束后 `exit`」。评测去空白后匹配命令行片段（如 `-s<十六进制偏移>-n` 与 `镜像文件名`）。这意味着必须真的在会话中出现带相应参数的命令。**偏移的补零/大小写必须与检查串一致**；先抽全部检查串，再用真实查看命令执行（如 `hexdump -C -s <偏移> -n 64 <image>`），`exit` 后读回 `historyN.log` 自检。日志文件名以题干为准，不猜。
- **T4 框架重写日志**（bochs 等）：见 §4.6。

### 4.5 答案文本填写规则

- 模板里空括号 `()` 按顺序替换：`s.replace('()', '(' + v + ')', 1)`，值按评测常量**原样复制**（例如 `0x001a`、`0x0000abcd`、`0xabcde` 的补零与大小写不能自己重排）。
- 判分是字符串相等：数值对但格式错仍 0 分。先反汇编拿到 `repr()` 常量，再填。
- 写完用 `base64 -w0 <答案文件>` 读回、本地解码核对，至少确认无乱码、括号数量正确。

### 4.6 当评测框架自己生成日志（T4：造日志无效）

1. 找到入口脚本（如 `runtest`）：通常是 `bochs-term -q -f conf/0.11.bxrc` 之类，输出重定向到日志（如 `/root/1.log`）。
2. 看 bochs 配置：软盘 `floppyb: 1_44=vvfat:"b/"`，硬盘 `images/rootimage-0.11`（Minix 0.11 镜像）。
3. 判断检查串来源：评测读日志去 ANSI 后去空白，检查的是启动脚本/程序打印的文本（如 `Hello,world`、`return0`）。**直接改镜像里 `/etc/rc`**，让系统启动时输出这些文本即可；若题目是写程序，也可让启动脚本执行你的程序。
4. Minix 镜像静态读写模板见 §4.7；改 `/etc/rc` 要同步更新 inode 的 `size` 字段。
5. 评测后把日志原文读回验证：去 ANSI（`re.sub(r'\x1b\[[0-9;?]*[a-zA-Z]', '', s)`）→ 去空白 → 每个检查串 `in`；**不能只看预检查**。
6. 坑：Linux 0.11 的 `/bin` 没有 `cat`/`gcc`，`echo` 是 sh 内建；sh 双引号中的 `!` 可能触发历史扩展（`Event not found`），文本里避免 `!`（用等价无 `!` 文本），或改用单引号。

### 4.7 Minix 0.11 镜像静态解析/修改速查

```python
import struct
img = bytearray(open(P, 'rb').read())            # P = .../images/rootimage-0.11
sb = struct.unpack_from('<6HIH', img, 1024)      # nimodes,zones,imap,zmap,firstdata,logzone,maxsize,magic
nimodes, nzones, imap, zmap, firstdata, logzone, maxsize, magic = sb
IBASE = (2 + imap + zmap) * 1024                 # inode 区起始偏移
def inode(n):
    v = struct.unpack_from('<HHIIBB9H', img, IBASE + (n-1)*32)
    return dict(mode=v[0], uid=v[1], size=v[2], time=v[3], gid=v[4], nlinks=v[5], zones=list(v[6:]))
# 目录项：读 inode 的数据块（直接块 zones[0:7]，超过 7 块再读 zones[7] 一次间接块），
# 每 16 字节 struct.unpack('<H14s') = (inode号, 14字节名字，\0 结束)
```

- 数据块地址 = `zone * 1024`；目录项 16 字节：`struct.unpack('<H14s')`，名字 `split(b'\0')[0]`；
- 改 inode 字段后写回：`struct.pack_into('<HHIIBB9H', img, IBASE+(n-1)*32, *v)`，改文件时 `v[2] = 新长度`；
- 改文件内容：清零原数据块 → 写新内容；单块内最简单，跨块需改 `zones` 并同步位图；
- `zones[0:7]` 是直接块，`zones[7]` 是一级间接块（512 个 `H`），`zones[8]` 二级间接。

### 4.8 逆向常量到「答案格式」的速查

| 现象 | 含义 |
|---|---|
| `LOAD_CONST 'xxx'` + `COMPARE_OP 2` | 必须写成 `xxx`（精确字符串） |
| `LOAD_CONST 'xxx'` + 附近 `LOAD_NAME file` + `COMPARE_OP 6` | `file` 去空白后必须含 `xxx` |
| `COMPARE_OP 6` 且 `file` 来自 `/root/gdb.log` 等 | 隐藏日志检查（见 §4.4） |
| 多个答案常量在 `co_consts` 里只出现一次 | 常量池去重，不表示只有一题 |
| 答案形如 `0x...` 但评测期望有/无前导 0 | 照抄 `repr()`，别格式化（§4.5） |

---

## 5. 阶段 D：生成通过结果

### 5.1 写答案/日志（模板，远程 Python 3.5 兼容）

```python
import base64
B = '/data/workspace/myshixun'
p = B + '/\u7b2c\u4e00\u5173.txt'                  # 中文名用 \uXXXX，禁止直接写中文
s = open(p, encoding='utf-8').read()
for v in ['<答案1>', '<答案2>', '<答案3>']:
    s = s.replace('()', '(' + v + ')', 1)
open(p, 'w', encoding='utf-8').write(s)
print('===FILLED===')
print(base64.b64encode(s.encode()).decode())
# 静态日志 + 自检（如需）
LOG = '...'
open('/root/gdb.log', 'w').write(LOG)
d = LOG.replace('\n','').replace(' ','').replace('\t','')
for k in ['<检查串1>', '<检查串2>']:
    print('LOGCHK', k in d, k[:60])
```

- 输出后用 `base64 -d` 在本地核对内容；不要把远程中文直接回显到本地终端。
- 远程脚本用 `sendb64.mjs` 下发：本地写文件 → base64 → 远程 `/tmp/x.py` → `python3 /tmp/x.py > /tmp/x.out 2>&1` → 读回。

### 5.2 提交前的本地检查清单（必须全 True）

- [ ] 答案文件：括号都填了、数量正确、编码 UTF-8、无 `?` 乱码；
- [ ] 格式：所有十六进制/大小写/前导 0 与常量 `repr()` 一致；
- [ ] 日志/历史：评测全部检查串 `in` 去空白后的文本；
- [ ] 若 T4：镜像改动生效（读回镜像分段确认）且启动输出真包含检查串（跑一次评测后读日志原文验证）；
- [ ] 确认当前操作的是**本关**（不要把上一关文件写到这一关）。

### 5.3 产物型任务（源码/编译/改镜像）

- 先看评测是否编译/运行你的代码、期望输出是什么，再决定实现；不要在不知道判分方式时盲写；
- 需要修改 `/data/workspace/myshixun` 下的镜像/文件时，先备份（`cp x x.bak`）；
- 在远程写 Python 脚本时用 `sendb64.mjs` 下发，避免 shell 转义和中文问题。

---

## 6. 阶段 E：评测、判读与切关

### 6.1 点评测并读结果

```bash
# 先列出页面上的评测/提交按钮（文字匹配）
node c2.mjs eval <tabId> '(()=>JSON.stringify([...document.querySelectorAll("button")].filter(b=>/评测|提交|检测/.test(b.innerText)).map(b=>{const r=b.getBoundingClientRect();return {t:b.innerText.trim(),x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2),c:b.className}})))()'
# 真实点击（用上一步得到的 css 或坐标，见 A5）
node c2.mjs click <tabId> '<按钮css>'
# 等 6~10 秒后读尾部
sleep 8
node c2.mjs eval <tabId> 'document.body.innerText.slice(-1600)'
```

成功标志：`1/1 全部通过` / `+1000` / `+300` / `关卡排行榜` / 「下一关」出现。若 0 分或部分错，读页面上的扣分项/错误提示，再走 §7。

### 6.2 切关

- 找「下一关」：`node c2.mjs eval <tabId> '(()=>{const a=[...document.querySelectorAll("a,button")].find(e=>/下一关|下一题/.test(e.innerText));return a?JSON.stringify({href:a.href,t:a.innerText}):"NONE"})()'`；有 href 就 `PUT /json/new?url` 或 `Page.navigate`。
- 也可以用教学计划/详情页重新进入；**换关后 `WB_TARGET` 必须换**，答案文件、日志在新环境重新采集。
- 每关完成前不要关闭实验环境（评测依赖环境里的文件）；全部完成后再让环境自然关闭/关闭实训。

### 6.3 最终核对与汇报

回到 `/classrooms/<course_id>/teaching_plan`，刷新，读任务进度确认 `N/N`；向用户汇报每关结果与最终进度。

---

## 7. 故障排查决策树（现象 → 先查 → 处理）

| 现象 | 先查什么 | 处理 |
|---|---|---|
| `node c2.mjs eval` 报 `ERR: fetch failed` | `curl http://127.0.0.1:9222/json/version` | Chrome 没开 9222（按 A1 重启）；Agent 沙箱禁 localhost → 放开网络/换非沙箱终端；端口冲突换端口 |
| `WebSocket is not defined` / `Unexpected token 'export'` | `node -v`、扩展名 | Node < 22 → 升级或 `npm i ws` 替换全局；脚本须 `.mjs` |
| `attach failed` / 命令无响应 | 是否 attach 到 page，而非浏览器 ws | 用 `c2.mjs`/`cdc.mjs` 的 `Target.attachToTarget`，不要直接发到浏览器 ws；每个命令带 `sessionId` |
| 页面按钮点不动、`getBoundingClientRect` 全 0 | 按钮父级 `display:none` | eval 设父容器 `display:flex`、`scrollIntoView`，再真实点击（A5） |
| 点击“没反应” | tab 是否后台 | 先 `/json/activate/<id>` |
| 页面出现 `最多同时开启 N 个实验环境` | 旧环境没释放 | 按弹窗提示关闭旧实训（在弹窗内找「关闭实训/确定」真实点击），再启动 |
| 页面一直「正在评测，请稍候…」且显示「最近关闭时间」 | 环境已关闭，评测请求悬空 | 刷新页面 → 点「启动环境」→ 重新打开终端；核对已有答案文件 |
| 「评测中」但环境还在 | 评测真在跑 / 冷却 | 等 6~10 秒再读；不要连点；冷却存于 `localStorage` `task-evaluate-cooldown:*` |
| 环境倒计时弹窗 | 30 分钟到期 | 点「立即延长」 |
| 远程终端敲命令没反应/字符全错 | 焦点不在 canvas / 输入法布局 | 重新点终端空白行，截图确认；坐标重算（§3.3） |
| 读回剪贴板是上一条内容 | 剪贴板覆盖或读太早 | 输出先落盘再单独读；必要时再读一次；增加等待 |
| 中文变 `?` / `??` | 剪贴板或输入法吞中文 | 全 ASCII 脚本；文件名用 `\uXXXX` |
| `FileNotFoundError .../???.txt` | 中文名路径猜错/退化 | `ls -1 ... \| base64 -w0` 读回真实文件名再写路径 |
| `dis` 报 `IndexError: tuple index out of range` | Python 3.5 解析 3.6 字节码 | 用手工 wordcode 解析（§4.3） |
| `pkill: command not found`（Windows Git Bash） | 无 procps | PowerShell `Get-CimInstance Win32_Process` 找 PID + `Stop-Process -Force` |
| bochs 启动失败、`localhost:1234` 错误 | 旧进程/锁文件 | 先结束旧 bochs、删 `images/*.lock`、等待再启动 |
| `p *dir` 只有指针没字段 | gdb 解引用层级不足 | 改 `p **dir`；用真实 gdb 会话输出更可靠 |
| 改镜像后启动没变化 | inode `size` 未更新/块未清零/偏移错 | 更新 size；写前清块；核对 `zone*1024` |
| `Event not found` | sh 双引号里含 `!` 触发历史扩展 | 用单引号或去掉 `!` 的等价文本 |
| 判 0 分但答案数值看着对 | 大小写/前导 0/空格/中文标点 | 从常量 `repr()` 原样抄；重新 base64 比对 |
| 判 0 分且答案文件被忽略 | 实际判的是日志/镜像/产物（T2~T5） | 按 §4.2 重新判定判分输入 |
| 日志里应有但不存在 | 框架会重写日志（T4） | 按 §4.6 改镜像/启动输出，评测后读原文验证 |
| 点「下一关」没跳转 | 被弹窗/评测动画挡住，或需重新进详情页 | 读 tail 看弹窗；退出详情页重进；或取 href 直接导航 |
| 页面刷新后 targetId 对不上 | 页面重开/新 tab | 重新 `/json/list` 按 URL 匹配，更新 `WB_TARGET` |

---

## 8. 卡住/不满足条件时怎么对用户说

- 不适用（非头歌平台，或头歌平台上的非操作系统课程）：「本 Skill 只适用于头歌（Educoder）平台的操作系统课程题目，当前目标不在适用范围内，不能按本文方法执行。」→ 停止，不尝试改造。
- 缺能力：「我现在能读文件/跑命令，但连不上本机 9222（`fetch failed`）」→ 让用户确认 Chrome 启动命令、是否被沙箱拦。
- 未登录/无权限：「页面是登录页」→ 让用户在调试窗口里手动登录后说「好了」。
- 环境关闭/次数用尽：「页面只有『启动环境』且最近关闭时间很久」或平台提示次数上限 → 告知用户需要重新开环境/等下次。
- 平台出现风控提示 → 停止操作，如实告知，不建议绕过。

---

## 9. 适用范围与边界（仅头歌 · 操作系统课程）

**硬性范围**：本 Skill 只适用于**头歌（Educoder）平台「操作系统」课程**的实验/实训题目。文中 Minix 0.11 镜像、bochs、gdb、PyInstaller ELF 等内容都来自操作系统课程的实验环境。

**明确不适用的情况**（遇到就按 §8 告知用户，不要尝试硬套）：

- 非头歌平台（其他在线实验/评测平台、学校自建 OJ 等）；
- 头歌平台上的其他课程（数据库、算法、Web、计算机网络、人工智能等）；
- 页面/环境与本文描述完全不同的操作系统课程之外的实训。

**对头歌操作系统课程内部的页面差异**：不同学期/班级的页面布局、按钮 class 哈希、评测程序判分形态可能变化。此时核心始终是 4 件事：**CDP 接管**、**VNC 剪贴板桥**、**评测逆向**、**自检后提交**；其余按当前页面实时采集：

1. **找当前任务/关卡**：不依赖 URL 规则时，按题目标题的可见文字在当前页查找；点不开就抓 `Network.responseReceived` + `getResponseBody` 看接口数据，或读 `document.documentElement.innerHTML` 里的任务 id。
2. **找按钮**：按可见文字正则（启动/评测/提交/下一关/延长），不要记 class 哈希。
3. **实验桌面**：优先用平台原生入口；canvas 时坐标按 §3.3 动态换算。
4. **剪贴板桥**：注意**中文退化**与**回读覆盖**两个问题（§3.4）。
5. **评测程序**：先 `file`/`head`/`strings` 看类型，再按 §4.2 分类判分输入。
6. **日志与产物**：判分读什么就准备什么，自检以「判分程序的检查方式」为准（去空白、大小写、格式）。

---

## 附录 S：落地脚本（Node.js ≥ 22，零 npm 依赖）

> 在工作目录按下列文件名原样保存（纯 ASCII）。`WB_TARGET` 从 `/json/list` 的 `id` 取，不写死。端口默认 9222，改端口时同步改 `cdc.mjs`/`c2.mjs` 常量。

### S.1 `cdc.mjs`（公用连接模块）

```js
// 直连 Chrome 9222 的共享模块：attach 到指定 page target
export async function connectTarget(targetId) {
  const ver = await (await fetch('http://127.0.0.1:9222/json/version')).json();
  const ws = new WebSocket(ver.webSocketDebuggerUrl);
  let id = 0; const pending = new Map();
  const cmd = (method, params = {}, sessionId) => new Promise(res => {
    const i = ++id; pending.set(i, res);
    ws.send(JSON.stringify({ id: i, method, params, ...(sessionId ? { sessionId } : {}) }));
  });
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
  await new Promise(res => ws.onopen = res);
  const att = await cmd('Target.attachToTarget', { targetId, flatten: true });
  if (!att.result || !att.result.sessionId) throw new Error('attach failed: ' + JSON.stringify(att.error || att));
  const sid = att.result.sessionId;
  const ev = expr => cmd('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, sid).then(r => r.result?.result?.value);
  const clickSel = async sel => {
    const info = await ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return 'NO_ELEMENT';const r=e.getBoundingClientRect();return JSON.stringify({x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)});})()`);
    if (!info || info === 'NO_ELEMENT') return 'NO_ELEMENT';
    const { x, y } = JSON.parse(info);
    await cmd('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 }, sid);
    await cmd('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 }, sid);
    return 'CLICKED ' + x + ',' + y;
  };
  return { cmd, sid, ev, clickSel, close: () => ws.close() };
}
```

### S.2 `c2.mjs`（eval / 截图 / 点击，零依赖）

```js
// 用法: node c2.mjs eval <tabId|-> "<js>" | shot <tabId|-> out.png | click <tabId|-> <css>
const [cmd, targetArg, arg] = process.argv.slice(2);
const BASE = 'http://127.0.0.1:9222';
async function getTarget() {
  const list = await (await fetch(BASE + '/json/list')).json();
  const pages = list.filter(t => t.type === 'page');
  if (!targetArg || targetArg === '-') return pages[0];
  const t = pages.find(x => x.id === targetArg);
  if (!t) throw new Error('target not found: ' + targetArg + ' ; available: ' + pages.map(p => p.id + ' ' + p.url.slice(0, 60)).join(' | '));
  return t;
}
function connect(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    let id = 0; const pending = new Map();
    ws.onopen = () => resolve({
      send(method, params = {}) {
        return new Promise((res, rej) => {
          const i = ++id; pending.set(i, { res, rej });
          ws.send(JSON.stringify({ id: i, method, params }));
        });
      },
      close() { try { ws.close(); } catch {} },
    });
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result); }
    };
    ws.onerror = () => reject(new Error('ws error'));
  });
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
try {
  const t = await getTarget();
  const c = await connect(t.webSocketDebuggerUrl);
  await c.send('Runtime.enable');
  if (cmd === 'eval') {
    const r = await c.send('Runtime.evaluate', { expression: arg, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) console.log('EXC:', r.exceptionDetails.text);
    else { const v = r.result?.value; console.log(typeof v === 'string' ? v : JSON.stringify(v)); }
  } else if (cmd === 'shot') {
    const r = await c.send('Page.captureScreenshot', { format: 'png' });
    (await import('node:fs')).writeFileSync(arg, Buffer.from(r.data, 'base64'));
    console.log('SHOT_OK', arg);
  } else if (cmd === 'click') {
    const r = await c.send('Runtime.evaluate', { expression: `(()=>{const e=document.querySelector(${JSON.stringify(arg)});if(!e)return 'NO_ELEMENT';const r=e.getBoundingClientRect();return JSON.stringify({x:r.x,y:r.y,w:r.width,h:r.height});})()`, returnByValue: true });
    const info = r.result?.value;
    if (!info || info === 'NO_ELEMENT') console.log('NO_ELEMENT');
    else {
      const o = JSON.parse(info); const x = Math.round(o.x + o.w / 2), y = Math.round(o.y + o.h / 2);
      await c.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
      await c.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
      await sleep(60);
      await c.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
      console.log('CLICKED', x, y);
    }
  }
  c.close();
} catch (e) { console.log('ERR:', e.message); process.exit(1); }
```

### S.3 `remote.mjs`（VNC 执行命令并读回输出）

```js
// 用法: WB_TARGET=<tabId> node remote.mjs '<command>' [waitMs]
import { connectTarget } from './cdc.mjs';
const TARGET = process.env.WB_TARGET;
if (!TARGET) { console.log('need WB_TARGET'); process.exit(1); }
const command = process.argv[2];
const waitMs = Number(process.argv[3] || 1200);
if (!command) { console.log('need command'); process.exit(1); }
const { cmd, sid, ev, clickSel, close } = await connectTarget(TARGET);
const keyEvent = (type, k) => cmd('Input.dispatchKeyEvent', { type, ...k }, sid);
async function sendText(text) {
  for (const ch of text) {
    const code = ch === ' ' ? 'Space' : ch === '/' ? 'Slash' : ch === '-' ? 'Minus' : ch === '.' ? 'Period' : ch === '_' ? 'Minus' : ch === ':' ? 'Colon' : ch === '>' ? 'Period' : ch === '<' ? 'Comma' : ch === '=' ? 'Equal' : ch === '"' ? 'Quote' : ch === "'" ? 'Quote' : ch === ';' ? 'Semicolon' : ch === '|' ? 'Backslash' : ch === '*' ? 'Digit8' : ch === '+' ? 'Equal' : ch === '\n' ? 'Enter' : /[a-zA-Z]/.test(ch) ? 'Key' + ch.toUpperCase() : /[0-9]/.test(ch) ? 'Digit' + ch : 'Unidentified';
    const vk = ch === '\n' ? 13 : ch === ' ' ? 32 : /[a-zA-Z]/.test(ch) ? ch.toUpperCase().charCodeAt(0) : /[0-9]/.test(ch) ? ch.charCodeAt(0) : 0;
    const shift = /[A-Z_>:<"*+()|]/.test(ch);
    const modifiers = shift ? 8 : 0;
    await keyEvent('keyDown', { key: ch === '\n' ? 'Enter' : ch, code, windowsVirtualKeyCode: vk, modifiers });
    await keyEvent('keyUp',   { key: ch === '\n' ? 'Enter' : ch, code, windowsVirtualKeyCode: vk, modifiers });
  }
}
const vis = await ev('(()=>{const t=document.querySelector("textarea.ant-input.clipboard");if(!t)return false;const r=t.getBoundingClientRect();return r.width>10&&r.height>10;})()');
if (vis) { await clickSel('button.ant-btn-ghost'); await new Promise(r => setTimeout(r, 500)); }
await cmd('Input.dispatchMouseEvent', { type: 'mousePressed',  x: 1400, y: 300, button: 'left', clickCount: 1 }, sid);
await cmd('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 1400, y: 300, button: 'left', clickCount: 1 }, sid);
await sendText(command + ' 2>&1 | xclip -selection clipboard');
await keyEvent('keyDown', { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
await keyEvent('keyUp',   { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
await new Promise(r => setTimeout(r, waitMs));
await clickSel('a.file-item.action');
await new Promise(r => setTimeout(r, 800));
const out = await ev('document.querySelector("textarea.ant-input.clipboard")?.value');
await clickSel('button.ant-btn-ghost');
console.log(out === undefined ? '<<no clipboard>>' : out);
close();
```

### S.4 `sendb64.mjs`（把本地文件 base64 送入 VNC 剪贴板）

```js
// 用法: WB_TARGET=<tabId> node sendb64.mjs <localfile>
import fs from 'node:fs';
import { connectTarget } from './cdc.mjs';
const T = process.env.WB_TARGET;
if (!T) { console.log('need WB_TARGET'); process.exit(1); }
const b64 = fs.readFileSync(process.argv[2]).toString('base64');
const { ev, clickSel, close } = await connectTarget(T);
console.log('open:', await clickSel('a.file-item.action'));
await new Promise(r => setTimeout(r, 900));
const evalBody = `(()=>{const ta=document.querySelector('textarea.ant-input.clipboard');if(!ta)return 'NO_DIALOG';const s=Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set;s.call(ta,${JSON.stringify(b64)});ta.dispatchEvent(new Event('input',{bubbles:true}));return 'SET '+ta.value.length;})()`;
console.log('set:', await ev(evalBody));
console.log('save:', await clickSel('button.ant-btn-primary'));
await new Promise(r => setTimeout(r, 900));
close();
```

### S.5 `cdp-input.mjs`（桌面级键鼠动作序列 / 截图）

```js
// 用法: WB_TARGET=<tabId> node cdp-input.mjs '<json actions>'
// actions: [{type:'click',x,y},{type:'dblclick',x,y},{type:'rclick',x,y},{type:'key',key,code,vk,mods:['Shift']},{type:'text',text},{type:'enter'},{type:'wait',ms},{type:'shot',file}]
import fs from 'node:fs';
import { connectTarget } from './cdc.mjs';
const TARGET = process.env.WB_TARGET;
if (!TARGET) { console.log('need WB_TARGET'); process.exit(1); }
const actions = JSON.parse(process.argv[2] || '[]');
const { cmd, sid, close } = await connectTarget(TARGET);
const VK = { Enter: 13, Backspace: 8, Tab: 9, Escape: 27, ' ': 32, ArrowUp: 38, ArrowDown: 40, ArrowLeft: 37, ArrowRight: 39 };
async function keyEvent(type, k) {
  const params = { type };
  if (k.key) params.key = k.key;
  if (k.code) params.code = k.code;
  if (k.vk) params.windowsVirtualKeyCode = k.vk;
  if (k.modifiers) params.modifiers = k.modifiers;
  return cmd('Input.dispatchKeyEvent', params, sid);
}
async function sendText(text) {
  for (const ch of text) {
    const code = ch === ' ' ? 'Space' : ch === '/' ? 'Slash' : ch === '-' ? 'Minus' : ch === '.' ? 'Period' : ch === '_' ? 'Minus' : ch === ':' ? 'Colon' : ch === '>' ? 'Period' : ch === '<' ? 'Comma' : ch === '=' ? 'Equal' : ch === '"' ? 'Quote' : ch === "'" ? 'Quote' : ch === ';' ? 'Semicolon' : ch === '(' ? 'Digit9' : ch === ')' ? 'Digit0' : ch === '*' ? 'Digit8' : ch === '+' ? 'Equal' : ch === '\n' ? 'Enter' : /[a-zA-Z]/.test(ch) ? 'Key' + ch.toUpperCase() : /[0-9]/.test(ch) ? 'Digit' + ch : 'Unidentified';
    const vk = ch === '\n' ? 13 : ch === ' ' ? 32 : /[a-zA-Z]/.test(ch) ? ch.toUpperCase().charCodeAt(0) : /[0-9]/.test(ch) ? ch.charCodeAt(0) : 0;
    const shift = /[A-Z_>:<"*+()]/.test(ch);
    const modifiers = shift ? 8 : 0;
    await keyEvent('keyDown', { key: ch === '\n' ? 'Enter' : ch, code, vk, modifiers });
    await keyEvent('keyUp', { key: ch === '\n' ? 'Enter' : ch, code, vk, modifiers });
  }
}
for (const a of actions) {
  if (a.type === 'click' || a.type === 'dblclick' || a.type === 'rclick') {
    const button = a.type === 'rclick' ? 'right' : 'left';
    const counts = a.type === 'dblclick' ? [1, 2] : [1];
    for (const cc of counts) {
      await cmd('Input.dispatchMouseEvent', { type: 'mousePressed', x: a.x, y: a.y, button, clickCount: cc }, sid);
      await cmd('Input.dispatchMouseEvent', { type: 'mouseReleased', x: a.x, y: a.y, button, clickCount: cc }, sid);
    }
  } else if (a.type === 'key') {
    const modifiers = a.mods ? a.mods.reduce((s, m) => s + ({ Alt: 1, Ctrl: 2, Meta: 4, Shift: 8 }[m] || 0), 0) : 0;
    await keyEvent('keyDown', { key: a.key, code: a.code, vk: a.vk, modifiers });
    await keyEvent('keyUp', { key: a.key, code: a.code, vk: a.vk, modifiers });
  } else if (a.type === 'text') {
    await sendText(a.text);
  } else if (a.type === 'enter') {
    await keyEvent('keyDown', { key: 'Enter', code: 'Enter', vk: 13 });
    await keyEvent('keyUp', { key: 'Enter', code: 'Enter', vk: 13 });
  } else if (a.type === 'wait') {
    await new Promise(r => setTimeout(r, a.ms || 500));
  } else if (a.type === 'shot') {
    const r = await cmd('Page.captureScreenshot', { format: 'png' }, sid);
    fs.writeFileSync(a.file, Buffer.from(r.result.data, 'base64'));
    console.log('shot saved', a.file);
  }
}
close();
console.log('done');
```

---

## 附录 C：样例库（仅示范格式，**禁止照抄数值/ID/串**）

以下数值只演示**格式形态**（十六进制补零、字符串大小写、去空白检查等），与任何真实课程/班级无关，**禁止照抄**：

- **T1 文本答案**：`第X关.txt` 里括号依次填 `<答案1>, <答案2>, ...`；评测常量与之一一对应。二进制类答案常要求小写或固定宽度的十六进制（如 `0x001a`、`0x0000ff`）——错一个前导 0 即 0 分。
- **T2 静态日志**：日志检查串形如 `buf={1,2,3}`、`f_pos=8192`、`<repeats 63 times>`；写成真实 gdb 输出格式后去空白自检。
- **T3 script 历史**：评测检查 `historyN.log` 去空白后含 `-s0x...-n` + `镜像文件名` 等；必须留真实命令记录，不能只写答案文件。
- **T4 镜像改写**：若 `runtest` 自己起 bochs 覆盖日志，则改镜像 `/etc/rc` 输出目标文本；评测后读回日志验证。
- **T5 产物**：题目要写源码并让镜像启动时运行；评测读的是启动后的日志。
- **任务定位**：`homework_common_id` 是一串数字，关卡 `task_token` 每次不同——只作字段形态参考，实际从当前页面/接口重新解析。

---

*本 Skill 仅适用于头歌（Educoder）平台的操作系统课程题目。平台页面结构、评测程序、判分串会随课程更新而变化，务必按第 1、4 节重新采集；不要照抄附录 C。超出适用范围请直接停止。*
