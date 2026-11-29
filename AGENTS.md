# AGENTS.md

本文件是给 AI 维护者的入口。开始修改前，先读本文件，再读 `docs/` 下对应文档。

## 项目是什么

**Kindle Page** 是一个给 Kindle 自带浏览器使用的极简静态书库：

- 页面：纯 HTML/CSS，无 JavaScript、无外部字体/脚本
- 构建：Node.js + pnpm，无第三方依赖
- 本地：`server.js` 通过局域网把书传给 Kindle
- 部署：GitHub Pages（GitHub Actions）
- 私密书库：放在仓库外，通过 `LIBRARY_DIR` 指向，不进入公开仓库

## 不可破坏的规则

1. **公开仓库只放代码和空书库。**
   - `books/` 默认只有 `.gitkeep`。
   - `books.json` 默认是 `[]`。
   - 不要把个人书、版权书、iCloud/iBooks/Kindle 的书提交到公开仓库。
   - 需要演示数据时，只能用公版/CC0 内容，并在 PR/commit 中说明来源。

2. **私密书库永远在仓库外。**
   - 通过 `LIBRARY_DIR` 使用，例如：
     ```bash
     LIBRARY_DIR="$HOME/Documents/Books/Kindle" pnpm build
     LIBRARY_DIR="$HOME/Documents/Books/Kindle" pnpm start
     ```
   - 不要把私密书库移进仓库，也不要为了“方便”修改 `.gitignore` 后提交。

3. **不要绕过 DRM。**
   - 遇到 DRM 的 AZW/KFX/EPUB，只记录、跳过或保留在 Kindle/iBooks 中。
   - 不安装 DeDRM 插件，不提供解密步骤。

4. **不要修改 Kindle 系统。**
   - 不刷机、不越狱、不触发 OTA、不写 Kindle 系统文件。
   - 读取 `/Volumes/Kindle` 前需要用户明确同意；默认只读。
   - 不要删除 Kindle 上的书，除非用户明确要求。

5. **保持 Kindle 兼容。**
   - 页面不要引入 React/Vue/现代 JS；不要依赖 Flex/Grid 才能阅读。
   - 封面 160×240 JPEG 左右；页面显示 80×120。
   - 下载文件名用 ASCII fallback + `filename*=UTF-8''`；书名可以用中文。
   - 页面最终只链接 AZW3 / PDF / TXT；EPUB/MOBI/AZW 可以作为 `books.json` 的源文件，但必须由 `pnpm convert` 或 Actions 转成 AZW3 后才显示。
   - 不要添加自动刷新、弹窗、外链字体、分析脚本。

6. **技术栈固定。**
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

