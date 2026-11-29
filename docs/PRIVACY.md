# 隐私与版权

## 公开仓库 = 公开互联网

这个仓库是 public，GitHub Pages 也是公开站点。

可以放：

- 代码
- 空书库
- 公版/CC0 示例
- 有权公开分发的书

不要放：

- 你购买的电子书
- iCloud/iBooks/Kindle 里的个人书
- 带 DRM 的文件
- 账号、邮箱、手机号、Kindle 序列号
- 访问 token、密码、私有服务器地址

## 私人书库

个人书放在仓库外，例如：

```text
$HOME/Documents/Books/Kindle
```

通过 `LIBRARY_DIR` 使用：

```bash
LIBRARY_DIR="$HOME/Documents/Books/Kindle" pnpm start
```

该目录不会进入 Git，也不会进入 GitHub Pages。

## GitHub Pages 的隐私边界

- GitHub Pages 站点默认是公开的。
- private 仓库 + Pages 通常需要付费计划，而且站点默认仍然公开。
- 真正的“仅成员访问”需要 GitHub Enterprise Cloud。
- 不要把 GitHub Pages 当私人书库。

需要远程私密访问时，另做：

- VPS + HTTPS + token/密码
- Cloudflare Access
- 其他带鉴权的静态托管

## DRM

- 不绕过 DRM。
- 不安装/使用 DeDRM。
- 不把 DRM 文件上传到任何公开位置。
- 检测到 DRM 时，保留在 Kindle/iBooks 中，或只记录元数据。

## 日志与元数据

- `server.js` 默认不记录请求正文，只输出启动信息。
- 私密 `manifest.json` 可能包含原文件名/来源，不要提交。
- 公开 `books.json` 只应有公版书/演示书。
- 如果误提交了私密书：
  1. 立即从当前 commit 删除；
  2. 轮换可能泄露的 token；
  3. 视情况用 `git filter-repo` 重写历史并 force push；
  4. 通知用户。

## Kindle 设备

- 读取 `/Volumes/Kindle` 前要获得用户同意。
- 默认只读，不删除、不改系统文件。
- 不记录完整序列号；需要型号时只用前缀。
- 不修改 Kindle 固件、不越狱、不触发 OTA。

## 清理

- 源书（iCloud/iBooks）默认不删。
- 私密库删书前先确认用户意图。
- 公开仓库的历史里如果曾出现版权书，当前树清理不等于历史清理；需要评估是否重写历史。
