# 架构说明

## 一句话

**一份书单数据 + 一个静态页面生成器 + 一个本地 HTTP 服务 + 一个公开的 GitHub Pages 部署。**

## 数据流

```text
books.json + books/（可含 EPUB）+ covers/ + styles.css
        │
        ├── scripts/convert.js（本地可选 / Actions 默认）
        │       └──> books/*.azw3 + conversion.json
        │
        ├── build.js ──> index.html / basic.html
        │
        ├── server.js ──> 局域网 Kindle 浏览器
        │
        └── GitHub Actions ──> GitHub Pages（公开静态站）
```

## 组件

### `build.js`

- 读取 `books.json`、`styles.css`。
- 校验每本书的文件存在、扩展名是 AZW3/MOBI/PDF/TXT。
- 生成两个文件：
  - `index.html`：带封面的列表
  - `basic.html`：纯文字兜底页
- 输出目录由 `LIBRARY_DIR` 决定：
  - 不设置：项目根目录（公开空书库）
  - 设置：外部私密书库目录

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
- `LIBRARY_DIR` 可把服务根目录指向私密书库。

### 数据文件

- `books.json`：页面展示用的最小字段：`title`、`author`、`file`、`cover`。
- `manifest.json`（仅私密书库）：来源、格式、大小、备注、原文件名，方便回溯。
- `conversion.json`（私密库/CI 缓存）：记录源文件 SHA1 -> AZW3，避免重复转换；不提交到公开仓库。
- `books/`：源文件或成品；文件名必须和 `books.json` 的 `file` 一致。
- `covers/`：封面，文件名必须和 `books.json` 的 `cover` 一致。

## 为什么不用数据库

- 书量小，JSON 足够。
- 静态构建、零运行时依赖，AI 维护成本低。
- 私密书库不进公开仓库，JSON 也方便本地备份。

## 转换放在哪：本地可选，云端默认

现在采用**双通道**：

- **本地**：只负责重命名、整理、去重；`pnpm convert` 是可选口子，不强制。
- **GitHub Actions**：`pages.yml` / `ci.yml` 在构建前检查 EPUB/MOBI/AZW，安装 Calibre 并转换。
- **避免重复**：
  - `books/<output>` 已存在时跳过；
  - `conversion.json` 记录源文件 SHA1，源文件没变就跳过；
  - Actions 用 `actions/cache` 缓存 `books/*.azw3` + `conversion.json`，新书只转新增/变化的。

流程：

```text
books.json + books/（含 EPUB）
  → pnpm convert（本地或 Actions）
  → books/*.azw3
  → pnpm build
  → index.html / basic.html
```

注意：

- 云端转换的前提是**书在仓库里**。当前公开仓库是空书库；个人版权书应放在 private repo/private 工作流，不要放 public 仓库。
- 公开仓库没有 EPUB 时，Actions 不安装 Calibre，部署仍然很轻。
- Calibre 安装/转换慢，所以只在检测到 EPUB/MOBI/AZW 时执行。
- 本地 `pnpm build` 会跳过未转换条目并显示“待转换”；云端转换后页面才完整。

## 公开站与私密站

| | 公开站 | 私密站 |
|---|---|---|
| 位置 | GitHub Pages | 本地 Node 服务 |
| 数据 | `books.json`（空/公版） | `LIBRARY_DIR` |
| 访问 | 互联网 | 同一 Wi-Fi |
| 版权 | 只能公版/授权 | 个人使用 |
| 部署 | GitHub Actions | `pnpm start` |

## Kindle 兼容性决策

- 不用 JS：老浏览器不支持现代框架，且页面不需要交互。
- 用表格布局：比 Flex/Grid 在老 WebKit 上稳定。
- 封面小图：减少内存和加载时间。
- 中文显示 + ASCII 下载 fallback：兼顾可读性和下载兼容性。
- 不支持 EPUB 直列：Kindle 原生不读 EPUB，必须在导入时转 AZW3。
- 不做自动刷新/弹窗：避免打断阅读和误触。

## 可扩展点

- 分页/搜索：书多时在 `build.js` 生成多页，或在 `server.js` 做查询。
- 分类/标签：在 `books.json` 增加 `tags`，页面加筛选。
- 私有远程访问：VPS + token 或 Cloudflare Access；不要直接公开 GitHub Pages。
- 公版书演示：单独目录/工作流，避免和私密库混在一起。
