/**
 * 全部硬编码事实集中在这里，改字段只动这一个文件。
 *
 * 三条规矩（来自多档实测）：
 *   1. 每个锚点必须在文件里唯一，找不到即视为"背包未持有"，界面置灰而不是报错；
 *   2. 物品数量与任务计数是两份记录，写的时候必须同步，否则游戏里数量够了也完不成任务；
 *   3. 凡是不能证明唯一性的锚点，宁可不加。
 */
(function(NS) {
	'use strict';

	NS.config = {
		/** 文件头固定偏移，不随存档内容变化 */
		offsets: {
			difficulty: 0x0A, // u8  1简单 2普通 3启示录 4梦魇
			ngplus: 0x0B, // u8  0一周目 1二周目
			xp: 0x1F, // u32 性质待确认，界面不开放
			level: 0x23, // u32 1~30，超过易崩档
			tagStart: 0x2F, // 机器标识起点，共 6 字节，账号绑定
			tagLen: 6,
			headerMin: 0x2B, // 小于此长度视为读不出角色字段
			tagMin: 0x35 // 小于此长度视为读不出机器标识
		},

		/** 货币块特征：命中后 +6 金币 / +10 船夫硬币 / +14 生命上限 / +18 怒气 */
		currencyPattern: [0xFF, 0xFF, 0xFF, 0xFF, 0x00, 0x01],
		currency: {
			gold: {
				delta: 6,
				min: 0,
				max: 500000000
			},
			coin: {
				delta: 10,
				min: 0,
				max: 500000
			},
			hp: {
				delta: 14,
				min: 1,
				max: 100000
			}, // 参与定位校验，只读展示
			wrath: {
				delta: 18
			} // f32，不参与校验
		},

		/** 物品串后固定位移 */
		itemValueDelta: 0x1D, // 串尾 +29 → u16 背包数量
		taskValueDelta: 6, // 任务名串尾 +6 → u16 任务计数
		chapterMarkDelta: 2, // 任务名串尾 +2 → u8 章节标记

		/** 亡灵残页 */
		pageTag: 'book_of_the_dead/item_bookofthedead_page',
		pageChapters: [{
				key: 'ch1',
				tag: 'Z1SQ14_obj1_find_chapter1_pages'
			},
			{
				key: 'ch2',
				tag: 'Z1SQ14_obj2_find_chapter2_pages'
			},
			{
				key: 'ch3',
				tag: 'Z1SQ14_obj3_find_chapter3_pages'
			},
			{
				key: 'ch4',
				tag: 'Z1SQ14_obj4_find_chapter4_pages'
			}
		],
		pagePerChapter: 10,

		/** 遗物：兑换金币 / 经验 / 技能点 */
		relics: [{
				key: 'minor',
				tag: 'items/item_z2_sq3_ostegoth_relic_scarce',
				task: 'Z2SQ3_obj1_find_minor_relics',
				label: '伊图戈斯遗物（金币）'
			},
			{
				key: 'medium',
				tag: 'items/item_z2_sq3_ostegoth_relic_rare',
				task: 'Z2SQ3_obj2_find_medium_relics',
				label: '雷纳格斯遗物（经验）'
			},
			{
				key: 'major',
				tag: 'items/item_z2_sq3_ostegoth_relic_extremely_rare',
				task: 'Z2SQ3_obj3_find_major_relics',
				label: '卡葛斯遗物（技能点）'
			}
		],

		/** 附魔石 */
		stones: [{
				key: 'blue',
				tag: 'items/item_z1_sq11_enchantment_stone_blue',
				task: 'Z1SQ11_obj1_find_stonebites',
				label: '蓝石头'
			},
			{
				key: 'red',
				tag: 'items/item_z1_sq11_enchantment_stone_red',
				task: 'Z1SQ11_obj1_find_red_stonebites',
				label: '红石头'
			},
			{
				key: 'gold',
				tag: 'items/item_z1_sq11_enchantment_stone_gold',
				task: 'Z1SQ11_obj1_find_gold_stonebites',
				label: '金石头'
			}
		],

		/** 消耗品：注意这两条没有 items/ 前缀，不能按遗物的规律类推 */
		consumables: [{
				key: 'hp',
				tag: 'consumable_minor_health_restore',
				label: '生命药水（血瓶）'
			},
			{
				key: 'wrath',
				tag: 'consumable_minor_wrath_restore',
				label: '怒气药水（蓝瓶）'
			}
		],

		/** 数值上限：界面限值，写入前还会按目标类型再钳一次 */
		limits: {
			level: {
				min: 1,
				max: 30
			},
			difficulty: {
				min: 1,
				max: 4
			},
			ngplus: {
				min: 0,
				max: 1
			},
			gold: {
				min: 0,
				max: 20000000
			},
			coin: {
				min: 0,
				max: 10000
			},
			relic: {
				min: 0,
				max: 10000
			},
			stone: {
				min: 0,
				max: 10000
			},
			consumable: {
				min: 0,
				max: 100
			}
		}
	};
})(window.DS2 = window.DS2 || {});