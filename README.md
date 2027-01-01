# 哨站图鉴 · Helldivers 2 Outpost Atlas

[打开拆毁模拟](https://longjinggt.github.io/hd2-outpost-atlas/?sim=1#L02) · [体验轨道弹幕与舰位](https://longjinggt.github.io/hd2-outpost-atlas/?sim=1&strike=380#L02) · [计算方法与限制](模拟说明.md)

试用[秃鹫 200KG](https://longjinggt.github.io/hd2-outpost-atlas/?sim=1&strike=vulture200#L02) 和 [秃鹫 500KG](https://longjinggt.github.io/hd2-outpost-atlas/?sim=1&strike=vulture500#L02) 两项预留配置。拖动黄箭头即可调整方向。「预计拆毁」在摧毁虫卵任务默认统计虫卵，其他地图默认统计出兵建筑，可展开选择其他类别。可抽样的战备按整轮拆毁率为设施着色，黄色勾表示本轮已拆。结果来自给定条件下的模型估算。

《绝地潜兵 2》的中文图鉴，支持在线浏览和离线使用。覆盖终结族、机器人和光能族，共 **285 张地图、6,188 个标记**。数据对应 PC 8.0.1 / Build 27243501。

[摧毁虫卵 · 21 张任务图](https://longjinggt.github.io/hd2-outpost-atlas/?task=eggs)　·　[堡垒 BF02](https://longjinggt.github.io/hd2-outpost-atlas/#BF02)　·　[堡垒炮位生成率](数据/炮位生成概率.csv)　·　[虫网示例 P20](https://longjinggt.github.io/hd2-outpost-atlas/#P20)

[打开 BF03 炮位模拟](https://longjinggt.github.io/hd2-outpost-atlas/?sim=1#BF03)，在「本局炮位」选择「按概率生成」。11 和 12 号必出其一，13 号另抽。图鉴显示生成率，模拟器按当前组合估算拆毁率。

**[打开在线图鉴](https://longjinggt.github.io/hd2-outpost-atlas/)** · [下载完整图鉴（ZIP）](https://github.com/longjingGT/hd2-outpost-atlas/archive/refs/heads/main.zip) · [读图指南](图册说明.md) · [坐标表](数据/全部点位.csv) · [遭遇标记说明](数据/遭遇标记.md)

![大型哨站 BH02 的模型和投影范围](预览/BH02-设施.png)

## 在线浏览

[IM02 中型哨站](https://longjinggt.github.io/hd2-outpost-atlas/#IM02)可查看组合物件中的两艘落地舰。[IH03 大型哨站](https://longjinggt.github.io/hd2-outpost-atlas/#IH03)同时包含直接布置的舰船和组合物件内的舰船。35 张光能图共计 48 艘落地穿梭舰、19 处传送门与 25 座凝视者。

打开 [BH02 构筑者](https://longjinggt.github.io/hd2-outpost-atlas/#BH02) 或 [L02 超巨巢穴](https://longjinggt.github.io/hd2-outpost-atlas/#L02) 可以直接进入地图。图号和顶盖显示方式保存在网址的井号后，复制地址即可分享。查询和筛选在浏览器中完成。网站由 GitHub Pages 托管，[GitHub 会为安全目的记录访问 IP](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages#data-collection)。

## 离线使用

1. 下载 ZIP，完整解压，保持文件夹结构。
2. 用桌面浏览器打开根目录的 `index.html`，无需安装程序或登录。
3. 搜索图号、兵种或设施名称。例如输入 `BH02` 查看构筑者门向，输入 `L02` 对照超巨虫巢的洞体和开口。

点选图钉可查编号、槽号、坐标与候选单位。关闭「主图钉」可单看模型。开启「投影范围」可看设施外缘，浅黄色内圈表示虫洞模型基准面的截孔。滚轮缩放，拖动平移，双击或按 `0` 复位，左右方向键翻页。63 张带遮挡的图页可按 `1`、`2`、`3` 切换上层。

| 分类 | 普通地点 | 生产位置 | 候选岗位 |
| --- | ---: | ---: | ---: |
| 终结族 | 55 | 248 | 665 |
| 机器人 | 59 | 121 | 980 |
| 光能族 | 35 | 27 | 229 |

另有 136 张特殊地点与附录。可直接查看 [L02 虫巢](图页/L02.png)、[BF02 堡垒](图页/BF02.png) 和 [IM06 哨站](图页/IM06.png)。

![超巨巢穴 L02 的洞体与孔径](预览/L02-设施.png)

## 如何理解标注

- 地图基于静态关卡数据重建。岗位数量不能直接换算成实际驻军人数，任务条件会改变编成。
- 彩色投影和洞口截面仅供几何对照。地形遮挡、命中和拆毁判定需单独验证。
- 图册中的 121 座构筑者、553 处虫洞使用预渲染的正交投影。25 处尖啸设施仅标出主体外缘。

## 项目结构

`index.html`、`图鉴.js` 和样式表组成浏览界面，`索引数据.js`、`设施图层.js` 提供离线索引。底图、设施、图页、预览和缩略目录包含显示资源。[数据目录](数据)收录点位、选兵与投影核验表。安装了 Node.js 的贡献者可在仓库根目录运行 `node tests/check_ui.js` 检查筛选、点位、缩放和图层逻辑。

本仓库提供图鉴网页源码与浏览所需的生成数据，不包含游戏程序、原始模型、游戏资源包或本地提取环境。非官方玩家研究项目，游戏名称、图标、字形和相关美术素材的权利归各自权利人所有。
