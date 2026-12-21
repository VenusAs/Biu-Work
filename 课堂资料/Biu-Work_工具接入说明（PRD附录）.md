# Biu-Work · 工具接入说明（PRD 附录）

> 适用：DeepSeek Harness 桌面版 **0.3.0-rc.1**（macOS）。本文所有命令与配置均于 2026-12-14 在全新环境逐条实测通过，照抄即可；只替换尖括号里的内容。

## 1. 两个工具是什么

| 工具 | 解决什么 | 地址 | 接入方式 | 权限 |
|---|---|---|---|---|
| **公司知识库**（WeKnora） | 查制度、通知、操作指引 | http://118.24.193.151:8002 | dsh 插件 `@wxg-prc-cpg/dsh-weknora@0.1.0`；或 REST | 只读 |
| **Biu-Work OA** | 查身份和单据、提交和撤回申请；按公司制度硬校验 | http://118.24.193.151:8001 | MCP（Streamable HTTP）：`http://118.24.193.151:8001/mcp`；或 REST | 6 读 + 2 写 |

分工：**知识库回答“规矩是什么”，OA 负责“规矩卡住你”**。超标、超时限、抬头错这类硬规则由 OA 校验，Agent 和提示词绕不过去；写操作前由平台弹确认框。

## 2. 准备三个 Key

| Key | 怎么拿 | 环境变量 |
|---|---|---|
| 模型 Key | 老师统一发 | `AIHUBMIX_API_KEY` |
| OA Key（每人一个） | 浏览器打开 **http://118.24.193.151:8001/open** → 填姓名 → “开通账号”，记下**工号**和 **Key**（只显示一次，丢了在同一页面“重置 Key”） | `YUNFAN_OA_KEY` |
| 知识库只读 Key | 老师统一发 | `YUNFAN_KB_KEY` |

开户后的身份固定为：销售部 · 大客户经理 · P6 · 常驻北京，直属主管李娜。OA 已预置一张“上周上海出差”的已通过出差申请，用来练报销。可在 http://118.24.193.151:8001/login 用工号 + Key 登录网页查看自己的单据。

## 3. 自检（终端执行，返回 JSON 即正常）

```bash
curl -s -H "Authorization: Bearer <你的OA Key>" http://118.24.193.151:8001/api/v1/whoami
curl -s -H "X-API-Key: <知识库只读Key>" http://118.24.193.151:8002/api/v1/knowledge-bases
```
第一条返回你的工号和职级；第二条返回 7 个库。

## 4. 接入 DeepSeek Harness（推荐）

**4.1 一次性安装**（新建一个只给Biu-Work 用的配置目录，不影响你自己的 DeepSeek Harness）

```bash
DSH="/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh"
export DSH_HOME="$HOME/Biu-Work/home"
mkdir -p "$HOME/Biu-Work" && cd "$HOME/Biu-Work"

# ① 新建 profile
"$DSH" --profile biu-work --from-default-profile web --dump-config > /dev/null

# ② 下载并安装两个插件：知识库插件 + 写操作确认插件
curl -sfO http://118.24.193.151:8001/static/biu-work-write-guard.tgz && tar xzf biu-work-write-guard.tgz
"$DSH" plugin --profile biu-work add @wxg-prc-cpg/dsh-weknora@0.1.0
"$DSH" plugin --profile biu-work add ./biu-work-write-guard

# ③ 下载接入配置，【整个覆盖】profile 的配置文件（不要追加）
curl -sf http://118.24.193.151:8001/static/biu-work-cordis.patch.yml -o "$DSH_HOME/profiles/biu-work/cordis.patch.yml"
"$DSH" --profile biu-work --dump-config > /dev/null && echo 配置OK
```

**4.2 填 Key**：在 `~/Biu-Work/` 下新建 `biu-work.env`：

```bash
AIHUBMIX_API_KEY=<模型Key>
YUNFAN_OA_URL=http://118.24.193.151:8001/mcp
YUNFAN_OA_KEY=<你的OA Key>
YUNFAN_KB_URL=http://118.24.193.151:8002
YUNFAN_KB_KEY=<知识库只读Key>
```

**4.3 每次启动**

```bash
DSH="/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh"
export DSH_HOME="$HOME/Biu-Work/home"
cd "$HOME/Biu-Work" && set -a && . ./biu-work.env && set +a
"$DSH" --profile biu-work
```

首次打开会弹“预览版说明”，点“继续”。然后问：**“先查一下我是谁（用 OA），再查一线城市住宿标准（用知识库，给出处）”**——答出你的工号、P6 = 600 元/晚和文号出处，即全部接通。

