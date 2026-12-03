# 次元卡藏

一个可在浏览器中离线游玩的像素角色抽卡游戏。卡库收录 20,206 位角色，每位角色都有一张原始卡和一张 SP 钻石卡。

## 在电脑上开发

用 Codex 或 VS Code 打开本目录，在终端运行以下命令启动本地预览。需要 Python 3。

```sh
python3 -m http.server 4173 --bind 127.0.0.1 --directory dist
```

在 Windows 上可将 `python3` 换成 `py -3`。浏览器打开 <http://127.0.0.1:4173/>，修改源码后刷新页面即可。安装 Node.js 后，运行 `node tools/economy.test.cjs` 检查抽卡、等级、祈愿商店和礼包规则。

## 卡包和存档

商店每小时可领取 10 包标准卡。分类包和作品专属包也各自每小时可领 1 包。主页的「礼包」支持兑换礼包码和好友分享的角色代码。无限卡包生效后，库存会显示 ∞，可在商店选用任意卡包。

收藏、等级、祈愿石和礼包权益保存在当前浏览器的存档中。开发时使用同一个浏览器和预览地址即可继续之前的进度。

## 项目文件

- `dist/app.js` 管理开包、图鉴、礼包和商店界面。
- `dist/engine.js` 管理概率、存档和奖励结算。
- `dist/catalog.js` 包含角色资料，`dist/pixel/` 包含像素图。
- `dist/card-surface.*` 与 `dist/effects.*` 管理卡面和升罕演出。
- `tools/build_offline.py` 可将网页和素材制作成单文件离线版，运行时需要 Python 3 与 Pillow。
