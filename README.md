# md2feishu

Markdown → Feishu (Lark) interactive card converter + `im/v1/messages` sender.
零依赖，Node ≥ 18，ESM。

## 三件套

1. **`src/parser.js`** — 块级 Markdown 解析（标题/段落/列表/代码/引用/表格/HR）。
2. **`src/card-builder.js`** — AST → 飞书 card 2.0 JSON（`markdown` 元素 + 显式 `table` 元素）。
3. **`src/api.js`** — `tenant_access_token` 缓存 + `POST /im/v1/messages` 发送。

## 装 & 跑

```bash
# 准备凭据
cp .env.example .env
$EDITOR .env          # 填 FEISHU_APP_ID / FEISHU_APP_SECRET / FEISHU_RECEIVE_ID

# 装本机（可选，让 md2feishu 进 PATH）
npm link

# 干跑：只生成 card JSON
md2feishu examples/sample.md -o card.json

# 真发：把 card 通过 im/v1/messages 推给目标用户/群
set -a; source .env; set +a
md2feishu examples/sample.md --send --title "每日播报"
```

也可以纯 JS 调：

```js
import { parseMarkdown, buildCard, FeishuAPI } from 'md2feishu';

const card = buildCard(parseMarkdown(md), { title: 'Hi' });
await new FeishuAPI({ appId, appSecret }).sendMessage({
  receiveId: 'ou_xxx',
  receiveIdType: 'open_id',
  content: card,
});
```

## CLI 参数

```
md2feishu <file.md>
  -t, --title <text>            卡片标题（顶部 header）
      --template <color>         header 颜色: blue | green | red | yellow | grey | ...
      --page-size <n>            表格 page_size，1-50，默认 10
  -r, --receive <id>            接收者 ID
      --receive-id-type <type>  open_id | union_id | user_id | email | chat_id
      --app-id / --app-secret    也可用 env FEISHU_APP_ID / FEISHU_APP_SECRET
      --base-url <url>           默认 https://open.feishu.cn
      --uuid <key>               幂等 key（最长 50 字符）
  -o, --out-file <path>          写出 card JSON（默认 stdout）
  -s, --send                     真发
  -h, --help
```

## 支持的 Markdown

| 语法 | 转换结果 |
| --- | --- |
| `# ~ ###### 标题` | `<h1>` ~ `<h6>` 包裹的 markdown 元素 |
| 段落 | markdown 元素，换行 → `<br/>` |
| `**bold**` / `__bold__` | `<b>` |
| `*italic*` / `_italic_` | `<i>`（下划线要求词边界） |
| `~~strike~~` | `<s>` |
| `` `code` `` | `<code>` |
| `[text](url)` | `<a href="url">text</a>` |
| `![alt](url)` | `<img src="url" alt="alt"/>` |
| ``` ```fence``` ``` | `<code lang="...">` 块 |
| `- item` / `1. item` | `<ul>` / `<ol>` |
| `> quote` | `<quote>` |
| `---` | `hr` 元素 |
| `\| col \| col \|` | 显式 `table` 元素（带 `overflow_markdown`） |

## 不支持的（已知限制）

- GFM 任务列表 `- [x]` / `- [ ]`（飞书 card 也不支持）
- 嵌套无序/有序列表（会被拍平成单层）
- 表格单元格内的多行内容（多行会被压成一行 `<br/>`）
- HTML 标签直接写在 markdown 里 —— 会被当文本显示，不会被解析

## 目录

```
md2feishu/
├── package.json
├── bin/md2feishu.mjs       # CLI
├── src/
│   ├── parser.js           # 块级解析
│   ├── inline.js           # 行内 token → 飞书 tag
│   ├── card-builder.js     # AST → card 2.0 JSON
│   ├── api.js              # token 缓存 + im/v1/messages
│   └── index.js            # barrel
├── examples/sample.md      # 跑得通的示例
└── .env.example
```

## 备注

- Token TTL 由飞书给 7200s，本地缓存留 60s grace，到期前刷新。
- 表格超过 `page_size` 时，Feishu 客户端会自动折叠并显示 `overflow_markdown`。
- 飞书 card 2.0 schema 见 https://open.feishu.cn/document/uAjLw4CM/ukzMukzMukzM/feishu-cards/card-json-v2-structure