# 隐私与版权

## 公开仓库 = 公开互联网

这个仓库是 public，GitHub Pages 也是公开站点；`books/` 里的书会被任何人下载。

可以放：

- 代码
- 公版/CC0 书
- 你有权公开分发的书

不要放：

- 你购买的电子书
- 没有公开分发权的商业书
- 带 DRM 的文件
- 账号、邮箱、手机号、Kindle 序列号
- 访问 token、密码、私有服务器地址

push 前逐本确认权利；不确定就不要公开。

## GitHub Pages 的边界

- GitHub Pages 站点默认是公开的。
- private 仓库 + Pages 通常需要付费计划，而且站点默认仍然公开。
- 真正的“仅成员访问”需要 GitHub Enterprise Cloud。
- 不要把 GitHub Pages 当私人网盘。

## DRM

- 不绕过 DRM。
- 不安装/使用 DeDRM。
- 不把 DRM 文件上传到任何公开位置。
- 检测到 DRM 时，保留在 Kindle/iBooks 中，或只记录元数据。

## 日志与元数据

- `server.js` 默认不记录请求正文，只输出启动信息。
- `conversion.json` 记录源文件 SHA1，被 `.gitignore` 忽略。
- 不要提交 token、密码、设备序列号。
- 如果误提交了不该公开的书：
  1. 立即从当前 commit 删除；
  2. 轮换可能泄露的 token；
  3. 视情况用 `git filter-repo` 重写历史并 force push；
  4. 通知用户。

## Kindle 设备

- 读取 `/Volumes/Kindle` 前要获得用户同意。
- 默认只读，不删除、不改系统文件。
- 不记录完整序列号；需要型号时只用前缀。
- 不修改 Kindle 固件、不越狱、不触发 OTA。
