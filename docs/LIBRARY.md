# 书库导入与整理

本文说明如何把 iCloud、iBooks、Kindle 里的书整理进仓库根目录的书库。

## 目录

```text
.
├── books/
├── covers/
├── books.json
└── conversion.json   # 本地/CI 生成，不提交
```

## 硬性规则

- public 仓库 + GitHub Pages 是公开的；push 前确认每本书的公开分发权。
- 不绕过 DRM。DRM 书只保留在 Kindle/iBooks，或只记录元数据，不转换。
- 不删除源文件；先复制/转换，确认后再由用户决定是否清理源目录。
- 文件名可以中文，但下载头要有 ASCII fallback。

## 命名规范

推荐：

```text
书名 - 作者.azw3
书名 - 作者.pdf
```

规则：

- 用 ` - ` 分隔书名和作者。
- 作者多人用 `、`。
- 避免 `/ \ : * ? " < > |`；中文标点用全角。
- 去掉 `(Z-Library)`、`ePUBw.COM`、`calibre`、翻译者括号等噪声。
- 系列名/版本号保留在书名里，例如 `（第3版）`。
- 封面文件名用 ASCII slug，例如 `c-primer.jpg`、`ibook-<hash>.jpg`。

## 元数据规范

每本书至少统一：

- `title`：中文书名，去掉营销副标题/丛书名
- `author`：作者，译者放备注，不要混进 author
- `language`：`zh` / `en`
- `cover`：160×240 左右 JPEG
- 格式：AZW3 / PDF / TXT
- 来源/备注可记录在提交信息或外部清单，不强制写进 `books.json`

`books.json` 只放页面需要的字段：

```json
{
  "title": "书名",
  "author": "作者",
  "file": "书名 - 作者.epub",
  "cover": "cover.jpg"
}
```

`file` 可以是 EPUB/MOBI/AZW 源文件，也可以是 AZW3/PDF/TXT 成品。源文件需要转换时，默认输出同基名 `.azw3`；也可以用可选字段 `output` 指定最终文件名。

## 标签与排序

每本书加 `tags` 数组：

```json
"tags": ["技术", "网络"]
```

- 顶部过滤使用预生成的 `tag-*.html`，不依赖 JS。
- 固定分类：小说 / 技术 / AI·数据 / 网络 / 系统 / 数据库 / 科普·人文 / 传记。
- 一本书可以有多个标签，因此各分类数量会重叠。
- 主列表和分类页都按书名拼音排序（`Intl.Collator("zh-Hans-CN")`）。
- `pnpm check` 会提示缺失/重复标签。

## 来源一：iCloud 图书

路径示例：

```text
$HOME/Library/Mobile Documents/com~apple~CloudDocs/图书/
```

- `.icloud` 是未下载占位文件；用 `brctl download "<逻辑路径>"` 触发下载。
- 下载后 `.icloud` 消失，出现真实文件。
- 支持 EPUB/PDF/MOBI；EPUB 需要转 AZW3。
- 原文件不要删除。

## 来源二：iBooks

路径示例：

```text
$HOME/Library/Mobile Documents/iCloud~com~apple~iBooks/Documents/
```

iBooks 的书可能是：

1. `.epub` 普通文件；或
2. `.epub` **目录**（macOS 解包后的 EPUB 包）。

如果是目录，先打成标准 EPUB：

```bash
cd "书名.epub"
zip -X0 "/tmp/书名.epub" mimetype
zip -Xr9D "/tmp/书名.epub" . -x 'mimetype' -x '.*' -x '*/.*'
```

然后按普通 EPUB 转换。

- `.icloud` 占位同样用 `brctl download "<逻辑路径>"`。
- iBooks 里可能有同一本书的多个版本（如 `兄弟`、`兄弟上下`、`兄弟上下合集`）；只保留内容最完整/出版社最可靠的一版。
- Apple Books 商店购买的书可能带 DRM；不要解密。检测到 `META-INF/encryption.xml` 或 `META-INF/sinf.xml` 就跳过转换。

## 来源三：Kindle 设备

路径：

```text
/Volumes/Kindle/documents/
```

- 需要 Kindle 解锁并进入 USB drive mode；macOS 能看到 `/Volumes/Kindle` 才能读。
- 只读扫描，不要删/改设备文件。
- 常见格式：AZW3、AZW、MOBI、KFX、PDF、TXT。
- `.kfx`/`.azw` 可能是 DRM；不要解密。能读元数据就记录，不能就保留在设备上。
- 如果 `documents` 为空但 Kindle 书库有书，可能只是**云端条目**；国区云端已关闭，无法下载。
- 同一本书如果已有更好的版本，去重时优先保留元数据/封面完整的一版。

## EPUB → AZW3：本地可选，云端默认

Kindle 原生不读 EPUB。当前策略：

- **本地默认不转换**，只做重命名/整理/去重。
- 想本地转：`pnpm convert`（需要 Calibre）。
- 不转：交给 GitHub Actions；`pages.yml` / `ci.yml` 会在构建前安装 Calibre 并转换。
- `pnpm build` 会跳过未转换的 EPUB，并在页面显示“待转换”。

转换脚本：

```bash
pnpm convert
pnpm convert:check
```

脚本行为：

- 如果 `books/<output>` 已存在，且 `conversion.json` 记录的源文件 SHA1 一致，跳过。
- 如果 AZW3 已存在但没有记录，补写记录并跳过。
- `--force` 强制重转。
- 源文件变化（SHA1 不同）才重转。
- 云端 Actions 用 `actions/cache` 缓存 `books/*.azw3` + `conversion.json`，新书只转新增/变化。

底层仍是 Calibre：

```bash
ebook-convert "input.epub" "output.azw3" \
  --title "书名" \
  --authors "作者" \
  --language zh \
  --output-profile kindle_pw3 \
  --cover "covers/xxx.jpg"
```

说明：

- `kindle_pw3` 适合 300ppi 的 Paperwhite；比通用 `kindle` 保留更多图像细节。
- 多作者用 `&` 分隔；中文书名/作者可以直接传。
- 大书（如 100MB+ 合集）转换慢；失败就保留原 EPUB，不要强行处理。
- **PDF/TXT 默认保持原格式**（Kindle 原生支持）。技术 PDF 转 AZW3 容易破坏排版；如确需统一成 AZW3，在 `books.json` 里给该书加 `"output": "xxx.azw3"`。

## 封面

- 优先从 EPUB 的 OPF `cover` / `cover-image` 提取。
- 用 `sips -Z 240` 生成 160×240 左右 JPEG。
- 没有封面时生成简洁文字封面（SVG → PNG → JPEG），不要留破图。
- PDF 可用第一页渲染作为封面。
- 封面文件用 ASCII 名，避免 Kindle 下载/缓存问题。

## 去重

按以下顺序判断：

1. 规范化书名（去标点/空格/丛书名）完全相同；
2. 作者相同；
3. 内容/章节结构相同。

保留优先级：

1. 元数据完整、封面清晰
2. 出版社/版本更可靠
3. 文件更小但内容完整
4. 没有 DRM

重复项不要加入 `books.json`。

## 构建与预览

```bash
pnpm check
pnpm build
pnpm start
```

Kindle 浏览器打开电脑局域网 IP:8000。

## 清理

- 源目录（iCloud/iBooks）默认不删。
- 确认转换/阅读正常后，再由用户决定是否删除源文件或重复版本。
