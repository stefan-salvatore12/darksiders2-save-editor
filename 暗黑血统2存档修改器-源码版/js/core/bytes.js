/**
 * 字节层：定位与读写。
 *
 * 全部读写都直接作用在 DS2.state.bytes 上，小端序，不做边界越界保护——
 * 调用方必须先用锚点确认偏移有效（parse 阶段已经把无效项置为 null）。
 */
(function(NS) {
	'use strict';

	var S = NS.state;

	/** 从 from 开始找字节串，找不到返回 -1 */
	function findBytes(pat, from) {
		var b = S.bytes;
		var n = b.length;
		var m = pat.length;
		for (var i = (from || 0); i <= n - m; i++) {
			var ok = true;
			for (var j = 0; j < m; j++) {
				if (b[i + j] !== pat[j]) {
					ok = false;
					break;
				}
			}
			if (ok) return i;
		}
		return -1;
	}

	/** 把字符串按 UTF-8 转成字节，用于与存档内的明文匹配 */
	function strBytes(s) {
		return new TextEncoder().encode(s);
	}

	function hex(off) {
		return '0x' + off.toString(16).toUpperCase().padStart(4, '0');
	}

	function readU8(o) {
		return S.bytes[o];
	}

	function readU16(o) {
		return S.bytes[o] | (S.bytes[o + 1] << 8);
	}

	function readU32(o) {
		var b = S.bytes;
		return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
	}

	function readF32(o) {
		var b = new Uint8Array(4);
		b[0] = S.bytes[o];
		b[1] = S.bytes[o + 1];
		b[2] = S.bytes[o + 2];
		b[3] = S.bytes[o + 3];
		return new DataView(b.buffer).getFloat32(0, true);
	}

	/** 返回 true 表示发生了钳制 */
	function writeU8(o, v) {
		var c = Math.max(0, Math.min(255, v | 0));
		S.bytes[o] = c;
		return c !== (v | 0);
	}

	function writeU16(o, v) {
		S.bytes[o] = v & 0xFF;
		S.bytes[o + 1] = (v >>> 8) & 0xFF;
	}

	function writeU32(o, v) {
		v = v >>> 0;
		S.bytes[o] = v & 0xFF;
		S.bytes[o + 1] = (v >>> 8) & 0xFF;
		S.bytes[o + 2] = (v >>> 16) & 0xFF;
		S.bytes[o + 3] = (v >>> 24) & 0xFF;
	}

	function writeF32(o, v) {
		var b = new Uint8Array(4);
		new DataView(b.buffer).setFloat32(0, v, true);
		S.bytes[o] = b[0];
		S.bytes[o + 1] = b[1];
		S.bytes[o + 2] = b[2];
		S.bytes[o + 3] = b[3];
	}

	/** 取一段字节的十六进制文本，如 "AE 27 7B 1A FF FF" */
	function bytesHex(arr, from, len) {
		var parts = [];
		for (var i = 0; i < len; i++) {
			parts.push(arr[from + i].toString(16).toUpperCase().padStart(2, '0'));
		}
		return parts.join(' ');
	}

	NS.bytes = {
		findBytes: findBytes,
		strBytes: strBytes,
		hex: hex,
		readU8: readU8,
		readU16: readU16,
		readU32: readU32,
		readF32: readF32,
		writeU8: writeU8,
		writeU16: writeU16,
		writeU32: writeU32,
		writeF32: writeF32,
		bytesHex: bytesHex
	};
})(window.DS2 = window.DS2 || {});