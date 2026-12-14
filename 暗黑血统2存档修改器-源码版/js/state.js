/**
 * 全局状态。整页只有一份，后面的模块都通过 DS2.state 读写。
 *
 * bytes 与 original.rawBytes 的区别：
 *   bytes            —— 可写的内存副本，所有修改都落在这里
 *   original.rawBytes —— 读档瞬间的快照，"恢复为原值"和生成 .bak 备份都用它
 */
(function(NS) {
	'use strict';

	NS.state = {
		bytes: null, // 当前存档字节 Uint8Array
		fileName: '', // 当前存档文件名
		original: null, // 解析结果：偏移映射 + 原值 + rawBytes 快照
		origVals: {} // 输入框 id -> 读档时的原值，空值/非数字时回退用
	};
})(window.DS2 = window.DS2 || {});