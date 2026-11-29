# Kindle Page

一个给 Kindle 自带浏览器用的极简静态书库：封面、书名、作者、文件大小、下载按钮。

页面本身是纯 HTML/CSS，没有 JavaScript；构建和本地服务器使用 Node.js + pnpm，零第三方依赖。可以本地局域网用，也可以托管到 GitHub Pages。

> 与 Amazon 无关。Kindle 是 Amazon 的商标，本项目只是一个个人阅读辅助工具。

书库直接在仓库根目录：`books.json` + `books/` + `covers/`。push 前请确认每本书的公开分发权；GitHub Pages 是公开站点。

## 文档

- [AGENTS.md](AGENTS.md)：AI/维护者入口、硬性规则、修改流程
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)：架构、数据流、设计取舍
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)：本地/线上部署、GitHub Pages、排错
- [docs/LIBRARY.md](docs/LIBRARY.md)：iCloud/iBooks/Kindle 导入、命名、Calibre 转换
- [docs/MAINTENANCE.md](docs/MAINTENANCE.md)：AI 维护清单、验证、常见故障
- [docs/PRIVACY.md](docs/PRIVACY.md)：公开站点、版权、DRM、设备安全

## 需要编译吗？

不需要传统意义上的编译或打包。

`pnpm build` 只是运行 `build.js`，把 `books.json` + `styles.css` 生成静态 HTML 文件：

- `index.html`
- `tag-*.html`（分类页）
- `basic.html`

输出的就是普通 HTML/CSS，GitHub Pages 直接托管，不需要 Node 运行时。Node 代码本身也不需要编译。

## 转换策略：本地整理，云端转换

- 本地只负责重命名、整理、去重；**默认不转换**。
- `books.json` 的 `file` 可以是 EPUB/MOBI/AZW/AZW3/PDF 源文件，也可以是 MOBI/TXT 成品。
- 最终下载格式必须是 **MOBI** 或 **TXT**。Kindle 浏览器只接受 `.azw`、`.prc`、`.mobi`、`.txt`；AZW3/PDF 会被拒绝（固件 5.16.4+ 尤其严格）。
- 本地可选运行 `pnpm convert`（需要 Calibre）；不跑就交给 GitHub Actions。
- GitHub Actions 在构建前检查是否有 EPUB/AZW/AZW3/PDF：
  - 有，就安装 Calibre 并转成 MOBI（KF8，`--mobi-file-type new`）
  - 已有对应 MOBI 的，跳过，避免重复转换
  - 用 `conversion.json` 记录源文件 SHA1，源文件变化才重转
- 云端转换的前提是书在仓库里；push 到 public 仓库前必须确认公开分发权。
- `pnpm build` 会跳过尚未转换的条目，页面上显示“待转换”；转换完成后刷新即可。

## 排序与标签

- 默认按**书名拼音**排序（`Intl.Collator("zh-Hans-CN")`）。
- 顶部过滤：全部 / 小说 / 技术 / AI·数据 / 网络 / 系统 / 数据库 / 科普·人文 / 传记。
- 过滤不是 JS，而是构建时生成静态页：`index.html`、`tag-fiction.html`、`tag-tech.html` 等，Kindle 浏览器直接点链接即可。
- 每本书可以属于多个分类，所以各分类数量会有重叠。

### 为什么是 MOBI

Kindle 浏览器只允许下载 `.azw`、`.prc`、`.mobi`、`.txt`。AZW3/PDF 会被拒绝，所以最终统一转成 **MOBI（KF8）**：在白名单内、Kindle 原生支持、保留封面/目录/排版。AZW/PRC 太旧，TXT 只适合纯文本。

## 环境要求

- Node.js 18 或更高版本
- pnpm 11（`package.json` 里已固定 `pnpm@11.8.0`）
- 没有第三方依赖；`pnpm install` 主要是生成/校验 `pnpm-lock.yaml`
- 默认 `build` / `start` 不需要 Calibre；只有本地 `pnpm convert` 需要 `ebook-convert`

如果本机没有 pnpm：

```bash
corepack enable
# 或
npm install -g pnpm
```

## 目录结构