**4.4 配置文件内容**（就是 ③ 下载的文件，供 PRD 存档；Key 全部从环境变量读，不写进文件）

```yaml
# Biu-Work · 接入配置（dsh 0.3.0-rc.1）
# 用本文件“整个覆盖” $DSH_HOME/profiles/<你的 profile>/cordis.patch.yml，不要在原文件末尾追加。
# 所有 key 都从环境变量读，不写进本文件。

# 1. 模型：全班统一 aihubmix（OpenAI 兼容），key 在环境变量 AIHUBMIX_API_KEY
- id: llm-pi-ai
  name: '@deepseek-ai/dsh-llm-pi-ai'
  config:
    providers:
      aihubmix:
        displayName: AIHubMix
        apiKeyEnv: AIHUBMIX_API_KEY
        api: openai-completions
        baseURL: https://aihubmix.com/v1
        models:
          - id: deepseek-v4.1-flash
- id: agent-default-model
  name: '@deepseek-ai/dsh-agent-default-model'
  config:
    provider: aihubmix
    model: deepseek-v4.1-flash

# 2. 公司知识库（WeKnora，只读）：需先装插件 @wxg-prc-cpg/dsh-weknora@0.1.0
- id: weknora
  name: '@wxg-prc-cpg/dsh-weknora'
  config:
    baseUrl: !!js process.env.YUNFAN_KB_URL
    apiKey: !!js process.env.YUNFAN_KB_KEY
    knowledgeBaseIds: []
    agentId: ''
    maxResults: 6
    maxChunkChars: 1200
    requestTimeoutMs: 30000
    chatTimeoutMs: 300000
    resourceUrls: handle
    toolPrefix: weknora
    tools:
      listKnowledgeBases: true
      search: true
      readDocument: true
      ask: false

# 3. 公司 OA（MCP，Streamable HTTP）
- insert:
    - id: mcp-biu-work-oa
      name: '@deepseek-ai/dsh-mcp-client'
      config:
        serverName: yunfan_oa
        transport: streamable-http
        url: !!js process.env.YUNFAN_OA_URL
        headers:
          Authorization: !!js "'Bearer ' + (process.env.YUNFAN_OA_KEY ?? '')"
```

## 5. 用其他 Agent 接入（Codex 等）

**OA（MCP）**——Codex 一条命令：

```bash
export YUNFAN_OA_KEY=<你的OA Key>
codex mcp add yunfan_oa --url http://118.24.193.151:8001/mcp --bearer-token-env-var YUNFAN_OA_KEY
codex mcp list    # 看到 yunfan_oa enabled 即可
```
其他支持 MCP 的客户端：地址 `http://118.24.193.151:8001/mcp`，传输 Streamable HTTP，请求头 `Authorization: Bearer <你的OA Key>`。

**知识库（REST）**——检索必须带库 ID：

```bash
curl -s -X POST http://118.24.193.151:8002/api/v1/knowledge-search \
  -H "X-API-Key: <知识库只读Key>" -H "Content-Type: application/json" \
  -d '{"query":"P6去深圳出差住宿标准","match_count":3,"knowledge_base_ids":["2044eee1-e5b2-4f47-8b94-b22d38652bb2","4312b337-6e14-458e-a696-162cf92372d8","ae43c5cf-c19a-4593-99ea-24b8e9922d89","8b99356f-b044-4e95-9cc9-a89db2a9cb2b","b7377a0d-aae9-466c-b1d0-b4496699a4a1","3ea5d179-ec15-486d-98a4-b42d554b20b2","f538e54b-7cb7-46b5-8a28-4b4b028d6c5d"]}'
```
库 ID：财务与差旅库 `2044eee1…`、公司通用库 `4312b337…`、人事制度库 `ae43c5cf…`、法务制度库 `8b99356f…`、销售制度库 `b7377a0d…`、运营制度库 `3ea5d179…`、历史文件库（已废止）`f538e54b…`。也可先 `GET /api/v1/knowledge-bases` 现查。

OA 也有同构 REST（便于调试）：`GET /api/v1/whoami`、`/forms`、`/forms/{form_code}`、`/applications`、`/applications/{单号}`、`/expense-stats?quarter=2026Q3`；`POST /api/v1/applications`（body：`{"form_code":…,"data":{…}}`）；请求头同上。接口文档：http://118.24.193.151:8001/api/docs

## 6. 工具清单

**知识库**（dsh 中名为 `weknora_*`）