# 私密书库
LIBRARY_DIR="$HOME/Documents/Books/Kindle" pnpm check
LIBRARY_DIR="$HOME/Documents/Books/Kindle" pnpm build
LIBRARY_DIR="$HOME/Documents/Books/Kindle" pnpm start
LIBRARY_DIR="$HOME/Documents/Books/Kindle" pnpm convert
```

端口：默认 `8000`，可用 `PORT=8001 pnpm start`。

## 转换策略（重要）

- **本地默认只做重命名、整理、去重**，不强制转换。
- `books.json` 的 `file` 可以是 EPUB/MOBI/AZW 源文件；`output` 可选，默认同基名 `.azw3`。
- `pnpm build` 会跳过尚未转换的条目，并在页面上显示“待转换”。
- 本地可选运行 `pnpm convert`；需要 Calibre（`ebook-convert` 在 PATH 或 `CALIBRE_BIN`）。
- GitHub Actions 会自动转换：
  - `pages.yml` / `ci.yml` 在构建前安装 Calibre（仅当有 EPUB/MOBI/AZW）
  - 运行 `pnpm convert --require`
  - 用 `REQUIRE_CONVERTED=1 pnpm check` 确认全部转换完成
- **避免重复转换**：
  - 如果 `books/<output>` 已存在且 `conversion.json` 记录的源文件 SHA1 一致，跳过。
  - 如果 AZW3 已存在但没有记录，视为已存在，补写记录并跳过（`--force` 可强制重转）。
  - GitHub Actions 使用 `actions/cache` 缓存 `books/*.azw3` + `conversion.json`，新书只转新增/变化的。
- 云端转换的前提：书在仓库里（建议 private repo）。**不要把个人版权书放进 public 仓库**；Actions 看得到仓库，但公众也看得到。

## 目录

```text
.
├── AGENTS.md                 # 本文件
├── README.md                 # 用户向说明
├── build.js                  # 生成 index.html / basic.html
├── server.js                 # 本地 HTTP 服务
├── styles.css                # 页面样式（构建时内联）
├── books.json                # 公开空书库 / 私密书库由 LIBRARY_DIR 提供
├── books/                    # 公开仓库默认只有 .gitkeep
├── covers/                   # 公开仓库默认只有 .gitkeep
├── scripts/
│   ├── check.js              # 数据与仓库卫生检查
│   ├── resolve.js            # 源文件 -> 最终文件解析
│   └── convert.js            # EPUB/MOBI/AZW -> AZW3（本地/CI）
├── docs/                     # 维护文档（架构/部署/书库/维护/隐私）
└── .github/workflows/
    ├── pages.yml             # 构建、转换并部署 GitHub Pages
    ├── ci.yml                # 构建/转换/检查
    └── convert.yml           # 手动云端转换，上传 AZW3 artifact
```

## 数据模型

公开或私密的 `books.json` 都是数组：

```json
[
  {
    "title": "书名",
    "author": "作者",
    "file": "文件名.azw3",
    "cover": "封面文件名.jpg"
  }
]
```

- `file` 相对于 `books/`；可以是 EPUB/MOBI/AZW 源文件，也可以是 AZW3/PDF/TXT 成品。
- `output` 可选；源文件需要转换时默认同基名 `.azw3`。
- `cover` 相对于 `covers/`；缺失时页面用文字占位，但 `pnpm check` 会警告。
- 文件名建议 `书名 - 作者.扩展名`；中文书名可以，但下载头必须有 ASCII fallback。
- `manifest.json` 只存在于私密书库，记录来源、备注、格式、大小；不要提交。
- `conversion.json` 记录源文件 SHA1 -> AZW3，避免重复转换；私密库/CI 缓存使用，不要提交到公开仓库。

## 公开站与私密站

- 公开站：`https://tianyk.github.io/kindle-page/`，只展示公开空书库/公版演示。
- 私密站：本地 `server.js` + `LIBRARY_DIR`，只在同一 Wi-Fi 下可用。
- GitHub Pages 是公开静态站点，不能当私人书库；私有仓库也不等于私密站点。
- 需要远程私密访问时，另做带鉴权的 VPS/Cloudflare 方案，不要直接改 GitHub Pages。

## 部署

- GitHub Pages Source 必须是 **GitHub Actions**。
- 工作流：`.github/workflows/pages.yml`，使用 pnpm 11.8.0 + Node 22。
- 工作流会在有 EPUB/MOBI/AZW 时安装 Calibre，转成 AZW3 后再 build/deploy；已有 AZW3 会跳过。
- 不要提交 `CNAME`，除非用户明确要求自定义域名。
- 如果 `Configure Pages` 报 `Resource not accessible by integration`，说明 Pages 未开启；`GITHUB_TOKEN` 不能创建 Pages 站点，必须让用户在 Settings → Pages 选择 GitHub Actions。
- 详见 `docs/DEPLOYMENT.md`。

## 修改流程

1. `git status` 确认工作区干净，且没有私密书被误加入。
2. 读 `docs/ARCHITECTURE.md` 和相关文档。
3. 修改代码/文案。
4. 运行：
   ```bash
   pnpm check
   pnpm build
   git diff --exit-code
   # 有 EPUB/MOBI/AZW 时：
   pnpm convert
   # 或让 GitHub Actions 处理
   ```
5. 本地验证：
   ```bash
   pnpm start
   curl -I http://127.0.0.1:8000/
   curl -I http://127.0.0.1:8000/books/<文件名>
   ```
6. 确认 `books/` 仍为空（公开仓库模式）。
7. 提交并 push；观察 GitHub Actions。

## 提交信息

- 代码：`feat: ...` / `fix: ...` / `docs: ...` / `chore: ...`
- 数据：明确写 `data: ...`，并说明是公开演示还是私密库（私密库不应提交）。
- 不要在一个 commit 里混入私密书和代码。

## 已知限制

- 原厂 Kindle 浏览器不能设置默认主页，只能加书签。
- GitHub Pages 不能设置 `Content-Disposition`，只能靠 HTML `download` 属性；老 Kindle 可能直接打开文件。
- GitHub Pages 国内访问不稳定；Kindle 对 HTTPS 证书也可能挑剔。
- 没有分页/搜索；书多时页面会变长，后续可按需增加。
- 私密库的 iBooks/Kindle 导入依赖本地 Calibre；Calibre 不进入仓库、不进入 GitHub Actions 处理版权书。

## 出问题先看

- `docs/MAINTENANCE.md` 的故障排查
- `docs/DEPLOYMENT.md` 的 Pages 配置
- `docs/LIBRARY.md` 的导入/命名/DRM 规则
- `docs/PRIVACY.md` 的公开/私密边界
- GitHub Actions 的 `Configure Pages`、`pnpm build`、`git diff` 步骤日志
