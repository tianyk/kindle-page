# AGENTS.md

本文件是给 AI 维护者的入口。开始修改前，先读本文件，再读 `docs/` 下对应文档。

## 项目是什么

**Kindle Page** 是一个给 Kindle 自带浏览器使用的极简静态书库：

- 页面：纯 HTML/CSS，无 JavaScript、无外部字体/脚本
- 构建：Node.js + pnpm，无第三方依赖
- 本地：`server.js` 通过局域网把书传给 Kindle
- 部署：GitHub Pages（GitHub Actions）
- 书库：直接在仓库根目录，`books.json` + `books/` + `covers/`

## 不可破坏的规则

1. **这个仓库现在包含书库内容。**
   - public 仓库 + GitHub Pages 是公开的；push 前必须确认每本书的公开分发权。
   - 不要为了“方便”把无权公开的书推到 public 仓库。
   - 不要恢复“私密书库 / `LIBRARY_DIR`”模式，除非用户明确要求。

2. **不要绕过 DRM。**
   - 遇到 DRM 的 AZW/KFX/EPUB，只记录、跳过或保留在 Kindle/iBooks 中。
   - 不安装 DeDRM 插件，不提供解密步骤。

3. **不要修改 Kindle 系统。**
   - 不刷机、不越狱、不触发 OTA、不写 Kindle 系统文件。
   - 读取 `/Volumes/Kindle` 前需要用户明确同意；默认只读。
   - 不要删除 Kindle 上的书，除非用户明确要求。

4. **保持 Kindle 兼容。**
   - 页面不要引入 React/Vue/现代 JS；不要依赖 Flex/Grid 才能阅读。
   - 封面 160×240 JPEG 左右；页面显示 80×120。
   - 下载文件名用 ASCII fallback + `filename*=UTF-8''`；书名可以用中文。
   - 页面最终只链接 MOBI / TXT；EPUB/AZW/AZW3/PDF 可以作为 `books.json` 的源文件，但必须由 `pnpm convert` 或 Actions 转成 MOBI 后才显示。
   - Kindle 浏览器只接受 `.azw`、`.prc`、`.mobi`、`.txt`；不要链接 AZW3/PDF，否则会提示“文件类型无效”。
   - 顶部过滤用预生成的 `tag-*.html`，不要用 JS/查询参数；按书名拼音排序。
   - 不要添加自动刷新、弹窗、外链字体、分析脚本。

5. **技术栈固定。**
   - Node.js >= 18；包管理器 pnpm 11.8.0（`packageManager` 已锁定）。
   - 零第三方依赖；新增依赖必须说明理由，并提交 `pnpm-lock.yaml`。
   - 使用 CommonJS（`require`），保持 `build.js` / `server.js` 可被 Node 直接运行。

## 常用命令

```bash
pnpm install --frozen-lockfile
pnpm check
pnpm build
pnpm start

# 可选：本地转换（默认不转，交给 GitHub Actions）
pnpm convert
pnpm convert:check
pnpm check:converted
```

端口：默认 `8000`，可用 `PORT=8001 pnpm start`。

## 转换策略

- 本地默认只做重命名、整理、去重，不强制转换。
- `books.json` 的 `file` 可以是 EPUB/MOBI/AZW/AZW3/PDF/TXT；`output` 可选，默认同基名 `.mobi`。
- `pnpm build` 会跳过尚未转换的条目，并在页面上显示“待转换”。
- 本地可选运行 `pnpm convert`；需要 Calibre（`ebook-convert` 在 PATH 或 `CALIBRE_BIN`）。
- GitHub Actions 会自动转换：
  - `pages.yml` / `ci.yml` 在构建前安装 Calibre（仅当有 EPUB/AZW/AZW3/PDF）
  - 运行 `pnpm convert --require`
  - 用 `REQUIRE_CONVERTED=1 pnpm check` 确认全部转换完成
