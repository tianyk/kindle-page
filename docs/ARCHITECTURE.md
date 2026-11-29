# 架构说明

## 一句话

**一份书单数据 + 一个静态页面生成器 + 一个本地 HTTP 服务 + 一个公开的 GitHub Pages 部署。**

## 数据流

```text
books.json + books/（可含 EPUB/AZW3/PDF）+ covers/ + styles.css
        │
        ├── scripts/convert.js（本地可选 / Actions 默认）
        │       └──> books/*.mobi + conversion.json
        │
        ├── build.js ──> index.html / tag-*.html / basic.html
        │
        ├── server.js ──> 局域网 Kindle 浏览器
        │
        └── GitHub Actions ──> GitHub Pages（公开静态站）
```

## 组件

### `build.js`

- 读取 `books.json`、`styles.css`。
- 校验每本书的源文件存在，扩展名属于 EPUB/MOBI/AZW/AZW3/PDF/TXT。
- 只渲染已经存在的最终文件；源文件未转换时跳过并显示“待转换”。
- 按书名拼音排序（`Intl.Collator("zh-Hans-CN")`）。
- 生成：
  - `index.html`：全部图书
  - `tag-*.html`：按标签预生成的静态分类页
  - `basic.html`：纯文字兜底页
- 输出到项目根目录。
- 过滤不使用 JS，靠静态链接，保证老 Kindle 浏览器可用。

### `styles.css`

- 只使用老 Kindle 浏览器能理解的基础 CSS。
- 构建时内联进 `index.html`，减少请求。
- 不依赖 JS、Flex/Grid、外部字体。
- 封面显示 80×120，源图建议 160×240 JPEG。

### `server.js`

- 本地 Node HTTP 服务，默认 `0.0.0.0:8000`。
- 支持 GET/HEAD。
- `/` → `index.html`
- `/basic.html` → 纯文字版
- `/covers/*` → JPEG
- `/books/*` → 下载，带 `Content-Disposition`
- `/health` → `ok`
- 路径做了目录穿越保护。
- 服务根目录固定为项目根目录。

### 数据文件

- `books.json`：页面展示用的最小字段：`title`、`author`、`file`、`cover`、`tags`。
- `conversion.json`（本地/CI 缓存）：记录源文件 SHA1 -> MOBI，避免重复转换；被 `.gitignore` 忽略。
- `books/`：源文件或成品；文件名必须和 `books.json` 的 `file` 一致。
- `covers/`：封面，文件名必须和 `books.json` 的 `cover` 一致。

## 为什么不用数据库

- 书量小，JSON 足够。
- 静态构建、零运行时依赖，AI 维护成本低。
- 书库直接随仓库管理，便于备份和版本回滚。

## 转换放在哪：本地可选，云端默认

现在采用**双通道**：

- **本地**：只负责重命名、整理、去重；`pnpm convert` 是可选口子，不强制。
- **GitHub Actions**：`pages.yml` / `ci.yml` 在构建前检查 EPUB/AZW/AZW3/PDF，安装 Calibre 并转换。
- **避免重复**：
  - `books/<output>` 已存在时跳过；
  - `conversion.json` 记录源文件 SHA1，源文件没变就跳过；
  - Actions 用 `actions/cache` 缓存 `books/*.mobi` + `conversion.json`，新书只转新增/变化的。

流程：

```text
books.json + books/（含 EPUB/AZW3/PDF）
  → pnpm convert（本地或 Actions）
  → books/*.mobi
  → pnpm build
  → index.html / tag-*.html / basic.html
```

注意：

- 云端转换的前提是**书在仓库里**；push 到 public 仓库前确认公开分发权。
- 没有可转换源文件时，Actions 不安装 Calibre，部署仍然很轻。
- Calibre 安装/转换慢，所以只在检测到 EPUB/AZW/AZW3/PDF 时执行。
- 本地 `pnpm build` 会跳过未转换条目并显示“待转换”；云端转换后页面才完整。

## 运行形态

| | 本地 | GitHub Pages |
|---|---|---|
| 服务 | `pnpm start` | 静态托管 |
| 数据 | 仓库内 `books.json` + `books/` | 同左 |
| 访问 | 同一 Wi-Fi | 互联网（公开） |
| 转换 | 可选 `pnpm convert` | Actions 自动转换 |
| 版权 | 本机使用 | 只能公版/授权 |

## Kindle 兼容性决策

- 不用 JS：老浏览器不支持现代框架，且页面不需要交互。
- 用表格布局：比 Flex/Grid 在老 WebKit 上稳定。
- 封面小图：减少内存和加载时间。
- 中文显示 + ASCII 下载 fallback：兼顾可读性和下载兼容性。
- 不支持 EPUB 直列：Kindle 原生不读 EPUB，必须在导入时转 MOBI。
- 最终只列 MOBI/TXT：Kindle 浏览器只接受 `.azw`、`.prc`、`.mobi`、`.txt`，AZW3/PDF 会被拒绝（固件 5.16.4+ 尤其严格）。
- 不做自动刷新/弹窗：避免打断阅读和误触。

## 可扩展点

- 分页/搜索：书多时在 `build.js` 生成多页，或在 `server.js` 做查询。
- 分类/标签：在 `books.json` 增加 `tags`，页面加筛选。
- 私有远程访问：VPS + token 或 Cloudflare Access；不要直接公开 GitHub Pages。
- 公版书演示：单独目录/工作流，避免和私密库混在一起。
