# 部署说明

## 本地运行

```bash
pnpm install --frozen-lockfile
pnpm start
```

默认：

```text
http://localhost:8000/
```

同一 Wi-Fi 下的 Kindle 访问：

```text
http://<电脑局域网 IP>:8000/
```

macOS 查 IP：

```bash
ipconfig getifaddr en0
```

私密书库：

```bash
LIBRARY_DIR="$HOME/Documents/Books/Kindle" pnpm start
```

## GitHub Pages（推荐：GitHub Actions）

仓库：

```text
https://github.com/tianyk/kindle-page
```

线上：

```text
https://tianyk.github.io/kindle-page/
```

### 工作流

`.github/workflows/pages.yml`：

```text
push main
  → checkout
  → pnpm 11.8.0
  → Node 22
  → pnpm install --frozen-lockfile
  → 如果有 EPUB/MOBI/AZW：安装 Calibre
  → pnpm convert --require
  → REQUIRE_CONVERTED=1 pnpm check
  → pnpm build
  → 上传 index.html / basic.html / books / covers
  → 部署 GitHub Pages
```

- 已有 AZW3 会跳过；`conversion.json` + Actions cache 避免重复转换。
- 公开仓库空书库时不会安装 Calibre。
- **个人版权书不要放 public 仓库**；云端转换只适合 private repo 或公版书。

### 第一次部署

1. 新建 public 仓库。
2. push 代码。
3. **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**。
4. Actions 里运行/重跑 `Deploy Kindle Library`。
5. 访问 `https://<用户名>.github.io/kindle-page/`。

### 常见错误：Configure Pages

报错：

```text
Get Pages site failed. Please verify that the repository has Pages enabled
and configured to build using GitHub Actions...
Error: Not Found
```

或：

```text
Create Pages site failed. Error: Resource not accessible by integration
```

原因：**GitHub Pages 还没有启用**。

`GITHUB_TOKEN` 不能创建 Pages 站点；`actions/configure-pages` 的 `enablement: true` 也需要 PAT/App token，不能在普通 Actions 里用。正确做法是手动开启：

```text
Settings → Pages → Source → GitHub Actions
```

然后重跑 workflow。

### 手动云端转换（不部署）

Actions → **Convert Books** → **Run workflow**：

- 安装 Calibre（有 EPUB/MOBI/AZW 时）
- `pnpm convert --require`
- `pnpm check` / `pnpm build`
- 上传 `kindle-library-azw3` artifact（books/covers/books.json/conversion.json/index.html/basic.html）

适合 private repo；不要把个人版权书放 public repo。

### 备选：分支部署

如果不想用 Actions：

1. 如有 EPUB/MOBI/AZW，先本地 `pnpm convert`。
2. `pnpm build`。
3. 提交 `index.html`、`basic.html`、`books/`、`covers/`、`books.json`。
4. **Settings → Pages → Source → Deploy from a branch**。
5. Branch: `main`，Folder: `/(root)`。

注意：如果 Pages Source 选分支，`pages.yml` 的 `Configure Pages` 会失败；此时应禁用该 workflow，或删除 `.github/workflows/pages.yml`。

## 已有 GitHub Page 会不会冲突

GitHub Pages 有两类：

- **用户站 / 组织站**：仓库名 `<用户名>.github.io`，地址 `https://<用户名>.github.io/`，一个账号一个。
- **项目站**：仓库名任意，地址 `https://<用户名>.github.io/<仓库名>/`，一个账号多个。

`kindle-page` 是项目站：

```text
https://tianyk.github.io/kindle-page/
```

和现有用户站/其他项目站并存，不会覆盖。

注意：

- 不要把这个项目放进 `<用户名>.github.io` 仓库，否则会替换主页。
- 如果现有**用户站**配置了自定义域名，GitHub 默认会把该域名也用于同账号下的项目站；新项目可能出现在 `https://<自定义域名>/kindle-page/`。
- 如果现有用户站根目录已经有 `kindle-page/`，会冲突；换仓库名或目录名。
- Actions 是仓库级的，不会影响现有页面的部署。

## 自定义域名

默认不要加 `CNAME`。需要时再决定：

- 用子域名，例如 `kindle.example.com`。
- 在仓库根目录加 `CNAME` 文件，内容为子域名。
- 在 DNS 添加指向 GitHub Pages 的 CNAME。
- 开启 HTTPS。

如果现有用户站已经绑了 apex 域名，项目站会默认跟随该域名；不要为此修改现有 CNAME。

## GitHub Pages 限制

- **站点是公开的**。只放公版/有权公开的书。
- 私有仓库 + Pages 对个人账号通常需要 Pro；站点默认仍是公开的。真正私有需要 Enterprise Cloud。
- 不能设置自定义 `Content-Disposition`；只能靠 HTML `download` 属性。
- 国内访问 `github.io` 可能不稳定。
- 站点约 1GB 限制。
- 不支持服务端逻辑（分页/搜索需要预生成或前端实现，但本项目避免 JS）。

## 国内访问 / Kindle 兼容

- 先用 Kindle 打开线上地址测试。
- 如果 HTTPS 证书或网络失败，改用：
  - 本地 `server.js`
  - Cloudflare Pages
  - 香港/新加坡 VPS
  - 国内已备案的静态托管
- Kindle 浏览器不能设置默认主页；让用户加书签。

## 发布检查清单

- [ ] `pnpm check` 通过
- [ ] `pnpm build` 后 `git diff --exit-code` 通过
- [ ] `books/` 仍然只有 `.gitkeep`（公开仓库）
- [ ] 没有私密书/路径被提交
- [ ] Actions 的 build 和 deploy 都是绿色
- [ ] 线上页面 200
- [ ] 线上 `.azw3` 返回 `application/octet-stream`
- [ ] Kindle 上能打开页面并下载一本测试书
