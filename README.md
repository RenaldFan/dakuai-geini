# 猪猪转转笼 · 猪猪给兔兔的暖心小茶楼

一款面向手机的圆盘消除游戏。打开 [docs/index.html](docs/index.html) 就能试玩。运行时使用本地 Canvas、SVG 和 Web Audio，无需安装 npm 依赖。

[第一关](preview/first-level.png) · [双扣连消预览](preview/chain.png) · [十瓣谜题](preview/ten-sectors.png) · [终章画面（含剧透）](preview/finale.png)

## 怎么玩

- 拨动任一未锁的竹圈。转一格或几格都花一步，转回原位或没凑成匹配不扣步。
- 沿同一瓣向内或向外推一只猪包，与相邻圈交换。也可依次轻点两格。
- 正上方是第一瓣，顺时针编号。弧线可跨首尾，径向三连能穿过三圈。同一步在正对两瓣穿心会做出流沙猪。
- 轻点特种猪看范围，再点发动。依次点相邻的两只特种猪可合击。金圈表示首波命中，浅色虚线表示确定的连消或传播。
- 竹筷单点，分一半复制同味能力，蒲扇重排普通猪包。主线每关各补一次，谜题以题设为准。
- 左上角茶楼可以选关、看收藏，或进入更多玩法。20 关主线各送一件茶桌摆件。六道谜题限一至两步，每日限定按本地日期轮换八瓣和十瓣。慢慢转不限步数。

## 构建与验证

使用 Node 24。回归测试会执行已生成的页面并比对源码，修改源码后先重新构建。

```sh
node scripts/build.mjs
node --test tests/engine.test.mjs tests/regression.test.mjs
node tests/verify-levels.mjs
PUBLIC_BASE_URL=https://renaldfan.github.io/dakuai-geini node scripts/build.mjs
node --test tests/regression.test.mjs
```

构建只写入本地 `docs/`。脚本和样式内联在 `index.html`，相邻的 `favicon.svg` 与 `share-cover.jpg` 供浏览器和欢迎弹窗加载。`PUBLIC_BASE_URL` 仅设置分享元数据。替换根目录 `share-cover.jpg` 后重新构建即可。

默认全量模拟为每关每档 1,000 个种子。快速调试可设 `SIM_RUNS=20`，完整验收使用默认值。规则、测试口径和已知边界见 [DESIGN.md](DESIGN.md)。

## 存档与称呼

同一浏览器、同一站点自动保存。设置页可长按复制 `PZ2-` 进度码，包含主线印记、收藏、谜题和终章记录。单局、每日成绩和设置留在本机。存储受限时游戏会提示。

第 20 关后揭盖并掰开猪包。默认称呼为猪猪、兔兔，可在地址末尾加 `?from=猪猪&to=兔兔&note=今天也一起喝茶`。称呼与留言仅按文本显示。
