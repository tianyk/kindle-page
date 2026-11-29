# AI 维护手册

## 开始前

1. 读 `AGENTS.md`。
2. 读本文件和相关模块文档。
3. `git status` 确认工作区干净，且没有私密书被误加入。
4. 不要直接改 `index.html` / `basic.html`；它们是生成物，改 `build.js` / `styles.css` / `books.json`。

## 标准流程

```bash
pnpm install --frozen-lockfile
pnpm check
pnpm build
git diff --exit-code

# 有 EPUB/MOBI/AZW 时，二选一：
pnpm convert          # 本地转换
# 或交给 GitHub Actions（pages.yml / ci.yml）

# 转换后确认：
pnpm check:converted
```

然后本地验证：

```bash
pnpm start
curl -I http://127.0.0.1:8000/
curl -I http://127.0.0.1:8000/basic.html
curl -I http://127.0.0.1:8000/health
```

如果改了下载逻辑，再验证：

```bash
curl -I "http://127.0.0.1:8000/books/<url-encoded-file>"
```

期望：

- `200`
- `Content-Type: application/octet-stream`
- `Content-Disposition: attachment; filename="..."; filename*=UTF-8''...`

## 公开仓库卫生检查

提交前：

```bash
git status --short
git diff --cached --stat
```

确认：

- `books/` 只有 `.gitkeep`
- `covers/` 只有 `.gitkeep`
- `books.json` 是 `[]`
- 没有 `manifest.json`、没有 `.azw3`/`.mobi`/`.pdf`/`.epub`
- 没有个人路径、token、密码、Kindle 序列号

如果发现私密书被 staged：

```bash
git restore --staged .
# 确认 .gitignore 覆盖后，再重新 add 代码文件
```

不要用 `git add -A` 后直接提交，先看 `git status`。

## 私密书库验证

```bash
LIBRARY_DIR="$HOME/Documents/Books/Kindle" pnpm check
LIBRARY_DIR="$HOME/Documents/Books/Kindle" pnpm build
LIBRARY_DIR="$HOME/Documents/Books/Kindle" pnpm start
```

- 页面显示的书数应等于 `books.json` 条目数。
- 每本书封面能加载；缺封面时显示文字占位。
- 中文文件名下载头有 ASCII fallback。
- 大文件下载不崩（`server.js` 有断连保护）。

## 提交与部署

```bash
git add <具体文件>
git commit -m "feat: ..."
git push origin main
```

push 后：

1. 看 `.github/workflows/pages.yml` 是否成功。
2. 如果 `Configure Pages` 失败，检查 Pages Source 是否为 **GitHub Actions**；见 `DEPLOYMENT.md`。
3. 看线上页面和 `.azw3` 响应头。

## 常见故障

### 1. `Configure Pages` / `Not Found` / `Resource not accessible`

- Pages 未开启，或 Source 不是 GitHub Actions。
- 让用户在 Settings → Pages → Source 选择 GitHub Actions。
- `GITHUB_TOKEN` 不能创建 Pages 站点；不要反复加 `enablement: true`。
- 详见 `DEPLOYMENT.md`。

### 2. `pnpm build` 报 Missing book file

- `books.json` 的 `file` 和 `books/` 文件名不一致。
- 检查空格、全角/半角、扩展名大小写。

### 3. 页面显示“待转换” / `pending conversion`

- `books.json` 里的源文件是 EPUB/MOBI/AZW，但还没有对应 AZW3。
- 本地：`pnpm convert`；云端：push 后由 Actions 转换。
- 转换后 `pnpm build`，刷新页面。
- 检查 `conversion.json` 是否记录了源文件 SHA1；`--force` 可强制重转。

### 3.1 `Calibre not found`

- 本地转换需要 `ebook-convert`，或设置 `CALIBRE_BIN`。
- GitHub Actions 需要安装 Calibre；`pages.yml` / `ci.yml` 已处理。
- 只做 build 不需要 Calibre；只有存在待转换源文件时才需要。

### 4. GitHub Actions `git diff --exit-code` 失败

- `index.html` / `basic.html` 不是最新生成物。
- 本地 `pnpm build`，提交生成文件。
- 有可转换源文件时 CI 会跳过 diff，因为云端转换后的页面不写回仓库；这是预期行为。

### 5. 页面在 Kindle 上空白/错位

- 检查是否引入了现代 CSS/JS/外部字体。
- 用 `basic.html` 做兜底。
- 检查页面是否过大（书太多/封面太大）。
- Kindle 浏览器不支持默认主页，只能书签。

### 6. 下载变成打开文件

- GitHub Pages 无法设置 `Content-Disposition`。
- 本地 `server.js` 可以设置。
- 线上只能依赖 HTML `download` 属性和 `.azw3` 的 MIME；老 Kindle 可能不认。
- 需要稳定下载头时，用本地服务、Cloudflare Pages `_headers` 或 VPS。

### 7. 中文文件名下载成 `book.azw3`

- 预期行为：ASCII fallback 是 `book.azw3`，`filename*` 里是中文。
- 老浏览器可能只用 fallback；书的内容/元数据不受影响。

## 依赖策略

- 默认零第三方依赖。
- 新增依赖必须：
  - 说明用途
  - 更新 `package.json` / `pnpm-lock.yaml`
  - 确认 Node 18+ 可用
  - 不引入前端框架（会破坏 Kindle 兼容）
- 不把 Calibre 作为 npm 依赖；它是本地转换工具。

## 样式规范

- 2 空格缩进，CommonJS，`"use strict";`
- 变量名英文，用户可见文案中文
- 不加无关注释；关键兼容性决策要注释
- 保持页面轻量：无 JS、无外部资源、封面小图
- 新增页面元素先问“Kindle 老浏览器能不能渲染”

## 数据变更规范

- 公开仓库的数据变更只能是空书库/公版演示。
- 私密书库变更不提交。
- 修改 `books.json` 后必须 `pnpm build`。
- 修改封面/文件名后检查 `books.json` 引用。
- 不确定作者/译者时，用 `未知` 或保留原元数据，不要编造。

## 安全

- 不提交 token、密码、Kindle 序列号、账号信息。
- 不把私密书库路径写进公开代码；文档用 `$HOME/...` 示例。
- 不在公开 Issue/PR 里贴书籍内容或版权文件。
- 不绕过 DRM。
- 不修改 Kindle 系统。

## 路线图（按需）

- [ ] 书多时加分页/字母索引
- [ ] 可选搜索（服务端，避免前端 JS）
- [ ] 公版书演示目录与私密库彻底分离
- [ ] 私密远程访问方案（VPS + token，非 GitHub Pages）
- [ ] 更完善的导入脚本（本地运行，不提交书籍）
