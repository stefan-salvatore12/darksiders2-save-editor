/**
 * 表格渲染：把解析结果铺成"项目 / 说明 / 数值"三列。
 *
 * 定位失败的字段仍然渲染，只是置灰并显示"未定位"——
 * 这通常意味着背包里还没有这件物品，不是工具坏了。
 */
(function(NS) {
	'use strict';

	var S = NS.state;
	var B = NS.bytes;
	var C = NS.config;

	var CELL_COUNT = 3;

	function el(tag, cls, text) {
		var e = document.createElement(tag);
		if (cls) e.className = cls;
		if (text !== undefined && text !== null) e.textContent = text;
		return e;
	}

	/** 分组标题行 */
	function grpRow(title) {
		var tr = el('tr', 'grp');
		var td = el('td', '', title);
		td.colSpan = CELL_COUNT;
		tr.appendChild(td);
		return tr;
	}

	/**
	 * 可编辑行。
	 * inputId 同时是取值键：写回时按同一 id 读，origVals 也按它记原值。
	 */
	function fieldRow(label, hint, inputId, off, value, opts) {
		opts = opts || {};
		var tr = el('tr');

		tr.appendChild(el('td', 'c-name', label));

		var tdHint = el('td', 'c-hint');
		tdHint.innerHTML = hint || '';
		tr.appendChild(tdHint);

		var tdVal = el('td', 'c-val');
		var inp = el('input');
		inp.type = 'number';
		inp.id = inputId;
		inp.step = opts.step || '1';
		if (opts.min !== undefined) inp.min = opts.min;
		if (opts.max !== undefined) inp.max = opts.max;
		inp.value = (value === null || value === undefined) ? '' : value;

		// 记原值，失焦时若为空或非数字就回退到它
		S.origVals[inputId] = (value === null || value === undefined) ? 0 : value;

		inp.addEventListener('blur', function() {
			var v = inp.value.trim();
			if (v === '' || isNaN(parseInt(v, 10))) {
				inp.value = S.origVals[inputId];
			}
		});

		// 键入阶段直接拦非数字，避免出现"看着改了、其实没写进去"
		inp.addEventListener('keydown', function(e) {
			var allowed = ['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown',
				'Tab', 'Enter', 'Escape', 'Home', 'End'
			];
			if (allowed.indexOf(e.key) >= 0) return;
			if (e.ctrlKey || e.metaKey) return;
			if (!/^[0-9]$/.test(e.key)) {
				e.preventDefault();
				alert('不支持该键入，请输入数字');
			}
		});

		if (opts.max !== undefined) {
			inp.addEventListener('input', function() {
				var v = parseFloat(inp.value);
				if (!isNaN(v) && v > opts.max) {
					inp.value = opts.max;
					alert('「' + label + '」超过上限 ' + opts.max + '，已自动调整为上限值。');
				}
			});
		}

		tdVal.appendChild(inp);
		tr.appendChild(tdVal);
		return tr;
	}

	/** 只读行：传一个现成的节点（如 <code>）进来展示 */
	function readOnlyRow(label, hint, tagEl) {
		var tr = el('tr');
		tr.appendChild(el('td', 'c-name', label));
		tr.appendChild(el('td', 'c-hint', hint || ''));
		var tdVal = el('td', 'c-val');
		tdVal.appendChild(tagEl);
		tr.appendChild(tdVal);
		return tr;
	}

	function render(o) {
		var body = document.getElementById('editBody');
		body.innerHTML = '';
		var L = C.limits;

		// ---- 角色状态 ----
		body.appendChild(grpRow('角色状态'));
		body.appendChild(fieldRow('等级', '最高 30 级，超过易导致存档崩溃', 'f-level',
			o.level.off, o.level.val, L.level));
		body.appendChild(fieldRow('难度', '1=简单 2=普通 3=启示录 4=梦魇；各版本翻译不同显示不同，梦魇为一命模式',
			'f-difficulty', o.difficulty.off, o.difficulty.val, L.difficulty));
		body.appendChild(fieldRow('周目数', '0=一周目，1=二周目', 'f-ngplus',
			o.ngplus.off, o.ngplus.val, L.ngplus));

		// ---- 货币与资源 ----
		body.appendChild(grpRow('货币与资源'));
		var c = o.currency;
		body.appendChild(fieldRow('金币', '以整数写入', 'f-gold', c.gold, B.readU32(c.gold), L.gold));
		body.appendChild(fieldRow('船夫硬币', '整数写入', 'f-coin', c.coin, B.readU32(c.coin), L.coin));

		// ---- 遗物 ----
		var NP = '背包携带数量，同时同步任务收集数；背包未持有则显示未定位（需先拾取1个该物品）';
		body.appendChild(grpRow('遗物'));
		o.relics.forEach(function(r) {
			body.appendChild(fieldRow(r.label, NP, 'f-relic-' + r.key, r.off, r.val, L.relic));
		});

		// ---- 附魔石 ----
		body.appendChild(grpRow('附魔石'));
		o.stones.forEach(function(r) {
			body.appendChild(fieldRow(r.label, NP, 'f-stone-' + r.key, r.off, r.val, L.stone));
		});

		// ---- 消耗品 ----
		body.appendChild(grpRow('消耗品'));
		o.items.forEach(function(r) {
			body.appendChild(fieldRow(r.label, '背包携带数量；背包未持有则显示未定位（需先拾取1个该物品）',
				'f-item-' + r.key, r.off, r.val, L.consumable));
		});

		// ---- 亡灵残页：单框，上限随已完成章数变化 ----
		body.appendChild(grpRow('亡灵残页'));
		var doneCh = NS.writer.countDone(o.pageChapters);
		var remainCh = 4 - doneCh;
		var pageMax = NS.writer.pageMaxFor(doneCh);
		var pageHint;
		if (remainCh === 0) {
			pageHint = '亡灵残页已收集完成，不可修改';
		} else {
			pageHint = '背包携带数量，同时同步任务收集数；背包未持有则显示未定位（需先拾取1个该物品）' +
				"<br><span style='color:#ff6b6b;font-weight:600'>当前已完成" + doneCh + '/4章，剩余' +
				remainCh + '章，本次最多可改' + pageMax + '页' +
				'<br>改多了游戏不触发合成事件导致无法拾取<br>改后进游戏捡1页即可自动合成1本整本</span>';
		}
		body.appendChild(fieldRow('亡灵残页', pageHint, 'f-page-total',
			o.pageInv.off, o.pageInv.val, {
				min: 0,
				max: pageMax
			}));

		// ---- 未定位字段置灰 ----
		[
			['relic', o.relics],
			['stone', o.stones],
			['item', o.items]
		].forEach(function(pair) {
			pair[1].forEach(function(r) {
				if (r.off === null) {
					var inp = document.getElementById('f-' + pair[0] + '-' + r.key);
					if (inp) {
						inp.disabled = true;
						inp.placeholder = '未定位';
					}
				}
			});
		});
		if (o.pageInv.off === null) {
			var inpPage = document.getElementById('f-page-total');
			if (inpPage) {
				inpPage.disabled = true;
				inpPage.placeholder = '未定位';
			}
		}
	}

	NS.ui = NS.ui || {};
	NS.ui.el = el;
	NS.ui.grpRow = grpRow;
	NS.ui.fieldRow = fieldRow;
	NS.ui.readOnlyRow = readOnlyRow;
	NS.ui.render = render;
})(window.DS2 = window.DS2 || {});