- **避免重复转换**：
  - 如果 `books/<output>` 已存在且 `conversion.json` 记录的源文件 SHA1 一致，跳过。
  - 如果 MOBI 已存在但没有记录，视为已存在，补写记录并跳过（`--force` 可强制重转）。
  - GitHub Actions 使用 `actions/cache` 缓存 `books/*.mobi` + `conversion.json`，新书只转新增/变化的。

## 目录

```text
.
├── AGENTS.md
├── README.md
├── build.js
├── server.js
├── styles.css
├── books.json
├── books/
├── covers/
├── scripts/
│   ├── check.js
│   ├── resolve.js
│   └── convert.js
├── docs/
│   ├── ARCHITECTURE.md
│   ├── DEPLOYMENT.md
│   ├── LIBRARY.md
│   ├── MAINTENANCE.md
│   └── PRIVACY.md
├── .github/workflows/
│   ├── pages.yml
│   ├── ci.yml
│   └── convert.yml
├── package.json
├── pnpm-lock.yaml
├── index.html
├── tag-*.html
├── basic.html
├── robots.txt
├── .nojekyll
└── LICENSE
```

## 数据模型

`books.json` 是数组：

```json
[
  {
    "title": "书名",
    "author": "作者",
    "file": "书名 - 作者.epub",
    "cover": "cover.jpg"
  }
]
```

- `file` 相对于 `books/`；可以是 EPUB/MOBI/AZW/AZW3/PDF 源文件，也可以是 MOBI/TXT 成品。
- `output` 可选；源文件需要转换时默认同基名 `.mobi`；给 TXT 设置 `output` 可强制转成 MOBI。
- `cover` 相对于 `covers/`；缺失时页面用文字占位，但 `pnpm check` 会警告。
- `tags` 可选数组；用于顶部静态分类过滤，例如 `["技术","网络"]`。
- 文件名建议 `书名 - 作者.扩展名`；中文书名可以，但下载头必须有 ASCII fallback。
- `conversion.json` 记录源文件 SHA1 -> MOBI，避免重复转换；被 `.gitignore` 忽略，由本地/CI 缓存维护。

## 部署

- GitHub Pages Source 必须是 **GitHub Actions**。
- 工作流：`.github/workflows/pages.yml`，使用 pnpm 11.8.0 + Node 22。
- 工作流会在有 EPUB/AZW/AZW3/PDF 时安装 Calibre，转成 MOBI 后再 build/deploy；已有 MOBI 会跳过。
- 不要提交 `CNAME`，除非用户明确要求自定义域名。
- 如果 `Configure Pages` 报 `Resource not accessible by integration`，说明 Pages 未开启；`GITHUB_TOKEN` 不能创建 Pages 站点，必须让用户在 Settings → Pages 选择 GitHub Actions。

## 修改流程

1. `git status` 确认改动范围。
2. 读 `docs/ARCHITECTURE.md` 和相关文档。
3. 修改代码/文案。
4. 运行：
   ```bash
   pnpm check
   pnpm build
   git diff --exit-code
   # 有 EPUB/AZW/AZW3/PDF 时：
   pnpm convert
   # 或让 GitHub Actions 处理
   ```
5. 本地验证：
   ```bash
   pnpm start
   curl -I http://127.0.0.1:8000/
   curl -I http://127.0.0.1:8000/books/<文件名>
   ```
6. push 前确认书籍的公开分发权。
7. 提交并 push；观察 GitHub Actions。

## 提交信息

- 代码：`feat: ...` / `fix: ...` / `docs: ...` / `chore: ...`
- 数据：明确写 `data: ...`。
- 不要在同一个 commit 里混入无关代码和大量书籍。

## 已知限制

- 原厂 Kindle 浏览器不能设置默认主页，只能加书签。
- GitHub Pages 不能设置 `Content-Disposition`，只能靠 HTML `download` 属性；老 Kindle 可能直接打开文件。
- GitHub Pages 国内访问不稳定；Kindle 对 HTTPS 证书也可能挑剔。
- 没有分页/搜索；书多时页面会变长，后续可按需增加。

## 出问题先看

- `docs/MAINTENANCE.md`
- `docs/DEPLOYMENT.md`
- `docs/LIBRARY.md`
- `docs/PRIVACY.md`
