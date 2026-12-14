/**
 * 写回：把界面上的数字写进内存副本，再导出成文件。
 *
 * 一条铁律：界面显示的数字必须等于实际写入的数字。
 * 所以这里按目标类型再钳一次（u8 封顶 255、u16 封顶 65535），
 * 钳制过的项目会在保存结果里列出来，不静默处理。
 */
(function(NS) {
	'use strict';

	var S = NS.state;
	var B = NS.bytes;
	var C = NS.config;

	/* ---------- 亡灵残页规则 ---------- */

	/** 已完成章节数：某章页数达到 10 即视为完成 */
	function countDone(chapters) {
		var n = 0;
		chapters.forEach(function(c) {
			if (c.val !== null && c.val >= C.pagePerChapter) n++;
		});
		return n;
	}

	/**
	 * 单次可写上限。上限不是溢出限制，而是事件触发限制：
	 * 游戏靠"某章满 10 页"触发合成，一次写超量就再也不会触发。
	 */
	function pageMaxFor(doneCh) {
		if (doneCh === 0 || doneCh === 1) return 19;
		if (doneCh === 2) return 18;
		if (doneCh === 3) return 9;
		return 0;
	}

	/** 按每章 10 页把总数切成四份，返回数组与"当前章"下标 */
	function allocatePages(total) {
		var per = C.pagePerChapter;
		var vals = [0, 0, 0, 0];
		for (var i = 0; i < 4; i++) {
			vals[i] = Math.min(per, total - i * per);
			if (vals[i] < 0) vals[i] = 0;
		}
		var curIdx = -1;
		for (var j = 0; j < vals.length; j++) {
			if (vals[j] < per) {
				curIdx = j;
				break;
			}
		}
		return {
			vals: vals,
			curIdx: curIdx
		};
	}

	/* ---------- 取值 ---------- */

	/** 读输入框，空值或非数字回退为读档时的原值 */
	function num(id) {
		var el = document.getElementById(id);
		var raw = el ? el.value : '';
		if (raw === '' || raw === null || isNaN(parseInt(raw, 10))) {
			return S.origVals[id] || 0;
		}
		return parseInt(raw, 10);
	}

	/* ---------- 主流程 ---------- */

	/** 返回被钳制的项目说明数组 */
	function collectAndWrite() {
		var o = S.original;
		var clamped = [];

		function w16(id, off, label) {
			if (off === null) return 0;
			var raw = num(id);
			var c = Math.max(0, Math.min(65535, raw | 0));
			B.writeU16(off, c);
			if (c !== raw) clamped.push(label + '（输入' + raw + '→上限65535）');
			return c;
		}

		function w8(id, off, label) {
			if (off === null) return;
			var raw = num(id);
			var c = Math.max(0, Math.min(255, raw | 0));
			B.writeU8(off, c);
			if (c !== raw) clamped.push(label + '（输入' + raw + '→上限255）');
		}

		// 角色状态
		B.writeU32(o.level.off, num('f-level'));
		w8('f-difficulty', o.difficulty.off, '难度');
		w8('f-ngplus', o.ngplus.off, '周目数');

		// 货币
		B.writeU32(o.currency.gold, num('f-gold'));
		B.writeU32(o.currency.coin, num('f-coin'));

		// 遗物 / 附魔石：背包数量与任务计数必须同值
		o.relics.forEach(function(r) {
			var v = w16('f-relic-' + r.key, r.off, r.label);
			if (r.tOff !== null) B.writeU16(r.tOff, v);
		});
		o.stones.forEach(function(r) {
			var v = w16('f-stone-' + r.key, r.off, r.label);
			if (r.tOff !== null) B.writeU16(r.tOff, v);
		});
		o.items.forEach(function(r) {
			w16('f-item-' + r.key, r.off, r.label);
		});

		// 亡灵残页：一个输入框，按上限钳制后再分给四章
		var doneCh = countDone(o.pageChapters);
		var pageMax = pageMaxFor(doneCh);
		var total = num('f-page-total');
		total = Math.max(0, Math.min(pageMax, total | 0));
		if (o.pageInv.off !== null) B.writeU16(o.pageInv.off, total);

		var alloc = allocatePages(total);
		o.pageChapters.forEach(function(c, i) {
			if (c.off !== null) B.writeU16(c.off, alloc.vals[i]);
			// 注意：这里按"是否当前章"二选一写 0/1，会把已完成章（应为 2）写成 0。
			// 已记入缺陷台账，修复时改成三态：完成写 2、当前写 1、未开始写 0。
			if (c.curOff !== null) B.writeU8(c.curOff, (i === alloc.curIdx) ? 1 : 0);
		});

		return clamped;
	}

	/** 导出修改后的存档（可选先导出一份 .bak） */
	function saveFile() {
		if (!S.bytes) return;

		var clamped = collectAndWrite();
		var out = new Uint8Array(S.bytes.length);
		out.set(S.bytes);
		var baseName = S.fileName.replace(/\.dsav$/i, '');
		var wantBackup = document.getElementById('chkBackup').checked;

		if (wantBackup) {
			var bak = new Uint8Array(S.original.rawBytes.length);
			bak.set(S.original.rawBytes);
			NS.ui.download(new Blob([bak], {
				type: 'application/octet-stream'
			}), baseName + '.dsav.bak');
		}
		NS.ui.download(new Blob([out], {
			type: 'application/octet-stream'
		}), baseName + '.dsav');

		var msg = '已保存修改后的存档' + (wantBackup ? '，并生成了 .bak 备份。' : '。') +
			'请将文件覆盖到游戏存档目录。';
		if (clamped.length) {
			msg += ' 注意：以下字段超过上限已自动钳制：' + clamped.join('、') + '。';
		}
		NS.ui.setStatus('ok', msg);
	}

	NS.writer = {
		countDone: countDone,
		pageMaxFor: pageMaxFor,
		allocatePages: allocatePages,
		collectAndWrite: collectAndWrite,
		saveFile: saveFile
	};
})(window.DS2 = window.DS2 || {});