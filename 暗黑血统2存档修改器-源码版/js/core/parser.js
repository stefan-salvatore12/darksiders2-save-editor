/**
 * 解析：把存档切成"字段 -> 偏移 + 原值"的映射。
 *
 * 只做定位，不改字节。定位失败一律返回 null，由界面置灰处理，
 * 绝不猜一个偏移出来写。
 */
(function (NS) {
	'use strict';

	var S = NS.state;
	var B = NS.bytes;
	var C = NS.config;

	/**
	 * 货币块：没有明文可依附，只能靠 FF FF FF FF 00 01 定位。
	 * 光匹配特征会命中大量假阳性，必须同时用金币/硬币/生命三个数值区间校验，
	 * 通过了才算真锚点，否则继续往后找。
	 *
	 * 怒气刻意不参与校验：它是 f32，玩家可能写出 NaN 或极端值，
	 * 一旦纳入校验就会漏判整个货币块。
	 */
	function parseCurrency() {
		var pat = C.currencyPattern;
		var i = 0;
		while (true) {
			i = B.findBytes(pat, i);
			if (i < 0) break;
			if (i + 22 <= S.bytes.length) {
				var g = B.readU32(i + C.currency.gold.delta);
				var c = B.readU32(i + C.currency.coin.delta);
				var hp = B.readU32(i + C.currency.hp.delta);
				if (g >= C.currency.gold.min && g < C.currency.gold.max &&
					c >= C.currency.coin.min && c < C.currency.coin.max &&
					hp > 0 && hp < C.currency.hp.max) {
					return {
						sep: i,
						gold: i + C.currency.gold.delta,
						coin: i + C.currency.coin.delta,
						hp: i + C.currency.hp.delta,
						wrath: i + C.currency.wrath.delta
					};
				}
			}
			i += 1;
		}
		return null;
	}

	/**
	 * 物品字符串后找状态块 00 01 02 00 00 00 [u16 数量]。
	 * 目前主流程没有用到它（各字段都按 +0x1D 直取），保留作备用取值方式。
	 */
	function findQuestCount(tag) {
		var idx = B.findBytes(B.strBytes(tag));
		if (idx < 0) return null;
		var s = idx + tag.length;
		var lim = Math.min(S.bytes.length - 8, s + 80);
		for (var i = s; i <= lim; i++) {
			if (S.bytes[i] === 0x00 && S.bytes[i + 1] === 0x01 && S.bytes[i + 2] === 0x02 &&
				S.bytes[i + 3] === 0x00 && S.bytes[i + 4] === 0x00 && S.bytes[i + 5] === 0x00) {
				return { base: i, count: i + 6 };
			}
		}
		return null;
	}

	// 下面两个是历史遗留的备用取值方式，当前未被调用。
	// 别被它们误导：物品数量真正的位置是串尾 +0x1D，不是 +8，也不是 +0。
	function findItemVal(tag) {
		var idx = B.findBytes(B.strBytes(tag));
		if (idx < 0) return null;
		return { base: idx, value: idx + tag.length + 8 };
	}

	function findStoneVal(tag) {
		var idx = B.findBytes(B.strBytes(tag));
		if (idx < 0) return null;
		return { base: idx, value: idx + tag.length };
	}

	/** 解析整份存档 */
	function parseSave() {
		var off = C.offsets;
		var res = {
			currency: null,
			level: null,
			xp: null,
			tagHex: null,
			relics: [],
			pages: [],
			stones: [],
			items: []
		};

		res.currency = parseCurrency();

		// 机器标识（0x2F ~ 0x34，账号绑定，兼容转换只改这 6 字节）
		if (S.bytes.length > off.tagMin) {
			res.tagHex = { off: off.tagStart, val: B.bytesHex(S.bytes, off.tagStart, off.tagLen) };
		}

		// 角色：文件头固定偏移
		if (S.bytes.length > off.headerMin) {
			res.level = { off: off.level, val: B.readU32(off.level) };
			res.xp = { off: off.xp, val: B.readU32(off.xp) };
			res.difficulty = { off: off.difficulty, val: B.readU8(off.difficulty) };
			res.ngplus = { off: off.ngplus, val: B.readU8(off.ngplus) };
		}

		// 遗物：数量在串尾 +0x1D，任务计数在任务名串尾 +6
		C.relics.forEach(function (r) {
			var idx = B.findBytes(B.strBytes(r.tag));
			var valueOff = (idx >= 0) ? idx + r.tag.length + C.itemValueDelta : null;
			var tIdx = B.findBytes(B.strBytes(r.task));
			var taskOff = (tIdx >= 0) ? tIdx + r.task.length + C.taskValueDelta : null;
			res.relics.push({
				key: r.key,
				label: r.label,
				max: 65535,
				off: valueOff,
				tOff: taskOff,
				val: (valueOff !== null ? B.readU16(valueOff) : null)
			});
		});

		// 亡灵残页：背包总数 + 四章的页数与完成标记
		var pageIdx = B.findBytes(B.strBytes(C.pageTag));
		var pageOff = (pageIdx >= 0) ? pageIdx + C.pageTag.length + C.itemValueDelta : null;
		res.pageInv = {
			off: pageOff,
			val: (pageOff !== null ? B.readU16(pageOff) : null)
		};
		res.pageChapters = [];
		C.pageChapters.forEach(function (r) {
			var idx = B.findBytes(B.strBytes(r.tag));
			var base = (idx >= 0) ? idx + r.tag.length : null;
			var valueOff = (base !== null) ? base + C.taskValueDelta : null;
			var markOff = (base !== null) ? base + C.chapterMarkDelta : null;
			res.pageChapters.push({
				key: r.key,
				off: valueOff,
				curOff: markOff,
				val: (valueOff !== null ? B.readU16(valueOff) : null)
			});
		});

		// 附魔石
		C.stones.forEach(function (r) {
			var idx = B.findBytes(B.strBytes(r.tag));
			var valueOff = (idx >= 0) ? idx + r.tag.length + C.itemValueDelta : null;
			var tIdx = B.findBytes(B.strBytes(r.task));
			var taskOff = (tIdx >= 0) ? tIdx + r.task.length + C.taskValueDelta : null;
			res.stones.push({
				key: r.key,
				label: r.label,
				max: 65535,
				off: valueOff,
				tOff: taskOff,
				val: (valueOff !== null ? B.readU16(valueOff) : null)
			});
		});

		// 消耗品
		C.consumables.forEach(function (r) {
			var idx = B.findBytes(B.strBytes(r.tag));
			var valueOff = (idx >= 0) ? idx + r.tag.length + C.itemValueDelta : null;
			res.items.push({
				key: r.key,
				label: r.label,
				off: valueOff,
				val: (valueOff !== null ? B.readU16(valueOff) : null)
			});
		});

		return res;
	}

	NS.parser = {
		parseCurrency: parseCurrency,
		findQuestCount: findQuestCount,
		findItemVal: findItemVal,
		findStoneVal: findStoneVal,
		parseSave: parseSave
	};
})(window.DS2 = window.DS2 || {});
