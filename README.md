# 猪猪滑滑贴 v4.0

一款可以在手机浏览器里离线运行的暖冬冰塘解谜游戏。打开 [单文件游戏](docs/index.html) 即可玩。主线有四章十八关，另有每日奇遇和五张冬日明信片。

## 轻划就能玩

- 按住猪猪向上下左右轻划。焦糖虚线会预演完整路线，滑回原位取消，松手出发。也可以先点小猪，再点方向箭头。
- 相同装扮碰鼻尖就会一起回家。不同装扮能给彼此刹车，留一对到后面消，常常更省步。
- 红围巾能当活动挡板。等伙伴们都回家，把它滑进兔兔怀里就通关。
- 点提示查看当前盘面的下一步。兔兔确认无解后，可以一键退回最近的可解步。撤销和重来不限次数。
- 首页连点兔兔五次，会收到一张小纸条。

## 给两个人的链接

在页面地址后加 `?from=猪猪&to=兔兔&note=今晚也想抱抱你`。发送时可用 URLSearchParams 编码参数。默认称呼是猪猪和兔兔，称呼各限 8 个字符，留言限 80 个字符。页面过滤控制字符、表情符号并转义显示内容。链接中的留言会随地址一起分享。

主线、每日奇遇各自保存。进度、声音开关和手账都留在当前浏览器的本地存储中。浏览器禁止存储时会显示提示。换设备、换浏览器或清空网站数据后无法自动同步。每日日期取设备本地日历，战绩可以复制到聊天中。

## 构建和验收

使用 Node.js 24，项目不需要安装 npm 依赖。构建和触控测试需要桌面版 Chrome，默认查找 macOS 的 Google Chrome，可用环境变量 `CHROME` 指定可执行文件。

```sh
PUBLIC_BASE_URL=https://renaldfan.github.io/dakuai-geini node scripts/build.mjs
node scripts/build.mjs --check
node tests/engine.test.mjs
node tests/verify-levels.mjs
node tests/regression.test.mjs
node tests/preview.mjs
```

构建只写本地文件。脚本把玩法、样式、手绘 SVG、合成音效和搜索 Worker 内联进 `docs/index.html`，并生成根目录及 `docs/` 下的 `favicon.svg`、960×960 的 `share-cover.jpg`。根目录 `share-cover.svg` 是封面的矢量原稿。默认分享地址同上，把 `PUBLIC_BASE_URL` 置空可改为相对路径。游戏运行无需请求外部资源。分享卡片是否出现由聊天客户端决定。

[设计及验证方法](DESIGN.md) · [首页](preview/01-home.png) · [瞄准](preview/02-level1-aim.png) · [蘑菇林](preview/03-ch2-mushroom.png) · [接力](preview/04-ch3-relay.png) · [拥抱](preview/05-victory-hug.png) · [手账](preview/06-gallery.png)
