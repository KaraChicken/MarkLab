var At = Object.create, wt = Object.defineProperty, St = Object.getOwnPropertyDescriptor, Pt = Object.getOwnPropertyNames, Rt = Object.getPrototypeOf, pt = Object.prototype.hasOwnProperty, P = (t, r) => () => (r || (t((r = { exports: {} }).exports, r, r.exports), t = null), r.exports), vt = (t, r, s, e) => {
	if (r && typeof r == "object" || typeof r == "function") for (let n of Pt(r)) !pt.call(t, n) && n !== s && (e = St(r, n), wt(t, n, {
		get: e && e.get && !e.configurable ? e.get : () => r[n],
		enumerable: !e || e.enumerable
	}));
	return t;
}, Lt = (t, r, s) => (s = t != null ? At(Rt(t)) : {}, vt(r || !t || !t.__esModule || !pt.call(t, "default") ? wt(s, "default", {
	value: t,
	enumerable: !0
}) : s, t)), Ft = P(((t, r) => {
	r.exports = function() {
		return typeof Promise == "function" && Promise.prototype && Promise.prototype.then;
	};
})), K = P(((t) => {
	let r;
	const s = [
		0,
		26,
		44,
		70,
		100,
		134,
		172,
		196,
		242,
		292,
		346,
		404,
		466,
		532,
		581,
		655,
		733,
		815,
		901,
		991,
		1085,
		1156,
		1258,
		1364,
		1474,
		1588,
		1706,
		1828,
		1921,
		2051,
		2185,
		2323,
		2465,
		2611,
		2761,
		2876,
		3034,
		3196,
		3362,
		3532,
		3706
	];
	t.getSymbolSize = function(n) {
		if (!n) throw new Error("\"version\" cannot be null or undefined");
		if (n < 1 || n > 40) throw new Error("\"version\" should be in range from 1 to 40");
		return n * 4 + 17;
	}, t.getSymbolTotalCodewords = function(n) {
		return s[n];
	}, t.getBCHDigit = function(e) {
		let n = 0;
		for (; e !== 0;) n++, e >>>= 1;
		return n;
	}, t.setToSJISFunction = function(n) {
		if (typeof n != "function") throw new Error("\"toSJISFunc\" is not a valid function.");
		r = n;
	}, t.isKanjiModeEnabled = function() {
		return typeof r < "u";
	}, t.toSJIS = function(n) {
		return r(n);
	};
})), ot = P(((t) => {
	t.L = { bit: 1 }, t.M = { bit: 0 }, t.Q = { bit: 3 }, t.H = { bit: 2 };
	function r(s) {
		if (typeof s != "string") throw new Error("Param is not a string");
		switch (s.toLowerCase()) {
			case "l":
			case "low": return t.L;
			case "m":
			case "medium": return t.M;
			case "q":
			case "quartile": return t.Q;
			case "h":
			case "high": return t.H;
			default: throw new Error("Unknown EC Level: " + s);
		}
	}
	t.isValid = function(e) {
		return e && typeof e.bit < "u" && e.bit >= 0 && e.bit < 4;
	}, t.from = function(e, n) {
		if (t.isValid(e)) return e;
		try {
			return r(e);
		} catch {
			return n;
		}
	};
})), Dt = P(((t, r) => {
	function s() {
		this.buffer = [], this.length = 0;
	}
	s.prototype = {
		get: function(e) {
			const n = Math.floor(e / 8);
			return (this.buffer[n] >>> 7 - e % 8 & 1) === 1;
		},
		put: function(e, n) {
			for (let o = 0; o < n; o++) this.putBit((e >>> n - o - 1 & 1) === 1);
		},
		getLengthInBits: function() {
			return this.length;
		},
		putBit: function(e) {
			const n = Math.floor(this.length / 8);
			this.buffer.length <= n && this.buffer.push(0), e && (this.buffer[n] |= 128 >>> this.length % 8), this.length++;
		}
	}, r.exports = s;
})), kt = P(((t, r) => {
	function s(e) {
		if (!e || e < 1) throw new Error("BitMatrix size must be defined and greater than 0");
		this.size = e, this.data = new Uint8Array(e * e), this.reservedBit = new Uint8Array(e * e);
	}
	s.prototype.set = function(e, n, o, i) {
		const a = e * this.size + n;
		this.data[a] = o, i && (this.reservedBit[a] = !0);
	}, s.prototype.get = function(e, n) {
		return this.data[e * this.size + n];
	}, s.prototype.xor = function(e, n, o) {
		this.data[e * this.size + n] ^= o;
	}, s.prototype.isReserved = function(e, n) {
		return this.reservedBit[e * this.size + n];
	}, r.exports = s;
})), Ut = P(((t) => {
	const r = K().getSymbolSize;
	t.getRowColCoords = function(e) {
		if (e === 1) return [];
		const n = Math.floor(e / 7) + 2, o = r(e), i = o === 145 ? 26 : Math.ceil((o - 13) / (2 * n - 2)) * 2, a = [o - 7];
		for (let u = 1; u < n - 1; u++) a[u] = a[u - 1] - i;
		return a.push(6), a.reverse();
	}, t.getPositions = function(e) {
		const n = [], o = t.getRowColCoords(e), i = o.length;
		for (let a = 0; a < i; a++) for (let u = 0; u < i; u++) a === 0 && u === 0 || a === 0 && u === i - 1 || a === i - 1 && u === 0 || n.push([o[a], o[u]]);
		return n;
	};
})), Ot = P(((t) => {
	const r = K().getSymbolSize, s = 7;
	t.getPositions = function(n) {
		const o = r(n);
		return [
			[0, 0],
			[o - s, 0],
			[0, o - s]
		];
	};
})), zt = P(((t) => {
	t.Patterns = {
		PATTERN000: 0,
		PATTERN001: 1,
		PATTERN010: 2,
		PATTERN011: 3,
		PATTERN100: 4,
		PATTERN101: 5,
		PATTERN110: 6,
		PATTERN111: 7
	};
	const r = {
		N1: 3,
		N2: 3,
		N3: 40,
		N4: 10
	};
	t.isValid = function(n) {
		return n != null && n !== "" && !isNaN(n) && n >= 0 && n <= 7;
	}, t.from = function(n) {
		return t.isValid(n) ? parseInt(n, 10) : void 0;
	}, t.getPenaltyN1 = function(n) {
		const o = n.size;
		let i = 0, a = 0, u = 0, c = null, h = null;
		for (let g = 0; g < o; g++) {
			a = u = 0, c = h = null;
			for (let l = 0; l < o; l++) {
				let f = n.get(g, l);
				f === c ? a++ : (a >= 5 && (i += r.N1 + (a - 5)), c = f, a = 1), f = n.get(l, g), f === h ? u++ : (u >= 5 && (i += r.N1 + (u - 5)), h = f, u = 1);
			}
			a >= 5 && (i += r.N1 + (a - 5)), u >= 5 && (i += r.N1 + (u - 5));
		}
		return i;
	}, t.getPenaltyN2 = function(n) {
		const o = n.size;
		let i = 0;
		for (let a = 0; a < o - 1; a++) for (let u = 0; u < o - 1; u++) {
			const c = n.get(a, u) + n.get(a, u + 1) + n.get(a + 1, u) + n.get(a + 1, u + 1);
			(c === 4 || c === 0) && i++;
		}
		return i * r.N2;
	}, t.getPenaltyN3 = function(n) {
		const o = n.size;
		let i = 0, a = 0, u = 0;
		for (let c = 0; c < o; c++) {
			a = u = 0;
			for (let h = 0; h < o; h++) a = a << 1 & 2047 | n.get(c, h), h >= 10 && (a === 1488 || a === 93) && i++, u = u << 1 & 2047 | n.get(h, c), h >= 10 && (u === 1488 || u === 93) && i++;
		}
		return i * r.N3;
	}, t.getPenaltyN4 = function(n) {
		let o = 0;
		const i = n.data.length;
		for (let a = 0; a < i; a++) o += n.data[a];
		return Math.abs(Math.ceil(o * 100 / i / 5) - 10) * r.N4;
	};
	function s(e, n, o) {
		switch (e) {
			case t.Patterns.PATTERN000: return (n + o) % 2 === 0;
			case t.Patterns.PATTERN001: return n % 2 === 0;
			case t.Patterns.PATTERN010: return o % 3 === 0;
			case t.Patterns.PATTERN011: return (n + o) % 3 === 0;
			case t.Patterns.PATTERN100: return (Math.floor(n / 2) + Math.floor(o / 3)) % 2 === 0;
			case t.Patterns.PATTERN101: return n * o % 2 + n * o % 3 === 0;
			case t.Patterns.PATTERN110: return (n * o % 2 + n * o % 3) % 2 === 0;
			case t.Patterns.PATTERN111: return (n * o % 3 + (n + o) % 2) % 2 === 0;
			default: throw new Error("bad maskPattern:" + e);
		}
	}
	t.applyMask = function(n, o) {
		const i = o.size;
		for (let a = 0; a < i; a++) for (let u = 0; u < i; u++) o.isReserved(u, a) || o.xor(u, a, s(n, u, a));
	}, t.getBestMask = function(n, o) {
		const i = Object.keys(t.Patterns).length;
		let a = 0, u = 1 / 0;
		for (let c = 0; c < i; c++) {
			o(c), t.applyMask(c, n);
			const h = t.getPenaltyN1(n) + t.getPenaltyN2(n) + t.getPenaltyN3(n) + t.getPenaltyN4(n);
			t.applyMask(c, n), h < u && (u = h, a = c);
		}
		return a;
	};
})), Mt = P(((t) => {
	const r = ot(), s = [
		1,
		1,
		1,
		1,
		1,
		1,
		1,
		1,
		1,
		1,
		2,
		2,
		1,
		2,
		2,
		4,
		1,
		2,
		4,
		4,
		2,
		4,
		4,
		4,
		2,
		4,
		6,
		5,
		2,
		4,
		6,
		6,
		2,
		5,
		8,
		8,
		4,
		5,
		8,
		8,
		4,
		5,
		8,
		11,
		4,
		8,
		10,
		11,
		4,
		9,
		12,
		16,
		4,
		9,
		16,
		16,
		6,
		10,
		12,
		18,
		6,
		10,
		17,
		16,
		6,
		11,
		16,
		19,
		6,
		13,
		18,
		21,
		7,
		14,
		21,
		25,
		8,
		16,
		20,
		25,
		8,
		17,
		23,
		25,
		9,
		17,
		23,
		34,
		9,
		18,
		25,
		30,
		10,
		20,
		27,
		32,
		12,
		21,
		29,
		35,
		12,
		23,
		34,
		37,
		12,
		25,
		34,
		40,
		13,
		26,
		35,
		42,
		14,
		28,
		38,
		45,
		15,
		29,
		40,
		48,
		16,
		31,
		43,
		51,
		17,
		33,
		45,
		54,
		18,
		35,
		48,
		57,
		19,
		37,
		51,
		60,
		19,
		38,
		53,
		63,
		20,
		40,
		56,
		66,
		21,
		43,
		59,
		70,
		22,
		45,
		62,
		74,
		24,
		47,
		65,
		77,
		25,
		49,
		68,
		81
	], e = [
		7,
		10,
		13,
		17,
		10,
		16,
		22,
		28,
		15,
		26,
		36,
		44,
		20,
		36,
		52,
		64,
		26,
		48,
		72,
		88,
		36,
		64,
		96,
		112,
		40,
		72,
		108,
		130,
		48,
		88,
		132,
		156,
		60,
		110,
		160,
		192,
		72,
		130,
		192,
		224,
		80,
		150,
		224,
		264,
		96,
		176,
		260,
		308,
		104,
		198,
		288,
		352,
		120,
		216,
		320,
		384,
		132,
		240,
		360,
		432,
		144,
		280,
		408,
		480,
		168,
		308,
		448,
		532,
		180,
		338,
		504,
		588,
		196,
		364,
		546,
		650,
		224,
		416,
		600,
		700,
		224,
		442,
		644,
		750,
		252,
		476,
		690,
		816,
		270,
		504,
		750,
		900,
		300,
		560,
		810,
		960,
		312,
		588,
		870,
		1050,
		336,
		644,
		952,
		1110,
		360,
		700,
		1020,
		1200,
		390,
		728,
		1050,
		1260,
		420,
		784,
		1140,
		1350,
		450,
		812,
		1200,
		1440,
		480,
		868,
		1290,
		1530,
		510,
		924,
		1350,
		1620,
		540,
		980,
		1440,
		1710,
		570,
		1036,
		1530,
		1800,
		570,
		1064,
		1590,
		1890,
		600,
		1120,
		1680,
		1980,
		630,
		1204,
		1770,
		2100,
		660,
		1260,
		1860,
		2220,
		720,
		1316,
		1950,
		2310,
		750,
		1372,
		2040,
		2430
	];
	t.getBlocksCount = function(o, i) {
		switch (i) {
			case r.L: return s[(o - 1) * 4 + 0];
			case r.M: return s[(o - 1) * 4 + 1];
			case r.Q: return s[(o - 1) * 4 + 2];
			case r.H: return s[(o - 1) * 4 + 3];
			default: return;
		}
	}, t.getTotalCodewordsCount = function(o, i) {
		switch (i) {
			case r.L: return e[(o - 1) * 4 + 0];
			case r.M: return e[(o - 1) * 4 + 1];
			case r.Q: return e[(o - 1) * 4 + 2];
			case r.H: return e[(o - 1) * 4 + 3];
			default: return;
		}
	};
})), qt = P(((t) => {
	const r = /* @__PURE__ */ new Uint8Array(512), s = /* @__PURE__ */ new Uint8Array(256);
	(function() {
		let n = 1;
		for (let o = 0; o < 255; o++) r[o] = n, s[n] = o, n <<= 1, n & 256 && (n ^= 285);
		for (let o = 255; o < 512; o++) r[o] = r[o - 255];
	})(), t.log = function(n) {
		if (n < 1) throw new Error("log(" + n + ")");
		return s[n];
	}, t.exp = function(n) {
		return r[n];
	}, t.mul = function(n, o) {
		return n === 0 || o === 0 ? 0 : r[s[n] + s[o]];
	};
})), Kt = P(((t) => {
	const r = qt();
	t.mul = function(e, n) {
		const o = new Uint8Array(e.length + n.length - 1);
		for (let i = 0; i < e.length; i++) for (let a = 0; a < n.length; a++) o[i + a] ^= r.mul(e[i], n[a]);
		return o;
	}, t.mod = function(e, n) {
		let o = new Uint8Array(e);
		for (; o.length - n.length >= 0;) {
			const i = o[0];
			for (let u = 0; u < n.length; u++) o[u] ^= r.mul(n[u], i);
			let a = 0;
			for (; a < o.length && o[a] === 0;) a++;
			o = o.slice(a);
		}
		return o;
	}, t.generateECPolynomial = function(e) {
		let n = new Uint8Array([1]);
		for (let o = 0; o < e; o++) n = t.mul(n, new Uint8Array([1, r.exp(o)]));
		return n;
	};
})), Yt = P(((t, r) => {
	const s = Kt();
	function e(n) {
		this.genPoly = void 0, this.degree = n, this.degree && this.initialize(this.degree);
	}
	e.prototype.initialize = function(o) {
		this.degree = o, this.genPoly = s.generateECPolynomial(this.degree);
	}, e.prototype.encode = function(o) {
		if (!this.genPoly) throw new Error("Encoder not initialized");
		const i = new Uint8Array(o.length + this.degree);
		i.set(o);
		const a = s.mod(i, this.genPoly), u = this.degree - a.length;
		if (u > 0) {
			const c = new Uint8Array(this.degree);
			return c.set(a, u), c;
		}
		return a;
	}, r.exports = e;
})), yt = P(((t) => {
	t.isValid = function(s) {
		return !isNaN(s) && s >= 1 && s <= 40;
	};
})), Ct = P(((t) => {
	const r = "[0-9]+", s = "[A-Z $%*+\\-./:]+";
	let e = "(?:[u3000-u303F]|[u3040-u309F]|[u30A0-u30FF]|[uFF00-uFFEF]|[u4E00-u9FAF]|[u2605-u2606]|[u2190-u2195]|u203B|[u2010u2015u2018u2019u2025u2026u201Cu201Du2225u2260]|[u0391-u0451]|[u00A7u00A8u00B1u00B4u00D7u00F7])+";
	e = e.replace(/u/g, "\\u");
	const n = "(?:(?![A-Z0-9 $%*+\\-./:]|" + e + `)(?:.|[\r
]))+`;
	t.KANJI = new RegExp(e, "g"), t.BYTE_KANJI = /* @__PURE__ */ new RegExp("[^A-Z0-9 $%*+\\-./:]+", "g"), t.BYTE = new RegExp(n, "g"), t.NUMERIC = new RegExp(r, "g"), t.ALPHANUMERIC = new RegExp(s, "g");
	const o = new RegExp("^" + e + "$"), i = /* @__PURE__ */ new RegExp("^[0-9]+$"), a = /* @__PURE__ */ new RegExp("^[A-Z0-9 $%*+\\-./:]+$");
	t.testKanji = function(c) {
		return o.test(c);
	}, t.testNumeric = function(c) {
		return i.test(c);
	}, t.testAlphanumeric = function(c) {
		return a.test(c);
	};
})), Y = P(((t) => {
	const r = yt(), s = Ct();
	t.NUMERIC = {
		id: "Numeric",
		bit: 1,
		ccBits: [
			10,
			12,
			14
		]
	}, t.ALPHANUMERIC = {
		id: "Alphanumeric",
		bit: 2,
		ccBits: [
			9,
			11,
			13
		]
	}, t.BYTE = {
		id: "Byte",
		bit: 4,
		ccBits: [
			8,
			16,
			16
		]
	}, t.KANJI = {
		id: "Kanji",
		bit: 8,
		ccBits: [
			8,
			10,
			12
		]
	}, t.MIXED = { bit: -1 }, t.getCharCountIndicator = function(o, i) {
		if (!o.ccBits) throw new Error("Invalid mode: " + o);
		if (!r.isValid(i)) throw new Error("Invalid version: " + i);
		return i >= 1 && i < 10 ? o.ccBits[0] : i < 27 ? o.ccBits[1] : o.ccBits[2];
	}, t.getBestModeForData = function(o) {
		return s.testNumeric(o) ? t.NUMERIC : s.testAlphanumeric(o) ? t.ALPHANUMERIC : s.testKanji(o) ? t.KANJI : t.BYTE;
	}, t.toString = function(o) {
		if (o && o.id) return o.id;
		throw new Error("Invalid mode");
	}, t.isValid = function(o) {
		return o && o.bit && o.ccBits;
	};
	function e(n) {
		if (typeof n != "string") throw new Error("Param is not a string");
		switch (n.toLowerCase()) {
			case "numeric": return t.NUMERIC;
			case "alphanumeric": return t.ALPHANUMERIC;
			case "kanji": return t.KANJI;
			case "byte": return t.BYTE;
			default: throw new Error("Unknown mode: " + n);
		}
	}
	t.from = function(o, i) {
		if (t.isValid(o)) return o;
		try {
			return e(o);
		} catch {
			return i;
		}
	};
})), Jt = P(((t) => {
	const r = K(), s = Mt(), e = ot(), n = Y(), o = yt(), i = 7973, a = r.getBCHDigit(i);
	function u(l, f, m) {
		for (let y = 1; y <= 40; y++) if (f <= t.getCapacity(y, m, l)) return y;
	}
	function c(l, f) {
		return n.getCharCountIndicator(l, f) + 4;
	}
	function h(l, f) {
		let m = 0;
		return l.forEach(function(y) {
			const S = c(y.mode, f);
			m += S + y.getBitsLength();
		}), m;
	}
	function g(l, f) {
		for (let m = 1; m <= 40; m++) if (h(l, m) <= t.getCapacity(m, f, n.MIXED)) return m;
	}
	t.from = function(f, m) {
		return o.isValid(f) ? parseInt(f, 10) : m;
	}, t.getCapacity = function(f, m, y) {
		if (!o.isValid(f)) throw new Error("Invalid QR Code version");
		typeof y > "u" && (y = n.BYTE);
		const S = (r.getSymbolTotalCodewords(f) - s.getTotalCodewordsCount(f, m)) * 8;
		if (y === n.MIXED) return S;
		const d = S - c(y, f);
		switch (y) {
			case n.NUMERIC: return Math.floor(d / 10 * 3);
			case n.ALPHANUMERIC: return Math.floor(d / 11 * 2);
			case n.KANJI: return Math.floor(d / 13);
			case n.BYTE:
			default: return Math.floor(d / 8);
		}
	}, t.getBestVersionForData = function(f, m) {
		let y;
		const S = e.from(m, e.M);
		if (Array.isArray(f)) {
			if (f.length > 1) return g(f, S);
			if (f.length === 0) return 1;
			y = f[0];
		} else y = f;
		return u(y.mode, y.getLength(), S);
	}, t.getEncodedBits = function(f) {
		if (!o.isValid(f) || f < 7) throw new Error("Invalid QR Code version");
		let m = f << 12;
		for (; r.getBCHDigit(m) - a >= 0;) m ^= i << r.getBCHDigit(m) - a;
		return f << 12 | m;
	};
})), Vt = P(((t) => {
	const r = K(), s = 1335, e = 21522, n = r.getBCHDigit(s);
	t.getEncodedBits = function(i, a) {
		const u = i.bit << 3 | a;
		let c = u << 10;
		for (; r.getBCHDigit(c) - n >= 0;) c ^= s << r.getBCHDigit(c) - n;
		return (u << 10 | c) ^ e;
	};
})), Ht = P(((t, r) => {
	const s = Y();
	function e(n) {
		this.mode = s.NUMERIC, this.data = n.toString();
	}
	e.getBitsLength = function(o) {
		return 10 * Math.floor(o / 3) + (o % 3 ? o % 3 * 3 + 1 : 0);
	}, e.prototype.getLength = function() {
		return this.data.length;
	}, e.prototype.getBitsLength = function() {
		return e.getBitsLength(this.data.length);
	}, e.prototype.write = function(o) {
		let i, a, u;
		for (i = 0; i + 3 <= this.data.length; i += 3) a = this.data.substr(i, 3), u = parseInt(a, 10), o.put(u, 10);
		const c = this.data.length - i;
		c > 0 && (a = this.data.substr(i), u = parseInt(a, 10), o.put(u, c * 3 + 1));
	}, r.exports = e;
})), jt = P(((t, r) => {
	const s = Y(), e = [
		"0",
		"1",
		"2",
		"3",
		"4",
		"5",
		"6",
		"7",
		"8",
		"9",
		"A",
		"B",
		"C",
		"D",
		"E",
		"F",
		"G",
		"H",
		"I",
		"J",
		"K",
		"L",
		"M",
		"N",
		"O",
		"P",
		"Q",
		"R",
		"S",
		"T",
		"U",
		"V",
		"W",
		"X",
		"Y",
		"Z",
		" ",
		"$",
		"%",
		"*",
		"+",
		"-",
		".",
		"/",
		":"
	];
	function n(o) {
		this.mode = s.ALPHANUMERIC, this.data = o;
	}
	n.getBitsLength = function(i) {
		return 11 * Math.floor(i / 2) + 6 * (i % 2);
	}, n.prototype.getLength = function() {
		return this.data.length;
	}, n.prototype.getBitsLength = function() {
		return n.getBitsLength(this.data.length);
	}, n.prototype.write = function(i) {
		let a = 0;
		for (; a + 2 <= this.data.length; a += 2) {
			let u = e.indexOf(this.data[a]) * 45;
			u += e.indexOf(this.data[a + 1]), i.put(u, 11);
		}
		this.data.length % 2 && i.put(e.indexOf(this.data[a]), 6);
	}, r.exports = n;
})), $t = P(((t, r) => {
	const s = Y();
	function e(n) {
		this.mode = s.BYTE, typeof n == "string" ? this.data = new TextEncoder().encode(n) : this.data = new Uint8Array(n);
	}
	e.getBitsLength = function(o) {
		return o * 8;
	}, e.prototype.getLength = function() {
		return this.data.length;
	}, e.prototype.getBitsLength = function() {
		return e.getBitsLength(this.data.length);
	}, e.prototype.write = function(n) {
		for (let o = 0, i = this.data.length; o < i; o++) n.put(this.data[o], 8);
	}, r.exports = e;
})), Wt = P(((t, r) => {
	const s = Y(), e = K();
	function n(o) {
		this.mode = s.KANJI, this.data = o;
	}
	n.getBitsLength = function(i) {
		return i * 13;
	}, n.prototype.getLength = function() {
		return this.data.length;
	}, n.prototype.getBitsLength = function() {
		return n.getBitsLength(this.data.length);
	}, n.prototype.write = function(o) {
		let i = 0;
		for (; i < this.data.length; i++) {
			let a = e.toSJIS(this.data[i]);
			if (a >= 33088 && a <= 40956) a -= 33088;
			else if (a >= 57408 && a <= 60351) a -= 49472;
			else throw new Error("Invalid SJIS character: " + this.data[i] + `
Make sure your charset is UTF-8`);
			a = (a >>> 8 & 255) * 192 + (a & 255), o.put(a, 13);
		}
	}, r.exports = n;
})), Gt = P(((t, r) => {
	var s = {
		single_source_shortest_paths: function(e, n, o) {
			var i = {}, a = {};
			a[n] = 0;
			var u = s.PriorityQueue.make();
			u.push(n, 0);
			for (var c, h, g, l, f, m, y, S, d; !u.empty();) {
				c = u.pop(), h = c.value, l = c.cost, f = e[h] || {};
				for (g in f) f.hasOwnProperty(g) && (m = f[g], y = l + m, S = a[g], d = typeof a[g] > "u", (d || S > y) && (a[g] = y, u.push(g, y), i[g] = h));
			}
			if (typeof o < "u" && typeof a[o] > "u") {
				var b = [
					"Could not find a path from ",
					n,
					" to ",
					o,
					"."
				].join("");
				throw new Error(b);
			}
			return i;
		},
		extract_shortest_path_from_predecessor_list: function(e, n) {
			for (var o = [], i = n; i;) o.push(i), e[i], i = e[i];
			return o.reverse(), o;
		},
		find_path: function(e, n, o) {
			var i = s.single_source_shortest_paths(e, n, o);
			return s.extract_shortest_path_from_predecessor_list(i, o);
		},
		PriorityQueue: {
			make: function(e) {
				var n = s.PriorityQueue, o = {}, i;
				e = e || {};
				for (i in n) n.hasOwnProperty(i) && (o[i] = n[i]);
				return o.queue = [], o.sorter = e.sorter || n.default_sorter, o;
			},
			default_sorter: function(e, n) {
				return e.cost - n.cost;
			},
			push: function(e, n) {
				var o = {
					value: e,
					cost: n
				};
				this.queue.push(o), this.queue.sort(this.sorter);
			},
			pop: function() {
				return this.queue.shift();
			},
			empty: function() {
				return this.queue.length === 0;
			}
		}
	};
	typeof r < "u" && (r.exports = s);
})), Qt = P(((t) => {
	const r = Y(), s = Ht(), e = jt(), n = $t(), o = Wt(), i = Ct(), a = K(), u = Gt();
	function c(d) {
		return unescape(encodeURIComponent(d)).length;
	}
	function h(d, b, N) {
		const E = [];
		let R;
		for (; (R = d.exec(N)) !== null;) E.push({
			data: R[0],
			index: R.index,
			mode: b,
			length: R[0].length
		});
		return E;
	}
	function g(d) {
		const b = h(i.NUMERIC, r.NUMERIC, d), N = h(i.ALPHANUMERIC, r.ALPHANUMERIC, d);
		let E, R;
		return a.isKanjiModeEnabled() ? (E = h(i.BYTE, r.BYTE, d), R = h(i.KANJI, r.KANJI, d)) : (E = h(i.BYTE_KANJI, r.BYTE, d), R = []), b.concat(N, E, R).sort(function(v, p) {
			return v.index - p.index;
		}).map(function(v) {
			return {
				data: v.data,
				mode: v.mode,
				length: v.length
			};
		});
	}
	function l(d, b) {
		switch (b) {
			case r.NUMERIC: return s.getBitsLength(d);
			case r.ALPHANUMERIC: return e.getBitsLength(d);
			case r.KANJI: return o.getBitsLength(d);
			case r.BYTE: return n.getBitsLength(d);
		}
	}
	function f(d) {
		return d.reduce(function(b, N) {
			const E = b.length - 1 >= 0 ? b[b.length - 1] : null;
			return E && E.mode === N.mode ? (b[b.length - 1].data += N.data, b) : (b.push(N), b);
		}, []);
	}
	function m(d) {
		const b = [];
		for (let N = 0; N < d.length; N++) {
			const E = d[N];
			switch (E.mode) {
				case r.NUMERIC:
					b.push([
						E,
						{
							data: E.data,
							mode: r.ALPHANUMERIC,
							length: E.length
						},
						{
							data: E.data,
							mode: r.BYTE,
							length: E.length
						}
					]);
					break;
				case r.ALPHANUMERIC:
					b.push([E, {
						data: E.data,
						mode: r.BYTE,
						length: E.length
					}]);
					break;
				case r.KANJI:
					b.push([E, {
						data: E.data,
						mode: r.BYTE,
						length: c(E.data)
					}]);
					break;
				case r.BYTE: b.push([{
					data: E.data,
					mode: r.BYTE,
					length: c(E.data)
				}]);
			}
		}
		return b;
	}
	function y(d, b) {
		const N = {}, E = { start: {} };
		let R = ["start"];
		for (let v = 0; v < d.length; v++) {
			const p = d[v], _ = [];
			for (let B = 0; B < p.length; B++) {
				const w = p[B], T = "" + v + B;
				_.push(T), N[T] = {
					node: w,
					lastCount: 0
				}, E[T] = {};
				for (let M = 0; M < R.length; M++) {
					const C = R[M];
					N[C] && N[C].node.mode === w.mode ? (E[C][T] = l(N[C].lastCount + w.length, w.mode) - l(N[C].lastCount, w.mode), N[C].lastCount += w.length) : (N[C] && (N[C].lastCount = w.length), E[C][T] = l(w.length, w.mode) + 4 + r.getCharCountIndicator(w.mode, b));
				}
			}
			R = _;
		}
		for (let v = 0; v < R.length; v++) E[R[v]].end = 0;
		return {
			map: E,
			table: N
		};
	}
	function S(d, b) {
		let N;
		const E = r.getBestModeForData(d);
		if (N = r.from(b, E), N !== r.BYTE && N.bit < E.bit) throw new Error("\"" + d + "\" cannot be encoded with mode " + r.toString(N) + `.
 Suggested mode is: ` + r.toString(E));
		switch (N === r.KANJI && !a.isKanjiModeEnabled() && (N = r.BYTE), N) {
			case r.NUMERIC: return new s(d);
			case r.ALPHANUMERIC: return new e(d);
			case r.KANJI: return new o(d);
			case r.BYTE: return new n(d);
		}
	}
	t.fromArray = function(b) {
		return b.reduce(function(N, E) {
			return typeof E == "string" ? N.push(S(E, null)) : E.data && N.push(S(E.data, E.mode)), N;
		}, []);
	}, t.fromString = function(b, N) {
		const E = y(m(g(b, a.isKanjiModeEnabled())), N), R = u.find_path(E.map, "start", "end"), v = [];
		for (let p = 1; p < R.length - 1; p++) v.push(E.table[R[p]].node);
		return t.fromArray(f(v));
	}, t.rawSplit = function(b) {
		return t.fromArray(g(b, a.isKanjiModeEnabled()));
	};
})), Xt = P(((t) => {
	const r = K(), s = ot(), e = Dt(), n = kt(), o = Ut(), i = Ot(), a = zt(), u = Mt(), c = Yt(), h = Jt(), g = Vt(), l = Y(), f = Qt();
	function m(p, _) {
		const B = p.size, w = i.getPositions(_);
		for (let T = 0; T < w.length; T++) {
			const M = w[T][0], C = w[T][1];
			for (let I = -1; I <= 7; I++) if (!(M + I <= -1 || B <= M + I)) for (let A = -1; A <= 7; A++) C + A <= -1 || B <= C + A || (I >= 0 && I <= 6 && (A === 0 || A === 6) || A >= 0 && A <= 6 && (I === 0 || I === 6) || I >= 2 && I <= 4 && A >= 2 && A <= 4 ? p.set(M + I, C + A, !0, !0) : p.set(M + I, C + A, !1, !0));
		}
	}
	function y(p) {
		const _ = p.size;
		for (let B = 8; B < _ - 8; B++) {
			const w = B % 2 === 0;
			p.set(B, 6, w, !0), p.set(6, B, w, !0);
		}
	}
	function S(p, _) {
		const B = o.getPositions(_);
		for (let w = 0; w < B.length; w++) {
			const T = B[w][0], M = B[w][1];
			for (let C = -2; C <= 2; C++) for (let I = -2; I <= 2; I++) C === -2 || C === 2 || I === -2 || I === 2 || C === 0 && I === 0 ? p.set(T + C, M + I, !0, !0) : p.set(T + C, M + I, !1, !0);
		}
	}
	function d(p, _) {
		const B = p.size, w = h.getEncodedBits(_);
		let T, M, C;
		for (let I = 0; I < 18; I++) T = Math.floor(I / 3), M = I % 3 + B - 8 - 3, C = (w >> I & 1) === 1, p.set(T, M, C, !0), p.set(M, T, C, !0);
	}
	function b(p, _, B) {
		const w = p.size, T = g.getEncodedBits(_, B);
		let M, C;
		for (M = 0; M < 15; M++) C = (T >> M & 1) === 1, M < 6 ? p.set(M, 8, C, !0) : M < 8 ? p.set(M + 1, 8, C, !0) : p.set(w - 15 + M, 8, C, !0), M < 8 ? p.set(8, w - M - 1, C, !0) : M < 9 ? p.set(8, 15 - M - 1 + 1, C, !0) : p.set(8, 15 - M - 1, C, !0);
		p.set(w - 8, 8, 1, !0);
	}
	function N(p, _) {
		const B = p.size;
		let w = -1, T = B - 1, M = 7, C = 0;
		for (let I = B - 1; I > 0; I -= 2) for (I === 6 && I--;;) {
			for (let A = 0; A < 2; A++) if (!p.isReserved(T, I - A)) {
				let k = !1;
				C < _.length && (k = (_[C] >>> M & 1) === 1), p.set(T, I - A, k), M--, M === -1 && (C++, M = 7);
			}
			if (T += w, T < 0 || B <= T) {
				T -= w, w = -w;
				break;
			}
		}
	}
	function E(p, _, B) {
		const w = new e();
		B.forEach(function(C) {
			w.put(C.mode.bit, 4), w.put(C.getLength(), l.getCharCountIndicator(C.mode, p)), C.write(w);
		});
		const T = (r.getSymbolTotalCodewords(p) - u.getTotalCodewordsCount(p, _)) * 8;
		for (w.getLengthInBits() + 4 <= T && w.put(0, 4); w.getLengthInBits() % 8 !== 0;) w.putBit(0);
		const M = (T - w.getLengthInBits()) / 8;
		for (let C = 0; C < M; C++) w.put(C % 2 ? 17 : 236, 8);
		return R(w, p, _);
	}
	function R(p, _, B) {
		const w = r.getSymbolTotalCodewords(_), T = w - u.getTotalCodewordsCount(_, B), M = u.getBlocksCount(_, B), C = M - w % M, I = Math.floor(w / M), A = Math.floor(T / M), k = A + 1, H = I - A, Tt = new c(H);
		let G = 0;
		const j = new Array(M), rt = new Array(M);
		let Q = 0;
		const It = new Uint8Array(p.buffer);
		for (let J = 0; J < M; J++) {
			const x = J < C ? A : k;
			j[J] = It.slice(G, G + x), rt[J] = Tt.encode(j[J]), G += x, Q = Math.max(Q, x);
		}
		const X = new Uint8Array(w);
		let it = 0, F, D;
		for (F = 0; F < Q; F++) for (D = 0; D < M; D++) F < j[D].length && (X[it++] = j[D][F]);
		for (F = 0; F < H; F++) for (D = 0; D < M; D++) X[it++] = rt[D][F];
		return X;
	}
	function v(p, _, B, w) {
		let T;
		if (Array.isArray(p)) T = f.fromArray(p);
		else if (typeof p == "string") {
			let k = _;
			if (!k) {
				const H = f.rawSplit(p);
				k = h.getBestVersionForData(H, B);
			}
			T = f.fromString(p, k || 40);
		} else throw new Error("Invalid data");
		const M = h.getBestVersionForData(T, B);
		if (!M) throw new Error("The amount of data is too big to be stored in a QR Code");
		if (!_) _ = M;
		else if (_ < M) throw new Error(`
The chosen QR Code version cannot contain this amount of data.
Minimum version required to store current data is: ` + M + `.
`);
		const C = E(_, B, T), I = r.getSymbolSize(_), A = new n(I);
		return m(A, _), y(A), S(A, _), b(A, B, 0), _ >= 7 && d(A, _), N(A, C), isNaN(w) && (w = a.getBestMask(A, b.bind(null, A, B))), a.applyMask(w, A), b(A, B, w), {
			modules: A,
			version: _,
			errorCorrectionLevel: B,
			maskPattern: w,
			segments: T
		};
	}
	t.create = function(_, B) {
		if (typeof _ > "u" || _ === "") throw new Error("No input text");
		let w = s.M, T, M;
		return typeof B < "u" && (w = s.from(B.errorCorrectionLevel, s.M), T = h.from(B.version), M = a.from(B.maskPattern), B.toSJISFunc && r.setToSJISFunction(B.toSJISFunc)), v(_, T, w, M);
	};
})), Et = P(((t) => {
	function r(s) {
		if (typeof s == "number" && (s = s.toString()), typeof s != "string") throw new Error("Color should be defined as hex string");
		let e = s.slice().replace("#", "").split("");
		if (e.length < 3 || e.length === 5 || e.length > 8) throw new Error("Invalid hex color: " + s);
		(e.length === 3 || e.length === 4) && (e = Array.prototype.concat.apply([], e.map(function(o) {
			return [o, o];
		}))), e.length === 6 && e.push("F", "F");
		const n = parseInt(e.join(""), 16);
		return {
			r: n >> 24 & 255,
			g: n >> 16 & 255,
			b: n >> 8 & 255,
			a: n & 255,
			hex: "#" + e.slice(0, 6).join("")
		};
	}
	t.getOptions = function(e) {
		e || (e = {}), e.color || (e.color = {});
		const n = typeof e.margin > "u" || e.margin === null || e.margin < 0 ? 4 : e.margin, o = e.width && e.width >= 21 ? e.width : void 0, i = e.scale || 4;
		return {
			width: o,
			scale: o ? 4 : i,
			margin: n,
			color: {
				dark: r(e.color.dark || "#000000ff"),
				light: r(e.color.light || "#ffffffff")
			},
			type: e.type,
			rendererOpts: e.rendererOpts || {}
		};
	}, t.getScale = function(e, n) {
		return n.width && n.width >= e + n.margin * 2 ? n.width / (e + n.margin * 2) : n.scale;
	}, t.getImageWidth = function(e, n) {
		const o = t.getScale(e, n);
		return Math.floor((e + n.margin * 2) * o);
	}, t.qrToImageData = function(e, n, o) {
		const i = n.modules.size, a = n.modules.data, u = t.getScale(i, o), c = Math.floor((i + o.margin * 2) * u), h = o.margin * u, g = [o.color.light, o.color.dark];
		for (let l = 0; l < c; l++) for (let f = 0; f < c; f++) {
			let m = (l * c + f) * 4, y = o.color.light;
			if (l >= h && f >= h && l < c - h && f < c - h) {
				const S = Math.floor((l - h) / u), d = Math.floor((f - h) / u);
				y = g[a[S * i + d] ? 1 : 0];
			}
			e[m++] = y.r, e[m++] = y.g, e[m++] = y.b, e[m] = y.a;
		}
	};
})), xt = P(((t) => {
	const r = Et();
	function s(n, o, i) {
		n.clearRect(0, 0, o.width, o.height), o.style || (o.style = {}), o.height = i, o.width = i, o.style.height = i + "px", o.style.width = i + "px";
	}
	function e() {
		try {
			return document.createElement("canvas");
		} catch {
			throw new Error("You need to specify a canvas element");
		}
	}
	t.render = function(o, i, a) {
		let u = a, c = i;
		typeof u > "u" && (!i || !i.getContext) && (u = i, i = void 0), i || (c = e()), u = r.getOptions(u);
		const h = r.getImageWidth(o.modules.size, u), g = c.getContext("2d"), l = g.createImageData(h, h);
		return r.qrToImageData(l.data, o, u), s(g, c, h), g.putImageData(l, 0, 0), c;
	}, t.renderToDataURL = function(o, i, a) {
		let u = a;
		typeof u > "u" && (!i || !i.getContext) && (u = i, i = void 0), u || (u = {});
		const c = t.render(o, i, u), h = u.type || "image/png", g = u.rendererOpts || {};
		return c.toDataURL(h, g.quality);
	};
})), Zt = P(((t) => {
	const r = Et();
	function s(o, i) {
		const a = o.a / 255, u = i + "=\"" + o.hex + "\"";
		return a < 1 ? u + " " + i + "-opacity=\"" + a.toFixed(2).slice(1) + "\"" : u;
	}
	function e(o, i, a) {
		let u = o + i;
		return typeof a < "u" && (u += " " + a), u;
	}
	function n(o, i, a) {
		let u = "", c = 0, h = !1, g = 0;
		for (let l = 0; l < o.length; l++) {
			const f = Math.floor(l % i), m = Math.floor(l / i);
			!f && !h && (h = !0), o[l] ? (g++, l > 0 && f > 0 && o[l - 1] || (u += h ? e("M", f + a, .5 + m + a) : e("m", c, 0), c = 0, h = !1), f + 1 < i && o[l + 1] || (u += e("h", g), g = 0)) : c++;
		}
		return u;
	}
	t.render = function(i, a, u) {
		const c = r.getOptions(a), h = i.modules.size, g = i.modules.data, l = h + c.margin * 2, f = c.color.light.a ? "<path " + s(c.color.light, "fill") + " d=\"M0 0h" + l + "v" + l + "H0z\"/>" : "", m = "<path " + s(c.color.dark, "stroke") + " d=\"" + n(g, h, c.margin) + "\"/>", y = "viewBox=\"0 0 " + l + " " + l + "\"", S = "<svg xmlns=\"http://www.w3.org/2000/svg\" " + (c.width ? "width=\"" + c.width + "\" height=\"" + c.width + "\" " : "") + y + " shape-rendering=\"crispEdges\">" + f + m + `</svg>
`;
		return typeof u == "function" && u(null, S), S;
	};
})), ee = Lt(P(((t) => {
	const r = Ft(), s = Xt(), e = xt(), n = Zt();
	function o(i, a, u, c, h) {
		const g = [].slice.call(arguments, 1), l = g.length, f = typeof g[l - 1] == "function";
		if (!f && !r()) throw new Error("Callback required as last argument");
		if (f) {
			if (l < 2) throw new Error("Too few arguments provided");
			l === 2 ? (h = u, u = a, a = c = void 0) : l === 3 && (a.getContext && typeof h > "u" ? (h = c, c = void 0) : (h = c, c = u, u = a, a = void 0));
		} else {
			if (l < 1) throw new Error("Too few arguments provided");
			return l === 1 ? (u = a, a = c = void 0) : l === 2 && !a.getContext && (c = u, u = a, a = void 0), new Promise(function(m, y) {
				try {
					m(i(s.create(u, c), a, c));
				} catch (S) {
					y(S);
				}
			});
		}
		try {
			const m = s.create(u, c);
			h(null, i(m, a, c));
		} catch (m) {
			h(m);
		}
	}
	t.create = s.create, t.toCanvas = o.bind(null, e.render), t.toDataURL = o.bind(null, e.renderToDataURL), t.toString = o.bind(null, function(i, a, u) {
		return n.render(i, u);
	});
}))(), 1);
const ne = {
	text: "© ClearMark 僅供授權使用",
	opacity: .45,
	fontSize: 48,
	angle: -24,
	color: "#0F172A",
	mode: "single",
	position: "center",
	margin: 48,
	spacing: 110,
	canvasPreset: "auto",
	fontStyle: "default",
	fontWeight: "500",
	letterSpacing: 0,
	strokeWidth: 0,
	strokeColor: "#FFFFFF",
	shadowEnabled: !1,
	format: "png"
}, st = {
	square: {
		width: 1024,
		height: 1024,
		label: "1024 × 1024"
	},
	landscape: {
		width: 1280,
		height: 720,
		label: "1280 × 720"
	},
	portrait: {
		width: 720,
		height: 1280,
		label: "720 × 1280"
	}
}, q = [
	{
		value: "default",
		label: "預設",
		family: "\"Plus Jakarta Sans\", \"Noto Sans TC\", sans-serif",
		weight: "500"
	},
	{
		value: "bold",
		label: "粗體",
		family: "\"Plus Jakarta Sans\", \"Noto Sans TC\", sans-serif",
		weight: "800"
	},
	{
		value: "handwriting",
		label: "手寫體",
		family: "\"Caveat\", \"Klee One\", \"BiauKai\", \"DFKai-SB\", cursive",
		weight: "600"
	},
	{
		value: "serif",
		label: "襯線體",
		family: "\"Noto Serif TC\", Georgia, serif",
		weight: "600"
	},
	{
		value: "mono",
		label: "等寬體",
		family: "\"JetBrains Mono\", \"Noto Sans TC\", monospace",
		weight: "500"
	}
];
q[0].family, q[1].family, q[2].family, q[3].family, q[4].family;
function oe(t, r) {
	const s = q.find((o) => o.value === t.fontStyle) ?? q[0], e = s.family, n = s.value === "default" && t.fontWeight || s.weight;
	return {
		fontFamily: e,
		fontWeight: n,
		fontString: `${n} ${r}px ${e}`
	};
}
function at(t) {
	return Number.isFinite(t) ? Math.min(1, Math.max(.05, Math.round(t * 100) / 100)) : ne.opacity;
}
function re(t) {
	switch (t) {
		case "png": return "image/png";
		case "webp": return "image/webp";
		case "jpg": return "image/jpeg";
	}
}
function ie(t) {
	return t === "png" || t === "webp";
}
function Z(t, r, s) {
	const e = Math.abs(s) * Math.PI / 180, n = Math.abs(Math.cos(e)), o = Math.abs(Math.sin(e));
	return {
		width: t * n + r * o,
		height: t * o + r * n
	};
}
function tt(t, r, s, e, n, o) {
	const i = s / 2, a = e / 2, u = Math.max(0, t / 2 - i), c = Math.max(0, r / 2 - a), h = Math.min(o, u), g = Math.min(o, c);
	let l = t / 2;
	n.endsWith("left") ? l = i + h : n.endsWith("right") && (l = t - i - h);
	let f = r / 2;
	return n.startsWith("top") ? f = a + g : n.startsWith("bottom") && (f = r - a - g), {
		x: Math.round(l),
		y: Math.round(f)
	};
}
function se(t, r) {
	const s = Math.max(t, r);
	return !Number.isFinite(s) || s <= 0 ? 1 : Math.min(4, Math.max(.12, s / 1024));
}
function et(t, r, s, e, n) {
	const o = Math.max(48, s + n), i = Math.max(36, e + n * .85), a = Math.ceil(Math.hypot(t, r)) / 2 + Math.max(o, i), u = [];
	let c = 0;
	for (let h = -a; h <= a; h += i) {
		const g = c % 2 === 1 ? o / 2 : 0;
		for (let l = -a; l += o, l <= a;) u.push({
			x: Math.round(l + g),
			y: Math.round(h)
		});
		c += 1;
	}
	return u;
}
function ut(t, r) {
	const s = t.replace("#", "").trim();
	return /^[0-9a-fA-F]{6}$/.test(s) ? `rgba(${parseInt(s.slice(0, 2), 16)}, ${parseInt(s.slice(2, 4), 16)}, ${parseInt(s.slice(4, 6), 16)}, ${at(r)})` : `rgba(15, 23, 42, ${at(r)})`;
}
const ae = {
	x: 0,
	y: 0,
	width: 1,
	height: 1
};
function bt(t) {
	if (!t) return { ...ae };
	const r = Number.isFinite(t.x) ? Math.min(.9, Math.max(0, Number(t.x))) : 0, s = Number.isFinite(t.y) ? Math.min(.9, Math.max(0, Number(t.y))) : 0, e = Math.max(.1, 1 - r), n = Math.max(.1, 1 - s), o = Number.isFinite(t.width) ? Math.min(e, Math.max(.1, Number(t.width))) : e, i = Number.isFinite(t.height) ? Math.min(n, Math.max(.1, Number(t.height))) : n;
	return {
		x: Number(r.toFixed(4)),
		y: Number(s.toFixed(4)),
		width: Number(o.toFixed(4)),
		height: Number(i.toFixed(4))
	};
}
function ue(t) {
	return Number.isFinite(t) ? Math.min(1200, Math.max(24, Math.round(t))) : 160;
}
function ct(t) {
	return Number.isFinite(t) ? Math.min(4096, Math.max(64, Math.round(t))) : 1024;
}
function ce(t) {
	return t.type === "text" ? t.text.trim().length > 0 : t.type === "image" ? t.imageDataUrl.length > 0 : t.content.trim().length > 0;
}
function le(t, r) {
	return t.canvasPreset === "auto" ? r : t.canvasPreset === "custom" ? {
		width: ct(t.customWidth),
		height: ct(t.customHeight)
	} : {
		width: st[t.canvasPreset].width,
		height: st[t.canvasPreset].height
	};
}
function Bt(t, r, s, e = 0) {
	const n = bt(s), o = Math.max(1, Math.round(Math.max(1, t) * n.width)), i = Math.max(1, Math.round(Math.max(1, r) * n.height));
	return e === 90 || e === 270 ? {
		width: i,
		height: o
	} : {
		width: o,
		height: i
	};
}
function fe(t) {
	const r = ue(t.size), s = Bt(t.naturalWidth, t.naturalHeight, t.crop, t.sourceRotation ?? 0), e = s.height / Math.max(1, s.width);
	return {
		width: r,
		height: Math.max(12, Math.round(r * e))
	};
}
const he = /* @__PURE__ */ new Set();
async function de(t, r) {
	const s = {}, e = r ?? (typeof document < "u" ? document.fonts : void 0);
	if (typeof FontFace > "u" || !e) return { failedErrors: s };
	const n = /* @__PURE__ */ new Set();
	e.forEach((i) => {
		n.add(i.family.replace(/["']/g, ""));
	});
	const o = t.filter((i) => !n.has(i.familyName));
	if (o.length === 0) return { failedErrors: s };
	await Promise.all(o.map(async (i) => {
		if (!i.dataUrl) {
			s[i.id] = "找不到字型檔案內容，請重新上傳";
			return;
		}
		try {
			const a = new FontFace(i.familyName, `url(${i.dataUrl})`);
			await a.load(), e.add(a), r || he.add(i.id);
		} catch {
			s[i.id] = "字型載入失敗，檔案可能已損毀或不相容";
		}
	}));
	try {
		await e.ready;
	} catch {}
	return { failedErrors: s };
}
function ge(t, r, s = []) {
	if (t.fontStyle === "custom" && t.customFontId) {
		const n = s.find((o) => o.id === t.customFontId);
		if (n && n.status !== "error") {
			const o = `"${n.familyName}", "Plus Jakarta Sans", "Noto Sans TC", sans-serif`, i = t.fontWeight || "500";
			return {
				fontFamily: o,
				fontWeight: i,
				fontString: `${i} ${r}px ${o}`
			};
		}
	}
	return oe({
		fontStyle: t.fontStyle === "custom" ? "default" : t.fontStyle,
		fontWeight: t.fontWeight
	}, r);
}
const me = 128, we = 256, U = /* @__PURE__ */ new Map(), O = /* @__PURE__ */ new Map();
function pe(t) {
	const r = t.trim() || "https://clearmark.app", s = U.get(r);
	if (s) return U.delete(r), U.set(r, s), s;
	try {
		const e = ee.create(r, { errorCorrectionLevel: "M" }), n = {
			size: e.modules.size,
			data: new Uint8Array(e.modules.data)
		};
		if (U.size >= me) {
			const o = U.keys().next().value;
			o !== void 0 && U.delete(o);
		}
		return U.set(r, n), n;
	} catch {
		return null;
	}
}
function _t(t, r, s) {
	if (!r) return 0;
	if (s === 0) return t.measureText(r).width;
	const e = [...r];
	let n = 0;
	for (let o = 0; o < e.length; o += 1) n += t.measureText(e[o]).width, o < e.length - 1 && (n += s);
	return Math.max(0, n);
}
function Me(t, r, s, e, n) {
	const o = `${e}|${n}|${r.join(`
`)}`, i = O.get(o);
	if (i) return O.delete(o), O.set(o, i), i;
	t.save(), t.font = e;
	const a = Math.round(s * 1.28);
	let u = 0;
	for (const h of r) {
		const g = _t(t, h || " ", n);
		g > u && (u = g);
	}
	t.restore();
	const c = {
		width: Math.max(24, Math.ceil(u)),
		height: Math.max(s, Math.ceil(r.length * a)),
		lineHeight: a
	};
	if (O.size >= we) {
		const h = O.keys().next().value;
		h !== void 0 && O.delete(h);
	}
	return O.set(o, c), c;
}
function lt(t, r, s, e, n, o) {
	if (n === 0) {
		o === "stroke" ? t.strokeText(r, s, e) : t.fillText(r, s, e);
		return;
	}
	const i = [...r];
	if (i.length === 0) return;
	let a = s - _t(t, r, n) / 2;
	t.save(), t.textAlign = "left";
	for (let u = 0; u < i.length; u += 1) {
		const c = i[u];
		o === "stroke" ? t.strokeText(c, a, e) : t.fillText(c, a, e), a += t.measureText(c).width + n;
	}
	t.restore();
}
function ft(t, r, s, e, n, o, i, a, u, c, h) {
	const g = e - (r.length - 1) * n / 2;
	for (let l = 0; l < r.length; l += 1) {
		const f = g + l * n;
		a ? (t.shadowColor = u, t.shadowBlur = c, t.shadowOffsetX = 0, t.shadowOffsetY = h) : (t.shadowColor = "transparent", t.shadowBlur = 0, t.shadowOffsetY = 0), i && (lt(t, r[l], s, f, o, "stroke"), a && (t.shadowColor = "transparent", t.shadowBlur = 0, t.shadowOffsetY = 0)), lt(t, r[l], s, f, o, "fill");
	}
}
function ht(t, r, s, e, n) {
	const o = pe(r.content);
	if (!o) return;
	const i = o.size, a = Math.max(0, Math.min(4, Math.round(r.quietZone))), u = n / (i + a * 2), c = n / 2, h = s - c, g = e - c;
	t.save(), t.globalAlpha = r.opacity, r.backgroundColor && r.backgroundColor !== "transparent" && (t.fillStyle = r.backgroundColor, t.fillRect(h, g, n, n)), t.fillStyle = r.foregroundColor || "#0F172A";
	const l = u + .35, { data: f } = o;
	for (let m = 0; m < i; m += 1) {
		const y = g + (m + a) * u, S = m * i;
		for (let d = 0; d < i; d += 1) if (f[S + d]) {
			const b = h + (d + a) * u;
			t.fillRect(b, y, l, l);
		}
	}
	t.restore();
}
function ye(t) {
	return "naturalWidth" in t ? {
		width: Math.max(1, t.naturalWidth || t.width || 1),
		height: Math.max(1, t.naturalHeight || t.height || 1)
	} : {
		width: Math.max(1, t.width || 1),
		height: Math.max(1, t.height || 1)
	};
}
function Nt(t, r, s, e, n, o, i) {
	const a = ye(r), u = bt(i?.crop), c = i?.sourceRotation ?? 0, h = Math.max(0, Math.min(a.width - 1, Math.round(u.x * a.width))), g = Math.max(0, Math.min(a.height - 1, Math.round(u.y * a.height))), l = Math.max(1, Math.min(a.width - h, Math.round(u.width * a.width))), f = Math.max(1, Math.min(a.height - g, Math.round(u.height * a.height)));
	if (c === 0) {
		t.drawImage(r, h, g, l, f, s - n / 2, e - o / 2, n, o);
		return;
	}
	t.save(), t.translate(s, e), t.rotate(c * Math.PI / 180);
	const m = c === 90 || c === 270 ? o : n, y = c === 90 || c === 270 ? n : o;
	t.drawImage(r, h, g, l, f, -m / 2, -y / 2, m, y), t.restore();
}
function dt(t, r, s, e, n, o, i) {
	t.save(), t.globalAlpha = s.opacity, Nt(t, r, e, n, o, i, {
		crop: s.crop,
		sourceRotation: s.sourceRotation ?? 0
	}), t.restore();
}
function Ce(t, r) {
	const s = r?.get(t.id);
	return s ? {
		...t,
		...s
	} : t;
}
function Ee(t, r, s, e, n, o, i = 1) {
	if (!e.visible || !ce(e)) return null;
	const a = e.margin * i, u = e.spacing * i, c = e.angle * Math.PI / 180;
	if (e.type === "text") {
		const l = Math.max(8, e.fontSize * i), f = e.letterSpacing * i, m = e.strokeWidth * i, { fontString: y } = ge(e, l, n), S = e.text.split(`
`), d = Me(t, S, l, y, f);
		t.save(), t.font = y, t.fillStyle = ut(e.color, e.opacity), t.textAlign = "center", t.textBaseline = "middle";
		const b = m > 0;
		b && (t.lineJoin = "round", t.miterLimit = 2, t.lineWidth = m * 2, t.strokeStyle = ut(e.strokeColor, e.opacity));
		const N = `rgba(0, 0, 0, ${Math.min(.65, .38 * e.opacity)})`, E = Math.max(4, l * .14), R = Math.max(2, l * .05);
		if (e.mode === "single") {
			const p = Z(d.width, d.height, e.angle), _ = e.isFreePosition ? {
				x: Math.round(e.xNorm * r),
				y: Math.round(e.yNorm * s)
			} : tt(r, s, p.width, p.height, e.position, a);
			return t.translate(_.x, _.y), t.rotate(c), ft(t, S, 0, 0, d.lineHeight, f, b, e.shadowEnabled, N, E, R), t.restore(), {
				layerId: e.id,
				centerX: _.x,
				centerY: _.y,
				width: d.width,
				height: d.height,
				angle: e.angle
			};
		}
		t.translate(r / 2, s / 2), t.rotate(c);
		const v = et(r, s, d.width, d.height, u);
		for (const p of v) ft(t, S, p.x, p.y, d.lineHeight, f, b, e.shadowEnabled, N, E, R);
		return t.restore(), null;
	}
	if (e.type === "image") {
		const l = o.get(e.imageDataUrl) ?? (e.imageAssetId ? o.get(e.imageAssetId) : void 0);
		if (!l) return null;
		const f = fe(e), m = Math.max(12, f.width * i), y = Math.max(12, f.height * i);
		if (t.save(), e.mode === "single") {
			const d = Z(m, y, e.angle), b = e.isFreePosition ? {
				x: Math.round(e.xNorm * r),
				y: Math.round(e.yNorm * s)
			} : tt(r, s, d.width, d.height, e.position, a);
			return t.translate(b.x, b.y), t.rotate(c), dt(t, l, e, 0, 0, m, y), t.restore(), {
				layerId: e.id,
				centerX: b.x,
				centerY: b.y,
				width: m,
				height: y,
				angle: e.angle
			};
		}
		t.translate(r / 2, s / 2), t.rotate(c);
		const S = et(r, s, m, y, u);
		for (const d of S) dt(t, l, e, d.x, d.y, m, y);
		return t.restore(), null;
	}
	const h = Math.max(24, e.size * i);
	if (t.save(), e.mode === "single") {
		const l = Z(h, h, e.angle), f = e.isFreePosition ? {
			x: Math.round(e.xNorm * r),
			y: Math.round(e.yNorm * s)
		} : tt(r, s, l.width, l.height, e.position, a);
		return t.translate(f.x, f.y), t.rotate(c), ht(t, e, 0, 0, h), t.restore(), {
			layerId: e.id,
			centerX: f.x,
			centerY: f.y,
			width: h,
			height: h,
			angle: e.angle
		};
	}
	t.translate(r / 2, s / 2), t.rotate(c);
	const g = et(r, s, h, h, u);
	for (const l of g) ht(t, e, l.x, l.y, h);
	return t.restore(), null;
}
function be(t, r, s, e) {
	const n = e?.photoTransform ? Bt(t, r, e.photoTransform.crop, e.photoTransform.sourceRotation ?? 0) : {
		width: Math.max(1, t),
		height: Math.max(1, r)
	}, o = n.width, i = n.height, a = s.canvasPreset === "custom" ? le(s, {
		width: o,
		height: i
	}) : {
		width: o,
		height: i
	};
	let u = a.width, c = a.height;
	if (e?.minPreviewDimension) {
		const l = Math.max(u, c);
		if (l > 0 && l < e.minPreviewDimension) {
			const f = e.minPreviewDimension / l;
			u = Math.max(1, Math.round(u * f)), c = Math.max(1, Math.round(c * f));
		}
	}
	if (e?.maxPreviewDimension) {
		const l = Math.max(u, c);
		if (l > e.maxPreviewDimension) {
			const f = e.maxPreviewDimension / l;
			u = Math.max(1, Math.round(u * f)), c = Math.max(1, Math.round(c * f));
		}
	}
	const h = se(a.width, a.height), g = u / a.width;
	return {
		targetWidth: a.width,
		targetHeight: a.height,
		drawWidth: u,
		drawHeight: c,
		scaleFactor: h * g
	};
}
function Be(t, r, s, e, n, o, i, a, u, c, h) {
	t.save(), t.setTransform(1, 0, 0, 1, 0, 0), t.clearRect(0, 0, s, e), ie(i.format) || (t.fillStyle = "#FFFFFF", t.fillRect(0, 0, s, e)), Nt(t, r, s / 2, e / 2, s, e, h);
	const g = [];
	for (const l of o) {
		const f = Ee(t, s, e, Ce(l, c), a, u, n);
		f && g.push(f);
	}
	return t.restore(), g;
}
const V = self;
let gt = [], z = null, $ = [];
const W = /* @__PURE__ */ new Map();
let L = null, nt = !1;
function mt() {
	W.forEach((t) => {
		"close" in t && typeof t.close == "function" && t.close();
	}), W.clear(), L && (L.width = 0, L.height = 0, L = null);
}
V.addEventListener("message", async (t) => {
	const r = t.data;
	if (r.type === "dispose") {
		nt = !0, mt();
		return;
	}
	if (r.type === "init") {
		nt = !1, mt(), gt = r.layers, z = r.output, $ = r.customFonts;
		for (const s of r.logos) W.set(s.url, s.bitmap);
		$.length > 0 && V.fonts && await de($, V.fonts), V.postMessage({ type: "ready" });
		return;
	}
	if (r.type === "process") {
		if (nt || !z) {
			r.bitmap.close();
			return;
		}
		try {
			const s = r.crop || r.sourceRotation ? {
				crop: r.crop,
				sourceRotation: r.sourceRotation
			} : void 0, e = be(r.bitmap.width, r.bitmap.height, z, { photoTransform: s });
			L ? (L.width !== e.drawWidth || L.height !== e.drawHeight) && (L.width = e.drawWidth, L.height = e.drawHeight) : L = new OffscreenCanvas(e.drawWidth, e.drawHeight);
			const n = L.getContext("2d");
			if (!n) throw new Error("Worker 無法建立 OffscreenCanvas 繪圖環境");
			Be(n, r.bitmap, e.drawWidth, e.drawHeight, e.scaleFactor, gt, z, $, W, void 0, s);
			const o = re(z.format), i = z.format === "png" ? void 0 : Math.min(1, Math.max(.1, z.quality)), a = await (await L.convertToBlob({
				type: o,
				quality: i
			})).arrayBuffer();
			V.postMessage({
				type: "photo-done",
				photoId: r.photoId,
				index: r.index,
				name: r.name,
				buffer: a
			}, [a]);
		} catch (s) {
			V.postMessage({
				type: "photo-error",
				photoId: r.photoId,
				error: s instanceof Error ? s.message : "圖片渲染處理失敗"
			});
		} finally {
			r.bitmap.close();
		}
	}
});