```text
.
├── AGENTS.md                     # AI/维护者入口
├── books.json                    # 书目数据
├── books/                        # 电子书源文件/成品（EPUB/MOBI/AZW/AZW3/PDF/TXT）
├── covers/                       # 封面缩略图（建议 160×240 JPEG）
├── build.js                      # 生成 index.html / basic.html
├── server.js                     # 本地 Wi-Fi 服务器
├── styles.css                    # 页面样式（构建时内联）
├── index.html                    # 全部图书
├── tag-*.html                    # 各分类页（构建生成）
├── basic.html                    # 纯文字兜底页
├── scripts/
│   ├── check.js                  # 数据/仓库卫生检查
│   ├── resolve.js                # 源文件 -> MOBI 解析
│   └── convert.js                # EPUB/AZW/AZW3/PDF -> MOBI
├── docs/                         # 架构、部署、书库、维护、隐私
├── package.json
├── pnpm-lock.yaml
├── .github/workflows/
│   ├── pages.yml                 # GitHub Pages 自动转换/构建/部署
│   ├── ci.yml                    # 转换/构建/检查
│   └── convert.yml               # 手动云端转换，上传 MOBI artifact
└── LICENSE
```

## 本地预览

```bash
cd kindle-page
pnpm install --frozen-lockfile
pnpm check
pnpm start

# 可选：本地转换
pnpm convert
```

电脑打开：

```text
http://localhost:8000/
```

Kindle 或手机连同一个 Wi-Fi，打开：

```text
http://<电脑局域网 IP>:8000/
```

macOS 查 IP：

```bash
ipconfig getifaddr en0
```

改端口：

```bash
PORT=8001 pnpm start
```

## 修改页面后重新生成

修改 `books.json`、`styles.css` 或增删书后：

```bash
pnpm build
```

会重新生成 `index.html` 和 `basic.html`。

## 添加书籍

1. 把书放进 `books/`，可以使用 EPUB/MOBI/AZW/AZW3/PDF/TXT；文件名建议 `书名 - 作者.扩展名`。
2. 封面放进 `covers/`，建议 160×240 的 JPEG。
3. 在 `books.json` 里加一条（`file` 可以指向 EPUB 源文件）：

```json
{
  "title": "中文书名",
  "author": "作者",
  "file": "my-book.epub",
  "cover": "my-book.jpg"
}
```

4. 检查并生成页面：

```bash
pnpm check
pnpm build
```

5. 可选：

```bash
# 本地转 MOBI；不跑就交给 GitHub Actions
pnpm convert
```

6. 刷新 Kindle 上的页面。

`pnpm build` 会跳过未转换的 EPUB/AZW/AZW3/PDF，并显示“待转换”。云端 Action 转换后会包含在页面里。

## 部署到 GitHub Pages：推荐用 GitHub Actions

> **注意：** GitHub Actions 转换的前提是书在仓库里。个人版权书不要放 public 仓库；需要云端转换时用 private repo，或只把公版书放公开仓库。公开 Pages 站点是人人可访问的。

项目已经带了 `.github/workflows/pages.yml`，使用 pnpm 构建并部署。流程是：

```text
push main
  → checkout
  → 安装 pnpm 11.8.0 + Node 22
  → pnpm install --frozen-lockfile
  → 如果有 EPUB/AZW/AZW3/PDF：安装 Calibre + pnpm convert --require
  → pnpm check（REQUIRE_CONVERTED=1）
  → pnpm build
  → 上传 index.html / tag-*.html / basic.html / books / covers
  → 部署到 GitHub Pages
```

已有 MOBI 会跳过；`conversion.json` + Actions cache 避免重复转换。

### 步骤

1. 在 GitHub 新建一个 **public** 仓库，名字比如 `kindle-page`，不要勾选自动生成 README。
2. 本地推送：

```bash
git remote add origin https://github.com/<你的用户名>/kindle-page.git
git push -u origin main
```

3. 打开仓库 **Settings → Pages**。
4. **Build and deployment → Source** 选择 **GitHub Actions**。
5. 回到 **Actions** 页面，确认 `Deploy Kindle Library` 运行成功。
6. 访问：

```text
https://<你的用户名>.github.io/kindle-page/
```

之后每次修改书或 `books.json`，只要 push 到 `main`，Action 会自动转换、重新构建并部署，不需要本地先跑 `pnpm build`。

如果只想让云端转换、不想部署，可以手动运行 **Actions → Convert Books → Run workflow**，完成后下载 `kindle-library-mobi` artifact。这个方式适合 private repo；public repo 的 artifact 也可能被公开下载。

> 如果 Action 在 **Configure Pages** 步骤报 `Resource not accessible by integration`，说明仓库还没有开启 Pages。GitHub 的 `GITHUB_TOKEN` 不能创建 Pages 站点，必须手动到 **Settings → Pages → Source** 选择 **GitHub Actions**，保存后重跑 workflow。