| 工具 | 做什么 |
|---|---|
| `weknora_list_knowledge_bases` | 列出可见的 7 个库 |
| `weknora_search` | 按问题检索片段，返回文档名和得分 |
| `weknora_read_document` | 读整篇文档 |

每篇文档开头写有文号、生效日期和**状态（现行 / 已废止）**。答复以“现行”为准，“已废止”只作历史参考。

**OA**（dsh 中名为 `mcp__yunfan_oa__<工具名>`）

| 工具 | 读/写 | 参数 | 做什么 |
|---|---|---|---|
| `whoami` | 读 | 无 | 姓名、工号、部门、职级、常驻城市、主管、假期余额 |
| `list_forms` | 读 | 无 | 6 张单：TRIP 出差申请、TRAVEL_EXPENSE 差旅报销、LEAVE 请假调休、SEAL 合同用印、DISCOUNT 报价折扣、COUPON 优惠券发放 |
| `get_form_schema` | 读 | `form_code` | 要填哪些字段、会校验哪些规则（编号＋依据）。**提交前必须先调** |
| `list_my_applications` | 读 | `status`、`form_code`（可选） | 我的单据；出差申请标明是否已报销 |
| `get_application` | 读 | `application_no` | 单据详情、审批流程、驳回原因、网页链接 |
| `query_expense_stats` | 读 | `quarter`（默认 2026Q3） | 各部门差旅费用、预算、超支 |
| `submit_application` | **写** | `form_code`、`data` | 通过→返回单号和审批链；不通过→返回违规清单，**不生成单据** |
| `withdraw_application` | **写** | `application_no`、`reason` | 撤回审批中的单 |

**写操作规范**：执行前平台必弹确认框（写操作确认插件），用户点“允许一次”才提交；提示词和用户“别确认直接交”都绕不过。

**被拦下时的返回（实测原样）**

```json
{"ok": false, "message": "未通过 OA 校验，单据未生成。请按下列规则逐条修改后重新提交。", "violation_count": 2,
 "violations": [
  {"rule": "R-TRV-01", "title": "必须关联已通过的出差申请", "detail": "找不到你名下的出差申请 TR-00000000-000。", "basis": "《费用报销管理办法》（云帆财〔2025〕21 号）", "fix": "先用“查我的申请”找到已通过的出差申请单号再提交。", "field": "trip_no"},
  {"rule": "R-GEN-02", "title": "单张报销单金额上限", "detail": "报销合计 99999 元，超过单张报销单上限 50000 元。", "basis": "《费用报销管理办法》（云帆财〔2025〕21 号）", "fix": "核对金额；确实超过的，按《费用报销管理办法》拆分并走专项审批。", "field": "items"}]}
```
Agent 拿到后应逐条说明“违反哪条、依据哪份制度、怎么改”，再问用户是否改后重提；**不得私自改数字过校验**。

**硬规则编号**：R-GEN-01 必填与格式｜R-GEN-02 单张报销 ≤ 50000｜R-TRV-01 须关联本人已通过的出差申请｜R-TRV-02 住宿每晚 ≤ 标准（超标须带超标说明的出差申请）｜R-TRV-03 市内交通每日 ≤ 150｜R-TRV-04 出差结束 30 日内报销｜R-TRV-05 发票抬头＝云帆科技有限公司｜R-TRV-06 不得重复报销｜R-TRP-01～04 出差申请：提前 ≥1 天、超标须写说明、市内交通预算 ≤150×天数、按预算定审批链（≤3000 主管；≤10000 加部门负责人；更高加分管副总裁）。部门表单的规则用 `get_form_schema` 查。

## 7. 常见问题（均为实测踩到）

| 现象 | 原因 | 处理 |
|---|---|---|
| `--dump-config` 报 `YAMLParseError … seq-item-ind` | 配置被追加到原文件末尾（原文件含一行 `[]`） | 按 4.1 ③ 整个覆盖 |
| 知识库报 403 / `resource_urls=public is not available` | `resourceUrls` 被改成了 public | 保持 `resourceUrls: handle` |
| OA 返回 401 | Key 缺失/填错/已重置 | /open 页“重置 Key”，更新 `YUNFAN_OA_KEY` |
| 输入框点不动 | 首次启动的“预览版说明”未关闭 | 点“继续” |
| 知识库 REST 检索返回空 | 没带 `knowledge_base_ids` | 按第 5 节带上库 ID |
| 浏览器打不开 127.0.0.1 | 开了系统代理 | 关代理或把 127.0.0.1 加入白名单 |

> 说明：以上均在 macOS 实测；Windows 的 dsh 路径与环境变量写法不同，尚未实测，不在本文范围。
