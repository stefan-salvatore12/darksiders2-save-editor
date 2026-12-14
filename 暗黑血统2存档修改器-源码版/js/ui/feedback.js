/**
 * 界面反馈：状态条与文件下载。
 */
(function(NS) {
	'use strict';

	/** type: ok | err */
	function setStatus(type, msg) {
		var s = document.getElementById('status');
		s.className = 'show ' + type;
		s.textContent = msg;
	}

	/** 触发浏览器下载，400ms 后回收 objectURL */
	function download(blob, name) {
		var a = document.createElement('a');
		a.href = URL.createObjectURL(blob);
		a.download = name;
		document.body.appendChild(a);
		a.click();
		setTimeout(function() {
			URL.revokeObjectURL(a.href);
			a.remove();
		}, 400);
	}

	NS.ui = NS.ui || {};
	NS.ui.setStatus = setStatus;
	NS.ui.download = download;
})(window.DS2 = window.DS2 || {});