### 不想用 Action 的备选方案

也可以每次本地构建后提交，使用分支部署：

```bash
pnpm build
git add index.html tag-*.html basic.html books books.json covers
git commit -m "Update books"
git push
```

然后 **Settings → Pages → Source** 选 **Deploy from a branch**，分支 `main`，目录 `/(root)`。

## 已经有 GitHub Pages 了，会有影响吗？

一般不会有影响，前提是**新建一个独立仓库**，不要覆盖现有的用户站。

GitHub Pages 分两种：

- **用户站 / 组织站**：仓库名必须是 `<用户名>.github.io`，一个账号只能有一个，地址是 `https://<用户名>.github.io/`。
- **项目站**：仓库名任意，地址是 `https://<用户名>.github.io/<仓库名>/`，一个账号可以有多个。

所以你新建 `kindle-page` 仓库后，它会是：

```text
https://<用户名>.github.io/kindle-page/
```

和现有的用户站或别的项目站并存，不会互相覆盖。

几个注意点：

- **不要**把本项目放进 `<用户名>.github.io` 仓库，否则会替换现有主页。
- 如果现有**用户站**配置了自定义域名，按 GitHub 规则，这个自定义域名默认也会用于同账号下的项目站，所以新项目可能会出现在 `https://<你的域名>/kindle-page/`，而不只是 `github.io`。先用默认地址测试，确认没问题再考虑绑子域名。
- 如果现有用户站根目录里已经有 `kindle-page/` 这个目录，会和新项目路径冲突；换个仓库名或目录名即可。
- GitHub Actions 是仓库级的；新仓库的 Action 不会影响现有页面的部署。

## GitHub Pages 的限制和风险

- **GitHub Pages 是公开站点。** 只放公版书，或你有权公开分发的书。不要把你买的版权书放上去。
- 私有仓库 + Pages 对个人账号通常需要 GitHub Pro，而且生成的站点默认仍是公开的；真正“仅成员访问”的 Pages 需要 GitHub Enterprise Cloud。不要把 GitHub Pages 当私人书库。
- GitHub Pages **不能自定义 `Content-Disposition` 响应头**。本项目用 HTML 的 `download` 属性尽量触发下载；如果 Kindle 浏览器不认，可能会直接打开文件。遇到这种情况，用本地 `server.js`、Cloudflare Pages（支持 `_headers`）或自己的 VPS。
- **国内访问 `github.io` 可能很慢或不稳定。** Kindle 浏览器对 HTTPS 证书也比较挑剔。建议先部署一个测试页，用 Kindle 打开确认；打不开就换 Cloudflare Pages、香港 VPS 或继续用局域网。
- GitHub Pages 站点有约 1GB 大小限制，不要放超大 PDF 或漫画合集。
- 已加 `robots.txt` 和 `noindex`，但这只是减少搜索引擎收录，**不是访问控制**。

## Kindle 上怎么用

- Kindle 浏览器打开页面后，点右上角菜单 → **书签 / Bookmarks** → **添加书签**。
- 原厂 Kindle 浏览器不能设置默认主页；书签是最接近“首页”的方案，下次从书签进入即可。
- 下载完成后回书库或“文档”里查看。
- 如果下载提示“文件类型无效，只支持 .azw .prc .mobi 或 .txt”，说明链接指向了 AZW3/PDF：重新运行 `pnpm convert`，最终只保留 MOBI/TXT。
- 如果下载的书不显示，先确认格式是 MOBI/TXT，文件名是英文/拼音。

## 开发说明

- `build.js` 读取 `books.json` 和 `styles.css`，生成 `index.html`、`tag-*.html` 和 `basic.html`。
- `server.js` 是本地静态服务器，支持 GET/HEAD、下载头、封面和 `/health`。
- `scripts/check.js` 校验数据、文件、封面和公开仓库卫生。
- `package.json` 的 `packageManager` 固定为 `pnpm@11.8.0`。
- 没有第三方依赖；如果以后加依赖，正常使用 `pnpm add` 和 `pnpm-lock.yaml` 即可。
- GitHub Actions 有两套：`ci.yml` 做检查和构建，`pages.yml` 负责部署。
- AI 维护请先读 `AGENTS.md` 和 `docs/MAINTENANCE.md`。

## 许可

- 代码：MIT，见 `LICENSE`
- 仓库默认不带书；加入的书籍请自行确认版权和分发许可
