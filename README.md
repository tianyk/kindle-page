# Kindle 书库

一个给 Kindle 自带浏览器用的极简静态书库：封面、书名、作者、文件大小、下载按钮。

页面本身是纯 HTML/CSS，没有 JavaScript；构建和本地服务器使用 Node.js，零第三方依赖。可以本地局域网用，也可以直接托管到 GitHub Pages。

![screenshot](screenshot.png)

## 特点

- 纯静态输出，可托管到 GitHub Pages、Cloudflare Pages 或任意静态服务器
- 无 JS、无外部字体/脚本，页面轻量
- 只列 Kindle 原生支持的 **AZW3 / MOBI / PDF / TXT**；EPUB 会被 `build.js` 拒绝
- 中文书名用于显示，实际文件名保持英文/拼音，避免 Kindle 浏览器下载中文文件名失败
- 自带 `basic.html` 纯文字兜底页
- 本地附带 `server.js`，可通过 Wi-Fi 把书传给 Kindle，不需要 USB
- 页面不会修改 Kindle 系统，不会触发 OTA，不需要越狱或美亚账号

## 环境要求

- Node.js 18 或更高版本
- 不需要 `npm install`（没有第三方依赖）

## 目录结构

```text
.
├── books.json          # 书目数据
├── books/              # 电子书文件（AZW3/MOBI/PDF/TXT）
├── covers/             # 封面缩略图（建议 160×240 JPEG）
├── build.js            # 生成 index.html / basic.html
├── server.js           # 本地 Wi-Fi 服务器
├── styles.css          # 页面样式（构建时内联）
├── index.html          # 生成后的图书列表
├── basic.html          # 纯文字兜底页
├── package.json
├── screenshot.png
├── LICENSE
└── NOTICE.md
```

## 本地预览

```bash
cd kindle-library
npm start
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
PORT=8001 npm start
```

## 修改页面后重新生成

修改 `books.json`、`styles.css` 或增删书后：

```bash
npm run build
```

会重新生成 `index.html` 和 `basic.html`。

## 添加书籍

1. 把书放进 `books/`，文件名用英文或拼音，例如 `my-book.azw3`。
2. 封面放进 `covers/`，建议 160×240 的 JPEG，例如 `my-book.jpg`。
3. 在 `books.json` 里加一条：

```json
{
  "title": "中文书名",
  "author": "作者",
  "file": "my-book.azw3",
  "cover": "my-book.jpg"
}
```

4. 重新生成页面：

```bash
npm run build
```

5. 刷新 Kindle 上的页面。

EPUB 需要先转成 AZW3，例如用 Calibre：

```bash
ebook-convert book.epub book.azw3
```

## 部署到 GitHub Pages

1. 在 GitHub 新建一个 **public** 仓库，不要勾选自动生成 README。
2. 在本地项目目录执行：

```bash
git remote add origin https://github.com/<你的用户名>/kindle-library.git
git push -u origin main
```

3. 打开仓库 **Settings → Pages**。
4. **Build and deployment → Source** 选择 **Deploy from a branch**。
5. 分支选 **main**，目录选 **/(root)**，保存。
6. 等 1–2 分钟，访问：

```text
https://<你的用户名>.github.io/kindle-library/
```

之后每次修改书或 `books.json`，运行 `npm run build`，提交并 push，GitHub Pages 会自动更新。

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
- 如果下载的书不显示，先确认格式是 AZW3/MOBI/PDF/TXT，文件名是英文/拼音。

## 开发说明

- `build.js` 读取 `books.json` 和 `styles.css`，生成两个静态 HTML 文件。
- `server.js` 只是一个本地静态服务器，支持 GET/HEAD、下载头、封面和 `/health`。
- 没有第三方依赖；如果以后加依赖，正常使用 `npm install` 和 `package-lock.json` 即可。

## 许可

- 代码：MIT，见 `LICENSE`
- 示例书：来自 [Standard Ebooks](https://standardebooks.org/)，公版/CC0，见 `NOTICE.md`
- 替换成自己的书时，请自行确认版权和分发许可
