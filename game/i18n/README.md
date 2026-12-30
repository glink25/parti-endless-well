# 修改《无尽之井》文案

在 [简体中文目录](./locales/zh-CN/) 搜索画面上看到的文字。只改引号内的值，保留键、变量和文件末尾的 `as const`。保存后用 `npm run dev` 监听重建，重新导入更新后的房间包并加载游戏。已运行的房间保持原版本。

| 出现位置 | 文件 |
| --- | --- |
| 标题、开始、等待、结算 | [home.ts](./locales/zh-CN/home.ts) |
| 通用按钮、单位 | [common.ts](./locales/zh-CN/common.ts) |
| 设置、音量、移动方式 | [settings.ts](./locales/zh-CN/settings.ts) |
| 图鉴里的指引 | [tutorial.ts](./locales/zh-CN/tutorial.ts) |
| 地图、头顶文字、战斗提示 | [hud.ts](./locales/zh-CN/hud.ts) |
| 发现通知与错误 | [messages.ts](./locales/zh-CN/messages.ts) |
| 元素、伤害类型 | [elements.ts](./locales/zh-CN/elements.ts) |
| 法术名、形态、效果 | [spells.ts](./locales/zh-CN/spells.ts) |
| 卷轴名、效果与使用说明 | [scrolls.ts](./locales/zh-CN/scrolls.ts) |
| 怪物和首领的名字、攻击、习性、应对方法、趣闻 | [monsters.ts](./locales/zh-CN/monsters.ts)、[bosses.ts](./locales/zh-CN/bosses.ts) |
| 楼层、遭遇、首领过场称号 | [expedition.ts](./locales/zh-CN/expedition.ts) |
| 装备、品质、词缀、随机命名模板 | [equipment.ts](./locales/zh-CN/equipment.ts) |
| 行囊、商店、掌柜对白、交易按钮 | [inventory.ts](./locales/zh-CN/inventory.ts) |
| 状态、精英特性 | [status.ts](./locales/zh-CN/status.ts) |
| 法术、卷轴和装备手记 | [lore.ts](./locales/zh-CN/lore.ts) |

Parti 的房间名称和简介在 [parti.room.json](../../parti.room.json) 的 `name` 和 `description`。改游戏名时也检查这里。玩家昵称不翻译。

## 编辑示例

修改开始按钮只要改 `home.ts` 的 `start`。发现法术时的提示由 `messages.ts` 的 `spellDiscovered` 决定。

```ts
start: '开始远征',
spellDiscovered: '发现法术　{spell}',
```

可以调整变量顺序。保留英文半角花括号，使用反引号写多行段落。请勿填写 HTML。战斗画布只绘制单行文字，建议使用短句。修改专有名词后也搜索一下教程、攻略和手记里的引用。

配方键按输入顺序排列。R 岩、F 火、I 冰、L 生、T 雷、W 水、S 盾。水雷水对应 WTW，查找这个键可编辑效果与手记。法术名在 `spells.names.tornado`。同一配方可能对应卷轴和冷却时使用的普通法术。

## 开发与扩展语言

- `t('hud.book', {count: 3})` 返回纯文本，适合 textContent 与 Canvas。HTML 文本片段用 `h()`，它会转义并将换行转换为换行标签。大表和高频绘制使用初始化时选定的 catalog 映射。
- `{gold, number}` 按语言格式化数字，`{rate, percent}` 接受小数，0.4 代表 40%。普通插值保留传入值的格式。
- 新增语言时复制 zh-CN 目录，在上级 index.ts 静态导入并注册到 packs，修改启动时的 locale。语言包必须满足 LanguagePack，保留中文包的键和变量。修改后重新加载生效。
- 中文含 `{count}` 的字符串可以翻译为 `{ zero: 'Empty', one: '{count} item', other: '{count} items' }`。显式 zero 优先，其余由 Intl.PluralRules 选择，other 必填。查找不到时 t 和 h 回退中文，再回退键名。监听构建中同一缺失键只警告一次。
- 文案、显示映射和格式化只在客户端加载。规则与快照使用独立 ID。新增规则实体要补对应键和测试。交付前运行 `npm test` 和 `npm run package`。
