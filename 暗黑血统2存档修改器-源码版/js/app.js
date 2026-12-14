/**
 * 启动与交互：读档、恢复原值、存档兼容转换、事件绑定。
 */
(function(NS) {
	'use strict';

	var S = NS.state;
	var B = NS.bytes;
	var C = NS.config;

	/* ================= 读档 ================= */

	function loadFile(file) {
		if (!file) return;
		S.fileName = file.name;

		var reader = new FileReader();
		reader.onload = function(ev) {
			try {
				S.bytes = new Uint8Array(ev.target.result);
				S.original = NS.parser.parseSave();

				// 读档瞬间留一份快照：备份文件与"恢复为原值"都靠它
				S.original.rawBytes = new Uint8Array(S.bytes.length);
				S.original.rawBytes.set(S.bytes);

				// 货币块是唯一可靠的"这是不是 DS2 存档"判据
				if (!S.original.currency) {
					throw new Error('未能定位货币块，可能不是有效的 Darksiders II 存档');
				}

				document.getElementById('fiName').textContent = S.fileName;
				document.getElementById('fiSize').textContent = (S.bytes.length / 1024).toFixed(1) + ' KB';
				document.getElementById('fiStatus').textContent = '解析成功';
				document.getElementById('fileinfo').classList.add('show');

				NS.ui.render(S.original);
				document.getElementById('editing').classList.add('show');
				document.getElementById('btnSave').disabled = false;
				NS.ui.setStatus('ok', '存档解析完成，可开始修改。');
			} catch (err) {
				NS.ui.setStatus('err', '解析失败：' + err.message);
				document.getElementById('fileinfo').classList.remove('show');
				document.getElementById('editing').classList.remove('show');
				document.getElementById('btnSave').disabled = true;
			}
		};
		reader.onerror = function() {
			NS.ui.setStatus('err', '读取文件失败，请重试。');
		};
		reader.readAsArrayBuffer(file);
	}

	/**
	 * 恢复为读档时的数值：只还原内存副本并重画界面，不碰磁盘文件。
	 */
	function resetForm() {
		if (!S.original) return;
		S.bytes.set(S.original.rawBytes);
		S.original = NS.parser.parseSave();
		S.original.rawBytes = S.bytes.slice();
		NS.ui.render(S.original);
		NS.ui.setStatus('ok', '已恢复为读取时的原始数值（尚未保存到文件）。');
	}

	/* ================= 存档兼容转换 ================= */

	// 别人的存档读不出来，是因为文件头绑定了账号的机器标识。
	// 只把这 6 字节换成自己的，其余一个字节都不动。
	var myTagBytes = null;
	var theirBuf = null;
	var theirName = '';

	function readAsBytes(file, cb) {
		var reader = new FileReader();
		reader.onload = function(ev) {
			cb(new Uint8Array(ev.target.result));
		};
		reader.onerror = function() {
			NS.ui.setStatus('err', '读取文件失败，请重试。');
		};
		reader.readAsArrayBuffer(file);
	}

	function extractTag(buf) {
		if (!buf || buf.length <= C.offsets.tagMin) return null;
		return B.bytesHex(buf, C.offsets.tagStart, C.offsets.tagLen);
	}

	function writeTag(dst, tagBytes) {
		for (var i = 0; i < C.offsets.tagLen; i++) dst[C.offsets.tagStart + i] = tagBytes[i];
	}

	function bindCompat() {
		document.getElementById('btnMySave').addEventListener('click', function() {
			document.getElementById('mySaveInput').click();
		});

		document.getElementById('mySaveInput').addEventListener('change', function() {
			var f = this.files[0];
			this.value = '';
			if (!f) return;
			readAsBytes(f, function(buf) {
				var tag = extractTag(buf);
				if (!tag) {
					NS.ui.setStatus('err', '无法从该存档读取标识（文件过短），请确认是有效的 .dsav 存档。');
					return;
				}
				myTagBytes = buf.slice(C.offsets.tagStart, C.offsets.tagStart + C.offsets.tagLen);
				document.getElementById('myTag').textContent = tag;
				NS.ui.setStatus('ok', '已提取「我的存档」标识：' + tag + '（0x2F~0x34）。');
			});
		});

		document.getElementById('btnTheirSave').addEventListener('click', function() {
			document.getElementById('theirSaveInput').click();
		});

		document.getElementById('theirSaveInput').addEventListener('change', function() {
			var f = this.files[0];
			this.value = '';
			if (!f) return;
			theirName = f.name;
			readAsBytes(f, function(buf) {
				if (buf.length <= C.offsets.tagMin) {
					NS.ui.setStatus('err', '存档文件过短，可能不是有效的 .dsav 存档。');
					return;
				}
				theirBuf = buf;
				document.getElementById('theirName').textContent = theirName;
				document.getElementById('theirTag').textContent = extractTag(buf);
				NS.ui.setStatus('ok', '已载入「别人的存档」：' + theirName + '，原标识 ' + extractTag(buf) + '。');
			});
		});

		document.getElementById('btnConvert').addEventListener('click', function() {
			if (!myTagBytes) {
				NS.ui.setStatus('err', '请先在第 ① 步载入「我的存档」。');
				return;
			}
			if (!theirBuf) {
				NS.ui.setStatus('err', '请先在第 ② 步载入「别人的存档」。');
				return;
			}
			var out = new Uint8Array(theirBuf.length);
			out.set(theirBuf);
			writeTag(out, myTagBytes);
			var baseName = theirName.replace(/\.dsav$/i, '');
			NS.ui.download(new Blob([out], {
				type: 'application/octet-stream'
			}), baseName + '.dsav');
			NS.ui.setStatus('ok', '转换完成：已将「' + theirName + '」的 0x2F~0x34 改写为你的标识（' +
				B.bytesHex(myTagBytes, 0, C.offsets.tagLen) + '），文件已下载。覆盖到你的存档目录即可使用。');
		});
	}

	/* ================= 事件绑定 ================= */

	function bindMain() {
		document.getElementById('btnIntroOk').addEventListener('click', function() {
			document.getElementById('introMask').classList.add('hide');
		});

		var dz = document.getElementById('dropzone');
		var fi = document.getElementById('fileInput');

		dz.addEventListener('click', function() {
			fi.click();
		});
		fi.addEventListener('change', function() {
			loadFile(fi.files[0]);
			fi.value = '';
		});

		['dragenter', 'dragover'].forEach(function(ev) {
			dz.addEventListener(ev, function(e) {
				e.preventDefault();
				dz.classList.add('over');
			});
		});
		['dragleave', 'drop'].forEach(function(ev) {
			dz.addEventListener(ev, function(e) {
				e.preventDefault();
				dz.classList.remove('over');
			});
		});
		dz.addEventListener('drop', function(e) {
			var f = e.dataTransfer.files && e.dataTransfer.files[0];
			if (f) loadFile(f);
		});

		document.getElementById('btnSave').addEventListener('click', NS.writer.saveFile);
		document.getElementById('btnReset').addEventListener('click', resetForm);
		document.getElementById('btnSave').disabled = true;
	}

	bindCompat();
	bindMain();

	NS.app = {
		loadFile: loadFile,
		resetForm: resetForm
	};
})(window.DS2 = window.DS2 || {});