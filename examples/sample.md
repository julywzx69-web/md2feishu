# 每日播报 · 2026-07-12

早上好，老板。今天的**重点**如下：

## TL;DR

- 三个表全部解析通过 ✅
- API token 缓存逻辑就绪（`getToken` 走 lazy + TTL）
- 还差 _真机联调_

> 注意：表格里如果出现 `|` 这种竖线，需要手动转义成 `\|`，否则会被切列。

## 性能数据

| 指标 | 今日 | 昨日 | 环比 |
| --- | ---: | ---: | ---: |
| 新增用户 | 1,240 | 980 | **+26%** |
| 收入 | $5.2k | $4.8k | *+8%* |
| 报错率 | 0.12% | 0.31% | ~~-0.19pp~~ |

## 代码片段

```ts
// src/api.ts
export async function getToken() {
  if (cached && !expired) return cached;
  const r = await fetch(tokenURL, { ... });
  return r.tenant_access_token;
}
```

## 引用 & 链接

详见 [飞书开放平台](https://open.feishu.cn/document/server-docs/im-v1/message/create)。
bug 单见 [ISSUE-1234](https://example.com/issues/1234)。

---

就这样，`~摸鱼时间~` ~不对~ 是摸鱼时间。