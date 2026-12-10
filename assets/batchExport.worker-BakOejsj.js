var he = Object.create, Qt = Object.defineProperty, fe = Object.getOwnPropertyDescriptor, ce = Object.getOwnPropertyNames, de = Object.getPrototypeOf, te = Object.prototype.hasOwnProperty, ot = (f, C) => () => (C || (f((C = { exports: {} }).exports, C, C.exports), f = null), C.exports), pe = (f, C, A, t) => {
	if (C && typeof C == "object" || typeof C == "function") for (let a of ce(C)) !te.call(f, a) && a !== A && (t = fe(C, a), Qt(f, a, {
		get: t && t.get && !t.configurable ? t.get : () => C[a],
		enumerable: !t || t.enumerable
	}));
	return f;
}, ee = (f, C, A) => (A = f != null ? he(de(f)) : {}, pe(C || !f || !f.__esModule || !te.call(f, "default") ? Qt(A, "default", {
	value: f,
	enumerable: !0
}) : A, f)), Rt = ((f) => typeof require < "u" ? require : typeof Proxy < "u" ? new Proxy(f, { get: (C, A) => (typeof require < "u" ? require : C)[A] }) : f)(function(f) {
	if (typeof require < "u") return require.apply(this, arguments);
	throw Error("Calling `require` for \"" + f + "\" in an environment that doesn't expose the `require` function. See https://rolldown.rs/in-depth/bundling-cjs#require-external-modules for more details.");
}), me = ot(((f, C) => {
	var A;
	(function(t) {
		typeof f == "object" && typeof C < "u" ? C.exports = t() : typeof A == "function" && A.amd ? A([], t) : (typeof window < "u" ? window : typeof global < "u" ? global : typeof self < "u" ? self : this).JSZip = t();
	})(function() {
		return (function t(a, e, n) {
			function s(m, v) {
				if (!e[m]) {
					if (!a[m]) {
						var p = typeof Rt == "function" && Rt;
						if (!v && p) return p(m, !0);
						if (r) return r(m, !0);
						var g = /* @__PURE__ */ new Error("Cannot find module '" + m + "'");
						throw g.code = "MODULE_NOT_FOUND", g;
					}
					var l = e[m] = { exports: {} };
					a[m][0].call(l.exports, function(_) {
						return s(a[m][1][_] || _);
					}, l, l.exports, t, a, e, n);
				}
				return e[m].exports;
			}
			for (var r = typeof Rt == "function" && Rt, u = 0; u < n.length; u++) s(n[u]);
			return s;
		})({
			1: [function(t, a, e) {
				"use strict";
				var n = t("./utils"), s = t("./support"), r = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=";
				e.encode = function(u) {
					for (var m, v, p, g, l, _, h, d = [], c = 0, y = u.length, S = y, E = n.getTypeOf(u) !== "string"; c < u.length;) S = y - c, p = E ? (m = u[c++], v = c < y ? u[c++] : 0, c < y ? u[c++] : 0) : (m = u.charCodeAt(c++), v = c < y ? u.charCodeAt(c++) : 0, c < y ? u.charCodeAt(c++) : 0), g = m >> 2, l = (3 & m) << 4 | v >> 4, _ = 1 < S ? (15 & v) << 2 | p >> 6 : 64, h = 2 < S ? 63 & p : 64, d.push(r.charAt(g) + r.charAt(l) + r.charAt(_) + r.charAt(h));
					return d.join("");
				}, e.decode = function(u) {
					var m, v, p, g, l, _, h = 0, d = 0, c = "data:";
					if (u.substr(0, c.length) === c) throw new Error("Invalid base64 input, it looks like a data url.");
					var y, S = 3 * (u = u.replace(/[^A-Za-z0-9+/=]/g, "")).length / 4;
					if (u.charAt(u.length - 1) === r.charAt(64) && S--, u.charAt(u.length - 2) === r.charAt(64) && S--, S % 1 != 0) throw new Error("Invalid base64 input, bad content length.");
					for (y = s.uint8array ? new Uint8Array(0 | S) : new Array(0 | S); h < u.length;) m = r.indexOf(u.charAt(h++)) << 2 | (g = r.indexOf(u.charAt(h++))) >> 4, v = (15 & g) << 4 | (l = r.indexOf(u.charAt(h++))) >> 2, p = (3 & l) << 6 | (_ = r.indexOf(u.charAt(h++))), y[d++] = m, l !== 64 && (y[d++] = v), _ !== 64 && (y[d++] = p);
					return y;
				};
			}, {
				"./support": 30,
				"./utils": 32
			}],
			2: [function(t, a, e) {
				"use strict";
				var n = t("./external"), s = t("./stream/DataWorker"), r = t("./stream/Crc32Probe"), u = t("./stream/DataLengthProbe");
				function m(v, p, g, l, _) {
					this.compressedSize = v, this.uncompressedSize = p, this.crc32 = g, this.compression = l, this.compressedContent = _;
				}
				m.prototype = {
					getContentWorker: function() {
						var v = new s(n.Promise.resolve(this.compressedContent)).pipe(this.compression.uncompressWorker()).pipe(new u("data_length")), p = this;
						return v.on("end", function() {
							if (this.streamInfo.data_length !== p.uncompressedSize) throw new Error("Bug : uncompressed data size mismatch");
						}), v;
					},
					getCompressedWorker: function() {
						return new s(n.Promise.resolve(this.compressedContent)).withStreamInfo("compressedSize", this.compressedSize).withStreamInfo("uncompressedSize", this.uncompressedSize).withStreamInfo("crc32", this.crc32).withStreamInfo("compression", this.compression);
					}
				}, m.createWorkerFrom = function(v, p, g) {
					return v.pipe(new r()).pipe(new u("uncompressedSize")).pipe(p.compressWorker(g)).pipe(new u("compressedSize")).withStreamInfo("compression", p);
				}, a.exports = m;
			}, {
				"./external": 6,
				"./stream/Crc32Probe": 25,
				"./stream/DataLengthProbe": 26,
				"./stream/DataWorker": 27
			}],
			3: [function(t, a, e) {
				"use strict";
				var n = t("./stream/GenericWorker");
				e.STORE = {
					magic: "\0\0",
					compressWorker: function() {
						return new n("STORE compression");
					},
					uncompressWorker: function() {
						return new n("STORE decompression");
					}
				}, e.DEFLATE = t("./flate");
			}, {
				"./flate": 7,
				"./stream/GenericWorker": 28
			}],
			4: [function(t, a, e) {
				"use strict";
				var n = t("./utils"), s = (function() {
					for (var r, u = [], m = 0; m < 256; m++) {
						r = m;
						for (var v = 0; v < 8; v++) r = 1 & r ? 0xedb88320 ^ r >>> 1 : r >>> 1;
						u[m] = r;
					}
					return u;
				})();
				a.exports = function(r, u) {
					return r !== void 0 && r.length ? n.getTypeOf(r) !== "string" ? (function(m, v, p, g) {
						var l = s, _ = g + p;
						m ^= -1;
						for (var h = g; h < _; h++) m = m >>> 8 ^ l[255 & (m ^ v[h])];
						return -1 ^ m;
					})(0 | u, r, r.length, 0) : (function(m, v, p, g) {
						var l = s, _ = g + p;
						m ^= -1;
						for (var h = g; h < _; h++) m = m >>> 8 ^ l[255 & (m ^ v.charCodeAt(h))];
						return -1 ^ m;
					})(0 | u, r, r.length, 0) : 0;
				};
			}, { "./utils": 32 }],
			5: [function(t, a, e) {
				"use strict";
				e.base64 = !1, e.binary = !1, e.dir = !1, e.createFolders = !0, e.date = null, e.compression = null, e.compressionOptions = null, e.comment = null, e.unixPermissions = null, e.dosPermissions = null;
			}, {}],
			6: [function(t, a, e) {
				"use strict";
				var n = null;
				n = typeof Promise < "u" ? Promise : t("lie"), a.exports = { Promise: n };
			}, { lie: 37 }],
			7: [function(t, a, e) {
				"use strict";
				var n = typeof Uint8Array < "u" && typeof Uint16Array < "u" && typeof Uint32Array < "u", s = t("pako"), r = t("./utils"), u = t("./stream/GenericWorker"), m = n ? "uint8array" : "array";
				function v(p, g) {
					u.call(this, "FlateWorker/" + p), this._pako = null, this._pakoAction = p, this._pakoOptions = g, this.meta = {};
				}
				e.magic = "\b\0", r.inherits(v, u), v.prototype.processChunk = function(p) {
					this.meta = p.meta, this._pako === null && this._createPako(), this._pako.push(r.transformTo(m, p.data), !1);
				}, v.prototype.flush = function() {
					u.prototype.flush.call(this), this._pako === null && this._createPako(), this._pako.push([], !0);
				}, v.prototype.cleanUp = function() {
					u.prototype.cleanUp.call(this), this._pako = null;
				}, v.prototype._createPako = function() {
					this._pako = new s[this._pakoAction]({
						raw: !0,
						level: this._pakoOptions.level || -1
					});
					var p = this;
					this._pako.onData = function(g) {
						p.push({
							data: g,
							meta: p.meta
						});
					};
				}, e.compressWorker = function(p) {
					return new v("Deflate", p);
				}, e.uncompressWorker = function() {
					return new v("Inflate", {});
				};
			}, {
				"./stream/GenericWorker": 28,
				"./utils": 32,
				pako: 38
			}],
			8: [function(t, a, e) {
				"use strict";
				function n(l, _) {
					var h, d = "";
					for (h = 0; h < _; h++) d += String.fromCharCode(255 & l), l >>>= 8;
					return d;
				}
				function s(l, _, h, d, c, y) {
					var S, E, x = l.file, z = l.compression, M = y !== m.utf8encode, F = r.transformTo("string", y(x.name)), I = r.transformTo("string", m.utf8encode(x.name)), Z = x.comment, j = r.transformTo("string", y(Z)), b = r.transformTo("string", m.utf8encode(Z)), T = I.length !== x.name.length, o = b.length !== Z.length, D = "", tt = "", H = "", et = x.dir, q = x.date, Q = {
						crc32: 0,
						compressedSize: 0,
						uncompressedSize: 0
					};
					_ && !h || (Q.crc32 = l.crc32, Q.compressedSize = l.compressedSize, Q.uncompressedSize = l.uncompressedSize);
					var O = 0;
					_ && (O |= 8), M || !T && !o || (O |= 2048);
					var N = 0, $ = 0;
					et && (N |= 16), c === "UNIX" ? ($ = 798, N |= (function(K, it) {
						var ut = K;
						return K || (ut = it ? 16893 : 33204), (65535 & ut) << 16;
					})(x.unixPermissions, et)) : ($ = 20, N |= (function(K) {
						return 63 & (K || 0);
					})(x.dosPermissions)), S = q.getUTCHours(), S <<= 6, S |= q.getUTCMinutes(), S <<= 5, S |= q.getUTCSeconds() / 2, E = q.getUTCFullYear() - 1980, E <<= 4, E |= q.getUTCMonth() + 1, E <<= 5, E |= q.getUTCDate(), T && (tt = n(1, 1) + n(v(F), 4) + I, D += "up" + n(tt.length, 2) + tt), o && (H = n(1, 1) + n(v(j), 4) + b, D += "uc" + n(H.length, 2) + H);
					var V = "";
					return V += `
\0`, V += n(O, 2), V += z.magic, V += n(S, 2), V += n(E, 2), V += n(Q.crc32, 4), V += n(Q.compressedSize, 4), V += n(Q.uncompressedSize, 4), V += n(F.length, 2), V += n(D.length, 2), {
						fileRecord: p.LOCAL_FILE_HEADER + V + F + D,
						dirRecord: p.CENTRAL_FILE_HEADER + n($, 2) + V + n(j.length, 2) + "\0\0\0\0" + n(N, 4) + n(d, 4) + F + D + j
					};
				}
				var r = t("../utils"), u = t("../stream/GenericWorker"), m = t("../utf8"), v = t("../crc32"), p = t("../signature");
				function g(l, _, h, d) {
					u.call(this, "ZipFileWorker"), this.bytesWritten = 0, this.zipComment = _, this.zipPlatform = h, this.encodeFileName = d, this.streamFiles = l, this.accumulate = !1, this.contentBuffer = [], this.dirRecords = [], this.currentSourceOffset = 0, this.entriesCount = 0, this.currentFile = null, this._sources = [];
				}
				r.inherits(g, u), g.prototype.push = function(l) {
					var _ = l.meta.percent || 0, h = this.entriesCount, d = this._sources.length;
					this.accumulate ? this.contentBuffer.push(l) : (this.bytesWritten += l.data.length, u.prototype.push.call(this, {
						data: l.data,
						meta: {
							currentFile: this.currentFile,
							percent: h ? (_ + 100 * (h - d - 1)) / h : 100
						}
					}));
				}, g.prototype.openedSource = function(l) {
					this.currentSourceOffset = this.bytesWritten, this.currentFile = l.file.name;
					var _ = this.streamFiles && !l.file.dir;
					if (_) {
						var h = s(l, _, !1, this.currentSourceOffset, this.zipPlatform, this.encodeFileName);
						this.push({
							data: h.fileRecord,
							meta: { percent: 0 }
						});
					} else this.accumulate = !0;
				}, g.prototype.closedSource = function(l) {
					this.accumulate = !1;
					var _ = this.streamFiles && !l.file.dir, h = s(l, _, !0, this.currentSourceOffset, this.zipPlatform, this.encodeFileName);
					if (this.dirRecords.push(h.dirRecord), _) this.push({
						data: (function(d) {
							return p.DATA_DESCRIPTOR + n(d.crc32, 4) + n(d.compressedSize, 4) + n(d.uncompressedSize, 4);
						})(l),
						meta: { percent: 100 }
					});
					else for (this.push({
						data: h.fileRecord,
						meta: { percent: 0 }
					}); this.contentBuffer.length;) this.push(this.contentBuffer.shift());
					this.currentFile = null;
				}, g.prototype.flush = function() {
					for (var l = this.bytesWritten, _ = 0; _ < this.dirRecords.length; _++) this.push({
						data: this.dirRecords[_],
						meta: { percent: 100 }
					});
					var h = this.bytesWritten - l, d = (function(c, y, S, E, x) {
						var z = r.transformTo("string", x(E));
						return p.CENTRAL_DIRECTORY_END + "\0\0\0\0" + n(c, 2) + n(c, 2) + n(y, 4) + n(S, 4) + n(z.length, 2) + z;
					})(this.dirRecords.length, h, l, this.zipComment, this.encodeFileName);
					this.push({
						data: d,
						meta: { percent: 100 }
					});
				}, g.prototype.prepareNextSource = function() {
					this.previous = this._sources.shift(), this.openedSource(this.previous.streamInfo), this.isPaused ? this.previous.pause() : this.previous.resume();
				}, g.prototype.registerPrevious = function(l) {
					this._sources.push(l);
					var _ = this;
					return l.on("data", function(h) {
						_.processChunk(h);
					}), l.on("end", function() {
						_.closedSource(_.previous.streamInfo), _._sources.length ? _.prepareNextSource() : _.end();
					}), l.on("error", function(h) {
						_.error(h);
					}), this;
				}, g.prototype.resume = function() {
					return !!u.prototype.resume.call(this) && (!this.previous && this._sources.length ? (this.prepareNextSource(), !0) : this.previous || this._sources.length || this.generatedError ? void 0 : (this.end(), !0));
				}, g.prototype.error = function(l) {
					var _ = this._sources;
					if (!u.prototype.error.call(this, l)) return !1;
					for (var h = 0; h < _.length; h++) try {
						_[h].error(l);
					} catch {}
					return !0;
				}, g.prototype.lock = function() {
					u.prototype.lock.call(this);
					for (var l = this._sources, _ = 0; _ < l.length; _++) l[_].lock();
				}, a.exports = g;
			}, {
				"../crc32": 4,
				"../signature": 23,
				"../stream/GenericWorker": 28,
				"../utf8": 31,
				"../utils": 32
			}],
			9: [function(t, a, e) {
				"use strict";
				var n = t("../compressions"), s = t("./ZipFileWorker");
				e.generateWorker = function(r, u, m) {
					var v = new s(u.streamFiles, m, u.platform, u.encodeFileName), p = 0;
					try {
						r.forEach(function(g, l) {
							p++;
							var _ = (function(y, S) {
								var E = y || S, x = n[E];
								if (!x) throw new Error(E + " is not a valid compression method !");
								return x;
							})(l.options.compression, u.compression), h = l.options.compressionOptions || u.compressionOptions || {}, d = l.dir, c = l.date;
							l._compressWorker(_, h).withStreamInfo("file", {
								name: g,
								dir: d,
								date: c,
								comment: l.comment || "",
								unixPermissions: l.unixPermissions,
								dosPermissions: l.dosPermissions
							}).pipe(v);
						}), v.entriesCount = p;
					} catch (g) {
						v.error(g);
					}
					return v;
				};
			}, {
				"../compressions": 3,
				"./ZipFileWorker": 8
			}],
			10: [function(t, a, e) {
				"use strict";
				function n() {
					if (!(this instanceof n)) return new n();
					if (arguments.length) throw new Error("The constructor with parameters has been removed in JSZip 3.0, please check the upgrade guide.");
					this.files = Object.create(null), this.comment = null, this.root = "", this.clone = function() {
						var s = new n();
						for (var r in this) typeof this[r] != "function" && (s[r] = this[r]);
						return s;
					};
				}
				(n.prototype = t("./object")).loadAsync = t("./load"), n.support = t("./support"), n.defaults = t("./defaults"), n.version = "3.10.2", n.loadAsync = function(s, r) {
					return new n().loadAsync(s, r);
				}, n.external = t("./external"), a.exports = n;
			}, {
				"./defaults": 5,
				"./external": 6,
				"./load": 11,
				"./object": 15,
				"./support": 30
			}],
			11: [function(t, a, e) {
				"use strict";
				var n = t("./utils"), s = t("./external"), r = t("./utf8"), u = t("./zipEntries"), m = t("./stream/Crc32Probe"), v = t("./nodejsUtils");
				function p(g) {
					return new s.Promise(function(l, _) {
						var h = g.decompressed.getContentWorker().pipe(new m());
						h.on("error", function(d) {
							_(d);
						}).on("end", function() {
							h.streamInfo.crc32 !== g.decompressed.crc32 ? _(/* @__PURE__ */ new Error("Corrupted zip : CRC32 mismatch")) : l();
						}).resume();
					});
				}
				a.exports = function(g, l) {
					var _ = this;
					return l = n.extend(l || {}, {
						base64: !1,
						checkCRC32: !1,
						optimizedBinaryString: !1,
						createFolders: !1,
						decodeFileName: r.utf8decode
					}), v.isNode && v.isStream(g) ? s.Promise.reject(/* @__PURE__ */ new Error("JSZip can't accept a stream when loading a zip file.")) : n.prepareContent("the loaded zip file", g, !0, l.optimizedBinaryString, l.base64).then(function(h) {
						var d = new u(l);
						return d.load(h), d;
					}).then(function(h) {
						var d = [s.Promise.resolve(h)], c = h.files;
						if (l.checkCRC32) for (var y = 0; y < c.length; y++) d.push(p(c[y]));
						return s.Promise.all(d);
					}).then(function(h) {
						for (var d = h.shift(), c = d.files, y = 0; y < c.length; y++) {
							var S = c[y], E = S.fileNameStr, x = n.resolve(S.fileNameStr);
							_.file(x, S.decompressed, {
								binary: !0,
								optimizedBinaryString: !0,
								date: S.date,
								dir: S.dir,
								comment: S.fileCommentStr.length ? S.fileCommentStr : null,
								unixPermissions: S.unixPermissions,
								dosPermissions: S.dosPermissions,
								createFolders: l.createFolders
							}), S.dir || (_.file(x).unsafeOriginalName = E);
						}
						return d.zipComment.length && (_.comment = d.zipComment), _;
					});
				};
			}, {
				"./external": 6,
				"./nodejsUtils": 14,
				"./stream/Crc32Probe": 25,
				"./utf8": 31,
				"./utils": 32,
				"./zipEntries": 33
			}],
			12: [function(t, a, e) {
				"use strict";
				var n = t("../utils"), s = t("../stream/GenericWorker");
				function r(u, m) {
					s.call(this, "Nodejs stream input adapter for " + u), this._upstreamEnded = !1, this._bindStream(m);
				}
				n.inherits(r, s), r.prototype._bindStream = function(u) {
					var m = this;
					(this._stream = u).pause(), u.on("data", function(v) {
						m.push({
							data: v,
							meta: { percent: 0 }
						});
					}).on("error", function(v) {
						m.isPaused ? this.generatedError = v : m.error(v);
					}).on("end", function() {
						m.isPaused ? m._upstreamEnded = !0 : m.end();
					});
				}, r.prototype.pause = function() {
					return !!s.prototype.pause.call(this) && (this._stream.pause(), !0);
				}, r.prototype.resume = function() {
					return !!s.prototype.resume.call(this) && (this._upstreamEnded ? this.end() : this._stream.resume(), !0);
				}, a.exports = r;
			}, {
				"../stream/GenericWorker": 28,
				"../utils": 32
			}],
			13: [function(t, a, e) {
				"use strict";
				var n = t("readable-stream").Readable;
				function s(r, u, m) {
					n.call(this, u), this._helper = r;
					var v = this;
					r.on("data", function(p, g) {
						v.push(p) || v._helper.pause(), m && m(g);
					}).on("error", function(p) {
						v.emit("error", p);
					}).on("end", function() {
						v.push(null);
					});
				}
				t("../utils").inherits(s, n), s.prototype._read = function() {
					this._helper.resume();
				}, a.exports = s;
			}, {
				"../utils": 32,
				"readable-stream": 16
			}],
			14: [function(t, a, e) {
				"use strict";
				a.exports = {
					isNode: typeof Buffer < "u",
					newBufferFrom: function(n, s) {
						if (Buffer.from && Buffer.from !== Uint8Array.from) return Buffer.from(n, s);
						if (typeof n == "number") throw new Error("The \"data\" argument must not be a number");
						return new Buffer(n, s);
					},
					allocBuffer: function(n) {
						if (Buffer.alloc) return Buffer.alloc(n);
						var s = new Buffer(n);
						return s.fill(0), s;
					},
					isBuffer: function(n) {
						return Buffer.isBuffer(n);
					},
					isStream: function(n) {
						return n && typeof n.on == "function" && typeof n.pause == "function" && typeof n.resume == "function";
					}
				};
			}, {}],
			15: [function(t, a, e) {
				"use strict";
				function n(E, x, z) {
					var M, F = r.getTypeOf(x), I = r.extend(z || {}, v);
					I.date = I.date || /* @__PURE__ */ new Date(), I.compression !== null && (I.compression = I.compression.toUpperCase()), typeof I.unixPermissions == "string" && (I.unixPermissions = parseInt(I.unixPermissions, 8)), I.unixPermissions && 16384 & I.unixPermissions && (I.dir = !0), I.dosPermissions && 16 & I.dosPermissions && (I.dir = !0), I.dir && (E = c(E)), I.createFolders && (M = d(E)) && y.call(this, M, !0);
					var Z = F === "string" && I.binary === !1 && I.base64 === !1;
					z && z.binary !== void 0 || (I.binary = !Z), (x instanceof p && x.uncompressedSize === 0 || I.dir || !x || x.length === 0) && (I.base64 = !1, I.binary = !0, x = "", I.compression = "STORE", F = "string");
					var j = null;
					j = x instanceof p || x instanceof u ? x : _.isNode && _.isStream(x) ? new h(E, x) : r.prepareContent(E, x, I.binary, I.optimizedBinaryString, I.base64);
					var b = new g(E, j, I);
					this.files[E] = b;
				}
				var s = t("./utf8"), r = t("./utils"), u = t("./stream/GenericWorker"), m = t("./stream/StreamHelper"), v = t("./defaults"), p = t("./compressedObject"), g = t("./zipObject"), l = t("./generate"), _ = t("./nodejsUtils"), h = t("./nodejs/NodejsStreamInputAdapter"), d = function(E) {
					E.slice(-1) === "/" && (E = E.substring(0, E.length - 1));
					var x = E.lastIndexOf("/");
					return 0 < x ? E.substring(0, x) : "";
				}, c = function(E) {
					return E.slice(-1) !== "/" && (E += "/"), E;
				}, y = function(E, x) {
					return x = x !== void 0 ? x : v.createFolders, E = c(E), this.files[E] || n.call(this, E, null, {
						dir: !0,
						createFolders: x
					}), this.files[E];
				};
				function S(E) {
					return Object.prototype.toString.call(E) === "[object RegExp]";
				}
				a.exports = {
					load: function() {
						throw new Error("This method has been removed in JSZip 3.0, please check the upgrade guide.");
					},
					forEach: function(E) {
						var x, z, M;
						for (x in this.files) M = this.files[x], (z = x.slice(this.root.length, x.length)) && x.slice(0, this.root.length) === this.root && E(z, M);
					},
					filter: function(E) {
						var x = [];
						return this.forEach(function(z, M) {
							E(z, M) && x.push(M);
						}), x;
					},
					file: function(E, x, z) {
						if (arguments.length !== 1) return E = this.root + E, n.call(this, E, x, z), this;
						if (S(E)) {
							var M = E;
							return this.filter(function(I, Z) {
								return !Z.dir && M.test(I);
							});
						}
						var F = this.files[this.root + E];
						return F && !F.dir ? F : null;
					},
					folder: function(E) {
						if (!E) return this;
						if (S(E)) return this.filter(function(F, I) {
							return I.dir && E.test(F);
						});
						var x = this.root + E, z = y.call(this, x), M = this.clone();
						return M.root = z.name, M;
					},
					remove: function(E) {
						E = this.root + E;
						var x = this.files[E];
						if (x || (E.slice(-1) !== "/" && (E += "/"), x = this.files[E]), x && !x.dir) delete this.files[E];
						else for (var z = this.filter(function(F, I) {
							return I.name.slice(0, E.length) === E;
						}), M = 0; M < z.length; M++) delete this.files[z[M].name];
						return this;
					},
					generate: function() {
						throw new Error("This method has been removed in JSZip 3.0, please check the upgrade guide.");
					},
					generateInternalStream: function(E) {
						var x, z = {};
						try {
							if ((z = r.extend(E || {}, {
								streamFiles: !1,
								compression: "STORE",
								compressionOptions: null,
								type: "",
								platform: "DOS",
								comment: null,
								mimeType: "application/zip",
								encodeFileName: s.utf8encode
							})).type = z.type.toLowerCase(), z.compression = z.compression.toUpperCase(), z.type === "binarystring" && (z.type = "string"), !z.type) throw new Error("No output type specified.");
							r.checkSupport(z.type), z.platform !== "darwin" && z.platform !== "freebsd" && z.platform !== "linux" && z.platform !== "sunos" || (z.platform = "UNIX"), z.platform === "win32" && (z.platform = "DOS");
							var M = z.comment || this.comment || "";
							x = l.generateWorker(this, z, M);
						} catch (F) {
							(x = new u("error")).error(F);
						}
						return new m(x, z.type || "string", z.mimeType);
					},
					generateAsync: function(E, x) {
						return this.generateInternalStream(E).accumulate(x);
					},
					generateNodeStream: function(E, x) {
						return (E = E || {}).type || (E.type = "nodebuffer"), this.generateInternalStream(E).toNodejsStream(x);
					}
				};
			}, {
				"./compressedObject": 2,
				"./defaults": 5,
				"./generate": 9,
				"./nodejs/NodejsStreamInputAdapter": 12,
				"./nodejsUtils": 14,
				"./stream/GenericWorker": 28,
				"./stream/StreamHelper": 29,
				"./utf8": 31,
				"./utils": 32,
				"./zipObject": 35
			}],
			16: [function(t, a, e) {
				"use strict";
				a.exports = t("stream");
			}, { stream: void 0 }],
			17: [function(t, a, e) {
				"use strict";
				var n = t("./DataReader");
				function s(r) {
					n.call(this, r);
					for (var u = 0; u < this.data.length; u++) r[u] = 255 & r[u];
				}
				t("../utils").inherits(s, n), s.prototype.byteAt = function(r) {
					return this.data[this.zero + r];
				}, s.prototype.lastIndexOfSignature = function(r) {
					for (var u = r.charCodeAt(0), m = r.charCodeAt(1), v = r.charCodeAt(2), p = r.charCodeAt(3), g = this.length - 4; 0 <= g; --g) if (this.data[g] === u && this.data[g + 1] === m && this.data[g + 2] === v && this.data[g + 3] === p) return g - this.zero;
					return -1;
				}, s.prototype.readAndCheckSignature = function(r) {
					var u = r.charCodeAt(0), m = r.charCodeAt(1), v = r.charCodeAt(2), p = r.charCodeAt(3), g = this.readData(4);
					return u === g[0] && m === g[1] && v === g[2] && p === g[3];
				}, s.prototype.readData = function(r) {
					if (this.checkOffset(r), r === 0) return [];
					var u = this.data.slice(this.zero + this.index, this.zero + this.index + r);
					return this.index += r, u;
				}, a.exports = s;
			}, {
				"../utils": 32,
				"./DataReader": 18
			}],
			18: [function(t, a, e) {
				"use strict";
				var n = t("../utils");
				function s(r) {
					this.data = r, this.length = r.length, this.index = 0, this.zero = 0;
				}
				s.prototype = {
					checkOffset: function(r) {
						this.checkIndex(this.index + r);
					},
					checkIndex: function(r) {
						if (this.length < this.zero + r || r < 0) throw new Error("End of data reached (data length = " + this.length + ", asked index = " + r + "). Corrupted zip ?");
					},
					setIndex: function(r) {
						this.checkIndex(r), this.index = r;
					},
					skip: function(r) {
						this.setIndex(this.index + r);
					},
					byteAt: function() {},
					readInt: function(r) {
						var u, m = 0;
						for (this.checkOffset(r), u = this.index + r - 1; u >= this.index; u--) m = (m << 8) + this.byteAt(u);
						return this.index += r, m;
					},
					readString: function(r) {
						return n.transformTo("string", this.readData(r));
					},
					readData: function() {},
					lastIndexOfSignature: function() {},
					readAndCheckSignature: function() {},
					readDate: function() {
						var r = this.readInt(4);
						return new Date(Date.UTC(1980 + (r >> 25 & 127), (r >> 21 & 15) - 1, r >> 16 & 31, r >> 11 & 31, r >> 5 & 63, (31 & r) << 1));
					}
				}, a.exports = s;
			}, { "../utils": 32 }],
			19: [function(t, a, e) {
				"use strict";
				var n = t("./Uint8ArrayReader");
				function s(r) {
					n.call(this, r);
				}
				t("../utils").inherits(s, n), s.prototype.readData = function(r) {
					this.checkOffset(r);
					var u = this.data.slice(this.zero + this.index, this.zero + this.index + r);
					return this.index += r, u;
				}, a.exports = s;
			}, {
				"../utils": 32,
				"./Uint8ArrayReader": 21
			}],
			20: [function(t, a, e) {
				"use strict";
				var n = t("./DataReader");
				function s(r) {
					n.call(this, r);
				}
				t("../utils").inherits(s, n), s.prototype.byteAt = function(r) {
					return this.data.charCodeAt(this.zero + r);
				}, s.prototype.lastIndexOfSignature = function(r) {
					return this.data.lastIndexOf(r) - this.zero;
				}, s.prototype.readAndCheckSignature = function(r) {
					return r === this.readData(4);
				}, s.prototype.readData = function(r) {
					this.checkOffset(r);
					var u = this.data.slice(this.zero + this.index, this.zero + this.index + r);
					return this.index += r, u;
				}, a.exports = s;
			}, {
				"../utils": 32,
				"./DataReader": 18
			}],
			21: [function(t, a, e) {
				"use strict";
				var n = t("./ArrayReader");
				function s(r) {
					n.call(this, r);
				}
				t("../utils").inherits(s, n), s.prototype.readData = function(r) {
					if (this.checkOffset(r), r === 0) return /* @__PURE__ */ new Uint8Array(0);
					var u = this.data.subarray(this.zero + this.index, this.zero + this.index + r);
					return this.index += r, u;
				}, a.exports = s;
			}, {
				"../utils": 32,
				"./ArrayReader": 17
			}],
			22: [function(t, a, e) {
				"use strict";
				var n = t("../utils"), s = t("../support"), r = t("./ArrayReader"), u = t("./StringReader"), m = t("./NodeBufferReader"), v = t("./Uint8ArrayReader");
				a.exports = function(p) {
					var g = n.getTypeOf(p);
					return n.checkSupport(g), g !== "string" || s.uint8array ? g === "nodebuffer" ? new m(p) : s.uint8array ? new v(n.transformTo("uint8array", p)) : new r(n.transformTo("array", p)) : new u(p);
				};
			}, {
				"../support": 30,
				"../utils": 32,
				"./ArrayReader": 17,
				"./NodeBufferReader": 19,
				"./StringReader": 20,
				"./Uint8ArrayReader": 21
			}],
			23: [function(t, a, e) {
				"use strict";
				e.LOCAL_FILE_HEADER = "PK", e.CENTRAL_FILE_HEADER = "PK", e.CENTRAL_DIRECTORY_END = "PK", e.ZIP64_CENTRAL_DIRECTORY_LOCATOR = "PK\x07", e.ZIP64_CENTRAL_DIRECTORY_END = "PK", e.DATA_DESCRIPTOR = "PK\x07\b";
			}, {}],
			24: [function(t, a, e) {
				"use strict";
				var n = t("./GenericWorker"), s = t("../utils");
				function r(u) {
					n.call(this, "ConvertWorker to " + u), this.destType = u;
				}
				s.inherits(r, n), r.prototype.processChunk = function(u) {
					this.push({
						data: s.transformTo(this.destType, u.data),
						meta: u.meta
					});
				}, a.exports = r;
			}, {
				"../utils": 32,
				"./GenericWorker": 28
			}],
			25: [function(t, a, e) {
				"use strict";
				var n = t("./GenericWorker"), s = t("../crc32");
				function r() {
					n.call(this, "Crc32Probe"), this.withStreamInfo("crc32", 0);
				}
				t("../utils").inherits(r, n), r.prototype.processChunk = function(u) {
					this.streamInfo.crc32 = s(u.data, this.streamInfo.crc32 || 0), this.push(u);
				}, a.exports = r;
			}, {
				"../crc32": 4,
				"../utils": 32,
				"./GenericWorker": 28
			}],
			26: [function(t, a, e) {
				"use strict";
				var n = t("../utils"), s = t("./GenericWorker");
				function r(u) {
					s.call(this, "DataLengthProbe for " + u), this.propName = u, this.withStreamInfo(u, 0);
				}
				n.inherits(r, s), r.prototype.processChunk = function(u) {
					if (u) {
						var m = this.streamInfo[this.propName] || 0;
						this.streamInfo[this.propName] = m + u.data.length;
					}
					s.prototype.processChunk.call(this, u);
				}, a.exports = r;
			}, {
				"../utils": 32,
				"./GenericWorker": 28
			}],
			27: [function(t, a, e) {
				"use strict";
				var n = t("../utils"), s = t("./GenericWorker");
				function r(u) {
					s.call(this, "DataWorker");
					var m = this;
					this.dataIsReady = !1, this.index = 0, this.max = 0, this.data = null, this.type = "", this._tickScheduled = !1, u.then(function(v) {
						m.dataIsReady = !0, m.data = v, m.max = v && v.length || 0, m.type = n.getTypeOf(v), m.isPaused || m._tickAndRepeat();
					}, function(v) {
						m.error(v);
					});
				}
				n.inherits(r, s), r.prototype.cleanUp = function() {
					s.prototype.cleanUp.call(this), this.data = null;
				}, r.prototype.resume = function() {
					return !!s.prototype.resume.call(this) && (!this._tickScheduled && this.dataIsReady && (this._tickScheduled = !0, n.delay(this._tickAndRepeat, [], this)), !0);
				}, r.prototype._tickAndRepeat = function() {
					this._tickScheduled = !1, this.isPaused || this.isFinished || (this._tick(), this.isFinished || (n.delay(this._tickAndRepeat, [], this), this._tickScheduled = !0));
				}, r.prototype._tick = function() {
					if (this.isPaused || this.isFinished) return !1;
					var u = null, m = Math.min(this.max, this.index + 16384);
					if (this.index >= this.max) return this.end();
					switch (this.type) {
						case "string":
							u = this.data.substring(this.index, m);
							break;
						case "uint8array":
							u = this.data.subarray(this.index, m);
							break;
						case "array":
						case "nodebuffer": u = this.data.slice(this.index, m);
					}
					return this.index = m, this.push({
						data: u,
						meta: { percent: this.max ? this.index / this.max * 100 : 0 }
					});
				}, a.exports = r;
			}, {
				"../utils": 32,
				"./GenericWorker": 28
			}],
			28: [function(t, a, e) {
				"use strict";
				function n(s) {
					this.name = s || "default", this.streamInfo = {}, this.generatedError = null, this.extraStreamInfo = {}, this.isPaused = !0, this.isFinished = !1, this.isLocked = !1, this._listeners = {
						data: [],
						end: [],
						error: []
					}, this.previous = null;
				}
				n.prototype = {
					push: function(s) {
						this.emit("data", s);
					},
					end: function() {
						if (this.isFinished) return !1;
						this.flush();
						try {
							this.emit("end"), this.cleanUp(), this.isFinished = !0;
						} catch (s) {
							this.emit("error", s);
						}
						return !0;
					},
					error: function(s) {
						return !this.isFinished && (this.isPaused ? this.generatedError = s : (this.isFinished = !0, this.emit("error", s), this.previous && this.previous.error(s), this.cleanUp()), !0);
					},
					on: function(s, r) {
						return this._listeners[s].push(r), this;
					},
					cleanUp: function() {
						this.streamInfo = this.generatedError = this.extraStreamInfo = null, this._listeners = [];
					},
					emit: function(s, r) {
						if (this._listeners[s]) for (var u = 0; u < this._listeners[s].length; u++) this._listeners[s][u].call(this, r);
					},
					pipe: function(s) {
						return s.registerPrevious(this);
					},
					registerPrevious: function(s) {
						if (this.isLocked) throw new Error("The stream '" + this + "' has already been used.");
						this.streamInfo = s.streamInfo, this.mergeStreamInfo(), this.previous = s;
						var r = this;
						return s.on("data", function(u) {
							r.processChunk(u);
						}), s.on("end", function() {
							r.end();
						}), s.on("error", function(u) {
							r.error(u);
						}), this;
					},
					pause: function() {
						return !this.isPaused && !this.isFinished && (this.isPaused = !0, this.previous && this.previous.pause(), !0);
					},
					resume: function() {
						if (!this.isPaused || this.isFinished) return !1;
						var s = this.isPaused = !1;
						return this.generatedError && (this.error(this.generatedError), s = !0), this.previous && this.previous.resume(), !s;
					},
					flush: function() {},
					processChunk: function(s) {
						this.push(s);
					},
					withStreamInfo: function(s, r) {
						return this.extraStreamInfo[s] = r, this.mergeStreamInfo(), this;
					},
					mergeStreamInfo: function() {
						for (var s in this.extraStreamInfo) Object.prototype.hasOwnProperty.call(this.extraStreamInfo, s) && (this.streamInfo[s] = this.extraStreamInfo[s]);
					},
					lock: function() {
						if (this.isLocked) throw new Error("The stream '" + this + "' has already been used.");
						this.isLocked = !0, this.previous && this.previous.lock();
					},
					toString: function() {
						var s = "Worker " + this.name;
						return this.previous ? this.previous + " -> " + s : s;
					}
				}, a.exports = n;
			}, {}],
			29: [function(t, a, e) {
				"use strict";
				var n = t("../utils"), s = t("./ConvertWorker"), r = t("./GenericWorker"), u = t("../base64"), m = t("../support"), v = t("../external"), p = null;
				if (m.nodestream) try {
					p = t("../nodejs/NodejsStreamOutputAdapter");
				} catch {}
				function g(_, h) {
					return new v.Promise(function(d, c) {
						var y = [], S = _._internalType, E = _._outputType, x = _._mimeType;
						_.on("data", function(z, M) {
							y.push(z), h && h(M);
						}).on("error", function(z) {
							y = [], c(z);
						}).on("end", function() {
							try {
								d((function(z, M, F) {
									switch (z) {
										case "blob": return n.newBlob(n.transformTo("arraybuffer", M), F);
										case "base64": return u.encode(M);
										default: return n.transformTo(z, M);
									}
								})(E, (function(z, M) {
									var F, I = 0, Z = null, j = 0;
									for (F = 0; F < M.length; F++) j += M[F].length;
									switch (z) {
										case "string": return M.join("");
										case "array": return Array.prototype.concat.apply([], M);
										case "uint8array":
											for (Z = new Uint8Array(j), F = 0; F < M.length; F++) Z.set(M[F], I), I += M[F].length;
											return Z;
										case "nodebuffer": return Buffer.concat(M);
										default: throw new Error("concat : unsupported type '" + z + "'");
									}
								})(S, y), x));
							} catch (z) {
								c(z);
							}
							y = [];
						}).resume();
					});
				}
				function l(_, h, d) {
					var c = h;
					switch (h) {
						case "blob":
						case "arraybuffer":
							c = "uint8array";
							break;
						case "base64": c = "string";
					}
					try {
						this._internalType = c, this._outputType = h, this._mimeType = d, n.checkSupport(c), this._worker = _.pipe(new s(c)), _.lock();
					} catch (y) {
						this._worker = new r("error"), this._worker.error(y);
					}
				}
				l.prototype = {
					accumulate: function(_) {
						return g(this, _);
					},
					on: function(_, h) {
						var d = this;
						return _ === "data" ? this._worker.on(_, function(c) {
							h.call(d, c.data, c.meta);
						}) : this._worker.on(_, function() {
							n.delay(h, arguments, d);
						}), this;
					},
					resume: function() {
						return n.delay(this._worker.resume, [], this._worker), this;
					},
					pause: function() {
						return this._worker.pause(), this;
					},
					toNodejsStream: function(_) {
						if (n.checkSupport("nodestream"), this._outputType !== "nodebuffer") throw new Error(this._outputType + " is not supported by this method");
						return new p(this, { objectMode: this._outputType !== "nodebuffer" }, _);
					}
				}, a.exports = l;
			}, {
				"../base64": 1,
				"../external": 6,
				"../nodejs/NodejsStreamOutputAdapter": 13,
				"../support": 30,
				"../utils": 32,
				"./ConvertWorker": 24,
				"./GenericWorker": 28
			}],
			30: [function(t, a, e) {
				"use strict";
				if (e.base64 = !0, e.array = !0, e.string = !0, e.arraybuffer = typeof ArrayBuffer < "u" && typeof Uint8Array < "u", e.nodebuffer = typeof Buffer < "u", e.uint8array = typeof Uint8Array < "u", typeof ArrayBuffer > "u") e.blob = !1;
				else {
					var n = /* @__PURE__ */ new ArrayBuffer(0);
					try {
						e.blob = new Blob([n], { type: "application/zip" }).size === 0;
					} catch {
						try {
							var s = new (self.BlobBuilder || self.WebKitBlobBuilder || self.MozBlobBuilder || self.MSBlobBuilder)();
							s.append(n), e.blob = s.getBlob("application/zip").size === 0;
						} catch {
							e.blob = !1;
						}
					}
				}
				try {
					e.nodestream = !!t("readable-stream").Readable;
				} catch {
					e.nodestream = !1;
				}
			}, { "readable-stream": 16 }],
			31: [function(t, a, e) {
				"use strict";
				for (var n = t("./utils"), s = t("./support"), r = t("./nodejsUtils"), u = t("./stream/GenericWorker"), m = new Array(256), v = 0; v < 256; v++) m[v] = 252 <= v ? 6 : 248 <= v ? 5 : 240 <= v ? 4 : 224 <= v ? 3 : 192 <= v ? 2 : 1;
				m[254] = m[254] = 1;
				function p() {
					u.call(this, "utf-8 decode"), this.leftOver = null;
				}
				function g() {
					u.call(this, "utf-8 encode");
				}
				e.utf8encode = function(l) {
					return s.nodebuffer ? r.newBufferFrom(l, "utf-8") : (function(_) {
						var h, d, c, y, S, E = _.length, x = 0;
						for (y = 0; y < E; y++) (64512 & (d = _.charCodeAt(y))) == 55296 && y + 1 < E && (64512 & (c = _.charCodeAt(y + 1))) == 56320 && (d = 65536 + (d - 55296 << 10) + (c - 56320), y++), x += d < 128 ? 1 : d < 2048 ? 2 : d < 65536 ? 3 : 4;
						for (h = s.uint8array ? new Uint8Array(x) : new Array(x), y = S = 0; S < x; y++) (64512 & (d = _.charCodeAt(y))) == 55296 && y + 1 < E && (64512 & (c = _.charCodeAt(y + 1))) == 56320 && (d = 65536 + (d - 55296 << 10) + (c - 56320), y++), d < 128 ? h[S++] = d : (d < 2048 ? h[S++] = 192 | d >>> 6 : (d < 65536 ? h[S++] = 224 | d >>> 12 : (h[S++] = 240 | d >>> 18, h[S++] = 128 | d >>> 12 & 63), h[S++] = 128 | d >>> 6 & 63), h[S++] = 128 | 63 & d);
						return h;
					})(l);
				}, e.utf8decode = function(l) {
					return s.nodebuffer ? n.transformTo("nodebuffer", l).toString("utf-8") : (function(_) {
						var h, d, c, y, S = _.length, E = new Array(2 * S);
						for (h = d = 0; h < S;) if ((c = _[h++]) < 128) E[d++] = c;
						else if (4 < (y = m[c])) E[d++] = 65533, h += y - 1;
						else {
							for (c &= y === 2 ? 31 : y === 3 ? 15 : 7; 1 < y && h < S;) c = c << 6 | 63 & _[h++], y--;
							1 < y ? E[d++] = 65533 : c < 65536 ? E[d++] = c : (c -= 65536, E[d++] = 55296 | c >> 10 & 1023, E[d++] = 56320 | 1023 & c);
						}
						return E.length !== d && (E.subarray ? E = E.subarray(0, d) : E.length = d), n.applyFromCharCode(E);
					})(l = n.transformTo(s.uint8array ? "uint8array" : "array", l));
				}, n.inherits(p, u), p.prototype.processChunk = function(l) {
					var _ = n.transformTo(s.uint8array ? "uint8array" : "array", l.data);
					if (this.leftOver && this.leftOver.length) {
						if (s.uint8array) {
							var h = _;
							(_ = new Uint8Array(h.length + this.leftOver.length)).set(this.leftOver, 0), _.set(h, this.leftOver.length);
						} else _ = this.leftOver.concat(_);
						this.leftOver = null;
					}
					var d = (function(y, S) {
						var E;
						for ((S = S || y.length) > y.length && (S = y.length), E = S - 1; 0 <= E && (192 & y[E]) == 128;) E--;
						return E < 0 || E === 0 ? S : E + m[y[E]] > S ? E : S;
					})(_), c = _;
					d !== _.length && (s.uint8array ? (c = _.subarray(0, d), this.leftOver = _.subarray(d, _.length)) : (c = _.slice(0, d), this.leftOver = _.slice(d, _.length))), this.push({
						data: e.utf8decode(c),
						meta: l.meta
					});
				}, p.prototype.flush = function() {
					this.leftOver && this.leftOver.length && (this.push({
						data: e.utf8decode(this.leftOver),
						meta: {}
					}), this.leftOver = null);
				}, e.Utf8DecodeWorker = p, n.inherits(g, u), g.prototype.processChunk = function(l) {
					this.push({
						data: e.utf8encode(l.data),
						meta: l.meta
					});
				}, e.Utf8EncodeWorker = g;
			}, {
				"./nodejsUtils": 14,
				"./stream/GenericWorker": 28,
				"./support": 30,
				"./utils": 32
			}],
			32: [function(t, a, e) {
				"use strict";
				var n = t("./support"), s = t("./base64"), r = t("./nodejsUtils"), u = t("./external");
				function m(h) {
					return h;
				}
				function v(h, d) {
					for (var c = 0; c < h.length; ++c) d[c] = 255 & h.charCodeAt(c);
					return d;
				}
				t("setimmediate"), e.newBlob = function(h, d) {
					e.checkSupport("blob");
					try {
						return new Blob([h], { type: d });
					} catch {
						try {
							var c = new (self.BlobBuilder || self.WebKitBlobBuilder || self.MozBlobBuilder || self.MSBlobBuilder)();
							return c.append(h), c.getBlob(d);
						} catch {
							throw new Error("Bug : can't construct the Blob.");
						}
					}
				};
				var p = {
					stringifyByChunk: function(h, d, c) {
						var y = [], S = 0, E = h.length;
						if (E <= c) return String.fromCharCode.apply(null, h);
						for (; S < E;) d === "array" || d === "nodebuffer" ? y.push(String.fromCharCode.apply(null, h.slice(S, Math.min(S + c, E)))) : y.push(String.fromCharCode.apply(null, h.subarray(S, Math.min(S + c, E)))), S += c;
						return y.join("");
					},
					stringifyByChar: function(h) {
						for (var d = "", c = 0; c < h.length; c++) d += String.fromCharCode(h[c]);
						return d;
					},
					applyCanBeUsed: {
						uint8array: (function() {
							try {
								return n.uint8array && String.fromCharCode.apply(null, /* @__PURE__ */ new Uint8Array(1)).length === 1;
							} catch {
								return !1;
							}
						})(),
						nodebuffer: (function() {
							try {
								return n.nodebuffer && String.fromCharCode.apply(null, r.allocBuffer(1)).length === 1;
							} catch {
								return !1;
							}
						})()
					}
				};
				function g(h) {
					var d = 65536, c = e.getTypeOf(h), y = !0;
					if (c === "uint8array" ? y = p.applyCanBeUsed.uint8array : c === "nodebuffer" && (y = p.applyCanBeUsed.nodebuffer), y) for (; 1 < d;) try {
						return p.stringifyByChunk(h, c, d);
					} catch {
						d = Math.floor(d / 2);
					}
					return p.stringifyByChar(h);
				}
				function l(h, d) {
					for (var c = 0; c < h.length; c++) d[c] = h[c];
					return d;
				}
				e.applyFromCharCode = g;
				var _ = {};
				_.string = {
					string: m,
					array: function(h) {
						return v(h, new Array(h.length));
					},
					arraybuffer: function(h) {
						return _.string.uint8array(h).buffer;
					},
					uint8array: function(h) {
						return v(h, new Uint8Array(h.length));
					},
					nodebuffer: function(h) {
						return v(h, r.allocBuffer(h.length));
					}
				}, _.array = {
					string: g,
					array: m,
					arraybuffer: function(h) {
						return new Uint8Array(h).buffer;
					},
					uint8array: function(h) {
						return new Uint8Array(h);
					},
					nodebuffer: function(h) {
						return r.newBufferFrom(h);
					}
				}, _.arraybuffer = {
					string: function(h) {
						return g(new Uint8Array(h));
					},
					array: function(h) {
						return l(new Uint8Array(h), new Array(h.byteLength));
					},
					arraybuffer: m,
					uint8array: function(h) {
						return new Uint8Array(h);
					},
					nodebuffer: function(h) {
						return r.newBufferFrom(new Uint8Array(h));
					}
				}, _.uint8array = {
					string: g,
					array: function(h) {
						return l(h, new Array(h.length));
					},
					arraybuffer: function(h) {
						return h.buffer;
					},
					uint8array: m,
					nodebuffer: function(h) {
						return r.newBufferFrom(h);
					}
				}, _.nodebuffer = {
					string: g,
					array: function(h) {
						return l(h, new Array(h.length));
					},
					arraybuffer: function(h) {
						return _.nodebuffer.uint8array(h).buffer;
					},
					uint8array: function(h) {
						return l(h, new Uint8Array(h.length));
					},
					nodebuffer: m
				}, e.transformTo = function(h, d) {
					return d = d || "", h ? (e.checkSupport(h), _[e.getTypeOf(d)][h](d)) : d;
				}, e.resolve = function(h) {
					for (var d = h.split("/"), c = [], y = 0; y < d.length; y++) {
						var S = d[y];
						S === "." || S === "" && y !== 0 && y !== d.length - 1 || (S === ".." ? c.pop() : c.push(S));
					}
					return c.join("/");
				}, e.getTypeOf = function(h) {
					if (typeof h == "string") return "string";
					var d = Object.prototype.toString.call(h);
					return d === "[object Array]" ? "array" : n.nodebuffer && r.isBuffer(h) ? "nodebuffer" : n.uint8array && d === "[object Uint8Array]" ? "uint8array" : n.arraybuffer && d === "[object ArrayBuffer]" ? "arraybuffer" : void 0;
				}, e.checkSupport = function(h) {
					if (!n[h.toLowerCase()]) throw new Error(h + " is not supported by this platform");
				}, e.MAX_VALUE_16BITS = 65535, e.MAX_VALUE_32BITS = -1, e.pretty = function(h) {
					var d, c, y = "";
					for (c = 0; c < (h || "").length; c++) y += "\\x" + ((d = h.charCodeAt(c)) < 16 ? "0" : "") + d.toString(16).toUpperCase();
					return y;
				}, e.delay = function(h, d, c) {
					setImmediate(function() {
						h.apply(c || null, d || []);
					});
				}, e.inherits = function(h, d) {
					function c() {}
					c.prototype = d.prototype, h.prototype = new c();
				}, e.extend = function() {
					var h, d, c = {};
					for (h = 0; h < arguments.length; h++) for (d in arguments[h]) Object.prototype.hasOwnProperty.call(arguments[h], d) && c[d] === void 0 && (c[d] = arguments[h][d]);
					return c;
				}, e.prepareContent = function(h, d, c, y, S) {
					return u.Promise.resolve(d).then(function(E) {
						return n.blob && (E instanceof Blob || ["[object File]", "[object Blob]"].indexOf(Object.prototype.toString.call(E)) !== -1) ? Blob.prototype.arrayBuffer !== void 0 ? E.arrayBuffer() : typeof FileReader < "u" ? new u.Promise(function(x, z) {
							var M = new FileReader();
							M.onload = function(F) {
								x(F.target.result);
							}, M.onerror = function(F) {
								z(F.target.error);
							}, M.readAsArrayBuffer(E);
						}) : u.Promise.reject(/* @__PURE__ */ new Error(h + " is a Blob, but we have no way of reading it.")) : E;
					}).then(function(E) {
						var x = e.getTypeOf(E);
						return x ? (x === "arraybuffer" ? E = e.transformTo("uint8array", E) : x === "string" && (S ? E = s.decode(E) : c && y !== !0 && (E = (function(z) {
							return v(z, n.uint8array ? new Uint8Array(z.length) : new Array(z.length));
						})(E))), E) : u.Promise.reject(/* @__PURE__ */ new Error("Can't read the data of '" + h + "'. Is it in a supported JavaScript type (String, Blob, ArrayBuffer, etc) ?"));
					});
				};
			}, {
				"./base64": 1,
				"./external": 6,
				"./nodejsUtils": 14,
				"./support": 30,
				setimmediate: 54
			}],
			33: [function(t, a, e) {
				"use strict";
				var n = t("./reader/readerFor"), s = t("./utils"), r = t("./signature"), u = t("./zipEntry"), m = t("./support");
				function v(p) {
					this.files = [], this.loadOptions = p;
				}
				v.prototype = {
					checkSignature: function(p) {
						if (!this.reader.readAndCheckSignature(p)) {
							this.reader.index -= 4;
							var g = this.reader.readString(4);
							throw new Error("Corrupted zip or bug: unexpected signature (" + s.pretty(g) + ", expected " + s.pretty(p) + ")");
						}
					},
					isSignature: function(p, g) {
						var l = this.reader.index;
						this.reader.setIndex(p);
						var _ = this.reader.readString(4) === g;
						return this.reader.setIndex(l), _;
					},
					readBlockEndOfCentral: function() {
						this.diskNumber = this.reader.readInt(2), this.diskWithCentralDirStart = this.reader.readInt(2), this.centralDirRecordsOnThisDisk = this.reader.readInt(2), this.centralDirRecords = this.reader.readInt(2), this.centralDirSize = this.reader.readInt(4), this.centralDirOffset = this.reader.readInt(4), this.zipCommentLength = this.reader.readInt(2);
						var p = this.reader.readData(this.zipCommentLength), g = m.uint8array ? "uint8array" : "array", l = s.transformTo(g, p);
						this.zipComment = this.loadOptions.decodeFileName(l);
					},
					readBlockZip64EndOfCentral: function() {
						this.zip64EndOfCentralSize = this.reader.readInt(8), this.reader.skip(4), this.diskNumber = this.reader.readInt(4), this.diskWithCentralDirStart = this.reader.readInt(4), this.centralDirRecordsOnThisDisk = this.reader.readInt(8), this.centralDirRecords = this.reader.readInt(8), this.centralDirSize = this.reader.readInt(8), this.centralDirOffset = this.reader.readInt(8), this.zip64ExtensibleData = {};
						for (var p, g, l, _ = this.zip64EndOfCentralSize - 44; 0 < _;) p = this.reader.readInt(2), g = this.reader.readInt(4), l = this.reader.readData(g), this.zip64ExtensibleData[p] = {
							id: p,
							length: g,
							value: l
						};
					},
					readBlockZip64EndOfCentralLocator: function() {
						if (this.diskWithZip64CentralDirStart = this.reader.readInt(4), this.relativeOffsetEndOfZip64CentralDir = this.reader.readInt(8), this.disksCount = this.reader.readInt(4), 1 < this.disksCount) throw new Error("Multi-volumes zip are not supported");
					},
					readLocalFiles: function() {
						for (var p = 0, g; p < this.files.length; p++) g = this.files[p], this.reader.setIndex(g.localHeaderOffset), this.checkSignature(r.LOCAL_FILE_HEADER), g.readLocalPart(this.reader), g.handleUTF8(), g.processAttributes();
					},
					readCentralDir: function() {
						var p;
						for (this.reader.setIndex(this.centralDirOffset); this.reader.readAndCheckSignature(r.CENTRAL_FILE_HEADER);) (p = new u({ zip64: this.zip64 }, this.loadOptions)).readCentralPart(this.reader), this.files.push(p);
						if (this.centralDirRecords !== this.files.length && this.centralDirRecords !== 0 && this.files.length === 0) throw new Error("Corrupted zip or bug: expected " + this.centralDirRecords + " records in central dir, got " + this.files.length);
					},
					readEndOfCentral: function() {
						var p = this.reader.lastIndexOfSignature(r.CENTRAL_DIRECTORY_END);
						if (p < 0) throw this.isSignature(0, r.LOCAL_FILE_HEADER) ? /* @__PURE__ */ new Error("Corrupted zip: can't find end of central directory") : /* @__PURE__ */ new Error("Can't find end of central directory : is this a zip file ? If it is, see https://stuk.github.io/jszip/documentation/howto/read_zip.html");
						this.reader.setIndex(p);
						var g = p;
						if (this.checkSignature(r.CENTRAL_DIRECTORY_END), this.readBlockEndOfCentral(), this.diskNumber === s.MAX_VALUE_16BITS || this.diskWithCentralDirStart === s.MAX_VALUE_16BITS || this.centralDirRecordsOnThisDisk === s.MAX_VALUE_16BITS || this.centralDirRecords === s.MAX_VALUE_16BITS || this.centralDirSize === s.MAX_VALUE_32BITS || this.centralDirOffset === s.MAX_VALUE_32BITS) {
							if (this.zip64 = !0, (p = this.reader.lastIndexOfSignature(r.ZIP64_CENTRAL_DIRECTORY_LOCATOR)) < 0) throw new Error("Corrupted zip: can't find the ZIP64 end of central directory locator");
							if (this.reader.setIndex(p), this.checkSignature(r.ZIP64_CENTRAL_DIRECTORY_LOCATOR), this.readBlockZip64EndOfCentralLocator(), !this.isSignature(this.relativeOffsetEndOfZip64CentralDir, r.ZIP64_CENTRAL_DIRECTORY_END) && (this.relativeOffsetEndOfZip64CentralDir = this.reader.lastIndexOfSignature(r.ZIP64_CENTRAL_DIRECTORY_END), this.relativeOffsetEndOfZip64CentralDir < 0)) throw new Error("Corrupted zip: can't find the ZIP64 end of central directory");
							this.reader.setIndex(this.relativeOffsetEndOfZip64CentralDir), this.checkSignature(r.ZIP64_CENTRAL_DIRECTORY_END), this.readBlockZip64EndOfCentral();
						}
						var l = this.centralDirOffset + this.centralDirSize;
						this.zip64 && (l += 20, l += 12 + this.zip64EndOfCentralSize);
						var _ = g - l;
						if (0 < _) this.isSignature(g, r.CENTRAL_FILE_HEADER) || (this.reader.zero = _);
						else if (_ < 0) throw new Error("Corrupted zip: missing " + Math.abs(_) + " bytes.");
					},
					prepareReader: function(p) {
						this.reader = n(p);
					},
					load: function(p) {
						this.prepareReader(p), this.readEndOfCentral(), this.readCentralDir(), this.readLocalFiles();
					}
				}, a.exports = v;
			}, {
				"./reader/readerFor": 22,
				"./signature": 23,
				"./support": 30,
				"./utils": 32,
				"./zipEntry": 34
			}],
			34: [function(t, a, e) {
				"use strict";
				var n = t("./reader/readerFor"), s = t("./utils"), r = t("./compressedObject"), u = t("./crc32"), m = t("./utf8"), v = t("./compressions"), p = t("./support");
				function g(l, _) {
					this.options = l, this.loadOptions = _;
				}
				g.prototype = {
					isEncrypted: function() {
						return (1 & this.bitFlag) == 1;
					},
					useUTF8: function() {
						return (2048 & this.bitFlag) == 2048;
					},
					readLocalPart: function(l) {
						var _, h;
						if (l.skip(22), this.fileNameLength = l.readInt(2), h = l.readInt(2), this.fileName = l.readData(this.fileNameLength), l.skip(h), this.compressedSize === -1 || this.uncompressedSize === -1) throw new Error("Bug or corrupted zip : didn't get enough information from the central directory (compressedSize === -1 || uncompressedSize === -1)");
						if ((_ = (function(d) {
							for (var c in v) if (Object.prototype.hasOwnProperty.call(v, c) && v[c].magic === d) return v[c];
							return null;
						})(this.compressionMethod)) === null) throw new Error("Corrupted zip : compression " + s.pretty(this.compressionMethod) + " unknown (inner file : " + s.transformTo("string", this.fileName) + ")");
						this.decompressed = new r(this.compressedSize, this.uncompressedSize, this.crc32, _, l.readData(this.compressedSize));
					},
					readCentralPart: function(l) {
						this.versionMadeBy = l.readInt(2), l.skip(2), this.bitFlag = l.readInt(2), this.compressionMethod = l.readString(2), this.date = l.readDate(), this.crc32 = l.readInt(4), this.compressedSize = l.readInt(4), this.uncompressedSize = l.readInt(4);
						var _ = l.readInt(2);
						if (this.extraFieldsLength = l.readInt(2), this.fileCommentLength = l.readInt(2), this.diskNumberStart = l.readInt(2), this.internalFileAttributes = l.readInt(2), this.externalFileAttributes = l.readInt(4), this.localHeaderOffset = l.readInt(4), this.isEncrypted()) throw new Error("Encrypted zip are not supported");
						l.skip(_), this.readExtraFields(l), this.parseZIP64ExtraField(l), this.fileComment = l.readData(this.fileCommentLength);
					},
					processAttributes: function() {
						this.unixPermissions = null, this.dosPermissions = null;
						var l = this.versionMadeBy >> 8;
						this.dir = !!(16 & this.externalFileAttributes), l == 0 && (this.dosPermissions = 63 & this.externalFileAttributes), l == 3 && (this.unixPermissions = this.externalFileAttributes >> 16 & 65535), this.dir || this.fileNameStr.slice(-1) !== "/" || (this.dir = !0);
					},
					parseZIP64ExtraField: function() {
						if (this.extraFields[1]) {
							var l = n(this.extraFields[1].value);
							this.uncompressedSize === s.MAX_VALUE_32BITS && (this.uncompressedSize = l.readInt(8)), this.compressedSize === s.MAX_VALUE_32BITS && (this.compressedSize = l.readInt(8)), this.localHeaderOffset === s.MAX_VALUE_32BITS && (this.localHeaderOffset = l.readInt(8)), this.diskNumberStart === s.MAX_VALUE_32BITS && (this.diskNumberStart = l.readInt(4));
						}
					},
					readExtraFields: function(l) {
						var _, h, d, c = l.index + this.extraFieldsLength;
						for (this.extraFields || (this.extraFields = {}); l.index + 4 < c;) _ = l.readInt(2), h = l.readInt(2), d = l.readData(h), this.extraFields[_] = {
							id: _,
							length: h,
							value: d
						};
						l.setIndex(c);
					},
					handleUTF8: function() {
						var l = p.uint8array ? "uint8array" : "array";
						if (this.useUTF8()) this.fileNameStr = m.utf8decode(this.fileName), this.fileCommentStr = m.utf8decode(this.fileComment);
						else {
							var _ = this.findExtraFieldUnicodePath();
							if (_ !== null) this.fileNameStr = _;
							else {
								var h = s.transformTo(l, this.fileName);
								this.fileNameStr = this.loadOptions.decodeFileName(h);
							}
							var d = this.findExtraFieldUnicodeComment();
							if (d !== null) this.fileCommentStr = d;
							else {
								var c = s.transformTo(l, this.fileComment);
								this.fileCommentStr = this.loadOptions.decodeFileName(c);
							}
						}
					},
					findExtraFieldUnicodePath: function() {
						var l = this.extraFields[28789];
						if (l) {
							var _ = n(l.value);
							return _.readInt(1) !== 1 || u(this.fileName) !== _.readInt(4) ? null : m.utf8decode(_.readData(l.length - 5));
						}
						return null;
					},
					findExtraFieldUnicodeComment: function() {
						var l = this.extraFields[25461];
						if (l) {
							var _ = n(l.value);
							return _.readInt(1) !== 1 || u(this.fileComment) !== _.readInt(4) ? null : m.utf8decode(_.readData(l.length - 5));
						}
						return null;
					}
				}, a.exports = g;
			}, {
				"./compressedObject": 2,
				"./compressions": 3,
				"./crc32": 4,
				"./reader/readerFor": 22,
				"./support": 30,
				"./utf8": 31,
				"./utils": 32
			}],
			35: [function(t, a, e) {
				"use strict";
				function n(_, h, d) {
					this.name = _, this.dir = d.dir, this.date = d.date, this.comment = d.comment, this.unixPermissions = d.unixPermissions, this.dosPermissions = d.dosPermissions, this._data = h, this._dataBinary = d.binary, this.options = {
						compression: d.compression,
						compressionOptions: d.compressionOptions
					};
				}
				var s = t("./stream/StreamHelper"), r = t("./stream/DataWorker"), u = t("./utf8"), m = t("./compressedObject"), v = t("./stream/GenericWorker");
				n.prototype = {
					internalStream: function(_) {
						var h = null, d = "string";
						try {
							if (!_) throw new Error("No output type specified.");
							var c = (d = _.toLowerCase()) === "string" || d === "text";
							d !== "binarystring" && d !== "text" || (d = "string"), h = this._decompressWorker();
							var y = !this._dataBinary;
							y && !c && (h = h.pipe(new u.Utf8EncodeWorker())), !y && c && (h = h.pipe(new u.Utf8DecodeWorker()));
						} catch (S) {
							(h = new v("error")).error(S);
						}
						return new s(h, d, "");
					},
					async: function(_, h) {
						return this.internalStream(_).accumulate(h);
					},
					nodeStream: function(_, h) {
						return this.internalStream(_ || "nodebuffer").toNodejsStream(h);
					},
					_compressWorker: function(_, h) {
						if (this._data instanceof m && this._data.compression.magic === _.magic) return this._data.getCompressedWorker();
						var d = this._decompressWorker();
						return this._dataBinary || (d = d.pipe(new u.Utf8EncodeWorker())), m.createWorkerFrom(d, _, h);
					},
					_decompressWorker: function() {
						return this._data instanceof m ? this._data.getContentWorker() : this._data instanceof v ? this._data : new r(this._data);
					}
				};
				for (var p = [
					"asText",
					"asBinary",
					"asNodeBuffer",
					"asUint8Array",
					"asArrayBuffer"
				], g = function() {
					throw new Error("This method has been removed in JSZip 3.0, please check the upgrade guide.");
				}, l = 0; l < p.length; l++) n.prototype[p[l]] = g;
				a.exports = n;
			}, {
				"./compressedObject": 2,
				"./stream/DataWorker": 27,
				"./stream/GenericWorker": 28,
				"./stream/StreamHelper": 29,
				"./utf8": 31
			}],
			36: [function(t, a, e) {
				(function(n) {
					"use strict";
					var s, r, u = n.MutationObserver || n.WebKitMutationObserver;
					if (u) {
						var m = 0, v = new u(_), p = n.document.createTextNode("");
						v.observe(p, { characterData: !0 }), s = function() {
							p.data = m = ++m % 2;
						};
					} else if (n.setImmediate || n.MessageChannel === void 0) s = "document" in n && "onreadystatechange" in n.document.createElement("script") ? function() {
						var h = n.document.createElement("script");
						h.onreadystatechange = function() {
							_(), h.onreadystatechange = null, h.parentNode.removeChild(h), h = null;
						}, n.document.documentElement.appendChild(h);
					} : function() {
						setTimeout(_, 0);
					};
					else {
						var g = new n.MessageChannel();
						g.port1.onmessage = _, s = function() {
							g.port2.postMessage(0);
						};
					}
					var l = [];
					function _() {
						var h, d;
						r = !0;
						for (var c = l.length; c;) {
							for (d = l, l = [], h = -1; ++h < c;) d[h]();
							c = l.length;
						}
						r = !1;
					}
					a.exports = function(h) {
						l.push(h) !== 1 || r || s();
					};
				}).call(this, typeof global < "u" ? global : typeof self < "u" ? self : typeof window < "u" ? window : {});
			}, {}],
			37: [function(t, a, e) {
				"use strict";
				var n = t("immediate");
				function s() {}
				var r = {}, u = ["REJECTED"], m = ["FULFILLED"], v = ["PENDING"];
				function p(c) {
					if (typeof c != "function") throw new TypeError("resolver must be a function");
					this.state = v, this.queue = [], this.outcome = void 0, c !== s && h(this, c);
				}
				function g(c, y, S) {
					this.promise = c, typeof y == "function" && (this.onFulfilled = y, this.callFulfilled = this.otherCallFulfilled), typeof S == "function" && (this.onRejected = S, this.callRejected = this.otherCallRejected);
				}
				function l(c, y, S) {
					n(function() {
						var E;
						try {
							E = y(S);
						} catch (x) {
							return r.reject(c, x);
						}
						E === c ? r.reject(c, /* @__PURE__ */ new TypeError("Cannot resolve promise with itself")) : r.resolve(c, E);
					});
				}
				function _(c) {
					var y = c && c.then;
					if (c && (typeof c == "object" || typeof c == "function") && typeof y == "function") return function() {
						y.apply(c, arguments);
					};
				}
				function h(c, y) {
					var S = !1;
					function E(M) {
						S || (S = !0, r.reject(c, M));
					}
					function x(M) {
						S || (S = !0, r.resolve(c, M));
					}
					var z = d(function() {
						y(x, E);
					});
					z.status === "error" && E(z.value);
				}
				function d(c, y) {
					var S = {};
					try {
						S.value = c(y), S.status = "success";
					} catch (E) {
						S.status = "error", S.value = E;
					}
					return S;
				}
				(a.exports = p).prototype.finally = function(c) {
					if (typeof c != "function") return this;
					var y = this.constructor;
					return this.then(function(S) {
						return y.resolve(c()).then(function() {
							return S;
						});
					}, function(S) {
						return y.resolve(c()).then(function() {
							throw S;
						});
					});
				}, p.prototype.catch = function(c) {
					return this.then(null, c);
				}, p.prototype.then = function(c, y) {
					if (typeof c != "function" && this.state === m || typeof y != "function" && this.state === u) return this;
					var S = new this.constructor(s);
					return this.state !== v ? l(S, this.state === m ? c : y, this.outcome) : this.queue.push(new g(S, c, y)), S;
				}, g.prototype.callFulfilled = function(c) {
					r.resolve(this.promise, c);
				}, g.prototype.otherCallFulfilled = function(c) {
					l(this.promise, this.onFulfilled, c);
				}, g.prototype.callRejected = function(c) {
					r.reject(this.promise, c);
				}, g.prototype.otherCallRejected = function(c) {
					l(this.promise, this.onRejected, c);
				}, r.resolve = function(c, y) {
					var S = d(_, y);
					if (S.status === "error") return r.reject(c, S.value);
					var E = S.value;
					if (E) h(c, E);
					else {
						c.state = m, c.outcome = y;
						for (var x = -1, z = c.queue.length; ++x < z;) c.queue[x].callFulfilled(y);
					}
					return c;
				}, r.reject = function(c, y) {
					c.state = u, c.outcome = y;
					for (var S = -1, E = c.queue.length; ++S < E;) c.queue[S].callRejected(y);
					return c;
				}, p.resolve = function(c) {
					return c instanceof this ? c : r.resolve(new this(s), c);
				}, p.reject = function(c) {
					var y = new this(s);
					return r.reject(y, c);
				}, p.all = function(c) {
					var y = this;
					if (Object.prototype.toString.call(c) !== "[object Array]") return this.reject(/* @__PURE__ */ new TypeError("must be an array"));
					var S = c.length, E = !1;
					if (!S) return this.resolve([]);
					for (var x = new Array(S), z = 0, M = -1, F = new this(s); ++M < S;) I(c[M], M);
					return F;
					function I(Z, j) {
						y.resolve(Z).then(function(b) {
							x[j] = b, ++z !== S || E || (E = !0, r.resolve(F, x));
						}, function(b) {
							E || (E = !0, r.reject(F, b));
						});
					}
				}, p.race = function(c) {
					var y = this;
					if (Object.prototype.toString.call(c) !== "[object Array]") return this.reject(/* @__PURE__ */ new TypeError("must be an array"));
					var S = c.length, E = !1;
					if (!S) return this.resolve([]);
					for (var x = -1, z = new this(s); ++x < S;) M = c[x], y.resolve(M).then(function(F) {
						E || (E = !0, r.resolve(z, F));
					}, function(F) {
						E || (E = !0, r.reject(z, F));
					});
					var M;
					return z;
				};
			}, { immediate: 36 }],
			38: [function(t, a, e) {
				"use strict";
				var n = {};
				(0, t("./lib/utils/common").assign)(n, t("./lib/deflate"), t("./lib/inflate"), t("./lib/zlib/constants")), a.exports = n;
			}, {
				"./lib/deflate": 39,
				"./lib/inflate": 40,
				"./lib/utils/common": 41,
				"./lib/zlib/constants": 44
			}],
			39: [function(t, a, e) {
				"use strict";
				var n = t("./zlib/deflate"), s = t("./utils/common"), r = t("./utils/strings"), u = t("./zlib/messages"), m = t("./zlib/zstream"), v = Object.prototype.toString, p = 0, g = -1, l = 0, _ = 8;
				function h(c) {
					if (!(this instanceof h)) return new h(c);
					this.options = s.assign({
						level: g,
						method: _,
						chunkSize: 16384,
						windowBits: 15,
						memLevel: 8,
						strategy: l,
						to: ""
					}, c || {});
					var y = this.options;
					y.raw && 0 < y.windowBits ? y.windowBits = -y.windowBits : y.gzip && 0 < y.windowBits && y.windowBits < 16 && (y.windowBits += 16), this.err = 0, this.msg = "", this.ended = !1, this.chunks = [], this.strm = new m(), this.strm.avail_out = 0;
					var S = n.deflateInit2(this.strm, y.level, y.method, y.windowBits, y.memLevel, y.strategy);
					if (S !== p) throw new Error(u[S]);
					if (y.header && n.deflateSetHeader(this.strm, y.header), y.dictionary) {
						var E = typeof y.dictionary == "string" ? r.string2buf(y.dictionary) : v.call(y.dictionary) === "[object ArrayBuffer]" ? new Uint8Array(y.dictionary) : y.dictionary;
						if ((S = n.deflateSetDictionary(this.strm, E)) !== p) throw new Error(u[S]);
						this._dict_set = !0;
					}
				}
				function d(c, y) {
					var S = new h(y);
					if (S.push(c, !0), S.err) throw S.msg || u[S.err];
					return S.result;
				}
				h.prototype.push = function(c, y) {
					var S, E, x = this.strm, z = this.options.chunkSize;
					if (this.ended) return !1;
					E = y === ~~y ? y : y === !0 ? 4 : 0, typeof c == "string" ? x.input = r.string2buf(c) : v.call(c) === "[object ArrayBuffer]" ? x.input = new Uint8Array(c) : x.input = c, x.next_in = 0, x.avail_in = x.input.length;
					do {
						if (x.avail_out === 0 && (x.output = new s.Buf8(z), x.next_out = 0, x.avail_out = z), (S = n.deflate(x, E)) !== 1 && S !== p) return this.onEnd(S), !(this.ended = !0);
						x.avail_out !== 0 && (x.avail_in !== 0 || E !== 4 && E !== 2) || (this.options.to === "string" ? this.onData(r.buf2binstring(s.shrinkBuf(x.output, x.next_out))) : this.onData(s.shrinkBuf(x.output, x.next_out)));
					} while ((0 < x.avail_in || x.avail_out === 0) && S !== 1);
					return E === 4 ? (S = n.deflateEnd(this.strm), this.onEnd(S), this.ended = !0, S === p) : E !== 2 || (this.onEnd(p), !(x.avail_out = 0));
				}, h.prototype.onData = function(c) {
					this.chunks.push(c);
				}, h.prototype.onEnd = function(c) {
					c === p && (this.options.to === "string" ? this.result = this.chunks.join("") : this.result = s.flattenChunks(this.chunks)), this.chunks = [], this.err = c, this.msg = this.strm.msg;
				}, e.Deflate = h, e.deflate = d, e.deflateRaw = function(c, y) {
					return (y = y || {}).raw = !0, d(c, y);
				}, e.gzip = function(c, y) {
					return (y = y || {}).gzip = !0, d(c, y);
				};
			}, {
				"./utils/common": 41,
				"./utils/strings": 42,
				"./zlib/deflate": 46,
				"./zlib/messages": 51,
				"./zlib/zstream": 53
			}],
			40: [function(t, a, e) {
				"use strict";
				var n = t("./zlib/inflate"), s = t("./utils/common"), r = t("./utils/strings"), u = t("./zlib/constants"), m = t("./zlib/messages"), v = t("./zlib/zstream"), p = t("./zlib/gzheader"), g = Object.prototype.toString;
				function l(h) {
					if (!(this instanceof l)) return new l(h);
					this.options = s.assign({
						chunkSize: 16384,
						windowBits: 0,
						to: ""
					}, h || {});
					var d = this.options;
					d.raw && 0 <= d.windowBits && d.windowBits < 16 && (d.windowBits = -d.windowBits, d.windowBits === 0 && (d.windowBits = -15)), !(0 <= d.windowBits && d.windowBits < 16) || h && h.windowBits || (d.windowBits += 32), 15 < d.windowBits && d.windowBits < 48 && !(15 & d.windowBits) && (d.windowBits |= 15), this.err = 0, this.msg = "", this.ended = !1, this.chunks = [], this.strm = new v(), this.strm.avail_out = 0;
					var c = n.inflateInit2(this.strm, d.windowBits);
					if (c !== u.Z_OK) throw new Error(m[c]);
					this.header = new p(), n.inflateGetHeader(this.strm, this.header);
				}
				function _(h, d) {
					var c = new l(d);
					if (c.push(h, !0), c.err) throw c.msg || m[c.err];
					return c.result;
				}
				l.prototype.push = function(h, d) {
					var c, y, S, E, x, z, M = this.strm, F = this.options.chunkSize, I = this.options.dictionary, Z = !1;
					if (this.ended) return !1;
					y = d === ~~d ? d : d === !0 ? u.Z_FINISH : u.Z_NO_FLUSH, typeof h == "string" ? M.input = r.binstring2buf(h) : g.call(h) === "[object ArrayBuffer]" ? M.input = new Uint8Array(h) : M.input = h, M.next_in = 0, M.avail_in = M.input.length;
					do {
						if (M.avail_out === 0 && (M.output = new s.Buf8(F), M.next_out = 0, M.avail_out = F), (c = n.inflate(M, u.Z_NO_FLUSH)) === u.Z_NEED_DICT && I && (z = typeof I == "string" ? r.string2buf(I) : g.call(I) === "[object ArrayBuffer]" ? new Uint8Array(I) : I, c = n.inflateSetDictionary(this.strm, z)), c === u.Z_BUF_ERROR && Z === !0 && (c = u.Z_OK, Z = !1), c !== u.Z_STREAM_END && c !== u.Z_OK) return this.onEnd(c), !(this.ended = !0);
						M.next_out && (M.avail_out !== 0 && c !== u.Z_STREAM_END && (M.avail_in !== 0 || y !== u.Z_FINISH && y !== u.Z_SYNC_FLUSH) || (this.options.to === "string" ? (S = r.utf8border(M.output, M.next_out), E = M.next_out - S, x = r.buf2string(M.output, S), M.next_out = E, M.avail_out = F - E, E && s.arraySet(M.output, M.output, S, E, 0), this.onData(x)) : this.onData(s.shrinkBuf(M.output, M.next_out)))), M.avail_in === 0 && M.avail_out === 0 && (Z = !0);
					} while ((0 < M.avail_in || M.avail_out === 0) && c !== u.Z_STREAM_END);
					return c === u.Z_STREAM_END && (y = u.Z_FINISH), y === u.Z_FINISH ? (c = n.inflateEnd(this.strm), this.onEnd(c), this.ended = !0, c === u.Z_OK) : y !== u.Z_SYNC_FLUSH || (this.onEnd(u.Z_OK), !(M.avail_out = 0));
				}, l.prototype.onData = function(h) {
					this.chunks.push(h);
				}, l.prototype.onEnd = function(h) {
					h === u.Z_OK && (this.options.to === "string" ? this.result = this.chunks.join("") : this.result = s.flattenChunks(this.chunks)), this.chunks = [], this.err = h, this.msg = this.strm.msg;
				}, e.Inflate = l, e.inflate = _, e.inflateRaw = function(h, d) {
					return (d = d || {}).raw = !0, _(h, d);
				}, e.ungzip = _;
			}, {
				"./utils/common": 41,
				"./utils/strings": 42,
				"./zlib/constants": 44,
				"./zlib/gzheader": 47,
				"./zlib/inflate": 49,
				"./zlib/messages": 51,
				"./zlib/zstream": 53
			}],
			41: [function(t, a, e) {
				"use strict";
				var n = typeof Uint8Array < "u" && typeof Uint16Array < "u" && typeof Int32Array < "u";
				e.assign = function(u) {
					for (var m = Array.prototype.slice.call(arguments, 1); m.length;) {
						var v = m.shift();
						if (v) {
							if (typeof v != "object") throw new TypeError(v + "must be non-object");
							for (var p in v) v.hasOwnProperty(p) && (u[p] = v[p]);
						}
					}
					return u;
				}, e.shrinkBuf = function(u, m) {
					return u.length === m ? u : u.subarray ? u.subarray(0, m) : (u.length = m, u);
				};
				var s = {
					arraySet: function(u, m, v, p, g) {
						if (m.subarray && u.subarray) u.set(m.subarray(v, v + p), g);
						else for (var l = 0; l < p; l++) u[g + l] = m[v + l];
					},
					flattenChunks: function(u) {
						for (var m = p = 0, v = u.length, p, g, l, _; m < v; m++) p += u[m].length;
						for (_ = new Uint8Array(p), m = g = 0, v = u.length; m < v; m++) l = u[m], _.set(l, g), g += l.length;
						return _;
					}
				}, r = {
					arraySet: function(u, m, v, p, g) {
						for (var l = 0; l < p; l++) u[g + l] = m[v + l];
					},
					flattenChunks: function(u) {
						return [].concat.apply([], u);
					}
				};
				e.setTyped = function(u) {
					u ? (e.Buf8 = Uint8Array, e.Buf16 = Uint16Array, e.Buf32 = Int32Array, e.assign(e, s)) : (e.Buf8 = Array, e.Buf16 = Array, e.Buf32 = Array, e.assign(e, r));
				}, e.setTyped(n);
			}, {}],
			42: [function(t, a, e) {
				"use strict";
				var n = t("./common"), s = !0, r = !0;
				try {
					String.fromCharCode.apply(null, [0]);
				} catch {
					s = !1;
				}
				try {
					String.fromCharCode.apply(null, /* @__PURE__ */ new Uint8Array(1));
				} catch {
					r = !1;
				}
				for (var u = new n.Buf8(256), m = 0; m < 256; m++) u[m] = 252 <= m ? 6 : 248 <= m ? 5 : 240 <= m ? 4 : 224 <= m ? 3 : 192 <= m ? 2 : 1;
				function v(p, g) {
					if (g < 65537 && (p.subarray && r || !p.subarray && s)) return String.fromCharCode.apply(null, n.shrinkBuf(p, g));
					for (var l = "", _ = 0; _ < g; _++) l += String.fromCharCode(p[_]);
					return l;
				}
				u[254] = u[254] = 1, e.string2buf = function(p) {
					var g, l, _, h, d, c = p.length, y = 0;
					for (h = 0; h < c; h++) (64512 & (l = p.charCodeAt(h))) == 55296 && h + 1 < c && (64512 & (_ = p.charCodeAt(h + 1))) == 56320 && (l = 65536 + (l - 55296 << 10) + (_ - 56320), h++), y += l < 128 ? 1 : l < 2048 ? 2 : l < 65536 ? 3 : 4;
					for (g = new n.Buf8(y), h = d = 0; d < y; h++) (64512 & (l = p.charCodeAt(h))) == 55296 && h + 1 < c && (64512 & (_ = p.charCodeAt(h + 1))) == 56320 && (l = 65536 + (l - 55296 << 10) + (_ - 56320), h++), l < 128 ? g[d++] = l : (l < 2048 ? g[d++] = 192 | l >>> 6 : (l < 65536 ? g[d++] = 224 | l >>> 12 : (g[d++] = 240 | l >>> 18, g[d++] = 128 | l >>> 12 & 63), g[d++] = 128 | l >>> 6 & 63), g[d++] = 128 | 63 & l);
					return g;
				}, e.buf2binstring = function(p) {
					return v(p, p.length);
				}, e.binstring2buf = function(p) {
					for (var g = new n.Buf8(p.length), l = 0, _ = g.length; l < _; l++) g[l] = p.charCodeAt(l);
					return g;
				}, e.buf2string = function(p, g) {
					var l, _, h, d, c = g || p.length, y = new Array(2 * c);
					for (l = _ = 0; l < c;) if ((h = p[l++]) < 128) y[_++] = h;
					else if (4 < (d = u[h])) y[_++] = 65533, l += d - 1;
					else {
						for (h &= d === 2 ? 31 : d === 3 ? 15 : 7; 1 < d && l < c;) h = h << 6 | 63 & p[l++], d--;
						1 < d ? y[_++] = 65533 : h < 65536 ? y[_++] = h : (h -= 65536, y[_++] = 55296 | h >> 10 & 1023, y[_++] = 56320 | 1023 & h);
					}
					return v(y, _);
				}, e.utf8border = function(p, g) {
					var l;
					for ((g = g || p.length) > p.length && (g = p.length), l = g - 1; 0 <= l && (192 & p[l]) == 128;) l--;
					return l < 0 || l === 0 ? g : l + u[p[l]] > g ? l : g;
				};
			}, { "./common": 41 }],
			43: [function(t, a, e) {
				"use strict";
				a.exports = function(n, s, r, u) {
					for (var m = 65535 & n | 0, v = n >>> 16 & 65535 | 0, p = 0; r !== 0;) {
						for (r -= p = 2e3 < r ? 2e3 : r; v = v + (m = m + s[u++] | 0) | 0, --p;);
						m %= 65521, v %= 65521;
					}
					return m | v << 16 | 0;
				};
			}, {}],
			44: [function(t, a, e) {
				"use strict";
				a.exports = {
					Z_NO_FLUSH: 0,
					Z_PARTIAL_FLUSH: 1,
					Z_SYNC_FLUSH: 2,
					Z_FULL_FLUSH: 3,
					Z_FINISH: 4,
					Z_BLOCK: 5,
					Z_TREES: 6,
					Z_OK: 0,
					Z_STREAM_END: 1,
					Z_NEED_DICT: 2,
					Z_ERRNO: -1,
					Z_STREAM_ERROR: -2,
					Z_DATA_ERROR: -3,
					Z_BUF_ERROR: -5,
					Z_NO_COMPRESSION: 0,
					Z_BEST_SPEED: 1,
					Z_BEST_COMPRESSION: 9,
					Z_DEFAULT_COMPRESSION: -1,
					Z_FILTERED: 1,
					Z_HUFFMAN_ONLY: 2,
					Z_RLE: 3,
					Z_FIXED: 4,
					Z_DEFAULT_STRATEGY: 0,
					Z_BINARY: 0,
					Z_TEXT: 1,
					Z_UNKNOWN: 2,
					Z_DEFLATED: 8
				};
			}, {}],
			45: [function(t, a, e) {
				"use strict";
				var n = (function() {
					for (var s, r = [], u = 0; u < 256; u++) {
						s = u;
						for (var m = 0; m < 8; m++) s = 1 & s ? 0xedb88320 ^ s >>> 1 : s >>> 1;
						r[u] = s;
					}
					return r;
				})();
				a.exports = function(s, r, u, m) {
					var v = n, p = m + u;
					s ^= -1;
					for (var g = m; g < p; g++) s = s >>> 8 ^ v[255 & (s ^ r[g])];
					return -1 ^ s;
				};
			}, {}],
			46: [function(t, a, e) {
				"use strict";
				var n, s = t("../utils/common"), r = t("./trees"), u = t("./adler32"), m = t("./crc32"), v = t("./messages"), p = 0, g = 4, l = 0, _ = -2, h = -1, d = 4, c = 2, y = 8, S = 9, E = 286, x = 30, z = 19, M = 2 * E + 1, F = 15, I = 3, Z = 258, j = Z + I + 1, b = 42, T = 113, o = 1, D = 2, tt = 3, H = 4;
				function et(i, L) {
					return i.msg = v[L], L;
				}
				function q(i) {
					return (i << 1) - (4 < i ? 9 : 0);
				}
				function Q(i) {
					for (var L = i.length; 0 <= --L;) i[L] = 0;
				}
				function O(i) {
					var L = i.state, P = L.pending;
					P > i.avail_out && (P = i.avail_out), P !== 0 && (s.arraySet(i.output, L.pending_buf, L.pending_out, P, i.next_out), i.next_out += P, L.pending_out += P, i.total_out += P, i.avail_out -= P, L.pending -= P, L.pending === 0 && (L.pending_out = 0));
				}
				function N(i, L) {
					r._tr_flush_block(i, 0 <= i.block_start ? i.block_start : -1, i.strstart - i.block_start, L), i.block_start = i.strstart, O(i.strm);
				}
				function $(i, L) {
					i.pending_buf[i.pending++] = L;
				}
				function V(i, L) {
					i.pending_buf[i.pending++] = L >>> 8 & 255, i.pending_buf[i.pending++] = 255 & L;
				}
				function K(i, L) {
					var P, k, w = i.max_chain_length, B = i.strstart, U = i.prev_length, W = i.nice_match, R = i.strstart > i.w_size - j ? i.strstart - (i.w_size - j) : 0, Y = i.window, J = i.w_mask, G = i.prev, X = i.strstart + Z, at = Y[B + U - 1], nt = Y[B + U];
					i.prev_length >= i.good_match && (w >>= 2), W > i.lookahead && (W = i.lookahead);
					do
						if (Y[(P = L) + U] === nt && Y[P + U - 1] === at && Y[P] === Y[B] && Y[++P] === Y[B + 1]) {
							B += 2, P++;
							do;
							while (Y[++B] === Y[++P] && Y[++B] === Y[++P] && Y[++B] === Y[++P] && Y[++B] === Y[++P] && Y[++B] === Y[++P] && Y[++B] === Y[++P] && Y[++B] === Y[++P] && Y[++B] === Y[++P] && B < X);
							if (k = Z - (X - B), B = X - Z, U < k) {
								if (i.match_start = L, W <= (U = k)) break;
								at = Y[B + U - 1], nt = Y[B + U];
							}
						}
					while ((L = G[L & J]) > R && --w != 0);
					return U <= i.lookahead ? U : i.lookahead;
				}
				function it(i) {
					var L, P, k, w, B, U, W, R, Y, J, G = i.w_size;
					do {
						if (w = i.window_size - i.lookahead - i.strstart, i.strstart >= G + (G - j)) {
							for (s.arraySet(i.window, i.window, G, G, 0), i.match_start -= G, i.strstart -= G, i.block_start -= G, L = P = i.hash_size; k = i.head[--L], i.head[L] = G <= k ? k - G : 0, --P;);
							for (L = P = G; k = i.prev[--L], i.prev[L] = G <= k ? k - G : 0, --P;);
							w += G;
						}
						if (i.strm.avail_in === 0) break;
						if (U = i.strm, W = i.window, R = i.strstart + i.lookahead, Y = w, J = void 0, J = U.avail_in, Y < J && (J = Y), P = J === 0 ? 0 : (U.avail_in -= J, s.arraySet(W, U.input, U.next_in, J, R), U.state.wrap === 1 ? U.adler = u(U.adler, W, J, R) : U.state.wrap === 2 && (U.adler = m(U.adler, W, J, R)), U.next_in += J, U.total_in += J, J), i.lookahead += P, i.lookahead + i.insert >= I) for (B = i.strstart - i.insert, i.ins_h = i.window[B], i.ins_h = (i.ins_h << i.hash_shift ^ i.window[B + 1]) & i.hash_mask; i.insert && (i.ins_h = (i.ins_h << i.hash_shift ^ i.window[B + I - 1]) & i.hash_mask, i.prev[B & i.w_mask] = i.head[i.ins_h], i.head[i.ins_h] = B, B++, i.insert--, !(i.lookahead + i.insert < I)););
					} while (i.lookahead < j && i.strm.avail_in !== 0);
				}
				function ut(i, L) {
					for (var P, k;;) {
						if (i.lookahead < j) {
							if (it(i), i.lookahead < j && L === p) return o;
							if (i.lookahead === 0) break;
						}
						if (P = 0, i.lookahead >= I && (i.ins_h = (i.ins_h << i.hash_shift ^ i.window[i.strstart + I - 1]) & i.hash_mask, P = i.prev[i.strstart & i.w_mask] = i.head[i.ins_h], i.head[i.ins_h] = i.strstart), P !== 0 && i.strstart - P <= i.w_size - j && (i.match_length = K(i, P)), i.match_length >= I) if (k = r._tr_tally(i, i.strstart - i.match_start, i.match_length - I), i.lookahead -= i.match_length, i.match_length <= i.max_lazy_match && i.lookahead >= I) {
							for (i.match_length--; i.strstart++, i.ins_h = (i.ins_h << i.hash_shift ^ i.window[i.strstart + I - 1]) & i.hash_mask, P = i.prev[i.strstart & i.w_mask] = i.head[i.ins_h], i.head[i.ins_h] = i.strstart, --i.match_length != 0;);
							i.strstart++;
						} else i.strstart += i.match_length, i.match_length = 0, i.ins_h = i.window[i.strstart], i.ins_h = (i.ins_h << i.hash_shift ^ i.window[i.strstart + 1]) & i.hash_mask;
						else k = r._tr_tally(i, 0, i.window[i.strstart]), i.lookahead--, i.strstart++;
						if (k && (N(i, !1), i.strm.avail_out === 0)) return o;
					}
					return i.insert = i.strstart < I - 1 ? i.strstart : I - 1, L === g ? (N(i, !0), i.strm.avail_out === 0 ? tt : H) : i.last_lit && (N(i, !1), i.strm.avail_out === 0) ? o : D;
				}
				function rt(i, L) {
					for (var P, k, w;;) {
						if (i.lookahead < j) {
							if (it(i), i.lookahead < j && L === p) return o;
							if (i.lookahead === 0) break;
						}
						if (P = 0, i.lookahead >= I && (i.ins_h = (i.ins_h << i.hash_shift ^ i.window[i.strstart + I - 1]) & i.hash_mask, P = i.prev[i.strstart & i.w_mask] = i.head[i.ins_h], i.head[i.ins_h] = i.strstart), i.prev_length = i.match_length, i.prev_match = i.match_start, i.match_length = I - 1, P !== 0 && i.prev_length < i.max_lazy_match && i.strstart - P <= i.w_size - j && (i.match_length = K(i, P), i.match_length <= 5 && (i.strategy === 1 || i.match_length === I && 4096 < i.strstart - i.match_start) && (i.match_length = I - 1)), i.prev_length >= I && i.match_length <= i.prev_length) {
							for (w = i.strstart + i.lookahead - I, k = r._tr_tally(i, i.strstart - 1 - i.prev_match, i.prev_length - I), i.lookahead -= i.prev_length - 1, i.prev_length -= 2; ++i.strstart <= w && (i.ins_h = (i.ins_h << i.hash_shift ^ i.window[i.strstart + I - 1]) & i.hash_mask, P = i.prev[i.strstart & i.w_mask] = i.head[i.ins_h], i.head[i.ins_h] = i.strstart), --i.prev_length != 0;);
							if (i.match_available = 0, i.match_length = I - 1, i.strstart++, k && (N(i, !1), i.strm.avail_out === 0)) return o;
						} else if (i.match_available) {
							if ((k = r._tr_tally(i, 0, i.window[i.strstart - 1])) && N(i, !1), i.strstart++, i.lookahead--, i.strm.avail_out === 0) return o;
						} else i.match_available = 1, i.strstart++, i.lookahead--;
					}
					return i.match_available && (k = r._tr_tally(i, 0, i.window[i.strstart - 1]), i.match_available = 0), i.insert = i.strstart < I - 1 ? i.strstart : I - 1, L === g ? (N(i, !0), i.strm.avail_out === 0 ? tt : H) : i.last_lit && (N(i, !1), i.strm.avail_out === 0) ? o : D;
				}
				function st(i, L, P, k, w) {
					this.good_length = i, this.max_lazy = L, this.nice_length = P, this.max_chain = k, this.func = w;
				}
				function ft() {
					this.strm = null, this.status = 0, this.pending_buf = null, this.pending_buf_size = 0, this.pending_out = 0, this.pending = 0, this.wrap = 0, this.gzhead = null, this.gzindex = 0, this.method = y, this.last_flush = -1, this.w_size = 0, this.w_bits = 0, this.w_mask = 0, this.window = null, this.window_size = 0, this.prev = null, this.head = null, this.ins_h = 0, this.hash_size = 0, this.hash_bits = 0, this.hash_mask = 0, this.hash_shift = 0, this.block_start = 0, this.match_length = 0, this.prev_match = 0, this.match_available = 0, this.strstart = 0, this.match_start = 0, this.lookahead = 0, this.prev_length = 0, this.max_chain_length = 0, this.max_lazy_match = 0, this.level = 0, this.strategy = 0, this.good_match = 0, this.nice_match = 0, this.dyn_ltree = new s.Buf16(2 * M), this.dyn_dtree = new s.Buf16(2 * (2 * x + 1)), this.bl_tree = new s.Buf16(2 * (2 * z + 1)), Q(this.dyn_ltree), Q(this.dyn_dtree), Q(this.bl_tree), this.l_desc = null, this.d_desc = null, this.bl_desc = null, this.bl_count = new s.Buf16(F + 1), this.heap = new s.Buf16(2 * E + 1), Q(this.heap), this.heap_len = 0, this.heap_max = 0, this.depth = new s.Buf16(2 * E + 1), Q(this.depth), this.l_buf = 0, this.lit_bufsize = 0, this.last_lit = 0, this.d_buf = 0, this.opt_len = 0, this.static_len = 0, this.matches = 0, this.insert = 0, this.bi_buf = 0, this.bi_valid = 0;
				}
				function lt(i) {
					var L;
					return i && i.state ? (i.total_in = i.total_out = 0, i.data_type = c, (L = i.state).pending = 0, L.pending_out = 0, L.wrap < 0 && (L.wrap = -L.wrap), L.status = L.wrap ? b : T, i.adler = L.wrap === 2 ? 0 : 1, L.last_flush = p, r._tr_init(L), l) : et(i, _);
				}
				function mt(i) {
					var L = lt(i);
					return L === l && (function(P) {
						P.window_size = 2 * P.w_size, Q(P.head), P.max_lazy_match = n[P.level].max_lazy, P.good_match = n[P.level].good_length, P.nice_match = n[P.level].nice_length, P.max_chain_length = n[P.level].max_chain, P.strstart = 0, P.block_start = 0, P.lookahead = 0, P.insert = 0, P.match_length = P.prev_length = I - 1, P.match_available = 0, P.ins_h = 0;
					})(i.state), L;
				}
				function pt(i, L, P, k, w, B) {
					if (!i) return _;
					var U = 1;
					if (L === h && (L = 6), k < 0 ? (U = 0, k = -k) : 15 < k && (U = 2, k -= 16), w < 1 || S < w || P !== y || k < 8 || 15 < k || L < 0 || 9 < L || B < 0 || d < B) return et(i, _);
					k === 8 && (k = 9);
					var W = new ft();
					return (i.state = W).strm = i, W.wrap = U, W.gzhead = null, W.w_bits = k, W.w_size = 1 << W.w_bits, W.w_mask = W.w_size - 1, W.hash_bits = w + 7, W.hash_size = 1 << W.hash_bits, W.hash_mask = W.hash_size - 1, W.hash_shift = ~~((W.hash_bits + I - 1) / I), W.window = new s.Buf8(2 * W.w_size), W.head = new s.Buf16(W.hash_size), W.prev = new s.Buf16(W.w_size), W.lit_bufsize = 1 << w + 6, W.pending_buf_size = 4 * W.lit_bufsize, W.pending_buf = new s.Buf8(W.pending_buf_size), W.d_buf = 1 * W.lit_bufsize, W.l_buf = 3 * W.lit_bufsize, W.level = L, W.strategy = B, W.method = P, mt(i);
				}
				n = [
					new st(0, 0, 0, 0, function(i, L) {
						var P = 65535;
						for (P > i.pending_buf_size - 5 && (P = i.pending_buf_size - 5);;) {
							if (i.lookahead <= 1) {
								if (it(i), i.lookahead === 0 && L === p) return o;
								if (i.lookahead === 0) break;
							}
							i.strstart += i.lookahead, i.lookahead = 0;
							var k = i.block_start + P;
							if ((i.strstart === 0 || i.strstart >= k) && (i.lookahead = i.strstart - k, i.strstart = k, N(i, !1), i.strm.avail_out === 0) || i.strstart - i.block_start >= i.w_size - j && (N(i, !1), i.strm.avail_out === 0)) return o;
						}
						return i.insert = 0, L === g ? (N(i, !0), i.strm.avail_out === 0 ? tt : H) : (i.strstart > i.block_start && (N(i, !1), i.strm.avail_out), o);
					}),
					new st(4, 4, 8, 4, ut),
					new st(4, 5, 16, 8, ut),
					new st(4, 6, 32, 32, ut),
					new st(4, 4, 16, 16, rt),
					new st(8, 16, 32, 32, rt),
					new st(8, 16, 128, 128, rt),
					new st(8, 32, 128, 256, rt),
					new st(32, 128, 258, 1024, rt),
					new st(32, 258, 258, 4096, rt)
				], e.deflateInit = function(i, L) {
					return pt(i, L, y, 15, 8, 0);
				}, e.deflateInit2 = pt, e.deflateReset = mt, e.deflateResetKeep = lt, e.deflateSetHeader = function(i, L) {
					return i && i.state ? i.state.wrap !== 2 ? _ : (i.state.gzhead = L, l) : _;
				}, e.deflate = function(i, L) {
					var P, k, w, B;
					if (!i || !i.state || 5 < L || L < 0) return i ? et(i, _) : _;
					if (k = i.state, !i.output || !i.input && i.avail_in !== 0 || k.status === 666 && L !== g) return et(i, i.avail_out === 0 ? -5 : _);
					if (k.strm = i, P = k.last_flush, k.last_flush = L, k.status === b) if (k.wrap === 2) i.adler = 0, $(k, 31), $(k, 139), $(k, 8), k.gzhead ? ($(k, (k.gzhead.text ? 1 : 0) + (k.gzhead.hcrc ? 2 : 0) + (k.gzhead.extra ? 4 : 0) + (k.gzhead.name ? 8 : 0) + (k.gzhead.comment ? 16 : 0)), $(k, 255 & k.gzhead.time), $(k, k.gzhead.time >> 8 & 255), $(k, k.gzhead.time >> 16 & 255), $(k, k.gzhead.time >> 24 & 255), $(k, k.level === 9 ? 2 : 2 <= k.strategy || k.level < 2 ? 4 : 0), $(k, 255 & k.gzhead.os), k.gzhead.extra && k.gzhead.extra.length && ($(k, 255 & k.gzhead.extra.length), $(k, k.gzhead.extra.length >> 8 & 255)), k.gzhead.hcrc && (i.adler = m(i.adler, k.pending_buf, k.pending, 0)), k.gzindex = 0, k.status = 69) : ($(k, 0), $(k, 0), $(k, 0), $(k, 0), $(k, 0), $(k, k.level === 9 ? 2 : 2 <= k.strategy || k.level < 2 ? 4 : 0), $(k, 3), k.status = T);
					else {
						var U = y + (k.w_bits - 8 << 4) << 8;
						U |= (2 <= k.strategy || k.level < 2 ? 0 : k.level < 6 ? 1 : k.level === 6 ? 2 : 3) << 6, k.strstart !== 0 && (U |= 32), U += 31 - U % 31, k.status = T, V(k, U), k.strstart !== 0 && (V(k, i.adler >>> 16), V(k, 65535 & i.adler)), i.adler = 1;
					}
					if (k.status === 69) if (k.gzhead.extra) {
						for (w = k.pending; k.gzindex < (65535 & k.gzhead.extra.length) && (k.pending !== k.pending_buf_size || (k.gzhead.hcrc && k.pending > w && (i.adler = m(i.adler, k.pending_buf, k.pending - w, w)), O(i), w = k.pending, k.pending !== k.pending_buf_size));) $(k, 255 & k.gzhead.extra[k.gzindex]), k.gzindex++;
						k.gzhead.hcrc && k.pending > w && (i.adler = m(i.adler, k.pending_buf, k.pending - w, w)), k.gzindex === k.gzhead.extra.length && (k.gzindex = 0, k.status = 73);
					} else k.status = 73;
					if (k.status === 73) if (k.gzhead.name) {
						w = k.pending;
						do {
							if (k.pending === k.pending_buf_size && (k.gzhead.hcrc && k.pending > w && (i.adler = m(i.adler, k.pending_buf, k.pending - w, w)), O(i), w = k.pending, k.pending === k.pending_buf_size)) {
								B = 1;
								break;
							}
							B = k.gzindex < k.gzhead.name.length ? 255 & k.gzhead.name.charCodeAt(k.gzindex++) : 0, $(k, B);
						} while (B !== 0);
						k.gzhead.hcrc && k.pending > w && (i.adler = m(i.adler, k.pending_buf, k.pending - w, w)), B === 0 && (k.gzindex = 0, k.status = 91);
					} else k.status = 91;
					if (k.status === 91) if (k.gzhead.comment) {
						w = k.pending;
						do {
							if (k.pending === k.pending_buf_size && (k.gzhead.hcrc && k.pending > w && (i.adler = m(i.adler, k.pending_buf, k.pending - w, w)), O(i), w = k.pending, k.pending === k.pending_buf_size)) {
								B = 1;
								break;
							}
							B = k.gzindex < k.gzhead.comment.length ? 255 & k.gzhead.comment.charCodeAt(k.gzindex++) : 0, $(k, B);
						} while (B !== 0);
						k.gzhead.hcrc && k.pending > w && (i.adler = m(i.adler, k.pending_buf, k.pending - w, w)), B === 0 && (k.status = 103);
					} else k.status = 103;
					if (k.status === 103 && (k.gzhead.hcrc ? (k.pending + 2 > k.pending_buf_size && O(i), k.pending + 2 <= k.pending_buf_size && ($(k, 255 & i.adler), $(k, i.adler >> 8 & 255), i.adler = 0, k.status = T)) : k.status = T), k.pending !== 0) {
						if (O(i), i.avail_out === 0) return k.last_flush = -1, l;
					} else if (i.avail_in === 0 && q(L) <= q(P) && L !== g) return et(i, -5);
					if (k.status === 666 && i.avail_in !== 0) return et(i, -5);
					if (i.avail_in !== 0 || k.lookahead !== 0 || L !== p && k.status !== 666) {
						var W = k.strategy === 2 ? (function(R, Y) {
							for (var J;;) {
								if (R.lookahead === 0 && (it(R), R.lookahead === 0)) {
									if (Y === p) return o;
									break;
								}
								if (R.match_length = 0, J = r._tr_tally(R, 0, R.window[R.strstart]), R.lookahead--, R.strstart++, J && (N(R, !1), R.strm.avail_out === 0)) return o;
							}
							return R.insert = 0, Y === g ? (N(R, !0), R.strm.avail_out === 0 ? tt : H) : R.last_lit && (N(R, !1), R.strm.avail_out === 0) ? o : D;
						})(k, L) : k.strategy === 3 ? (function(R, Y) {
							for (var J, G, X, at, nt = R.window;;) {
								if (R.lookahead <= Z) {
									if (it(R), R.lookahead <= Z && Y === p) return o;
									if (R.lookahead === 0) break;
								}
								if (R.match_length = 0, R.lookahead >= I && 0 < R.strstart && (G = nt[X = R.strstart - 1]) === nt[++X] && G === nt[++X] && G === nt[++X]) {
									at = R.strstart + Z;
									do;
									while (G === nt[++X] && G === nt[++X] && G === nt[++X] && G === nt[++X] && G === nt[++X] && G === nt[++X] && G === nt[++X] && G === nt[++X] && X < at);
									R.match_length = Z - (at - X), R.match_length > R.lookahead && (R.match_length = R.lookahead);
								}
								if (R.match_length >= I ? (J = r._tr_tally(R, 1, R.match_length - I), R.lookahead -= R.match_length, R.strstart += R.match_length, R.match_length = 0) : (J = r._tr_tally(R, 0, R.window[R.strstart]), R.lookahead--, R.strstart++), J && (N(R, !1), R.strm.avail_out === 0)) return o;
							}
							return R.insert = 0, Y === g ? (N(R, !0), R.strm.avail_out === 0 ? tt : H) : R.last_lit && (N(R, !1), R.strm.avail_out === 0) ? o : D;
						})(k, L) : n[k.level].func(k, L);
						if (W !== tt && W !== H || (k.status = 666), W === o || W === tt) return i.avail_out === 0 && (k.last_flush = -1), l;
						if (W === D && (L === 1 ? r._tr_align(k) : L !== 5 && (r._tr_stored_block(k, 0, 0, !1), L === 3 && (Q(k.head), k.lookahead === 0 && (k.strstart = 0, k.block_start = 0, k.insert = 0))), O(i), i.avail_out === 0)) return k.last_flush = -1, l;
					}
					return L !== g ? l : k.wrap <= 0 ? 1 : (k.wrap === 2 ? ($(k, 255 & i.adler), $(k, i.adler >> 8 & 255), $(k, i.adler >> 16 & 255), $(k, i.adler >> 24 & 255), $(k, 255 & i.total_in), $(k, i.total_in >> 8 & 255), $(k, i.total_in >> 16 & 255), $(k, i.total_in >> 24 & 255)) : (V(k, i.adler >>> 16), V(k, 65535 & i.adler)), O(i), 0 < k.wrap && (k.wrap = -k.wrap), k.pending !== 0 ? l : 1);
				}, e.deflateEnd = function(i) {
					var L;
					return i && i.state ? (L = i.state.status) !== b && L !== 69 && L !== 73 && L !== 91 && L !== 103 && L !== T && L !== 666 ? et(i, _) : (i.state = null, L === T ? et(i, -3) : l) : _;
				}, e.deflateSetDictionary = function(i, L) {
					var P, k, w, B, U, W, R, Y, J = L.length;
					if (!i || !i.state || (B = (P = i.state).wrap) === 2 || B === 1 && P.status !== b || P.lookahead) return _;
					for (B === 1 && (i.adler = u(i.adler, L, J, 0)), P.wrap = 0, J >= P.w_size && (B === 0 && (Q(P.head), P.strstart = 0, P.block_start = 0, P.insert = 0), Y = new s.Buf8(P.w_size), s.arraySet(Y, L, J - P.w_size, P.w_size, 0), L = Y, J = P.w_size), U = i.avail_in, W = i.next_in, R = i.input, i.avail_in = J, i.next_in = 0, i.input = L, it(P); P.lookahead >= I;) {
						for (k = P.strstart, w = P.lookahead - (I - 1); P.ins_h = (P.ins_h << P.hash_shift ^ P.window[k + I - 1]) & P.hash_mask, P.prev[k & P.w_mask] = P.head[P.ins_h], P.head[P.ins_h] = k, k++, --w;);
						P.strstart = k, P.lookahead = I - 1, it(P);
					}
					return P.strstart += P.lookahead, P.block_start = P.strstart, P.insert = P.lookahead, P.lookahead = 0, P.match_length = P.prev_length = I - 1, P.match_available = 0, i.next_in = W, i.input = R, i.avail_in = U, P.wrap = B, l;
				}, e.deflateInfo = "pako deflate (from Nodeca project)";
			}, {
				"../utils/common": 41,
				"./adler32": 43,
				"./crc32": 45,
				"./messages": 51,
				"./trees": 52
			}],
			47: [function(t, a, e) {
				"use strict";
				a.exports = function() {
					this.text = 0, this.time = 0, this.xflags = 0, this.os = 0, this.extra = null, this.extra_len = 0, this.name = "", this.comment = "", this.hcrc = 0, this.done = !1;
				};
			}, {}],
			48: [function(t, a, e) {
				"use strict";
				a.exports = function(n, s) {
					var r = n.state, u = n.next_in, m, v, p, g, l, _, h, d, c, y, S, E, x, z, M, F, I, Z, j, b, T, o = n.input, D;
					m = u + (n.avail_in - 5), v = n.next_out, D = n.output, p = v - (s - n.avail_out), g = v + (n.avail_out - 257), l = r.dmax, _ = r.wsize, h = r.whave, d = r.wnext, c = r.window, y = r.hold, S = r.bits, E = r.lencode, x = r.distcode, z = (1 << r.lenbits) - 1, M = (1 << r.distbits) - 1;
					t: do {
						S < 15 && (y += o[u++] << S, S += 8, y += o[u++] << S, S += 8), F = E[y & z];
						e: for (;;) {
							if (y >>>= I = F >>> 24, S -= I, (I = F >>> 16 & 255) === 0) D[v++] = 65535 & F;
							else {
								if (!(16 & I)) {
									if ((64 & I) == 0) {
										F = E[(65535 & F) + (y & (1 << I) - 1)];
										continue e;
									}
									if (32 & I) {
										r.mode = 12;
										break t;
									}
									n.msg = "invalid literal/length code", r.mode = 30;
									break t;
								}
								Z = 65535 & F, (I &= 15) && (S < I && (y += o[u++] << S, S += 8), Z += y & (1 << I) - 1, y >>>= I, S -= I), S < 15 && (y += o[u++] << S, S += 8, y += o[u++] << S, S += 8), F = x[y & M];
								r: for (;;) {
									if (y >>>= I = F >>> 24, S -= I, !(16 & (I = F >>> 16 & 255))) {
										if ((64 & I) == 0) {
											F = x[(65535 & F) + (y & (1 << I) - 1)];
											continue r;
										}
										n.msg = "invalid distance code", r.mode = 30;
										break t;
									}
									if (j = 65535 & F, S < (I &= 15) && (y += o[u++] << S, (S += 8) < I && (y += o[u++] << S, S += 8)), l < (j += y & (1 << I) - 1)) {
										n.msg = "invalid distance too far back", r.mode = 30;
										break t;
									}
									if (y >>>= I, S -= I, (I = v - p) < j) {
										if (h < (I = j - I) && r.sane) {
											n.msg = "invalid distance too far back", r.mode = 30;
											break t;
										}
										if (T = c, (b = 0) === d) {
											if (b += _ - I, I < Z) {
												for (Z -= I; D[v++] = c[b++], --I;);
												b = v - j, T = D;
											}
										} else if (d < I) {
											if (b += _ + d - I, (I -= d) < Z) {
												for (Z -= I; D[v++] = c[b++], --I;);
												if (b = 0, d < Z) {
													for (Z -= I = d; D[v++] = c[b++], --I;);
													b = v - j, T = D;
												}
											}
										} else if (b += d - I, I < Z) {
											for (Z -= I; D[v++] = c[b++], --I;);
											b = v - j, T = D;
										}
										for (; 2 < Z;) D[v++] = T[b++], D[v++] = T[b++], D[v++] = T[b++], Z -= 3;
										Z && (D[v++] = T[b++], 1 < Z && (D[v++] = T[b++]));
									} else {
										for (b = v - j; D[v++] = D[b++], D[v++] = D[b++], D[v++] = D[b++], 2 < (Z -= 3););
										Z && (D[v++] = D[b++], 1 < Z && (D[v++] = D[b++]));
									}
									break;
								}
							}
							break;
						}
					} while (u < m && v < g);
					u -= Z = S >> 3, y &= (1 << (S -= Z << 3)) - 1, n.next_in = u, n.next_out = v, n.avail_in = u < m ? m - u + 5 : 5 - (u - m), n.avail_out = v < g ? g - v + 257 : 257 - (v - g), r.hold = y, r.bits = S;
				};
			}, {}],
			49: [function(t, a, e) {
				"use strict";
				var n = t("../utils/common"), s = t("./adler32"), r = t("./crc32"), u = t("./inffast"), m = t("./inftrees"), v = 1, p = 2, g = 0, l = -2, _ = 1, h = 852, d = 592;
				function c(b) {
					return (b >>> 24 & 255) + (b >>> 8 & 65280) + ((65280 & b) << 8) + ((255 & b) << 24);
				}
				function y() {
					this.mode = 0, this.last = !1, this.wrap = 0, this.havedict = !1, this.flags = 0, this.dmax = 0, this.check = 0, this.total = 0, this.head = null, this.wbits = 0, this.wsize = 0, this.whave = 0, this.wnext = 0, this.window = null, this.hold = 0, this.bits = 0, this.length = 0, this.offset = 0, this.extra = 0, this.lencode = null, this.distcode = null, this.lenbits = 0, this.distbits = 0, this.ncode = 0, this.nlen = 0, this.ndist = 0, this.have = 0, this.next = null, this.lens = new n.Buf16(320), this.work = new n.Buf16(288), this.lendyn = null, this.distdyn = null, this.sane = 0, this.back = 0, this.was = 0;
				}
				function S(b) {
					var T;
					return b && b.state ? (T = b.state, b.total_in = b.total_out = T.total = 0, b.msg = "", T.wrap && (b.adler = 1 & T.wrap), T.mode = _, T.last = 0, T.havedict = 0, T.dmax = 32768, T.head = null, T.hold = 0, T.bits = 0, T.lencode = T.lendyn = new n.Buf32(h), T.distcode = T.distdyn = new n.Buf32(d), T.sane = 1, T.back = -1, g) : l;
				}
				function E(b) {
					var T;
					return b && b.state ? ((T = b.state).wsize = 0, T.whave = 0, T.wnext = 0, S(b)) : l;
				}
				function x(b, T) {
					var o, D;
					return b && b.state ? (D = b.state, T < 0 ? (o = 0, T = -T) : (o = 1 + (T >> 4), T < 48 && (T &= 15)), T && (T < 8 || 15 < T) ? l : (D.window !== null && D.wbits !== T && (D.window = null), D.wrap = o, D.wbits = T, E(b))) : l;
				}
				function z(b, T) {
					var o, D;
					return b ? (D = new y(), (b.state = D).window = null, (o = x(b, T)) !== g && (b.state = null), o) : l;
				}
				var M, F, I = !0;
				function Z(b) {
					if (I) {
						var T;
						for (M = new n.Buf32(512), F = new n.Buf32(32), T = 0; T < 144;) b.lens[T++] = 8;
						for (; T < 256;) b.lens[T++] = 9;
						for (; T < 280;) b.lens[T++] = 7;
						for (; T < 288;) b.lens[T++] = 8;
						for (m(v, b.lens, 0, 288, M, 0, b.work, { bits: 9 }), T = 0; T < 32;) b.lens[T++] = 5;
						m(p, b.lens, 0, 32, F, 0, b.work, { bits: 5 }), I = !1;
					}
					b.lencode = M, b.lenbits = 9, b.distcode = F, b.distbits = 5;
				}
				function j(b, T, o, D) {
					var tt, H = b.state;
					return H.window === null && (H.wsize = 1 << H.wbits, H.wnext = 0, H.whave = 0, H.window = new n.Buf8(H.wsize)), D >= H.wsize ? (n.arraySet(H.window, T, o - H.wsize, H.wsize, 0), H.wnext = 0, H.whave = H.wsize) : (D < (tt = H.wsize - H.wnext) && (tt = D), n.arraySet(H.window, T, o - D, tt, H.wnext), (D -= tt) ? (n.arraySet(H.window, T, o - D, D, 0), H.wnext = D, H.whave = H.wsize) : (H.wnext += tt, H.wnext === H.wsize && (H.wnext = 0), H.whave < H.wsize && (H.whave += tt))), 0;
				}
				e.inflateReset = E, e.inflateReset2 = x, e.inflateResetKeep = S, e.inflateInit = function(b) {
					return z(b, 15);
				}, e.inflateInit2 = z, e.inflate = function(b, T) {
					var o, D, tt, H, et, q, Q, O, N, $, V, K, it, ut, rt, st, ft, lt, mt, pt, i, L, P, k, w = 0, B = new n.Buf8(4), U = [
						16,
						17,
						18,
						0,
						8,
						7,
						9,
						6,
						10,
						5,
						11,
						4,
						12,
						3,
						13,
						2,
						14,
						1,
						15
					];
					if (!b || !b.state || !b.output || !b.input && b.avail_in !== 0) return l;
					(o = b.state).mode === 12 && (o.mode = 13), et = b.next_out, tt = b.output, Q = b.avail_out, H = b.next_in, D = b.input, q = b.avail_in, O = o.hold, N = o.bits, $ = q, V = Q, L = g;
					t: for (;;) switch (o.mode) {
						case _:
							if (o.wrap === 0) {
								o.mode = 13;
								break;
							}
							for (; N < 16;) {
								if (q === 0) break t;
								q--, O += D[H++] << N, N += 8;
							}
							if (2 & o.wrap && O === 35615) {
								B[o.check = 0] = 255 & O, B[1] = O >>> 8 & 255, o.check = r(o.check, B, 2, 0), N = O = 0, o.mode = 2;
								break;
							}
							if (o.flags = 0, o.head && (o.head.done = !1), !(1 & o.wrap) || (((255 & O) << 8) + (O >> 8)) % 31) {
								b.msg = "incorrect header check", o.mode = 30;
								break;
							}
							if ((15 & O) != 8) {
								b.msg = "unknown compression method", o.mode = 30;
								break;
							}
							if (N -= 4, i = 8 + (15 & (O >>>= 4)), o.wbits === 0) o.wbits = i;
							else if (i > o.wbits) {
								b.msg = "invalid window size", o.mode = 30;
								break;
							}
							o.dmax = 1 << i, b.adler = o.check = 1, o.mode = 512 & O ? 10 : 12, N = O = 0;
							break;
						case 2:
							for (; N < 16;) {
								if (q === 0) break t;
								q--, O += D[H++] << N, N += 8;
							}
							if (o.flags = O, (255 & o.flags) != 8) {
								b.msg = "unknown compression method", o.mode = 30;
								break;
							}
							if (57344 & o.flags) {
								b.msg = "unknown header flags set", o.mode = 30;
								break;
							}
							o.head && (o.head.text = O >> 8 & 1), 512 & o.flags && (B[0] = 255 & O, B[1] = O >>> 8 & 255, o.check = r(o.check, B, 2, 0)), N = O = 0, o.mode = 3;
						case 3:
							for (; N < 32;) {
								if (q === 0) break t;
								q--, O += D[H++] << N, N += 8;
							}
							o.head && (o.head.time = O), 512 & o.flags && (B[0] = 255 & O, B[1] = O >>> 8 & 255, B[2] = O >>> 16 & 255, B[3] = O >>> 24 & 255, o.check = r(o.check, B, 4, 0)), N = O = 0, o.mode = 4;
						case 4:
							for (; N < 16;) {
								if (q === 0) break t;
								q--, O += D[H++] << N, N += 8;
							}
							o.head && (o.head.xflags = 255 & O, o.head.os = O >> 8), 512 & o.flags && (B[0] = 255 & O, B[1] = O >>> 8 & 255, o.check = r(o.check, B, 2, 0)), N = O = 0, o.mode = 5;
						case 5:
							if (1024 & o.flags) {
								for (; N < 16;) {
									if (q === 0) break t;
									q--, O += D[H++] << N, N += 8;
								}
								o.length = O, o.head && (o.head.extra_len = O), 512 & o.flags && (B[0] = 255 & O, B[1] = O >>> 8 & 255, o.check = r(o.check, B, 2, 0)), N = O = 0;
							} else o.head && (o.head.extra = null);
							o.mode = 6;
						case 6:
							if (1024 & o.flags && (q < (K = o.length) && (K = q), K && (o.head && (i = o.head.extra_len - o.length, o.head.extra || (o.head.extra = new Array(o.head.extra_len)), n.arraySet(o.head.extra, D, H, K, i)), 512 & o.flags && (o.check = r(o.check, D, K, H)), q -= K, H += K, o.length -= K), o.length)) break t;
							o.length = 0, o.mode = 7;
						case 7:
							if (2048 & o.flags) {
								if (q === 0) break t;
								for (K = 0; i = D[H + K++], o.head && i && o.length < 65536 && (o.head.name += String.fromCharCode(i)), i && K < q;);
								if (512 & o.flags && (o.check = r(o.check, D, K, H)), q -= K, H += K, i) break t;
							} else o.head && (o.head.name = null);
							o.length = 0, o.mode = 8;
						case 8:
							if (4096 & o.flags) {
								if (q === 0) break t;
								for (K = 0; i = D[H + K++], o.head && i && o.length < 65536 && (o.head.comment += String.fromCharCode(i)), i && K < q;);
								if (512 & o.flags && (o.check = r(o.check, D, K, H)), q -= K, H += K, i) break t;
							} else o.head && (o.head.comment = null);
							o.mode = 9;
						case 9:
							if (512 & o.flags) {
								for (; N < 16;) {
									if (q === 0) break t;
									q--, O += D[H++] << N, N += 8;
								}
								if (O !== (65535 & o.check)) {
									b.msg = "header crc mismatch", o.mode = 30;
									break;
								}
								N = O = 0;
							}
							o.head && (o.head.hcrc = o.flags >> 9 & 1, o.head.done = !0), b.adler = o.check = 0, o.mode = 12;
							break;
						case 10:
							for (; N < 32;) {
								if (q === 0) break t;
								q--, O += D[H++] << N, N += 8;
							}
							b.adler = o.check = c(O), N = O = 0, o.mode = 11;
						case 11:
							if (o.havedict === 0) return b.next_out = et, b.avail_out = Q, b.next_in = H, b.avail_in = q, o.hold = O, o.bits = N, 2;
							b.adler = o.check = 1, o.mode = 12;
						case 12: if (T === 5 || T === 6) break t;
						case 13:
							if (o.last) {
								O >>>= 7 & N, N -= 7 & N, o.mode = 27;
								break;
							}
							for (; N < 3;) {
								if (q === 0) break t;
								q--, O += D[H++] << N, N += 8;
							}
							switch (o.last = 1 & O, N -= 1, 3 & (O >>>= 1)) {
								case 0:
									o.mode = 14;
									break;
								case 1:
									if (Z(o), o.mode = 20, T !== 6) break;
									O >>>= 2, N -= 2;
									break t;
								case 2:
									o.mode = 17;
									break;
								case 3: b.msg = "invalid block type", o.mode = 30;
							}
							O >>>= 2, N -= 2;
							break;
						case 14:
							for (O >>>= 7 & N, N -= 7 & N; N < 32;) {
								if (q === 0) break t;
								q--, O += D[H++] << N, N += 8;
							}
							if ((65535 & O) != (O >>> 16 ^ 65535)) {
								b.msg = "invalid stored block lengths", o.mode = 30;
								break;
							}
							if (o.length = 65535 & O, N = O = 0, o.mode = 15, T === 6) break t;
						case 15: o.mode = 16;
						case 16:
							if (K = o.length) {
								if (q < K && (K = q), Q < K && (K = Q), K === 0) break t;
								n.arraySet(tt, D, H, K, et), q -= K, H += K, Q -= K, et += K, o.length -= K;
								break;
							}
							o.mode = 12;
							break;
						case 17:
							for (; N < 14;) {
								if (q === 0) break t;
								q--, O += D[H++] << N, N += 8;
							}
							if (o.nlen = 257 + (31 & O), O >>>= 5, N -= 5, o.ndist = 1 + (31 & O), O >>>= 5, N -= 5, o.ncode = 4 + (15 & O), O >>>= 4, N -= 4, 286 < o.nlen || 30 < o.ndist) {
								b.msg = "too many length or distance symbols", o.mode = 30;
								break;
							}
							o.have = 0, o.mode = 18;
						case 18:
							for (; o.have < o.ncode;) {
								for (; N < 3;) {
									if (q === 0) break t;
									q--, O += D[H++] << N, N += 8;
								}
								o.lens[U[o.have++]] = 7 & O, O >>>= 3, N -= 3;
							}
							for (; o.have < 19;) o.lens[U[o.have++]] = 0;
							if (o.lencode = o.lendyn, o.lenbits = 7, P = { bits: o.lenbits }, L = m(0, o.lens, 0, 19, o.lencode, 0, o.work, P), o.lenbits = P.bits, L) {
								b.msg = "invalid code lengths set", o.mode = 30;
								break;
							}
							o.have = 0, o.mode = 19;
						case 19:
							for (; o.have < o.nlen + o.ndist;) {
								for (; st = (w = o.lencode[O & (1 << o.lenbits) - 1]) >>> 16 & 255, ft = 65535 & w, !((rt = w >>> 24) <= N);) {
									if (q === 0) break t;
									q--, O += D[H++] << N, N += 8;
								}
								if (ft < 16) O >>>= rt, N -= rt, o.lens[o.have++] = ft;
								else {
									if (ft === 16) {
										for (k = rt + 2; N < k;) {
											if (q === 0) break t;
											q--, O += D[H++] << N, N += 8;
										}
										if (O >>>= rt, N -= rt, o.have === 0) {
											b.msg = "invalid bit length repeat", o.mode = 30;
											break;
										}
										i = o.lens[o.have - 1], K = 3 + (3 & O), O >>>= 2, N -= 2;
									} else if (ft === 17) {
										for (k = rt + 3; N < k;) {
											if (q === 0) break t;
											q--, O += D[H++] << N, N += 8;
										}
										N -= rt, i = 0, K = 3 + (7 & (O >>>= rt)), O >>>= 3, N -= 3;
									} else {
										for (k = rt + 7; N < k;) {
											if (q === 0) break t;
											q--, O += D[H++] << N, N += 8;
										}
										N -= rt, i = 0, K = 11 + (127 & (O >>>= rt)), O >>>= 7, N -= 7;
									}
									if (o.have + K > o.nlen + o.ndist) {
										b.msg = "invalid bit length repeat", o.mode = 30;
										break;
									}
									for (; K--;) o.lens[o.have++] = i;
								}
							}
							if (o.mode === 30) break;
							if (o.lens[256] === 0) {
								b.msg = "invalid code -- missing end-of-block", o.mode = 30;
								break;
							}
							if (o.lenbits = 9, P = { bits: o.lenbits }, L = m(v, o.lens, 0, o.nlen, o.lencode, 0, o.work, P), o.lenbits = P.bits, L) {
								b.msg = "invalid literal/lengths set", o.mode = 30;
								break;
							}
							if (o.distbits = 6, o.distcode = o.distdyn, P = { bits: o.distbits }, L = m(p, o.lens, o.nlen, o.ndist, o.distcode, 0, o.work, P), o.distbits = P.bits, L) {
								b.msg = "invalid distances set", o.mode = 30;
								break;
							}
							if (o.mode = 20, T === 6) break t;
						case 20: o.mode = 21;
						case 21:
							if (6 <= q && 258 <= Q) {
								b.next_out = et, b.avail_out = Q, b.next_in = H, b.avail_in = q, o.hold = O, o.bits = N, u(b, V), et = b.next_out, tt = b.output, Q = b.avail_out, H = b.next_in, D = b.input, q = b.avail_in, O = o.hold, N = o.bits, o.mode === 12 && (o.back = -1);
								break;
							}
							for (o.back = 0; st = (w = o.lencode[O & (1 << o.lenbits) - 1]) >>> 16 & 255, ft = 65535 & w, !((rt = w >>> 24) <= N);) {
								if (q === 0) break t;
								q--, O += D[H++] << N, N += 8;
							}
							if (st && (240 & st) == 0) {
								for (lt = rt, mt = st, pt = ft; st = (w = o.lencode[pt + ((O & (1 << lt + mt) - 1) >> lt)]) >>> 16 & 255, ft = 65535 & w, !(lt + (rt = w >>> 24) <= N);) {
									if (q === 0) break t;
									q--, O += D[H++] << N, N += 8;
								}
								O >>>= lt, N -= lt, o.back += lt;
							}
							if (O >>>= rt, N -= rt, o.back += rt, o.length = ft, st === 0) {
								o.mode = 26;
								break;
							}
							if (32 & st) {
								o.back = -1, o.mode = 12;
								break;
							}
							if (64 & st) {
								b.msg = "invalid literal/length code", o.mode = 30;
								break;
							}
							o.extra = 15 & st, o.mode = 22;
						case 22:
							if (o.extra) {
								for (k = o.extra; N < k;) {
									if (q === 0) break t;
									q--, O += D[H++] << N, N += 8;
								}
								o.length += O & (1 << o.extra) - 1, O >>>= o.extra, N -= o.extra, o.back += o.extra;
							}
							o.was = o.length, o.mode = 23;
						case 23:
							for (; st = (w = o.distcode[O & (1 << o.distbits) - 1]) >>> 16 & 255, ft = 65535 & w, !((rt = w >>> 24) <= N);) {
								if (q === 0) break t;
								q--, O += D[H++] << N, N += 8;
							}
							if ((240 & st) == 0) {
								for (lt = rt, mt = st, pt = ft; st = (w = o.distcode[pt + ((O & (1 << lt + mt) - 1) >> lt)]) >>> 16 & 255, ft = 65535 & w, !(lt + (rt = w >>> 24) <= N);) {
									if (q === 0) break t;
									q--, O += D[H++] << N, N += 8;
								}
								O >>>= lt, N -= lt, o.back += lt;
							}
							if (O >>>= rt, N -= rt, o.back += rt, 64 & st) {
								b.msg = "invalid distance code", o.mode = 30;
								break;
							}
							o.offset = ft, o.extra = 15 & st, o.mode = 24;
						case 24:
							if (o.extra) {
								for (k = o.extra; N < k;) {
									if (q === 0) break t;
									q--, O += D[H++] << N, N += 8;
								}
								o.offset += O & (1 << o.extra) - 1, O >>>= o.extra, N -= o.extra, o.back += o.extra;
							}
							if (o.offset > o.dmax) {
								b.msg = "invalid distance too far back", o.mode = 30;
								break;
							}
							o.mode = 25;
						case 25:
							if (Q === 0) break t;
							if (K = V - Q, o.offset > K) {
								if ((K = o.offset - K) > o.whave && o.sane) {
									b.msg = "invalid distance too far back", o.mode = 30;
									break;
								}
								it = K > o.wnext ? (K -= o.wnext, o.wsize - K) : o.wnext - K, K > o.length && (K = o.length), ut = o.window;
							} else ut = tt, it = et - o.offset, K = o.length;
							for (Q < K && (K = Q), Q -= K, o.length -= K; tt[et++] = ut[it++], --K;);
							o.length === 0 && (o.mode = 21);
							break;
						case 26:
							if (Q === 0) break t;
							tt[et++] = o.length, Q--, o.mode = 21;
							break;
						case 27:
							if (o.wrap) {
								for (; N < 32;) {
									if (q === 0) break t;
									q--, O |= D[H++] << N, N += 8;
								}
								if (V -= Q, b.total_out += V, o.total += V, V && (b.adler = o.check = o.flags ? r(o.check, tt, V, et - V) : s(o.check, tt, V, et - V)), V = Q, (o.flags ? O : c(O)) !== o.check) {
									b.msg = "incorrect data check", o.mode = 30;
									break;
								}
								N = O = 0;
							}
							o.mode = 28;
						case 28:
							if (o.wrap && o.flags) {
								for (; N < 32;) {
									if (q === 0) break t;
									q--, O += D[H++] << N, N += 8;
								}
								if (O !== (0xffffffff & o.total)) {
									b.msg = "incorrect length check", o.mode = 30;
									break;
								}
								N = O = 0;
							}
							o.mode = 29;
						case 29:
							L = 1;
							break t;
						case 30:
							L = -3;
							break t;
						case 31: return -4;
						default: return l;
					}
					return b.next_out = et, b.avail_out = Q, b.next_in = H, b.avail_in = q, o.hold = O, o.bits = N, (o.wsize || V !== b.avail_out && o.mode < 30 && (o.mode < 27 || T !== 4)) && j(b, b.output, b.next_out, V - b.avail_out) ? (o.mode = 31, -4) : ($ -= b.avail_in, V -= b.avail_out, b.total_in += $, b.total_out += V, o.total += V, o.wrap && V && (b.adler = o.check = o.flags ? r(o.check, tt, V, b.next_out - V) : s(o.check, tt, V, b.next_out - V)), b.data_type = o.bits + (o.last ? 64 : 0) + (o.mode === 12 ? 128 : 0) + (o.mode === 20 || o.mode === 15 ? 256 : 0), ($ == 0 && V === 0 || T === 4) && L === g && (L = -5), L);
				}, e.inflateEnd = function(b) {
					if (!b || !b.state) return l;
					var T = b.state;
					return T.window && (T.window = null), b.state = null, g;
				}, e.inflateGetHeader = function(b, T) {
					var o;
					return b && b.state ? (2 & (o = b.state).wrap) == 0 ? l : ((o.head = T).done = !1, g) : l;
				}, e.inflateSetDictionary = function(b, T) {
					var o, D = T.length;
					return b && b.state ? (o = b.state).wrap !== 0 && o.mode !== 11 ? l : o.mode === 11 && s(1, T, D, 0) !== o.check ? -3 : j(b, T, D, D) ? (o.mode = 31, -4) : (o.havedict = 1, g) : l;
				}, e.inflateInfo = "pako inflate (from Nodeca project)";
			}, {
				"../utils/common": 41,
				"./adler32": 43,
				"./crc32": 45,
				"./inffast": 48,
				"./inftrees": 50
			}],
			50: [function(t, a, e) {
				"use strict";
				var n = t("../utils/common"), s = [
					3,
					4,
					5,
					6,
					7,
					8,
					9,
					10,
					11,
					13,
					15,
					17,
					19,
					23,
					27,
					31,
					35,
					43,
					51,
					59,
					67,
					83,
					99,
					115,
					131,
					163,
					195,
					227,
					258,
					0,
					0
				], r = [
					16,
					16,
					16,
					16,
					16,
					16,
					16,
					16,
					17,
					17,
					17,
					17,
					18,
					18,
					18,
					18,
					19,
					19,
					19,
					19,
					20,
					20,
					20,
					20,
					21,
					21,
					21,
					21,
					16,
					72,
					78
				], u = [
					1,
					2,
					3,
					4,
					5,
					7,
					9,
					13,
					17,
					25,
					33,
					49,
					65,
					97,
					129,
					193,
					257,
					385,
					513,
					769,
					1025,
					1537,
					2049,
					3073,
					4097,
					6145,
					8193,
					12289,
					16385,
					24577,
					0,
					0
				], m = [
					16,
					16,
					16,
					16,
					17,
					17,
					18,
					18,
					19,
					19,
					20,
					20,
					21,
					21,
					22,
					22,
					23,
					23,
					24,
					24,
					25,
					25,
					26,
					26,
					27,
					27,
					28,
					28,
					29,
					29,
					64,
					64
				];
				a.exports = function(v, p, g, l, _, h, d, c) {
					var y, S, E, x, z, M, F, I, Z, j = c.bits, b = 0, T = 0, o = 0, D = 0, tt = 0, H = 0, et = 0, q = 0, Q = 0, O = 0, N = null, $ = 0, V = new n.Buf16(16), K = new n.Buf16(16), it = null, ut = 0;
					for (b = 0; b <= 15; b++) V[b] = 0;
					for (T = 0; T < l; T++) V[p[g + T]]++;
					for (tt = j, D = 15; 1 <= D && V[D] === 0; D--);
					if (D < tt && (tt = D), D === 0) return _[h++] = 20971520, _[h++] = 20971520, c.bits = 1, 0;
					for (o = 1; o < D && V[o] === 0; o++);
					for (tt < o && (tt = o), b = q = 1; b <= 15; b++) if (q <<= 1, (q -= V[b]) < 0) return -1;
					if (0 < q && (v === 0 || D !== 1)) return -1;
					for (K[1] = 0, b = 1; b < 15; b++) K[b + 1] = K[b] + V[b];
					for (T = 0; T < l; T++) p[g + T] !== 0 && (d[K[p[g + T]]++] = T);
					if (M = v === 0 ? (N = it = d, 19) : v === 1 ? (N = s, $ -= 257, it = r, ut -= 257, 256) : (N = u, it = m, -1), b = o, z = h, et = T = O = 0, E = -1, x = (Q = 1 << (H = tt)) - 1, v === 1 && 852 < Q || v === 2 && 592 < Q) return 1;
					for (;;) {
						for (F = b - et, Z = d[T] < M ? (I = 0, d[T]) : d[T] > M ? (I = it[ut + d[T]], N[$ + d[T]]) : (I = 96, 0), y = 1 << b - et, o = S = 1 << H; _[z + (O >> et) + (S -= y)] = F << 24 | I << 16 | Z | 0, S !== 0;);
						for (y = 1 << b - 1; O & y;) y >>= 1;
						if (y !== 0 ? (O &= y - 1, O += y) : O = 0, T++, --V[b] == 0) {
							if (b === D) break;
							b = p[g + d[T]];
						}
						if (tt < b && (O & x) !== E) {
							for (et === 0 && (et = tt), z += o, q = 1 << (H = b - et); H + et < D && !((q -= V[H + et]) <= 0);) H++, q <<= 1;
							if (Q += 1 << H, v === 1 && 852 < Q || v === 2 && 592 < Q) return 1;
							_[E = O & x] = tt << 24 | H << 16 | z - h | 0;
						}
					}
					return O !== 0 && (_[z + O] = b - et << 24 | 4194304), c.bits = tt, 0;
				};
			}, { "../utils/common": 41 }],
			51: [function(t, a, e) {
				"use strict";
				a.exports = {
					2: "need dictionary",
					1: "stream end",
					0: "",
					"-1": "file error",
					"-2": "stream error",
					"-3": "data error",
					"-4": "insufficient memory",
					"-5": "buffer error",
					"-6": "incompatible version"
				};
			}, {}],
			52: [function(t, a, e) {
				"use strict";
				var n = t("../utils/common"), s = 0, r = 1;
				function u(w) {
					for (var B = w.length; 0 <= --B;) w[B] = 0;
				}
				var m = 0, v = 29, p = 256, g = p + 1 + v, l = 30, _ = 19, h = 2 * g + 1, d = 15, c = 16, y = 7, S = 256, E = 16, x = 17, z = 18, M = [
					0,
					0,
					0,
					0,
					0,
					0,
					0,
					0,
					1,
					1,
					1,
					1,
					2,
					2,
					2,
					2,
					3,
					3,
					3,
					3,
					4,
					4,
					4,
					4,
					5,
					5,
					5,
					5,
					0
				], F = [
					0,
					0,
					0,
					0,
					1,
					1,
					2,
					2,
					3,
					3,
					4,
					4,
					5,
					5,
					6,
					6,
					7,
					7,
					8,
					8,
					9,
					9,
					10,
					10,
					11,
					11,
					12,
					12,
					13,
					13
				], I = [
					0,
					0,
					0,
					0,
					0,
					0,
					0,
					0,
					0,
					0,
					0,
					0,
					0,
					0,
					0,
					0,
					2,
					3,
					7
				], Z = [
					16,
					17,
					18,
					0,
					8,
					7,
					9,
					6,
					10,
					5,
					11,
					4,
					12,
					3,
					13,
					2,
					14,
					1,
					15
				], j = new Array(2 * (g + 2));
				u(j);
				var b = new Array(2 * l);
				u(b);
				var T = new Array(512);
				u(T);
				var o = new Array(256);
				u(o);
				var D = new Array(v);
				u(D);
				var tt, H, et, q = new Array(l);
				function Q(w, B, U, W, R) {
					this.static_tree = w, this.extra_bits = B, this.extra_base = U, this.elems = W, this.max_length = R, this.has_stree = w && w.length;
				}
				function O(w, B) {
					this.dyn_tree = w, this.max_code = 0, this.stat_desc = B;
				}
				function N(w) {
					return w < 256 ? T[w] : T[256 + (w >>> 7)];
				}
				function $(w, B) {
					w.pending_buf[w.pending++] = 255 & B, w.pending_buf[w.pending++] = B >>> 8 & 255;
				}
				function V(w, B, U) {
					w.bi_valid > c - U ? (w.bi_buf |= B << w.bi_valid & 65535, $(w, w.bi_buf), w.bi_buf = B >> c - w.bi_valid, w.bi_valid += U - c) : (w.bi_buf |= B << w.bi_valid & 65535, w.bi_valid += U);
				}
				function K(w, B, U) {
					V(w, U[2 * B], U[2 * B + 1]);
				}
				function it(w, B) {
					for (var U = 0; U |= 1 & w, w >>>= 1, U <<= 1, 0 < --B;);
					return U >>> 1;
				}
				function ut(w, B, U) {
					var W, R, Y = new Array(d + 1), J = 0;
					for (W = 1; W <= d; W++) Y[W] = J = J + U[W - 1] << 1;
					for (R = 0; R <= B; R++) {
						var G = w[2 * R + 1];
						G !== 0 && (w[2 * R] = it(Y[G]++, G));
					}
				}
				function rt(w) {
					for (var B = 0; B < g; B++) w.dyn_ltree[2 * B] = 0;
					for (B = 0; B < l; B++) w.dyn_dtree[2 * B] = 0;
					for (B = 0; B < _; B++) w.bl_tree[2 * B] = 0;
					w.dyn_ltree[2 * S] = 1, w.opt_len = w.static_len = 0, w.last_lit = w.matches = 0;
				}
				function st(w) {
					8 < w.bi_valid ? $(w, w.bi_buf) : 0 < w.bi_valid && (w.pending_buf[w.pending++] = w.bi_buf), w.bi_buf = 0, w.bi_valid = 0;
				}
				function ft(w, B, U, W) {
					var R = 2 * B, Y = 2 * U;
					return w[R] < w[Y] || w[R] === w[Y] && W[B] <= W[U];
				}
				function lt(w, B, U) {
					for (var W = w.heap[U], R = U << 1; R <= w.heap_len && (R < w.heap_len && ft(B, w.heap[R + 1], w.heap[R], w.depth) && R++, !ft(B, W, w.heap[R], w.depth));) w.heap[U] = w.heap[R], U = R, R <<= 1;
					w.heap[U] = W;
				}
				function mt(w, B, U) {
					var W, R, Y, J, G = 0;
					if (w.last_lit !== 0) for (; W = w.pending_buf[w.d_buf + 2 * G] << 8 | w.pending_buf[w.d_buf + 2 * G + 1], R = w.pending_buf[w.l_buf + G], G++, W === 0 ? K(w, R, B) : (K(w, (Y = o[R]) + p + 1, B), (J = M[Y]) !== 0 && V(w, R -= D[Y], J), K(w, Y = N(--W), U), (J = F[Y]) !== 0 && V(w, W -= q[Y], J)), G < w.last_lit;);
					K(w, S, B);
				}
				function pt(w, B) {
					var U, W, R, Y = B.dyn_tree, J = B.stat_desc.static_tree, G = B.stat_desc.has_stree, X = B.stat_desc.elems, at = -1;
					for (w.heap_len = 0, w.heap_max = h, U = 0; U < X; U++) Y[2 * U] !== 0 ? (w.heap[++w.heap_len] = at = U, w.depth[U] = 0) : Y[2 * U + 1] = 0;
					for (; w.heap_len < 2;) Y[2 * (R = w.heap[++w.heap_len] = at < 2 ? ++at : 0)] = 1, w.depth[R] = 0, w.opt_len--, G && (w.static_len -= J[2 * R + 1]);
					for (B.max_code = at, U = w.heap_len >> 1; 1 <= U; U--) lt(w, Y, U);
					for (R = X; U = w.heap[1], w.heap[1] = w.heap[w.heap_len--], lt(w, Y, 1), W = w.heap[1], w.heap[--w.heap_max] = U, w.heap[--w.heap_max] = W, Y[2 * R] = Y[2 * U] + Y[2 * W], w.depth[R] = (w.depth[U] >= w.depth[W] ? w.depth[U] : w.depth[W]) + 1, Y[2 * U + 1] = Y[2 * W + 1] = R, w.heap[1] = R++, lt(w, Y, 1), 2 <= w.heap_len;);
					w.heap[--w.heap_max] = w.heap[1], (function(nt, ct) {
						var At, gt, It, ht, zt, Ft, _t = ct.dyn_tree, Wt = ct.max_code, ae = ct.stat_desc.static_tree, ue = ct.stat_desc.has_stree, le = ct.stat_desc.extra_bits, Zt = ct.stat_desc.extra_base, Bt = ct.stat_desc.max_length, Tt = 0;
						for (ht = 0; ht <= d; ht++) nt.bl_count[ht] = 0;
						for (_t[2 * nt.heap[nt.heap_max] + 1] = 0, At = nt.heap_max + 1; At < h; At++) Bt < (ht = _t[2 * _t[2 * (gt = nt.heap[At]) + 1] + 1] + 1) && (ht = Bt, Tt++), _t[2 * gt + 1] = ht, Wt < gt || (nt.bl_count[ht]++, zt = 0, Zt <= gt && (zt = le[gt - Zt]), Ft = _t[2 * gt], nt.opt_len += Ft * (ht + zt), ue && (nt.static_len += Ft * (ae[2 * gt + 1] + zt)));
						if (Tt !== 0) {
							do {
								for (ht = Bt - 1; nt.bl_count[ht] === 0;) ht--;
								nt.bl_count[ht]--, nt.bl_count[ht + 1] += 2, nt.bl_count[Bt]--, Tt -= 2;
							} while (0 < Tt);
							for (ht = Bt; ht !== 0; ht--) for (gt = nt.bl_count[ht]; gt !== 0;) Wt < (It = nt.heap[--At]) || (_t[2 * It + 1] !== ht && (nt.opt_len += (ht - _t[2 * It + 1]) * _t[2 * It], _t[2 * It + 1] = ht), gt--);
						}
					})(w, B), ut(Y, at, w.bl_count);
				}
				function i(w, B, U) {
					var W, R, Y = -1, J = B[1], G = 0, X = 7, at = 4;
					for (J === 0 && (X = 138, at = 3), B[2 * (U + 1) + 1] = 65535, W = 0; W <= U; W++) R = J, J = B[2 * (W + 1) + 1], ++G < X && R === J || (G < at ? w.bl_tree[2 * R] += G : R !== 0 ? (R !== Y && w.bl_tree[2 * R]++, w.bl_tree[2 * E]++) : G <= 10 ? w.bl_tree[2 * x]++ : w.bl_tree[2 * z]++, Y = R, at = (G = 0) === J ? (X = 138, 3) : R === J ? (X = 6, 3) : (X = 7, 4));
				}
				function L(w, B, U) {
					var W, R, Y = -1, J = B[1], G = 0, X = 7, at = 4;
					for (J === 0 && (X = 138, at = 3), W = 0; W <= U; W++) if (R = J, J = B[2 * (W + 1) + 1], !(++G < X && R === J)) {
						if (G < at) for (; K(w, R, w.bl_tree), --G != 0;);
						else R !== 0 ? (R !== Y && (K(w, R, w.bl_tree), G--), K(w, E, w.bl_tree), V(w, G - 3, 2)) : G <= 10 ? (K(w, x, w.bl_tree), V(w, G - 3, 3)) : (K(w, z, w.bl_tree), V(w, G - 11, 7));
						Y = R, at = (G = 0) === J ? (X = 138, 3) : R === J ? (X = 6, 3) : (X = 7, 4);
					}
				}
				u(q);
				var P = !1;
				function k(w, B, U, W) {
					V(w, (m << 1) + (W ? 1 : 0), 3), (function(R, Y, J, G) {
						st(R), G && ($(R, J), $(R, ~J)), n.arraySet(R.pending_buf, R.window, Y, J, R.pending), R.pending += J;
					})(w, B, U, !0);
				}
				e._tr_init = function(w) {
					P || ((function() {
						var B, U, W, R, Y, J = new Array(d + 1);
						for (R = W = 0; R < v - 1; R++) for (D[R] = W, B = 0; B < 1 << M[R]; B++) o[W++] = R;
						for (o[W - 1] = R, R = Y = 0; R < 16; R++) for (q[R] = Y, B = 0; B < 1 << F[R]; B++) T[Y++] = R;
						for (Y >>= 7; R < l; R++) for (q[R] = Y << 7, B = 0; B < 1 << F[R] - 7; B++) T[256 + Y++] = R;
						for (U = 0; U <= d; U++) J[U] = 0;
						for (B = 0; B <= 143;) j[2 * B + 1] = 8, B++, J[8]++;
						for (; B <= 255;) j[2 * B + 1] = 9, B++, J[9]++;
						for (; B <= 279;) j[2 * B + 1] = 7, B++, J[7]++;
						for (; B <= 287;) j[2 * B + 1] = 8, B++, J[8]++;
						for (ut(j, g + 1, J), B = 0; B < l; B++) b[2 * B + 1] = 5, b[2 * B] = it(B, 5);
						tt = new Q(j, M, p + 1, g, d), H = new Q(b, F, 0, l, d), et = new Q(new Array(0), I, 0, _, y);
					})(), P = !0), w.l_desc = new O(w.dyn_ltree, tt), w.d_desc = new O(w.dyn_dtree, H), w.bl_desc = new O(w.bl_tree, et), w.bi_buf = 0, w.bi_valid = 0, rt(w);
				}, e._tr_stored_block = k, e._tr_flush_block = function(w, B, U, W) {
					var R, Y, J = 0;
					0 < w.level ? (w.strm.data_type === 2 && (w.strm.data_type = (function(G) {
						var X, at = 0xf3ffc07f;
						for (X = 0; X <= 31; X++, at >>>= 1) if (1 & at && G.dyn_ltree[2 * X] !== 0) return s;
						if (G.dyn_ltree[18] !== 0 || G.dyn_ltree[20] !== 0 || G.dyn_ltree[26] !== 0) return r;
						for (X = 32; X < p; X++) if (G.dyn_ltree[2 * X] !== 0) return r;
						return s;
					})(w)), pt(w, w.l_desc), pt(w, w.d_desc), J = (function(G) {
						var X;
						for (i(G, G.dyn_ltree, G.l_desc.max_code), i(G, G.dyn_dtree, G.d_desc.max_code), pt(G, G.bl_desc), X = _ - 1; 3 <= X && G.bl_tree[2 * Z[X] + 1] === 0; X--);
						return G.opt_len += 3 * (X + 1) + 5 + 5 + 4, X;
					})(w), R = w.opt_len + 3 + 7 >>> 3, (Y = w.static_len + 3 + 7 >>> 3) <= R && (R = Y)) : R = Y = U + 5, U + 4 <= R && B !== -1 ? k(w, B, U, W) : w.strategy === 4 || Y === R ? (V(w, 2 + (W ? 1 : 0), 3), mt(w, j, b)) : (V(w, 4 + (W ? 1 : 0), 3), (function(G, X, at, nt) {
						var ct;
						for (V(G, X - 257, 5), V(G, at - 1, 5), V(G, nt - 4, 4), ct = 0; ct < nt; ct++) V(G, G.bl_tree[2 * Z[ct] + 1], 3);
						L(G, G.dyn_ltree, X - 1), L(G, G.dyn_dtree, at - 1);
					})(w, w.l_desc.max_code + 1, w.d_desc.max_code + 1, J + 1), mt(w, w.dyn_ltree, w.dyn_dtree)), rt(w), W && st(w);
				}, e._tr_tally = function(w, B, U) {
					return w.pending_buf[w.d_buf + 2 * w.last_lit] = B >>> 8 & 255, w.pending_buf[w.d_buf + 2 * w.last_lit + 1] = 255 & B, w.pending_buf[w.l_buf + w.last_lit] = 255 & U, w.last_lit++, B === 0 ? w.dyn_ltree[2 * U]++ : (w.matches++, B--, w.dyn_ltree[2 * (o[U] + p + 1)]++, w.dyn_dtree[2 * N(B)]++), w.last_lit === w.lit_bufsize - 1;
				}, e._tr_align = function(w) {
					V(w, 2, 3), K(w, S, j), (function(B) {
						B.bi_valid === 16 ? ($(B, B.bi_buf), B.bi_buf = 0, B.bi_valid = 0) : 8 <= B.bi_valid && (B.pending_buf[B.pending++] = 255 & B.bi_buf, B.bi_buf >>= 8, B.bi_valid -= 8);
					})(w);
				};
			}, { "../utils/common": 41 }],
			53: [function(t, a, e) {
				"use strict";
				a.exports = function() {
					this.input = null, this.next_in = 0, this.avail_in = 0, this.total_in = 0, this.output = null, this.next_out = 0, this.avail_out = 0, this.total_out = 0, this.msg = "", this.state = null, this.data_type = 2, this.adler = 0;
				};
			}, {}],
			54: [function(t, a, e) {
				(function(n) {
					(function(s, r) {
						"use strict";
						if (!s.setImmediate) {
							var u, m, v, p, g = 1, l = {}, _ = !1, h = s.document, d = Object.getPrototypeOf && Object.getPrototypeOf(s);
							d = d && d.setTimeout ? d : s, u = {}.toString.call(s.process) === "[object process]" ? function(E) {
								process.nextTick(function() {
									y(E);
								});
							} : (function() {
								if (s.postMessage && !s.importScripts) {
									var E = !0, x = s.onmessage;
									return s.onmessage = function() {
										E = !1;
									}, s.postMessage("", "*"), s.onmessage = x, E;
								}
							})() ? (p = "setImmediate$" + Math.random() + "$", s.addEventListener ? s.addEventListener("message", S, !1) : s.attachEvent("onmessage", S), function(E) {
								s.postMessage(p + E, "*");
							}) : s.MessageChannel ? ((v = new MessageChannel()).port1.onmessage = function(E) {
								y(E.data);
							}, function(E) {
								v.port2.postMessage(E);
							}) : h && "onreadystatechange" in h.createElement("script") ? (m = h.documentElement, function(E) {
								var x = h.createElement("script");
								x.onreadystatechange = function() {
									y(E), x.onreadystatechange = null, m.removeChild(x), x = null;
								}, m.appendChild(x);
							}) : function(E) {
								setTimeout(y, 0, E);
							}, d.setImmediate = function(E) {
								typeof E != "function" && (E = new Function("" + E));
								for (var x = new Array(arguments.length - 1), z = 0; z < x.length; z++) x[z] = arguments[z + 1];
								return l[g] = {
									callback: E,
									args: x
								}, u(g), g++;
							}, d.clearImmediate = c;
						}
						function c(E) {
							delete l[E];
						}
						function y(E) {
							if (_) setTimeout(y, 0, E);
							else {
								var x = l[E];
								if (x) {
									_ = !0;
									try {
										(function(z) {
											var M = z.callback, F = z.args;
											switch (F.length) {
												case 0:
													M();
													break;
												case 1:
													M(F[0]);
													break;
												case 2:
													M(F[0], F[1]);
													break;
												case 3:
													M(F[0], F[1], F[2]);
													break;
												default: M.apply(r, F);
											}
										})(x);
									} finally {
										c(E), _ = !1;
									}
								}
							}
						}
						function S(E) {
							E.source === s && typeof E.data == "string" && E.data.indexOf(p) === 0 && y(+E.data.slice(p.length));
						}
					})(typeof self > "u" ? n === void 0 ? this : n : self);
				}).call(this, typeof global < "u" ? global : typeof self < "u" ? self : typeof window < "u" ? window : {});
			}, {}]
		}, {}, [10])(10);
	});
})), ge = ot(((f, C) => {
	C.exports = function() {
		return typeof Promise == "function" && Promise.prototype && Promise.prototype.then;
	};
})), Ct = ot(((f) => {
	let C;
	const A = [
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
	f.getSymbolSize = function(a) {
		if (!a) throw new Error("\"version\" cannot be null or undefined");
		if (a < 1 || a > 40) throw new Error("\"version\" should be in range from 1 to 40");
		return a * 4 + 17;
	}, f.getSymbolTotalCodewords = function(a) {
		return A[a];
	}, f.getBCHDigit = function(t) {
		let a = 0;
		for (; t !== 0;) a++, t >>>= 1;
		return a;
	}, f.setToSJISFunction = function(a) {
		if (typeof a != "function") throw new Error("\"toSJISFunc\" is not a valid function.");
		C = a;
	}, f.isKanjiModeEnabled = function() {
		return typeof C < "u";
	}, f.toSJIS = function(a) {
		return C(a);
	};
})), jt = ot(((f) => {
	f.L = { bit: 1 }, f.M = { bit: 0 }, f.Q = { bit: 3 }, f.H = { bit: 2 };
	function C(A) {
		if (typeof A != "string") throw new Error("Param is not a string");
		switch (A.toLowerCase()) {
			case "l":
			case "low": return f.L;
			case "m":
			case "medium": return f.M;
			case "q":
			case "quartile": return f.Q;
			case "h":
			case "high": return f.H;
			default: throw new Error("Unknown EC Level: " + A);
		}
	}
	f.isValid = function(t) {
		return t && typeof t.bit < "u" && t.bit >= 0 && t.bit < 4;
	}, f.from = function(t, a) {
		if (f.isValid(t)) return t;
		try {
			return C(t);
		} catch {
			return a;
		}
	};
})), _e = ot(((f, C) => {
	function A() {
		this.buffer = [], this.length = 0;
	}
	A.prototype = {
		get: function(t) {
			const a = Math.floor(t / 8);
			return (this.buffer[a] >>> 7 - t % 8 & 1) === 1;
		},
		put: function(t, a) {
			for (let e = 0; e < a; e++) this.putBit((t >>> a - e - 1 & 1) === 1);
		},
		getLengthInBits: function() {
			return this.length;
		},
		putBit: function(t) {
			const a = Math.floor(this.length / 8);
			this.buffer.length <= a && this.buffer.push(0), t && (this.buffer[a] |= 128 >>> this.length % 8), this.length++;
		}
	}, C.exports = A;
})), we = ot(((f, C) => {
	function A(t) {
		if (!t || t < 1) throw new Error("BitMatrix size must be defined and greater than 0");
		this.size = t, this.data = new Uint8Array(t * t), this.reservedBit = new Uint8Array(t * t);
	}
	A.prototype.set = function(t, a, e, n) {
		const s = t * this.size + a;
		this.data[s] = e, n && (this.reservedBit[s] = !0);
	}, A.prototype.get = function(t, a) {
		return this.data[t * this.size + a];
	}, A.prototype.xor = function(t, a, e) {
		this.data[t * this.size + a] ^= e;
	}, A.prototype.isReserved = function(t, a) {
		return this.reservedBit[t * this.size + a];
	}, C.exports = A;
})), ye = ot(((f) => {
	const C = Ct().getSymbolSize;
	f.getRowColCoords = function(t) {
		if (t === 1) return [];
		const a = Math.floor(t / 7) + 2, e = C(t), n = e === 145 ? 26 : Math.ceil((e - 13) / (2 * a - 2)) * 2, s = [e - 7];
		for (let r = 1; r < a - 1; r++) s[r] = s[r - 1] - n;
		return s.push(6), s.reverse();
	}, f.getPositions = function(t) {
		const a = [], e = f.getRowColCoords(t), n = e.length;
		for (let s = 0; s < n; s++) for (let r = 0; r < n; r++) s === 0 && r === 0 || s === 0 && r === n - 1 || s === n - 1 && r === 0 || a.push([e[s], e[r]]);
		return a;
	};
})), be = ot(((f) => {
	const C = Ct().getSymbolSize, A = 7;
	f.getPositions = function(a) {
		const e = C(a);
		return [
			[0, 0],
			[e - A, 0],
			[0, e - A]
		];
	};
})), ve = ot(((f) => {
	f.Patterns = {
		PATTERN000: 0,
		PATTERN001: 1,
		PATTERN010: 2,
		PATTERN011: 3,
		PATTERN100: 4,
		PATTERN101: 5,
		PATTERN110: 6,
		PATTERN111: 7
	};
	const C = {
		N1: 3,
		N2: 3,
		N3: 40,
		N4: 10
	};
	f.isValid = function(a) {
		return a != null && a !== "" && !isNaN(a) && a >= 0 && a <= 7;
	}, f.from = function(a) {
		return f.isValid(a) ? parseInt(a, 10) : void 0;
	}, f.getPenaltyN1 = function(a) {
		const e = a.size;
		let n = 0, s = 0, r = 0, u = null, m = null;
		for (let v = 0; v < e; v++) {
			s = r = 0, u = m = null;
			for (let p = 0; p < e; p++) {
				let g = a.get(v, p);
				g === u ? s++ : (s >= 5 && (n += C.N1 + (s - 5)), u = g, s = 1), g = a.get(p, v), g === m ? r++ : (r >= 5 && (n += C.N1 + (r - 5)), m = g, r = 1);
			}
			s >= 5 && (n += C.N1 + (s - 5)), r >= 5 && (n += C.N1 + (r - 5));
		}
		return n;
	}, f.getPenaltyN2 = function(a) {
		const e = a.size;
		let n = 0;
		for (let s = 0; s < e - 1; s++) for (let r = 0; r < e - 1; r++) {
			const u = a.get(s, r) + a.get(s, r + 1) + a.get(s + 1, r) + a.get(s + 1, r + 1);
			(u === 4 || u === 0) && n++;
		}
		return n * C.N2;
	}, f.getPenaltyN3 = function(a) {
		const e = a.size;
		let n = 0, s = 0, r = 0;
		for (let u = 0; u < e; u++) {
			s = r = 0;
			for (let m = 0; m < e; m++) s = s << 1 & 2047 | a.get(u, m), m >= 10 && (s === 1488 || s === 93) && n++, r = r << 1 & 2047 | a.get(m, u), m >= 10 && (r === 1488 || r === 93) && n++;
		}
		return n * C.N3;
	}, f.getPenaltyN4 = function(a) {
		let e = 0;
		const n = a.data.length;
		for (let s = 0; s < n; s++) e += a.data[s];
		return Math.abs(Math.ceil(e * 100 / n / 5) - 10) * C.N4;
	};
	function A(t, a, e) {
		switch (t) {
			case f.Patterns.PATTERN000: return (a + e) % 2 === 0;
			case f.Patterns.PATTERN001: return a % 2 === 0;
			case f.Patterns.PATTERN010: return e % 3 === 0;
			case f.Patterns.PATTERN011: return (a + e) % 3 === 0;
			case f.Patterns.PATTERN100: return (Math.floor(a / 2) + Math.floor(e / 3)) % 2 === 0;
			case f.Patterns.PATTERN101: return a * e % 2 + a * e % 3 === 0;
			case f.Patterns.PATTERN110: return (a * e % 2 + a * e % 3) % 2 === 0;
			case f.Patterns.PATTERN111: return (a * e % 3 + (a + e) % 2) % 2 === 0;
			default: throw new Error("bad maskPattern:" + t);
		}
	}
	f.applyMask = function(a, e) {
		const n = e.size;
		for (let s = 0; s < n; s++) for (let r = 0; r < n; r++) e.isReserved(r, s) || e.xor(r, s, A(a, r, s));
	}, f.getBestMask = function(a, e) {
		const n = Object.keys(f.Patterns).length;
		let s = 0, r = 1 / 0;
		for (let u = 0; u < n; u++) {
			e(u), f.applyMask(u, a);
			const m = f.getPenaltyN1(a) + f.getPenaltyN2(a) + f.getPenaltyN3(a) + f.getPenaltyN4(a);
			f.applyMask(u, a), m < r && (r = m, s = u);
		}
		return s;
	};
})), re = ot(((f) => {
	const C = jt(), A = [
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
	], t = [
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
	f.getBlocksCount = function(e, n) {
		switch (n) {
			case C.L: return A[(e - 1) * 4 + 0];
			case C.M: return A[(e - 1) * 4 + 1];
			case C.Q: return A[(e - 1) * 4 + 2];
			case C.H: return A[(e - 1) * 4 + 3];
			default: return;
		}
	}, f.getTotalCodewordsCount = function(e, n) {
		switch (n) {
			case C.L: return t[(e - 1) * 4 + 0];
			case C.M: return t[(e - 1) * 4 + 1];
			case C.Q: return t[(e - 1) * 4 + 2];
			case C.H: return t[(e - 1) * 4 + 3];
			default: return;
		}
	};
})), ke = ot(((f) => {
	const C = /* @__PURE__ */ new Uint8Array(512), A = /* @__PURE__ */ new Uint8Array(256);
	(function() {
		let a = 1;
		for (let e = 0; e < 255; e++) C[e] = a, A[a] = e, a <<= 1, a & 256 && (a ^= 285);
		for (let e = 255; e < 512; e++) C[e] = C[e - 255];
	})(), f.log = function(a) {
		if (a < 1) throw new Error("log(" + a + ")");
		return A[a];
	}, f.exp = function(a) {
		return C[a];
	}, f.mul = function(a, e) {
		return a === 0 || e === 0 ? 0 : C[A[a] + A[e]];
	};
})), Ce = ot(((f) => {
	const C = ke();
	f.mul = function(t, a) {
		const e = new Uint8Array(t.length + a.length - 1);
		for (let n = 0; n < t.length; n++) for (let s = 0; s < a.length; s++) e[n + s] ^= C.mul(t[n], a[s]);
		return e;
	}, f.mod = function(t, a) {
		let e = new Uint8Array(t);
		for (; e.length - a.length >= 0;) {
			const n = e[0];
			for (let r = 0; r < a.length; r++) e[r] ^= C.mul(a[r], n);
			let s = 0;
			for (; s < e.length && e[s] === 0;) s++;
			e = e.slice(s);
		}
		return e;
	}, f.generateECPolynomial = function(t) {
		let a = new Uint8Array([1]);
		for (let e = 0; e < t; e++) a = f.mul(a, new Uint8Array([1, C.exp(e)]));
		return a;
	};
})), Ee = ot(((f, C) => {
	const A = Ce();
	function t(a) {
		this.genPoly = void 0, this.degree = a, this.degree && this.initialize(this.degree);
	}
	t.prototype.initialize = function(e) {
		this.degree = e, this.genPoly = A.generateECPolynomial(this.degree);
	}, t.prototype.encode = function(e) {
		if (!this.genPoly) throw new Error("Encoder not initialized");
		const n = new Uint8Array(e.length + this.degree);
		n.set(e);
		const s = A.mod(n, this.genPoly), r = this.degree - s.length;
		if (r > 0) {
			const u = new Uint8Array(this.degree);
			return u.set(s, r), u;
		}
		return s;
	}, C.exports = t;
})), ne = ot(((f) => {
	f.isValid = function(A) {
		return !isNaN(A) && A >= 1 && A <= 40;
	};
})), ie = ot(((f) => {
	const C = "[0-9]+", A = "[A-Z $%*+\\-./:]+";
	let t = "(?:[u3000-u303F]|[u3040-u309F]|[u30A0-u30FF]|[uFF00-uFFEF]|[u4E00-u9FAF]|[u2605-u2606]|[u2190-u2195]|u203B|[u2010u2015u2018u2019u2025u2026u201Cu201Du2225u2260]|[u0391-u0451]|[u00A7u00A8u00B1u00B4u00D7u00F7])+";
	t = t.replace(/u/g, "\\u");
	const a = "(?:(?![A-Z0-9 $%*+\\-./:]|" + t + `)(?:.|[\r
]))+`;
	f.KANJI = new RegExp(t, "g"), f.BYTE_KANJI = /* @__PURE__ */ new RegExp("[^A-Z0-9 $%*+\\-./:]+", "g"), f.BYTE = new RegExp(a, "g"), f.NUMERIC = new RegExp(C, "g"), f.ALPHANUMERIC = new RegExp(A, "g");
	const e = new RegExp("^" + t + "$"), n = /* @__PURE__ */ new RegExp("^[0-9]+$"), s = /* @__PURE__ */ new RegExp("^[A-Z0-9 $%*+\\-./:]+$");
	f.testKanji = function(u) {
		return e.test(u);
	}, f.testNumeric = function(u) {
		return n.test(u);
	}, f.testAlphanumeric = function(u) {
		return s.test(u);
	};
})), Et = ot(((f) => {
	const C = ne(), A = ie();
	f.NUMERIC = {
		id: "Numeric",
		bit: 1,
		ccBits: [
			10,
			12,
			14
		]
	}, f.ALPHANUMERIC = {
		id: "Alphanumeric",
		bit: 2,
		ccBits: [
			9,
			11,
			13
		]
	}, f.BYTE = {
		id: "Byte",
		bit: 4,
		ccBits: [
			8,
			16,
			16
		]
	}, f.KANJI = {
		id: "Kanji",
		bit: 8,
		ccBits: [
			8,
			10,
			12
		]
	}, f.MIXED = { bit: -1 }, f.getCharCountIndicator = function(e, n) {
		if (!e.ccBits) throw new Error("Invalid mode: " + e);
		if (!C.isValid(n)) throw new Error("Invalid version: " + n);
		return n >= 1 && n < 10 ? e.ccBits[0] : n < 27 ? e.ccBits[1] : e.ccBits[2];
	}, f.getBestModeForData = function(e) {
		return A.testNumeric(e) ? f.NUMERIC : A.testAlphanumeric(e) ? f.ALPHANUMERIC : A.testKanji(e) ? f.KANJI : f.BYTE;
	}, f.toString = function(e) {
		if (e && e.id) return e.id;
		throw new Error("Invalid mode");
	}, f.isValid = function(e) {
		return e && e.bit && e.ccBits;
	};
	function t(a) {
		if (typeof a != "string") throw new Error("Param is not a string");
		switch (a.toLowerCase()) {
			case "numeric": return f.NUMERIC;
			case "alphanumeric": return f.ALPHANUMERIC;
			case "kanji": return f.KANJI;
			case "byte": return f.BYTE;
			default: throw new Error("Unknown mode: " + a);
		}
	}
	f.from = function(e, n) {
		if (f.isValid(e)) return e;
		try {
			return t(e);
		} catch {
			return n;
		}
	};
})), Se = ot(((f) => {
	const C = Ct(), A = re(), t = jt(), a = Et(), e = ne(), n = 7973, s = C.getBCHDigit(n);
	function r(p, g, l) {
		for (let _ = 1; _ <= 40; _++) if (g <= f.getCapacity(_, l, p)) return _;
	}
	function u(p, g) {
		return a.getCharCountIndicator(p, g) + 4;
	}
	function m(p, g) {
		let l = 0;
		return p.forEach(function(_) {
			const h = u(_.mode, g);
			l += h + _.getBitsLength();
		}), l;
	}
	function v(p, g) {
		for (let l = 1; l <= 40; l++) if (m(p, l) <= f.getCapacity(l, g, a.MIXED)) return l;
	}
	f.from = function(g, l) {
		return e.isValid(g) ? parseInt(g, 10) : l;
	}, f.getCapacity = function(g, l, _) {
		if (!e.isValid(g)) throw new Error("Invalid QR Code version");
		typeof _ > "u" && (_ = a.BYTE);
		const h = (C.getSymbolTotalCodewords(g) - A.getTotalCodewordsCount(g, l)) * 8;
		if (_ === a.MIXED) return h;
		const d = h - u(_, g);
		switch (_) {
			case a.NUMERIC: return Math.floor(d / 10 * 3);
			case a.ALPHANUMERIC: return Math.floor(d / 11 * 2);
			case a.KANJI: return Math.floor(d / 13);
			case a.BYTE:
			default: return Math.floor(d / 8);
		}
	}, f.getBestVersionForData = function(g, l) {
		let _;
		const h = t.from(l, t.M);
		if (Array.isArray(g)) {
			if (g.length > 1) return v(g, h);
			if (g.length === 0) return 1;
			_ = g[0];
		} else _ = g;
		return r(_.mode, _.getLength(), h);
	}, f.getEncodedBits = function(g) {
		if (!e.isValid(g) || g < 7) throw new Error("Invalid QR Code version");
		let l = g << 12;
		for (; C.getBCHDigit(l) - s >= 0;) l ^= n << C.getBCHDigit(l) - s;
		return g << 12 | l;
	};
})), Ae = ot(((f) => {
	const C = Ct(), A = 1335, t = 21522, a = C.getBCHDigit(A);
	f.getEncodedBits = function(n, s) {
		const r = n.bit << 3 | s;
		let u = r << 10;
		for (; C.getBCHDigit(u) - a >= 0;) u ^= A << C.getBCHDigit(u) - a;
		return (r << 10 | u) ^ t;
	};
})), Ie = ot(((f, C) => {
	const A = Et();
	function t(a) {
		this.mode = A.NUMERIC, this.data = a.toString();
	}
	t.getBitsLength = function(e) {
		return 10 * Math.floor(e / 3) + (e % 3 ? e % 3 * 3 + 1 : 0);
	}, t.prototype.getLength = function() {
		return this.data.length;
	}, t.prototype.getBitsLength = function() {
		return t.getBitsLength(this.data.length);
	}, t.prototype.write = function(e) {
		let n, s, r;
		for (n = 0; n + 3 <= this.data.length; n += 3) s = this.data.substr(n, 3), r = parseInt(s, 10), e.put(r, 10);
		const u = this.data.length - n;
		u > 0 && (s = this.data.substr(n), r = parseInt(s, 10), e.put(r, u * 3 + 1));
	}, C.exports = t;
})), Be = ot(((f, C) => {
	const A = Et(), t = [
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
	function a(e) {
		this.mode = A.ALPHANUMERIC, this.data = e;
	}
	a.getBitsLength = function(n) {
		return 11 * Math.floor(n / 2) + 6 * (n % 2);
	}, a.prototype.getLength = function() {
		return this.data.length;
	}, a.prototype.getBitsLength = function() {
		return a.getBitsLength(this.data.length);
	}, a.prototype.write = function(n) {
		let s = 0;
		for (; s + 2 <= this.data.length; s += 2) {
			let r = t.indexOf(this.data[s]) * 45;
			r += t.indexOf(this.data[s + 1]), n.put(r, 11);
		}
		this.data.length % 2 && n.put(t.indexOf(this.data[s]), 6);
	}, C.exports = a;
})), xe = ot(((f, C) => {
	const A = Et();
	function t(a) {
		this.mode = A.BYTE, typeof a == "string" ? this.data = new TextEncoder().encode(a) : this.data = new Uint8Array(a);
	}
	t.getBitsLength = function(e) {
		return e * 8;
	}, t.prototype.getLength = function() {
		return this.data.length;
	}, t.prototype.getBitsLength = function() {
		return t.getBitsLength(this.data.length);
	}, t.prototype.write = function(a) {
		for (let e = 0, n = this.data.length; e < n; e++) a.put(this.data[e], 8);
	}, C.exports = t;
})), ze = ot(((f, C) => {
	const A = Et(), t = Ct();
	function a(e) {
		this.mode = A.KANJI, this.data = e;
	}
	a.getBitsLength = function(n) {
		return n * 13;
	}, a.prototype.getLength = function() {
		return this.data.length;
	}, a.prototype.getBitsLength = function() {
		return a.getBitsLength(this.data.length);
	}, a.prototype.write = function(e) {
		let n = 0;
		for (; n < this.data.length; n++) {
			let s = t.toSJIS(this.data[n]);
			if (s >= 33088 && s <= 40956) s -= 33088;
			else if (s >= 57408 && s <= 60351) s -= 49472;
			else throw new Error("Invalid SJIS character: " + this.data[n] + `
Make sure your charset is UTF-8`);
			s = (s >>> 8 & 255) * 192 + (s & 255), e.put(s, 13);
		}
	}, C.exports = a;
})), Te = ot(((f, C) => {
	var A = {
		single_source_shortest_paths: function(t, a, e) {
			var n = {}, s = {};
			s[a] = 0;
			var r = A.PriorityQueue.make();
			r.push(a, 0);
			for (var u, m, v, p, g, l, _, h, d; !r.empty();) {
				u = r.pop(), m = u.value, p = u.cost, g = t[m] || {};
				for (v in g) g.hasOwnProperty(v) && (l = g[v], _ = p + l, h = s[v], d = typeof s[v] > "u", (d || h > _) && (s[v] = _, r.push(v, _), n[v] = m));
			}
			if (typeof e < "u" && typeof s[e] > "u") {
				var c = [
					"Could not find a path from ",
					a,
					" to ",
					e,
					"."
				].join("");
				throw new Error(c);
			}
			return n;
		},
		extract_shortest_path_from_predecessor_list: function(t, a) {
			for (var e = [], n = a; n;) e.push(n), t[n], n = t[n];
			return e.reverse(), e;
		},
		find_path: function(t, a, e) {
			var n = A.single_source_shortest_paths(t, a, e);
			return A.extract_shortest_path_from_predecessor_list(n, e);
		},
		PriorityQueue: {
			make: function(t) {
				var a = A.PriorityQueue, e = {}, n;
				t = t || {};
				for (n in a) a.hasOwnProperty(n) && (e[n] = a[n]);
				return e.queue = [], e.sorter = t.sorter || a.default_sorter, e;
			},
			default_sorter: function(t, a) {
				return t.cost - a.cost;
			},
			push: function(t, a) {
				var e = {
					value: t,
					cost: a
				};
				this.queue.push(e), this.queue.sort(this.sorter);
			},
			pop: function() {
				return this.queue.shift();
			},
			empty: function() {
				return this.queue.length === 0;
			}
		}
	};
	typeof C < "u" && (C.exports = A);
})), Re = ot(((f) => {
	const C = Et(), A = Ie(), t = Be(), a = xe(), e = ze(), n = ie(), s = Ct(), r = Te();
	function u(d) {
		return unescape(encodeURIComponent(d)).length;
	}
	function m(d, c, y) {
		const S = [];
		let E;
		for (; (E = d.exec(y)) !== null;) S.push({
			data: E[0],
			index: E.index,
			mode: c,
			length: E[0].length
		});
		return S;
	}
	function v(d) {
		const c = m(n.NUMERIC, C.NUMERIC, d), y = m(n.ALPHANUMERIC, C.ALPHANUMERIC, d);
		let S, E;
		return s.isKanjiModeEnabled() ? (S = m(n.BYTE, C.BYTE, d), E = m(n.KANJI, C.KANJI, d)) : (S = m(n.BYTE_KANJI, C.BYTE, d), E = []), c.concat(y, S, E).sort(function(x, z) {
			return x.index - z.index;
		}).map(function(x) {
			return {
				data: x.data,
				mode: x.mode,
				length: x.length
			};
		});
	}
	function p(d, c) {
		switch (c) {
			case C.NUMERIC: return A.getBitsLength(d);
			case C.ALPHANUMERIC: return t.getBitsLength(d);
			case C.KANJI: return e.getBitsLength(d);
			case C.BYTE: return a.getBitsLength(d);
		}
	}
	function g(d) {
		return d.reduce(function(c, y) {
			const S = c.length - 1 >= 0 ? c[c.length - 1] : null;
			return S && S.mode === y.mode ? (c[c.length - 1].data += y.data, c) : (c.push(y), c);
		}, []);
	}
	function l(d) {
		const c = [];
		for (let y = 0; y < d.length; y++) {
			const S = d[y];
			switch (S.mode) {
				case C.NUMERIC:
					c.push([
						S,
						{
							data: S.data,
							mode: C.ALPHANUMERIC,
							length: S.length
						},
						{
							data: S.data,
							mode: C.BYTE,
							length: S.length
						}
					]);
					break;
				case C.ALPHANUMERIC:
					c.push([S, {
						data: S.data,
						mode: C.BYTE,
						length: S.length
					}]);
					break;
				case C.KANJI:
					c.push([S, {
						data: S.data,
						mode: C.BYTE,
						length: u(S.data)
					}]);
					break;
				case C.BYTE: c.push([{
					data: S.data,
					mode: C.BYTE,
					length: u(S.data)
				}]);
			}
		}
		return c;
	}
	function _(d, c) {
		const y = {}, S = { start: {} };
		let E = ["start"];
		for (let x = 0; x < d.length; x++) {
			const z = d[x], M = [];
			for (let F = 0; F < z.length; F++) {
				const I = z[F], Z = "" + x + F;
				M.push(Z), y[Z] = {
					node: I,
					lastCount: 0
				}, S[Z] = {};
				for (let j = 0; j < E.length; j++) {
					const b = E[j];
					y[b] && y[b].node.mode === I.mode ? (S[b][Z] = p(y[b].lastCount + I.length, I.mode) - p(y[b].lastCount, I.mode), y[b].lastCount += I.length) : (y[b] && (y[b].lastCount = I.length), S[b][Z] = p(I.length, I.mode) + 4 + C.getCharCountIndicator(I.mode, c));
				}
			}
			E = M;
		}
		for (let x = 0; x < E.length; x++) S[E[x]].end = 0;
		return {
			map: S,
			table: y
		};
	}
	function h(d, c) {
		let y;
		const S = C.getBestModeForData(d);
		if (y = C.from(c, S), y !== C.BYTE && y.bit < S.bit) throw new Error("\"" + d + "\" cannot be encoded with mode " + C.toString(y) + `.
 Suggested mode is: ` + C.toString(S));
		switch (y === C.KANJI && !s.isKanjiModeEnabled() && (y = C.BYTE), y) {
			case C.NUMERIC: return new A(d);
			case C.ALPHANUMERIC: return new t(d);
			case C.KANJI: return new e(d);
			case C.BYTE: return new a(d);
		}
	}
	f.fromArray = function(c) {
		return c.reduce(function(y, S) {
			return typeof S == "string" ? y.push(h(S, null)) : S.data && y.push(h(S.data, S.mode)), y;
		}, []);
	}, f.fromString = function(c, y) {
		const S = _(l(v(c, s.isKanjiModeEnabled())), y), E = r.find_path(S.map, "start", "end"), x = [];
		for (let z = 1; z < E.length - 1; z++) x.push(S.table[E[z]].node);
		return f.fromArray(g(x));
	}, f.rawSplit = function(c) {
		return f.fromArray(v(c, s.isKanjiModeEnabled()));
	};
})), Me = ot(((f) => {
	const C = Ct(), A = jt(), t = _e(), a = we(), e = ye(), n = be(), s = ve(), r = re(), u = Ee(), m = Se(), v = Ae(), p = Et(), g = Re();
	function l(z, M) {
		const F = z.size, I = n.getPositions(M);
		for (let Z = 0; Z < I.length; Z++) {
			const j = I[Z][0], b = I[Z][1];
			for (let T = -1; T <= 7; T++) if (!(j + T <= -1 || F <= j + T)) for (let o = -1; o <= 7; o++) b + o <= -1 || F <= b + o || (T >= 0 && T <= 6 && (o === 0 || o === 6) || o >= 0 && o <= 6 && (T === 0 || T === 6) || T >= 2 && T <= 4 && o >= 2 && o <= 4 ? z.set(j + T, b + o, !0, !0) : z.set(j + T, b + o, !1, !0));
		}
	}
	function _(z) {
		const M = z.size;
		for (let F = 8; F < M - 8; F++) {
			const I = F % 2 === 0;
			z.set(F, 6, I, !0), z.set(6, F, I, !0);
		}
	}
	function h(z, M) {
		const F = e.getPositions(M);
		for (let I = 0; I < F.length; I++) {
			const Z = F[I][0], j = F[I][1];
			for (let b = -2; b <= 2; b++) for (let T = -2; T <= 2; T++) b === -2 || b === 2 || T === -2 || T === 2 || b === 0 && T === 0 ? z.set(Z + b, j + T, !0, !0) : z.set(Z + b, j + T, !1, !0);
		}
	}
	function d(z, M) {
		const F = z.size, I = m.getEncodedBits(M);
		let Z, j, b;
		for (let T = 0; T < 18; T++) Z = Math.floor(T / 3), j = T % 3 + F - 8 - 3, b = (I >> T & 1) === 1, z.set(Z, j, b, !0), z.set(j, Z, b, !0);
	}
	function c(z, M, F) {
		const I = z.size, Z = v.getEncodedBits(M, F);
		let j, b;
		for (j = 0; j < 15; j++) b = (Z >> j & 1) === 1, j < 6 ? z.set(j, 8, b, !0) : j < 8 ? z.set(j + 1, 8, b, !0) : z.set(I - 15 + j, 8, b, !0), j < 8 ? z.set(8, I - j - 1, b, !0) : j < 9 ? z.set(8, 15 - j - 1 + 1, b, !0) : z.set(8, 15 - j - 1, b, !0);
		z.set(I - 8, 8, 1, !0);
	}
	function y(z, M) {
		const F = z.size;
		let I = -1, Z = F - 1, j = 7, b = 0;
		for (let T = F - 1; T > 0; T -= 2) for (T === 6 && T--;;) {
			for (let o = 0; o < 2; o++) if (!z.isReserved(Z, T - o)) {
				let D = !1;
				b < M.length && (D = (M[b] >>> j & 1) === 1), z.set(Z, T - o, D), j--, j === -1 && (b++, j = 7);
			}
			if (Z += I, Z < 0 || F <= Z) {
				Z -= I, I = -I;
				break;
			}
		}
	}
	function S(z, M, F) {
		const I = new t();
		F.forEach(function(b) {
			I.put(b.mode.bit, 4), I.put(b.getLength(), p.getCharCountIndicator(b.mode, z)), b.write(I);
		});
		const Z = (C.getSymbolTotalCodewords(z) - r.getTotalCodewordsCount(z, M)) * 8;
		for (I.getLengthInBits() + 4 <= Z && I.put(0, 4); I.getLengthInBits() % 8 !== 0;) I.putBit(0);
		const j = (Z - I.getLengthInBits()) / 8;
		for (let b = 0; b < j; b++) I.put(b % 2 ? 17 : 236, 8);
		return E(I, z, M);
	}
	function E(z, M, F) {
		const I = C.getSymbolTotalCodewords(M), Z = I - r.getTotalCodewordsCount(M, F), j = r.getBlocksCount(M, F), b = j - I % j, T = Math.floor(I / j), o = Math.floor(Z / j), D = o + 1, tt = T - o, H = new u(tt);
		let et = 0;
		const q = new Array(j), Q = new Array(j);
		let O = 0;
		const N = new Uint8Array(z.buffer);
		for (let ut = 0; ut < j; ut++) {
			const rt = ut < b ? o : D;
			q[ut] = N.slice(et, et + rt), Q[ut] = H.encode(q[ut]), et += rt, O = Math.max(O, rt);
		}
		const $ = new Uint8Array(I);
		let V = 0, K, it;
		for (K = 0; K < O; K++) for (it = 0; it < j; it++) K < q[it].length && ($[V++] = q[it][K]);
		for (K = 0; K < tt; K++) for (it = 0; it < j; it++) $[V++] = Q[it][K];
		return $;
	}
	function x(z, M, F, I) {
		let Z;
		if (Array.isArray(z)) Z = g.fromArray(z);
		else if (typeof z == "string") {
			let D = M;
			if (!D) {
				const tt = g.rawSplit(z);
				D = m.getBestVersionForData(tt, F);
			}
			Z = g.fromString(z, D || 40);
		} else throw new Error("Invalid data");
		const j = m.getBestVersionForData(Z, F);
		if (!j) throw new Error("The amount of data is too big to be stored in a QR Code");
		if (!M) M = j;
		else if (M < j) throw new Error(`
The chosen QR Code version cannot contain this amount of data.
Minimum version required to store current data is: ` + j + `.
`);
		const b = S(M, F, Z), T = C.getSymbolSize(M), o = new a(T);
		return l(o, M), _(o), h(o, M), c(o, F, 0), M >= 7 && d(o, M), y(o, b), isNaN(I) && (I = s.getBestMask(o, c.bind(null, o, F))), s.applyMask(I, o), c(o, F, I), {
			modules: o,
			version: M,
			errorCorrectionLevel: F,
			maskPattern: I,
			segments: Z
		};
	}
	f.create = function(M, F) {
		if (typeof M > "u" || M === "") throw new Error("No input text");
		let I = A.M, Z, j;
		return typeof F < "u" && (I = A.from(F.errorCorrectionLevel, A.M), Z = m.from(F.version), j = s.from(F.maskPattern), F.toSJISFunc && C.setToSJISFunction(F.toSJISFunc)), x(M, Z, I, j);
	};
})), se = ot(((f) => {
	function C(A) {
		if (typeof A == "number" && (A = A.toString()), typeof A != "string") throw new Error("Color should be defined as hex string");
		let t = A.slice().replace("#", "").split("");
		if (t.length < 3 || t.length === 5 || t.length > 8) throw new Error("Invalid hex color: " + A);
		(t.length === 3 || t.length === 4) && (t = Array.prototype.concat.apply([], t.map(function(e) {
			return [e, e];
		}))), t.length === 6 && t.push("F", "F");
		const a = parseInt(t.join(""), 16);
		return {
			r: a >> 24 & 255,
			g: a >> 16 & 255,
			b: a >> 8 & 255,
			a: a & 255,
			hex: "#" + t.slice(0, 6).join("")
		};
	}
	f.getOptions = function(t) {
		t || (t = {}), t.color || (t.color = {});
		const a = typeof t.margin > "u" || t.margin === null || t.margin < 0 ? 4 : t.margin, e = t.width && t.width >= 21 ? t.width : void 0, n = t.scale || 4;
		return {
			width: e,
			scale: e ? 4 : n,
			margin: a,
			color: {
				dark: C(t.color.dark || "#000000ff"),
				light: C(t.color.light || "#ffffffff")
			},
			type: t.type,
			rendererOpts: t.rendererOpts || {}
		};
	}, f.getScale = function(t, a) {
		return a.width && a.width >= t + a.margin * 2 ? a.width / (t + a.margin * 2) : a.scale;
	}, f.getImageWidth = function(t, a) {
		const e = f.getScale(t, a);
		return Math.floor((t + a.margin * 2) * e);
	}, f.qrToImageData = function(t, a, e) {
		const n = a.modules.size, s = a.modules.data, r = f.getScale(n, e), u = Math.floor((n + e.margin * 2) * r), m = e.margin * r, v = [e.color.light, e.color.dark];
		for (let p = 0; p < u; p++) for (let g = 0; g < u; g++) {
			let l = (p * u + g) * 4, _ = e.color.light;
			if (p >= m && g >= m && p < u - m && g < u - m) {
				const h = Math.floor((p - m) / r), d = Math.floor((g - m) / r);
				_ = v[s[h * n + d] ? 1 : 0];
			}
			t[l++] = _.r, t[l++] = _.g, t[l++] = _.b, t[l] = _.a;
		}
	};
})), Ne = ot(((f) => {
	const C = se();
	function A(a, e, n) {
		a.clearRect(0, 0, e.width, e.height), e.style || (e.style = {}), e.height = n, e.width = n, e.style.height = n + "px", e.style.width = n + "px";
	}
	function t() {
		try {
			return document.createElement("canvas");
		} catch {
			throw new Error("You need to specify a canvas element");
		}
	}
	f.render = function(e, n, s) {
		let r = s, u = n;
		typeof r > "u" && (!n || !n.getContext) && (r = n, n = void 0), n || (u = t()), r = C.getOptions(r);
		const m = C.getImageWidth(e.modules.size, r), v = u.getContext("2d"), p = v.createImageData(m, m);
		return C.qrToImageData(p.data, e, r), A(v, u, m), v.putImageData(p, 0, 0), u;
	}, f.renderToDataURL = function(e, n, s) {
		let r = s;
		typeof r > "u" && (!n || !n.getContext) && (r = n, n = void 0), r || (r = {});
		const u = f.render(e, n, r), m = r.type || "image/png", v = r.rendererOpts || {};
		return u.toDataURL(m, v.quality);
	};
})), Oe = ot(((f) => {
	const C = se();
	function A(e, n) {
		const s = e.a / 255, r = n + "=\"" + e.hex + "\"";
		return s < 1 ? r + " " + n + "-opacity=\"" + s.toFixed(2).slice(1) + "\"" : r;
	}
	function t(e, n, s) {
		let r = e + n;
		return typeof s < "u" && (r += " " + s), r;
	}
	function a(e, n, s) {
		let r = "", u = 0, m = !1, v = 0;
		for (let p = 0; p < e.length; p++) {
			const g = Math.floor(p % n), l = Math.floor(p / n);
			!g && !m && (m = !0), e[p] ? (v++, p > 0 && g > 0 && e[p - 1] || (r += m ? t("M", g + s, .5 + l + s) : t("m", u, 0), u = 0, m = !1), g + 1 < n && e[p + 1] || (r += t("h", v), v = 0)) : u++;
		}
		return r;
	}
	f.render = function(n, s, r) {
		const u = C.getOptions(s), m = n.modules.size, v = n.modules.data, p = m + u.margin * 2, g = u.color.light.a ? "<path " + A(u.color.light, "fill") + " d=\"M0 0h" + p + "v" + p + "H0z\"/>" : "", l = "<path " + A(u.color.dark, "stroke") + " d=\"" + a(v, m, u.margin) + "\"/>", _ = "viewBox=\"0 0 " + p + " " + p + "\"", h = "<svg xmlns=\"http://www.w3.org/2000/svg\" " + (u.width ? "width=\"" + u.width + "\" height=\"" + u.width + "\" " : "") + _ + " shape-rendering=\"crispEdges\">" + g + l + `</svg>
`;
		return typeof r == "function" && r(null, h), h;
	};
})), Pe = ot(((f) => {
	const C = ge(), A = Me(), t = Ne(), a = Oe();
	function e(n, s, r, u, m) {
		const v = [].slice.call(arguments, 1), p = v.length, g = typeof v[p - 1] == "function";
		if (!g && !C()) throw new Error("Callback required as last argument");
		if (g) {
			if (p < 2) throw new Error("Too few arguments provided");
			p === 2 ? (m = r, r = s, s = u = void 0) : p === 3 && (s.getContext && typeof m > "u" ? (m = u, u = void 0) : (m = u, u = r, r = s, s = void 0));
		} else {
			if (p < 1) throw new Error("Too few arguments provided");
			return p === 1 ? (r = s, s = u = void 0) : p === 2 && !s.getContext && (u = r, r = s, s = void 0), new Promise(function(l, _) {
				try {
					l(n(A.create(r, u), s, u));
				} catch (h) {
					_(h);
				}
			});
		}
		try {
			const l = A.create(r, u);
			m(null, n(l, s, u));
		} catch (l) {
			m(l);
		}
	}
	f.create = A.create, f.toCanvas = e.bind(null, t.render), f.toDataURL = e.bind(null, t.renderToDataURL), f.toString = e.bind(null, function(n, s, r) {
		return a.render(n, r);
	});
})), Fe = ee(me(), 1), De = ee(Pe(), 1);
const Le = {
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
}, Ht = {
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
}, kt = [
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
kt[0].family, kt[1].family, kt[2].family, kt[3].family, kt[4].family;
function Ue(f, C) {
	const A = kt.find((e) => e.value === f.fontStyle) ?? kt[0], t = A.family, a = A.value === "default" && f.fontWeight || A.weight;
	return {
		fontFamily: t,
		fontWeight: a,
		fontString: `${a} ${C}px ${t}`
	};
}
function qt(f) {
	return Number.isFinite(f) ? Math.min(1, Math.max(.05, Math.round(f * 100) / 100)) : Le.opacity;
}
function je(f) {
	switch (f) {
		case "png": return "image/png";
		case "webp": return "image/webp";
		case "jpg": return "image/jpeg";
	}
}
function We(f) {
	return f === "png" || f === "webp";
}
function Dt(f, C, A) {
	const t = Math.abs(A) * Math.PI / 180, a = Math.abs(Math.cos(t)), e = Math.abs(Math.sin(t));
	return {
		width: f * a + C * e,
		height: f * e + C * a
	};
}
function Lt(f, C, A, t, a, e) {
	const n = A / 2, s = t / 2, r = Math.max(0, f / 2 - n), u = Math.max(0, C / 2 - s), m = Math.min(e, r), v = Math.min(e, u);
	let p = f / 2;
	a.endsWith("left") ? p = n + m : a.endsWith("right") && (p = f - n - m);
	let g = C / 2;
	return a.startsWith("top") ? g = s + v : a.startsWith("bottom") && (g = C - s - v), {
		x: Math.round(p),
		y: Math.round(g)
	};
}
function Ze(f, C) {
	const A = Math.max(f, C);
	return !Number.isFinite(A) || A <= 0 ? 1 : Math.min(4, Math.max(.12, A / 1024));
}
function Ut(f, C, A, t, a) {
	const e = Math.max(48, A + a), n = Math.max(36, t + a * .85), s = Math.ceil(Math.hypot(f, C)) / 2 + Math.max(e, n), r = [];
	let u = 0;
	for (let m = -s; m <= s; m += n) {
		const v = u % 2 === 1 ? e / 2 : 0;
		for (let p = -s; p += e, p <= s;) r.push({
			x: Math.round(p + v),
			y: Math.round(m)
		});
		u += 1;
	}
	return r;
}
function He(f, C) {
	return `${(f.replace(/\.[^/.]+$/, "").trim() || "photo").replace(/[\\/:*?"<>|]/g, "").replace(/\s+/g, "-").slice(0, 36) || "photo"}-watermarked.${C}`;
}
function Kt(f, C) {
	const A = f.replace("#", "").trim();
	return /^[0-9a-fA-F]{6}$/.test(A) ? `rgba(${parseInt(A.slice(0, 2), 16)}, ${parseInt(A.slice(2, 4), 16)}, ${parseInt(A.slice(4, 6), 16)}, ${qt(C)})` : `rgba(15, 23, 42, ${qt(C)})`;
}
function qe(f) {
	return Number.isFinite(f) ? Math.min(1200, Math.max(24, Math.round(f))) : 160;
}
function Yt(f) {
	return Number.isFinite(f) ? Math.min(4096, Math.max(64, Math.round(f))) : 1024;
}
function Ke(f) {
	return f.type === "text" ? f.text.trim().length > 0 : f.type === "image" ? f.imageDataUrl.length > 0 : f.content.trim().length > 0;
}
function Ye(f, C) {
	return f.canvasPreset === "auto" ? C : f.canvasPreset === "custom" ? {
		width: Yt(f.customWidth),
		height: Yt(f.customHeight)
	} : {
		width: Ht[f.canvasPreset].width,
		height: Ht[f.canvasPreset].height
	};
}
function Ge(f) {
	const C = qe(f.size), A = Math.max(1, f.naturalHeight) / Math.max(1, f.naturalWidth);
	return {
		width: C,
		height: Math.max(12, Math.round(C * A))
	};
}
const Ve = /* @__PURE__ */ new Set();
async function Je(f, C) {
	const A = C ?? (typeof document < "u" ? document.fonts : void 0);
	if (typeof FontFace > "u" || !A) return;
	const t = /* @__PURE__ */ new Set();
	A.forEach((e) => {
		t.add(e.family.replace(/["']/g, ""));
	});
	const a = f.filter((e) => e.dataUrl && !t.has(e.familyName));
	if (a.length !== 0) {
		await Promise.all(a.map(async (e) => {
			if (e.dataUrl) try {
				const n = new FontFace(e.familyName, `url(${e.dataUrl})`);
				await n.load(), A.add(n), C || Ve.add(e.id);
			} catch {}
		}));
		try {
			await A.ready;
		} catch {}
	}
}
function $e(f, C, A = []) {
	if (f.fontStyle === "custom" && f.customFontId) {
		const a = A.find((e) => e.id === f.customFontId);
		if (a) {
			const e = `"${a.familyName}", "Plus Jakarta Sans", "Noto Sans TC", sans-serif`, n = f.fontWeight || "500";
			return {
				fontFamily: e,
				fontWeight: n,
				fontString: `${n} ${C}px ${e}`
			};
		}
	}
	return Ue({
		fontStyle: f.fontStyle === "custom" ? "default" : f.fontStyle,
		fontWeight: f.fontWeight
	}, C);
}
const Xe = 128, Qe = 256, bt = /* @__PURE__ */ new Map(), vt = /* @__PURE__ */ new Map();
function tr(f) {
	const C = f.trim() || "https://clearmark.app", A = bt.get(C);
	if (A) return bt.delete(C), bt.set(C, A), A;
	try {
		const t = De.create(C, { errorCorrectionLevel: "M" }), a = {
			size: t.modules.size,
			data: new Uint8Array(t.modules.data)
		};
		if (bt.size >= Xe) {
			const e = bt.keys().next().value;
			e !== void 0 && bt.delete(e);
		}
		return bt.set(C, a), a;
	} catch {
		return null;
	}
}
function oe(f, C, A) {
	if (!C) return 0;
	if (A === 0) return f.measureText(C).width;
	const t = [...C];
	let a = 0;
	for (let e = 0; e < t.length; e += 1) a += f.measureText(t[e]).width, e < t.length - 1 && (a += A);
	return Math.max(0, a);
}
function er(f, C, A, t, a) {
	const e = `${t}|${a}|${C.join(`
`)}`, n = vt.get(e);
	if (n) return vt.delete(e), vt.set(e, n), n;
	f.save(), f.font = t;
	const s = Math.round(A * 1.28);
	let r = 0;
	for (const m of C) {
		const v = oe(f, m || " ", a);
		v > r && (r = v);
	}
	f.restore();
	const u = {
		width: Math.max(24, Math.ceil(r)),
		height: Math.max(A, Math.ceil(C.length * s)),
		lineHeight: s
	};
	if (vt.size >= Qe) {
		const m = vt.keys().next().value;
		m !== void 0 && vt.delete(m);
	}
	return vt.set(e, u), u;
}
function Gt(f, C, A, t, a, e) {
	if (a === 0) {
		e === "stroke" ? f.strokeText(C, A, t) : f.fillText(C, A, t);
		return;
	}
	const n = [...C];
	if (n.length === 0) return;
	let s = A - oe(f, C, a) / 2;
	f.save(), f.textAlign = "left";
	for (let r = 0; r < n.length; r += 1) {
		const u = n[r];
		e === "stroke" ? f.strokeText(u, s, t) : f.fillText(u, s, t), s += f.measureText(u).width + a;
	}
	f.restore();
}
function Vt(f, C, A, t, a, e, n, s, r, u, m) {
	const v = t - (C.length - 1) * a / 2;
	for (let p = 0; p < C.length; p += 1) {
		const g = v + p * a;
		s ? (f.shadowColor = r, f.shadowBlur = u, f.shadowOffsetX = 0, f.shadowOffsetY = m) : (f.shadowColor = "transparent", f.shadowBlur = 0, f.shadowOffsetY = 0), n && (Gt(f, C[p], A, g, e, "stroke"), s && (f.shadowColor = "transparent", f.shadowBlur = 0, f.shadowOffsetY = 0)), Gt(f, C[p], A, g, e, "fill");
	}
}
function Jt(f, C, A, t, a) {
	const e = tr(C.content);
	if (!e) return;
	const n = e.size, s = Math.max(0, Math.min(4, Math.round(C.quietZone))), r = a / (n + s * 2), u = a / 2, m = A - u, v = t - u;
	f.save(), f.globalAlpha = C.opacity, C.backgroundColor && C.backgroundColor !== "transparent" && (f.fillStyle = C.backgroundColor, f.fillRect(m, v, a, a)), f.fillStyle = C.foregroundColor || "#0F172A";
	const p = r + .35, { data: g } = e;
	for (let l = 0; l < n; l += 1) {
		const _ = v + (l + s) * r, h = l * n;
		for (let d = 0; d < n; d += 1) if (g[h + d]) {
			const c = m + (d + s) * r;
			f.fillRect(c, _, p, p);
		}
	}
	f.restore();
}
function $t(f, C, A, t, a, e, n) {
	f.save(), f.globalAlpha = A.opacity, f.drawImage(C, t - e / 2, a - n / 2, e, n), f.restore();
}
function rr(f, C) {
	const A = C?.get(f.id);
	return A ? {
		...f,
		...A
	} : f;
}
function nr(f, C, A, t, a, e, n = 1) {
	if (!t.visible || !Ke(t)) return null;
	const s = t.margin * n, r = t.spacing * n, u = t.angle * Math.PI / 180;
	if (t.type === "text") {
		const p = Math.max(8, t.fontSize * n), g = t.letterSpacing * n, l = t.strokeWidth * n, { fontString: _ } = $e(t, p, a), h = t.text.split(`
`), d = er(f, h, p, _, g);
		f.save(), f.font = _, f.fillStyle = Kt(t.color, t.opacity), f.textAlign = "center", f.textBaseline = "middle";
		const c = l > 0;
		c && (f.lineJoin = "round", f.miterLimit = 2, f.lineWidth = l * 2, f.strokeStyle = Kt(t.strokeColor, t.opacity));
		const y = `rgba(0, 0, 0, ${Math.min(.65, .38 * t.opacity)})`, S = Math.max(4, p * .14), E = Math.max(2, p * .05);
		if (t.mode === "single") {
			const z = Dt(d.width, d.height, t.angle), M = t.isFreePosition ? {
				x: Math.round(t.xNorm * C),
				y: Math.round(t.yNorm * A)
			} : Lt(C, A, z.width, z.height, t.position, s);
			return f.translate(M.x, M.y), f.rotate(u), Vt(f, h, 0, 0, d.lineHeight, g, c, t.shadowEnabled, y, S, E), f.restore(), {
				layerId: t.id,
				centerX: M.x,
				centerY: M.y,
				width: d.width,
				height: d.height,
				angle: t.angle
			};
		}
		f.translate(C / 2, A / 2), f.rotate(u);
		const x = Ut(C, A, d.width, d.height, r);
		for (const z of x) Vt(f, h, z.x, z.y, d.lineHeight, g, c, t.shadowEnabled, y, S, E);
		return f.restore(), null;
	}
	if (t.type === "image") {
		const p = e.get(t.imageDataUrl);
		if (!p) return null;
		const g = Ge(t), l = Math.max(12, g.width * n), _ = Math.max(12, g.height * n);
		if (f.save(), t.mode === "single") {
			const d = Dt(l, _, t.angle), c = t.isFreePosition ? {
				x: Math.round(t.xNorm * C),
				y: Math.round(t.yNorm * A)
			} : Lt(C, A, d.width, d.height, t.position, s);
			return f.translate(c.x, c.y), f.rotate(u), $t(f, p, t, 0, 0, l, _), f.restore(), {
				layerId: t.id,
				centerX: c.x,
				centerY: c.y,
				width: l,
				height: _,
				angle: t.angle
			};
		}
		f.translate(C / 2, A / 2), f.rotate(u);
		const h = Ut(C, A, l, _, r);
		for (const d of h) $t(f, p, t, d.x, d.y, l, _);
		return f.restore(), null;
	}
	const m = Math.max(24, t.size * n);
	if (f.save(), t.mode === "single") {
		const p = Dt(m, m, t.angle), g = t.isFreePosition ? {
			x: Math.round(t.xNorm * C),
			y: Math.round(t.yNorm * A)
		} : Lt(C, A, p.width, p.height, t.position, s);
		return f.translate(g.x, g.y), f.rotate(u), Jt(f, t, 0, 0, m), f.restore(), {
			layerId: t.id,
			centerX: g.x,
			centerY: g.y,
			width: m,
			height: m,
			angle: t.angle
		};
	}
	f.translate(C / 2, A / 2), f.rotate(u);
	const v = Ut(C, A, m, m, r);
	for (const p of v) Jt(f, t, p.x, p.y, m);
	return f.restore(), null;
}
function ir(f, C, A, t) {
	const a = Math.max(1, f), e = Math.max(1, C), n = A.canvasPreset === "custom" ? Ye(A, {
		width: a,
		height: e
	}) : {
		width: a,
		height: e
	};
	let s = n.width, r = n.height;
	if (t?.minPreviewDimension) {
		const v = Math.max(s, r);
		if (v > 0 && v < t.minPreviewDimension) {
			const p = t.minPreviewDimension / v;
			s = Math.max(1, Math.round(s * p)), r = Math.max(1, Math.round(r * p));
		}
	}
	if (t?.maxPreviewDimension) {
		const v = Math.max(s, r);
		if (v > t.maxPreviewDimension) {
			const p = t.maxPreviewDimension / v;
			s = Math.max(1, Math.round(s * p)), r = Math.max(1, Math.round(r * p));
		}
	}
	const u = Ze(n.width, n.height), m = s / n.width;
	return {
		targetWidth: n.width,
		targetHeight: n.height,
		drawWidth: s,
		drawHeight: r,
		scaleFactor: u * m
	};
}
function sr(f, C, A, t, a, e, n, s, r, u) {
	f.save(), f.setTransform(1, 0, 0, 1, 0, 0), f.clearRect(0, 0, A, t), We(n.format) || (f.fillStyle = "#FFFFFF", f.fillRect(0, 0, A, t)), f.drawImage(C, 0, 0, A, t);
	const m = [];
	for (const v of e) {
		const p = nr(f, A, t, rr(v, u), s, r, a);
		p && m.push(p);
	}
	return f.restore(), m;
}
const wt = self;
let Xt = [], yt = null, Mt = [];
const Pt = /* @__PURE__ */ new Map(), Ot = /* @__PURE__ */ new Set();
let St = null, dt = null, Nt = !1;
function xt() {
	Pt.forEach((f) => {
		"close" in f && typeof f.close == "function" && f.close();
	}), Pt.clear(), Ot.clear(), St = null, dt && (dt.width = 0, dt.height = 0, dt = null);
}
function or(f, C) {
	let A = He(f, C);
	if (Ot.has(A)) {
		const t = A.lastIndexOf("."), a = t > 0 ? A.slice(0, t) : A, e = t > 0 ? A.slice(t) : "";
		let n = 2;
		for (; Ot.has(`${a}-${n}${e}`);) n += 1;
		A = `${a}-${n}${e}`;
	}
	return Ot.add(A), A;
}
wt.addEventListener("message", async (f) => {
	const C = f.data;
	if (C.type === "cancel") {
		Nt = !0, xt(), wt.postMessage({ type: "cancelled" });
		return;
	}
	if (C.type === "init") {
		Nt = !1, xt(), Xt = C.layers, yt = C.output, Mt = C.customFonts, St = new Fe.default();
		for (const A of C.logos) Pt.set(A.url, A.bitmap);
		Mt.length > 0 && wt.fonts && await Je(Mt, wt.fonts), wt.postMessage({ type: "ready" });
		return;
	}
	if (C.type === "process") {
		if (Nt || !yt || !St) {
			C.bitmap.close();
			return;
		}
		try {
			const A = ir(C.bitmap.width, C.bitmap.height, yt);
			dt ? (dt.width !== A.drawWidth || dt.height !== A.drawHeight) && (dt.width = A.drawWidth, dt.height = A.drawHeight) : dt = new OffscreenCanvas(A.drawWidth, A.drawHeight);
			const t = dt.getContext("2d");
			if (!t) throw new Error("Worker 無法建立 OffscreenCanvas 繪圖環境");
			sr(t, C.bitmap, A.drawWidth, A.drawHeight, A.scaleFactor, Xt, yt, Mt, Pt);
			const a = je(yt.format), e = yt.format === "png" ? void 0 : Math.min(1, Math.max(.1, yt.quality)), n = await (await dt.convertToBlob({
				type: a,
				quality: e
			})).arrayBuffer(), s = or(C.name, yt.format);
			St.file(s, n), wt.postMessage({
				type: "photo-done",
				photoId: C.photoId
			});
		} catch (A) {
			wt.postMessage({
				type: "photo-error",
				photoId: C.photoId,
				error: A instanceof Error ? A.message : "處理失敗"
			});
		} finally {
			C.bitmap.close();
		}
		return;
	}
	if (C.type === "finalize") {
		if (Nt || !St) {
			xt();
			return;
		}
		try {
			const A = await St.generateAsync({
				type: "arraybuffer",
				compression: "DEFLATE",
				compressionOptions: { level: 3 }
			});
			xt(), wt.postMessage({
				type: "done",
				zipBuffer: A
			}, [A]);
		} catch (A) {
			xt(), wt.postMessage({
				type: "fatal-error",
				error: A instanceof Error ? A.message : "ZIP 打包失敗"
			});
		}
	}
});
