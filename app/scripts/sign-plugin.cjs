// GENERIERT aus src/main/plugins/artifact/signCli*.ts — nicht von Hand editieren. Build: npm run build:signer
"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __esm = (fn, res) => function __init() {
  return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
};
var __commonJS = (cb, mod) => function __require() {
  return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// node_modules/uri-js/dist/es5/uri.all.js
var require_uri_all = __commonJS({
  "node_modules/uri-js/dist/es5/uri.all.js"(exports2, module2) {
    (function(global, factory) {
      typeof exports2 === "object" && typeof module2 !== "undefined" ? factory(exports2) : typeof define === "function" && define.amd ? define(["exports"], factory) : factory(global.URI = global.URI || {});
    })(exports2, (function(exports3) {
      "use strict";
      function merge() {
        for (var _len = arguments.length, sets = Array(_len), _key = 0; _key < _len; _key++) {
          sets[_key] = arguments[_key];
        }
        if (sets.length > 1) {
          sets[0] = sets[0].slice(0, -1);
          var xl = sets.length - 1;
          for (var x2 = 1; x2 < xl; ++x2) {
            sets[x2] = sets[x2].slice(1, -1);
          }
          sets[xl] = sets[xl].slice(1);
          return sets.join("");
        } else {
          return sets[0];
        }
      }
      function subexp(str) {
        return "(?:" + str + ")";
      }
      function typeOf(o) {
        return o === void 0 ? "undefined" : o === null ? "null" : Object.prototype.toString.call(o).split(" ").pop().split("]").shift().toLowerCase();
      }
      function toUpperCase(str) {
        return str.toUpperCase();
      }
      function toArray(obj) {
        return obj !== void 0 && obj !== null ? obj instanceof Array ? obj : typeof obj.length !== "number" || obj.split || obj.setInterval || obj.call ? [obj] : Array.prototype.slice.call(obj) : [];
      }
      function assign(target, source) {
        var obj = target;
        if (source) {
          for (var key in source) {
            obj[key] = source[key];
          }
        }
        return obj;
      }
      function buildExps(isIRI2) {
        var ALPHA$$ = "[A-Za-z]", CR$ = "[\\x0D]", DIGIT$$ = "[0-9]", DQUOTE$$ = "[\\x22]", HEXDIG$$2 = merge(DIGIT$$, "[A-Fa-f]"), LF$$ = "[\\x0A]", SP$$ = "[\\x20]", PCT_ENCODED$2 = subexp(subexp("%[EFef]" + HEXDIG$$2 + "%" + HEXDIG$$2 + HEXDIG$$2 + "%" + HEXDIG$$2 + HEXDIG$$2) + "|" + subexp("%[89A-Fa-f]" + HEXDIG$$2 + "%" + HEXDIG$$2 + HEXDIG$$2) + "|" + subexp("%" + HEXDIG$$2 + HEXDIG$$2)), GEN_DELIMS$$ = "[\\:\\/\\?\\#\\[\\]\\@]", SUB_DELIMS$$ = "[\\!\\$\\&\\'\\(\\)\\*\\+\\,\\;\\=]", RESERVED$$ = merge(GEN_DELIMS$$, SUB_DELIMS$$), UCSCHAR$$ = isIRI2 ? "[\\xA0-\\u200D\\u2010-\\u2029\\u202F-\\uD7FF\\uF900-\\uFDCF\\uFDF0-\\uFFEF]" : "[]", IPRIVATE$$ = isIRI2 ? "[\\uE000-\\uF8FF]" : "[]", UNRESERVED$$2 = merge(ALPHA$$, DIGIT$$, "[\\-\\.\\_\\~]", UCSCHAR$$), SCHEME$ = subexp(ALPHA$$ + merge(ALPHA$$, DIGIT$$, "[\\+\\-\\.]") + "*"), USERINFO$ = subexp(subexp(PCT_ENCODED$2 + "|" + merge(UNRESERVED$$2, SUB_DELIMS$$, "[\\:]")) + "*"), DEC_OCTET$ = subexp(subexp("25[0-5]") + "|" + subexp("2[0-4]" + DIGIT$$) + "|" + subexp("1" + DIGIT$$ + DIGIT$$) + "|" + subexp("[1-9]" + DIGIT$$) + "|" + DIGIT$$), DEC_OCTET_RELAXED$ = subexp(subexp("25[0-5]") + "|" + subexp("2[0-4]" + DIGIT$$) + "|" + subexp("1" + DIGIT$$ + DIGIT$$) + "|" + subexp("0?[1-9]" + DIGIT$$) + "|0?0?" + DIGIT$$), IPV4ADDRESS$ = subexp(DEC_OCTET_RELAXED$ + "\\." + DEC_OCTET_RELAXED$ + "\\." + DEC_OCTET_RELAXED$ + "\\." + DEC_OCTET_RELAXED$), H16$ = subexp(HEXDIG$$2 + "{1,4}"), LS32$ = subexp(subexp(H16$ + "\\:" + H16$) + "|" + IPV4ADDRESS$), IPV6ADDRESS1$ = subexp(subexp(H16$ + "\\:") + "{6}" + LS32$), IPV6ADDRESS2$ = subexp("\\:\\:" + subexp(H16$ + "\\:") + "{5}" + LS32$), IPV6ADDRESS3$ = subexp(subexp(H16$) + "?\\:\\:" + subexp(H16$ + "\\:") + "{4}" + LS32$), IPV6ADDRESS4$ = subexp(subexp(subexp(H16$ + "\\:") + "{0,1}" + H16$) + "?\\:\\:" + subexp(H16$ + "\\:") + "{3}" + LS32$), IPV6ADDRESS5$ = subexp(subexp(subexp(H16$ + "\\:") + "{0,2}" + H16$) + "?\\:\\:" + subexp(H16$ + "\\:") + "{2}" + LS32$), IPV6ADDRESS6$ = subexp(subexp(subexp(H16$ + "\\:") + "{0,3}" + H16$) + "?\\:\\:" + H16$ + "\\:" + LS32$), IPV6ADDRESS7$ = subexp(subexp(subexp(H16$ + "\\:") + "{0,4}" + H16$) + "?\\:\\:" + LS32$), IPV6ADDRESS8$ = subexp(subexp(subexp(H16$ + "\\:") + "{0,5}" + H16$) + "?\\:\\:" + H16$), IPV6ADDRESS9$ = subexp(subexp(subexp(H16$ + "\\:") + "{0,6}" + H16$) + "?\\:\\:"), IPV6ADDRESS$ = subexp([IPV6ADDRESS1$, IPV6ADDRESS2$, IPV6ADDRESS3$, IPV6ADDRESS4$, IPV6ADDRESS5$, IPV6ADDRESS6$, IPV6ADDRESS7$, IPV6ADDRESS8$, IPV6ADDRESS9$].join("|")), ZONEID$ = subexp(subexp(UNRESERVED$$2 + "|" + PCT_ENCODED$2) + "+"), IPV6ADDRZ$ = subexp(IPV6ADDRESS$ + "\\%25" + ZONEID$), IPV6ADDRZ_RELAXED$ = subexp(IPV6ADDRESS$ + subexp("\\%25|\\%(?!" + HEXDIG$$2 + "{2})") + ZONEID$), IPVFUTURE$ = subexp("[vV]" + HEXDIG$$2 + "+\\." + merge(UNRESERVED$$2, SUB_DELIMS$$, "[\\:]") + "+"), IP_LITERAL$ = subexp("\\[" + subexp(IPV6ADDRZ_RELAXED$ + "|" + IPV6ADDRESS$ + "|" + IPVFUTURE$) + "\\]"), REG_NAME$ = subexp(subexp(PCT_ENCODED$2 + "|" + merge(UNRESERVED$$2, SUB_DELIMS$$)) + "*"), HOST$ = subexp(IP_LITERAL$ + "|" + IPV4ADDRESS$ + "(?!" + REG_NAME$ + ")|" + REG_NAME$), PORT$ = subexp(DIGIT$$ + "*"), AUTHORITY$ = subexp(subexp(USERINFO$ + "@") + "?" + HOST$ + subexp("\\:" + PORT$) + "?"), PCHAR$ = subexp(PCT_ENCODED$2 + "|" + merge(UNRESERVED$$2, SUB_DELIMS$$, "[\\:\\@]")), SEGMENT$ = subexp(PCHAR$ + "*"), SEGMENT_NZ$ = subexp(PCHAR$ + "+"), SEGMENT_NZ_NC$ = subexp(subexp(PCT_ENCODED$2 + "|" + merge(UNRESERVED$$2, SUB_DELIMS$$, "[\\@]")) + "+"), PATH_ABEMPTY$ = subexp(subexp("\\/" + SEGMENT$) + "*"), PATH_ABSOLUTE$ = subexp("\\/" + subexp(SEGMENT_NZ$ + PATH_ABEMPTY$) + "?"), PATH_NOSCHEME$ = subexp(SEGMENT_NZ_NC$ + PATH_ABEMPTY$), PATH_ROOTLESS$ = subexp(SEGMENT_NZ$ + PATH_ABEMPTY$), PATH_EMPTY$ = "(?!" + PCHAR$ + ")", PATH$ = subexp(PATH_ABEMPTY$ + "|" + PATH_ABSOLUTE$ + "|" + PATH_NOSCHEME$ + "|" + PATH_ROOTLESS$ + "|" + PATH_EMPTY$), QUERY$ = subexp(subexp(PCHAR$ + "|" + merge("[\\/\\?]", IPRIVATE$$)) + "*"), FRAGMENT$ = subexp(subexp(PCHAR$ + "|[\\/\\?]") + "*"), HIER_PART$ = subexp(subexp("\\/\\/" + AUTHORITY$ + PATH_ABEMPTY$) + "|" + PATH_ABSOLUTE$ + "|" + PATH_ROOTLESS$ + "|" + PATH_EMPTY$), URI$ = subexp(SCHEME$ + "\\:" + HIER_PART$ + subexp("\\?" + QUERY$) + "?" + subexp("\\#" + FRAGMENT$) + "?"), RELATIVE_PART$ = subexp(subexp("\\/\\/" + AUTHORITY$ + PATH_ABEMPTY$) + "|" + PATH_ABSOLUTE$ + "|" + PATH_NOSCHEME$ + "|" + PATH_EMPTY$), RELATIVE$ = subexp(RELATIVE_PART$ + subexp("\\?" + QUERY$) + "?" + subexp("\\#" + FRAGMENT$) + "?"), URI_REFERENCE$ = subexp(URI$ + "|" + RELATIVE$), ABSOLUTE_URI$ = subexp(SCHEME$ + "\\:" + HIER_PART$ + subexp("\\?" + QUERY$) + "?"), GENERIC_REF$ = "^(" + SCHEME$ + ")\\:" + subexp(subexp("\\/\\/(" + subexp("(" + USERINFO$ + ")@") + "?(" + HOST$ + ")" + subexp("\\:(" + PORT$ + ")") + "?)") + "?(" + PATH_ABEMPTY$ + "|" + PATH_ABSOLUTE$ + "|" + PATH_ROOTLESS$ + "|" + PATH_EMPTY$ + ")") + subexp("\\?(" + QUERY$ + ")") + "?" + subexp("\\#(" + FRAGMENT$ + ")") + "?$", RELATIVE_REF$ = "^(){0}" + subexp(subexp("\\/\\/(" + subexp("(" + USERINFO$ + ")@") + "?(" + HOST$ + ")" + subexp("\\:(" + PORT$ + ")") + "?)") + "?(" + PATH_ABEMPTY$ + "|" + PATH_ABSOLUTE$ + "|" + PATH_NOSCHEME$ + "|" + PATH_EMPTY$ + ")") + subexp("\\?(" + QUERY$ + ")") + "?" + subexp("\\#(" + FRAGMENT$ + ")") + "?$", ABSOLUTE_REF$ = "^(" + SCHEME$ + ")\\:" + subexp(subexp("\\/\\/(" + subexp("(" + USERINFO$ + ")@") + "?(" + HOST$ + ")" + subexp("\\:(" + PORT$ + ")") + "?)") + "?(" + PATH_ABEMPTY$ + "|" + PATH_ABSOLUTE$ + "|" + PATH_ROOTLESS$ + "|" + PATH_EMPTY$ + ")") + subexp("\\?(" + QUERY$ + ")") + "?$", SAMEDOC_REF$ = "^" + subexp("\\#(" + FRAGMENT$ + ")") + "?$", AUTHORITY_REF$ = "^" + subexp("(" + USERINFO$ + ")@") + "?(" + HOST$ + ")" + subexp("\\:(" + PORT$ + ")") + "?$";
        return {
          NOT_SCHEME: new RegExp(merge("[^]", ALPHA$$, DIGIT$$, "[\\+\\-\\.]"), "g"),
          NOT_USERINFO: new RegExp(merge("[^\\%\\:]", UNRESERVED$$2, SUB_DELIMS$$), "g"),
          NOT_HOST: new RegExp(merge("[^\\%\\[\\]\\:]", UNRESERVED$$2, SUB_DELIMS$$), "g"),
          NOT_PATH: new RegExp(merge("[^\\%\\/\\:\\@]", UNRESERVED$$2, SUB_DELIMS$$), "g"),
          NOT_PATH_NOSCHEME: new RegExp(merge("[^\\%\\/\\@]", UNRESERVED$$2, SUB_DELIMS$$), "g"),
          NOT_QUERY: new RegExp(merge("[^\\%]", UNRESERVED$$2, SUB_DELIMS$$, "[\\:\\@\\/\\?]", IPRIVATE$$), "g"),
          NOT_FRAGMENT: new RegExp(merge("[^\\%]", UNRESERVED$$2, SUB_DELIMS$$, "[\\:\\@\\/\\?]"), "g"),
          ESCAPE: new RegExp(merge("[^]", UNRESERVED$$2, SUB_DELIMS$$), "g"),
          UNRESERVED: new RegExp(UNRESERVED$$2, "g"),
          OTHER_CHARS: new RegExp(merge("[^\\%]", UNRESERVED$$2, RESERVED$$), "g"),
          PCT_ENCODED: new RegExp(PCT_ENCODED$2, "g"),
          IPV4ADDRESS: new RegExp("^(" + IPV4ADDRESS$ + ")$"),
          IPV6ADDRESS: new RegExp("^\\[?(" + IPV6ADDRESS$ + ")" + subexp(subexp("\\%25|\\%(?!" + HEXDIG$$2 + "{2})") + "(" + ZONEID$ + ")") + "?\\]?$")
          //RFC 6874, with relaxed parsing rules
        };
      }
      var URI_PROTOCOL = buildExps(false);
      var IRI_PROTOCOL = buildExps(true);
      var slicedToArray = /* @__PURE__ */ (function() {
        function sliceIterator(arr, i2) {
          var _arr = [];
          var _n = true;
          var _d = false;
          var _e2 = void 0;
          try {
            for (var _i2 = arr[Symbol.iterator](), _s; !(_n = (_s = _i2.next()).done); _n = true) {
              _arr.push(_s.value);
              if (i2 && _arr.length === i2) break;
            }
          } catch (err) {
            _d = true;
            _e2 = err;
          } finally {
            try {
              if (!_n && _i2["return"]) _i2["return"]();
            } finally {
              if (_d) throw _e2;
            }
          }
          return _arr;
        }
        return function(arr, i2) {
          if (Array.isArray(arr)) {
            return arr;
          } else if (Symbol.iterator in Object(arr)) {
            return sliceIterator(arr, i2);
          } else {
            throw new TypeError("Invalid attempt to destructure non-iterable instance");
          }
        };
      })();
      var toConsumableArray = function(arr) {
        if (Array.isArray(arr)) {
          for (var i2 = 0, arr2 = Array(arr.length); i2 < arr.length; i2++) arr2[i2] = arr[i2];
          return arr2;
        } else {
          return Array.from(arr);
        }
      };
      var maxInt = 2147483647;
      var base = 36;
      var tMin = 1;
      var tMax = 26;
      var skew = 38;
      var damp = 700;
      var initialBias = 72;
      var initialN = 128;
      var delimiter = "-";
      var regexPunycode = /^xn--/;
      var regexNonASCII = /[^\0-\x7E]/;
      var regexSeparators = /[\x2E\u3002\uFF0E\uFF61]/g;
      var errors = {
        "overflow": "Overflow: input needs wider integers to process",
        "not-basic": "Illegal input >= 0x80 (not a basic code point)",
        "invalid-input": "Invalid input"
      };
      var baseMinusTMin = base - tMin;
      var floor = Math.floor;
      var stringFromCharCode = String.fromCharCode;
      function error$1(type) {
        throw new RangeError(errors[type]);
      }
      function map(array, fn) {
        var result = [];
        var length = array.length;
        while (length--) {
          result[length] = fn(array[length]);
        }
        return result;
      }
      function mapDomain(string, fn) {
        var parts = string.split("@");
        var result = "";
        if (parts.length > 1) {
          result = parts[0] + "@";
          string = parts[1];
        }
        string = string.replace(regexSeparators, ".");
        var labels = string.split(".");
        var encoded = map(labels, fn).join(".");
        return result + encoded;
      }
      function ucs2decode(string) {
        var output = [];
        var counter = 0;
        var length = string.length;
        while (counter < length) {
          var value = string.charCodeAt(counter++);
          if (value >= 55296 && value <= 56319 && counter < length) {
            var extra = string.charCodeAt(counter++);
            if ((extra & 64512) == 56320) {
              output.push(((value & 1023) << 10) + (extra & 1023) + 65536);
            } else {
              output.push(value);
              counter--;
            }
          } else {
            output.push(value);
          }
        }
        return output;
      }
      var ucs2encode = function ucs2encode2(array) {
        return String.fromCodePoint.apply(String, toConsumableArray(array));
      };
      var basicToDigit = function basicToDigit2(codePoint) {
        if (codePoint - 48 < 10) {
          return codePoint - 22;
        }
        if (codePoint - 65 < 26) {
          return codePoint - 65;
        }
        if (codePoint - 97 < 26) {
          return codePoint - 97;
        }
        return base;
      };
      var digitToBasic = function digitToBasic2(digit, flag) {
        return digit + 22 + 75 * (digit < 26) - ((flag != 0) << 5);
      };
      var adapt = function adapt2(delta, numPoints, firstTime) {
        var k2 = 0;
        delta = firstTime ? floor(delta / damp) : delta >> 1;
        delta += floor(delta / numPoints);
        for (
          ;
          /* no initialization */
          delta > baseMinusTMin * tMax >> 1;
          k2 += base
        ) {
          delta = floor(delta / baseMinusTMin);
        }
        return floor(k2 + (baseMinusTMin + 1) * delta / (delta + skew));
      };
      var decode = function decode2(input) {
        var output = [];
        var inputLength = input.length;
        var i2 = 0;
        var n = initialN;
        var bias = initialBias;
        var basic = input.lastIndexOf(delimiter);
        if (basic < 0) {
          basic = 0;
        }
        for (var j2 = 0; j2 < basic; ++j2) {
          if (input.charCodeAt(j2) >= 128) {
            error$1("not-basic");
          }
          output.push(input.charCodeAt(j2));
        }
        for (var index = basic > 0 ? basic + 1 : 0; index < inputLength; ) {
          var oldi = i2;
          for (
            var w = 1, k2 = base;
            ;
            /* no condition */
            k2 += base
          ) {
            if (index >= inputLength) {
              error$1("invalid-input");
            }
            var digit = basicToDigit(input.charCodeAt(index++));
            if (digit >= base || digit > floor((maxInt - i2) / w)) {
              error$1("overflow");
            }
            i2 += digit * w;
            var t = k2 <= bias ? tMin : k2 >= bias + tMax ? tMax : k2 - bias;
            if (digit < t) {
              break;
            }
            var baseMinusT = base - t;
            if (w > floor(maxInt / baseMinusT)) {
              error$1("overflow");
            }
            w *= baseMinusT;
          }
          var out = output.length + 1;
          bias = adapt(i2 - oldi, out, oldi == 0);
          if (floor(i2 / out) > maxInt - n) {
            error$1("overflow");
          }
          n += floor(i2 / out);
          i2 %= out;
          output.splice(i2++, 0, n);
        }
        return String.fromCodePoint.apply(String, output);
      };
      var encode = function encode2(input) {
        var output = [];
        input = ucs2decode(input);
        var inputLength = input.length;
        var n = initialN;
        var delta = 0;
        var bias = initialBias;
        var _iteratorNormalCompletion = true;
        var _didIteratorError = false;
        var _iteratorError = void 0;
        try {
          for (var _iterator = input[Symbol.iterator](), _step; !(_iteratorNormalCompletion = (_step = _iterator.next()).done); _iteratorNormalCompletion = true) {
            var _currentValue2 = _step.value;
            if (_currentValue2 < 128) {
              output.push(stringFromCharCode(_currentValue2));
            }
          }
        } catch (err) {
          _didIteratorError = true;
          _iteratorError = err;
        } finally {
          try {
            if (!_iteratorNormalCompletion && _iterator.return) {
              _iterator.return();
            }
          } finally {
            if (_didIteratorError) {
              throw _iteratorError;
            }
          }
        }
        var basicLength = output.length;
        var handledCPCount = basicLength;
        if (basicLength) {
          output.push(delimiter);
        }
        while (handledCPCount < inputLength) {
          var m = maxInt;
          var _iteratorNormalCompletion2 = true;
          var _didIteratorError2 = false;
          var _iteratorError2 = void 0;
          try {
            for (var _iterator2 = input[Symbol.iterator](), _step2; !(_iteratorNormalCompletion2 = (_step2 = _iterator2.next()).done); _iteratorNormalCompletion2 = true) {
              var currentValue = _step2.value;
              if (currentValue >= n && currentValue < m) {
                m = currentValue;
              }
            }
          } catch (err) {
            _didIteratorError2 = true;
            _iteratorError2 = err;
          } finally {
            try {
              if (!_iteratorNormalCompletion2 && _iterator2.return) {
                _iterator2.return();
              }
            } finally {
              if (_didIteratorError2) {
                throw _iteratorError2;
              }
            }
          }
          var handledCPCountPlusOne = handledCPCount + 1;
          if (m - n > floor((maxInt - delta) / handledCPCountPlusOne)) {
            error$1("overflow");
          }
          delta += (m - n) * handledCPCountPlusOne;
          n = m;
          var _iteratorNormalCompletion3 = true;
          var _didIteratorError3 = false;
          var _iteratorError3 = void 0;
          try {
            for (var _iterator3 = input[Symbol.iterator](), _step3; !(_iteratorNormalCompletion3 = (_step3 = _iterator3.next()).done); _iteratorNormalCompletion3 = true) {
              var _currentValue = _step3.value;
              if (_currentValue < n && ++delta > maxInt) {
                error$1("overflow");
              }
              if (_currentValue == n) {
                var q2 = delta;
                for (
                  var k2 = base;
                  ;
                  /* no condition */
                  k2 += base
                ) {
                  var t = k2 <= bias ? tMin : k2 >= bias + tMax ? tMax : k2 - bias;
                  if (q2 < t) {
                    break;
                  }
                  var qMinusT = q2 - t;
                  var baseMinusT = base - t;
                  output.push(stringFromCharCode(digitToBasic(t + qMinusT % baseMinusT, 0)));
                  q2 = floor(qMinusT / baseMinusT);
                }
                output.push(stringFromCharCode(digitToBasic(q2, 0)));
                bias = adapt(delta, handledCPCountPlusOne, handledCPCount == basicLength);
                delta = 0;
                ++handledCPCount;
              }
            }
          } catch (err) {
            _didIteratorError3 = true;
            _iteratorError3 = err;
          } finally {
            try {
              if (!_iteratorNormalCompletion3 && _iterator3.return) {
                _iterator3.return();
              }
            } finally {
              if (_didIteratorError3) {
                throw _iteratorError3;
              }
            }
          }
          ++delta;
          ++n;
        }
        return output.join("");
      };
      var toUnicode = function toUnicode2(input) {
        return mapDomain(input, function(string) {
          return regexPunycode.test(string) ? decode(string.slice(4).toLowerCase()) : string;
        });
      };
      var toASCII = function toASCII2(input) {
        return mapDomain(input, function(string) {
          return regexNonASCII.test(string) ? "xn--" + encode(string) : string;
        });
      };
      var punycode = {
        /**
         * A string representing the current Punycode.js version number.
         * @memberOf punycode
         * @type String
         */
        "version": "2.1.0",
        /**
         * An object of methods to convert from JavaScript's internal character
         * representation (UCS-2) to Unicode code points, and back.
         * @see <https://mathiasbynens.be/notes/javascript-encoding>
         * @memberOf punycode
         * @type Object
         */
        "ucs2": {
          "decode": ucs2decode,
          "encode": ucs2encode
        },
        "decode": decode,
        "encode": encode,
        "toASCII": toASCII,
        "toUnicode": toUnicode
      };
      var SCHEMES = {};
      function pctEncChar(chr) {
        var c = chr.charCodeAt(0);
        var e = void 0;
        if (c < 16) e = "%0" + c.toString(16).toUpperCase();
        else if (c < 128) e = "%" + c.toString(16).toUpperCase();
        else if (c < 2048) e = "%" + (c >> 6 | 192).toString(16).toUpperCase() + "%" + (c & 63 | 128).toString(16).toUpperCase();
        else e = "%" + (c >> 12 | 224).toString(16).toUpperCase() + "%" + (c >> 6 & 63 | 128).toString(16).toUpperCase() + "%" + (c & 63 | 128).toString(16).toUpperCase();
        return e;
      }
      function pctDecChars(str) {
        var newStr = "";
        var i2 = 0;
        var il = str.length;
        while (i2 < il) {
          var c = parseInt(str.substr(i2 + 1, 2), 16);
          if (c < 128) {
            newStr += String.fromCharCode(c);
            i2 += 3;
          } else if (c >= 194 && c < 224) {
            if (il - i2 >= 6) {
              var c2 = parseInt(str.substr(i2 + 4, 2), 16);
              newStr += String.fromCharCode((c & 31) << 6 | c2 & 63);
            } else {
              newStr += str.substr(i2, 6);
            }
            i2 += 6;
          } else if (c >= 224) {
            if (il - i2 >= 9) {
              var _c = parseInt(str.substr(i2 + 4, 2), 16);
              var c3 = parseInt(str.substr(i2 + 7, 2), 16);
              newStr += String.fromCharCode((c & 15) << 12 | (_c & 63) << 6 | c3 & 63);
            } else {
              newStr += str.substr(i2, 9);
            }
            i2 += 9;
          } else {
            newStr += str.substr(i2, 3);
            i2 += 3;
          }
        }
        return newStr;
      }
      function _normalizeComponentEncoding(components, protocol) {
        function decodeUnreserved2(str) {
          var decStr = pctDecChars(str);
          return !decStr.match(protocol.UNRESERVED) ? str : decStr;
        }
        if (components.scheme) components.scheme = String(components.scheme).replace(protocol.PCT_ENCODED, decodeUnreserved2).toLowerCase().replace(protocol.NOT_SCHEME, "");
        if (components.userinfo !== void 0) components.userinfo = String(components.userinfo).replace(protocol.PCT_ENCODED, decodeUnreserved2).replace(protocol.NOT_USERINFO, pctEncChar).replace(protocol.PCT_ENCODED, toUpperCase);
        if (components.host !== void 0) components.host = String(components.host).replace(protocol.PCT_ENCODED, decodeUnreserved2).toLowerCase().replace(protocol.NOT_HOST, pctEncChar).replace(protocol.PCT_ENCODED, toUpperCase);
        if (components.path !== void 0) components.path = String(components.path).replace(protocol.PCT_ENCODED, decodeUnreserved2).replace(components.scheme ? protocol.NOT_PATH : protocol.NOT_PATH_NOSCHEME, pctEncChar).replace(protocol.PCT_ENCODED, toUpperCase);
        if (components.query !== void 0) components.query = String(components.query).replace(protocol.PCT_ENCODED, decodeUnreserved2).replace(protocol.NOT_QUERY, pctEncChar).replace(protocol.PCT_ENCODED, toUpperCase);
        if (components.fragment !== void 0) components.fragment = String(components.fragment).replace(protocol.PCT_ENCODED, decodeUnreserved2).replace(protocol.NOT_FRAGMENT, pctEncChar).replace(protocol.PCT_ENCODED, toUpperCase);
        return components;
      }
      function _stripLeadingZeros(str) {
        return str.replace(/^0*(.*)/, "$1") || "0";
      }
      function _normalizeIPv4(host, protocol) {
        var matches = host.match(protocol.IPV4ADDRESS) || [];
        var _matches = slicedToArray(matches, 2), address = _matches[1];
        if (address) {
          return address.split(".").map(_stripLeadingZeros).join(".");
        } else {
          return host;
        }
      }
      function _normalizeIPv6(host, protocol) {
        var matches = host.match(protocol.IPV6ADDRESS) || [];
        var _matches2 = slicedToArray(matches, 3), address = _matches2[1], zone = _matches2[2];
        if (address) {
          var _address$toLowerCase$ = address.toLowerCase().split("::").reverse(), _address$toLowerCase$2 = slicedToArray(_address$toLowerCase$, 2), last = _address$toLowerCase$2[0], first = _address$toLowerCase$2[1];
          var firstFields = first ? first.split(":").map(_stripLeadingZeros) : [];
          var lastFields = last.split(":").map(_stripLeadingZeros);
          var isLastFieldIPv4Address = protocol.IPV4ADDRESS.test(lastFields[lastFields.length - 1]);
          var fieldCount = isLastFieldIPv4Address ? 7 : 8;
          var lastFieldsStart = lastFields.length - fieldCount;
          var fields = Array(fieldCount);
          for (var x2 = 0; x2 < fieldCount; ++x2) {
            fields[x2] = firstFields[x2] || lastFields[lastFieldsStart + x2] || "";
          }
          if (isLastFieldIPv4Address) {
            fields[fieldCount - 1] = _normalizeIPv4(fields[fieldCount - 1], protocol);
          }
          var allZeroFields = fields.reduce(function(acc, field, index) {
            if (!field || field === "0") {
              var lastLongest = acc[acc.length - 1];
              if (lastLongest && lastLongest.index + lastLongest.length === index) {
                lastLongest.length++;
              } else {
                acc.push({ index, length: 1 });
              }
            }
            return acc;
          }, []);
          var longestZeroFields = allZeroFields.sort(function(a, b2) {
            return b2.length - a.length;
          })[0];
          var newHost = void 0;
          if (longestZeroFields && longestZeroFields.length > 1) {
            var newFirst = fields.slice(0, longestZeroFields.index);
            var newLast = fields.slice(longestZeroFields.index + longestZeroFields.length);
            newHost = newFirst.join(":") + "::" + newLast.join(":");
          } else {
            newHost = fields.join(":");
          }
          if (zone) {
            newHost += "%" + zone;
          }
          return newHost;
        } else {
          return host;
        }
      }
      var URI_PARSE = /^(?:([^:\/?#]+):)?(?:\/\/((?:([^\/?#@]*)@)?(\[[^\/?#\]]+\]|[^\/?#:]*)(?:\:(\d*))?))?([^?#]*)(?:\?([^#]*))?(?:#((?:.|\n|\r)*))?/i;
      var NO_MATCH_IS_UNDEFINED = "".match(/(){0}/)[1] === void 0;
      function parse(uriString) {
        var options = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : {};
        var components = {};
        var protocol = options.iri !== false ? IRI_PROTOCOL : URI_PROTOCOL;
        if (options.reference === "suffix") uriString = (options.scheme ? options.scheme + ":" : "") + "//" + uriString;
        var matches = uriString.match(URI_PARSE);
        if (matches) {
          if (NO_MATCH_IS_UNDEFINED) {
            components.scheme = matches[1];
            components.userinfo = matches[3];
            components.host = matches[4];
            components.port = parseInt(matches[5], 10);
            components.path = matches[6] || "";
            components.query = matches[7];
            components.fragment = matches[8];
            if (isNaN(components.port)) {
              components.port = matches[5];
            }
          } else {
            components.scheme = matches[1] || void 0;
            components.userinfo = uriString.indexOf("@") !== -1 ? matches[3] : void 0;
            components.host = uriString.indexOf("//") !== -1 ? matches[4] : void 0;
            components.port = parseInt(matches[5], 10);
            components.path = matches[6] || "";
            components.query = uriString.indexOf("?") !== -1 ? matches[7] : void 0;
            components.fragment = uriString.indexOf("#") !== -1 ? matches[8] : void 0;
            if (isNaN(components.port)) {
              components.port = uriString.match(/\/\/(?:.|\n)*\:(?:\/|\?|\#|$)/) ? matches[4] : void 0;
            }
          }
          if (components.host) {
            components.host = _normalizeIPv6(_normalizeIPv4(components.host, protocol), protocol);
          }
          if (components.scheme === void 0 && components.userinfo === void 0 && components.host === void 0 && components.port === void 0 && !components.path && components.query === void 0) {
            components.reference = "same-document";
          } else if (components.scheme === void 0) {
            components.reference = "relative";
          } else if (components.fragment === void 0) {
            components.reference = "absolute";
          } else {
            components.reference = "uri";
          }
          if (options.reference && options.reference !== "suffix" && options.reference !== components.reference) {
            components.error = components.error || "URI is not a " + options.reference + " reference.";
          }
          var schemeHandler = SCHEMES[(options.scheme || components.scheme || "").toLowerCase()];
          if (!options.unicodeSupport && (!schemeHandler || !schemeHandler.unicodeSupport)) {
            if (components.host && (options.domainHost || schemeHandler && schemeHandler.domainHost)) {
              try {
                components.host = punycode.toASCII(components.host.replace(protocol.PCT_ENCODED, pctDecChars).toLowerCase());
              } catch (e) {
                components.error = components.error || "Host's domain name can not be converted to ASCII via punycode: " + e;
              }
            }
            _normalizeComponentEncoding(components, URI_PROTOCOL);
          } else {
            _normalizeComponentEncoding(components, protocol);
          }
          if (schemeHandler && schemeHandler.parse) {
            schemeHandler.parse(components, options);
          }
        } else {
          components.error = components.error || "URI can not be parsed.";
        }
        return components;
      }
      function _recomposeAuthority(components, options) {
        var protocol = options.iri !== false ? IRI_PROTOCOL : URI_PROTOCOL;
        var uriTokens = [];
        if (components.userinfo !== void 0) {
          uriTokens.push(components.userinfo);
          uriTokens.push("@");
        }
        if (components.host !== void 0) {
          uriTokens.push(_normalizeIPv6(_normalizeIPv4(String(components.host), protocol), protocol).replace(protocol.IPV6ADDRESS, function(_2, $1, $2) {
            return "[" + $1 + ($2 ? "%25" + $2 : "") + "]";
          }));
        }
        if (typeof components.port === "number" || typeof components.port === "string") {
          uriTokens.push(":");
          uriTokens.push(String(components.port));
        }
        return uriTokens.length ? uriTokens.join("") : void 0;
      }
      var RDS1 = /^\.\.?\//;
      var RDS2 = /^\/\.(\/|$)/;
      var RDS3 = /^\/\.\.(\/|$)/;
      var RDS5 = /^\/?(?:.|\n)*?(?=\/|$)/;
      function removeDotSegments(input) {
        var output = [];
        while (input.length) {
          if (input.match(RDS1)) {
            input = input.replace(RDS1, "");
          } else if (input.match(RDS2)) {
            input = input.replace(RDS2, "/");
          } else if (input.match(RDS3)) {
            input = input.replace(RDS3, "/");
            output.pop();
          } else if (input === "." || input === "..") {
            input = "";
          } else {
            var im = input.match(RDS5);
            if (im) {
              var s = im[0];
              input = input.slice(s.length);
              output.push(s);
            } else {
              throw new Error("Unexpected dot segment condition");
            }
          }
        }
        return output.join("");
      }
      function serialize(components) {
        var options = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : {};
        var protocol = options.iri ? IRI_PROTOCOL : URI_PROTOCOL;
        var uriTokens = [];
        var schemeHandler = SCHEMES[(options.scheme || components.scheme || "").toLowerCase()];
        if (schemeHandler && schemeHandler.serialize) schemeHandler.serialize(components, options);
        if (components.host) {
          if (protocol.IPV6ADDRESS.test(components.host)) {
          } else if (options.domainHost || schemeHandler && schemeHandler.domainHost) {
            try {
              components.host = !options.iri ? punycode.toASCII(components.host.replace(protocol.PCT_ENCODED, pctDecChars).toLowerCase()) : punycode.toUnicode(components.host);
            } catch (e) {
              components.error = components.error || "Host's domain name can not be converted to " + (!options.iri ? "ASCII" : "Unicode") + " via punycode: " + e;
            }
          }
        }
        _normalizeComponentEncoding(components, protocol);
        if (options.reference !== "suffix" && components.scheme) {
          uriTokens.push(components.scheme);
          uriTokens.push(":");
        }
        var authority = _recomposeAuthority(components, options);
        if (authority !== void 0) {
          if (options.reference !== "suffix") {
            uriTokens.push("//");
          }
          uriTokens.push(authority);
          if (components.path && components.path.charAt(0) !== "/") {
            uriTokens.push("/");
          }
        }
        if (components.path !== void 0) {
          var s = components.path;
          if (!options.absolutePath && (!schemeHandler || !schemeHandler.absolutePath)) {
            s = removeDotSegments(s);
          }
          if (authority === void 0) {
            s = s.replace(/^\/\//, "/%2F");
          }
          uriTokens.push(s);
        }
        if (components.query !== void 0) {
          uriTokens.push("?");
          uriTokens.push(components.query);
        }
        if (components.fragment !== void 0) {
          uriTokens.push("#");
          uriTokens.push(components.fragment);
        }
        return uriTokens.join("");
      }
      function resolveComponents(base2, relative2) {
        var options = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : {};
        var skipNormalization = arguments[3];
        var target = {};
        if (!skipNormalization) {
          base2 = parse(serialize(base2, options), options);
          relative2 = parse(serialize(relative2, options), options);
        }
        options = options || {};
        if (!options.tolerant && relative2.scheme) {
          target.scheme = relative2.scheme;
          target.userinfo = relative2.userinfo;
          target.host = relative2.host;
          target.port = relative2.port;
          target.path = removeDotSegments(relative2.path || "");
          target.query = relative2.query;
        } else {
          if (relative2.userinfo !== void 0 || relative2.host !== void 0 || relative2.port !== void 0) {
            target.userinfo = relative2.userinfo;
            target.host = relative2.host;
            target.port = relative2.port;
            target.path = removeDotSegments(relative2.path || "");
            target.query = relative2.query;
          } else {
            if (!relative2.path) {
              target.path = base2.path;
              if (relative2.query !== void 0) {
                target.query = relative2.query;
              } else {
                target.query = base2.query;
              }
            } else {
              if (relative2.path.charAt(0) === "/") {
                target.path = removeDotSegments(relative2.path);
              } else {
                if ((base2.userinfo !== void 0 || base2.host !== void 0 || base2.port !== void 0) && !base2.path) {
                  target.path = "/" + relative2.path;
                } else if (!base2.path) {
                  target.path = relative2.path;
                } else {
                  target.path = base2.path.slice(0, base2.path.lastIndexOf("/") + 1) + relative2.path;
                }
                target.path = removeDotSegments(target.path);
              }
              target.query = relative2.query;
            }
            target.userinfo = base2.userinfo;
            target.host = base2.host;
            target.port = base2.port;
          }
          target.scheme = base2.scheme;
        }
        target.fragment = relative2.fragment;
        return target;
      }
      function resolve2(baseURI, relativeURI, options) {
        var schemelessOptions = assign({ scheme: "null" }, options);
        return serialize(resolveComponents(parse(baseURI, schemelessOptions), parse(relativeURI, schemelessOptions), schemelessOptions, true), schemelessOptions);
      }
      function normalize(uri, options) {
        if (typeof uri === "string") {
          uri = serialize(parse(uri, options), options);
        } else if (typeOf(uri) === "object") {
          uri = parse(serialize(uri, options), options);
        }
        return uri;
      }
      function equal(uriA, uriB, options) {
        if (typeof uriA === "string") {
          uriA = serialize(parse(uriA, options), options);
        } else if (typeOf(uriA) === "object") {
          uriA = serialize(uriA, options);
        }
        if (typeof uriB === "string") {
          uriB = serialize(parse(uriB, options), options);
        } else if (typeOf(uriB) === "object") {
          uriB = serialize(uriB, options);
        }
        return uriA === uriB;
      }
      function escapeComponent(str, options) {
        return str && str.toString().replace(!options || !options.iri ? URI_PROTOCOL.ESCAPE : IRI_PROTOCOL.ESCAPE, pctEncChar);
      }
      function unescapeComponent(str, options) {
        return str && str.toString().replace(!options || !options.iri ? URI_PROTOCOL.PCT_ENCODED : IRI_PROTOCOL.PCT_ENCODED, pctDecChars);
      }
      var handler = {
        scheme: "http",
        domainHost: true,
        parse: function parse2(components, options) {
          if (!components.host) {
            components.error = components.error || "HTTP URIs must have a host.";
          }
          return components;
        },
        serialize: function serialize2(components, options) {
          var secure = String(components.scheme).toLowerCase() === "https";
          if (components.port === (secure ? 443 : 80) || components.port === "") {
            components.port = void 0;
          }
          if (!components.path) {
            components.path = "/";
          }
          return components;
        }
      };
      var handler$1 = {
        scheme: "https",
        domainHost: handler.domainHost,
        parse: handler.parse,
        serialize: handler.serialize
      };
      function isSecure(wsComponents) {
        return typeof wsComponents.secure === "boolean" ? wsComponents.secure : String(wsComponents.scheme).toLowerCase() === "wss";
      }
      var handler$2 = {
        scheme: "ws",
        domainHost: true,
        parse: function parse2(components, options) {
          var wsComponents = components;
          wsComponents.secure = isSecure(wsComponents);
          wsComponents.resourceName = (wsComponents.path || "/") + (wsComponents.query ? "?" + wsComponents.query : "");
          wsComponents.path = void 0;
          wsComponents.query = void 0;
          return wsComponents;
        },
        serialize: function serialize2(wsComponents, options) {
          if (wsComponents.port === (isSecure(wsComponents) ? 443 : 80) || wsComponents.port === "") {
            wsComponents.port = void 0;
          }
          if (typeof wsComponents.secure === "boolean") {
            wsComponents.scheme = wsComponents.secure ? "wss" : "ws";
            wsComponents.secure = void 0;
          }
          if (wsComponents.resourceName) {
            var _wsComponents$resourc = wsComponents.resourceName.split("?"), _wsComponents$resourc2 = slicedToArray(_wsComponents$resourc, 2), path = _wsComponents$resourc2[0], query = _wsComponents$resourc2[1];
            wsComponents.path = path && path !== "/" ? path : void 0;
            wsComponents.query = query;
            wsComponents.resourceName = void 0;
          }
          wsComponents.fragment = void 0;
          return wsComponents;
        }
      };
      var handler$3 = {
        scheme: "wss",
        domainHost: handler$2.domainHost,
        parse: handler$2.parse,
        serialize: handler$2.serialize
      };
      var O2 = {};
      var isIRI = true;
      var UNRESERVED$$ = "[A-Za-z0-9\\-\\.\\_\\~" + (isIRI ? "\\xA0-\\u200D\\u2010-\\u2029\\u202F-\\uD7FF\\uF900-\\uFDCF\\uFDF0-\\uFFEF" : "") + "]";
      var HEXDIG$$ = "[0-9A-Fa-f]";
      var PCT_ENCODED$ = subexp(subexp("%[EFef]" + HEXDIG$$ + "%" + HEXDIG$$ + HEXDIG$$ + "%" + HEXDIG$$ + HEXDIG$$) + "|" + subexp("%[89A-Fa-f]" + HEXDIG$$ + "%" + HEXDIG$$ + HEXDIG$$) + "|" + subexp("%" + HEXDIG$$ + HEXDIG$$));
      var ATEXT$$ = "[A-Za-z0-9\\!\\$\\%\\'\\*\\+\\-\\^\\_\\`\\{\\|\\}\\~]";
      var QTEXT$$ = "[\\!\\$\\%\\'\\(\\)\\*\\+\\,\\-\\.0-9\\<\\>A-Z\\x5E-\\x7E]";
      var VCHAR$$ = merge(QTEXT$$, '[\\"\\\\]');
      var SOME_DELIMS$$ = "[\\!\\$\\'\\(\\)\\*\\+\\,\\;\\:\\@]";
      var UNRESERVED = new RegExp(UNRESERVED$$, "g");
      var PCT_ENCODED = new RegExp(PCT_ENCODED$, "g");
      var NOT_LOCAL_PART = new RegExp(merge("[^]", ATEXT$$, "[\\.]", '[\\"]', VCHAR$$), "g");
      var NOT_HFNAME = new RegExp(merge("[^]", UNRESERVED$$, SOME_DELIMS$$), "g");
      var NOT_HFVALUE = NOT_HFNAME;
      function decodeUnreserved(str) {
        var decStr = pctDecChars(str);
        return !decStr.match(UNRESERVED) ? str : decStr;
      }
      var handler$4 = {
        scheme: "mailto",
        parse: function parse$$1(components, options) {
          var mailtoComponents = components;
          var to = mailtoComponents.to = mailtoComponents.path ? mailtoComponents.path.split(",") : [];
          mailtoComponents.path = void 0;
          if (mailtoComponents.query) {
            var unknownHeaders = false;
            var headers = {};
            var hfields = mailtoComponents.query.split("&");
            for (var x2 = 0, xl = hfields.length; x2 < xl; ++x2) {
              var hfield = hfields[x2].split("=");
              switch (hfield[0]) {
                case "to":
                  var toAddrs = hfield[1].split(",");
                  for (var _x = 0, _xl = toAddrs.length; _x < _xl; ++_x) {
                    to.push(toAddrs[_x]);
                  }
                  break;
                case "subject":
                  mailtoComponents.subject = unescapeComponent(hfield[1], options);
                  break;
                case "body":
                  mailtoComponents.body = unescapeComponent(hfield[1], options);
                  break;
                default:
                  unknownHeaders = true;
                  headers[unescapeComponent(hfield[0], options)] = unescapeComponent(hfield[1], options);
                  break;
              }
            }
            if (unknownHeaders) mailtoComponents.headers = headers;
          }
          mailtoComponents.query = void 0;
          for (var _x2 = 0, _xl2 = to.length; _x2 < _xl2; ++_x2) {
            var addr = to[_x2].split("@");
            addr[0] = unescapeComponent(addr[0]);
            if (!options.unicodeSupport) {
              try {
                addr[1] = punycode.toASCII(unescapeComponent(addr[1], options).toLowerCase());
              } catch (e) {
                mailtoComponents.error = mailtoComponents.error || "Email address's domain name can not be converted to ASCII via punycode: " + e;
              }
            } else {
              addr[1] = unescapeComponent(addr[1], options).toLowerCase();
            }
            to[_x2] = addr.join("@");
          }
          return mailtoComponents;
        },
        serialize: function serialize$$1(mailtoComponents, options) {
          var components = mailtoComponents;
          var to = toArray(mailtoComponents.to);
          if (to) {
            for (var x2 = 0, xl = to.length; x2 < xl; ++x2) {
              var toAddr = String(to[x2]);
              var atIdx = toAddr.lastIndexOf("@");
              var localPart = toAddr.slice(0, atIdx).replace(PCT_ENCODED, decodeUnreserved).replace(PCT_ENCODED, toUpperCase).replace(NOT_LOCAL_PART, pctEncChar);
              var domain = toAddr.slice(atIdx + 1);
              try {
                domain = !options.iri ? punycode.toASCII(unescapeComponent(domain, options).toLowerCase()) : punycode.toUnicode(domain);
              } catch (e) {
                components.error = components.error || "Email address's domain name can not be converted to " + (!options.iri ? "ASCII" : "Unicode") + " via punycode: " + e;
              }
              to[x2] = localPart + "@" + domain;
            }
            components.path = to.join(",");
          }
          var headers = mailtoComponents.headers = mailtoComponents.headers || {};
          if (mailtoComponents.subject) headers["subject"] = mailtoComponents.subject;
          if (mailtoComponents.body) headers["body"] = mailtoComponents.body;
          var fields = [];
          for (var name in headers) {
            if (headers[name] !== O2[name]) {
              fields.push(name.replace(PCT_ENCODED, decodeUnreserved).replace(PCT_ENCODED, toUpperCase).replace(NOT_HFNAME, pctEncChar) + "=" + headers[name].replace(PCT_ENCODED, decodeUnreserved).replace(PCT_ENCODED, toUpperCase).replace(NOT_HFVALUE, pctEncChar));
            }
          }
          if (fields.length) {
            components.query = fields.join("&");
          }
          return components;
        }
      };
      var URN_PARSE = /^([^\:]+)\:(.*)/;
      var handler$5 = {
        scheme: "urn",
        parse: function parse$$1(components, options) {
          var matches = components.path && components.path.match(URN_PARSE);
          var urnComponents = components;
          if (matches) {
            var scheme = options.scheme || urnComponents.scheme || "urn";
            var nid = matches[1].toLowerCase();
            var nss = matches[2];
            var urnScheme = scheme + ":" + (options.nid || nid);
            var schemeHandler = SCHEMES[urnScheme];
            urnComponents.nid = nid;
            urnComponents.nss = nss;
            urnComponents.path = void 0;
            if (schemeHandler) {
              urnComponents = schemeHandler.parse(urnComponents, options);
            }
          } else {
            urnComponents.error = urnComponents.error || "URN can not be parsed.";
          }
          return urnComponents;
        },
        serialize: function serialize$$1(urnComponents, options) {
          var scheme = options.scheme || urnComponents.scheme || "urn";
          var nid = urnComponents.nid;
          var urnScheme = scheme + ":" + (options.nid || nid);
          var schemeHandler = SCHEMES[urnScheme];
          if (schemeHandler) {
            urnComponents = schemeHandler.serialize(urnComponents, options);
          }
          var uriComponents = urnComponents;
          var nss = urnComponents.nss;
          uriComponents.path = (nid || options.nid) + ":" + nss;
          return uriComponents;
        }
      };
      var UUID = /^[0-9A-Fa-f]{8}(?:\-[0-9A-Fa-f]{4}){3}\-[0-9A-Fa-f]{12}$/;
      var handler$6 = {
        scheme: "urn:uuid",
        parse: function parse2(urnComponents, options) {
          var uuidComponents = urnComponents;
          uuidComponents.uuid = uuidComponents.nss;
          uuidComponents.nss = void 0;
          if (!options.tolerant && (!uuidComponents.uuid || !uuidComponents.uuid.match(UUID))) {
            uuidComponents.error = uuidComponents.error || "UUID is not valid.";
          }
          return uuidComponents;
        },
        serialize: function serialize2(uuidComponents, options) {
          var urnComponents = uuidComponents;
          urnComponents.nss = (uuidComponents.uuid || "").toLowerCase();
          return urnComponents;
        }
      };
      SCHEMES[handler.scheme] = handler;
      SCHEMES[handler$1.scheme] = handler$1;
      SCHEMES[handler$2.scheme] = handler$2;
      SCHEMES[handler$3.scheme] = handler$3;
      SCHEMES[handler$4.scheme] = handler$4;
      SCHEMES[handler$5.scheme] = handler$5;
      SCHEMES[handler$6.scheme] = handler$6;
      exports3.SCHEMES = SCHEMES;
      exports3.pctEncChar = pctEncChar;
      exports3.pctDecChars = pctDecChars;
      exports3.parse = parse;
      exports3.removeDotSegments = removeDotSegments;
      exports3.serialize = serialize;
      exports3.resolveComponents = resolveComponents;
      exports3.resolve = resolve2;
      exports3.normalize = normalize;
      exports3.equal = equal;
      exports3.escapeComponent = escapeComponent;
      exports3.unescapeComponent = unescapeComponent;
      Object.defineProperty(exports3, "__esModule", { value: true });
    }));
  }
});

// node_modules/fast-deep-equal/index.js
var require_fast_deep_equal = __commonJS({
  "node_modules/fast-deep-equal/index.js"(exports2, module2) {
    "use strict";
    module2.exports = function equal(a, b2) {
      if (a === b2) return true;
      if (a && b2 && typeof a == "object" && typeof b2 == "object") {
        if (a.constructor !== b2.constructor) return false;
        var length, i2, keys;
        if (Array.isArray(a)) {
          length = a.length;
          if (length != b2.length) return false;
          for (i2 = length; i2-- !== 0; )
            if (!equal(a[i2], b2[i2])) return false;
          return true;
        }
        if (a.constructor === RegExp) return a.source === b2.source && a.flags === b2.flags;
        if (a.valueOf !== Object.prototype.valueOf) return a.valueOf() === b2.valueOf();
        if (a.toString !== Object.prototype.toString) return a.toString() === b2.toString();
        keys = Object.keys(a);
        length = keys.length;
        if (length !== Object.keys(b2).length) return false;
        for (i2 = length; i2-- !== 0; )
          if (!Object.prototype.hasOwnProperty.call(b2, keys[i2])) return false;
        for (i2 = length; i2-- !== 0; ) {
          var key = keys[i2];
          if (!equal(a[key], b2[key])) return false;
        }
        return true;
      }
      return a !== a && b2 !== b2;
    };
  }
});

// node_modules/ajv/lib/compile/ucs2length.js
var require_ucs2length = __commonJS({
  "node_modules/ajv/lib/compile/ucs2length.js"(exports2, module2) {
    "use strict";
    module2.exports = function ucs2length(str) {
      var length = 0, len = str.length, pos = 0, value;
      while (pos < len) {
        length++;
        value = str.charCodeAt(pos++);
        if (value >= 55296 && value <= 56319 && pos < len) {
          value = str.charCodeAt(pos);
          if ((value & 64512) == 56320) pos++;
        }
      }
      return length;
    };
  }
});

// node_modules/ajv/lib/compile/util.js
var require_util = __commonJS({
  "node_modules/ajv/lib/compile/util.js"(exports2, module2) {
    "use strict";
    module2.exports = {
      copy,
      checkDataType,
      checkDataTypes,
      coerceToTypes,
      toHash,
      getProperty,
      escapeQuotes,
      equal: require_fast_deep_equal(),
      ucs2length: require_ucs2length(),
      varOccurences,
      varReplace,
      schemaHasRules,
      schemaHasRulesExcept,
      schemaUnknownRules,
      toQuotedString,
      getPathExpr,
      getPath,
      getData,
      unescapeFragment,
      unescapeJsonPointer,
      escapeFragment,
      escapeJsonPointer
    };
    function copy(o, to) {
      to = to || {};
      for (var key in o) to[key] = o[key];
      return to;
    }
    function checkDataType(dataType, data, strictNumbers, negate) {
      var EQUAL = negate ? " !== " : " === ", AND = negate ? " || " : " && ", OK = negate ? "!" : "", NOT = negate ? "" : "!";
      switch (dataType) {
        case "null":
          return data + EQUAL + "null";
        case "array":
          return OK + "Array.isArray(" + data + ")";
        case "object":
          return "(" + OK + data + AND + "typeof " + data + EQUAL + '"object"' + AND + NOT + "Array.isArray(" + data + "))";
        case "integer":
          return "(typeof " + data + EQUAL + '"number"' + AND + NOT + "(" + data + " % 1)" + AND + data + EQUAL + data + (strictNumbers ? AND + OK + "isFinite(" + data + ")" : "") + ")";
        case "number":
          return "(typeof " + data + EQUAL + '"' + dataType + '"' + (strictNumbers ? AND + OK + "isFinite(" + data + ")" : "") + ")";
        default:
          return "typeof " + data + EQUAL + '"' + dataType + '"';
      }
    }
    function checkDataTypes(dataTypes, data, strictNumbers) {
      switch (dataTypes.length) {
        case 1:
          return checkDataType(dataTypes[0], data, strictNumbers, true);
        default:
          var code = "";
          var types = toHash(dataTypes);
          if (types.array && types.object) {
            code = types.null ? "(" : "(!" + data + " || ";
            code += "typeof " + data + ' !== "object")';
            delete types.null;
            delete types.array;
            delete types.object;
          }
          if (types.number) delete types.integer;
          for (var t in types)
            code += (code ? " && " : "") + checkDataType(t, data, strictNumbers, true);
          return code;
      }
    }
    var COERCE_TO_TYPES = toHash(["string", "number", "integer", "boolean", "null"]);
    function coerceToTypes(optionCoerceTypes, dataTypes) {
      if (Array.isArray(dataTypes)) {
        var types = [];
        for (var i2 = 0; i2 < dataTypes.length; i2++) {
          var t = dataTypes[i2];
          if (COERCE_TO_TYPES[t]) types[types.length] = t;
          else if (optionCoerceTypes === "array" && t === "array") types[types.length] = t;
        }
        if (types.length) return types;
      } else if (COERCE_TO_TYPES[dataTypes]) {
        return [dataTypes];
      } else if (optionCoerceTypes === "array" && dataTypes === "array") {
        return ["array"];
      }
    }
    function toHash(arr) {
      var hash = {};
      for (var i2 = 0; i2 < arr.length; i2++) hash[arr[i2]] = true;
      return hash;
    }
    var IDENTIFIER = /^[a-z$_][a-z$_0-9]*$/i;
    var SINGLE_QUOTE = /'|\\/g;
    function getProperty(key) {
      return typeof key == "number" ? "[" + key + "]" : IDENTIFIER.test(key) ? "." + key : "['" + escapeQuotes(key) + "']";
    }
    function escapeQuotes(str) {
      return str.replace(SINGLE_QUOTE, "\\$&").replace(/\n/g, "\\n").replace(/\r/g, "\\r").replace(/\f/g, "\\f").replace(/\t/g, "\\t");
    }
    function varOccurences(str, dataVar) {
      dataVar += "[^0-9]";
      var matches = str.match(new RegExp(dataVar, "g"));
      return matches ? matches.length : 0;
    }
    function varReplace(str, dataVar, expr) {
      dataVar += "([^0-9])";
      expr = expr.replace(/\$/g, "$$$$");
      return str.replace(new RegExp(dataVar, "g"), expr + "$1");
    }
    function schemaHasRules(schema, rules) {
      if (typeof schema == "boolean") return !schema;
      for (var key in schema) if (rules[key]) return true;
    }
    function schemaHasRulesExcept(schema, rules, exceptKeyword) {
      if (typeof schema == "boolean") return !schema && exceptKeyword != "not";
      for (var key in schema) if (key != exceptKeyword && rules[key]) return true;
    }
    function schemaUnknownRules(schema, rules) {
      if (typeof schema == "boolean") return;
      for (var key in schema) if (!rules[key]) return key;
    }
    function toQuotedString(str) {
      return "'" + escapeQuotes(str) + "'";
    }
    function getPathExpr(currentPath, expr, jsonPointers, isNumber) {
      var path = jsonPointers ? "'/' + " + expr + (isNumber ? "" : ".replace(/~/g, '~0').replace(/\\//g, '~1')") : isNumber ? "'[' + " + expr + " + ']'" : "'[\\'' + " + expr + " + '\\']'";
      return joinPaths(currentPath, path);
    }
    function getPath(currentPath, prop, jsonPointers) {
      var path = jsonPointers ? toQuotedString("/" + escapeJsonPointer(prop)) : toQuotedString(getProperty(prop));
      return joinPaths(currentPath, path);
    }
    var JSON_POINTER = /^\/(?:[^~]|~0|~1)*$/;
    var RELATIVE_JSON_POINTER = /^([0-9]+)(#|\/(?:[^~]|~0|~1)*)?$/;
    function getData($data, lvl, paths) {
      var up, jsonPointer, data, matches;
      if ($data === "") return "rootData";
      if ($data[0] == "/") {
        if (!JSON_POINTER.test($data)) throw new Error("Invalid JSON-pointer: " + $data);
        jsonPointer = $data;
        data = "rootData";
      } else {
        matches = $data.match(RELATIVE_JSON_POINTER);
        if (!matches) throw new Error("Invalid JSON-pointer: " + $data);
        up = +matches[1];
        jsonPointer = matches[2];
        if (jsonPointer == "#") {
          if (up >= lvl) throw new Error("Cannot access property/index " + up + " levels up, current level is " + lvl);
          return paths[lvl - up];
        }
        if (up > lvl) throw new Error("Cannot access data " + up + " levels up, current level is " + lvl);
        data = "data" + (lvl - up || "");
        if (!jsonPointer) return data;
      }
      var expr = data;
      var segments = jsonPointer.split("/");
      for (var i2 = 0; i2 < segments.length; i2++) {
        var segment = segments[i2];
        if (segment) {
          data += getProperty(unescapeJsonPointer(segment));
          expr += " && " + data;
        }
      }
      return expr;
    }
    function joinPaths(a, b2) {
      if (a == '""') return b2;
      return (a + " + " + b2).replace(/([^\\])' \+ '/g, "$1");
    }
    function unescapeFragment(str) {
      return unescapeJsonPointer(decodeURIComponent(str));
    }
    function escapeFragment(str) {
      return encodeURIComponent(escapeJsonPointer(str));
    }
    function escapeJsonPointer(str) {
      return str.replace(/~/g, "~0").replace(/\//g, "~1");
    }
    function unescapeJsonPointer(str) {
      return str.replace(/~1/g, "/").replace(/~0/g, "~");
    }
  }
});

// node_modules/ajv/lib/compile/schema_obj.js
var require_schema_obj = __commonJS({
  "node_modules/ajv/lib/compile/schema_obj.js"(exports2, module2) {
    "use strict";
    var util = require_util();
    module2.exports = SchemaObject;
    function SchemaObject(obj) {
      util.copy(obj, this);
    }
  }
});

// node_modules/json-schema-traverse/index.js
var require_json_schema_traverse = __commonJS({
  "node_modules/json-schema-traverse/index.js"(exports2, module2) {
    "use strict";
    var traverse = module2.exports = function(schema, opts, cb) {
      if (typeof opts == "function") {
        cb = opts;
        opts = {};
      }
      cb = opts.cb || cb;
      var pre = typeof cb == "function" ? cb : cb.pre || function() {
      };
      var post = cb.post || function() {
      };
      _traverse(opts, pre, post, schema, "", schema);
    };
    traverse.keywords = {
      additionalItems: true,
      items: true,
      contains: true,
      additionalProperties: true,
      propertyNames: true,
      not: true
    };
    traverse.arrayKeywords = {
      items: true,
      allOf: true,
      anyOf: true,
      oneOf: true
    };
    traverse.propsKeywords = {
      definitions: true,
      properties: true,
      patternProperties: true,
      dependencies: true
    };
    traverse.skipKeywords = {
      default: true,
      enum: true,
      const: true,
      required: true,
      maximum: true,
      minimum: true,
      exclusiveMaximum: true,
      exclusiveMinimum: true,
      multipleOf: true,
      maxLength: true,
      minLength: true,
      pattern: true,
      format: true,
      maxItems: true,
      minItems: true,
      uniqueItems: true,
      maxProperties: true,
      minProperties: true
    };
    function _traverse(opts, pre, post, schema, jsonPtr, rootSchema, parentJsonPtr, parentKeyword, parentSchema, keyIndex) {
      if (schema && typeof schema == "object" && !Array.isArray(schema)) {
        pre(schema, jsonPtr, rootSchema, parentJsonPtr, parentKeyword, parentSchema, keyIndex);
        for (var key in schema) {
          var sch = schema[key];
          if (Array.isArray(sch)) {
            if (key in traverse.arrayKeywords) {
              for (var i2 = 0; i2 < sch.length; i2++)
                _traverse(opts, pre, post, sch[i2], jsonPtr + "/" + key + "/" + i2, rootSchema, jsonPtr, key, schema, i2);
            }
          } else if (key in traverse.propsKeywords) {
            if (sch && typeof sch == "object") {
              for (var prop in sch)
                _traverse(opts, pre, post, sch[prop], jsonPtr + "/" + key + "/" + escapeJsonPtr(prop), rootSchema, jsonPtr, key, schema, prop);
            }
          } else if (key in traverse.keywords || opts.allKeys && !(key in traverse.skipKeywords)) {
            _traverse(opts, pre, post, sch, jsonPtr + "/" + key, rootSchema, jsonPtr, key, schema);
          }
        }
        post(schema, jsonPtr, rootSchema, parentJsonPtr, parentKeyword, parentSchema, keyIndex);
      }
    }
    function escapeJsonPtr(str) {
      return str.replace(/~/g, "~0").replace(/\//g, "~1");
    }
  }
});

// node_modules/ajv/lib/compile/resolve.js
var require_resolve = __commonJS({
  "node_modules/ajv/lib/compile/resolve.js"(exports2, module2) {
    "use strict";
    var URI = require_uri_all();
    var equal = require_fast_deep_equal();
    var util = require_util();
    var SchemaObject = require_schema_obj();
    var traverse = require_json_schema_traverse();
    module2.exports = resolve2;
    resolve2.normalizeId = normalizeId;
    resolve2.fullPath = getFullPath;
    resolve2.url = resolveUrl;
    resolve2.ids = resolveIds;
    resolve2.inlineRef = inlineRef;
    resolve2.schema = resolveSchema;
    function resolve2(compile, root, ref) {
      var refVal = this._refs[ref];
      if (typeof refVal == "string") {
        if (this._refs[refVal]) refVal = this._refs[refVal];
        else return resolve2.call(this, compile, root, refVal);
      }
      refVal = refVal || this._schemas[ref];
      if (refVal instanceof SchemaObject) {
        return inlineRef(refVal.schema, this._opts.inlineRefs) ? refVal.schema : refVal.validate || this._compile(refVal);
      }
      var res = resolveSchema.call(this, root, ref);
      var schema, v, baseId;
      if (res) {
        schema = res.schema;
        root = res.root;
        baseId = res.baseId;
      }
      if (schema instanceof SchemaObject) {
        v = schema.validate || compile.call(this, schema.schema, root, void 0, baseId);
      } else if (schema !== void 0) {
        v = inlineRef(schema, this._opts.inlineRefs) ? schema : compile.call(this, schema, root, void 0, baseId);
      }
      return v;
    }
    function resolveSchema(root, ref) {
      var p = URI.parse(ref), refPath = _getFullPath(p), baseId = getFullPath(this._getId(root.schema));
      if (Object.keys(root.schema).length === 0 || refPath !== baseId) {
        var id = normalizeId(refPath);
        var refVal = this._refs[id];
        if (typeof refVal == "string") {
          return resolveRecursive.call(this, root, refVal, p);
        } else if (refVal instanceof SchemaObject) {
          if (!refVal.validate) this._compile(refVal);
          root = refVal;
        } else {
          refVal = this._schemas[id];
          if (refVal instanceof SchemaObject) {
            if (!refVal.validate) this._compile(refVal);
            if (id == normalizeId(ref))
              return { schema: refVal, root, baseId };
            root = refVal;
          } else {
            return;
          }
        }
        if (!root.schema) return;
        baseId = getFullPath(this._getId(root.schema));
      }
      return getJsonPointer.call(this, p, baseId, root.schema, root);
    }
    function resolveRecursive(root, ref, parsedRef) {
      var res = resolveSchema.call(this, root, ref);
      if (res) {
        var schema = res.schema;
        var baseId = res.baseId;
        root = res.root;
        var id = this._getId(schema);
        if (id) baseId = resolveUrl(baseId, id);
        return getJsonPointer.call(this, parsedRef, baseId, schema, root);
      }
    }
    var PREVENT_SCOPE_CHANGE = util.toHash(["properties", "patternProperties", "enum", "dependencies", "definitions"]);
    function getJsonPointer(parsedRef, baseId, schema, root) {
      parsedRef.fragment = parsedRef.fragment || "";
      if (parsedRef.fragment.slice(0, 1) != "/") return;
      var parts = parsedRef.fragment.split("/");
      for (var i2 = 1; i2 < parts.length; i2++) {
        var part = parts[i2];
        if (part) {
          part = util.unescapeFragment(part);
          schema = schema[part];
          if (schema === void 0) break;
          var id;
          if (!PREVENT_SCOPE_CHANGE[part]) {
            id = this._getId(schema);
            if (id) baseId = resolveUrl(baseId, id);
            if (schema.$ref) {
              var $ref = resolveUrl(baseId, schema.$ref);
              var res = resolveSchema.call(this, root, $ref);
              if (res) {
                schema = res.schema;
                root = res.root;
                baseId = res.baseId;
              }
            }
          }
        }
      }
      if (schema !== void 0 && schema !== root.schema)
        return { schema, root, baseId };
    }
    var SIMPLE_INLINED = util.toHash([
      "type",
      "format",
      "pattern",
      "maxLength",
      "minLength",
      "maxProperties",
      "minProperties",
      "maxItems",
      "minItems",
      "maximum",
      "minimum",
      "uniqueItems",
      "multipleOf",
      "required",
      "enum"
    ]);
    function inlineRef(schema, limit) {
      if (limit === false) return false;
      if (limit === void 0 || limit === true) return checkNoRef(schema);
      else if (limit) return countKeys(schema) <= limit;
    }
    function checkNoRef(schema) {
      var item;
      if (Array.isArray(schema)) {
        for (var i2 = 0; i2 < schema.length; i2++) {
          item = schema[i2];
          if (typeof item == "object" && !checkNoRef(item)) return false;
        }
      } else {
        for (var key in schema) {
          if (key == "$ref") return false;
          item = schema[key];
          if (typeof item == "object" && !checkNoRef(item)) return false;
        }
      }
      return true;
    }
    function countKeys(schema) {
      var count = 0, item;
      if (Array.isArray(schema)) {
        for (var i2 = 0; i2 < schema.length; i2++) {
          item = schema[i2];
          if (typeof item == "object") count += countKeys(item);
          if (count == Infinity) return Infinity;
        }
      } else {
        for (var key in schema) {
          if (key == "$ref") return Infinity;
          if (SIMPLE_INLINED[key]) {
            count++;
          } else {
            item = schema[key];
            if (typeof item == "object") count += countKeys(item) + 1;
            if (count == Infinity) return Infinity;
          }
        }
      }
      return count;
    }
    function getFullPath(id, normalize) {
      if (normalize !== false) id = normalizeId(id);
      var p = URI.parse(id);
      return _getFullPath(p);
    }
    function _getFullPath(p) {
      return URI.serialize(p).split("#")[0] + "#";
    }
    var TRAILING_SLASH_HASH = /#\/?$/;
    function normalizeId(id) {
      return id ? id.replace(TRAILING_SLASH_HASH, "") : "";
    }
    function resolveUrl(baseId, id) {
      id = normalizeId(id);
      return URI.resolve(baseId, id);
    }
    function resolveIds(schema) {
      var schemaId = normalizeId(this._getId(schema));
      var baseIds = { "": schemaId };
      var fullPaths = { "": getFullPath(schemaId, false) };
      var localRefs = {};
      var self = this;
      traverse(schema, { allKeys: true }, function(sch, jsonPtr, rootSchema, parentJsonPtr, parentKeyword, parentSchema, keyIndex) {
        if (jsonPtr === "") return;
        var id = self._getId(sch);
        var baseId = baseIds[parentJsonPtr];
        var fullPath = fullPaths[parentJsonPtr] + "/" + parentKeyword;
        if (keyIndex !== void 0)
          fullPath += "/" + (typeof keyIndex == "number" ? keyIndex : util.escapeFragment(keyIndex));
        if (typeof id == "string") {
          id = baseId = normalizeId(baseId ? URI.resolve(baseId, id) : id);
          var refVal = self._refs[id];
          if (typeof refVal == "string") refVal = self._refs[refVal];
          if (refVal && refVal.schema) {
            if (!equal(sch, refVal.schema))
              throw new Error('id "' + id + '" resolves to more than one schema');
          } else if (id != normalizeId(fullPath)) {
            if (id[0] == "#") {
              if (localRefs[id] && !equal(sch, localRefs[id]))
                throw new Error('id "' + id + '" resolves to more than one schema');
              localRefs[id] = sch;
            } else {
              self._refs[id] = fullPath;
            }
          }
        }
        baseIds[jsonPtr] = baseId;
        fullPaths[jsonPtr] = fullPath;
      });
      return localRefs;
    }
  }
});

// node_modules/ajv/lib/compile/error_classes.js
var require_error_classes = __commonJS({
  "node_modules/ajv/lib/compile/error_classes.js"(exports2, module2) {
    "use strict";
    var resolve2 = require_resolve();
    module2.exports = {
      Validation: errorSubclass(ValidationError),
      MissingRef: errorSubclass(MissingRefError)
    };
    function ValidationError(errors) {
      this.message = "validation failed";
      this.errors = errors;
      this.ajv = this.validation = true;
    }
    MissingRefError.message = function(baseId, ref) {
      return "can't resolve reference " + ref + " from id " + baseId;
    };
    function MissingRefError(baseId, ref, message) {
      this.message = message || MissingRefError.message(baseId, ref);
      this.missingRef = resolve2.url(baseId, ref);
      this.missingSchema = resolve2.normalizeId(resolve2.fullPath(this.missingRef));
    }
    function errorSubclass(Subclass) {
      Subclass.prototype = Object.create(Error.prototype);
      Subclass.prototype.constructor = Subclass;
      return Subclass;
    }
  }
});

// node_modules/fast-json-stable-stringify/index.js
var require_fast_json_stable_stringify = __commonJS({
  "node_modules/fast-json-stable-stringify/index.js"(exports2, module2) {
    "use strict";
    module2.exports = function(data, opts) {
      if (!opts) opts = {};
      if (typeof opts === "function") opts = { cmp: opts };
      var cycles = typeof opts.cycles === "boolean" ? opts.cycles : false;
      var cmp = opts.cmp && /* @__PURE__ */ (function(f) {
        return function(node) {
          return function(a, b2) {
            var aobj = { key: a, value: node[a] };
            var bobj = { key: b2, value: node[b2] };
            return f(aobj, bobj);
          };
        };
      })(opts.cmp);
      var seen = [];
      return (function stringify(node) {
        if (node && node.toJSON && typeof node.toJSON === "function") {
          node = node.toJSON();
        }
        if (node === void 0) return;
        if (typeof node == "number") return isFinite(node) ? "" + node : "null";
        if (typeof node !== "object") return JSON.stringify(node);
        var i2, out;
        if (Array.isArray(node)) {
          out = "[";
          for (i2 = 0; i2 < node.length; i2++) {
            if (i2) out += ",";
            out += stringify(node[i2]) || "null";
          }
          return out + "]";
        }
        if (node === null) return "null";
        if (seen.indexOf(node) !== -1) {
          if (cycles) return JSON.stringify("__cycle__");
          throw new TypeError("Converting circular structure to JSON");
        }
        var seenIndex = seen.push(node) - 1;
        var keys = Object.keys(node).sort(cmp && cmp(node));
        out = "";
        for (i2 = 0; i2 < keys.length; i2++) {
          var key = keys[i2];
          var value = stringify(node[key]);
          if (!value) continue;
          if (out) out += ",";
          out += JSON.stringify(key) + ":" + value;
        }
        seen.splice(seenIndex, 1);
        return "{" + out + "}";
      })(data);
    };
  }
});

// node_modules/ajv/lib/dotjs/validate.js
var require_validate = __commonJS({
  "node_modules/ajv/lib/dotjs/validate.js"(exports2, module2) {
    "use strict";
    module2.exports = function generate_validate(it2, $keyword, $ruleType) {
      var out = "";
      var $async = it2.schema.$async === true, $refKeywords = it2.util.schemaHasRulesExcept(it2.schema, it2.RULES.all, "$ref"), $id = it2.self._getId(it2.schema);
      if (it2.opts.strictKeywords) {
        var $unknownKwd = it2.util.schemaUnknownRules(it2.schema, it2.RULES.keywords);
        if ($unknownKwd) {
          var $keywordsMsg = "unknown keyword: " + $unknownKwd;
          if (it2.opts.strictKeywords === "log") it2.logger.warn($keywordsMsg);
          else throw new Error($keywordsMsg);
        }
      }
      if (it2.isTop) {
        out += " var validate = ";
        if ($async) {
          it2.async = true;
          out += "async ";
        }
        out += "function(data, dataPath, parentData, parentDataProperty, rootData) { 'use strict'; ";
        if ($id && (it2.opts.sourceCode || it2.opts.processCode)) {
          out += " " + ("/*# sourceURL=" + $id + " */") + " ";
        }
      }
      if (typeof it2.schema == "boolean" || !($refKeywords || it2.schema.$ref)) {
        var $keyword = "false schema";
        var $lvl = it2.level;
        var $dataLvl = it2.dataLevel;
        var $schema = it2.schema[$keyword];
        var $schemaPath = it2.schemaPath + it2.util.getProperty($keyword);
        var $errSchemaPath = it2.errSchemaPath + "/" + $keyword;
        var $breakOnError = !it2.opts.allErrors;
        var $errorKeyword;
        var $data = "data" + ($dataLvl || "");
        var $valid = "valid" + $lvl;
        if (it2.schema === false) {
          if (it2.isTop) {
            $breakOnError = true;
          } else {
            out += " var " + $valid + " = false; ";
          }
          var $$outStack = $$outStack || [];
          $$outStack.push(out);
          out = "";
          if (it2.createErrors !== false) {
            out += " { keyword: '" + ($errorKeyword || "false schema") + "' , dataPath: (dataPath || '') + " + it2.errorPath + " , schemaPath: " + it2.util.toQuotedString($errSchemaPath) + " , params: {} ";
            if (it2.opts.messages !== false) {
              out += " , message: 'boolean schema is false' ";
            }
            if (it2.opts.verbose) {
              out += " , schema: false , parentSchema: validate.schema" + it2.schemaPath + " , data: " + $data + " ";
            }
            out += " } ";
          } else {
            out += " {} ";
          }
          var __err = out;
          out = $$outStack.pop();
          if (!it2.compositeRule && $breakOnError) {
            if (it2.async) {
              out += " throw new ValidationError([" + __err + "]); ";
            } else {
              out += " validate.errors = [" + __err + "]; return false; ";
            }
          } else {
            out += " var err = " + __err + ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
          }
        } else {
          if (it2.isTop) {
            if ($async) {
              out += " return data; ";
            } else {
              out += " validate.errors = null; return true; ";
            }
          } else {
            out += " var " + $valid + " = true; ";
          }
        }
        if (it2.isTop) {
          out += " }; return validate; ";
        }
        return out;
      }
      if (it2.isTop) {
        var $top = it2.isTop, $lvl = it2.level = 0, $dataLvl = it2.dataLevel = 0, $data = "data";
        it2.rootId = it2.resolve.fullPath(it2.self._getId(it2.root.schema));
        it2.baseId = it2.baseId || it2.rootId;
        delete it2.isTop;
        it2.dataPathArr = [""];
        if (it2.schema.default !== void 0 && it2.opts.useDefaults && it2.opts.strictDefaults) {
          var $defaultMsg = "default is ignored in the schema root";
          if (it2.opts.strictDefaults === "log") it2.logger.warn($defaultMsg);
          else throw new Error($defaultMsg);
        }
        out += " var vErrors = null; ";
        out += " var errors = 0;     ";
        out += " if (rootData === undefined) rootData = data; ";
      } else {
        var $lvl = it2.level, $dataLvl = it2.dataLevel, $data = "data" + ($dataLvl || "");
        if ($id) it2.baseId = it2.resolve.url(it2.baseId, $id);
        if ($async && !it2.async) throw new Error("async schema in sync schema");
        out += " var errs_" + $lvl + " = errors;";
      }
      var $valid = "valid" + $lvl, $breakOnError = !it2.opts.allErrors, $closingBraces1 = "", $closingBraces2 = "";
      var $errorKeyword;
      var $typeSchema = it2.schema.type, $typeIsArray = Array.isArray($typeSchema);
      if ($typeSchema && it2.opts.nullable && it2.schema.nullable === true) {
        if ($typeIsArray) {
          if ($typeSchema.indexOf("null") == -1) $typeSchema = $typeSchema.concat("null");
        } else if ($typeSchema != "null") {
          $typeSchema = [$typeSchema, "null"];
          $typeIsArray = true;
        }
      }
      if ($typeIsArray && $typeSchema.length == 1) {
        $typeSchema = $typeSchema[0];
        $typeIsArray = false;
      }
      if (it2.schema.$ref && $refKeywords) {
        if (it2.opts.extendRefs == "fail") {
          throw new Error('$ref: validation keywords used in schema at path "' + it2.errSchemaPath + '" (see option extendRefs)');
        } else if (it2.opts.extendRefs !== true) {
          $refKeywords = false;
          it2.logger.warn('$ref: keywords ignored in schema at path "' + it2.errSchemaPath + '"');
        }
      }
      if (it2.schema.$comment && it2.opts.$comment) {
        out += " " + it2.RULES.all.$comment.code(it2, "$comment");
      }
      if ($typeSchema) {
        if (it2.opts.coerceTypes) {
          var $coerceToTypes = it2.util.coerceToTypes(it2.opts.coerceTypes, $typeSchema);
        }
        var $rulesGroup = it2.RULES.types[$typeSchema];
        if ($coerceToTypes || $typeIsArray || $rulesGroup === true || $rulesGroup && !$shouldUseGroup($rulesGroup)) {
          var $schemaPath = it2.schemaPath + ".type", $errSchemaPath = it2.errSchemaPath + "/type";
          var $schemaPath = it2.schemaPath + ".type", $errSchemaPath = it2.errSchemaPath + "/type", $method = $typeIsArray ? "checkDataTypes" : "checkDataType";
          out += " if (" + it2.util[$method]($typeSchema, $data, it2.opts.strictNumbers, true) + ") { ";
          if ($coerceToTypes) {
            var $dataType = "dataType" + $lvl, $coerced = "coerced" + $lvl;
            out += " var " + $dataType + " = typeof " + $data + "; var " + $coerced + " = undefined; ";
            if (it2.opts.coerceTypes == "array") {
              out += " if (" + $dataType + " == 'object' && Array.isArray(" + $data + ") && " + $data + ".length == 1) { " + $data + " = " + $data + "[0]; " + $dataType + " = typeof " + $data + "; if (" + it2.util.checkDataType(it2.schema.type, $data, it2.opts.strictNumbers) + ") " + $coerced + " = " + $data + "; } ";
            }
            out += " if (" + $coerced + " !== undefined) ; ";
            var arr1 = $coerceToTypes;
            if (arr1) {
              var $type, $i = -1, l1 = arr1.length - 1;
              while ($i < l1) {
                $type = arr1[$i += 1];
                if ($type == "string") {
                  out += " else if (" + $dataType + " == 'number' || " + $dataType + " == 'boolean') " + $coerced + " = '' + " + $data + "; else if (" + $data + " === null) " + $coerced + " = ''; ";
                } else if ($type == "number" || $type == "integer") {
                  out += " else if (" + $dataType + " == 'boolean' || " + $data + " === null || (" + $dataType + " == 'string' && " + $data + " && " + $data + " == +" + $data + " ";
                  if ($type == "integer") {
                    out += " && !(" + $data + " % 1)";
                  }
                  out += ")) " + $coerced + " = +" + $data + "; ";
                } else if ($type == "boolean") {
                  out += " else if (" + $data + " === 'false' || " + $data + " === 0 || " + $data + " === null) " + $coerced + " = false; else if (" + $data + " === 'true' || " + $data + " === 1) " + $coerced + " = true; ";
                } else if ($type == "null") {
                  out += " else if (" + $data + " === '' || " + $data + " === 0 || " + $data + " === false) " + $coerced + " = null; ";
                } else if (it2.opts.coerceTypes == "array" && $type == "array") {
                  out += " else if (" + $dataType + " == 'string' || " + $dataType + " == 'number' || " + $dataType + " == 'boolean' || " + $data + " == null) " + $coerced + " = [" + $data + "]; ";
                }
              }
            }
            out += " else {   ";
            var $$outStack = $$outStack || [];
            $$outStack.push(out);
            out = "";
            if (it2.createErrors !== false) {
              out += " { keyword: '" + ($errorKeyword || "type") + "' , dataPath: (dataPath || '') + " + it2.errorPath + " , schemaPath: " + it2.util.toQuotedString($errSchemaPath) + " , params: { type: '";
              if ($typeIsArray) {
                out += "" + $typeSchema.join(",");
              } else {
                out += "" + $typeSchema;
              }
              out += "' } ";
              if (it2.opts.messages !== false) {
                out += " , message: 'should be ";
                if ($typeIsArray) {
                  out += "" + $typeSchema.join(",");
                } else {
                  out += "" + $typeSchema;
                }
                out += "' ";
              }
              if (it2.opts.verbose) {
                out += " , schema: validate.schema" + $schemaPath + " , parentSchema: validate.schema" + it2.schemaPath + " , data: " + $data + " ";
              }
              out += " } ";
            } else {
              out += " {} ";
            }
            var __err = out;
            out = $$outStack.pop();
            if (!it2.compositeRule && $breakOnError) {
              if (it2.async) {
                out += " throw new ValidationError([" + __err + "]); ";
              } else {
                out += " validate.errors = [" + __err + "]; return false; ";
              }
            } else {
              out += " var err = " + __err + ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
            }
            out += " } if (" + $coerced + " !== undefined) {  ";
            var $parentData = $dataLvl ? "data" + ($dataLvl - 1 || "") : "parentData", $parentDataProperty = $dataLvl ? it2.dataPathArr[$dataLvl] : "parentDataProperty";
            out += " " + $data + " = " + $coerced + "; ";
            if (!$dataLvl) {
              out += "if (" + $parentData + " !== undefined)";
            }
            out += " " + $parentData + "[" + $parentDataProperty + "] = " + $coerced + "; } ";
          } else {
            var $$outStack = $$outStack || [];
            $$outStack.push(out);
            out = "";
            if (it2.createErrors !== false) {
              out += " { keyword: '" + ($errorKeyword || "type") + "' , dataPath: (dataPath || '') + " + it2.errorPath + " , schemaPath: " + it2.util.toQuotedString($errSchemaPath) + " , params: { type: '";
              if ($typeIsArray) {
                out += "" + $typeSchema.join(",");
              } else {
                out += "" + $typeSchema;
              }
              out += "' } ";
              if (it2.opts.messages !== false) {
                out += " , message: 'should be ";
                if ($typeIsArray) {
                  out += "" + $typeSchema.join(",");
                } else {
                  out += "" + $typeSchema;
                }
                out += "' ";
              }
              if (it2.opts.verbose) {
                out += " , schema: validate.schema" + $schemaPath + " , parentSchema: validate.schema" + it2.schemaPath + " , data: " + $data + " ";
              }
              out += " } ";
            } else {
              out += " {} ";
            }
            var __err = out;
            out = $$outStack.pop();
            if (!it2.compositeRule && $breakOnError) {
              if (it2.async) {
                out += " throw new ValidationError([" + __err + "]); ";
              } else {
                out += " validate.errors = [" + __err + "]; return false; ";
              }
            } else {
              out += " var err = " + __err + ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
            }
          }
          out += " } ";
        }
      }
      if (it2.schema.$ref && !$refKeywords) {
        out += " " + it2.RULES.all.$ref.code(it2, "$ref") + " ";
        if ($breakOnError) {
          out += " } if (errors === ";
          if ($top) {
            out += "0";
          } else {
            out += "errs_" + $lvl;
          }
          out += ") { ";
          $closingBraces2 += "}";
        }
      } else {
        var arr2 = it2.RULES;
        if (arr2) {
          var $rulesGroup, i2 = -1, l2 = arr2.length - 1;
          while (i2 < l2) {
            $rulesGroup = arr2[i2 += 1];
            if ($shouldUseGroup($rulesGroup)) {
              if ($rulesGroup.type) {
                out += " if (" + it2.util.checkDataType($rulesGroup.type, $data, it2.opts.strictNumbers) + ") { ";
              }
              if (it2.opts.useDefaults) {
                if ($rulesGroup.type == "object" && it2.schema.properties) {
                  var $schema = it2.schema.properties, $schemaKeys = Object.keys($schema);
                  var arr3 = $schemaKeys;
                  if (arr3) {
                    var $propertyKey, i3 = -1, l3 = arr3.length - 1;
                    while (i3 < l3) {
                      $propertyKey = arr3[i3 += 1];
                      var $sch = $schema[$propertyKey];
                      if ($sch.default !== void 0) {
                        var $passData = $data + it2.util.getProperty($propertyKey);
                        if (it2.compositeRule) {
                          if (it2.opts.strictDefaults) {
                            var $defaultMsg = "default is ignored for: " + $passData;
                            if (it2.opts.strictDefaults === "log") it2.logger.warn($defaultMsg);
                            else throw new Error($defaultMsg);
                          }
                        } else {
                          out += " if (" + $passData + " === undefined ";
                          if (it2.opts.useDefaults == "empty") {
                            out += " || " + $passData + " === null || " + $passData + " === '' ";
                          }
                          out += " ) " + $passData + " = ";
                          if (it2.opts.useDefaults == "shared") {
                            out += " " + it2.useDefault($sch.default) + " ";
                          } else {
                            out += " " + JSON.stringify($sch.default) + " ";
                          }
                          out += "; ";
                        }
                      }
                    }
                  }
                } else if ($rulesGroup.type == "array" && Array.isArray(it2.schema.items)) {
                  var arr4 = it2.schema.items;
                  if (arr4) {
                    var $sch, $i = -1, l4 = arr4.length - 1;
                    while ($i < l4) {
                      $sch = arr4[$i += 1];
                      if ($sch.default !== void 0) {
                        var $passData = $data + "[" + $i + "]";
                        if (it2.compositeRule) {
                          if (it2.opts.strictDefaults) {
                            var $defaultMsg = "default is ignored for: " + $passData;
                            if (it2.opts.strictDefaults === "log") it2.logger.warn($defaultMsg);
                            else throw new Error($defaultMsg);
                          }
                        } else {
                          out += " if (" + $passData + " === undefined ";
                          if (it2.opts.useDefaults == "empty") {
                            out += " || " + $passData + " === null || " + $passData + " === '' ";
                          }
                          out += " ) " + $passData + " = ";
                          if (it2.opts.useDefaults == "shared") {
                            out += " " + it2.useDefault($sch.default) + " ";
                          } else {
                            out += " " + JSON.stringify($sch.default) + " ";
                          }
                          out += "; ";
                        }
                      }
                    }
                  }
                }
              }
              var arr5 = $rulesGroup.rules;
              if (arr5) {
                var $rule, i5 = -1, l5 = arr5.length - 1;
                while (i5 < l5) {
                  $rule = arr5[i5 += 1];
                  if ($shouldUseRule($rule)) {
                    var $code = $rule.code(it2, $rule.keyword, $rulesGroup.type);
                    if ($code) {
                      out += " " + $code + " ";
                      if ($breakOnError) {
                        $closingBraces1 += "}";
                      }
                    }
                  }
                }
              }
              if ($breakOnError) {
                out += " " + $closingBraces1 + " ";
                $closingBraces1 = "";
              }
              if ($rulesGroup.type) {
                out += " } ";
                if ($typeSchema && $typeSchema === $rulesGroup.type && !$coerceToTypes) {
                  out += " else { ";
                  var $schemaPath = it2.schemaPath + ".type", $errSchemaPath = it2.errSchemaPath + "/type";
                  var $$outStack = $$outStack || [];
                  $$outStack.push(out);
                  out = "";
                  if (it2.createErrors !== false) {
                    out += " { keyword: '" + ($errorKeyword || "type") + "' , dataPath: (dataPath || '') + " + it2.errorPath + " , schemaPath: " + it2.util.toQuotedString($errSchemaPath) + " , params: { type: '";
                    if ($typeIsArray) {
                      out += "" + $typeSchema.join(",");
                    } else {
                      out += "" + $typeSchema;
                    }
                    out += "' } ";
                    if (it2.opts.messages !== false) {
                      out += " , message: 'should be ";
                      if ($typeIsArray) {
                        out += "" + $typeSchema.join(",");
                      } else {
                        out += "" + $typeSchema;
                      }
                      out += "' ";
                    }
                    if (it2.opts.verbose) {
                      out += " , schema: validate.schema" + $schemaPath + " , parentSchema: validate.schema" + it2.schemaPath + " , data: " + $data + " ";
                    }
                    out += " } ";
                  } else {
                    out += " {} ";
                  }
                  var __err = out;
                  out = $$outStack.pop();
                  if (!it2.compositeRule && $breakOnError) {
                    if (it2.async) {
                      out += " throw new ValidationError([" + __err + "]); ";
                    } else {
                      out += " validate.errors = [" + __err + "]; return false; ";
                    }
                  } else {
                    out += " var err = " + __err + ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
                  }
                  out += " } ";
                }
              }
              if ($breakOnError) {
                out += " if (errors === ";
                if ($top) {
                  out += "0";
                } else {
                  out += "errs_" + $lvl;
                }
                out += ") { ";
                $closingBraces2 += "}";
              }
            }
          }
        }
      }
      if ($breakOnError) {
        out += " " + $closingBraces2 + " ";
      }
      if ($top) {
        if ($async) {
          out += " if (errors === 0) return data;           ";
          out += " else throw new ValidationError(vErrors); ";
        } else {
          out += " validate.errors = vErrors; ";
          out += " return errors === 0;       ";
        }
        out += " }; return validate;";
      } else {
        out += " var " + $valid + " = errors === errs_" + $lvl + ";";
      }
      function $shouldUseGroup($rulesGroup2) {
        var rules = $rulesGroup2.rules;
        for (var i4 = 0; i4 < rules.length; i4++)
          if ($shouldUseRule(rules[i4])) return true;
      }
      function $shouldUseRule($rule2) {
        return it2.schema[$rule2.keyword] !== void 0 || $rule2.implements && $ruleImplementsSomeKeyword($rule2);
      }
      function $ruleImplementsSomeKeyword($rule2) {
        var impl = $rule2.implements;
        for (var i4 = 0; i4 < impl.length; i4++)
          if (it2.schema[impl[i4]] !== void 0) return true;
      }
      return out;
    };
  }
});

// node_modules/ajv/lib/compile/index.js
var require_compile = __commonJS({
  "node_modules/ajv/lib/compile/index.js"(exports2, module2) {
    "use strict";
    var resolve2 = require_resolve();
    var util = require_util();
    var errorClasses = require_error_classes();
    var stableStringify = require_fast_json_stable_stringify();
    var validateGenerator = require_validate();
    var ucs2length = util.ucs2length;
    var equal = require_fast_deep_equal();
    var ValidationError = errorClasses.Validation;
    module2.exports = compile;
    function compile(schema, root, localRefs, baseId) {
      var self = this, opts = this._opts, refVal = [void 0], refs = {}, patterns = [], patternsHash = {}, defaults = [], defaultsHash = {}, customRules = [];
      function patternCode(i2, patterns2) {
        var regExpCode = opts.regExp ? "regExp" : "new RegExp";
        return "var pattern" + i2 + " = " + regExpCode + "(" + util.toQuotedString(patterns2[i2]) + ");";
      }
      root = root || { schema, refVal, refs };
      var c = checkCompiling.call(this, schema, root, baseId);
      var compilation = this._compilations[c.index];
      if (c.compiling) return compilation.callValidate = callValidate;
      var formats = this._formats;
      var RULES = this.RULES;
      try {
        var v = localCompile(schema, root, localRefs, baseId);
        compilation.validate = v;
        var cv = compilation.callValidate;
        if (cv) {
          cv.schema = v.schema;
          cv.errors = null;
          cv.refs = v.refs;
          cv.refVal = v.refVal;
          cv.root = v.root;
          cv.$async = v.$async;
          if (opts.sourceCode) cv.source = v.source;
        }
        return v;
      } finally {
        endCompiling.call(this, schema, root, baseId);
      }
      function callValidate() {
        var validate = compilation.validate;
        var result = validate.apply(this, arguments);
        callValidate.errors = validate.errors;
        return result;
      }
      function localCompile(_schema, _root, localRefs2, baseId2) {
        var isRoot = !_root || _root && _root.schema == _schema;
        if (_root.schema != root.schema)
          return compile.call(self, _schema, _root, localRefs2, baseId2);
        var $async = _schema.$async === true;
        var sourceCode = validateGenerator({
          isTop: true,
          schema: _schema,
          isRoot,
          baseId: baseId2,
          root: _root,
          schemaPath: "",
          errSchemaPath: "#",
          errorPath: '""',
          MissingRefError: errorClasses.MissingRef,
          RULES,
          validate: validateGenerator,
          util,
          resolve: resolve2,
          resolveRef,
          usePattern,
          useDefault,
          useCustomRule,
          opts,
          formats,
          logger: self.logger,
          self
        });
        sourceCode = vars(refVal, refValCode) + vars(patterns, patternCode) + vars(defaults, defaultCode) + vars(customRules, customRuleCode) + sourceCode;
        if (opts.processCode) sourceCode = opts.processCode(sourceCode, _schema);
        var validate;
        try {
          var makeValidate = new Function(
            "self",
            "RULES",
            "formats",
            "root",
            "refVal",
            "defaults",
            "customRules",
            "equal",
            "ucs2length",
            "ValidationError",
            "regExp",
            sourceCode
          );
          validate = makeValidate(
            self,
            RULES,
            formats,
            root,
            refVal,
            defaults,
            customRules,
            equal,
            ucs2length,
            ValidationError,
            opts.regExp
          );
          refVal[0] = validate;
        } catch (e) {
          self.logger.error("Error compiling schema, function code:", sourceCode);
          throw e;
        }
        validate.schema = _schema;
        validate.errors = null;
        validate.refs = refs;
        validate.refVal = refVal;
        validate.root = isRoot ? validate : _root;
        if ($async) validate.$async = true;
        if (opts.sourceCode === true) {
          validate.source = {
            code: sourceCode,
            patterns,
            defaults
          };
        }
        return validate;
      }
      function resolveRef(baseId2, ref, isRoot) {
        ref = resolve2.url(baseId2, ref);
        var refIndex = refs[ref];
        var _refVal, refCode;
        if (refIndex !== void 0) {
          _refVal = refVal[refIndex];
          refCode = "refVal[" + refIndex + "]";
          return resolvedRef(_refVal, refCode);
        }
        if (!isRoot && root.refs) {
          var rootRefId = root.refs[ref];
          if (rootRefId !== void 0) {
            _refVal = root.refVal[rootRefId];
            refCode = addLocalRef(ref, _refVal);
            return resolvedRef(_refVal, refCode);
          }
        }
        refCode = addLocalRef(ref);
        var v2 = resolve2.call(self, localCompile, root, ref);
        if (v2 === void 0) {
          var localSchema = localRefs && localRefs[ref];
          if (localSchema) {
            v2 = resolve2.inlineRef(localSchema, opts.inlineRefs) ? localSchema : compile.call(self, localSchema, root, localRefs, baseId2);
          }
        }
        if (v2 === void 0) {
          removeLocalRef(ref);
        } else {
          replaceLocalRef(ref, v2);
          return resolvedRef(v2, refCode);
        }
      }
      function addLocalRef(ref, v2) {
        var refId = refVal.length;
        refVal[refId] = v2;
        refs[ref] = refId;
        return "refVal" + refId;
      }
      function removeLocalRef(ref) {
        delete refs[ref];
      }
      function replaceLocalRef(ref, v2) {
        var refId = refs[ref];
        refVal[refId] = v2;
      }
      function resolvedRef(refVal2, code) {
        return typeof refVal2 == "object" || typeof refVal2 == "boolean" ? { code, schema: refVal2, inline: true } : { code, $async: refVal2 && !!refVal2.$async };
      }
      function usePattern(regexStr) {
        var index = patternsHash[regexStr];
        if (index === void 0) {
          index = patternsHash[regexStr] = patterns.length;
          patterns[index] = regexStr;
        }
        return "pattern" + index;
      }
      function useDefault(value) {
        switch (typeof value) {
          case "boolean":
          case "number":
            return "" + value;
          case "string":
            return util.toQuotedString(value);
          case "object":
            if (value === null) return "null";
            var valueStr = stableStringify(value);
            var index = defaultsHash[valueStr];
            if (index === void 0) {
              index = defaultsHash[valueStr] = defaults.length;
              defaults[index] = value;
            }
            return "default" + index;
        }
      }
      function useCustomRule(rule, schema2, parentSchema, it2) {
        if (self._opts.validateSchema !== false) {
          var deps = rule.definition.dependencies;
          if (deps && !deps.every(function(keyword) {
            return Object.prototype.hasOwnProperty.call(parentSchema, keyword);
          }))
            throw new Error("parent schema must have all required keywords: " + deps.join(","));
          var validateSchema = rule.definition.validateSchema;
          if (validateSchema) {
            var valid = validateSchema(schema2);
            if (!valid) {
              var message = "keyword schema is invalid: " + self.errorsText(validateSchema.errors);
              if (self._opts.validateSchema == "log") self.logger.error(message);
              else throw new Error(message);
            }
          }
        }
        var compile2 = rule.definition.compile, inline = rule.definition.inline, macro = rule.definition.macro;
        var validate;
        if (compile2) {
          validate = compile2.call(self, schema2, parentSchema, it2);
        } else if (macro) {
          validate = macro.call(self, schema2, parentSchema, it2);
          if (opts.validateSchema !== false) self.validateSchema(validate, true);
        } else if (inline) {
          validate = inline.call(self, it2, rule.keyword, schema2, parentSchema);
        } else {
          validate = rule.definition.validate;
          if (!validate) return;
        }
        if (validate === void 0)
          throw new Error('custom keyword "' + rule.keyword + '"failed to compile');
        var index = customRules.length;
        customRules[index] = validate;
        return {
          code: "customRule" + index,
          validate
        };
      }
    }
    function checkCompiling(schema, root, baseId) {
      var index = compIndex.call(this, schema, root, baseId);
      if (index >= 0) return { index, compiling: true };
      index = this._compilations.length;
      this._compilations[index] = {
        schema,
        root,
        baseId
      };
      return { index, compiling: false };
    }
    function endCompiling(schema, root, baseId) {
      var i2 = compIndex.call(this, schema, root, baseId);
      if (i2 >= 0) this._compilations.splice(i2, 1);
    }
    function compIndex(schema, root, baseId) {
      for (var i2 = 0; i2 < this._compilations.length; i2++) {
        var c = this._compilations[i2];
        if (c.schema == schema && c.root == root && c.baseId == baseId) return i2;
      }
      return -1;
    }
    function defaultCode(i2) {
      return "var default" + i2 + " = defaults[" + i2 + "];";
    }
    function refValCode(i2, refVal) {
      return refVal[i2] === void 0 ? "" : "var refVal" + i2 + " = refVal[" + i2 + "];";
    }
    function customRuleCode(i2) {
      return "var customRule" + i2 + " = customRules[" + i2 + "];";
    }
    function vars(arr, statement) {
      if (!arr.length) return "";
      var code = "";
      for (var i2 = 0; i2 < arr.length; i2++)
        code += statement(i2, arr);
      return code;
    }
  }
});

// node_modules/ajv/lib/cache.js
var require_cache = __commonJS({
  "node_modules/ajv/lib/cache.js"(exports2, module2) {
    "use strict";
    var Cache = module2.exports = function Cache2() {
      this._cache = {};
    };
    Cache.prototype.put = function Cache_put(key, value) {
      this._cache[key] = value;
    };
    Cache.prototype.get = function Cache_get(key) {
      return this._cache[key];
    };
    Cache.prototype.del = function Cache_del(key) {
      delete this._cache[key];
    };
    Cache.prototype.clear = function Cache_clear() {
      this._cache = {};
    };
  }
});

// node_modules/ajv/lib/compile/formats.js
var require_formats = __commonJS({
  "node_modules/ajv/lib/compile/formats.js"(exports2, module2) {
    "use strict";
    var util = require_util();
    var DATE = /^(\d\d\d\d)-(\d\d)-(\d\d)$/;
    var DAYS = [0, 31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    var TIME = /^(\d\d):(\d\d):(\d\d)(\.\d+)?(z|[+-]\d\d(?::?\d\d)?)?$/i;
    var HOSTNAME = /^(?=.{1,253}\.?$)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[-0-9a-z]{0,61}[0-9a-z])?)*\.?$/i;
    var URI = /^(?:[a-z][a-z0-9+\-.]*:)(?:\/?\/(?:(?:[a-z0-9\-._~!$&'()*+,;=:]|%[0-9a-f]{2})*@)?(?:\[(?:(?:(?:(?:[0-9a-f]{1,4}:){6}|::(?:[0-9a-f]{1,4}:){5}|(?:[0-9a-f]{1,4})?::(?:[0-9a-f]{1,4}:){4}|(?:(?:[0-9a-f]{1,4}:){0,1}[0-9a-f]{1,4})?::(?:[0-9a-f]{1,4}:){3}|(?:(?:[0-9a-f]{1,4}:){0,2}[0-9a-f]{1,4})?::(?:[0-9a-f]{1,4}:){2}|(?:(?:[0-9a-f]{1,4}:){0,3}[0-9a-f]{1,4})?::[0-9a-f]{1,4}:|(?:(?:[0-9a-f]{1,4}:){0,4}[0-9a-f]{1,4})?::)(?:[0-9a-f]{1,4}:[0-9a-f]{1,4}|(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?))|(?:(?:[0-9a-f]{1,4}:){0,5}[0-9a-f]{1,4})?::[0-9a-f]{1,4}|(?:(?:[0-9a-f]{1,4}:){0,6}[0-9a-f]{1,4})?::)|[Vv][0-9a-f]+\.[a-z0-9\-._~!$&'()*+,;=:]+)\]|(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)|(?:[a-z0-9\-._~!$&'()*+,;=]|%[0-9a-f]{2})*)(?::\d*)?(?:\/(?:[a-z0-9\-._~!$&'()*+,;=:@]|%[0-9a-f]{2})*)*|\/(?:(?:[a-z0-9\-._~!$&'()*+,;=:@]|%[0-9a-f]{2})+(?:\/(?:[a-z0-9\-._~!$&'()*+,;=:@]|%[0-9a-f]{2})*)*)?|(?:[a-z0-9\-._~!$&'()*+,;=:@]|%[0-9a-f]{2})+(?:\/(?:[a-z0-9\-._~!$&'()*+,;=:@]|%[0-9a-f]{2})*)*)(?:\?(?:[a-z0-9\-._~!$&'()*+,;=:@/?]|%[0-9a-f]{2})*)?(?:#(?:[a-z0-9\-._~!$&'()*+,;=:@/?]|%[0-9a-f]{2})*)?$/i;
    var URIREF = /^(?:[a-z][a-z0-9+\-.]*:)?(?:\/?\/(?:(?:[a-z0-9\-._~!$&'()*+,;=:]|%[0-9a-f]{2})*@)?(?:\[(?:(?:(?:(?:[0-9a-f]{1,4}:){6}|::(?:[0-9a-f]{1,4}:){5}|(?:[0-9a-f]{1,4})?::(?:[0-9a-f]{1,4}:){4}|(?:(?:[0-9a-f]{1,4}:){0,1}[0-9a-f]{1,4})?::(?:[0-9a-f]{1,4}:){3}|(?:(?:[0-9a-f]{1,4}:){0,2}[0-9a-f]{1,4})?::(?:[0-9a-f]{1,4}:){2}|(?:(?:[0-9a-f]{1,4}:){0,3}[0-9a-f]{1,4})?::[0-9a-f]{1,4}:|(?:(?:[0-9a-f]{1,4}:){0,4}[0-9a-f]{1,4})?::)(?:[0-9a-f]{1,4}:[0-9a-f]{1,4}|(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?))|(?:(?:[0-9a-f]{1,4}:){0,5}[0-9a-f]{1,4})?::[0-9a-f]{1,4}|(?:(?:[0-9a-f]{1,4}:){0,6}[0-9a-f]{1,4})?::)|[Vv][0-9a-f]+\.[a-z0-9\-._~!$&'()*+,;=:]+)\]|(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)|(?:[a-z0-9\-._~!$&'"()*+,;=]|%[0-9a-f]{2})*)(?::\d*)?(?:\/(?:[a-z0-9\-._~!$&'"()*+,;=:@]|%[0-9a-f]{2})*)*|\/(?:(?:[a-z0-9\-._~!$&'"()*+,;=:@]|%[0-9a-f]{2})+(?:\/(?:[a-z0-9\-._~!$&'"()*+,;=:@]|%[0-9a-f]{2})*)*)?|(?:[a-z0-9\-._~!$&'"()*+,;=:@]|%[0-9a-f]{2})+(?:\/(?:[a-z0-9\-._~!$&'"()*+,;=:@]|%[0-9a-f]{2})*)*)?(?:\?(?:[a-z0-9\-._~!$&'"()*+,;=:@/?]|%[0-9a-f]{2})*)?(?:#(?:[a-z0-9\-._~!$&'"()*+,;=:@/?]|%[0-9a-f]{2})*)?$/i;
    var URITEMPLATE = /^(?:(?:[^\x00-\x20"'<>%\\^`{|}]|%[0-9a-f]{2})|\{[+#./;?&=,!@|]?(?:[a-z0-9_]|%[0-9a-f]{2})+(?::[1-9][0-9]{0,3}|\*)?(?:,(?:[a-z0-9_]|%[0-9a-f]{2})+(?::[1-9][0-9]{0,3}|\*)?)*\})*$/i;
    var URL2 = /^(?:(?:http[s\u017F]?|ftp):\/\/)(?:(?:[\0-\x08\x0E-\x1F!-\x9F\xA1-\u167F\u1681-\u1FFF\u200B-\u2027\u202A-\u202E\u2030-\u205E\u2060-\u2FFF\u3001-\uD7FF\uE000-\uFEFE\uFF00-\uFFFF]|[\uD800-\uDBFF][\uDC00-\uDFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?:[^\uD800-\uDBFF]|^)[\uDC00-\uDFFF])+(?::(?:[\0-\x08\x0E-\x1F!-\x9F\xA1-\u167F\u1681-\u1FFF\u200B-\u2027\u202A-\u202E\u2030-\u205E\u2060-\u2FFF\u3001-\uD7FF\uE000-\uFEFE\uFF00-\uFFFF]|[\uD800-\uDBFF][\uDC00-\uDFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?:[^\uD800-\uDBFF]|^)[\uDC00-\uDFFF])*)?@)?(?:(?!10(?:\.[0-9]{1,3}){3})(?!127(?:\.[0-9]{1,3}){3})(?!169\.254(?:\.[0-9]{1,3}){2})(?!192\.168(?:\.[0-9]{1,3}){2})(?!172\.(?:1[6-9]|2[0-9]|3[01])(?:\.[0-9]{1,3}){2})(?:[1-9][0-9]?|1[0-9][0-9]|2[01][0-9]|22[0-3])(?:\.(?:1?[0-9]{1,2}|2[0-4][0-9]|25[0-5])){2}(?:\.(?:[1-9][0-9]?|1[0-9][0-9]|2[0-4][0-9]|25[0-4]))|(?:(?:(?:[0-9a-z\xA1-\uD7FF\uE000-\uFFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?:[^\uD800-\uDBFF]|^)[\uDC00-\uDFFF])+-)*(?:[0-9a-z\xA1-\uD7FF\uE000-\uFFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?:[^\uD800-\uDBFF]|^)[\uDC00-\uDFFF])+)(?:\.(?:(?:[0-9a-z\xA1-\uD7FF\uE000-\uFFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?:[^\uD800-\uDBFF]|^)[\uDC00-\uDFFF])+-)*(?:[0-9a-z\xA1-\uD7FF\uE000-\uFFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?:[^\uD800-\uDBFF]|^)[\uDC00-\uDFFF])+)*(?:\.(?:(?:[a-z\xA1-\uD7FF\uE000-\uFFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?:[^\uD800-\uDBFF]|^)[\uDC00-\uDFFF]){2,})))(?::[0-9]{2,5})?(?:\/(?:[\0-\x08\x0E-\x1F!-\x9F\xA1-\u167F\u1681-\u1FFF\u200B-\u2027\u202A-\u202E\u2030-\u205E\u2060-\u2FFF\u3001-\uD7FF\uE000-\uFEFE\uFF00-\uFFFF]|[\uD800-\uDBFF][\uDC00-\uDFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?:[^\uD800-\uDBFF]|^)[\uDC00-\uDFFF])*)?$/i;
    var UUID = /^(?:urn:uuid:)?[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
    var JSON_POINTER = /^(?:\/(?:[^~/]|~0|~1)*)*$/;
    var JSON_POINTER_URI_FRAGMENT = /^#(?:\/(?:[a-z0-9_\-.!$&'()*+,;:=@]|%[0-9a-f]{2}|~0|~1)*)*$/i;
    var RELATIVE_JSON_POINTER = /^(?:0|[1-9][0-9]*)(?:#|(?:\/(?:[^~/]|~0|~1)*)*)$/;
    module2.exports = formats;
    function formats(mode) {
      mode = mode == "full" ? "full" : "fast";
      return util.copy(formats[mode], /* @__PURE__ */ Object.create(null));
    }
    formats.fast = {
      // date: http://tools.ietf.org/html/rfc3339#section-5.6
      date: /^\d\d\d\d-[0-1]\d-[0-3]\d$/,
      // date-time: http://tools.ietf.org/html/rfc3339#section-5.6
      time: /^(?:[0-2]\d:[0-5]\d:[0-5]\d|23:59:60)(?:\.\d+)?(?:z|[+-]\d\d(?::?\d\d)?)?$/i,
      "date-time": /^\d\d\d\d-[0-1]\d-[0-3]\d[t\s](?:[0-2]\d:[0-5]\d:[0-5]\d|23:59:60)(?:\.\d+)?(?:z|[+-]\d\d(?::?\d\d)?)$/i,
      // uri: https://github.com/mafintosh/is-my-json-valid/blob/master/formats.js
      uri: /^(?:[a-z][a-z0-9+\-.]*:)(?:\/?\/)?[^\s]*$/i,
      "uri-reference": /^(?:(?:[a-z][a-z0-9+\-.]*:)?\/?\/)?(?:[^\\\s#][^\s#]*)?(?:#[^\\\s]*)?$/i,
      "uri-template": URITEMPLATE,
      url: URL2,
      // email (sources from jsen validator):
      // http://stackoverflow.com/questions/201323/using-a-regular-expression-to-validate-an-email-address#answer-8829363
      // http://www.w3.org/TR/html5/forms.html#valid-e-mail-address (search for 'willful violation')
      email: /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/i,
      hostname: HOSTNAME,
      // optimized https://www.safaribooksonline.com/library/view/regular-expressions-cookbook/9780596802837/ch07s16.html
      ipv4: /^(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)$/,
      // optimized http://stackoverflow.com/questions/53497/regular-expression-that-matches-valid-ipv6-addresses
      ipv6: /^\s*(?:(?:(?:[0-9a-f]{1,4}:){7}(?:[0-9a-f]{1,4}|:))|(?:(?:[0-9a-f]{1,4}:){6}(?::[0-9a-f]{1,4}|(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3})|:))|(?:(?:[0-9a-f]{1,4}:){5}(?:(?:(?::[0-9a-f]{1,4}){1,2})|:(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3})|:))|(?:(?:[0-9a-f]{1,4}:){4}(?:(?:(?::[0-9a-f]{1,4}){1,3})|(?:(?::[0-9a-f]{1,4})?:(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}))|:))|(?:(?:[0-9a-f]{1,4}:){3}(?:(?:(?::[0-9a-f]{1,4}){1,4})|(?:(?::[0-9a-f]{1,4}){0,2}:(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}))|:))|(?:(?:[0-9a-f]{1,4}:){2}(?:(?:(?::[0-9a-f]{1,4}){1,5})|(?:(?::[0-9a-f]{1,4}){0,3}:(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}))|:))|(?:(?:[0-9a-f]{1,4}:){1}(?:(?:(?::[0-9a-f]{1,4}){1,6})|(?:(?::[0-9a-f]{1,4}){0,4}:(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}))|:))|(?::(?:(?:(?::[0-9a-f]{1,4}){1,7})|(?:(?::[0-9a-f]{1,4}){0,5}:(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}))|:)))(?:%.+)?\s*$/i,
      regex,
      // uuid: http://tools.ietf.org/html/rfc4122
      uuid: UUID,
      // JSON-pointer: https://tools.ietf.org/html/rfc6901
      // uri fragment: https://tools.ietf.org/html/rfc3986#appendix-A
      "json-pointer": JSON_POINTER,
      "json-pointer-uri-fragment": JSON_POINTER_URI_FRAGMENT,
      // relative JSON-pointer: http://tools.ietf.org/html/draft-luff-relative-json-pointer-00
      "relative-json-pointer": RELATIVE_JSON_POINTER
    };
    formats.full = {
      date,
      time,
      "date-time": date_time,
      uri,
      "uri-reference": URIREF,
      "uri-template": URITEMPLATE,
      url: URL2,
      email: /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i,
      hostname: HOSTNAME,
      ipv4: /^(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)$/,
      ipv6: /^\s*(?:(?:(?:[0-9a-f]{1,4}:){7}(?:[0-9a-f]{1,4}|:))|(?:(?:[0-9a-f]{1,4}:){6}(?::[0-9a-f]{1,4}|(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3})|:))|(?:(?:[0-9a-f]{1,4}:){5}(?:(?:(?::[0-9a-f]{1,4}){1,2})|:(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3})|:))|(?:(?:[0-9a-f]{1,4}:){4}(?:(?:(?::[0-9a-f]{1,4}){1,3})|(?:(?::[0-9a-f]{1,4})?:(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}))|:))|(?:(?:[0-9a-f]{1,4}:){3}(?:(?:(?::[0-9a-f]{1,4}){1,4})|(?:(?::[0-9a-f]{1,4}){0,2}:(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}))|:))|(?:(?:[0-9a-f]{1,4}:){2}(?:(?:(?::[0-9a-f]{1,4}){1,5})|(?:(?::[0-9a-f]{1,4}){0,3}:(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}))|:))|(?:(?:[0-9a-f]{1,4}:){1}(?:(?:(?::[0-9a-f]{1,4}){1,6})|(?:(?::[0-9a-f]{1,4}){0,4}:(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}))|:))|(?::(?:(?:(?::[0-9a-f]{1,4}){1,7})|(?:(?::[0-9a-f]{1,4}){0,5}:(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}))|:)))(?:%.+)?\s*$/i,
      regex,
      uuid: UUID,
      "json-pointer": JSON_POINTER,
      "json-pointer-uri-fragment": JSON_POINTER_URI_FRAGMENT,
      "relative-json-pointer": RELATIVE_JSON_POINTER
    };
    function isLeapYear(year) {
      return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    }
    function date(str) {
      var matches = str.match(DATE);
      if (!matches) return false;
      var year = +matches[1];
      var month = +matches[2];
      var day = +matches[3];
      return month >= 1 && month <= 12 && day >= 1 && day <= (month == 2 && isLeapYear(year) ? 29 : DAYS[month]);
    }
    function time(str, full) {
      var matches = str.match(TIME);
      if (!matches) return false;
      var hour = matches[1];
      var minute = matches[2];
      var second = matches[3];
      var timeZone = matches[5];
      return (hour <= 23 && minute <= 59 && second <= 59 || hour == 23 && minute == 59 && second == 60) && (!full || timeZone);
    }
    var DATE_TIME_SEPARATOR = /t|\s/i;
    function date_time(str) {
      var dateTime = str.split(DATE_TIME_SEPARATOR);
      return dateTime.length == 2 && date(dateTime[0]) && time(dateTime[1], true);
    }
    var NOT_URI_FRAGMENT = /\/|:/;
    function uri(str) {
      return NOT_URI_FRAGMENT.test(str) && URI.test(str);
    }
    var Z_ANCHOR = /[^\\]\\Z/;
    function regex(str) {
      if (Z_ANCHOR.test(str)) return false;
      try {
        new RegExp(str);
        return true;
      } catch (e) {
        return false;
      }
    }
  }
});

// node_modules/ajv/lib/dotjs/ref.js
var require_ref = __commonJS({
  "node_modules/ajv/lib/dotjs/ref.js"(exports2, module2) {
    "use strict";
    module2.exports = function generate_ref(it2, $keyword, $ruleType) {
      var out = " ";
      var $lvl = it2.level;
      var $dataLvl = it2.dataLevel;
      var $schema = it2.schema[$keyword];
      var $errSchemaPath = it2.errSchemaPath + "/" + $keyword;
      var $breakOnError = !it2.opts.allErrors;
      var $data = "data" + ($dataLvl || "");
      var $valid = "valid" + $lvl;
      var $async, $refCode;
      if ($schema == "#" || $schema == "#/") {
        if (it2.isRoot) {
          $async = it2.async;
          $refCode = "validate";
        } else {
          $async = it2.root.schema.$async === true;
          $refCode = "root.refVal[0]";
        }
      } else {
        var $refVal = it2.resolveRef(it2.baseId, $schema, it2.isRoot);
        if ($refVal === void 0) {
          var $message = it2.MissingRefError.message(it2.baseId, $schema);
          if (it2.opts.missingRefs == "fail") {
            it2.logger.error($message);
            var $$outStack = $$outStack || [];
            $$outStack.push(out);
            out = "";
            if (it2.createErrors !== false) {
              out += " { keyword: '$ref' , dataPath: (dataPath || '') + " + it2.errorPath + " , schemaPath: " + it2.util.toQuotedString($errSchemaPath) + " , params: { ref: '" + it2.util.escapeQuotes($schema) + "' } ";
              if (it2.opts.messages !== false) {
                out += " , message: 'can\\'t resolve reference " + it2.util.escapeQuotes($schema) + "' ";
              }
              if (it2.opts.verbose) {
                out += " , schema: " + it2.util.toQuotedString($schema) + " , parentSchema: validate.schema" + it2.schemaPath + " , data: " + $data + " ";
              }
              out += " } ";
            } else {
              out += " {} ";
            }
            var __err = out;
            out = $$outStack.pop();
            if (!it2.compositeRule && $breakOnError) {
              if (it2.async) {
                out += " throw new ValidationError([" + __err + "]); ";
              } else {
                out += " validate.errors = [" + __err + "]; return false; ";
              }
            } else {
              out += " var err = " + __err + ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
            }
            if ($breakOnError) {
              out += " if (false) { ";
            }
          } else if (it2.opts.missingRefs == "ignore") {
            it2.logger.warn($message);
            if ($breakOnError) {
              out += " if (true) { ";
            }
          } else {
            throw new it2.MissingRefError(it2.baseId, $schema, $message);
          }
        } else if ($refVal.inline) {
          var $it = it2.util.copy(it2);
          $it.level++;
          var $nextValid = "valid" + $it.level;
          $it.schema = $refVal.schema;
          $it.schemaPath = "";
          $it.errSchemaPath = $schema;
          var $code = it2.validate($it).replace(/validate\.schema/g, $refVal.code);
          out += " " + $code + " ";
          if ($breakOnError) {
            out += " if (" + $nextValid + ") { ";
          }
        } else {
          $async = $refVal.$async === true || it2.async && $refVal.$async !== false;
          $refCode = $refVal.code;
        }
      }
      if ($refCode) {
        var $$outStack = $$outStack || [];
        $$outStack.push(out);
        out = "";
        if (it2.opts.passContext) {
          out += " " + $refCode + ".call(this, ";
        } else {
          out += " " + $refCode + "( ";
        }
        out += " " + $data + ", (dataPath || '')";
        if (it2.errorPath != '""') {
          out += " + " + it2.errorPath;
        }
        var $parentData = $dataLvl ? "data" + ($dataLvl - 1 || "") : "parentData", $parentDataProperty = $dataLvl ? it2.dataPathArr[$dataLvl] : "parentDataProperty";
        out += " , " + $parentData + " , " + $parentDataProperty + ", rootData)  ";
        var __callValidate = out;
        out = $$outStack.pop();
        if ($async) {
          if (!it2.async) throw new Error("async schema referenced by sync schema");
          if ($breakOnError) {
            out += " var " + $valid + "; ";
          }
          out += " try { await " + __callValidate + "; ";
          if ($breakOnError) {
            out += " " + $valid + " = true; ";
          }
          out += " } catch (e) { if (!(e instanceof ValidationError)) throw e; if (vErrors === null) vErrors = e.errors; else vErrors = vErrors.concat(e.errors); errors = vErrors.length; ";
          if ($breakOnError) {
            out += " " + $valid + " = false; ";
          }
          out += " } ";
          if ($breakOnError) {
            out += " if (" + $valid + ") { ";
          }
        } else {
          out += " if (!" + __callValidate + ") { if (vErrors === null) vErrors = " + $refCode + ".errors; else vErrors = vErrors.concat(" + $refCode + ".errors); errors = vErrors.length; } ";
          if ($breakOnError) {
            out += " else { ";
          }
        }
      }
      return out;
    };
  }
});

// node_modules/ajv/lib/dotjs/allOf.js
var require_allOf = __commonJS({
  "node_modules/ajv/lib/dotjs/allOf.js"(exports2, module2) {
    "use strict";
    module2.exports = function generate_allOf(it2, $keyword, $ruleType) {
      var out = " ";
      var $schema = it2.schema[$keyword];
      var $schemaPath = it2.schemaPath + it2.util.getProperty($keyword);
      var $errSchemaPath = it2.errSchemaPath + "/" + $keyword;
      var $breakOnError = !it2.opts.allErrors;
      var $it = it2.util.copy(it2);
      var $closingBraces = "";
      $it.level++;
      var $nextValid = "valid" + $it.level;
      var $currentBaseId = $it.baseId, $allSchemasEmpty = true;
      var arr1 = $schema;
      if (arr1) {
        var $sch, $i = -1, l1 = arr1.length - 1;
        while ($i < l1) {
          $sch = arr1[$i += 1];
          if (it2.opts.strictKeywords ? typeof $sch == "object" && Object.keys($sch).length > 0 || $sch === false : it2.util.schemaHasRules($sch, it2.RULES.all)) {
            $allSchemasEmpty = false;
            $it.schema = $sch;
            $it.schemaPath = $schemaPath + "[" + $i + "]";
            $it.errSchemaPath = $errSchemaPath + "/" + $i;
            out += "  " + it2.validate($it) + " ";
            $it.baseId = $currentBaseId;
            if ($breakOnError) {
              out += " if (" + $nextValid + ") { ";
              $closingBraces += "}";
            }
          }
        }
      }
      if ($breakOnError) {
        if ($allSchemasEmpty) {
          out += " if (true) { ";
        } else {
          out += " " + $closingBraces.slice(0, -1) + " ";
        }
      }
      return out;
    };
  }
});

// node_modules/ajv/lib/dotjs/anyOf.js
var require_anyOf = __commonJS({
  "node_modules/ajv/lib/dotjs/anyOf.js"(exports2, module2) {
    "use strict";
    module2.exports = function generate_anyOf(it2, $keyword, $ruleType) {
      var out = " ";
      var $lvl = it2.level;
      var $dataLvl = it2.dataLevel;
      var $schema = it2.schema[$keyword];
      var $schemaPath = it2.schemaPath + it2.util.getProperty($keyword);
      var $errSchemaPath = it2.errSchemaPath + "/" + $keyword;
      var $breakOnError = !it2.opts.allErrors;
      var $data = "data" + ($dataLvl || "");
      var $valid = "valid" + $lvl;
      var $errs = "errs__" + $lvl;
      var $it = it2.util.copy(it2);
      var $closingBraces = "";
      $it.level++;
      var $nextValid = "valid" + $it.level;
      var $noEmptySchema = $schema.every(function($sch2) {
        return it2.opts.strictKeywords ? typeof $sch2 == "object" && Object.keys($sch2).length > 0 || $sch2 === false : it2.util.schemaHasRules($sch2, it2.RULES.all);
      });
      if ($noEmptySchema) {
        var $currentBaseId = $it.baseId;
        out += " var " + $errs + " = errors; var " + $valid + " = false;  ";
        var $wasComposite = it2.compositeRule;
        it2.compositeRule = $it.compositeRule = true;
        var arr1 = $schema;
        if (arr1) {
          var $sch, $i = -1, l1 = arr1.length - 1;
          while ($i < l1) {
            $sch = arr1[$i += 1];
            $it.schema = $sch;
            $it.schemaPath = $schemaPath + "[" + $i + "]";
            $it.errSchemaPath = $errSchemaPath + "/" + $i;
            out += "  " + it2.validate($it) + " ";
            $it.baseId = $currentBaseId;
            out += " " + $valid + " = " + $valid + " || " + $nextValid + "; if (!" + $valid + ") { ";
            $closingBraces += "}";
          }
        }
        it2.compositeRule = $it.compositeRule = $wasComposite;
        out += " " + $closingBraces + " if (!" + $valid + ") {   var err =   ";
        if (it2.createErrors !== false) {
          out += " { keyword: 'anyOf' , dataPath: (dataPath || '') + " + it2.errorPath + " , schemaPath: " + it2.util.toQuotedString($errSchemaPath) + " , params: {} ";
          if (it2.opts.messages !== false) {
            out += " , message: 'should match some schema in anyOf' ";
          }
          if (it2.opts.verbose) {
            out += " , schema: validate.schema" + $schemaPath + " , parentSchema: validate.schema" + it2.schemaPath + " , data: " + $data + " ";
          }
          out += " } ";
        } else {
          out += " {} ";
        }
        out += ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
        if (!it2.compositeRule && $breakOnError) {
          if (it2.async) {
            out += " throw new ValidationError(vErrors); ";
          } else {
            out += " validate.errors = vErrors; return false; ";
          }
        }
        out += " } else {  errors = " + $errs + "; if (vErrors !== null) { if (" + $errs + ") vErrors.length = " + $errs + "; else vErrors = null; } ";
        if (it2.opts.allErrors) {
          out += " } ";
        }
      } else {
        if ($breakOnError) {
          out += " if (true) { ";
        }
      }
      return out;
    };
  }
});

// node_modules/ajv/lib/dotjs/comment.js
var require_comment = __commonJS({
  "node_modules/ajv/lib/dotjs/comment.js"(exports2, module2) {
    "use strict";
    module2.exports = function generate_comment(it2, $keyword, $ruleType) {
      var out = " ";
      var $schema = it2.schema[$keyword];
      var $errSchemaPath = it2.errSchemaPath + "/" + $keyword;
      var $breakOnError = !it2.opts.allErrors;
      var $comment = it2.util.toQuotedString($schema);
      if (it2.opts.$comment === true) {
        out += " console.log(" + $comment + ");";
      } else if (typeof it2.opts.$comment == "function") {
        out += " self._opts.$comment(" + $comment + ", " + it2.util.toQuotedString($errSchemaPath) + ", validate.root.schema);";
      }
      return out;
    };
  }
});

// node_modules/ajv/lib/dotjs/const.js
var require_const = __commonJS({
  "node_modules/ajv/lib/dotjs/const.js"(exports2, module2) {
    "use strict";
    module2.exports = function generate_const(it2, $keyword, $ruleType) {
      var out = " ";
      var $lvl = it2.level;
      var $dataLvl = it2.dataLevel;
      var $schema = it2.schema[$keyword];
      var $schemaPath = it2.schemaPath + it2.util.getProperty($keyword);
      var $errSchemaPath = it2.errSchemaPath + "/" + $keyword;
      var $breakOnError = !it2.opts.allErrors;
      var $data = "data" + ($dataLvl || "");
      var $valid = "valid" + $lvl;
      var $isData = it2.opts.$data && $schema && $schema.$data, $schemaValue;
      if ($isData) {
        out += " var schema" + $lvl + " = " + it2.util.getData($schema.$data, $dataLvl, it2.dataPathArr) + "; ";
        $schemaValue = "schema" + $lvl;
      } else {
        $schemaValue = $schema;
      }
      if (!$isData) {
        out += " var schema" + $lvl + " = validate.schema" + $schemaPath + ";";
      }
      out += "var " + $valid + " = equal(" + $data + ", schema" + $lvl + "); if (!" + $valid + ") {   ";
      var $$outStack = $$outStack || [];
      $$outStack.push(out);
      out = "";
      if (it2.createErrors !== false) {
        out += " { keyword: 'const' , dataPath: (dataPath || '') + " + it2.errorPath + " , schemaPath: " + it2.util.toQuotedString($errSchemaPath) + " , params: { allowedValue: schema" + $lvl + " } ";
        if (it2.opts.messages !== false) {
          out += " , message: 'should be equal to constant' ";
        }
        if (it2.opts.verbose) {
          out += " , schema: validate.schema" + $schemaPath + " , parentSchema: validate.schema" + it2.schemaPath + " , data: " + $data + " ";
        }
        out += " } ";
      } else {
        out += " {} ";
      }
      var __err = out;
      out = $$outStack.pop();
      if (!it2.compositeRule && $breakOnError) {
        if (it2.async) {
          out += " throw new ValidationError([" + __err + "]); ";
        } else {
          out += " validate.errors = [" + __err + "]; return false; ";
        }
      } else {
        out += " var err = " + __err + ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
      }
      out += " }";
      if ($breakOnError) {
        out += " else { ";
      }
      return out;
    };
  }
});

// node_modules/ajv/lib/dotjs/contains.js
var require_contains = __commonJS({
  "node_modules/ajv/lib/dotjs/contains.js"(exports2, module2) {
    "use strict";
    module2.exports = function generate_contains(it2, $keyword, $ruleType) {
      var out = " ";
      var $lvl = it2.level;
      var $dataLvl = it2.dataLevel;
      var $schema = it2.schema[$keyword];
      var $schemaPath = it2.schemaPath + it2.util.getProperty($keyword);
      var $errSchemaPath = it2.errSchemaPath + "/" + $keyword;
      var $breakOnError = !it2.opts.allErrors;
      var $data = "data" + ($dataLvl || "");
      var $valid = "valid" + $lvl;
      var $errs = "errs__" + $lvl;
      var $it = it2.util.copy(it2);
      var $closingBraces = "";
      $it.level++;
      var $nextValid = "valid" + $it.level;
      var $idx = "i" + $lvl, $dataNxt = $it.dataLevel = it2.dataLevel + 1, $nextData = "data" + $dataNxt, $currentBaseId = it2.baseId, $nonEmptySchema = it2.opts.strictKeywords ? typeof $schema == "object" && Object.keys($schema).length > 0 || $schema === false : it2.util.schemaHasRules($schema, it2.RULES.all);
      out += "var " + $errs + " = errors;var " + $valid + ";";
      if ($nonEmptySchema) {
        var $wasComposite = it2.compositeRule;
        it2.compositeRule = $it.compositeRule = true;
        $it.schema = $schema;
        $it.schemaPath = $schemaPath;
        $it.errSchemaPath = $errSchemaPath;
        out += " var " + $nextValid + " = false; for (var " + $idx + " = 0; " + $idx + " < " + $data + ".length; " + $idx + "++) { ";
        $it.errorPath = it2.util.getPathExpr(it2.errorPath, $idx, it2.opts.jsonPointers, true);
        var $passData = $data + "[" + $idx + "]";
        $it.dataPathArr[$dataNxt] = $idx;
        var $code = it2.validate($it);
        $it.baseId = $currentBaseId;
        if (it2.util.varOccurences($code, $nextData) < 2) {
          out += " " + it2.util.varReplace($code, $nextData, $passData) + " ";
        } else {
          out += " var " + $nextData + " = " + $passData + "; " + $code + " ";
        }
        out += " if (" + $nextValid + ") break; }  ";
        it2.compositeRule = $it.compositeRule = $wasComposite;
        out += " " + $closingBraces + " if (!" + $nextValid + ") {";
      } else {
        out += " if (" + $data + ".length == 0) {";
      }
      var $$outStack = $$outStack || [];
      $$outStack.push(out);
      out = "";
      if (it2.createErrors !== false) {
        out += " { keyword: 'contains' , dataPath: (dataPath || '') + " + it2.errorPath + " , schemaPath: " + it2.util.toQuotedString($errSchemaPath) + " , params: {} ";
        if (it2.opts.messages !== false) {
          out += " , message: 'should contain a valid item' ";
        }
        if (it2.opts.verbose) {
          out += " , schema: validate.schema" + $schemaPath + " , parentSchema: validate.schema" + it2.schemaPath + " , data: " + $data + " ";
        }
        out += " } ";
      } else {
        out += " {} ";
      }
      var __err = out;
      out = $$outStack.pop();
      if (!it2.compositeRule && $breakOnError) {
        if (it2.async) {
          out += " throw new ValidationError([" + __err + "]); ";
        } else {
          out += " validate.errors = [" + __err + "]; return false; ";
        }
      } else {
        out += " var err = " + __err + ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
      }
      out += " } else { ";
      if ($nonEmptySchema) {
        out += "  errors = " + $errs + "; if (vErrors !== null) { if (" + $errs + ") vErrors.length = " + $errs + "; else vErrors = null; } ";
      }
      if (it2.opts.allErrors) {
        out += " } ";
      }
      return out;
    };
  }
});

// node_modules/ajv/lib/dotjs/dependencies.js
var require_dependencies = __commonJS({
  "node_modules/ajv/lib/dotjs/dependencies.js"(exports2, module2) {
    "use strict";
    module2.exports = function generate_dependencies(it2, $keyword, $ruleType) {
      var out = " ";
      var $lvl = it2.level;
      var $dataLvl = it2.dataLevel;
      var $schema = it2.schema[$keyword];
      var $schemaPath = it2.schemaPath + it2.util.getProperty($keyword);
      var $errSchemaPath = it2.errSchemaPath + "/" + $keyword;
      var $breakOnError = !it2.opts.allErrors;
      var $data = "data" + ($dataLvl || "");
      var $errs = "errs__" + $lvl;
      var $it = it2.util.copy(it2);
      var $closingBraces = "";
      $it.level++;
      var $nextValid = "valid" + $it.level;
      var $schemaDeps = {}, $propertyDeps = {}, $ownProperties = it2.opts.ownProperties;
      for ($property in $schema) {
        if ($property == "__proto__") continue;
        var $sch = $schema[$property];
        var $deps = Array.isArray($sch) ? $propertyDeps : $schemaDeps;
        $deps[$property] = $sch;
      }
      out += "var " + $errs + " = errors;";
      var $currentErrorPath = it2.errorPath;
      out += "var missing" + $lvl + ";";
      for (var $property in $propertyDeps) {
        $deps = $propertyDeps[$property];
        if ($deps.length) {
          out += " if ( " + $data + it2.util.getProperty($property) + " !== undefined ";
          if ($ownProperties) {
            out += " && Object.prototype.hasOwnProperty.call(" + $data + ", '" + it2.util.escapeQuotes($property) + "') ";
          }
          if ($breakOnError) {
            out += " && ( ";
            var arr1 = $deps;
            if (arr1) {
              var $propertyKey, $i = -1, l1 = arr1.length - 1;
              while ($i < l1) {
                $propertyKey = arr1[$i += 1];
                if ($i) {
                  out += " || ";
                }
                var $prop = it2.util.getProperty($propertyKey), $useData = $data + $prop;
                out += " ( ( " + $useData + " === undefined ";
                if ($ownProperties) {
                  out += " || ! Object.prototype.hasOwnProperty.call(" + $data + ", '" + it2.util.escapeQuotes($propertyKey) + "') ";
                }
                out += ") && (missing" + $lvl + " = " + it2.util.toQuotedString(it2.opts.jsonPointers ? $propertyKey : $prop) + ") ) ";
              }
            }
            out += ")) {  ";
            var $propertyPath = "missing" + $lvl, $missingProperty = "' + " + $propertyPath + " + '";
            if (it2.opts._errorDataPathProperty) {
              it2.errorPath = it2.opts.jsonPointers ? it2.util.getPathExpr($currentErrorPath, $propertyPath, true) : $currentErrorPath + " + " + $propertyPath;
            }
            var $$outStack = $$outStack || [];
            $$outStack.push(out);
            out = "";
            if (it2.createErrors !== false) {
              out += " { keyword: 'dependencies' , dataPath: (dataPath || '') + " + it2.errorPath + " , schemaPath: " + it2.util.toQuotedString($errSchemaPath) + " , params: { property: '" + it2.util.escapeQuotes($property) + "', missingProperty: '" + $missingProperty + "', depsCount: " + $deps.length + ", deps: '" + it2.util.escapeQuotes($deps.length == 1 ? $deps[0] : $deps.join(", ")) + "' } ";
              if (it2.opts.messages !== false) {
                out += " , message: 'should have ";
                if ($deps.length == 1) {
                  out += "property " + it2.util.escapeQuotes($deps[0]);
                } else {
                  out += "properties " + it2.util.escapeQuotes($deps.join(", "));
                }
                out += " when property " + it2.util.escapeQuotes($property) + " is present' ";
              }
              if (it2.opts.verbose) {
                out += " , schema: validate.schema" + $schemaPath + " , parentSchema: validate.schema" + it2.schemaPath + " , data: " + $data + " ";
              }
              out += " } ";
            } else {
              out += " {} ";
            }
            var __err = out;
            out = $$outStack.pop();
            if (!it2.compositeRule && $breakOnError) {
              if (it2.async) {
                out += " throw new ValidationError([" + __err + "]); ";
              } else {
                out += " validate.errors = [" + __err + "]; return false; ";
              }
            } else {
              out += " var err = " + __err + ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
            }
          } else {
            out += " ) { ";
            var arr2 = $deps;
            if (arr2) {
              var $propertyKey, i2 = -1, l2 = arr2.length - 1;
              while (i2 < l2) {
                $propertyKey = arr2[i2 += 1];
                var $prop = it2.util.getProperty($propertyKey), $missingProperty = it2.util.escapeQuotes($propertyKey), $useData = $data + $prop;
                if (it2.opts._errorDataPathProperty) {
                  it2.errorPath = it2.util.getPath($currentErrorPath, $propertyKey, it2.opts.jsonPointers);
                }
                out += " if ( " + $useData + " === undefined ";
                if ($ownProperties) {
                  out += " || ! Object.prototype.hasOwnProperty.call(" + $data + ", '" + it2.util.escapeQuotes($propertyKey) + "') ";
                }
                out += ") {  var err =   ";
                if (it2.createErrors !== false) {
                  out += " { keyword: 'dependencies' , dataPath: (dataPath || '') + " + it2.errorPath + " , schemaPath: " + it2.util.toQuotedString($errSchemaPath) + " , params: { property: '" + it2.util.escapeQuotes($property) + "', missingProperty: '" + $missingProperty + "', depsCount: " + $deps.length + ", deps: '" + it2.util.escapeQuotes($deps.length == 1 ? $deps[0] : $deps.join(", ")) + "' } ";
                  if (it2.opts.messages !== false) {
                    out += " , message: 'should have ";
                    if ($deps.length == 1) {
                      out += "property " + it2.util.escapeQuotes($deps[0]);
                    } else {
                      out += "properties " + it2.util.escapeQuotes($deps.join(", "));
                    }
                    out += " when property " + it2.util.escapeQuotes($property) + " is present' ";
                  }
                  if (it2.opts.verbose) {
                    out += " , schema: validate.schema" + $schemaPath + " , parentSchema: validate.schema" + it2.schemaPath + " , data: " + $data + " ";
                  }
                  out += " } ";
                } else {
                  out += " {} ";
                }
                out += ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; } ";
              }
            }
          }
          out += " }   ";
          if ($breakOnError) {
            $closingBraces += "}";
            out += " else { ";
          }
        }
      }
      it2.errorPath = $currentErrorPath;
      var $currentBaseId = $it.baseId;
      for (var $property in $schemaDeps) {
        var $sch = $schemaDeps[$property];
        if (it2.opts.strictKeywords ? typeof $sch == "object" && Object.keys($sch).length > 0 || $sch === false : it2.util.schemaHasRules($sch, it2.RULES.all)) {
          out += " " + $nextValid + " = true; if ( " + $data + it2.util.getProperty($property) + " !== undefined ";
          if ($ownProperties) {
            out += " && Object.prototype.hasOwnProperty.call(" + $data + ", '" + it2.util.escapeQuotes($property) + "') ";
          }
          out += ") { ";
          $it.schema = $sch;
          $it.schemaPath = $schemaPath + it2.util.getProperty($property);
          $it.errSchemaPath = $errSchemaPath + "/" + it2.util.escapeFragment($property);
          out += "  " + it2.validate($it) + " ";
          $it.baseId = $currentBaseId;
          out += " }  ";
          if ($breakOnError) {
            out += " if (" + $nextValid + ") { ";
            $closingBraces += "}";
          }
        }
      }
      if ($breakOnError) {
        out += "   " + $closingBraces + " if (" + $errs + " == errors) {";
      }
      return out;
    };
  }
});

// node_modules/ajv/lib/dotjs/enum.js
var require_enum = __commonJS({
  "node_modules/ajv/lib/dotjs/enum.js"(exports2, module2) {
    "use strict";
    module2.exports = function generate_enum(it2, $keyword, $ruleType) {
      var out = " ";
      var $lvl = it2.level;
      var $dataLvl = it2.dataLevel;
      var $schema = it2.schema[$keyword];
      var $schemaPath = it2.schemaPath + it2.util.getProperty($keyword);
      var $errSchemaPath = it2.errSchemaPath + "/" + $keyword;
      var $breakOnError = !it2.opts.allErrors;
      var $data = "data" + ($dataLvl || "");
      var $valid = "valid" + $lvl;
      var $isData = it2.opts.$data && $schema && $schema.$data, $schemaValue;
      if ($isData) {
        out += " var schema" + $lvl + " = " + it2.util.getData($schema.$data, $dataLvl, it2.dataPathArr) + "; ";
        $schemaValue = "schema" + $lvl;
      } else {
        $schemaValue = $schema;
      }
      var $i = "i" + $lvl, $vSchema = "schema" + $lvl;
      if (!$isData) {
        out += " var " + $vSchema + " = validate.schema" + $schemaPath + ";";
      }
      out += "var " + $valid + ";";
      if ($isData) {
        out += " if (schema" + $lvl + " === undefined) " + $valid + " = true; else if (!Array.isArray(schema" + $lvl + ")) " + $valid + " = false; else {";
      }
      out += "" + $valid + " = false;for (var " + $i + "=0; " + $i + "<" + $vSchema + ".length; " + $i + "++) if (equal(" + $data + ", " + $vSchema + "[" + $i + "])) { " + $valid + " = true; break; }";
      if ($isData) {
        out += "  }  ";
      }
      out += " if (!" + $valid + ") {   ";
      var $$outStack = $$outStack || [];
      $$outStack.push(out);
      out = "";
      if (it2.createErrors !== false) {
        out += " { keyword: 'enum' , dataPath: (dataPath || '') + " + it2.errorPath + " , schemaPath: " + it2.util.toQuotedString($errSchemaPath) + " , params: { allowedValues: schema" + $lvl + " } ";
        if (it2.opts.messages !== false) {
          out += " , message: 'should be equal to one of the allowed values' ";
        }
        if (it2.opts.verbose) {
          out += " , schema: validate.schema" + $schemaPath + " , parentSchema: validate.schema" + it2.schemaPath + " , data: " + $data + " ";
        }
        out += " } ";
      } else {
        out += " {} ";
      }
      var __err = out;
      out = $$outStack.pop();
      if (!it2.compositeRule && $breakOnError) {
        if (it2.async) {
          out += " throw new ValidationError([" + __err + "]); ";
        } else {
          out += " validate.errors = [" + __err + "]; return false; ";
        }
      } else {
        out += " var err = " + __err + ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
      }
      out += " }";
      if ($breakOnError) {
        out += " else { ";
      }
      return out;
    };
  }
});

// node_modules/ajv/lib/dotjs/format.js
var require_format = __commonJS({
  "node_modules/ajv/lib/dotjs/format.js"(exports2, module2) {
    "use strict";
    module2.exports = function generate_format(it2, $keyword, $ruleType) {
      var out = " ";
      var $lvl = it2.level;
      var $dataLvl = it2.dataLevel;
      var $schema = it2.schema[$keyword];
      var $schemaPath = it2.schemaPath + it2.util.getProperty($keyword);
      var $errSchemaPath = it2.errSchemaPath + "/" + $keyword;
      var $breakOnError = !it2.opts.allErrors;
      var $data = "data" + ($dataLvl || "");
      if (it2.opts.format === false) {
        if ($breakOnError) {
          out += " if (true) { ";
        }
        return out;
      }
      var $isData = it2.opts.$data && $schema && $schema.$data, $schemaValue;
      if ($isData) {
        out += " var schema" + $lvl + " = " + it2.util.getData($schema.$data, $dataLvl, it2.dataPathArr) + "; ";
        $schemaValue = "schema" + $lvl;
      } else {
        $schemaValue = $schema;
      }
      var $unknownFormats = it2.opts.unknownFormats, $allowUnknown = Array.isArray($unknownFormats);
      if ($isData) {
        var $format = "format" + $lvl, $isObject = "isObject" + $lvl, $formatType = "formatType" + $lvl;
        out += " var " + $format + " = formats[" + $schemaValue + "]; var " + $isObject + " = typeof " + $format + " == 'object' && !(" + $format + " instanceof RegExp) && " + $format + ".validate; var " + $formatType + " = " + $isObject + " && " + $format + ".type || 'string'; if (" + $isObject + ") { ";
        if (it2.async) {
          out += " var async" + $lvl + " = " + $format + ".async; ";
        }
        out += " " + $format + " = " + $format + ".validate; } if (  ";
        if ($isData) {
          out += " (" + $schemaValue + " !== undefined && typeof " + $schemaValue + " != 'string') || ";
        }
        out += " (";
        if ($unknownFormats != "ignore") {
          out += " (" + $schemaValue + " && !" + $format + " ";
          if ($allowUnknown) {
            out += " && self._opts.unknownFormats.indexOf(" + $schemaValue + ") == -1 ";
          }
          out += ") || ";
        }
        out += " (" + $format + " && " + $formatType + " == '" + $ruleType + "' && !(typeof " + $format + " == 'function' ? ";
        if (it2.async) {
          out += " (async" + $lvl + " ? await " + $format + "(" + $data + ") : " + $format + "(" + $data + ")) ";
        } else {
          out += " " + $format + "(" + $data + ") ";
        }
        out += " : " + $format + ".test(" + $data + "))))) {";
      } else {
        var $format = it2.formats[$schema];
        if (!$format) {
          if ($unknownFormats == "ignore") {
            it2.logger.warn('unknown format "' + $schema + '" ignored in schema at path "' + it2.errSchemaPath + '"');
            if ($breakOnError) {
              out += " if (true) { ";
            }
            return out;
          } else if ($allowUnknown && $unknownFormats.indexOf($schema) >= 0) {
            if ($breakOnError) {
              out += " if (true) { ";
            }
            return out;
          } else {
            throw new Error('unknown format "' + $schema + '" is used in schema at path "' + it2.errSchemaPath + '"');
          }
        }
        var $isObject = typeof $format == "object" && !($format instanceof RegExp) && $format.validate;
        var $formatType = $isObject && $format.type || "string";
        if ($isObject) {
          var $async = $format.async === true;
          $format = $format.validate;
        }
        if ($formatType != $ruleType) {
          if ($breakOnError) {
            out += " if (true) { ";
          }
          return out;
        }
        if ($async) {
          if (!it2.async) throw new Error("async format in sync schema");
          var $formatRef = "formats" + it2.util.getProperty($schema) + ".validate";
          out += " if (!(await " + $formatRef + "(" + $data + "))) { ";
        } else {
          out += " if (! ";
          var $formatRef = "formats" + it2.util.getProperty($schema);
          if ($isObject) $formatRef += ".validate";
          if (typeof $format == "function") {
            out += " " + $formatRef + "(" + $data + ") ";
          } else {
            out += " " + $formatRef + ".test(" + $data + ") ";
          }
          out += ") { ";
        }
      }
      var $$outStack = $$outStack || [];
      $$outStack.push(out);
      out = "";
      if (it2.createErrors !== false) {
        out += " { keyword: 'format' , dataPath: (dataPath || '') + " + it2.errorPath + " , schemaPath: " + it2.util.toQuotedString($errSchemaPath) + " , params: { format:  ";
        if ($isData) {
          out += "" + $schemaValue;
        } else {
          out += "" + it2.util.toQuotedString($schema);
        }
        out += "  } ";
        if (it2.opts.messages !== false) {
          out += ` , message: 'should match format "`;
          if ($isData) {
            out += "' + " + $schemaValue + " + '";
          } else {
            out += "" + it2.util.escapeQuotes($schema);
          }
          out += `"' `;
        }
        if (it2.opts.verbose) {
          out += " , schema:  ";
          if ($isData) {
            out += "validate.schema" + $schemaPath;
          } else {
            out += "" + it2.util.toQuotedString($schema);
          }
          out += "         , parentSchema: validate.schema" + it2.schemaPath + " , data: " + $data + " ";
        }
        out += " } ";
      } else {
        out += " {} ";
      }
      var __err = out;
      out = $$outStack.pop();
      if (!it2.compositeRule && $breakOnError) {
        if (it2.async) {
          out += " throw new ValidationError([" + __err + "]); ";
        } else {
          out += " validate.errors = [" + __err + "]; return false; ";
        }
      } else {
        out += " var err = " + __err + ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
      }
      out += " } ";
      if ($breakOnError) {
        out += " else { ";
      }
      return out;
    };
  }
});

// node_modules/ajv/lib/dotjs/if.js
var require_if = __commonJS({
  "node_modules/ajv/lib/dotjs/if.js"(exports2, module2) {
    "use strict";
    module2.exports = function generate_if(it2, $keyword, $ruleType) {
      var out = " ";
      var $lvl = it2.level;
      var $dataLvl = it2.dataLevel;
      var $schema = it2.schema[$keyword];
      var $schemaPath = it2.schemaPath + it2.util.getProperty($keyword);
      var $errSchemaPath = it2.errSchemaPath + "/" + $keyword;
      var $breakOnError = !it2.opts.allErrors;
      var $data = "data" + ($dataLvl || "");
      var $valid = "valid" + $lvl;
      var $errs = "errs__" + $lvl;
      var $it = it2.util.copy(it2);
      $it.level++;
      var $nextValid = "valid" + $it.level;
      var $thenSch = it2.schema["then"], $elseSch = it2.schema["else"], $thenPresent = $thenSch !== void 0 && (it2.opts.strictKeywords ? typeof $thenSch == "object" && Object.keys($thenSch).length > 0 || $thenSch === false : it2.util.schemaHasRules($thenSch, it2.RULES.all)), $elsePresent = $elseSch !== void 0 && (it2.opts.strictKeywords ? typeof $elseSch == "object" && Object.keys($elseSch).length > 0 || $elseSch === false : it2.util.schemaHasRules($elseSch, it2.RULES.all)), $currentBaseId = $it.baseId;
      if ($thenPresent || $elsePresent) {
        var $ifClause;
        $it.createErrors = false;
        $it.schema = $schema;
        $it.schemaPath = $schemaPath;
        $it.errSchemaPath = $errSchemaPath;
        out += " var " + $errs + " = errors; var " + $valid + " = true;  ";
        var $wasComposite = it2.compositeRule;
        it2.compositeRule = $it.compositeRule = true;
        out += "  " + it2.validate($it) + " ";
        $it.baseId = $currentBaseId;
        $it.createErrors = true;
        out += "  errors = " + $errs + "; if (vErrors !== null) { if (" + $errs + ") vErrors.length = " + $errs + "; else vErrors = null; }  ";
        it2.compositeRule = $it.compositeRule = $wasComposite;
        if ($thenPresent) {
          out += " if (" + $nextValid + ") {  ";
          $it.schema = it2.schema["then"];
          $it.schemaPath = it2.schemaPath + ".then";
          $it.errSchemaPath = it2.errSchemaPath + "/then";
          out += "  " + it2.validate($it) + " ";
          $it.baseId = $currentBaseId;
          out += " " + $valid + " = " + $nextValid + "; ";
          if ($thenPresent && $elsePresent) {
            $ifClause = "ifClause" + $lvl;
            out += " var " + $ifClause + " = 'then'; ";
          } else {
            $ifClause = "'then'";
          }
          out += " } ";
          if ($elsePresent) {
            out += " else { ";
          }
        } else {
          out += " if (!" + $nextValid + ") { ";
        }
        if ($elsePresent) {
          $it.schema = it2.schema["else"];
          $it.schemaPath = it2.schemaPath + ".else";
          $it.errSchemaPath = it2.errSchemaPath + "/else";
          out += "  " + it2.validate($it) + " ";
          $it.baseId = $currentBaseId;
          out += " " + $valid + " = " + $nextValid + "; ";
          if ($thenPresent && $elsePresent) {
            $ifClause = "ifClause" + $lvl;
            out += " var " + $ifClause + " = 'else'; ";
          } else {
            $ifClause = "'else'";
          }
          out += " } ";
        }
        out += " if (!" + $valid + ") {   var err =   ";
        if (it2.createErrors !== false) {
          out += " { keyword: 'if' , dataPath: (dataPath || '') + " + it2.errorPath + " , schemaPath: " + it2.util.toQuotedString($errSchemaPath) + " , params: { failingKeyword: " + $ifClause + " } ";
          if (it2.opts.messages !== false) {
            out += ` , message: 'should match "' + ` + $ifClause + ` + '" schema' `;
          }
          if (it2.opts.verbose) {
            out += " , schema: validate.schema" + $schemaPath + " , parentSchema: validate.schema" + it2.schemaPath + " , data: " + $data + " ";
          }
          out += " } ";
        } else {
          out += " {} ";
        }
        out += ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
        if (!it2.compositeRule && $breakOnError) {
          if (it2.async) {
            out += " throw new ValidationError(vErrors); ";
          } else {
            out += " validate.errors = vErrors; return false; ";
          }
        }
        out += " }   ";
        if ($breakOnError) {
          out += " else { ";
        }
      } else {
        if ($breakOnError) {
          out += " if (true) { ";
        }
      }
      return out;
    };
  }
});

// node_modules/ajv/lib/dotjs/items.js
var require_items = __commonJS({
  "node_modules/ajv/lib/dotjs/items.js"(exports2, module2) {
    "use strict";
    module2.exports = function generate_items(it2, $keyword, $ruleType) {
      var out = " ";
      var $lvl = it2.level;
      var $dataLvl = it2.dataLevel;
      var $schema = it2.schema[$keyword];
      var $schemaPath = it2.schemaPath + it2.util.getProperty($keyword);
      var $errSchemaPath = it2.errSchemaPath + "/" + $keyword;
      var $breakOnError = !it2.opts.allErrors;
      var $data = "data" + ($dataLvl || "");
      var $valid = "valid" + $lvl;
      var $errs = "errs__" + $lvl;
      var $it = it2.util.copy(it2);
      var $closingBraces = "";
      $it.level++;
      var $nextValid = "valid" + $it.level;
      var $idx = "i" + $lvl, $dataNxt = $it.dataLevel = it2.dataLevel + 1, $nextData = "data" + $dataNxt, $currentBaseId = it2.baseId;
      out += "var " + $errs + " = errors;var " + $valid + ";";
      if (Array.isArray($schema)) {
        var $additionalItems = it2.schema.additionalItems;
        if ($additionalItems === false) {
          out += " " + $valid + " = " + $data + ".length <= " + $schema.length + "; ";
          var $currErrSchemaPath = $errSchemaPath;
          $errSchemaPath = it2.errSchemaPath + "/additionalItems";
          out += "  if (!" + $valid + ") {   ";
          var $$outStack = $$outStack || [];
          $$outStack.push(out);
          out = "";
          if (it2.createErrors !== false) {
            out += " { keyword: 'additionalItems' , dataPath: (dataPath || '') + " + it2.errorPath + " , schemaPath: " + it2.util.toQuotedString($errSchemaPath) + " , params: { limit: " + $schema.length + " } ";
            if (it2.opts.messages !== false) {
              out += " , message: 'should NOT have more than " + $schema.length + " items' ";
            }
            if (it2.opts.verbose) {
              out += " , schema: false , parentSchema: validate.schema" + it2.schemaPath + " , data: " + $data + " ";
            }
            out += " } ";
          } else {
            out += " {} ";
          }
          var __err = out;
          out = $$outStack.pop();
          if (!it2.compositeRule && $breakOnError) {
            if (it2.async) {
              out += " throw new ValidationError([" + __err + "]); ";
            } else {
              out += " validate.errors = [" + __err + "]; return false; ";
            }
          } else {
            out += " var err = " + __err + ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
          }
          out += " } ";
          $errSchemaPath = $currErrSchemaPath;
          if ($breakOnError) {
            $closingBraces += "}";
            out += " else { ";
          }
        }
        var arr1 = $schema;
        if (arr1) {
          var $sch, $i = -1, l1 = arr1.length - 1;
          while ($i < l1) {
            $sch = arr1[$i += 1];
            if (it2.opts.strictKeywords ? typeof $sch == "object" && Object.keys($sch).length > 0 || $sch === false : it2.util.schemaHasRules($sch, it2.RULES.all)) {
              out += " " + $nextValid + " = true; if (" + $data + ".length > " + $i + ") { ";
              var $passData = $data + "[" + $i + "]";
              $it.schema = $sch;
              $it.schemaPath = $schemaPath + "[" + $i + "]";
              $it.errSchemaPath = $errSchemaPath + "/" + $i;
              $it.errorPath = it2.util.getPathExpr(it2.errorPath, $i, it2.opts.jsonPointers, true);
              $it.dataPathArr[$dataNxt] = $i;
              var $code = it2.validate($it);
              $it.baseId = $currentBaseId;
              if (it2.util.varOccurences($code, $nextData) < 2) {
                out += " " + it2.util.varReplace($code, $nextData, $passData) + " ";
              } else {
                out += " var " + $nextData + " = " + $passData + "; " + $code + " ";
              }
              out += " }  ";
              if ($breakOnError) {
                out += " if (" + $nextValid + ") { ";
                $closingBraces += "}";
              }
            }
          }
        }
        if (typeof $additionalItems == "object" && (it2.opts.strictKeywords ? typeof $additionalItems == "object" && Object.keys($additionalItems).length > 0 || $additionalItems === false : it2.util.schemaHasRules($additionalItems, it2.RULES.all))) {
          $it.schema = $additionalItems;
          $it.schemaPath = it2.schemaPath + ".additionalItems";
          $it.errSchemaPath = it2.errSchemaPath + "/additionalItems";
          out += " " + $nextValid + " = true; if (" + $data + ".length > " + $schema.length + ") {  for (var " + $idx + " = " + $schema.length + "; " + $idx + " < " + $data + ".length; " + $idx + "++) { ";
          $it.errorPath = it2.util.getPathExpr(it2.errorPath, $idx, it2.opts.jsonPointers, true);
          var $passData = $data + "[" + $idx + "]";
          $it.dataPathArr[$dataNxt] = $idx;
          var $code = it2.validate($it);
          $it.baseId = $currentBaseId;
          if (it2.util.varOccurences($code, $nextData) < 2) {
            out += " " + it2.util.varReplace($code, $nextData, $passData) + " ";
          } else {
            out += " var " + $nextData + " = " + $passData + "; " + $code + " ";
          }
          if ($breakOnError) {
            out += " if (!" + $nextValid + ") break; ";
          }
          out += " } }  ";
          if ($breakOnError) {
            out += " if (" + $nextValid + ") { ";
            $closingBraces += "}";
          }
        }
      } else if (it2.opts.strictKeywords ? typeof $schema == "object" && Object.keys($schema).length > 0 || $schema === false : it2.util.schemaHasRules($schema, it2.RULES.all)) {
        $it.schema = $schema;
        $it.schemaPath = $schemaPath;
        $it.errSchemaPath = $errSchemaPath;
        out += "  for (var " + $idx + " = 0; " + $idx + " < " + $data + ".length; " + $idx + "++) { ";
        $it.errorPath = it2.util.getPathExpr(it2.errorPath, $idx, it2.opts.jsonPointers, true);
        var $passData = $data + "[" + $idx + "]";
        $it.dataPathArr[$dataNxt] = $idx;
        var $code = it2.validate($it);
        $it.baseId = $currentBaseId;
        if (it2.util.varOccurences($code, $nextData) < 2) {
          out += " " + it2.util.varReplace($code, $nextData, $passData) + " ";
        } else {
          out += " var " + $nextData + " = " + $passData + "; " + $code + " ";
        }
        if ($breakOnError) {
          out += " if (!" + $nextValid + ") break; ";
        }
        out += " }";
      }
      if ($breakOnError) {
        out += " " + $closingBraces + " if (" + $errs + " == errors) {";
      }
      return out;
    };
  }
});

// node_modules/ajv/lib/dotjs/_limit.js
var require_limit = __commonJS({
  "node_modules/ajv/lib/dotjs/_limit.js"(exports2, module2) {
    "use strict";
    module2.exports = function generate__limit(it2, $keyword, $ruleType) {
      var out = " ";
      var $lvl = it2.level;
      var $dataLvl = it2.dataLevel;
      var $schema = it2.schema[$keyword];
      var $schemaPath = it2.schemaPath + it2.util.getProperty($keyword);
      var $errSchemaPath = it2.errSchemaPath + "/" + $keyword;
      var $breakOnError = !it2.opts.allErrors;
      var $errorKeyword;
      var $data = "data" + ($dataLvl || "");
      var $isData = it2.opts.$data && $schema && $schema.$data, $schemaValue;
      if ($isData) {
        out += " var schema" + $lvl + " = " + it2.util.getData($schema.$data, $dataLvl, it2.dataPathArr) + "; ";
        $schemaValue = "schema" + $lvl;
      } else {
        $schemaValue = $schema;
      }
      var $isMax = $keyword == "maximum", $exclusiveKeyword = $isMax ? "exclusiveMaximum" : "exclusiveMinimum", $schemaExcl = it2.schema[$exclusiveKeyword], $isDataExcl = it2.opts.$data && $schemaExcl && $schemaExcl.$data, $op = $isMax ? "<" : ">", $notOp = $isMax ? ">" : "<", $errorKeyword = void 0;
      if (!($isData || typeof $schema == "number" || $schema === void 0)) {
        throw new Error($keyword + " must be number");
      }
      if (!($isDataExcl || $schemaExcl === void 0 || typeof $schemaExcl == "number" || typeof $schemaExcl == "boolean")) {
        throw new Error($exclusiveKeyword + " must be number or boolean");
      }
      if ($isDataExcl) {
        var $schemaValueExcl = it2.util.getData($schemaExcl.$data, $dataLvl, it2.dataPathArr), $exclusive = "exclusive" + $lvl, $exclType = "exclType" + $lvl, $exclIsNumber = "exclIsNumber" + $lvl, $opExpr = "op" + $lvl, $opStr = "' + " + $opExpr + " + '";
        out += " var schemaExcl" + $lvl + " = " + $schemaValueExcl + "; ";
        $schemaValueExcl = "schemaExcl" + $lvl;
        out += " var " + $exclusive + "; var " + $exclType + " = typeof " + $schemaValueExcl + "; if (" + $exclType + " != 'boolean' && " + $exclType + " != 'undefined' && " + $exclType + " != 'number') { ";
        var $errorKeyword = $exclusiveKeyword;
        var $$outStack = $$outStack || [];
        $$outStack.push(out);
        out = "";
        if (it2.createErrors !== false) {
          out += " { keyword: '" + ($errorKeyword || "_exclusiveLimit") + "' , dataPath: (dataPath || '') + " + it2.errorPath + " , schemaPath: " + it2.util.toQuotedString($errSchemaPath) + " , params: {} ";
          if (it2.opts.messages !== false) {
            out += " , message: '" + $exclusiveKeyword + " should be boolean' ";
          }
          if (it2.opts.verbose) {
            out += " , schema: validate.schema" + $schemaPath + " , parentSchema: validate.schema" + it2.schemaPath + " , data: " + $data + " ";
          }
          out += " } ";
        } else {
          out += " {} ";
        }
        var __err = out;
        out = $$outStack.pop();
        if (!it2.compositeRule && $breakOnError) {
          if (it2.async) {
            out += " throw new ValidationError([" + __err + "]); ";
          } else {
            out += " validate.errors = [" + __err + "]; return false; ";
          }
        } else {
          out += " var err = " + __err + ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
        }
        out += " } else if ( ";
        if ($isData) {
          out += " (" + $schemaValue + " !== undefined && typeof " + $schemaValue + " != 'number') || ";
        }
        out += " " + $exclType + " == 'number' ? ( (" + $exclusive + " = " + $schemaValue + " === undefined || " + $schemaValueExcl + " " + $op + "= " + $schemaValue + ") ? " + $data + " " + $notOp + "= " + $schemaValueExcl + " : " + $data + " " + $notOp + " " + $schemaValue + " ) : ( (" + $exclusive + " = " + $schemaValueExcl + " === true) ? " + $data + " " + $notOp + "= " + $schemaValue + " : " + $data + " " + $notOp + " " + $schemaValue + " ) || " + $data + " !== " + $data + ") { var op" + $lvl + " = " + $exclusive + " ? '" + $op + "' : '" + $op + "='; ";
        if ($schema === void 0) {
          $errorKeyword = $exclusiveKeyword;
          $errSchemaPath = it2.errSchemaPath + "/" + $exclusiveKeyword;
          $schemaValue = $schemaValueExcl;
          $isData = $isDataExcl;
        }
      } else {
        var $exclIsNumber = typeof $schemaExcl == "number", $opStr = $op;
        if ($exclIsNumber && $isData) {
          var $opExpr = "'" + $opStr + "'";
          out += " if ( ";
          if ($isData) {
            out += " (" + $schemaValue + " !== undefined && typeof " + $schemaValue + " != 'number') || ";
          }
          out += " ( " + $schemaValue + " === undefined || " + $schemaExcl + " " + $op + "= " + $schemaValue + " ? " + $data + " " + $notOp + "= " + $schemaExcl + " : " + $data + " " + $notOp + " " + $schemaValue + " ) || " + $data + " !== " + $data + ") { ";
        } else {
          if ($exclIsNumber && $schema === void 0) {
            $exclusive = true;
            $errorKeyword = $exclusiveKeyword;
            $errSchemaPath = it2.errSchemaPath + "/" + $exclusiveKeyword;
            $schemaValue = $schemaExcl;
            $notOp += "=";
          } else {
            if ($exclIsNumber) $schemaValue = Math[$isMax ? "min" : "max"]($schemaExcl, $schema);
            if ($schemaExcl === ($exclIsNumber ? $schemaValue : true)) {
              $exclusive = true;
              $errorKeyword = $exclusiveKeyword;
              $errSchemaPath = it2.errSchemaPath + "/" + $exclusiveKeyword;
              $notOp += "=";
            } else {
              $exclusive = false;
              $opStr += "=";
            }
          }
          var $opExpr = "'" + $opStr + "'";
          out += " if ( ";
          if ($isData) {
            out += " (" + $schemaValue + " !== undefined && typeof " + $schemaValue + " != 'number') || ";
          }
          out += " " + $data + " " + $notOp + " " + $schemaValue + " || " + $data + " !== " + $data + ") { ";
        }
      }
      $errorKeyword = $errorKeyword || $keyword;
      var $$outStack = $$outStack || [];
      $$outStack.push(out);
      out = "";
      if (it2.createErrors !== false) {
        out += " { keyword: '" + ($errorKeyword || "_limit") + "' , dataPath: (dataPath || '') + " + it2.errorPath + " , schemaPath: " + it2.util.toQuotedString($errSchemaPath) + " , params: { comparison: " + $opExpr + ", limit: " + $schemaValue + ", exclusive: " + $exclusive + " } ";
        if (it2.opts.messages !== false) {
          out += " , message: 'should be " + $opStr + " ";
          if ($isData) {
            out += "' + " + $schemaValue;
          } else {
            out += "" + $schemaValue + "'";
          }
        }
        if (it2.opts.verbose) {
          out += " , schema:  ";
          if ($isData) {
            out += "validate.schema" + $schemaPath;
          } else {
            out += "" + $schema;
          }
          out += "         , parentSchema: validate.schema" + it2.schemaPath + " , data: " + $data + " ";
        }
        out += " } ";
      } else {
        out += " {} ";
      }
      var __err = out;
      out = $$outStack.pop();
      if (!it2.compositeRule && $breakOnError) {
        if (it2.async) {
          out += " throw new ValidationError([" + __err + "]); ";
        } else {
          out += " validate.errors = [" + __err + "]; return false; ";
        }
      } else {
        out += " var err = " + __err + ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
      }
      out += " } ";
      if ($breakOnError) {
        out += " else { ";
      }
      return out;
    };
  }
});

// node_modules/ajv/lib/dotjs/_limitItems.js
var require_limitItems = __commonJS({
  "node_modules/ajv/lib/dotjs/_limitItems.js"(exports2, module2) {
    "use strict";
    module2.exports = function generate__limitItems(it2, $keyword, $ruleType) {
      var out = " ";
      var $lvl = it2.level;
      var $dataLvl = it2.dataLevel;
      var $schema = it2.schema[$keyword];
      var $schemaPath = it2.schemaPath + it2.util.getProperty($keyword);
      var $errSchemaPath = it2.errSchemaPath + "/" + $keyword;
      var $breakOnError = !it2.opts.allErrors;
      var $errorKeyword;
      var $data = "data" + ($dataLvl || "");
      var $isData = it2.opts.$data && $schema && $schema.$data, $schemaValue;
      if ($isData) {
        out += " var schema" + $lvl + " = " + it2.util.getData($schema.$data, $dataLvl, it2.dataPathArr) + "; ";
        $schemaValue = "schema" + $lvl;
      } else {
        $schemaValue = $schema;
      }
      if (!($isData || typeof $schema == "number")) {
        throw new Error($keyword + " must be number");
      }
      var $op = $keyword == "maxItems" ? ">" : "<";
      out += "if ( ";
      if ($isData) {
        out += " (" + $schemaValue + " !== undefined && typeof " + $schemaValue + " != 'number') || ";
      }
      out += " " + $data + ".length " + $op + " " + $schemaValue + ") { ";
      var $errorKeyword = $keyword;
      var $$outStack = $$outStack || [];
      $$outStack.push(out);
      out = "";
      if (it2.createErrors !== false) {
        out += " { keyword: '" + ($errorKeyword || "_limitItems") + "' , dataPath: (dataPath || '') + " + it2.errorPath + " , schemaPath: " + it2.util.toQuotedString($errSchemaPath) + " , params: { limit: " + $schemaValue + " } ";
        if (it2.opts.messages !== false) {
          out += " , message: 'should NOT have ";
          if ($keyword == "maxItems") {
            out += "more";
          } else {
            out += "fewer";
          }
          out += " than ";
          if ($isData) {
            out += "' + " + $schemaValue + " + '";
          } else {
            out += "" + $schema;
          }
          out += " items' ";
        }
        if (it2.opts.verbose) {
          out += " , schema:  ";
          if ($isData) {
            out += "validate.schema" + $schemaPath;
          } else {
            out += "" + $schema;
          }
          out += "         , parentSchema: validate.schema" + it2.schemaPath + " , data: " + $data + " ";
        }
        out += " } ";
      } else {
        out += " {} ";
      }
      var __err = out;
      out = $$outStack.pop();
      if (!it2.compositeRule && $breakOnError) {
        if (it2.async) {
          out += " throw new ValidationError([" + __err + "]); ";
        } else {
          out += " validate.errors = [" + __err + "]; return false; ";
        }
      } else {
        out += " var err = " + __err + ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
      }
      out += "} ";
      if ($breakOnError) {
        out += " else { ";
      }
      return out;
    };
  }
});

// node_modules/ajv/lib/dotjs/_limitLength.js
var require_limitLength = __commonJS({
  "node_modules/ajv/lib/dotjs/_limitLength.js"(exports2, module2) {
    "use strict";
    module2.exports = function generate__limitLength(it2, $keyword, $ruleType) {
      var out = " ";
      var $lvl = it2.level;
      var $dataLvl = it2.dataLevel;
      var $schema = it2.schema[$keyword];
      var $schemaPath = it2.schemaPath + it2.util.getProperty($keyword);
      var $errSchemaPath = it2.errSchemaPath + "/" + $keyword;
      var $breakOnError = !it2.opts.allErrors;
      var $errorKeyword;
      var $data = "data" + ($dataLvl || "");
      var $isData = it2.opts.$data && $schema && $schema.$data, $schemaValue;
      if ($isData) {
        out += " var schema" + $lvl + " = " + it2.util.getData($schema.$data, $dataLvl, it2.dataPathArr) + "; ";
        $schemaValue = "schema" + $lvl;
      } else {
        $schemaValue = $schema;
      }
      if (!($isData || typeof $schema == "number")) {
        throw new Error($keyword + " must be number");
      }
      var $op = $keyword == "maxLength" ? ">" : "<";
      out += "if ( ";
      if ($isData) {
        out += " (" + $schemaValue + " !== undefined && typeof " + $schemaValue + " != 'number') || ";
      }
      if (it2.opts.unicode === false) {
        out += " " + $data + ".length ";
      } else {
        out += " ucs2length(" + $data + ") ";
      }
      out += " " + $op + " " + $schemaValue + ") { ";
      var $errorKeyword = $keyword;
      var $$outStack = $$outStack || [];
      $$outStack.push(out);
      out = "";
      if (it2.createErrors !== false) {
        out += " { keyword: '" + ($errorKeyword || "_limitLength") + "' , dataPath: (dataPath || '') + " + it2.errorPath + " , schemaPath: " + it2.util.toQuotedString($errSchemaPath) + " , params: { limit: " + $schemaValue + " } ";
        if (it2.opts.messages !== false) {
          out += " , message: 'should NOT be ";
          if ($keyword == "maxLength") {
            out += "longer";
          } else {
            out += "shorter";
          }
          out += " than ";
          if ($isData) {
            out += "' + " + $schemaValue + " + '";
          } else {
            out += "" + $schema;
          }
          out += " characters' ";
        }
        if (it2.opts.verbose) {
          out += " , schema:  ";
          if ($isData) {
            out += "validate.schema" + $schemaPath;
          } else {
            out += "" + $schema;
          }
          out += "         , parentSchema: validate.schema" + it2.schemaPath + " , data: " + $data + " ";
        }
        out += " } ";
      } else {
        out += " {} ";
      }
      var __err = out;
      out = $$outStack.pop();
      if (!it2.compositeRule && $breakOnError) {
        if (it2.async) {
          out += " throw new ValidationError([" + __err + "]); ";
        } else {
          out += " validate.errors = [" + __err + "]; return false; ";
        }
      } else {
        out += " var err = " + __err + ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
      }
      out += "} ";
      if ($breakOnError) {
        out += " else { ";
      }
      return out;
    };
  }
});

// node_modules/ajv/lib/dotjs/_limitProperties.js
var require_limitProperties = __commonJS({
  "node_modules/ajv/lib/dotjs/_limitProperties.js"(exports2, module2) {
    "use strict";
    module2.exports = function generate__limitProperties(it2, $keyword, $ruleType) {
      var out = " ";
      var $lvl = it2.level;
      var $dataLvl = it2.dataLevel;
      var $schema = it2.schema[$keyword];
      var $schemaPath = it2.schemaPath + it2.util.getProperty($keyword);
      var $errSchemaPath = it2.errSchemaPath + "/" + $keyword;
      var $breakOnError = !it2.opts.allErrors;
      var $errorKeyword;
      var $data = "data" + ($dataLvl || "");
      var $isData = it2.opts.$data && $schema && $schema.$data, $schemaValue;
      if ($isData) {
        out += " var schema" + $lvl + " = " + it2.util.getData($schema.$data, $dataLvl, it2.dataPathArr) + "; ";
        $schemaValue = "schema" + $lvl;
      } else {
        $schemaValue = $schema;
      }
      if (!($isData || typeof $schema == "number")) {
        throw new Error($keyword + " must be number");
      }
      var $op = $keyword == "maxProperties" ? ">" : "<";
      out += "if ( ";
      if ($isData) {
        out += " (" + $schemaValue + " !== undefined && typeof " + $schemaValue + " != 'number') || ";
      }
      out += " Object.keys(" + $data + ").length " + $op + " " + $schemaValue + ") { ";
      var $errorKeyword = $keyword;
      var $$outStack = $$outStack || [];
      $$outStack.push(out);
      out = "";
      if (it2.createErrors !== false) {
        out += " { keyword: '" + ($errorKeyword || "_limitProperties") + "' , dataPath: (dataPath || '') + " + it2.errorPath + " , schemaPath: " + it2.util.toQuotedString($errSchemaPath) + " , params: { limit: " + $schemaValue + " } ";
        if (it2.opts.messages !== false) {
          out += " , message: 'should NOT have ";
          if ($keyword == "maxProperties") {
            out += "more";
          } else {
            out += "fewer";
          }
          out += " than ";
          if ($isData) {
            out += "' + " + $schemaValue + " + '";
          } else {
            out += "" + $schema;
          }
          out += " properties' ";
        }
        if (it2.opts.verbose) {
          out += " , schema:  ";
          if ($isData) {
            out += "validate.schema" + $schemaPath;
          } else {
            out += "" + $schema;
          }
          out += "         , parentSchema: validate.schema" + it2.schemaPath + " , data: " + $data + " ";
        }
        out += " } ";
      } else {
        out += " {} ";
      }
      var __err = out;
      out = $$outStack.pop();
      if (!it2.compositeRule && $breakOnError) {
        if (it2.async) {
          out += " throw new ValidationError([" + __err + "]); ";
        } else {
          out += " validate.errors = [" + __err + "]; return false; ";
        }
      } else {
        out += " var err = " + __err + ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
      }
      out += "} ";
      if ($breakOnError) {
        out += " else { ";
      }
      return out;
    };
  }
});

// node_modules/ajv/lib/dotjs/multipleOf.js
var require_multipleOf = __commonJS({
  "node_modules/ajv/lib/dotjs/multipleOf.js"(exports2, module2) {
    "use strict";
    module2.exports = function generate_multipleOf(it2, $keyword, $ruleType) {
      var out = " ";
      var $lvl = it2.level;
      var $dataLvl = it2.dataLevel;
      var $schema = it2.schema[$keyword];
      var $schemaPath = it2.schemaPath + it2.util.getProperty($keyword);
      var $errSchemaPath = it2.errSchemaPath + "/" + $keyword;
      var $breakOnError = !it2.opts.allErrors;
      var $data = "data" + ($dataLvl || "");
      var $isData = it2.opts.$data && $schema && $schema.$data, $schemaValue;
      if ($isData) {
        out += " var schema" + $lvl + " = " + it2.util.getData($schema.$data, $dataLvl, it2.dataPathArr) + "; ";
        $schemaValue = "schema" + $lvl;
      } else {
        $schemaValue = $schema;
      }
      if (!($isData || typeof $schema == "number")) {
        throw new Error($keyword + " must be number");
      }
      out += "var division" + $lvl + ";if (";
      if ($isData) {
        out += " " + $schemaValue + " !== undefined && ( typeof " + $schemaValue + " != 'number' || ";
      }
      out += " (division" + $lvl + " = " + $data + " / " + $schemaValue + ", ";
      if (it2.opts.multipleOfPrecision) {
        out += " Math.abs(Math.round(division" + $lvl + ") - division" + $lvl + ") > 1e-" + it2.opts.multipleOfPrecision + " ";
      } else {
        out += " division" + $lvl + " !== parseInt(division" + $lvl + ") ";
      }
      out += " ) ";
      if ($isData) {
        out += "  )  ";
      }
      out += " ) {   ";
      var $$outStack = $$outStack || [];
      $$outStack.push(out);
      out = "";
      if (it2.createErrors !== false) {
        out += " { keyword: 'multipleOf' , dataPath: (dataPath || '') + " + it2.errorPath + " , schemaPath: " + it2.util.toQuotedString($errSchemaPath) + " , params: { multipleOf: " + $schemaValue + " } ";
        if (it2.opts.messages !== false) {
          out += " , message: 'should be multiple of ";
          if ($isData) {
            out += "' + " + $schemaValue;
          } else {
            out += "" + $schemaValue + "'";
          }
        }
        if (it2.opts.verbose) {
          out += " , schema:  ";
          if ($isData) {
            out += "validate.schema" + $schemaPath;
          } else {
            out += "" + $schema;
          }
          out += "         , parentSchema: validate.schema" + it2.schemaPath + " , data: " + $data + " ";
        }
        out += " } ";
      } else {
        out += " {} ";
      }
      var __err = out;
      out = $$outStack.pop();
      if (!it2.compositeRule && $breakOnError) {
        if (it2.async) {
          out += " throw new ValidationError([" + __err + "]); ";
        } else {
          out += " validate.errors = [" + __err + "]; return false; ";
        }
      } else {
        out += " var err = " + __err + ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
      }
      out += "} ";
      if ($breakOnError) {
        out += " else { ";
      }
      return out;
    };
  }
});

// node_modules/ajv/lib/dotjs/not.js
var require_not = __commonJS({
  "node_modules/ajv/lib/dotjs/not.js"(exports2, module2) {
    "use strict";
    module2.exports = function generate_not(it2, $keyword, $ruleType) {
      var out = " ";
      var $lvl = it2.level;
      var $dataLvl = it2.dataLevel;
      var $schema = it2.schema[$keyword];
      var $schemaPath = it2.schemaPath + it2.util.getProperty($keyword);
      var $errSchemaPath = it2.errSchemaPath + "/" + $keyword;
      var $breakOnError = !it2.opts.allErrors;
      var $data = "data" + ($dataLvl || "");
      var $errs = "errs__" + $lvl;
      var $it = it2.util.copy(it2);
      $it.level++;
      var $nextValid = "valid" + $it.level;
      if (it2.opts.strictKeywords ? typeof $schema == "object" && Object.keys($schema).length > 0 || $schema === false : it2.util.schemaHasRules($schema, it2.RULES.all)) {
        $it.schema = $schema;
        $it.schemaPath = $schemaPath;
        $it.errSchemaPath = $errSchemaPath;
        out += " var " + $errs + " = errors;  ";
        var $wasComposite = it2.compositeRule;
        it2.compositeRule = $it.compositeRule = true;
        $it.createErrors = false;
        var $allErrorsOption;
        if ($it.opts.allErrors) {
          $allErrorsOption = $it.opts.allErrors;
          $it.opts.allErrors = false;
        }
        out += " " + it2.validate($it) + " ";
        $it.createErrors = true;
        if ($allErrorsOption) $it.opts.allErrors = $allErrorsOption;
        it2.compositeRule = $it.compositeRule = $wasComposite;
        out += " if (" + $nextValid + ") {   ";
        var $$outStack = $$outStack || [];
        $$outStack.push(out);
        out = "";
        if (it2.createErrors !== false) {
          out += " { keyword: 'not' , dataPath: (dataPath || '') + " + it2.errorPath + " , schemaPath: " + it2.util.toQuotedString($errSchemaPath) + " , params: {} ";
          if (it2.opts.messages !== false) {
            out += " , message: 'should NOT be valid' ";
          }
          if (it2.opts.verbose) {
            out += " , schema: validate.schema" + $schemaPath + " , parentSchema: validate.schema" + it2.schemaPath + " , data: " + $data + " ";
          }
          out += " } ";
        } else {
          out += " {} ";
        }
        var __err = out;
        out = $$outStack.pop();
        if (!it2.compositeRule && $breakOnError) {
          if (it2.async) {
            out += " throw new ValidationError([" + __err + "]); ";
          } else {
            out += " validate.errors = [" + __err + "]; return false; ";
          }
        } else {
          out += " var err = " + __err + ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
        }
        out += " } else {  errors = " + $errs + "; if (vErrors !== null) { if (" + $errs + ") vErrors.length = " + $errs + "; else vErrors = null; } ";
        if (it2.opts.allErrors) {
          out += " } ";
        }
      } else {
        out += "  var err =   ";
        if (it2.createErrors !== false) {
          out += " { keyword: 'not' , dataPath: (dataPath || '') + " + it2.errorPath + " , schemaPath: " + it2.util.toQuotedString($errSchemaPath) + " , params: {} ";
          if (it2.opts.messages !== false) {
            out += " , message: 'should NOT be valid' ";
          }
          if (it2.opts.verbose) {
            out += " , schema: validate.schema" + $schemaPath + " , parentSchema: validate.schema" + it2.schemaPath + " , data: " + $data + " ";
          }
          out += " } ";
        } else {
          out += " {} ";
        }
        out += ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
        if ($breakOnError) {
          out += " if (false) { ";
        }
      }
      return out;
    };
  }
});

// node_modules/ajv/lib/dotjs/oneOf.js
var require_oneOf = __commonJS({
  "node_modules/ajv/lib/dotjs/oneOf.js"(exports2, module2) {
    "use strict";
    module2.exports = function generate_oneOf(it2, $keyword, $ruleType) {
      var out = " ";
      var $lvl = it2.level;
      var $dataLvl = it2.dataLevel;
      var $schema = it2.schema[$keyword];
      var $schemaPath = it2.schemaPath + it2.util.getProperty($keyword);
      var $errSchemaPath = it2.errSchemaPath + "/" + $keyword;
      var $breakOnError = !it2.opts.allErrors;
      var $data = "data" + ($dataLvl || "");
      var $valid = "valid" + $lvl;
      var $errs = "errs__" + $lvl;
      var $it = it2.util.copy(it2);
      var $closingBraces = "";
      $it.level++;
      var $nextValid = "valid" + $it.level;
      var $currentBaseId = $it.baseId, $prevValid = "prevValid" + $lvl, $passingSchemas = "passingSchemas" + $lvl;
      out += "var " + $errs + " = errors , " + $prevValid + " = false , " + $valid + " = false , " + $passingSchemas + " = null; ";
      var $wasComposite = it2.compositeRule;
      it2.compositeRule = $it.compositeRule = true;
      var arr1 = $schema;
      if (arr1) {
        var $sch, $i = -1, l1 = arr1.length - 1;
        while ($i < l1) {
          $sch = arr1[$i += 1];
          if (it2.opts.strictKeywords ? typeof $sch == "object" && Object.keys($sch).length > 0 || $sch === false : it2.util.schemaHasRules($sch, it2.RULES.all)) {
            $it.schema = $sch;
            $it.schemaPath = $schemaPath + "[" + $i + "]";
            $it.errSchemaPath = $errSchemaPath + "/" + $i;
            out += "  " + it2.validate($it) + " ";
            $it.baseId = $currentBaseId;
          } else {
            out += " var " + $nextValid + " = true; ";
          }
          if ($i) {
            out += " if (" + $nextValid + " && " + $prevValid + ") { " + $valid + " = false; " + $passingSchemas + " = [" + $passingSchemas + ", " + $i + "]; } else { ";
            $closingBraces += "}";
          }
          out += " if (" + $nextValid + ") { " + $valid + " = " + $prevValid + " = true; " + $passingSchemas + " = " + $i + "; }";
        }
      }
      it2.compositeRule = $it.compositeRule = $wasComposite;
      out += "" + $closingBraces + "if (!" + $valid + ") {   var err =   ";
      if (it2.createErrors !== false) {
        out += " { keyword: 'oneOf' , dataPath: (dataPath || '') + " + it2.errorPath + " , schemaPath: " + it2.util.toQuotedString($errSchemaPath) + " , params: { passingSchemas: " + $passingSchemas + " } ";
        if (it2.opts.messages !== false) {
          out += " , message: 'should match exactly one schema in oneOf' ";
        }
        if (it2.opts.verbose) {
          out += " , schema: validate.schema" + $schemaPath + " , parentSchema: validate.schema" + it2.schemaPath + " , data: " + $data + " ";
        }
        out += " } ";
      } else {
        out += " {} ";
      }
      out += ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
      if (!it2.compositeRule && $breakOnError) {
        if (it2.async) {
          out += " throw new ValidationError(vErrors); ";
        } else {
          out += " validate.errors = vErrors; return false; ";
        }
      }
      out += "} else {  errors = " + $errs + "; if (vErrors !== null) { if (" + $errs + ") vErrors.length = " + $errs + "; else vErrors = null; }";
      if (it2.opts.allErrors) {
        out += " } ";
      }
      return out;
    };
  }
});

// node_modules/ajv/lib/dotjs/pattern.js
var require_pattern = __commonJS({
  "node_modules/ajv/lib/dotjs/pattern.js"(exports2, module2) {
    "use strict";
    module2.exports = function generate_pattern(it2, $keyword, $ruleType) {
      var out = " ";
      var $lvl = it2.level;
      var $dataLvl = it2.dataLevel;
      var $schema = it2.schema[$keyword];
      var $schemaPath = it2.schemaPath + it2.util.getProperty($keyword);
      var $errSchemaPath = it2.errSchemaPath + "/" + $keyword;
      var $breakOnError = !it2.opts.allErrors;
      var $data = "data" + ($dataLvl || "");
      var $valid = "valid" + $lvl;
      var $isData = it2.opts.$data && $schema && $schema.$data, $schemaValue;
      if ($isData) {
        out += " var schema" + $lvl + " = " + it2.util.getData($schema.$data, $dataLvl, it2.dataPathArr) + "; ";
        $schemaValue = "schema" + $lvl;
      } else {
        $schemaValue = $schema;
      }
      var $regExpCode = it2.opts.regExp ? "regExp" : "new RegExp";
      if ($isData) {
        out += " var " + $valid + " = true; try { " + $valid + " = " + $regExpCode + "(" + $schemaValue + ").test(" + $data + "); } catch(e) { " + $valid + " = false; } if ( ";
        if ($isData) {
          out += " (" + $schemaValue + " !== undefined && typeof " + $schemaValue + " != 'string') || ";
        }
        out += " !" + $valid + ") {";
      } else {
        var $regexp = it2.usePattern($schema);
        out += " if ( ";
        if ($isData) {
          out += " (" + $schemaValue + " !== undefined && typeof " + $schemaValue + " != 'string') || ";
        }
        out += " !" + $regexp + ".test(" + $data + ") ) {";
      }
      var $$outStack = $$outStack || [];
      $$outStack.push(out);
      out = "";
      if (it2.createErrors !== false) {
        out += " { keyword: 'pattern' , dataPath: (dataPath || '') + " + it2.errorPath + " , schemaPath: " + it2.util.toQuotedString($errSchemaPath) + " , params: { pattern:  ";
        if ($isData) {
          out += "" + $schemaValue;
        } else {
          out += "" + it2.util.toQuotedString($schema);
        }
        out += "  } ";
        if (it2.opts.messages !== false) {
          out += ` , message: 'should match pattern "`;
          if ($isData) {
            out += "' + " + $schemaValue + " + '";
          } else {
            out += "" + it2.util.escapeQuotes($schema);
          }
          out += `"' `;
        }
        if (it2.opts.verbose) {
          out += " , schema:  ";
          if ($isData) {
            out += "validate.schema" + $schemaPath;
          } else {
            out += "" + it2.util.toQuotedString($schema);
          }
          out += "         , parentSchema: validate.schema" + it2.schemaPath + " , data: " + $data + " ";
        }
        out += " } ";
      } else {
        out += " {} ";
      }
      var __err = out;
      out = $$outStack.pop();
      if (!it2.compositeRule && $breakOnError) {
        if (it2.async) {
          out += " throw new ValidationError([" + __err + "]); ";
        } else {
          out += " validate.errors = [" + __err + "]; return false; ";
        }
      } else {
        out += " var err = " + __err + ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
      }
      out += "} ";
      if ($breakOnError) {
        out += " else { ";
      }
      return out;
    };
  }
});

// node_modules/ajv/lib/dotjs/properties.js
var require_properties = __commonJS({
  "node_modules/ajv/lib/dotjs/properties.js"(exports2, module2) {
    "use strict";
    module2.exports = function generate_properties(it2, $keyword, $ruleType) {
      var out = " ";
      var $lvl = it2.level;
      var $dataLvl = it2.dataLevel;
      var $schema = it2.schema[$keyword];
      var $schemaPath = it2.schemaPath + it2.util.getProperty($keyword);
      var $errSchemaPath = it2.errSchemaPath + "/" + $keyword;
      var $breakOnError = !it2.opts.allErrors;
      var $data = "data" + ($dataLvl || "");
      var $errs = "errs__" + $lvl;
      var $it = it2.util.copy(it2);
      var $closingBraces = "";
      $it.level++;
      var $nextValid = "valid" + $it.level;
      var $key = "key" + $lvl, $idx = "idx" + $lvl, $dataNxt = $it.dataLevel = it2.dataLevel + 1, $nextData = "data" + $dataNxt, $dataProperties = "dataProperties" + $lvl;
      var $schemaKeys = Object.keys($schema || {}).filter(notProto), $pProperties = it2.schema.patternProperties || {}, $pPropertyKeys = Object.keys($pProperties).filter(notProto), $aProperties = it2.schema.additionalProperties, $someProperties = $schemaKeys.length || $pPropertyKeys.length, $noAdditional = $aProperties === false, $additionalIsSchema = typeof $aProperties == "object" && Object.keys($aProperties).length, $removeAdditional = it2.opts.removeAdditional, $checkAdditional = $noAdditional || $additionalIsSchema || $removeAdditional, $ownProperties = it2.opts.ownProperties, $currentBaseId = it2.baseId;
      var $required = it2.schema.required;
      if ($required && !(it2.opts.$data && $required.$data) && $required.length < it2.opts.loopRequired) {
        var $requiredHash = it2.util.toHash($required);
      }
      function notProto(p) {
        return p !== "__proto__";
      }
      out += "var " + $errs + " = errors;var " + $nextValid + " = true;";
      if ($ownProperties) {
        out += " var " + $dataProperties + " = undefined;";
      }
      if ($checkAdditional) {
        if ($ownProperties) {
          out += " " + $dataProperties + " = " + $dataProperties + " || Object.keys(" + $data + "); for (var " + $idx + "=0; " + $idx + "<" + $dataProperties + ".length; " + $idx + "++) { var " + $key + " = " + $dataProperties + "[" + $idx + "]; ";
        } else {
          out += " for (var " + $key + " in " + $data + ") { ";
        }
        if ($someProperties) {
          out += " var isAdditional" + $lvl + " = !(false ";
          if ($schemaKeys.length) {
            if ($schemaKeys.length > 8) {
              out += " || validate.schema" + $schemaPath + ".hasOwnProperty(" + $key + ") ";
            } else {
              var arr1 = $schemaKeys;
              if (arr1) {
                var $propertyKey, i1 = -1, l1 = arr1.length - 1;
                while (i1 < l1) {
                  $propertyKey = arr1[i1 += 1];
                  out += " || " + $key + " == " + it2.util.toQuotedString($propertyKey) + " ";
                }
              }
            }
          }
          if ($pPropertyKeys.length) {
            var arr2 = $pPropertyKeys;
            if (arr2) {
              var $pProperty, $i = -1, l2 = arr2.length - 1;
              while ($i < l2) {
                $pProperty = arr2[$i += 1];
                out += " || " + it2.usePattern($pProperty) + ".test(" + $key + ") ";
              }
            }
          }
          out += " ); if (isAdditional" + $lvl + ") { ";
        }
        if ($removeAdditional == "all") {
          out += " delete " + $data + "[" + $key + "]; ";
        } else {
          var $currentErrorPath = it2.errorPath;
          var $additionalProperty = "' + " + $key + " + '";
          if (it2.opts._errorDataPathProperty) {
            it2.errorPath = it2.util.getPathExpr(it2.errorPath, $key, it2.opts.jsonPointers);
          }
          if ($noAdditional) {
            if ($removeAdditional) {
              out += " delete " + $data + "[" + $key + "]; ";
            } else {
              out += " " + $nextValid + " = false; ";
              var $currErrSchemaPath = $errSchemaPath;
              $errSchemaPath = it2.errSchemaPath + "/additionalProperties";
              var $$outStack = $$outStack || [];
              $$outStack.push(out);
              out = "";
              if (it2.createErrors !== false) {
                out += " { keyword: 'additionalProperties' , dataPath: (dataPath || '') + " + it2.errorPath + " , schemaPath: " + it2.util.toQuotedString($errSchemaPath) + " , params: { additionalProperty: '" + $additionalProperty + "' } ";
                if (it2.opts.messages !== false) {
                  out += " , message: '";
                  if (it2.opts._errorDataPathProperty) {
                    out += "is an invalid additional property";
                  } else {
                    out += "should NOT have additional properties";
                  }
                  out += "' ";
                }
                if (it2.opts.verbose) {
                  out += " , schema: false , parentSchema: validate.schema" + it2.schemaPath + " , data: " + $data + " ";
                }
                out += " } ";
              } else {
                out += " {} ";
              }
              var __err = out;
              out = $$outStack.pop();
              if (!it2.compositeRule && $breakOnError) {
                if (it2.async) {
                  out += " throw new ValidationError([" + __err + "]); ";
                } else {
                  out += " validate.errors = [" + __err + "]; return false; ";
                }
              } else {
                out += " var err = " + __err + ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
              }
              $errSchemaPath = $currErrSchemaPath;
              if ($breakOnError) {
                out += " break; ";
              }
            }
          } else if ($additionalIsSchema) {
            if ($removeAdditional == "failing") {
              out += " var " + $errs + " = errors;  ";
              var $wasComposite = it2.compositeRule;
              it2.compositeRule = $it.compositeRule = true;
              $it.schema = $aProperties;
              $it.schemaPath = it2.schemaPath + ".additionalProperties";
              $it.errSchemaPath = it2.errSchemaPath + "/additionalProperties";
              $it.errorPath = it2.opts._errorDataPathProperty ? it2.errorPath : it2.util.getPathExpr(it2.errorPath, $key, it2.opts.jsonPointers);
              var $passData = $data + "[" + $key + "]";
              $it.dataPathArr[$dataNxt] = $key;
              var $code = it2.validate($it);
              $it.baseId = $currentBaseId;
              if (it2.util.varOccurences($code, $nextData) < 2) {
                out += " " + it2.util.varReplace($code, $nextData, $passData) + " ";
              } else {
                out += " var " + $nextData + " = " + $passData + "; " + $code + " ";
              }
              out += " if (!" + $nextValid + ") { errors = " + $errs + "; if (validate.errors !== null) { if (errors) validate.errors.length = errors; else validate.errors = null; } delete " + $data + "[" + $key + "]; }  ";
              it2.compositeRule = $it.compositeRule = $wasComposite;
            } else {
              $it.schema = $aProperties;
              $it.schemaPath = it2.schemaPath + ".additionalProperties";
              $it.errSchemaPath = it2.errSchemaPath + "/additionalProperties";
              $it.errorPath = it2.opts._errorDataPathProperty ? it2.errorPath : it2.util.getPathExpr(it2.errorPath, $key, it2.opts.jsonPointers);
              var $passData = $data + "[" + $key + "]";
              $it.dataPathArr[$dataNxt] = $key;
              var $code = it2.validate($it);
              $it.baseId = $currentBaseId;
              if (it2.util.varOccurences($code, $nextData) < 2) {
                out += " " + it2.util.varReplace($code, $nextData, $passData) + " ";
              } else {
                out += " var " + $nextData + " = " + $passData + "; " + $code + " ";
              }
              if ($breakOnError) {
                out += " if (!" + $nextValid + ") break; ";
              }
            }
          }
          it2.errorPath = $currentErrorPath;
        }
        if ($someProperties) {
          out += " } ";
        }
        out += " }  ";
        if ($breakOnError) {
          out += " if (" + $nextValid + ") { ";
          $closingBraces += "}";
        }
      }
      var $useDefaults = it2.opts.useDefaults && !it2.compositeRule;
      if ($schemaKeys.length) {
        var arr3 = $schemaKeys;
        if (arr3) {
          var $propertyKey, i3 = -1, l3 = arr3.length - 1;
          while (i3 < l3) {
            $propertyKey = arr3[i3 += 1];
            var $sch = $schema[$propertyKey];
            if (it2.opts.strictKeywords ? typeof $sch == "object" && Object.keys($sch).length > 0 || $sch === false : it2.util.schemaHasRules($sch, it2.RULES.all)) {
              var $prop = it2.util.getProperty($propertyKey), $passData = $data + $prop, $hasDefault = $useDefaults && $sch.default !== void 0;
              $it.schema = $sch;
              $it.schemaPath = $schemaPath + $prop;
              $it.errSchemaPath = $errSchemaPath + "/" + it2.util.escapeFragment($propertyKey);
              $it.errorPath = it2.util.getPath(it2.errorPath, $propertyKey, it2.opts.jsonPointers);
              $it.dataPathArr[$dataNxt] = it2.util.toQuotedString($propertyKey);
              var $code = it2.validate($it);
              $it.baseId = $currentBaseId;
              if (it2.util.varOccurences($code, $nextData) < 2) {
                $code = it2.util.varReplace($code, $nextData, $passData);
                var $useData = $passData;
              } else {
                var $useData = $nextData;
                out += " var " + $nextData + " = " + $passData + "; ";
              }
              if ($hasDefault) {
                out += " " + $code + " ";
              } else {
                if ($requiredHash && $requiredHash[$propertyKey]) {
                  out += " if ( " + $useData + " === undefined ";
                  if ($ownProperties) {
                    out += " || ! Object.prototype.hasOwnProperty.call(" + $data + ", '" + it2.util.escapeQuotes($propertyKey) + "') ";
                  }
                  out += ") { " + $nextValid + " = false; ";
                  var $currentErrorPath = it2.errorPath, $currErrSchemaPath = $errSchemaPath, $missingProperty = it2.util.escapeQuotes($propertyKey);
                  if (it2.opts._errorDataPathProperty) {
                    it2.errorPath = it2.util.getPath($currentErrorPath, $propertyKey, it2.opts.jsonPointers);
                  }
                  $errSchemaPath = it2.errSchemaPath + "/required";
                  var $$outStack = $$outStack || [];
                  $$outStack.push(out);
                  out = "";
                  if (it2.createErrors !== false) {
                    out += " { keyword: 'required' , dataPath: (dataPath || '') + " + it2.errorPath + " , schemaPath: " + it2.util.toQuotedString($errSchemaPath) + " , params: { missingProperty: '" + $missingProperty + "' } ";
                    if (it2.opts.messages !== false) {
                      out += " , message: '";
                      if (it2.opts._errorDataPathProperty) {
                        out += "is a required property";
                      } else {
                        out += "should have required property \\'" + $missingProperty + "\\'";
                      }
                      out += "' ";
                    }
                    if (it2.opts.verbose) {
                      out += " , schema: validate.schema" + $schemaPath + " , parentSchema: validate.schema" + it2.schemaPath + " , data: " + $data + " ";
                    }
                    out += " } ";
                  } else {
                    out += " {} ";
                  }
                  var __err = out;
                  out = $$outStack.pop();
                  if (!it2.compositeRule && $breakOnError) {
                    if (it2.async) {
                      out += " throw new ValidationError([" + __err + "]); ";
                    } else {
                      out += " validate.errors = [" + __err + "]; return false; ";
                    }
                  } else {
                    out += " var err = " + __err + ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
                  }
                  $errSchemaPath = $currErrSchemaPath;
                  it2.errorPath = $currentErrorPath;
                  out += " } else { ";
                } else {
                  if ($breakOnError) {
                    out += " if ( " + $useData + " === undefined ";
                    if ($ownProperties) {
                      out += " || ! Object.prototype.hasOwnProperty.call(" + $data + ", '" + it2.util.escapeQuotes($propertyKey) + "') ";
                    }
                    out += ") { " + $nextValid + " = true; } else { ";
                  } else {
                    out += " if (" + $useData + " !== undefined ";
                    if ($ownProperties) {
                      out += " &&   Object.prototype.hasOwnProperty.call(" + $data + ", '" + it2.util.escapeQuotes($propertyKey) + "') ";
                    }
                    out += " ) { ";
                  }
                }
                out += " " + $code + " } ";
              }
            }
            if ($breakOnError) {
              out += " if (" + $nextValid + ") { ";
              $closingBraces += "}";
            }
          }
        }
      }
      if ($pPropertyKeys.length) {
        var arr4 = $pPropertyKeys;
        if (arr4) {
          var $pProperty, i4 = -1, l4 = arr4.length - 1;
          while (i4 < l4) {
            $pProperty = arr4[i4 += 1];
            var $sch = $pProperties[$pProperty];
            if (it2.opts.strictKeywords ? typeof $sch == "object" && Object.keys($sch).length > 0 || $sch === false : it2.util.schemaHasRules($sch, it2.RULES.all)) {
              $it.schema = $sch;
              $it.schemaPath = it2.schemaPath + ".patternProperties" + it2.util.getProperty($pProperty);
              $it.errSchemaPath = it2.errSchemaPath + "/patternProperties/" + it2.util.escapeFragment($pProperty);
              if ($ownProperties) {
                out += " " + $dataProperties + " = " + $dataProperties + " || Object.keys(" + $data + "); for (var " + $idx + "=0; " + $idx + "<" + $dataProperties + ".length; " + $idx + "++) { var " + $key + " = " + $dataProperties + "[" + $idx + "]; ";
              } else {
                out += " for (var " + $key + " in " + $data + ") { ";
              }
              out += " if (" + it2.usePattern($pProperty) + ".test(" + $key + ")) { ";
              $it.errorPath = it2.util.getPathExpr(it2.errorPath, $key, it2.opts.jsonPointers);
              var $passData = $data + "[" + $key + "]";
              $it.dataPathArr[$dataNxt] = $key;
              var $code = it2.validate($it);
              $it.baseId = $currentBaseId;
              if (it2.util.varOccurences($code, $nextData) < 2) {
                out += " " + it2.util.varReplace($code, $nextData, $passData) + " ";
              } else {
                out += " var " + $nextData + " = " + $passData + "; " + $code + " ";
              }
              if ($breakOnError) {
                out += " if (!" + $nextValid + ") break; ";
              }
              out += " } ";
              if ($breakOnError) {
                out += " else " + $nextValid + " = true; ";
              }
              out += " }  ";
              if ($breakOnError) {
                out += " if (" + $nextValid + ") { ";
                $closingBraces += "}";
              }
            }
          }
        }
      }
      if ($breakOnError) {
        out += " " + $closingBraces + " if (" + $errs + " == errors) {";
      }
      return out;
    };
  }
});

// node_modules/ajv/lib/dotjs/propertyNames.js
var require_propertyNames = __commonJS({
  "node_modules/ajv/lib/dotjs/propertyNames.js"(exports2, module2) {
    "use strict";
    module2.exports = function generate_propertyNames(it2, $keyword, $ruleType) {
      var out = " ";
      var $lvl = it2.level;
      var $dataLvl = it2.dataLevel;
      var $schema = it2.schema[$keyword];
      var $schemaPath = it2.schemaPath + it2.util.getProperty($keyword);
      var $errSchemaPath = it2.errSchemaPath + "/" + $keyword;
      var $breakOnError = !it2.opts.allErrors;
      var $data = "data" + ($dataLvl || "");
      var $errs = "errs__" + $lvl;
      var $it = it2.util.copy(it2);
      var $closingBraces = "";
      $it.level++;
      var $nextValid = "valid" + $it.level;
      out += "var " + $errs + " = errors;";
      if (it2.opts.strictKeywords ? typeof $schema == "object" && Object.keys($schema).length > 0 || $schema === false : it2.util.schemaHasRules($schema, it2.RULES.all)) {
        $it.schema = $schema;
        $it.schemaPath = $schemaPath;
        $it.errSchemaPath = $errSchemaPath;
        var $key = "key" + $lvl, $idx = "idx" + $lvl, $i = "i" + $lvl, $invalidName = "' + " + $key + " + '", $dataNxt = $it.dataLevel = it2.dataLevel + 1, $nextData = "data" + $dataNxt, $dataProperties = "dataProperties" + $lvl, $ownProperties = it2.opts.ownProperties, $currentBaseId = it2.baseId;
        if ($ownProperties) {
          out += " var " + $dataProperties + " = undefined; ";
        }
        if ($ownProperties) {
          out += " " + $dataProperties + " = " + $dataProperties + " || Object.keys(" + $data + "); for (var " + $idx + "=0; " + $idx + "<" + $dataProperties + ".length; " + $idx + "++) { var " + $key + " = " + $dataProperties + "[" + $idx + "]; ";
        } else {
          out += " for (var " + $key + " in " + $data + ") { ";
        }
        out += " var startErrs" + $lvl + " = errors; ";
        var $passData = $key;
        var $wasComposite = it2.compositeRule;
        it2.compositeRule = $it.compositeRule = true;
        var $code = it2.validate($it);
        $it.baseId = $currentBaseId;
        if (it2.util.varOccurences($code, $nextData) < 2) {
          out += " " + it2.util.varReplace($code, $nextData, $passData) + " ";
        } else {
          out += " var " + $nextData + " = " + $passData + "; " + $code + " ";
        }
        it2.compositeRule = $it.compositeRule = $wasComposite;
        out += " if (!" + $nextValid + ") { for (var " + $i + "=startErrs" + $lvl + "; " + $i + "<errors; " + $i + "++) { vErrors[" + $i + "].propertyName = " + $key + "; }   var err =   ";
        if (it2.createErrors !== false) {
          out += " { keyword: 'propertyNames' , dataPath: (dataPath || '') + " + it2.errorPath + " , schemaPath: " + it2.util.toQuotedString($errSchemaPath) + " , params: { propertyName: '" + $invalidName + "' } ";
          if (it2.opts.messages !== false) {
            out += " , message: 'property name \\'" + $invalidName + "\\' is invalid' ";
          }
          if (it2.opts.verbose) {
            out += " , schema: validate.schema" + $schemaPath + " , parentSchema: validate.schema" + it2.schemaPath + " , data: " + $data + " ";
          }
          out += " } ";
        } else {
          out += " {} ";
        }
        out += ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
        if (!it2.compositeRule && $breakOnError) {
          if (it2.async) {
            out += " throw new ValidationError(vErrors); ";
          } else {
            out += " validate.errors = vErrors; return false; ";
          }
        }
        if ($breakOnError) {
          out += " break; ";
        }
        out += " } }";
      }
      if ($breakOnError) {
        out += " " + $closingBraces + " if (" + $errs + " == errors) {";
      }
      return out;
    };
  }
});

// node_modules/ajv/lib/dotjs/required.js
var require_required = __commonJS({
  "node_modules/ajv/lib/dotjs/required.js"(exports2, module2) {
    "use strict";
    module2.exports = function generate_required(it2, $keyword, $ruleType) {
      var out = " ";
      var $lvl = it2.level;
      var $dataLvl = it2.dataLevel;
      var $schema = it2.schema[$keyword];
      var $schemaPath = it2.schemaPath + it2.util.getProperty($keyword);
      var $errSchemaPath = it2.errSchemaPath + "/" + $keyword;
      var $breakOnError = !it2.opts.allErrors;
      var $data = "data" + ($dataLvl || "");
      var $valid = "valid" + $lvl;
      var $isData = it2.opts.$data && $schema && $schema.$data, $schemaValue;
      if ($isData) {
        out += " var schema" + $lvl + " = " + it2.util.getData($schema.$data, $dataLvl, it2.dataPathArr) + "; ";
        $schemaValue = "schema" + $lvl;
      } else {
        $schemaValue = $schema;
      }
      var $vSchema = "schema" + $lvl;
      if (!$isData) {
        if ($schema.length < it2.opts.loopRequired && it2.schema.properties && Object.keys(it2.schema.properties).length) {
          var $required = [];
          var arr1 = $schema;
          if (arr1) {
            var $property, i1 = -1, l1 = arr1.length - 1;
            while (i1 < l1) {
              $property = arr1[i1 += 1];
              var $propertySch = it2.schema.properties[$property];
              if (!($propertySch && (it2.opts.strictKeywords ? typeof $propertySch == "object" && Object.keys($propertySch).length > 0 || $propertySch === false : it2.util.schemaHasRules($propertySch, it2.RULES.all)))) {
                $required[$required.length] = $property;
              }
            }
          }
        } else {
          var $required = $schema;
        }
      }
      if ($isData || $required.length) {
        var $currentErrorPath = it2.errorPath, $loopRequired = $isData || $required.length >= it2.opts.loopRequired, $ownProperties = it2.opts.ownProperties;
        if ($breakOnError) {
          out += " var missing" + $lvl + "; ";
          if ($loopRequired) {
            if (!$isData) {
              out += " var " + $vSchema + " = validate.schema" + $schemaPath + "; ";
            }
            var $i = "i" + $lvl, $propertyPath = "schema" + $lvl + "[" + $i + "]", $missingProperty = "' + " + $propertyPath + " + '";
            if (it2.opts._errorDataPathProperty) {
              it2.errorPath = it2.util.getPathExpr($currentErrorPath, $propertyPath, it2.opts.jsonPointers);
            }
            out += " var " + $valid + " = true; ";
            if ($isData) {
              out += " if (schema" + $lvl + " === undefined) " + $valid + " = true; else if (!Array.isArray(schema" + $lvl + ")) " + $valid + " = false; else {";
            }
            out += " for (var " + $i + " = 0; " + $i + " < " + $vSchema + ".length; " + $i + "++) { " + $valid + " = " + $data + "[" + $vSchema + "[" + $i + "]] !== undefined ";
            if ($ownProperties) {
              out += " &&   Object.prototype.hasOwnProperty.call(" + $data + ", " + $vSchema + "[" + $i + "]) ";
            }
            out += "; if (!" + $valid + ") break; } ";
            if ($isData) {
              out += "  }  ";
            }
            out += "  if (!" + $valid + ") {   ";
            var $$outStack = $$outStack || [];
            $$outStack.push(out);
            out = "";
            if (it2.createErrors !== false) {
              out += " { keyword: 'required' , dataPath: (dataPath || '') + " + it2.errorPath + " , schemaPath: " + it2.util.toQuotedString($errSchemaPath) + " , params: { missingProperty: '" + $missingProperty + "' } ";
              if (it2.opts.messages !== false) {
                out += " , message: '";
                if (it2.opts._errorDataPathProperty) {
                  out += "is a required property";
                } else {
                  out += "should have required property \\'" + $missingProperty + "\\'";
                }
                out += "' ";
              }
              if (it2.opts.verbose) {
                out += " , schema: validate.schema" + $schemaPath + " , parentSchema: validate.schema" + it2.schemaPath + " , data: " + $data + " ";
              }
              out += " } ";
            } else {
              out += " {} ";
            }
            var __err = out;
            out = $$outStack.pop();
            if (!it2.compositeRule && $breakOnError) {
              if (it2.async) {
                out += " throw new ValidationError([" + __err + "]); ";
              } else {
                out += " validate.errors = [" + __err + "]; return false; ";
              }
            } else {
              out += " var err = " + __err + ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
            }
            out += " } else { ";
          } else {
            out += " if ( ";
            var arr2 = $required;
            if (arr2) {
              var $propertyKey, $i = -1, l2 = arr2.length - 1;
              while ($i < l2) {
                $propertyKey = arr2[$i += 1];
                if ($i) {
                  out += " || ";
                }
                var $prop = it2.util.getProperty($propertyKey), $useData = $data + $prop;
                out += " ( ( " + $useData + " === undefined ";
                if ($ownProperties) {
                  out += " || ! Object.prototype.hasOwnProperty.call(" + $data + ", '" + it2.util.escapeQuotes($propertyKey) + "') ";
                }
                out += ") && (missing" + $lvl + " = " + it2.util.toQuotedString(it2.opts.jsonPointers ? $propertyKey : $prop) + ") ) ";
              }
            }
            out += ") {  ";
            var $propertyPath = "missing" + $lvl, $missingProperty = "' + " + $propertyPath + " + '";
            if (it2.opts._errorDataPathProperty) {
              it2.errorPath = it2.opts.jsonPointers ? it2.util.getPathExpr($currentErrorPath, $propertyPath, true) : $currentErrorPath + " + " + $propertyPath;
            }
            var $$outStack = $$outStack || [];
            $$outStack.push(out);
            out = "";
            if (it2.createErrors !== false) {
              out += " { keyword: 'required' , dataPath: (dataPath || '') + " + it2.errorPath + " , schemaPath: " + it2.util.toQuotedString($errSchemaPath) + " , params: { missingProperty: '" + $missingProperty + "' } ";
              if (it2.opts.messages !== false) {
                out += " , message: '";
                if (it2.opts._errorDataPathProperty) {
                  out += "is a required property";
                } else {
                  out += "should have required property \\'" + $missingProperty + "\\'";
                }
                out += "' ";
              }
              if (it2.opts.verbose) {
                out += " , schema: validate.schema" + $schemaPath + " , parentSchema: validate.schema" + it2.schemaPath + " , data: " + $data + " ";
              }
              out += " } ";
            } else {
              out += " {} ";
            }
            var __err = out;
            out = $$outStack.pop();
            if (!it2.compositeRule && $breakOnError) {
              if (it2.async) {
                out += " throw new ValidationError([" + __err + "]); ";
              } else {
                out += " validate.errors = [" + __err + "]; return false; ";
              }
            } else {
              out += " var err = " + __err + ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
            }
            out += " } else { ";
          }
        } else {
          if ($loopRequired) {
            if (!$isData) {
              out += " var " + $vSchema + " = validate.schema" + $schemaPath + "; ";
            }
            var $i = "i" + $lvl, $propertyPath = "schema" + $lvl + "[" + $i + "]", $missingProperty = "' + " + $propertyPath + " + '";
            if (it2.opts._errorDataPathProperty) {
              it2.errorPath = it2.util.getPathExpr($currentErrorPath, $propertyPath, it2.opts.jsonPointers);
            }
            if ($isData) {
              out += " if (" + $vSchema + " && !Array.isArray(" + $vSchema + ")) {  var err =   ";
              if (it2.createErrors !== false) {
                out += " { keyword: 'required' , dataPath: (dataPath || '') + " + it2.errorPath + " , schemaPath: " + it2.util.toQuotedString($errSchemaPath) + " , params: { missingProperty: '" + $missingProperty + "' } ";
                if (it2.opts.messages !== false) {
                  out += " , message: '";
                  if (it2.opts._errorDataPathProperty) {
                    out += "is a required property";
                  } else {
                    out += "should have required property \\'" + $missingProperty + "\\'";
                  }
                  out += "' ";
                }
                if (it2.opts.verbose) {
                  out += " , schema: validate.schema" + $schemaPath + " , parentSchema: validate.schema" + it2.schemaPath + " , data: " + $data + " ";
                }
                out += " } ";
              } else {
                out += " {} ";
              }
              out += ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; } else if (" + $vSchema + " !== undefined) { ";
            }
            out += " for (var " + $i + " = 0; " + $i + " < " + $vSchema + ".length; " + $i + "++) { if (" + $data + "[" + $vSchema + "[" + $i + "]] === undefined ";
            if ($ownProperties) {
              out += " || ! Object.prototype.hasOwnProperty.call(" + $data + ", " + $vSchema + "[" + $i + "]) ";
            }
            out += ") {  var err =   ";
            if (it2.createErrors !== false) {
              out += " { keyword: 'required' , dataPath: (dataPath || '') + " + it2.errorPath + " , schemaPath: " + it2.util.toQuotedString($errSchemaPath) + " , params: { missingProperty: '" + $missingProperty + "' } ";
              if (it2.opts.messages !== false) {
                out += " , message: '";
                if (it2.opts._errorDataPathProperty) {
                  out += "is a required property";
                } else {
                  out += "should have required property \\'" + $missingProperty + "\\'";
                }
                out += "' ";
              }
              if (it2.opts.verbose) {
                out += " , schema: validate.schema" + $schemaPath + " , parentSchema: validate.schema" + it2.schemaPath + " , data: " + $data + " ";
              }
              out += " } ";
            } else {
              out += " {} ";
            }
            out += ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; } } ";
            if ($isData) {
              out += "  }  ";
            }
          } else {
            var arr3 = $required;
            if (arr3) {
              var $propertyKey, i3 = -1, l3 = arr3.length - 1;
              while (i3 < l3) {
                $propertyKey = arr3[i3 += 1];
                var $prop = it2.util.getProperty($propertyKey), $missingProperty = it2.util.escapeQuotes($propertyKey), $useData = $data + $prop;
                if (it2.opts._errorDataPathProperty) {
                  it2.errorPath = it2.util.getPath($currentErrorPath, $propertyKey, it2.opts.jsonPointers);
                }
                out += " if ( " + $useData + " === undefined ";
                if ($ownProperties) {
                  out += " || ! Object.prototype.hasOwnProperty.call(" + $data + ", '" + it2.util.escapeQuotes($propertyKey) + "') ";
                }
                out += ") {  var err =   ";
                if (it2.createErrors !== false) {
                  out += " { keyword: 'required' , dataPath: (dataPath || '') + " + it2.errorPath + " , schemaPath: " + it2.util.toQuotedString($errSchemaPath) + " , params: { missingProperty: '" + $missingProperty + "' } ";
                  if (it2.opts.messages !== false) {
                    out += " , message: '";
                    if (it2.opts._errorDataPathProperty) {
                      out += "is a required property";
                    } else {
                      out += "should have required property \\'" + $missingProperty + "\\'";
                    }
                    out += "' ";
                  }
                  if (it2.opts.verbose) {
                    out += " , schema: validate.schema" + $schemaPath + " , parentSchema: validate.schema" + it2.schemaPath + " , data: " + $data + " ";
                  }
                  out += " } ";
                } else {
                  out += " {} ";
                }
                out += ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; } ";
              }
            }
          }
        }
        it2.errorPath = $currentErrorPath;
      } else if ($breakOnError) {
        out += " if (true) {";
      }
      return out;
    };
  }
});

// node_modules/ajv/lib/dotjs/uniqueItems.js
var require_uniqueItems = __commonJS({
  "node_modules/ajv/lib/dotjs/uniqueItems.js"(exports2, module2) {
    "use strict";
    module2.exports = function generate_uniqueItems(it2, $keyword, $ruleType) {
      var out = " ";
      var $lvl = it2.level;
      var $dataLvl = it2.dataLevel;
      var $schema = it2.schema[$keyword];
      var $schemaPath = it2.schemaPath + it2.util.getProperty($keyword);
      var $errSchemaPath = it2.errSchemaPath + "/" + $keyword;
      var $breakOnError = !it2.opts.allErrors;
      var $data = "data" + ($dataLvl || "");
      var $valid = "valid" + $lvl;
      var $isData = it2.opts.$data && $schema && $schema.$data, $schemaValue;
      if ($isData) {
        out += " var schema" + $lvl + " = " + it2.util.getData($schema.$data, $dataLvl, it2.dataPathArr) + "; ";
        $schemaValue = "schema" + $lvl;
      } else {
        $schemaValue = $schema;
      }
      if (($schema || $isData) && it2.opts.uniqueItems !== false) {
        if ($isData) {
          out += " var " + $valid + "; if (" + $schemaValue + " === false || " + $schemaValue + " === undefined) " + $valid + " = true; else if (typeof " + $schemaValue + " != 'boolean') " + $valid + " = false; else { ";
        }
        out += " var i = " + $data + ".length , " + $valid + " = true , j; if (i > 1) { ";
        var $itemType = it2.schema.items && it2.schema.items.type, $typeIsArray = Array.isArray($itemType);
        if (!$itemType || $itemType == "object" || $itemType == "array" || $typeIsArray && ($itemType.indexOf("object") >= 0 || $itemType.indexOf("array") >= 0)) {
          out += " outer: for (;i--;) { for (j = i; j--;) { if (equal(" + $data + "[i], " + $data + "[j])) { " + $valid + " = false; break outer; } } } ";
        } else {
          out += " var itemIndices = {}, item; for (;i--;) { var item = " + $data + "[i]; ";
          var $method = "checkDataType" + ($typeIsArray ? "s" : "");
          out += " if (" + it2.util[$method]($itemType, "item", it2.opts.strictNumbers, true) + ") continue; ";
          if ($typeIsArray) {
            out += ` if (typeof item == 'string') item = '"' + item; `;
          }
          out += " if (typeof itemIndices[item] == 'number') { " + $valid + " = false; j = itemIndices[item]; break; } itemIndices[item] = i; } ";
        }
        out += " } ";
        if ($isData) {
          out += "  }  ";
        }
        out += " if (!" + $valid + ") {   ";
        var $$outStack = $$outStack || [];
        $$outStack.push(out);
        out = "";
        if (it2.createErrors !== false) {
          out += " { keyword: 'uniqueItems' , dataPath: (dataPath || '') + " + it2.errorPath + " , schemaPath: " + it2.util.toQuotedString($errSchemaPath) + " , params: { i: i, j: j } ";
          if (it2.opts.messages !== false) {
            out += " , message: 'should NOT have duplicate items (items ## ' + j + ' and ' + i + ' are identical)' ";
          }
          if (it2.opts.verbose) {
            out += " , schema:  ";
            if ($isData) {
              out += "validate.schema" + $schemaPath;
            } else {
              out += "" + $schema;
            }
            out += "         , parentSchema: validate.schema" + it2.schemaPath + " , data: " + $data + " ";
          }
          out += " } ";
        } else {
          out += " {} ";
        }
        var __err = out;
        out = $$outStack.pop();
        if (!it2.compositeRule && $breakOnError) {
          if (it2.async) {
            out += " throw new ValidationError([" + __err + "]); ";
          } else {
            out += " validate.errors = [" + __err + "]; return false; ";
          }
        } else {
          out += " var err = " + __err + ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
        }
        out += " } ";
        if ($breakOnError) {
          out += " else { ";
        }
      } else {
        if ($breakOnError) {
          out += " if (true) { ";
        }
      }
      return out;
    };
  }
});

// node_modules/ajv/lib/dotjs/index.js
var require_dotjs = __commonJS({
  "node_modules/ajv/lib/dotjs/index.js"(exports2, module2) {
    "use strict";
    module2.exports = {
      "$ref": require_ref(),
      allOf: require_allOf(),
      anyOf: require_anyOf(),
      "$comment": require_comment(),
      const: require_const(),
      contains: require_contains(),
      dependencies: require_dependencies(),
      "enum": require_enum(),
      format: require_format(),
      "if": require_if(),
      items: require_items(),
      maximum: require_limit(),
      minimum: require_limit(),
      maxItems: require_limitItems(),
      minItems: require_limitItems(),
      maxLength: require_limitLength(),
      minLength: require_limitLength(),
      maxProperties: require_limitProperties(),
      minProperties: require_limitProperties(),
      multipleOf: require_multipleOf(),
      not: require_not(),
      oneOf: require_oneOf(),
      pattern: require_pattern(),
      properties: require_properties(),
      propertyNames: require_propertyNames(),
      required: require_required(),
      uniqueItems: require_uniqueItems(),
      validate: require_validate()
    };
  }
});

// node_modules/ajv/lib/compile/rules.js
var require_rules = __commonJS({
  "node_modules/ajv/lib/compile/rules.js"(exports2, module2) {
    "use strict";
    var ruleModules = require_dotjs();
    var toHash = require_util().toHash;
    module2.exports = function rules() {
      var RULES = [
        {
          type: "number",
          rules: [
            { "maximum": ["exclusiveMaximum"] },
            { "minimum": ["exclusiveMinimum"] },
            "multipleOf",
            "format"
          ]
        },
        {
          type: "string",
          rules: ["maxLength", "minLength", "pattern", "format"]
        },
        {
          type: "array",
          rules: ["maxItems", "minItems", "items", "contains", "uniqueItems"]
        },
        {
          type: "object",
          rules: [
            "maxProperties",
            "minProperties",
            "required",
            "dependencies",
            "propertyNames",
            { "properties": ["additionalProperties", "patternProperties"] }
          ]
        },
        { rules: ["$ref", "const", "enum", "not", "anyOf", "oneOf", "allOf", "if"] }
      ];
      var ALL = ["type", "$comment"];
      var KEYWORDS = [
        "$schema",
        "$id",
        "id",
        "$data",
        "$async",
        "title",
        "description",
        "default",
        "definitions",
        "examples",
        "readOnly",
        "writeOnly",
        "contentMediaType",
        "contentEncoding",
        "additionalItems",
        "then",
        "else"
      ];
      var TYPES = ["number", "integer", "string", "array", "object", "boolean", "null"];
      RULES.all = toHash(ALL);
      RULES.types = toHash(TYPES);
      RULES.forEach(function(group) {
        group.rules = group.rules.map(function(keyword) {
          var implKeywords;
          if (typeof keyword == "object") {
            var key = Object.keys(keyword)[0];
            implKeywords = keyword[key];
            keyword = key;
            implKeywords.forEach(function(k2) {
              ALL.push(k2);
              RULES.all[k2] = true;
            });
          }
          ALL.push(keyword);
          var rule = RULES.all[keyword] = {
            keyword,
            code: ruleModules[keyword],
            implements: implKeywords
          };
          return rule;
        });
        RULES.all.$comment = {
          keyword: "$comment",
          code: ruleModules.$comment
        };
        if (group.type) RULES.types[group.type] = group;
      });
      RULES.keywords = toHash(ALL.concat(KEYWORDS));
      RULES.custom = {};
      return RULES;
    };
  }
});

// node_modules/ajv/lib/data.js
var require_data = __commonJS({
  "node_modules/ajv/lib/data.js"(exports2, module2) {
    "use strict";
    var KEYWORDS = [
      "multipleOf",
      "maximum",
      "exclusiveMaximum",
      "minimum",
      "exclusiveMinimum",
      "maxLength",
      "minLength",
      "pattern",
      "additionalItems",
      "maxItems",
      "minItems",
      "uniqueItems",
      "maxProperties",
      "minProperties",
      "required",
      "additionalProperties",
      "enum",
      "format",
      "const"
    ];
    module2.exports = function(metaSchema, keywordsJsonPointers) {
      for (var i2 = 0; i2 < keywordsJsonPointers.length; i2++) {
        metaSchema = JSON.parse(JSON.stringify(metaSchema));
        var segments = keywordsJsonPointers[i2].split("/");
        var keywords = metaSchema;
        var j2;
        for (j2 = 1; j2 < segments.length; j2++)
          keywords = keywords[segments[j2]];
        for (j2 = 0; j2 < KEYWORDS.length; j2++) {
          var key = KEYWORDS[j2];
          var schema = keywords[key];
          if (schema) {
            keywords[key] = {
              anyOf: [
                schema,
                { $ref: "https://raw.githubusercontent.com/ajv-validator/ajv/master/lib/refs/data.json#" }
              ]
            };
          }
        }
      }
      return metaSchema;
    };
  }
});

// node_modules/ajv/lib/compile/async.js
var require_async = __commonJS({
  "node_modules/ajv/lib/compile/async.js"(exports2, module2) {
    "use strict";
    var MissingRefError = require_error_classes().MissingRef;
    module2.exports = compileAsync;
    function compileAsync(schema, meta, callback) {
      var self = this;
      if (typeof this._opts.loadSchema != "function")
        throw new Error("options.loadSchema should be a function");
      if (typeof meta == "function") {
        callback = meta;
        meta = void 0;
      }
      var p = loadMetaSchemaOf(schema).then(function() {
        var schemaObj = self._addSchema(schema, void 0, meta);
        return schemaObj.validate || _compileAsync(schemaObj);
      });
      if (callback) {
        p.then(
          function(v) {
            callback(null, v);
          },
          callback
        );
      }
      return p;
      function loadMetaSchemaOf(sch) {
        var $schema = sch.$schema;
        return $schema && !self.getSchema($schema) ? compileAsync.call(self, { $ref: $schema }, true) : Promise.resolve();
      }
      function _compileAsync(schemaObj) {
        try {
          return self._compile(schemaObj);
        } catch (e) {
          if (e instanceof MissingRefError) return loadMissingSchema(e);
          throw e;
        }
        function loadMissingSchema(e) {
          var ref = e.missingSchema;
          if (added(ref)) throw new Error("Schema " + ref + " is loaded but " + e.missingRef + " cannot be resolved");
          var schemaPromise = self._loadingSchemas[ref];
          if (!schemaPromise) {
            schemaPromise = self._loadingSchemas[ref] = self._opts.loadSchema(ref);
            schemaPromise.then(removePromise, removePromise);
          }
          return schemaPromise.then(function(sch) {
            if (!added(ref)) {
              return loadMetaSchemaOf(sch).then(function() {
                if (!added(ref)) self.addSchema(sch, ref, void 0, meta);
              });
            }
          }).then(function() {
            return _compileAsync(schemaObj);
          });
          function removePromise() {
            delete self._loadingSchemas[ref];
          }
          function added(ref2) {
            return self._refs[ref2] || self._schemas[ref2];
          }
        }
      }
    }
  }
});

// node_modules/ajv/lib/dotjs/custom.js
var require_custom = __commonJS({
  "node_modules/ajv/lib/dotjs/custom.js"(exports2, module2) {
    "use strict";
    module2.exports = function generate_custom(it2, $keyword, $ruleType) {
      var out = " ";
      var $lvl = it2.level;
      var $dataLvl = it2.dataLevel;
      var $schema = it2.schema[$keyword];
      var $schemaPath = it2.schemaPath + it2.util.getProperty($keyword);
      var $errSchemaPath = it2.errSchemaPath + "/" + $keyword;
      var $breakOnError = !it2.opts.allErrors;
      var $errorKeyword;
      var $data = "data" + ($dataLvl || "");
      var $valid = "valid" + $lvl;
      var $errs = "errs__" + $lvl;
      var $isData = it2.opts.$data && $schema && $schema.$data, $schemaValue;
      if ($isData) {
        out += " var schema" + $lvl + " = " + it2.util.getData($schema.$data, $dataLvl, it2.dataPathArr) + "; ";
        $schemaValue = "schema" + $lvl;
      } else {
        $schemaValue = $schema;
      }
      var $rule = this, $definition = "definition" + $lvl, $rDef = $rule.definition, $closingBraces = "";
      var $compile, $inline, $macro, $ruleValidate, $validateCode;
      if ($isData && $rDef.$data) {
        $validateCode = "keywordValidate" + $lvl;
        var $validateSchema = $rDef.validateSchema;
        out += " var " + $definition + " = RULES.custom['" + $keyword + "'].definition; var " + $validateCode + " = " + $definition + ".validate;";
      } else {
        $ruleValidate = it2.useCustomRule($rule, $schema, it2.schema, it2);
        if (!$ruleValidate) return;
        $schemaValue = "validate.schema" + $schemaPath;
        $validateCode = $ruleValidate.code;
        $compile = $rDef.compile;
        $inline = $rDef.inline;
        $macro = $rDef.macro;
      }
      var $ruleErrs = $validateCode + ".errors", $i = "i" + $lvl, $ruleErr = "ruleErr" + $lvl, $asyncKeyword = $rDef.async;
      if ($asyncKeyword && !it2.async) throw new Error("async keyword in sync schema");
      if (!($inline || $macro)) {
        out += "" + $ruleErrs + " = null;";
      }
      out += "var " + $errs + " = errors;var " + $valid + ";";
      if ($isData && $rDef.$data) {
        $closingBraces += "}";
        out += " if (" + $schemaValue + " === undefined) { " + $valid + " = true; } else { ";
        if ($validateSchema) {
          $closingBraces += "}";
          out += " " + $valid + " = " + $definition + ".validateSchema(" + $schemaValue + "); if (" + $valid + ") { ";
        }
      }
      if ($inline) {
        if ($rDef.statements) {
          out += " " + $ruleValidate.validate + " ";
        } else {
          out += " " + $valid + " = " + $ruleValidate.validate + "; ";
        }
      } else if ($macro) {
        var $it = it2.util.copy(it2);
        var $closingBraces = "";
        $it.level++;
        var $nextValid = "valid" + $it.level;
        $it.schema = $ruleValidate.validate;
        $it.schemaPath = "";
        var $wasComposite = it2.compositeRule;
        it2.compositeRule = $it.compositeRule = true;
        var $code = it2.validate($it).replace(/validate\.schema/g, $validateCode);
        it2.compositeRule = $it.compositeRule = $wasComposite;
        out += " " + $code;
      } else {
        var $$outStack = $$outStack || [];
        $$outStack.push(out);
        out = "";
        out += "  " + $validateCode + ".call( ";
        if (it2.opts.passContext) {
          out += "this";
        } else {
          out += "self";
        }
        if ($compile || $rDef.schema === false) {
          out += " , " + $data + " ";
        } else {
          out += " , " + $schemaValue + " , " + $data + " , validate.schema" + it2.schemaPath + " ";
        }
        out += " , (dataPath || '')";
        if (it2.errorPath != '""') {
          out += " + " + it2.errorPath;
        }
        var $parentData = $dataLvl ? "data" + ($dataLvl - 1 || "") : "parentData", $parentDataProperty = $dataLvl ? it2.dataPathArr[$dataLvl] : "parentDataProperty";
        out += " , " + $parentData + " , " + $parentDataProperty + " , rootData )  ";
        var def_callRuleValidate = out;
        out = $$outStack.pop();
        if ($rDef.errors === false) {
          out += " " + $valid + " = ";
          if ($asyncKeyword) {
            out += "await ";
          }
          out += "" + def_callRuleValidate + "; ";
        } else {
          if ($asyncKeyword) {
            $ruleErrs = "customErrors" + $lvl;
            out += " var " + $ruleErrs + " = null; try { " + $valid + " = await " + def_callRuleValidate + "; } catch (e) { " + $valid + " = false; if (e instanceof ValidationError) " + $ruleErrs + " = e.errors; else throw e; } ";
          } else {
            out += " " + $ruleErrs + " = null; " + $valid + " = " + def_callRuleValidate + "; ";
          }
        }
      }
      if ($rDef.modifying) {
        out += " if (" + $parentData + ") " + $data + " = " + $parentData + "[" + $parentDataProperty + "];";
      }
      out += "" + $closingBraces;
      if ($rDef.valid) {
        if ($breakOnError) {
          out += " if (true) { ";
        }
      } else {
        out += " if ( ";
        if ($rDef.valid === void 0) {
          out += " !";
          if ($macro) {
            out += "" + $nextValid;
          } else {
            out += "" + $valid;
          }
        } else {
          out += " " + !$rDef.valid + " ";
        }
        out += ") { ";
        $errorKeyword = $rule.keyword;
        var $$outStack = $$outStack || [];
        $$outStack.push(out);
        out = "";
        var $$outStack = $$outStack || [];
        $$outStack.push(out);
        out = "";
        if (it2.createErrors !== false) {
          out += " { keyword: '" + ($errorKeyword || "custom") + "' , dataPath: (dataPath || '') + " + it2.errorPath + " , schemaPath: " + it2.util.toQuotedString($errSchemaPath) + " , params: { keyword: '" + $rule.keyword + "' } ";
          if (it2.opts.messages !== false) {
            out += ` , message: 'should pass "` + $rule.keyword + `" keyword validation' `;
          }
          if (it2.opts.verbose) {
            out += " , schema: validate.schema" + $schemaPath + " , parentSchema: validate.schema" + it2.schemaPath + " , data: " + $data + " ";
          }
          out += " } ";
        } else {
          out += " {} ";
        }
        var __err = out;
        out = $$outStack.pop();
        if (!it2.compositeRule && $breakOnError) {
          if (it2.async) {
            out += " throw new ValidationError([" + __err + "]); ";
          } else {
            out += " validate.errors = [" + __err + "]; return false; ";
          }
        } else {
          out += " var err = " + __err + ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
        }
        var def_customError = out;
        out = $$outStack.pop();
        if ($inline) {
          if ($rDef.errors) {
            if ($rDef.errors != "full") {
              out += "  for (var " + $i + "=" + $errs + "; " + $i + "<errors; " + $i + "++) { var " + $ruleErr + " = vErrors[" + $i + "]; if (" + $ruleErr + ".dataPath === undefined) " + $ruleErr + ".dataPath = (dataPath || '') + " + it2.errorPath + "; if (" + $ruleErr + ".schemaPath === undefined) { " + $ruleErr + '.schemaPath = "' + $errSchemaPath + '"; } ';
              if (it2.opts.verbose) {
                out += " " + $ruleErr + ".schema = " + $schemaValue + "; " + $ruleErr + ".data = " + $data + "; ";
              }
              out += " } ";
            }
          } else {
            if ($rDef.errors === false) {
              out += " " + def_customError + " ";
            } else {
              out += " if (" + $errs + " == errors) { " + def_customError + " } else {  for (var " + $i + "=" + $errs + "; " + $i + "<errors; " + $i + "++) { var " + $ruleErr + " = vErrors[" + $i + "]; if (" + $ruleErr + ".dataPath === undefined) " + $ruleErr + ".dataPath = (dataPath || '') + " + it2.errorPath + "; if (" + $ruleErr + ".schemaPath === undefined) { " + $ruleErr + '.schemaPath = "' + $errSchemaPath + '"; } ';
              if (it2.opts.verbose) {
                out += " " + $ruleErr + ".schema = " + $schemaValue + "; " + $ruleErr + ".data = " + $data + "; ";
              }
              out += " } } ";
            }
          }
        } else if ($macro) {
          out += "   var err =   ";
          if (it2.createErrors !== false) {
            out += " { keyword: '" + ($errorKeyword || "custom") + "' , dataPath: (dataPath || '') + " + it2.errorPath + " , schemaPath: " + it2.util.toQuotedString($errSchemaPath) + " , params: { keyword: '" + $rule.keyword + "' } ";
            if (it2.opts.messages !== false) {
              out += ` , message: 'should pass "` + $rule.keyword + `" keyword validation' `;
            }
            if (it2.opts.verbose) {
              out += " , schema: validate.schema" + $schemaPath + " , parentSchema: validate.schema" + it2.schemaPath + " , data: " + $data + " ";
            }
            out += " } ";
          } else {
            out += " {} ";
          }
          out += ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
          if (!it2.compositeRule && $breakOnError) {
            if (it2.async) {
              out += " throw new ValidationError(vErrors); ";
            } else {
              out += " validate.errors = vErrors; return false; ";
            }
          }
        } else {
          if ($rDef.errors === false) {
            out += " " + def_customError + " ";
          } else {
            out += " if (Array.isArray(" + $ruleErrs + ")) { if (vErrors === null) vErrors = " + $ruleErrs + "; else vErrors = vErrors.concat(" + $ruleErrs + "); errors = vErrors.length;  for (var " + $i + "=" + $errs + "; " + $i + "<errors; " + $i + "++) { var " + $ruleErr + " = vErrors[" + $i + "]; if (" + $ruleErr + ".dataPath === undefined) " + $ruleErr + ".dataPath = (dataPath || '') + " + it2.errorPath + ";  " + $ruleErr + '.schemaPath = "' + $errSchemaPath + '";  ';
            if (it2.opts.verbose) {
              out += " " + $ruleErr + ".schema = " + $schemaValue + "; " + $ruleErr + ".data = " + $data + "; ";
            }
            out += " } } else { " + def_customError + " } ";
          }
        }
        out += " } ";
        if ($breakOnError) {
          out += " else { ";
        }
      }
      return out;
    };
  }
});

// node_modules/ajv/lib/refs/json-schema-draft-07.json
var require_json_schema_draft_07 = __commonJS({
  "node_modules/ajv/lib/refs/json-schema-draft-07.json"(exports2, module2) {
    module2.exports = {
      $schema: "http://json-schema.org/draft-07/schema#",
      $id: "http://json-schema.org/draft-07/schema#",
      title: "Core schema meta-schema",
      definitions: {
        schemaArray: {
          type: "array",
          minItems: 1,
          items: { $ref: "#" }
        },
        nonNegativeInteger: {
          type: "integer",
          minimum: 0
        },
        nonNegativeIntegerDefault0: {
          allOf: [
            { $ref: "#/definitions/nonNegativeInteger" },
            { default: 0 }
          ]
        },
        simpleTypes: {
          enum: [
            "array",
            "boolean",
            "integer",
            "null",
            "number",
            "object",
            "string"
          ]
        },
        stringArray: {
          type: "array",
          items: { type: "string" },
          uniqueItems: true,
          default: []
        }
      },
      type: ["object", "boolean"],
      properties: {
        $id: {
          type: "string",
          format: "uri-reference"
        },
        $schema: {
          type: "string",
          format: "uri"
        },
        $ref: {
          type: "string",
          format: "uri-reference"
        },
        $comment: {
          type: "string"
        },
        title: {
          type: "string"
        },
        description: {
          type: "string"
        },
        default: true,
        readOnly: {
          type: "boolean",
          default: false
        },
        examples: {
          type: "array",
          items: true
        },
        multipleOf: {
          type: "number",
          exclusiveMinimum: 0
        },
        maximum: {
          type: "number"
        },
        exclusiveMaximum: {
          type: "number"
        },
        minimum: {
          type: "number"
        },
        exclusiveMinimum: {
          type: "number"
        },
        maxLength: { $ref: "#/definitions/nonNegativeInteger" },
        minLength: { $ref: "#/definitions/nonNegativeIntegerDefault0" },
        pattern: {
          type: "string",
          format: "regex"
        },
        additionalItems: { $ref: "#" },
        items: {
          anyOf: [
            { $ref: "#" },
            { $ref: "#/definitions/schemaArray" }
          ],
          default: true
        },
        maxItems: { $ref: "#/definitions/nonNegativeInteger" },
        minItems: { $ref: "#/definitions/nonNegativeIntegerDefault0" },
        uniqueItems: {
          type: "boolean",
          default: false
        },
        contains: { $ref: "#" },
        maxProperties: { $ref: "#/definitions/nonNegativeInteger" },
        minProperties: { $ref: "#/definitions/nonNegativeIntegerDefault0" },
        required: { $ref: "#/definitions/stringArray" },
        additionalProperties: { $ref: "#" },
        definitions: {
          type: "object",
          additionalProperties: { $ref: "#" },
          default: {}
        },
        properties: {
          type: "object",
          additionalProperties: { $ref: "#" },
          default: {}
        },
        patternProperties: {
          type: "object",
          additionalProperties: { $ref: "#" },
          propertyNames: { format: "regex" },
          default: {}
        },
        dependencies: {
          type: "object",
          additionalProperties: {
            anyOf: [
              { $ref: "#" },
              { $ref: "#/definitions/stringArray" }
            ]
          }
        },
        propertyNames: { $ref: "#" },
        const: true,
        enum: {
          type: "array",
          items: true,
          minItems: 1,
          uniqueItems: true
        },
        type: {
          anyOf: [
            { $ref: "#/definitions/simpleTypes" },
            {
              type: "array",
              items: { $ref: "#/definitions/simpleTypes" },
              minItems: 1,
              uniqueItems: true
            }
          ]
        },
        format: { type: "string" },
        contentMediaType: { type: "string" },
        contentEncoding: { type: "string" },
        if: { $ref: "#" },
        then: { $ref: "#" },
        else: { $ref: "#" },
        allOf: { $ref: "#/definitions/schemaArray" },
        anyOf: { $ref: "#/definitions/schemaArray" },
        oneOf: { $ref: "#/definitions/schemaArray" },
        not: { $ref: "#" }
      },
      default: true
    };
  }
});

// node_modules/ajv/lib/definition_schema.js
var require_definition_schema = __commonJS({
  "node_modules/ajv/lib/definition_schema.js"(exports2, module2) {
    "use strict";
    var metaSchema = require_json_schema_draft_07();
    module2.exports = {
      $id: "https://github.com/ajv-validator/ajv/blob/master/lib/definition_schema.js",
      definitions: {
        simpleTypes: metaSchema.definitions.simpleTypes
      },
      type: "object",
      dependencies: {
        schema: ["validate"],
        $data: ["validate"],
        statements: ["inline"],
        valid: { not: { required: ["macro"] } }
      },
      properties: {
        type: metaSchema.properties.type,
        schema: { type: "boolean" },
        statements: { type: "boolean" },
        dependencies: {
          type: "array",
          items: { type: "string" }
        },
        metaSchema: { type: "object" },
        modifying: { type: "boolean" },
        valid: { type: "boolean" },
        $data: { type: "boolean" },
        async: { type: "boolean" },
        errors: {
          anyOf: [
            { type: "boolean" },
            { const: "full" }
          ]
        }
      }
    };
  }
});

// node_modules/ajv/lib/keyword.js
var require_keyword = __commonJS({
  "node_modules/ajv/lib/keyword.js"(exports2, module2) {
    "use strict";
    var IDENTIFIER = /^[a-z_$][a-z0-9_$-]*$/i;
    var customRuleCode = require_custom();
    var definitionSchema = require_definition_schema();
    module2.exports = {
      add: addKeyword,
      get: getKeyword,
      remove: removeKeyword,
      validate: validateKeyword
    };
    function addKeyword(keyword, definition) {
      var RULES = this.RULES;
      if (RULES.keywords[keyword])
        throw new Error("Keyword " + keyword + " is already defined");
      if (!IDENTIFIER.test(keyword))
        throw new Error("Keyword " + keyword + " is not a valid identifier");
      if (definition) {
        this.validateKeyword(definition, true);
        var dataType = definition.type;
        if (Array.isArray(dataType)) {
          for (var i2 = 0; i2 < dataType.length; i2++)
            _addRule(keyword, dataType[i2], definition);
        } else {
          _addRule(keyword, dataType, definition);
        }
        var metaSchema = definition.metaSchema;
        if (metaSchema) {
          if (definition.$data && this._opts.$data) {
            metaSchema = {
              anyOf: [
                metaSchema,
                { "$ref": "https://raw.githubusercontent.com/ajv-validator/ajv/master/lib/refs/data.json#" }
              ]
            };
          }
          definition.validateSchema = this.compile(metaSchema, true);
        }
      }
      RULES.keywords[keyword] = RULES.all[keyword] = true;
      function _addRule(keyword2, dataType2, definition2) {
        var ruleGroup;
        for (var i3 = 0; i3 < RULES.length; i3++) {
          var rg = RULES[i3];
          if (rg.type == dataType2) {
            ruleGroup = rg;
            break;
          }
        }
        if (!ruleGroup) {
          ruleGroup = { type: dataType2, rules: [] };
          RULES.push(ruleGroup);
        }
        var rule = {
          keyword: keyword2,
          definition: definition2,
          custom: true,
          code: customRuleCode,
          implements: definition2.implements
        };
        ruleGroup.rules.push(rule);
        RULES.custom[keyword2] = rule;
      }
      return this;
    }
    function getKeyword(keyword) {
      var rule = this.RULES.custom[keyword];
      return rule ? rule.definition : this.RULES.keywords[keyword] || false;
    }
    function removeKeyword(keyword) {
      var RULES = this.RULES;
      delete RULES.keywords[keyword];
      delete RULES.all[keyword];
      delete RULES.custom[keyword];
      for (var i2 = 0; i2 < RULES.length; i2++) {
        var rules = RULES[i2].rules;
        for (var j2 = 0; j2 < rules.length; j2++) {
          if (rules[j2].keyword == keyword) {
            rules.splice(j2, 1);
            break;
          }
        }
      }
      return this;
    }
    function validateKeyword(definition, throwError) {
      validateKeyword.errors = null;
      var v = this._validateKeyword = this._validateKeyword || this.compile(definitionSchema, true);
      if (v(definition)) return true;
      validateKeyword.errors = v.errors;
      if (throwError)
        throw new Error("custom keyword definition is invalid: " + this.errorsText(v.errors));
      else
        return false;
    }
  }
});

// node_modules/ajv/lib/refs/data.json
var require_data2 = __commonJS({
  "node_modules/ajv/lib/refs/data.json"(exports2, module2) {
    module2.exports = {
      $schema: "http://json-schema.org/draft-07/schema#",
      $id: "https://raw.githubusercontent.com/ajv-validator/ajv/master/lib/refs/data.json#",
      description: "Meta-schema for $data reference (JSON Schema extension proposal)",
      type: "object",
      required: ["$data"],
      properties: {
        $data: {
          type: "string",
          anyOf: [
            { format: "relative-json-pointer" },
            { format: "json-pointer" }
          ]
        }
      },
      additionalProperties: false
    };
  }
});

// node_modules/ajv/lib/ajv.js
var require_ajv = __commonJS({
  "node_modules/ajv/lib/ajv.js"(exports2, module2) {
    "use strict";
    var compileSchema = require_compile();
    var resolve2 = require_resolve();
    var Cache = require_cache();
    var SchemaObject = require_schema_obj();
    var stableStringify = require_fast_json_stable_stringify();
    var formats = require_formats();
    var rules = require_rules();
    var $dataMetaSchema = require_data();
    var util = require_util();
    module2.exports = Ajv2;
    Ajv2.prototype.validate = validate;
    Ajv2.prototype.compile = compile;
    Ajv2.prototype.addSchema = addSchema;
    Ajv2.prototype.addMetaSchema = addMetaSchema;
    Ajv2.prototype.validateSchema = validateSchema;
    Ajv2.prototype.getSchema = getSchema;
    Ajv2.prototype.removeSchema = removeSchema;
    Ajv2.prototype.addFormat = addFormat;
    Ajv2.prototype.errorsText = errorsText;
    Ajv2.prototype._addSchema = _addSchema;
    Ajv2.prototype._compile = _compile;
    Ajv2.prototype.compileAsync = require_async();
    var customKeyword = require_keyword();
    Ajv2.prototype.addKeyword = customKeyword.add;
    Ajv2.prototype.getKeyword = customKeyword.get;
    Ajv2.prototype.removeKeyword = customKeyword.remove;
    Ajv2.prototype.validateKeyword = customKeyword.validate;
    var errorClasses = require_error_classes();
    Ajv2.ValidationError = errorClasses.Validation;
    Ajv2.MissingRefError = errorClasses.MissingRef;
    Ajv2.$dataMetaSchema = $dataMetaSchema;
    var META_SCHEMA_ID = "http://json-schema.org/draft-07/schema";
    var META_IGNORE_OPTIONS = ["removeAdditional", "useDefaults", "coerceTypes", "strictDefaults"];
    var META_SUPPORT_DATA = ["/properties"];
    function Ajv2(opts) {
      if (!(this instanceof Ajv2)) return new Ajv2(opts);
      opts = this._opts = util.copy(opts) || {};
      setLogger(this);
      this._schemas = {};
      this._refs = {};
      this._fragments = {};
      this._formats = formats(opts.format);
      this._cache = opts.cache || new Cache();
      this._loadingSchemas = {};
      this._compilations = [];
      this.RULES = rules();
      this._getId = chooseGetId(opts);
      opts.loopRequired = opts.loopRequired || Infinity;
      if (opts.errorDataPath == "property") opts._errorDataPathProperty = true;
      if (opts.serialize === void 0) opts.serialize = stableStringify;
      this._metaOpts = getMetaSchemaOptions(this);
      if (opts.formats) addInitialFormats(this);
      if (opts.keywords) addInitialKeywords(this);
      addDefaultMetaSchema(this);
      if (typeof opts.meta == "object") this.addMetaSchema(opts.meta);
      if (opts.nullable) this.addKeyword("nullable", { metaSchema: { type: "boolean" } });
      addInitialSchemas(this);
    }
    function validate(schemaKeyRef, data) {
      var v;
      if (typeof schemaKeyRef == "string") {
        v = this.getSchema(schemaKeyRef);
        if (!v) throw new Error('no schema with key or ref "' + schemaKeyRef + '"');
      } else {
        var schemaObj = this._addSchema(schemaKeyRef);
        v = schemaObj.validate || this._compile(schemaObj);
      }
      var valid = v(data);
      if (v.$async !== true) this.errors = v.errors;
      return valid;
    }
    function compile(schema, _meta) {
      var schemaObj = this._addSchema(schema, void 0, _meta);
      return schemaObj.validate || this._compile(schemaObj);
    }
    function addSchema(schema, key, _skipValidation, _meta) {
      if (Array.isArray(schema)) {
        for (var i2 = 0; i2 < schema.length; i2++) this.addSchema(schema[i2], void 0, _skipValidation, _meta);
        return this;
      }
      var id = this._getId(schema);
      if (id !== void 0 && typeof id != "string")
        throw new Error("schema id must be string");
      key = resolve2.normalizeId(key || id);
      checkUnique(this, key);
      this._schemas[key] = this._addSchema(schema, _skipValidation, _meta, true);
      return this;
    }
    function addMetaSchema(schema, key, skipValidation) {
      this.addSchema(schema, key, skipValidation, true);
      return this;
    }
    function validateSchema(schema, throwOrLogError) {
      var $schema = schema.$schema;
      if ($schema !== void 0 && typeof $schema != "string")
        throw new Error("$schema must be a string");
      $schema = $schema || this._opts.defaultMeta || defaultMeta(this);
      if (!$schema) {
        this.logger.warn("meta-schema not available");
        this.errors = null;
        return true;
      }
      var valid = this.validate($schema, schema);
      if (!valid && throwOrLogError) {
        var message = "schema is invalid: " + this.errorsText();
        if (this._opts.validateSchema == "log") this.logger.error(message);
        else throw new Error(message);
      }
      return valid;
    }
    function defaultMeta(self) {
      var meta = self._opts.meta;
      self._opts.defaultMeta = typeof meta == "object" ? self._getId(meta) || meta : self.getSchema(META_SCHEMA_ID) ? META_SCHEMA_ID : void 0;
      return self._opts.defaultMeta;
    }
    function getSchema(keyRef) {
      var schemaObj = _getSchemaObj(this, keyRef);
      switch (typeof schemaObj) {
        case "object":
          return schemaObj.validate || this._compile(schemaObj);
        case "string":
          return this.getSchema(schemaObj);
        case "undefined":
          return _getSchemaFragment(this, keyRef);
      }
    }
    function _getSchemaFragment(self, ref) {
      var res = resolve2.schema.call(self, { schema: {} }, ref);
      if (res) {
        var schema = res.schema, root = res.root, baseId = res.baseId;
        var v = compileSchema.call(self, schema, root, void 0, baseId);
        self._fragments[ref] = new SchemaObject({
          ref,
          fragment: true,
          schema,
          root,
          baseId,
          validate: v
        });
        return v;
      }
    }
    function _getSchemaObj(self, keyRef) {
      keyRef = resolve2.normalizeId(keyRef);
      return self._schemas[keyRef] || self._refs[keyRef] || self._fragments[keyRef];
    }
    function removeSchema(schemaKeyRef) {
      if (schemaKeyRef instanceof RegExp) {
        _removeAllSchemas(this, this._schemas, schemaKeyRef);
        _removeAllSchemas(this, this._refs, schemaKeyRef);
        return this;
      }
      switch (typeof schemaKeyRef) {
        case "undefined":
          _removeAllSchemas(this, this._schemas);
          _removeAllSchemas(this, this._refs);
          this._cache.clear();
          return this;
        case "string":
          var schemaObj = _getSchemaObj(this, schemaKeyRef);
          if (schemaObj) this._cache.del(schemaObj.cacheKey);
          delete this._schemas[schemaKeyRef];
          delete this._refs[schemaKeyRef];
          return this;
        case "object":
          var serialize = this._opts.serialize;
          var cacheKey = serialize ? serialize(schemaKeyRef) : schemaKeyRef;
          this._cache.del(cacheKey);
          var id = this._getId(schemaKeyRef);
          if (id) {
            id = resolve2.normalizeId(id);
            delete this._schemas[id];
            delete this._refs[id];
          }
      }
      return this;
    }
    function _removeAllSchemas(self, schemas, regex) {
      for (var keyRef in schemas) {
        var schemaObj = schemas[keyRef];
        if (!schemaObj.meta && (!regex || regex.test(keyRef))) {
          self._cache.del(schemaObj.cacheKey);
          delete schemas[keyRef];
        }
      }
    }
    function _addSchema(schema, skipValidation, meta, shouldAddSchema) {
      if (typeof schema != "object" && typeof schema != "boolean")
        throw new Error("schema should be object or boolean");
      var serialize = this._opts.serialize;
      var cacheKey = serialize ? serialize(schema) : schema;
      var cached = this._cache.get(cacheKey);
      if (cached) return cached;
      shouldAddSchema = shouldAddSchema || this._opts.addUsedSchema !== false;
      var id = resolve2.normalizeId(this._getId(schema));
      if (id && shouldAddSchema) checkUnique(this, id);
      var willValidate = this._opts.validateSchema !== false && !skipValidation;
      var recursiveMeta;
      if (willValidate && !(recursiveMeta = id && id == resolve2.normalizeId(schema.$schema)))
        this.validateSchema(schema, true);
      var localRefs = resolve2.ids.call(this, schema);
      var schemaObj = new SchemaObject({
        id,
        schema,
        localRefs,
        cacheKey,
        meta
      });
      if (id[0] != "#" && shouldAddSchema) this._refs[id] = schemaObj;
      this._cache.put(cacheKey, schemaObj);
      if (willValidate && recursiveMeta) this.validateSchema(schema, true);
      return schemaObj;
    }
    function _compile(schemaObj, root) {
      if (schemaObj.compiling) {
        schemaObj.validate = callValidate;
        callValidate.schema = schemaObj.schema;
        callValidate.errors = null;
        callValidate.root = root ? root : callValidate;
        if (schemaObj.schema.$async === true)
          callValidate.$async = true;
        return callValidate;
      }
      schemaObj.compiling = true;
      var currentOpts;
      if (schemaObj.meta) {
        currentOpts = this._opts;
        this._opts = this._metaOpts;
      }
      var v;
      try {
        v = compileSchema.call(this, schemaObj.schema, root, schemaObj.localRefs);
      } catch (e) {
        delete schemaObj.validate;
        throw e;
      } finally {
        schemaObj.compiling = false;
        if (schemaObj.meta) this._opts = currentOpts;
      }
      schemaObj.validate = v;
      schemaObj.refs = v.refs;
      schemaObj.refVal = v.refVal;
      schemaObj.root = v.root;
      return v;
      function callValidate() {
        var _validate = schemaObj.validate;
        var result = _validate.apply(this, arguments);
        callValidate.errors = _validate.errors;
        return result;
      }
    }
    function chooseGetId(opts) {
      switch (opts.schemaId) {
        case "auto":
          return _get$IdOrId;
        case "id":
          return _getId;
        default:
          return _get$Id;
      }
    }
    function _getId(schema) {
      if (schema.$id) this.logger.warn("schema $id ignored", schema.$id);
      return schema.id;
    }
    function _get$Id(schema) {
      if (schema.id) this.logger.warn("schema id ignored", schema.id);
      return schema.$id;
    }
    function _get$IdOrId(schema) {
      if (schema.$id && schema.id && schema.$id != schema.id)
        throw new Error("schema $id is different from id");
      return schema.$id || schema.id;
    }
    function errorsText(errors, options) {
      errors = errors || this.errors;
      if (!errors) return "No errors";
      options = options || {};
      var separator = options.separator === void 0 ? ", " : options.separator;
      var dataVar = options.dataVar === void 0 ? "data" : options.dataVar;
      var text = "";
      for (var i2 = 0; i2 < errors.length; i2++) {
        var e = errors[i2];
        if (e) text += dataVar + e.dataPath + " " + e.message + separator;
      }
      return text.slice(0, -separator.length);
    }
    function addFormat(name, format) {
      if (typeof format == "string") format = new RegExp(format);
      this._formats[name] = format;
      return this;
    }
    function addDefaultMetaSchema(self) {
      var $dataSchema;
      if (self._opts.$data) {
        $dataSchema = require_data2();
        self.addMetaSchema($dataSchema, $dataSchema.$id, true);
      }
      if (self._opts.meta === false) return;
      var metaSchema = require_json_schema_draft_07();
      if (self._opts.$data) metaSchema = $dataMetaSchema(metaSchema, META_SUPPORT_DATA);
      self.addMetaSchema(metaSchema, META_SCHEMA_ID, true);
      self._refs["http://json-schema.org/schema"] = META_SCHEMA_ID;
    }
    function addInitialSchemas(self) {
      var optsSchemas = self._opts.schemas;
      if (!optsSchemas) return;
      if (Array.isArray(optsSchemas)) self.addSchema(optsSchemas);
      else for (var key in optsSchemas) self.addSchema(optsSchemas[key], key);
    }
    function addInitialFormats(self) {
      for (var name in self._opts.formats) {
        var format = self._opts.formats[name];
        self.addFormat(name, format);
      }
    }
    function addInitialKeywords(self) {
      for (var name in self._opts.keywords) {
        var keyword = self._opts.keywords[name];
        self.addKeyword(name, keyword);
      }
    }
    function checkUnique(self, id) {
      if (self._schemas[id] || self._refs[id])
        throw new Error('schema with key or id "' + id + '" already exists');
    }
    function getMetaSchemaOptions(self) {
      var metaOpts = util.copy(self._opts);
      for (var i2 = 0; i2 < META_IGNORE_OPTIONS.length; i2++)
        delete metaOpts[META_IGNORE_OPTIONS[i2]];
      return metaOpts;
    }
    function setLogger(self) {
      var logger = self._opts.logger;
      if (logger === false) {
        self.logger = { log: noop, warn: noop, error: noop };
      } else {
        if (logger === void 0) logger = console;
        if (!(typeof logger == "object" && logger.log && logger.warn && logger.error))
          throw new Error("logger must implement log, warn and error methods");
        self.logger = logger;
      }
    }
    function noop() {
    }
  }
});

// packages/plugin-api/node_modules/semver/internal/constants.js
var require_constants = __commonJS({
  "packages/plugin-api/node_modules/semver/internal/constants.js"(exports2, module2) {
    "use strict";
    var SEMVER_SPEC_VERSION = "2.0.0";
    var MAX_LENGTH = 256;
    var MAX_SAFE_INTEGER = Number.MAX_SAFE_INTEGER || /* istanbul ignore next */
    9007199254740991;
    var MAX_SAFE_COMPONENT_LENGTH = 16;
    var MAX_SAFE_BUILD_LENGTH = MAX_LENGTH - 6;
    var WHITESPACE_CHARACTERS = [
      "	",
      "\n",
      "\v",
      "\f",
      "\r",
      " ",
      "\xA0",
      "\u1680",
      "\u2000",
      "\u2001",
      "\u2002",
      "\u2003",
      "\u2004",
      "\u2005",
      "\u2006",
      "\u2007",
      "\u2008",
      "\u2009",
      "\u200A",
      "\u2028",
      "\u2029",
      "\u202F",
      "\u205F",
      "\u3000",
      "\uFEFF"
    ];
    var RELEASE_TYPES = [
      "major",
      "premajor",
      "minor",
      "preminor",
      "patch",
      "prepatch",
      "prerelease"
    ];
    module2.exports = {
      MAX_LENGTH,
      MAX_SAFE_COMPONENT_LENGTH,
      MAX_SAFE_BUILD_LENGTH,
      MAX_SAFE_INTEGER,
      WHITESPACE_CHARACTERS,
      RELEASE_TYPES,
      SEMVER_SPEC_VERSION,
      FLAG_INCLUDE_PRERELEASE: 1,
      FLAG_LOOSE: 2
    };
  }
});

// packages/plugin-api/node_modules/semver/internal/debug.js
var require_debug = __commonJS({
  "packages/plugin-api/node_modules/semver/internal/debug.js"(exports2, module2) {
    "use strict";
    var debug = typeof process === "object" && process.env && process.env.NODE_DEBUG && /\bsemver\b/i.test(process.env.NODE_DEBUG) ? (...args) => console.error("SEMVER", ...args) : () => {
    };
    module2.exports = debug;
  }
});

// packages/plugin-api/node_modules/semver/internal/re.js
var require_re = __commonJS({
  "packages/plugin-api/node_modules/semver/internal/re.js"(exports2, module2) {
    "use strict";
    var {
      MAX_SAFE_COMPONENT_LENGTH,
      MAX_SAFE_BUILD_LENGTH,
      MAX_LENGTH
    } = require_constants();
    var debug = require_debug();
    exports2 = module2.exports = {};
    var re2 = exports2.re = [];
    var safeRe = exports2.safeRe = [];
    var src = exports2.src = [];
    var safeSrc = exports2.safeSrc = [];
    var t = exports2.t = {};
    var R2 = 0;
    var LETTERDASHNUMBER = "[a-zA-Z0-9-]";
    var safeRegexReplacements = [
      ["\\s", 1],
      ["\\d", MAX_LENGTH],
      [LETTERDASHNUMBER, MAX_SAFE_BUILD_LENGTH]
    ];
    var makeSafeRegex = (value) => {
      for (const [token, max] of safeRegexReplacements) {
        value = value.split(`${token}*`).join(`${token}{0,${max}}`).split(`${token}+`).join(`${token}{1,${max}}`);
      }
      return value;
    };
    var createToken = (name, value, isGlobal) => {
      const safe = makeSafeRegex(value);
      const index = R2++;
      debug(name, index, value);
      t[name] = index;
      src[index] = value;
      safeSrc[index] = safe;
      re2[index] = new RegExp(value, isGlobal ? "g" : void 0);
      safeRe[index] = new RegExp(safe, isGlobal ? "g" : void 0);
    };
    createToken("NUMERICIDENTIFIER", "0|[1-9]\\d*");
    createToken("NUMERICIDENTIFIERLOOSE", "\\d+");
    createToken("NONNUMERICIDENTIFIER", `\\d*[a-zA-Z-]${LETTERDASHNUMBER}*`);
    createToken("MAINVERSION", `(${src[t.NUMERICIDENTIFIER]})\\.(${src[t.NUMERICIDENTIFIER]})\\.(${src[t.NUMERICIDENTIFIER]})`);
    createToken("MAINVERSIONLOOSE", `(${src[t.NUMERICIDENTIFIERLOOSE]})\\.(${src[t.NUMERICIDENTIFIERLOOSE]})\\.(${src[t.NUMERICIDENTIFIERLOOSE]})`);
    createToken("PRERELEASEIDENTIFIER", `(?:${src[t.NONNUMERICIDENTIFIER]}|${src[t.NUMERICIDENTIFIER]})`);
    createToken("PRERELEASEIDENTIFIERLOOSE", `(?:${src[t.NONNUMERICIDENTIFIER]}|${src[t.NUMERICIDENTIFIERLOOSE]})`);
    createToken("PRERELEASE", `(?:-(${src[t.PRERELEASEIDENTIFIER]}(?:\\.${src[t.PRERELEASEIDENTIFIER]})*))`);
    createToken("PRERELEASELOOSE", `(?:-?(${src[t.PRERELEASEIDENTIFIERLOOSE]}(?:\\.${src[t.PRERELEASEIDENTIFIERLOOSE]})*))`);
    createToken("BUILDIDENTIFIER", `${LETTERDASHNUMBER}+`);
    createToken("BUILD", `(?:\\+(${src[t.BUILDIDENTIFIER]}(?:\\.${src[t.BUILDIDENTIFIER]})*))`);
    createToken("FULLPLAIN", `v?${src[t.MAINVERSION]}${src[t.PRERELEASE]}?${src[t.BUILD]}?`);
    createToken("FULL", `^${src[t.FULLPLAIN]}$`);
    createToken("LOOSEPLAIN", `[v=\\s]*${src[t.MAINVERSIONLOOSE]}${src[t.PRERELEASELOOSE]}?${src[t.BUILD]}?`);
    createToken("LOOSE", `^${src[t.LOOSEPLAIN]}$`);
    createToken("GTLT", "((?:<|>)?=?)");
    createToken("XRANGEIDENTIFIERLOOSE", `${src[t.NUMERICIDENTIFIERLOOSE]}|x|X|\\*`);
    createToken("XRANGEIDENTIFIER", `${src[t.NUMERICIDENTIFIER]}|x|X|\\*`);
    createToken("XRANGEPLAIN", `[v=\\s]*(${src[t.XRANGEIDENTIFIER]})(?:\\.(${src[t.XRANGEIDENTIFIER]})(?:\\.(${src[t.XRANGEIDENTIFIER]})(?:${src[t.PRERELEASE]})?${src[t.BUILD]}?)?)?`);
    createToken("XRANGEPLAINLOOSE", `[v=\\s]*(${src[t.XRANGEIDENTIFIERLOOSE]})(?:\\.(${src[t.XRANGEIDENTIFIERLOOSE]})(?:\\.(${src[t.XRANGEIDENTIFIERLOOSE]})(?:${src[t.PRERELEASELOOSE]})?${src[t.BUILD]}?)?)?`);
    createToken("XRANGE", `^${src[t.GTLT]}\\s*${src[t.XRANGEPLAIN]}$`);
    createToken("XRANGELOOSE", `^${src[t.GTLT]}\\s*${src[t.XRANGEPLAINLOOSE]}$`);
    createToken("COERCEPLAIN", `${"(^|[^\\d])(\\d{1,"}${MAX_SAFE_COMPONENT_LENGTH}})(?:\\.(\\d{1,${MAX_SAFE_COMPONENT_LENGTH}}))?(?:\\.(\\d{1,${MAX_SAFE_COMPONENT_LENGTH}}))?`);
    createToken("COERCE", `${src[t.COERCEPLAIN]}(?:$|[^\\d])`);
    createToken("COERCEFULL", src[t.COERCEPLAIN] + `(?:${src[t.PRERELEASE]})?(?:${src[t.BUILD]})?(?:$|[^\\d])`);
    createToken("COERCERTL", src[t.COERCE], true);
    createToken("COERCERTLFULL", src[t.COERCEFULL], true);
    createToken("LONETILDE", "(?:~>?)");
    createToken("TILDETRIM", `(\\s*)${src[t.LONETILDE]}\\s+`, true);
    exports2.tildeTrimReplace = "$1~";
    createToken("TILDE", `^${src[t.LONETILDE]}${src[t.XRANGEPLAIN]}$`);
    createToken("TILDELOOSE", `^${src[t.LONETILDE]}${src[t.XRANGEPLAINLOOSE]}$`);
    createToken("LONECARET", "(?:\\^)");
    createToken("CARETTRIM", `(\\s*)${src[t.LONECARET]}\\s+`, true);
    exports2.caretTrimReplace = "$1^";
    createToken("CARET", `^${src[t.LONECARET]}${src[t.XRANGEPLAIN]}$`);
    createToken("CARETLOOSE", `^${src[t.LONECARET]}${src[t.XRANGEPLAINLOOSE]}$`);
    createToken("COMPARATORLOOSE", `^${src[t.GTLT]}\\s*(${src[t.LOOSEPLAIN]})$|^$`);
    createToken("COMPARATOR", `^${src[t.GTLT]}\\s*(${src[t.FULLPLAIN]})$|^$`);
    createToken("COMPARATORTRIM", `(\\s*)${src[t.GTLT]}\\s*(${src[t.LOOSEPLAIN]}|${src[t.XRANGEPLAIN]})`, true);
    exports2.comparatorTrimReplace = "$1$2$3";
    createToken("HYPHENRANGE", `^\\s*(${src[t.XRANGEPLAIN]})\\s+-\\s+(${src[t.XRANGEPLAIN]})\\s*$`);
    createToken("HYPHENRANGELOOSE", `^\\s*(${src[t.XRANGEPLAINLOOSE]})\\s+-\\s+(${src[t.XRANGEPLAINLOOSE]})\\s*$`);
    createToken("STAR", "(<|>)?=?\\s*\\*");
    createToken("GTE0", "^\\s*>=\\s*0\\.0\\.0\\s*$");
    createToken("GTE0PRE", "^\\s*>=\\s*0\\.0\\.0-0\\s*$");
  }
});

// packages/plugin-api/node_modules/semver/internal/parse-options.js
var require_parse_options = __commonJS({
  "packages/plugin-api/node_modules/semver/internal/parse-options.js"(exports2, module2) {
    "use strict";
    var looseOption = Object.freeze({ loose: true });
    var emptyOpts = Object.freeze({});
    var parseOptions = (options) => {
      if (!options) {
        return emptyOpts;
      }
      if (typeof options !== "object") {
        return looseOption;
      }
      return options;
    };
    module2.exports = parseOptions;
  }
});

// packages/plugin-api/node_modules/semver/internal/identifiers.js
var require_identifiers = __commonJS({
  "packages/plugin-api/node_modules/semver/internal/identifiers.js"(exports2, module2) {
    "use strict";
    var numeric = /^[0-9]+$/;
    var compareIdentifiers = (a, b2) => {
      if (typeof a === "number" && typeof b2 === "number") {
        return a === b2 ? 0 : a < b2 ? -1 : 1;
      }
      const anum = numeric.test(a);
      const bnum = numeric.test(b2);
      if (anum && bnum) {
        a = +a;
        b2 = +b2;
      }
      return a === b2 ? 0 : anum && !bnum ? -1 : bnum && !anum ? 1 : a < b2 ? -1 : 1;
    };
    var rcompareIdentifiers = (a, b2) => compareIdentifiers(b2, a);
    module2.exports = {
      compareIdentifiers,
      rcompareIdentifiers
    };
  }
});

// packages/plugin-api/node_modules/semver/classes/semver.js
var require_semver = __commonJS({
  "packages/plugin-api/node_modules/semver/classes/semver.js"(exports2, module2) {
    "use strict";
    var debug = require_debug();
    var { MAX_LENGTH, MAX_SAFE_INTEGER } = require_constants();
    var { safeRe: re2, t } = require_re();
    var parseOptions = require_parse_options();
    var { compareIdentifiers } = require_identifiers();
    var isPrereleaseIdentifier = (prerelease, identifier) => {
      const identifiers = identifier.split(".");
      if (identifiers.length > prerelease.length) {
        return false;
      }
      for (let i2 = 0; i2 < identifiers.length; i2++) {
        if (compareIdentifiers(prerelease[i2], identifiers[i2]) !== 0) {
          return false;
        }
      }
      return true;
    };
    var SemVer = class _SemVer {
      constructor(version, options) {
        options = parseOptions(options);
        if (version instanceof _SemVer) {
          if (version.loose === !!options.loose && version.includePrerelease === !!options.includePrerelease) {
            return version;
          } else {
            version = version.version;
          }
        } else if (typeof version !== "string") {
          throw new TypeError(`Invalid version. Must be a string. Got type "${typeof version}".`);
        }
        if (version.length > MAX_LENGTH) {
          throw new TypeError(
            `version is longer than ${MAX_LENGTH} characters`
          );
        }
        debug("SemVer", version, options);
        this.options = options;
        this.loose = !!options.loose;
        this.includePrerelease = !!options.includePrerelease;
        const m = version.trim().match(options.loose ? re2[t.LOOSE] : re2[t.FULL]);
        if (!m) {
          throw new TypeError(`Invalid Version: ${version}`);
        }
        this.raw = version;
        this.major = +m[1];
        this.minor = +m[2];
        this.patch = +m[3];
        if (this.major > MAX_SAFE_INTEGER || this.major < 0) {
          throw new TypeError("Invalid major version");
        }
        if (this.minor > MAX_SAFE_INTEGER || this.minor < 0) {
          throw new TypeError("Invalid minor version");
        }
        if (this.patch > MAX_SAFE_INTEGER || this.patch < 0) {
          throw new TypeError("Invalid patch version");
        }
        if (!m[4]) {
          this.prerelease = [];
        } else {
          this.prerelease = m[4].split(".").map((id) => {
            if (/^[0-9]+$/.test(id)) {
              const num = +id;
              if (num >= 0 && num < MAX_SAFE_INTEGER) {
                return num;
              }
            }
            return id;
          });
        }
        this.build = m[5] ? m[5].split(".") : [];
        this.format();
      }
      format() {
        this.version = `${this.major}.${this.minor}.${this.patch}`;
        if (this.prerelease.length) {
          this.version += `-${this.prerelease.join(".")}`;
        }
        return this.version;
      }
      toString() {
        return this.version;
      }
      compare(other) {
        debug("SemVer.compare", this.version, this.options, other);
        if (!(other instanceof _SemVer)) {
          if (typeof other === "string" && other === this.version) {
            return 0;
          }
          other = new _SemVer(other, this.options);
        }
        if (other.version === this.version) {
          return 0;
        }
        return this.compareMain(other) || this.comparePre(other);
      }
      compareMain(other) {
        if (!(other instanceof _SemVer)) {
          other = new _SemVer(other, this.options);
        }
        if (this.major < other.major) {
          return -1;
        }
        if (this.major > other.major) {
          return 1;
        }
        if (this.minor < other.minor) {
          return -1;
        }
        if (this.minor > other.minor) {
          return 1;
        }
        if (this.patch < other.patch) {
          return -1;
        }
        if (this.patch > other.patch) {
          return 1;
        }
        return 0;
      }
      comparePre(other) {
        if (!(other instanceof _SemVer)) {
          other = new _SemVer(other, this.options);
        }
        if (this.prerelease.length && !other.prerelease.length) {
          return -1;
        } else if (!this.prerelease.length && other.prerelease.length) {
          return 1;
        } else if (!this.prerelease.length && !other.prerelease.length) {
          return 0;
        }
        let i2 = 0;
        do {
          const a = this.prerelease[i2];
          const b2 = other.prerelease[i2];
          debug("prerelease compare", i2, a, b2);
          if (a === void 0 && b2 === void 0) {
            return 0;
          } else if (b2 === void 0) {
            return 1;
          } else if (a === void 0) {
            return -1;
          } else if (a === b2) {
            continue;
          } else {
            return compareIdentifiers(a, b2);
          }
        } while (++i2);
      }
      compareBuild(other) {
        if (!(other instanceof _SemVer)) {
          other = new _SemVer(other, this.options);
        }
        let i2 = 0;
        do {
          const a = this.build[i2];
          const b2 = other.build[i2];
          debug("build compare", i2, a, b2);
          if (a === void 0 && b2 === void 0) {
            return 0;
          } else if (b2 === void 0) {
            return 1;
          } else if (a === void 0) {
            return -1;
          } else if (a === b2) {
            continue;
          } else {
            return compareIdentifiers(a, b2);
          }
        } while (++i2);
      }
      // preminor will bump the version up to the next minor release, and immediately
      // down to pre-release. premajor and prepatch work the same way.
      inc(release, identifier, identifierBase) {
        if (release.startsWith("pre")) {
          if (!identifier && identifierBase === false) {
            throw new Error("invalid increment argument: identifier is empty");
          }
          if (identifier) {
            const match = `-${identifier}`.match(this.options.loose ? re2[t.PRERELEASELOOSE] : re2[t.PRERELEASE]);
            if (!match || match[1] !== identifier) {
              throw new Error(`invalid identifier: ${identifier}`);
            }
          }
        }
        switch (release) {
          case "premajor":
            this.prerelease.length = 0;
            this.patch = 0;
            this.minor = 0;
            this.major++;
            this.inc("pre", identifier, identifierBase);
            break;
          case "preminor":
            this.prerelease.length = 0;
            this.patch = 0;
            this.minor++;
            this.inc("pre", identifier, identifierBase);
            break;
          case "prepatch":
            this.prerelease.length = 0;
            this.inc("patch", identifier, identifierBase);
            this.inc("pre", identifier, identifierBase);
            break;
          // If the input is a non-prerelease version, this acts the same as
          // prepatch.
          case "prerelease":
            if (this.prerelease.length === 0) {
              this.inc("patch", identifier, identifierBase);
            }
            this.inc("pre", identifier, identifierBase);
            break;
          case "release":
            if (this.prerelease.length === 0) {
              throw new Error(`version ${this.raw} is not a prerelease`);
            }
            this.prerelease.length = 0;
            break;
          case "major":
            if (this.minor !== 0 || this.patch !== 0 || this.prerelease.length === 0) {
              this.major++;
            }
            this.minor = 0;
            this.patch = 0;
            this.prerelease = [];
            break;
          case "minor":
            if (this.patch !== 0 || this.prerelease.length === 0) {
              this.minor++;
            }
            this.patch = 0;
            this.prerelease = [];
            break;
          case "patch":
            if (this.prerelease.length === 0) {
              this.patch++;
            }
            this.prerelease = [];
            break;
          // This probably shouldn't be used publicly.
          // 1.0.0 'pre' would become 1.0.0-0 which is the wrong direction.
          case "pre": {
            const base = Number(identifierBase) ? 1 : 0;
            if (this.prerelease.length === 0) {
              this.prerelease = [base];
            } else {
              let i2 = this.prerelease.length;
              while (--i2 >= 0) {
                if (typeof this.prerelease[i2] === "number") {
                  this.prerelease[i2]++;
                  i2 = -2;
                }
              }
              if (i2 === -1) {
                if (identifier === this.prerelease.join(".") && identifierBase === false) {
                  throw new Error("invalid increment argument: identifier already exists");
                }
                this.prerelease.push(base);
              }
            }
            if (identifier) {
              let prerelease = [identifier, base];
              if (identifierBase === false) {
                prerelease = [identifier];
              }
              if (isPrereleaseIdentifier(this.prerelease, identifier)) {
                const prereleaseBase = this.prerelease[identifier.split(".").length];
                if (isNaN(prereleaseBase)) {
                  this.prerelease = prerelease;
                }
              } else {
                this.prerelease = prerelease;
              }
            }
            break;
          }
          default:
            throw new Error(`invalid increment argument: ${release}`);
        }
        this.raw = this.format();
        if (this.build.length) {
          this.raw += `+${this.build.join(".")}`;
        }
        return this;
      }
    };
    module2.exports = SemVer;
  }
});

// packages/plugin-api/node_modules/semver/functions/parse.js
var require_parse = __commonJS({
  "packages/plugin-api/node_modules/semver/functions/parse.js"(exports2, module2) {
    "use strict";
    var SemVer = require_semver();
    var parse = (version, options, throwErrors = false) => {
      if (version instanceof SemVer) {
        return version;
      }
      try {
        return new SemVer(version, options);
      } catch (er) {
        if (!throwErrors) {
          return null;
        }
        throw er;
      }
    };
    module2.exports = parse;
  }
});

// packages/plugin-api/node_modules/semver/functions/valid.js
var require_valid = __commonJS({
  "packages/plugin-api/node_modules/semver/functions/valid.js"(exports2, module2) {
    "use strict";
    var parse = require_parse();
    var valid = (version, options) => {
      const v = parse(version, options);
      return v ? v.version : null;
    };
    module2.exports = valid;
  }
});

// packages/plugin-api/node_modules/semver/functions/clean.js
var require_clean = __commonJS({
  "packages/plugin-api/node_modules/semver/functions/clean.js"(exports2, module2) {
    "use strict";
    var parse = require_parse();
    var clean = (version, options) => {
      const s = parse(version.trim().replace(/^[=v]+/, ""), options);
      return s ? s.version : null;
    };
    module2.exports = clean;
  }
});

// packages/plugin-api/node_modules/semver/functions/inc.js
var require_inc = __commonJS({
  "packages/plugin-api/node_modules/semver/functions/inc.js"(exports2, module2) {
    "use strict";
    var SemVer = require_semver();
    var inc = (version, release, options, identifier, identifierBase) => {
      if (typeof options === "string") {
        identifierBase = identifier;
        identifier = options;
        options = void 0;
      }
      try {
        return new SemVer(
          version instanceof SemVer ? version.version : version,
          options
        ).inc(release, identifier, identifierBase).version;
      } catch (er) {
        return null;
      }
    };
    module2.exports = inc;
  }
});

// packages/plugin-api/node_modules/semver/functions/diff.js
var require_diff = __commonJS({
  "packages/plugin-api/node_modules/semver/functions/diff.js"(exports2, module2) {
    "use strict";
    var parse = require_parse();
    var diff = (version1, version2) => {
      const v1 = parse(version1, null, true);
      const v2 = parse(version2, null, true);
      const comparison = v1.compare(v2);
      if (comparison === 0) {
        return null;
      }
      const v1Higher = comparison > 0;
      const highVersion = v1Higher ? v1 : v2;
      const lowVersion = v1Higher ? v2 : v1;
      const highHasPre = !!highVersion.prerelease.length;
      const lowHasPre = !!lowVersion.prerelease.length;
      if (lowHasPre && !highHasPre) {
        if (!lowVersion.patch && !lowVersion.minor) {
          return "major";
        }
        if (lowVersion.compareMain(highVersion) === 0) {
          if (lowVersion.minor && !lowVersion.patch) {
            return "minor";
          }
          return "patch";
        }
      }
      const prefix = highHasPre ? "pre" : "";
      if (v1.major !== v2.major) {
        return prefix + "major";
      }
      if (v1.minor !== v2.minor) {
        return prefix + "minor";
      }
      if (v1.patch !== v2.patch) {
        return prefix + "patch";
      }
      return "prerelease";
    };
    module2.exports = diff;
  }
});

// packages/plugin-api/node_modules/semver/functions/major.js
var require_major = __commonJS({
  "packages/plugin-api/node_modules/semver/functions/major.js"(exports2, module2) {
    "use strict";
    var SemVer = require_semver();
    var major = (a, loose) => new SemVer(a, loose).major;
    module2.exports = major;
  }
});

// packages/plugin-api/node_modules/semver/functions/minor.js
var require_minor = __commonJS({
  "packages/plugin-api/node_modules/semver/functions/minor.js"(exports2, module2) {
    "use strict";
    var SemVer = require_semver();
    var minor = (a, loose) => new SemVer(a, loose).minor;
    module2.exports = minor;
  }
});

// packages/plugin-api/node_modules/semver/functions/patch.js
var require_patch = __commonJS({
  "packages/plugin-api/node_modules/semver/functions/patch.js"(exports2, module2) {
    "use strict";
    var SemVer = require_semver();
    var patch = (a, loose) => new SemVer(a, loose).patch;
    module2.exports = patch;
  }
});

// packages/plugin-api/node_modules/semver/functions/prerelease.js
var require_prerelease = __commonJS({
  "packages/plugin-api/node_modules/semver/functions/prerelease.js"(exports2, module2) {
    "use strict";
    var parse = require_parse();
    var prerelease = (version, options) => {
      const parsed = parse(version, options);
      return parsed && parsed.prerelease.length ? parsed.prerelease : null;
    };
    module2.exports = prerelease;
  }
});

// packages/plugin-api/node_modules/semver/functions/compare.js
var require_compare = __commonJS({
  "packages/plugin-api/node_modules/semver/functions/compare.js"(exports2, module2) {
    "use strict";
    var SemVer = require_semver();
    var compare = (a, b2, loose) => new SemVer(a, loose).compare(new SemVer(b2, loose));
    module2.exports = compare;
  }
});

// packages/plugin-api/node_modules/semver/functions/rcompare.js
var require_rcompare = __commonJS({
  "packages/plugin-api/node_modules/semver/functions/rcompare.js"(exports2, module2) {
    "use strict";
    var compare = require_compare();
    var rcompare = (a, b2, loose) => compare(b2, a, loose);
    module2.exports = rcompare;
  }
});

// packages/plugin-api/node_modules/semver/functions/compare-loose.js
var require_compare_loose = __commonJS({
  "packages/plugin-api/node_modules/semver/functions/compare-loose.js"(exports2, module2) {
    "use strict";
    var compare = require_compare();
    var compareLoose = (a, b2) => compare(a, b2, true);
    module2.exports = compareLoose;
  }
});

// packages/plugin-api/node_modules/semver/functions/compare-build.js
var require_compare_build = __commonJS({
  "packages/plugin-api/node_modules/semver/functions/compare-build.js"(exports2, module2) {
    "use strict";
    var SemVer = require_semver();
    var compareBuild = (a, b2, loose) => {
      const versionA = new SemVer(a, loose);
      const versionB = new SemVer(b2, loose);
      return versionA.compare(versionB) || versionA.compareBuild(versionB);
    };
    module2.exports = compareBuild;
  }
});

// packages/plugin-api/node_modules/semver/functions/sort.js
var require_sort = __commonJS({
  "packages/plugin-api/node_modules/semver/functions/sort.js"(exports2, module2) {
    "use strict";
    var compareBuild = require_compare_build();
    var sort = (list, loose) => list.sort((a, b2) => compareBuild(a, b2, loose));
    module2.exports = sort;
  }
});

// packages/plugin-api/node_modules/semver/functions/rsort.js
var require_rsort = __commonJS({
  "packages/plugin-api/node_modules/semver/functions/rsort.js"(exports2, module2) {
    "use strict";
    var compareBuild = require_compare_build();
    var rsort = (list, loose) => list.sort((a, b2) => compareBuild(b2, a, loose));
    module2.exports = rsort;
  }
});

// packages/plugin-api/node_modules/semver/functions/gt.js
var require_gt = __commonJS({
  "packages/plugin-api/node_modules/semver/functions/gt.js"(exports2, module2) {
    "use strict";
    var compare = require_compare();
    var gt2 = (a, b2, loose) => compare(a, b2, loose) > 0;
    module2.exports = gt2;
  }
});

// packages/plugin-api/node_modules/semver/functions/lt.js
var require_lt = __commonJS({
  "packages/plugin-api/node_modules/semver/functions/lt.js"(exports2, module2) {
    "use strict";
    var compare = require_compare();
    var lt2 = (a, b2, loose) => compare(a, b2, loose) < 0;
    module2.exports = lt2;
  }
});

// packages/plugin-api/node_modules/semver/functions/eq.js
var require_eq = __commonJS({
  "packages/plugin-api/node_modules/semver/functions/eq.js"(exports2, module2) {
    "use strict";
    var compare = require_compare();
    var eq = (a, b2, loose) => compare(a, b2, loose) === 0;
    module2.exports = eq;
  }
});

// packages/plugin-api/node_modules/semver/functions/neq.js
var require_neq = __commonJS({
  "packages/plugin-api/node_modules/semver/functions/neq.js"(exports2, module2) {
    "use strict";
    var compare = require_compare();
    var neq = (a, b2, loose) => compare(a, b2, loose) !== 0;
    module2.exports = neq;
  }
});

// packages/plugin-api/node_modules/semver/functions/gte.js
var require_gte = __commonJS({
  "packages/plugin-api/node_modules/semver/functions/gte.js"(exports2, module2) {
    "use strict";
    var compare = require_compare();
    var gte = (a, b2, loose) => compare(a, b2, loose) >= 0;
    module2.exports = gte;
  }
});

// packages/plugin-api/node_modules/semver/functions/lte.js
var require_lte = __commonJS({
  "packages/plugin-api/node_modules/semver/functions/lte.js"(exports2, module2) {
    "use strict";
    var compare = require_compare();
    var lte = (a, b2, loose) => compare(a, b2, loose) <= 0;
    module2.exports = lte;
  }
});

// packages/plugin-api/node_modules/semver/functions/cmp.js
var require_cmp = __commonJS({
  "packages/plugin-api/node_modules/semver/functions/cmp.js"(exports2, module2) {
    "use strict";
    var eq = require_eq();
    var neq = require_neq();
    var gt2 = require_gt();
    var gte = require_gte();
    var lt2 = require_lt();
    var lte = require_lte();
    var cmp = (a, op, b2, loose) => {
      switch (op) {
        case "===":
          if (typeof a === "object") {
            a = a.version;
          }
          if (typeof b2 === "object") {
            b2 = b2.version;
          }
          return a === b2;
        case "!==":
          if (typeof a === "object") {
            a = a.version;
          }
          if (typeof b2 === "object") {
            b2 = b2.version;
          }
          return a !== b2;
        case "":
        case "=":
        case "==":
          return eq(a, b2, loose);
        case "!=":
          return neq(a, b2, loose);
        case ">":
          return gt2(a, b2, loose);
        case ">=":
          return gte(a, b2, loose);
        case "<":
          return lt2(a, b2, loose);
        case "<=":
          return lte(a, b2, loose);
        default:
          throw new TypeError(`Invalid operator: ${op}`);
      }
    };
    module2.exports = cmp;
  }
});

// packages/plugin-api/node_modules/semver/functions/coerce.js
var require_coerce = __commonJS({
  "packages/plugin-api/node_modules/semver/functions/coerce.js"(exports2, module2) {
    "use strict";
    var SemVer = require_semver();
    var parse = require_parse();
    var { safeRe: re2, t } = require_re();
    var coerce = (version, options) => {
      if (version instanceof SemVer) {
        return version;
      }
      if (typeof version === "number") {
        version = String(version);
      }
      if (typeof version !== "string") {
        return null;
      }
      options = options || {};
      let match = null;
      if (!options.rtl) {
        match = version.match(options.includePrerelease ? re2[t.COERCEFULL] : re2[t.COERCE]);
      } else {
        const coerceRtlRegex = options.includePrerelease ? re2[t.COERCERTLFULL] : re2[t.COERCERTL];
        let next;
        while ((next = coerceRtlRegex.exec(version)) && (!match || match.index + match[0].length !== version.length)) {
          if (!match || next.index + next[0].length !== match.index + match[0].length) {
            match = next;
          }
          coerceRtlRegex.lastIndex = next.index + next[1].length + next[2].length;
        }
        coerceRtlRegex.lastIndex = -1;
      }
      if (match === null) {
        return null;
      }
      const major = match[2];
      const minor = match[3] || "0";
      const patch = match[4] || "0";
      const prerelease = options.includePrerelease && match[5] ? `-${match[5]}` : "";
      const build = options.includePrerelease && match[6] ? `+${match[6]}` : "";
      return parse(`${major}.${minor}.${patch}${prerelease}${build}`, options);
    };
    module2.exports = coerce;
  }
});

// packages/plugin-api/node_modules/semver/functions/truncate.js
var require_truncate = __commonJS({
  "packages/plugin-api/node_modules/semver/functions/truncate.js"(exports2, module2) {
    "use strict";
    var parse = require_parse();
    var constants = require_constants();
    var SemVer = require_semver();
    var truncate = (version, truncation, options) => {
      if (!constants.RELEASE_TYPES.includes(truncation)) {
        return null;
      }
      const clonedVersion = cloneInputVersion(version, options);
      return clonedVersion && doTruncation(clonedVersion, truncation);
    };
    var cloneInputVersion = (version, options) => {
      const versionStringToParse = version instanceof SemVer ? version.version : version;
      return parse(versionStringToParse, options);
    };
    var doTruncation = (version, truncation) => {
      if (isPrerelease(truncation)) {
        return version.version;
      }
      version.prerelease = [];
      switch (truncation) {
        case "major":
          version.minor = 0;
          version.patch = 0;
          break;
        case "minor":
          version.patch = 0;
          break;
      }
      return version.format();
    };
    var isPrerelease = (type) => {
      return type.startsWith("pre");
    };
    module2.exports = truncate;
  }
});

// packages/plugin-api/node_modules/semver/internal/lrucache.js
var require_lrucache = __commonJS({
  "packages/plugin-api/node_modules/semver/internal/lrucache.js"(exports2, module2) {
    "use strict";
    var LRUCache = class {
      constructor() {
        this.max = 1e3;
        this.map = /* @__PURE__ */ new Map();
      }
      get(key) {
        const value = this.map.get(key);
        if (value === void 0) {
          return void 0;
        } else {
          this.map.delete(key);
          this.map.set(key, value);
          return value;
        }
      }
      delete(key) {
        return this.map.delete(key);
      }
      set(key, value) {
        const deleted = this.delete(key);
        if (!deleted && value !== void 0) {
          if (this.map.size >= this.max) {
            const firstKey = this.map.keys().next().value;
            this.delete(firstKey);
          }
          this.map.set(key, value);
        }
        return this;
      }
    };
    module2.exports = LRUCache;
  }
});

// packages/plugin-api/node_modules/semver/internal/trim-comparator-whitespace.js
var require_trim_comparator_whitespace = __commonJS({
  "packages/plugin-api/node_modules/semver/internal/trim-comparator-whitespace.js"(exports2, module2) {
    "use strict";
    var {
      MAX_LENGTH,
      MAX_SAFE_BUILD_LENGTH,
      WHITESPACE_CHARACTERS
    } = require_constants();
    var whitespace = new Uint8Array(65536);
    for (const char of WHITESPACE_CHARACTERS) {
      whitespace[char.charCodeAt(0)] = 1;
    }
    var isWhitespace = (char) => char !== void 0 && whitespace[char.charCodeAt(0)] === 1;
    var isVersionPrefix = (char) => char === "v" || char === "=" || isWhitespace(char);
    var isDigit = (char) => char !== void 0 && char >= "0" && char <= "9";
    var isLetter = (char) => char !== void 0 && (char >= "a" && char <= "z" || char >= "A" && char <= "Z");
    var isIdentifierCharacter = (char) => isDigit(char) || isLetter(char) || char === "-";
    var isVersionStart = (char) => isDigit(char) || char === "x" || char === "X" || char === "*";
    var findDigitsEndIndex = (range, start, limit, digitRuns) => {
      if (!isDigit(range[start])) {
        return start;
      }
      if (start >= digitRuns.start && start < digitRuns.end) {
        return Math.min(start + limit, digitRuns.end);
      }
      if (start >= digitRuns.previousStart && start < digitRuns.previousEnd) {
        return Math.min(start + limit, digitRuns.previousEnd);
      }
      let end = start + 1;
      while (isDigit(range[end])) {
        end++;
      }
      digitRuns.previousStart = digitRuns.start;
      digitRuns.previousEnd = digitRuns.end;
      digitRuns.start = start;
      digitRuns.end = end;
      return Math.min(start + limit, end);
    };
    var findVersionNumberEndIndex = (range, start, loose, digitRuns) => {
      if (!loose && range[start] === "0") {
        return start + 1;
      }
      return findDigitsEndIndex(range, start, loose ? MAX_LENGTH : MAX_LENGTH + 1, digitRuns);
    };
    var findPrereleaseIdentifierEndIndex = (range, start, loose, digitRuns) => {
      const digitsEnd = findDigitsEndIndex(range, start, MAX_LENGTH, digitRuns);
      if (isLetter(range[digitsEnd]) || range[digitsEnd] === "-") {
        let end = digitsEnd + 1;
        const limit = end + MAX_SAFE_BUILD_LENGTH;
        while (end < limit && isIdentifierCharacter(range[end])) {
          end++;
        }
        return end;
      }
      return findVersionNumberEndIndex(range, start, loose, digitRuns);
    };
    var findPrereleaseEndIndex = (range, start, loose, digitRuns) => {
      const hyphen = range[start] === "-";
      if (!loose && !hyphen) {
        return start;
      }
      const identifierStart = start + (hyphen ? 1 : 0);
      let end = findPrereleaseIdentifierEndIndex(range, identifierStart, loose, digitRuns);
      if (end === identifierStart) {
        if (!loose || !hyphen) {
          return start;
        }
        end = findPrereleaseIdentifierEndIndex(range, start, loose, digitRuns);
      }
      while (range[end] === ".") {
        const next = findPrereleaseIdentifierEndIndex(range, end + 1, loose, digitRuns);
        if (next === end + 1) {
          break;
        }
        end = next;
      }
      return end;
    };
    var findBuildIdentifierEndIndex = (range, start) => {
      let end = start;
      while (end - start < MAX_SAFE_BUILD_LENGTH && isIdentifierCharacter(range[end])) {
        end++;
      }
      return end;
    };
    var findBuildEndIndex = (range, start) => {
      if (range[start] !== "+") {
        return start;
      }
      let end = findBuildIdentifierEndIndex(range, start + 1);
      if (end === start + 1) {
        return start;
      }
      while (range[end] === ".") {
        const next = findBuildIdentifierEndIndex(range, end + 1);
        if (next === end + 1) {
          break;
        }
        end = next;
      }
      return end;
    };
    var findLooseFullVersionEndIndex = (range, start, digitRuns) => {
      let end = start;
      for (let component = 0; component < 3; component++) {
        const next = findVersionNumberEndIndex(range, end, true, digitRuns);
        if (next === end) {
          return start;
        }
        end = next;
        if (component < 2) {
          if (range[end] !== ".") {
            return start;
          }
          end++;
        }
      }
      const prereleaseEnd = findPrereleaseEndIndex(range, end, true, digitRuns);
      return findBuildEndIndex(range, prereleaseEnd);
    };
    var findPartialVersionComponentEndIndex = (range, start, digitRuns) => {
      if (isDigit(range[start])) {
        return findVersionNumberEndIndex(range, start, false, digitRuns);
      }
      return isVersionStart(range[start]) ? start + 1 : start;
    };
    var findPartialVersionEndIndex = (range, start, digitRuns) => {
      let end = findPartialVersionComponentEndIndex(range, start, digitRuns);
      for (let component = 0; component < 2; component++) {
        if (range[end] !== ".") {
          return end;
        }
        const next = findPartialVersionComponentEndIndex(range, end + 1, digitRuns);
        if (next === end + 1) {
          return end;
        }
        end = next;
      }
      const prereleaseEnd = findPrereleaseEndIndex(range, end, false, digitRuns);
      return findBuildEndIndex(range, prereleaseEnd);
    };
    var findVersionEndIndex = (range, start, digitRuns) => {
      const fullVersionEnd = findLooseFullVersionEndIndex(range, start, digitRuns);
      return fullVersionEnd !== start ? fullVersionEnd : findPartialVersionEndIndex(range, start, digitRuns);
    };
    var findRemovableWhitespaceIndex = (range, matchStart) => {
      let position = matchStart;
      if (isWhitespace(range[position])) {
        position++;
      }
      if (range[position] === "<" || range[position] === ">") {
        position++;
      }
      if (range[position] === "=") {
        position++;
      }
      return isWhitespace(range[position]) ? position : -1;
    };
    var trimComparatorWhitespace = (range) => {
      let result = "";
      let copyFrom = 0;
      let cursor = 0;
      const digitRuns = { start: -1, end: -1, previousStart: -1, previousEnd: -1 };
      while (cursor < range.length) {
        const matchStart = cursor;
        if (range[cursor] === "<" || range[cursor] === ">") {
          cursor++;
        } else if (!isVersionPrefix(range[cursor]) && !isVersionStart(range[cursor])) {
          cursor++;
          continue;
        }
        while (cursor < range.length && isVersionPrefix(range[cursor])) {
          cursor++;
        }
        if (!isVersionStart(range[cursor])) {
          continue;
        }
        const whitespacePosition = findRemovableWhitespaceIndex(range, matchStart);
        if (whitespacePosition !== -1) {
          result += range.slice(copyFrom, whitespacePosition);
          copyFrom = whitespacePosition + 1;
        }
        cursor = findVersionEndIndex(range, cursor, digitRuns);
      }
      return result + range.slice(copyFrom);
    };
    module2.exports = trimComparatorWhitespace;
  }
});

// packages/plugin-api/node_modules/semver/classes/range.js
var require_range = __commonJS({
  "packages/plugin-api/node_modules/semver/classes/range.js"(exports2, module2) {
    "use strict";
    var SPACE_CHARACTERS = /\s+/g;
    var Range = class _Range {
      constructor(range, options) {
        options = parseOptions(options);
        if (range instanceof _Range) {
          if (range.loose === !!options.loose && range.includePrerelease === !!options.includePrerelease) {
            return range;
          } else {
            return new _Range(range.raw, options);
          }
        }
        if (range instanceof Comparator) {
          this.raw = range.value;
          this.set = [[range]];
          this.formatted = void 0;
          return this;
        }
        this.options = options;
        this.loose = !!options.loose;
        this.includePrerelease = !!options.includePrerelease;
        this.raw = range.trim().replace(SPACE_CHARACTERS, " ");
        this.set = this.raw.split("||").map((r) => this.parseRange(r.trim())).filter((c) => c.length);
        if (!this.set.length) {
          throw new TypeError(`Invalid SemVer Range: ${this.raw}`);
        }
        if (this.set.length > 1) {
          const first = this.set[0];
          this.set = this.set.filter((c) => !isNullSet(c[0]));
          if (this.set.length === 0) {
            this.set = [first];
          } else if (this.set.length > 1) {
            for (const c of this.set) {
              if (c.length === 1 && isAny(c[0])) {
                this.set = [c];
                break;
              }
            }
          }
        }
        this.formatted = void 0;
      }
      get range() {
        if (this.formatted === void 0) {
          this.formatted = "";
          for (let i2 = 0; i2 < this.set.length; i2++) {
            if (i2 > 0) {
              this.formatted += "||";
            }
            const comps = this.set[i2];
            for (let k2 = 0; k2 < comps.length; k2++) {
              if (k2 > 0) {
                this.formatted += " ";
              }
              this.formatted += comps[k2].toString().trim();
            }
          }
        }
        return this.formatted;
      }
      format() {
        return this.range;
      }
      toString() {
        return this.range;
      }
      parseRange(range) {
        range = range.replace(BUILDSTRIPRE, "");
        const memoOpts = (this.options.includePrerelease && FLAG_INCLUDE_PRERELEASE) | (this.options.loose && FLAG_LOOSE);
        const memoKey = memoOpts + ":" + range;
        const cached = cache.get(memoKey);
        if (cached) {
          return cached;
        }
        const loose = this.options.loose;
        const hr = loose ? re2[t.HYPHENRANGELOOSE] : re2[t.HYPHENRANGE];
        range = range.replace(hr, hyphenReplace(this.options.includePrerelease));
        debug("hyphen replace", range);
        range = trimComparatorWhitespace(range);
        debug("comparator trim", range);
        range = range.replace(re2[t.TILDETRIM], tildeTrimReplace);
        debug("tilde trim", range);
        range = range.replace(re2[t.CARETTRIM], caretTrimReplace);
        debug("caret trim", range);
        let rangeList = range.split(" ").map((comp) => parseComparator(comp, this.options)).join(" ").split(/\s+/).map((comp) => replaceGTE0(comp, this.options));
        if (loose) {
          rangeList = rangeList.filter((comp) => {
            debug("loose invalid filter", comp, this.options);
            return !!comp.match(re2[t.COMPARATORLOOSE]);
          });
        }
        debug("range list", rangeList);
        const rangeMap = /* @__PURE__ */ new Map();
        const comparators = rangeList.map((comp) => new Comparator(comp, this.options));
        for (const comp of comparators) {
          if (isNullSet(comp)) {
            return [comp];
          }
          rangeMap.set(comp.value, comp);
        }
        if (rangeMap.size > 1 && rangeMap.has("")) {
          rangeMap.delete("");
        }
        const result = [...rangeMap.values()];
        cache.set(memoKey, result);
        return result;
      }
      intersects(range, options) {
        if (!(range instanceof _Range)) {
          throw new TypeError("a Range is required");
        }
        return this.set.some((thisComparators) => {
          return isSatisfiable(thisComparators, options) && range.set.some((rangeComparators) => {
            return isSatisfiable(rangeComparators, options) && thisComparators.every((thisComparator) => {
              return rangeComparators.every((rangeComparator) => {
                return thisComparator.intersects(rangeComparator, options);
              });
            });
          });
        });
      }
      // if ANY of the sets match ALL of its comparators, then pass
      test(version) {
        if (!version) {
          return false;
        }
        if (typeof version === "string") {
          try {
            version = new SemVer(version, this.options);
          } catch (er) {
            return false;
          }
        }
        for (let i2 = 0; i2 < this.set.length; i2++) {
          if (testSet(this.set[i2], version, this.options)) {
            return true;
          }
        }
        return false;
      }
    };
    module2.exports = Range;
    var LRU = require_lrucache();
    var cache = new LRU();
    var parseOptions = require_parse_options();
    var Comparator = require_comparator();
    var debug = require_debug();
    var SemVer = require_semver();
    var trimComparatorWhitespace = require_trim_comparator_whitespace();
    var {
      safeRe: re2,
      src,
      t,
      tildeTrimReplace,
      caretTrimReplace
    } = require_re();
    var { FLAG_INCLUDE_PRERELEASE, FLAG_LOOSE } = require_constants();
    var BUILDSTRIPRE = new RegExp(src[t.BUILD], "g");
    var isNullSet = (c) => c.value === "<0.0.0-0";
    var isAny = (c) => c.value === "";
    var isSatisfiable = (comparators, options) => {
      let result = true;
      const remainingComparators = comparators.slice();
      let testComparator = remainingComparators.pop();
      while (result && remainingComparators.length) {
        result = remainingComparators.every((otherComparator) => {
          return testComparator.intersects(otherComparator, options);
        });
        testComparator = remainingComparators.pop();
      }
      return result;
    };
    var parseComparator = (comp, options) => {
      comp = comp.replace(re2[t.BUILD], "");
      debug("comp", comp, options);
      comp = replaceCarets(comp, options);
      debug("caret", comp);
      comp = replaceTildes(comp, options);
      debug("tildes", comp);
      comp = replaceXRanges(comp, options);
      debug("xrange", comp);
      comp = replaceStars(comp, options);
      debug("stars", comp);
      return comp;
    };
    var isX = (id) => !id || id.toLowerCase() === "x" || id === "*";
    var invalidXRangeOrder = (M2, m, p) => isX(M2) && !isX(m) || isX(m) && p && !isX(p);
    var replaceTildes = (comp, options) => {
      return comp.trim().split(/\s+/).map((c) => replaceTilde(c, options)).join(" ");
    };
    var replaceTilde = (comp, options) => {
      const r = options.loose ? re2[t.TILDELOOSE] : re2[t.TILDE];
      const z2 = options.includePrerelease ? "-0" : "";
      return comp.replace(r, (_2, M2, m, p, pr) => {
        debug("tilde", comp, _2, M2, m, p, pr);
        let ret;
        if (isX(M2)) {
          ret = "";
        } else if (isX(m)) {
          ret = `>=${M2}.0.0${z2} <${+M2 + 1}.0.0-0`;
        } else if (isX(p)) {
          ret = `>=${M2}.${m}.0${z2} <${M2}.${+m + 1}.0-0`;
        } else if (pr) {
          debug("replaceTilde pr", pr);
          ret = `>=${M2}.${m}.${p}-${pr} <${M2}.${+m + 1}.0-0`;
        } else {
          ret = `>=${M2}.${m}.${p} <${M2}.${+m + 1}.0-0`;
        }
        debug("tilde return", ret);
        return ret;
      });
    };
    var replaceCarets = (comp, options) => {
      return comp.trim().split(/\s+/).map((c) => replaceCaret(c, options)).join(" ");
    };
    var replaceCaret = (comp, options) => {
      debug("caret", comp, options);
      const r = options.loose ? re2[t.CARETLOOSE] : re2[t.CARET];
      const z2 = options.includePrerelease ? "-0" : "";
      return comp.replace(r, (_2, M2, m, p, pr) => {
        debug("caret", comp, _2, M2, m, p, pr);
        let ret;
        if (isX(M2)) {
          ret = "";
        } else if (isX(m)) {
          ret = `>=${M2}.0.0${z2} <${+M2 + 1}.0.0-0`;
        } else if (isX(p)) {
          if (M2 === "0") {
            ret = `>=${M2}.${m}.0${z2} <${M2}.${+m + 1}.0-0`;
          } else {
            ret = `>=${M2}.${m}.0${z2} <${+M2 + 1}.0.0-0`;
          }
        } else if (pr) {
          debug("replaceCaret pr", pr);
          if (M2 === "0") {
            if (m === "0") {
              ret = `>=${M2}.${m}.${p}-${pr} <${M2}.${m}.${+p + 1}-0`;
            } else {
              ret = `>=${M2}.${m}.${p}-${pr} <${M2}.${+m + 1}.0-0`;
            }
          } else {
            ret = `>=${M2}.${m}.${p}-${pr} <${+M2 + 1}.0.0-0`;
          }
        } else {
          debug("no pr");
          if (M2 === "0") {
            if (m === "0") {
              ret = `>=${M2}.${m}.${p} <${M2}.${m}.${+p + 1}-0`;
            } else {
              ret = `>=${M2}.${m}.${p} <${M2}.${+m + 1}.0-0`;
            }
          } else {
            ret = `>=${M2}.${m}.${p} <${+M2 + 1}.0.0-0`;
          }
        }
        debug("caret return", ret);
        return ret;
      });
    };
    var replaceXRanges = (comp, options) => {
      debug("replaceXRanges", comp, options);
      return comp.split(/\s+/).map((c) => replaceXRange(c, options)).join(" ");
    };
    var replaceXRange = (comp, options) => {
      comp = comp.trim();
      const r = options.loose ? re2[t.XRANGELOOSE] : re2[t.XRANGE];
      return comp.replace(r, (ret, gtlt, M2, m, p, pr) => {
        debug("xRange", comp, ret, gtlt, M2, m, p, pr);
        if (invalidXRangeOrder(M2, m, p)) {
          return comp;
        }
        const xM = isX(M2);
        const xm = xM || isX(m);
        const xp = xm || isX(p);
        const anyX = xp;
        if (gtlt === "=" && anyX) {
          gtlt = "";
        }
        pr = options.includePrerelease ? "-0" : "";
        if (xM) {
          if (gtlt === ">" || gtlt === "<") {
            ret = "<0.0.0-0";
          } else {
            ret = "*";
          }
        } else if (gtlt && anyX) {
          if (xm) {
            m = 0;
          }
          p = 0;
          if (gtlt === ">") {
            gtlt = ">=";
            if (xm) {
              M2 = +M2 + 1;
              m = 0;
              p = 0;
            } else {
              m = +m + 1;
              p = 0;
            }
          } else if (gtlt === "<=") {
            gtlt = "<";
            if (xm) {
              M2 = +M2 + 1;
            } else {
              m = +m + 1;
            }
          }
          if (gtlt === "<") {
            pr = "-0";
          }
          ret = `${gtlt + M2}.${m}.${p}${pr}`;
        } else if (xm) {
          ret = `>=${M2}.0.0${pr} <${+M2 + 1}.0.0-0`;
        } else if (xp) {
          ret = `>=${M2}.${m}.0${pr} <${M2}.${+m + 1}.0-0`;
        }
        debug("xRange return", ret);
        return ret;
      });
    };
    var replaceStars = (comp, options) => {
      debug("replaceStars", comp, options);
      return comp.trim().replace(re2[t.STAR], "");
    };
    var replaceGTE0 = (comp, options) => {
      debug("replaceGTE0", comp, options);
      return comp.trim().replace(re2[options.includePrerelease ? t.GTE0PRE : t.GTE0], "");
    };
    var hyphenReplace = (incPr) => ($0, from, fM, fm, fp, fpr, fb, to, tM, tm, tp, tpr) => {
      if (isX(fM)) {
        from = "";
      } else if (isX(fm)) {
        from = `>=${fM}.0.0${incPr ? "-0" : ""}`;
      } else if (isX(fp)) {
        from = `>=${fM}.${fm}.0${incPr ? "-0" : ""}`;
      } else if (fpr) {
        from = `>=${from}`;
      } else {
        from = `>=${from}${incPr ? "-0" : ""}`;
      }
      if (isX(tM)) {
        to = "";
      } else if (isX(tm)) {
        to = `<${+tM + 1}.0.0-0`;
      } else if (isX(tp)) {
        to = `<${tM}.${+tm + 1}.0-0`;
      } else if (tpr) {
        to = `<=${tM}.${tm}.${tp}-${tpr}`;
      } else if (incPr) {
        to = `<${tM}.${tm}.${+tp + 1}-0`;
      } else {
        to = `<=${to}`;
      }
      return `${from} ${to}`.trim();
    };
    var testSet = (set, version, options) => {
      for (let i2 = 0; i2 < set.length; i2++) {
        if (!set[i2].test(version)) {
          return false;
        }
      }
      if (version.prerelease.length && !options.includePrerelease) {
        for (let i2 = 0; i2 < set.length; i2++) {
          debug(set[i2].semver);
          if (set[i2].semver === Comparator.ANY) {
            continue;
          }
          if (set[i2].semver.prerelease.length > 0) {
            const allowed = set[i2].semver;
            if (allowed.major === version.major && allowed.minor === version.minor && allowed.patch === version.patch) {
              return true;
            }
          }
        }
        return false;
      }
      return true;
    };
  }
});

// packages/plugin-api/node_modules/semver/classes/comparator.js
var require_comparator = __commonJS({
  "packages/plugin-api/node_modules/semver/classes/comparator.js"(exports2, module2) {
    "use strict";
    var ANY = Symbol("SemVer ANY");
    var Comparator = class _Comparator {
      static get ANY() {
        return ANY;
      }
      constructor(comp, options) {
        options = parseOptions(options);
        if (comp instanceof _Comparator) {
          if (comp.loose === !!options.loose) {
            return comp;
          } else {
            comp = comp.value;
          }
        }
        comp = comp.trim().split(/\s+/).join(" ");
        debug("comparator", comp, options);
        this.options = options;
        this.loose = !!options.loose;
        this.parse(comp);
        if (this.semver === ANY) {
          this.value = "";
        } else {
          this.value = this.operator + this.semver.version;
        }
        debug("comp", this);
      }
      parse(comp) {
        const r = this.options.loose ? re2[t.COMPARATORLOOSE] : re2[t.COMPARATOR];
        const m = comp.match(r);
        if (!m) {
          throw new TypeError(`Invalid comparator: ${comp}`);
        }
        this.operator = m[1] !== void 0 ? m[1] : "";
        if (this.operator === "=") {
          this.operator = "";
        }
        if (!m[2]) {
          this.semver = ANY;
        } else {
          this.semver = new SemVer(m[2], this.options.loose);
        }
      }
      toString() {
        return this.value;
      }
      test(version) {
        debug("Comparator.test", version, this.options.loose);
        if (this.semver === ANY || version === ANY) {
          return true;
        }
        if (typeof version === "string") {
          try {
            version = new SemVer(version, this.options);
          } catch (er) {
            return false;
          }
        }
        return cmp(version, this.operator, this.semver, this.options);
      }
      intersects(comp, options) {
        if (!(comp instanceof _Comparator)) {
          throw new TypeError("a Comparator is required");
        }
        if (this.operator === "") {
          if (this.value === "") {
            return true;
          }
          return new Range(comp.value, options).test(this.value);
        } else if (comp.operator === "") {
          if (comp.value === "") {
            return true;
          }
          return new Range(this.value, options).test(comp.semver);
        }
        options = parseOptions(options);
        if (options.includePrerelease && (this.value === "<0.0.0-0" || comp.value === "<0.0.0-0")) {
          return false;
        }
        if (!options.includePrerelease && (this.value.startsWith("<0.0.0") || comp.value.startsWith("<0.0.0"))) {
          return false;
        }
        if (this.operator.startsWith(">") && comp.operator.startsWith(">")) {
          return true;
        }
        if (this.operator.startsWith("<") && comp.operator.startsWith("<")) {
          return true;
        }
        if (this.semver.version === comp.semver.version && this.operator.includes("=") && comp.operator.includes("=")) {
          return true;
        }
        if (cmp(this.semver, "<", comp.semver, options) && this.operator.startsWith(">") && comp.operator.startsWith("<")) {
          return true;
        }
        if (cmp(this.semver, ">", comp.semver, options) && this.operator.startsWith("<") && comp.operator.startsWith(">")) {
          return true;
        }
        return false;
      }
    };
    module2.exports = Comparator;
    var parseOptions = require_parse_options();
    var { safeRe: re2, t } = require_re();
    var cmp = require_cmp();
    var debug = require_debug();
    var SemVer = require_semver();
    var Range = require_range();
  }
});

// packages/plugin-api/node_modules/semver/functions/satisfies.js
var require_satisfies = __commonJS({
  "packages/plugin-api/node_modules/semver/functions/satisfies.js"(exports2, module2) {
    "use strict";
    var Range = require_range();
    var satisfies = (version, range, options) => {
      try {
        range = new Range(range, options);
      } catch (er) {
        return false;
      }
      return range.test(version);
    };
    module2.exports = satisfies;
  }
});

// packages/plugin-api/node_modules/semver/ranges/to-comparators.js
var require_to_comparators = __commonJS({
  "packages/plugin-api/node_modules/semver/ranges/to-comparators.js"(exports2, module2) {
    "use strict";
    var Range = require_range();
    var toComparators = (range, options) => new Range(range, options).set.map((comp) => comp.map((c) => c.value).join(" ").trim().split(" "));
    module2.exports = toComparators;
  }
});

// packages/plugin-api/node_modules/semver/ranges/max-satisfying.js
var require_max_satisfying = __commonJS({
  "packages/plugin-api/node_modules/semver/ranges/max-satisfying.js"(exports2, module2) {
    "use strict";
    var SemVer = require_semver();
    var Range = require_range();
    var maxSatisfying = (versions, range, options) => {
      let max = null;
      let maxSV = null;
      let rangeObj = null;
      try {
        rangeObj = new Range(range, options);
      } catch (er) {
        return null;
      }
      versions.forEach((v) => {
        if (rangeObj.test(v)) {
          if (!max || maxSV.compare(v) === -1) {
            max = v;
            maxSV = new SemVer(max, options);
          }
        }
      });
      return max;
    };
    module2.exports = maxSatisfying;
  }
});

// packages/plugin-api/node_modules/semver/ranges/min-satisfying.js
var require_min_satisfying = __commonJS({
  "packages/plugin-api/node_modules/semver/ranges/min-satisfying.js"(exports2, module2) {
    "use strict";
    var SemVer = require_semver();
    var Range = require_range();
    var minSatisfying = (versions, range, options) => {
      let min = null;
      let minSV = null;
      let rangeObj = null;
      try {
        rangeObj = new Range(range, options);
      } catch (er) {
        return null;
      }
      versions.forEach((v) => {
        if (rangeObj.test(v)) {
          if (!min || minSV.compare(v) === 1) {
            min = v;
            minSV = new SemVer(min, options);
          }
        }
      });
      return min;
    };
    module2.exports = minSatisfying;
  }
});

// packages/plugin-api/node_modules/semver/ranges/min-version.js
var require_min_version = __commonJS({
  "packages/plugin-api/node_modules/semver/ranges/min-version.js"(exports2, module2) {
    "use strict";
    var SemVer = require_semver();
    var Range = require_range();
    var gt2 = require_gt();
    var minVersion = (range, loose) => {
      range = new Range(range, loose);
      let minver = new SemVer("0.0.0");
      if (range.test(minver)) {
        return minver;
      }
      minver = new SemVer("0.0.0-0");
      if (range.test(minver)) {
        return minver;
      }
      minver = null;
      for (let i2 = 0; i2 < range.set.length; ++i2) {
        const comparators = range.set[i2];
        let setMin = null;
        comparators.forEach((comparator) => {
          const compver = new SemVer(comparator.semver.version);
          switch (comparator.operator) {
            case ">":
              if (compver.prerelease.length === 0) {
                compver.patch++;
              } else {
                compver.prerelease.push(0);
              }
              compver.raw = compver.format();
            /* fallthrough */
            case "":
            case ">=":
              if (!setMin || gt2(compver, setMin)) {
                setMin = compver;
              }
              break;
            case "<":
            case "<=":
              break;
            /* istanbul ignore next */
            default:
              throw new Error(`Unexpected operation: ${comparator.operator}`);
          }
        });
        if (setMin && (!minver || gt2(minver, setMin))) {
          minver = setMin;
        }
      }
      if (minver && range.test(minver)) {
        return minver;
      }
      return null;
    };
    module2.exports = minVersion;
  }
});

// packages/plugin-api/node_modules/semver/ranges/valid.js
var require_valid2 = __commonJS({
  "packages/plugin-api/node_modules/semver/ranges/valid.js"(exports2, module2) {
    "use strict";
    var Range = require_range();
    var validRange = (range, options) => {
      try {
        return new Range(range, options).range || "*";
      } catch (er) {
        return null;
      }
    };
    module2.exports = validRange;
  }
});

// packages/plugin-api/node_modules/semver/ranges/outside.js
var require_outside = __commonJS({
  "packages/plugin-api/node_modules/semver/ranges/outside.js"(exports2, module2) {
    "use strict";
    var SemVer = require_semver();
    var Comparator = require_comparator();
    var { ANY } = Comparator;
    var Range = require_range();
    var satisfies = require_satisfies();
    var gt2 = require_gt();
    var lt2 = require_lt();
    var lte = require_lte();
    var gte = require_gte();
    var outside = (version, range, hilo, options) => {
      version = new SemVer(version, options);
      range = new Range(range, options);
      let gtfn, ltefn, ltfn, comp, ecomp;
      switch (hilo) {
        case ">":
          gtfn = gt2;
          ltefn = lte;
          ltfn = lt2;
          comp = ">";
          ecomp = ">=";
          break;
        case "<":
          gtfn = lt2;
          ltefn = gte;
          ltfn = gt2;
          comp = "<";
          ecomp = "<=";
          break;
        default:
          throw new TypeError('Must provide a hilo val of "<" or ">"');
      }
      if (satisfies(version, range, options)) {
        return false;
      }
      for (let i2 = 0; i2 < range.set.length; ++i2) {
        const comparators = range.set[i2];
        let high = null;
        let low = null;
        comparators.forEach((comparator) => {
          if (comparator.semver === ANY) {
            comparator = new Comparator(">=0.0.0");
          }
          high = high || comparator;
          low = low || comparator;
          if (gtfn(comparator.semver, high.semver, options)) {
            high = comparator;
          } else if (ltfn(comparator.semver, low.semver, options)) {
            low = comparator;
          }
        });
        if (high.operator === comp || high.operator === ecomp) {
          return false;
        }
        if ((!low.operator || low.operator === comp) && ltefn(version, low.semver)) {
          return false;
        } else if (low.operator === ecomp && ltfn(version, low.semver)) {
          return false;
        }
      }
      return true;
    };
    module2.exports = outside;
  }
});

// packages/plugin-api/node_modules/semver/ranges/gtr.js
var require_gtr = __commonJS({
  "packages/plugin-api/node_modules/semver/ranges/gtr.js"(exports2, module2) {
    "use strict";
    var outside = require_outside();
    var gtr = (version, range, options) => outside(version, range, ">", options);
    module2.exports = gtr;
  }
});

// packages/plugin-api/node_modules/semver/ranges/ltr.js
var require_ltr = __commonJS({
  "packages/plugin-api/node_modules/semver/ranges/ltr.js"(exports2, module2) {
    "use strict";
    var outside = require_outside();
    var ltr = (version, range, options) => outside(version, range, "<", options);
    module2.exports = ltr;
  }
});

// packages/plugin-api/node_modules/semver/ranges/intersects.js
var require_intersects = __commonJS({
  "packages/plugin-api/node_modules/semver/ranges/intersects.js"(exports2, module2) {
    "use strict";
    var Range = require_range();
    var intersects = (r1, r2, options) => {
      r1 = new Range(r1, options);
      r2 = new Range(r2, options);
      return r1.intersects(r2, options);
    };
    module2.exports = intersects;
  }
});

// packages/plugin-api/node_modules/semver/ranges/simplify.js
var require_simplify = __commonJS({
  "packages/plugin-api/node_modules/semver/ranges/simplify.js"(exports2, module2) {
    "use strict";
    var satisfies = require_satisfies();
    var compare = require_compare();
    module2.exports = (versions, range, options) => {
      const set = [];
      let first = null;
      let prev = null;
      const v = versions.sort((a, b2) => compare(a, b2, options));
      for (const version of v) {
        const included = satisfies(version, range, options);
        if (included) {
          prev = version;
          if (!first) {
            first = version;
          }
        } else {
          if (prev) {
            set.push([first, prev]);
          }
          prev = null;
          first = null;
        }
      }
      if (first) {
        set.push([first, null]);
      }
      const ranges = [];
      for (const [min, max] of set) {
        if (min === max) {
          ranges.push(min);
        } else if (!max && min === v[0]) {
          ranges.push("*");
        } else if (!max) {
          ranges.push(`>=${min}`);
        } else if (min === v[0]) {
          ranges.push(`<=${max}`);
        } else {
          ranges.push(`${min} - ${max}`);
        }
      }
      const simplified = ranges.join(" || ");
      const original = typeof range.raw === "string" ? range.raw : String(range);
      return simplified.length < original.length ? simplified : range;
    };
  }
});

// packages/plugin-api/node_modules/semver/ranges/subset.js
var require_subset = __commonJS({
  "packages/plugin-api/node_modules/semver/ranges/subset.js"(exports2, module2) {
    "use strict";
    var Range = require_range();
    var Comparator = require_comparator();
    var { ANY } = Comparator;
    var satisfies = require_satisfies();
    var compare = require_compare();
    var subset = (sub, dom, options = {}) => {
      if (sub === dom) {
        return true;
      }
      sub = new Range(sub, options);
      dom = new Range(dom, options);
      let sawNonNull = false;
      OUTER: for (const simpleSub of sub.set) {
        for (const simpleDom of dom.set) {
          const isSub = simpleSubset(simpleSub, simpleDom, options);
          sawNonNull = sawNonNull || isSub !== null;
          if (isSub) {
            continue OUTER;
          }
        }
        if (sawNonNull) {
          return false;
        }
      }
      return true;
    };
    var minimumVersionWithPreRelease = [new Comparator(">=0.0.0-0")];
    var minimumVersion = [new Comparator(">=0.0.0")];
    var simpleSubset = (sub, dom, options) => {
      if (sub === dom) {
        return true;
      }
      if (sub.length === 1 && sub[0].semver === ANY) {
        if (dom.length === 1 && dom[0].semver === ANY) {
          return true;
        } else if (options.includePrerelease) {
          sub = minimumVersionWithPreRelease;
        } else {
          sub = minimumVersion;
        }
      }
      if (dom.length === 1 && dom[0].semver === ANY) {
        if (options.includePrerelease) {
          return true;
        } else {
          dom = minimumVersion;
        }
      }
      const eqSet = /* @__PURE__ */ new Set();
      let gt2, lt2;
      for (const c of sub) {
        if (c.operator === ">" || c.operator === ">=") {
          gt2 = higherGT(gt2, c, options);
        } else if (c.operator === "<" || c.operator === "<=") {
          lt2 = lowerLT(lt2, c, options);
        } else {
          eqSet.add(c.semver);
        }
      }
      if (eqSet.size > 1) {
        return null;
      }
      let gtltComp;
      if (gt2 && lt2) {
        gtltComp = compare(gt2.semver, lt2.semver, options);
        if (gtltComp > 0) {
          return null;
        } else if (gtltComp === 0 && (gt2.operator !== ">=" || lt2.operator !== "<=")) {
          return null;
        }
      }
      for (const eq of eqSet) {
        if (gt2 && !satisfies(eq, String(gt2), options)) {
          return null;
        }
        if (lt2 && !satisfies(eq, String(lt2), options)) {
          return null;
        }
        for (const c of dom) {
          if (!satisfies(eq, String(c), options)) {
            return false;
          }
        }
        return true;
      }
      let higher, lower;
      let hasDomLT, hasDomGT;
      let needDomLTPre = lt2 && !options.includePrerelease && lt2.semver.prerelease.length ? lt2.semver : false;
      let needDomGTPre = gt2 && !options.includePrerelease && gt2.semver.prerelease.length ? gt2.semver : false;
      if (needDomLTPre && needDomLTPre.prerelease.length === 1 && lt2.operator === "<" && needDomLTPre.prerelease[0] === 0) {
        needDomLTPre = false;
      }
      for (const c of dom) {
        hasDomGT = hasDomGT || c.operator === ">" || c.operator === ">=";
        hasDomLT = hasDomLT || c.operator === "<" || c.operator === "<=";
        if (gt2) {
          if (needDomGTPre) {
            if (c.semver.prerelease && c.semver.prerelease.length && c.semver.major === needDomGTPre.major && c.semver.minor === needDomGTPre.minor && c.semver.patch === needDomGTPre.patch) {
              needDomGTPre = false;
            }
          }
          if (c.operator === ">" || c.operator === ">=") {
            higher = higherGT(gt2, c, options);
            if (higher === c && higher !== gt2) {
              return false;
            }
          } else if (gt2.operator === ">=" && !c.test(gt2.semver)) {
            return false;
          }
        }
        if (lt2) {
          if (needDomLTPre) {
            if (c.semver.prerelease && c.semver.prerelease.length && c.semver.major === needDomLTPre.major && c.semver.minor === needDomLTPre.minor && c.semver.patch === needDomLTPre.patch) {
              needDomLTPre = false;
            }
          }
          if (c.operator === "<" || c.operator === "<=") {
            lower = lowerLT(lt2, c, options);
            if (lower === c && lower !== lt2) {
              return false;
            }
          } else if (lt2.operator === "<=" && !c.test(lt2.semver)) {
            return false;
          }
        }
        if (!c.operator && (lt2 || gt2) && gtltComp !== 0) {
          return false;
        }
      }
      if (gt2 && hasDomLT && !lt2 && gtltComp !== 0) {
        return false;
      }
      if (lt2 && hasDomGT && !gt2 && gtltComp !== 0) {
        return false;
      }
      if (needDomGTPre || needDomLTPre) {
        return false;
      }
      return true;
    };
    var higherGT = (a, b2, options) => {
      if (!a) {
        return b2;
      }
      const comp = compare(a.semver, b2.semver, options);
      return comp > 0 ? a : comp < 0 ? b2 : b2.operator === ">" && a.operator === ">=" ? b2 : a;
    };
    var lowerLT = (a, b2, options) => {
      if (!a) {
        return b2;
      }
      const comp = compare(a.semver, b2.semver, options);
      return comp < 0 ? a : comp > 0 ? b2 : b2.operator === "<" && a.operator === "<=" ? b2 : a;
    };
    module2.exports = subset;
  }
});

// packages/plugin-api/node_modules/semver/index.js
var require_semver2 = __commonJS({
  "packages/plugin-api/node_modules/semver/index.js"(exports2, module2) {
    "use strict";
    var internalRe = require_re();
    var constants = require_constants();
    var SemVer = require_semver();
    var identifiers = require_identifiers();
    var parse = require_parse();
    var valid = require_valid();
    var clean = require_clean();
    var inc = require_inc();
    var diff = require_diff();
    var major = require_major();
    var minor = require_minor();
    var patch = require_patch();
    var prerelease = require_prerelease();
    var compare = require_compare();
    var rcompare = require_rcompare();
    var compareLoose = require_compare_loose();
    var compareBuild = require_compare_build();
    var sort = require_sort();
    var rsort = require_rsort();
    var gt2 = require_gt();
    var lt2 = require_lt();
    var eq = require_eq();
    var neq = require_neq();
    var gte = require_gte();
    var lte = require_lte();
    var cmp = require_cmp();
    var coerce = require_coerce();
    var truncate = require_truncate();
    var Comparator = require_comparator();
    var Range = require_range();
    var satisfies = require_satisfies();
    var toComparators = require_to_comparators();
    var maxSatisfying = require_max_satisfying();
    var minSatisfying = require_min_satisfying();
    var minVersion = require_min_version();
    var validRange = require_valid2();
    var outside = require_outside();
    var gtr = require_gtr();
    var ltr = require_ltr();
    var intersects = require_intersects();
    var simplifyRange = require_simplify();
    var subset = require_subset();
    module2.exports = {
      parse,
      valid,
      clean,
      inc,
      diff,
      major,
      minor,
      patch,
      prerelease,
      compare,
      rcompare,
      compareLoose,
      compareBuild,
      sort,
      rsort,
      gt: gt2,
      lt: lt2,
      eq,
      neq,
      gte,
      lte,
      cmp,
      coerce,
      truncate,
      Comparator,
      Range,
      satisfies,
      toComparators,
      maxSatisfying,
      minSatisfying,
      minVersion,
      validRange,
      outside,
      gtr,
      ltr,
      intersects,
      simplifyRange,
      subset,
      SemVer,
      re: internalRe.re,
      src: internalRe.src,
      tokens: internalRe.t,
      SEMVER_SPEC_VERSION: constants.SEMVER_SPEC_VERSION,
      RELEASE_TYPES: constants.RELEASE_TYPES,
      compareIdentifiers: identifiers.compareIdentifiers,
      rcompareIdentifiers: identifiers.rcompareIdentifiers
    };
  }
});

// node_modules/tar/dist/esm/server/index.min.js
var index_min_exports = {};
__export(index_min_exports, {
  AppendScan: () => Oe,
  CwdError: () => oe,
  EntryCursor: () => ye,
  EntryData: () => X,
  Header: () => R,
  Pack: () => ve,
  PackBase: () => be,
  PackJob: () => F,
  PackSync: () => Ee,
  Parser: () => I,
  PathReservations: () => Ae,
  Pax: () => q,
  ReadEntry: () => ue,
  ReadEntrySync: () => me,
  SymlinkError: () => G,
  TarReader: () => S,
  TarReaderSync: () => b,
  Unpack: () => Ne,
  UnpackBase: () => Te,
  UnpackSync: () => ze,
  WriteEntry: () => ne,
  aliases: () => Pt,
  c: () => $o,
  codecStream: () => nt,
  create: () => $o,
  createSync: () => Go,
  delete: () => Vo,
  deleteSync: () => Xo,
  entries: () => Lo,
  entriesSync: () => Mo,
  extract: () => Bo,
  extractSync: () => Ho,
  gzip: () => A,
  list: () => _o,
  listSync: () => Io,
  r: () => Wo,
  replace: () => Wo,
  replaceSync: () => jo,
  t: () => _o,
  types: () => at,
  u: () => Yo,
  update: () => Yo,
  updateSync: () => qo,
  x: () => Bo,
  zlibCodecs: () => Rt
});
async function* fs(i2, e, t) {
  let s = await i2.open(e, "r");
  try {
    t.size = (await s.stat()).size;
    for (let n; n = t.next(); ) {
      let r = new Uint8Array(n), { bytesRead: o } = await s.read(r, 0, n, t.pos);
      if (!o) break;
      t.pos += o, yield o < n ? r.subarray(0, o) : r;
    }
  } finally {
    await s.close().catch(() => {
    });
  }
}
function* us(i2, e, t) {
  let s = i2.openSync(e, "r");
  try {
    t.size = i2.fstatSync(s).size;
    for (let n; n = t.next(); ) {
      let r = new Uint8Array(n), o = i2.readSync(s, r, 0, n, t.pos);
      if (!o) break;
      t.pos += o, yield o < n ? r.subarray(0, o) : r;
    }
  } finally {
    try {
      i2.closeSync(s);
    } catch {
    }
  }
}
async function* As(i2) {
  if (E(i2)) yield i2;
  else if (P(i2) || Fe(i2)) {
    let e = (P(i2) ? i2.stream() : i2).getReader();
    try {
      for (; ; ) {
        let t = await e.read();
        if (t.done) break;
        yield t.value;
      }
    } finally {
      await e.cancel().catch(T);
    }
  } else i2 && (yield* i2);
}
function* Ts(i2) {
  if (E(i2)) yield i2;
  else if (i2 && Symbol.iterator in i2) yield* i2;
  else if (i2) throw new TypeError("PackSync needs a body that is a string, a Uint8Array, or an iterable");
}
async function* ei(i2) {
  if (!i2.size) return;
  let e = i2.size;
  for await (let s of As(i2.body)) e = ai(i2, e, s), yield s;
  let t = ci(i2, e);
  t.length && (yield t);
}
function* ti(i2) {
  if (!i2.size) return;
  let e = i2.size;
  for (let s of Ts(i2.body)) e = ai(i2, e, s), yield s;
  let t = ci(i2, e);
  t.length && (yield t);
}
function re(i2, e) {
  let t = y(i2);
  if (!t.file) return gt(t, e), je(Ve(t, e));
  try {
    return gt(t, e), zs(Ve(t, e), t.fs, t.file, t.mode || 438);
  } catch (s) {
    return Promise.reject(s);
  }
}
function Xe(i2, e) {
  let t = y(i2);
  gt(t, e);
  let { file: s } = t, n = t.fs, r = St(t, e);
  if (!s) return r;
  let o = n.openSync(s, "w", t.mode || 438);
  try {
    kt(n, o, r, 0);
  } catch (a) {
    try {
      n.closeSync(o);
    } catch {
    }
    throw a;
  }
  n.closeSync(o);
}
function $o(i2, e) {
  return re(g(i2, ee, true), e);
}
function Go(i2, e) {
  return Xe(g(i2, te, true), e);
}
var $s, Gs, import_node_path, import_node_buffer, Bs, Ci, Di, E, rt, P, Fe, Li, Mi, U, N, Pe, ot, At, _i, Ii, Tt, Bi, Hi, Nt, zt, W, Ue, D, Ce, de, C, L, at, pe, Gi, Wi, fe, De, ji, R, Yi, M, ct, qi, Y, Vi, Xi, Ki, Ot, Zi, Ji, Qi, _, es, ts, is, ht, j, Ft, q, ss, ns, rs, A, Pt, y, z, k, V, os, as, Le, X, Ut, Ct, Dt, ue, me, Lt, we, x, Mt, K, Me, _e, _t, lt, cs, hs, ls, It, Bt, I, ds, Ht, ps, Be, Ie, B, H, dt, ge, ms, xe, $t, He, Gt, ws, ye, Wt, ys, S, b, pt, jt, Yt, $e, ft, gs, xs, ut, qt, Z, ks, $, ke, Ge, Xt, We, je, se, Ss, Kt, ne, bs, T, Se, J, mt, O, wt, Zt, Ye, vs, ii, yt, si, ni, ri, Es, oi, Rs, F, be, Jt, Qt, ai, ci, ve, Ee, Re, qe, Ns, gt, hi, xt, kt, zs, Ve, St, Ke, Q, li, Ze, di, Os, pi, fi, bt, ui, oe, G, mi, wi, yi, gi, xi, vt, ki, ae, Fs, Si, Ae, bi, Ps, vi, Us, Je, ce, Cs, Ei, Te, Ri, Ne, ze, Ai, Qe, Ti, Ni, zi, Ds, et, Oi, Oe, he, tt, Ls, Ms, Fi, it, Pi, st, nt, Hs, Et, Ui, Rt, ee, te, js, Ys, g, Lo, Mo, _o, Io, Bo, Ho, Wo, jo, Yo, qo, Vo, Xo;
var init_index_min = __esm({
  "node_modules/tar/dist/esm/server/index.min.js"() {
    $s = __toESM(require("node:fs"), 1);
    Gs = __toESM(require("node:fs/promises"), 1);
    import_node_path = require("node:path");
    import_node_buffer = require("node:buffer");
    Bs = __toESM(require("node:zlib"), 1);
    Ci = Object.defineProperty;
    Di = (i2, e) => {
      for (var t in e) Ci(i2, t, { get: e[t], enumerable: true });
    };
    E = (i2) => ArrayBuffer.isView(i2) && i2[Symbol.toStringTag] === "Uint8Array";
    rt = (i2) => Object.prototype.toString.call(i2) === "[object ArrayBuffer]";
    P = (i2) => typeof i2?.size == "number" && typeof i2.stream == "function";
    Fe = (i2) => typeof i2?.getReader == "function";
    Li = new TextDecoder("utf-8", { ignoreBOM: true });
    Mi = new TextEncoder();
    U = (i2) => {
      let e = i2.length;
      for (let t = 0; t < i2.length; t++) {
        let s = i2.charCodeAt(t);
        s < 128 || (s < 2048 ? e += 1 : s >= 55296 && s <= 56319 && (i2.charCodeAt(t + 1) & 64512) === 56320 ? (e += 2, t++) : e += 2);
      }
      return e;
    };
    N = (i2, e = 0, t = i2.length) => {
      let s = "";
      for (let n = e; n < t; n++) {
        let r = i2[n];
        if (r >= 128) return Li.decode(i2.subarray(e, t));
        s += String.fromCharCode(r);
      }
      return s;
    };
    Pe = (i2, e, t, s) => {
      let { written: n } = Mi.encodeInto(i2, e.subarray(t, t + s));
      e.fill(0, t + n, t + s);
    };
    ot = (i2, e, t) => {
      for (let s = 0; s < i2.length; s++) e[t + s] = i2.charCodeAt(s);
    };
    At = (i2, e) => {
      if (Number.isSafeInteger(i2)) i2 < 0 ? Ii(i2, e) : _i(i2, e);
      else throw Error("cannot encode number outside of javascript safe integer range");
      return e;
    };
    _i = (i2, e) => {
      e[0] = 128;
      for (var t = e.length; t > 1; t--) e[t - 1] = i2 & 255, i2 = Math.floor(i2 / 256);
    };
    Ii = (i2, e) => {
      e[0] = 255;
      var t = false;
      i2 = i2 * -1;
      for (var s = e.length; s > 1; s--) {
        var n = i2 & 255;
        i2 = Math.floor(i2 / 256), t ? e[s - 1] = Nt(n) : n === 0 ? e[s - 1] = 0 : (t = true, e[s - 1] = zt(n));
      }
    };
    Tt = (i2) => {
      let e = i2[0], t = e === 128 ? Hi(i2.subarray(1, i2.length)) : e === 255 ? Bi(i2) : null;
      if (t === null) throw Error("invalid base256 encoding");
      if (!Number.isSafeInteger(t)) throw Error("parsed number outside of javascript safe integer range");
      return t;
    };
    Bi = (i2) => {
      for (var e = i2.length, t = 0, s = false, n = e - 1; n > -1; n--) {
        var r = Number(i2[n]), o;
        s ? o = Nt(r) : r === 0 ? o = r : (s = true, o = zt(r)), o !== 0 && (t -= o * Math.pow(256, e - n - 1));
      }
      return t;
    };
    Hi = (i2) => {
      for (var e = i2.length, t = 0, s = e - 1; s > -1; s--) {
        var n = Number(i2[s]);
        n !== 0 && (t += n * Math.pow(256, e - s - 1));
      }
      return t;
    };
    Nt = (i2) => (255 ^ i2) & 255;
    zt = (i2) => (255 ^ i2) + 1 & 255;
    W = (i2) => {
      let e = i2.charCodeAt(0) === 47, t = [];
      for (let r of i2.split("/")) r === "" || r === "." || (r !== ".." ? t.push(r) : t.length && t[t.length - 1] !== ".." ? t.pop() : e || t.push(r));
      let s = t.length && i2.charCodeAt(i2.length - 1) === 47, n = t.join("/") + (s ? "/" : "");
      return e ? "/" + n : n || (i2.endsWith("/") ? "./" : ".");
    };
    Ue = (...i2) => W(i2.filter((e) => e).join("/"));
    D = (i2) => {
      let e = i2.length;
      for (; e > 1 && i2.charCodeAt(e - 1) === 47; ) e--;
      let t = i2.lastIndexOf("/", e - 1);
      return t === -1 ? "." : t === 0 ? "/" : t === 1 && i2.charCodeAt(0) === 47 ? "//" : i2.slice(0, t);
    };
    Ce = (i2) => {
      let e = i2.length;
      for (; e > 0 && i2.charCodeAt(e - 1) === 47; ) e--;
      return i2.slice(i2.lastIndexOf("/", e - 1) + 1, e);
    };
    de = (i2) => i2.charCodeAt(0) === 47;
    C = (...i2) => {
      let e = "";
      for (let s = i2.length - 1; s >= 0 && !de(e); s--) {
        let n = i2[s];
        n && (e = e ? n + "/" + e : n);
      }
      let t = W(e);
      return t.length > 1 && t.endsWith("/") ? t.slice(0, -1) : t;
    };
    L = (i2, e) => {
      let t = C(i2).split("/"), s = C(e).split("/");
      t[t.length - 1] || t.pop(), s[s.length - 1] || s.pop();
      let n = 0;
      for (; n < t.length && n < s.length && t[n] === s[n]; ) n++;
      return [...Array.from({ length: t.length - n }, () => ".."), ...s.slice(n)].join("/");
    };
    at = {};
    Di(at, { code: () => De, isCode: () => pe, isName: () => Gi, name: () => fe, normalFsTypes: () => Wi });
    pe = (i2) => fe.has(i2);
    Gi = (i2) => De.has(i2);
    Wi = /* @__PURE__ */ new Set(["0", "", "1", "2", "3", "4", "5", "6", "7", "D"]);
    fe = /* @__PURE__ */ new Map([["0", "File"], ["", "OldFile"], ["1", "Link"], ["2", "SymbolicLink"], ["3", "CharacterDevice"], ["4", "BlockDevice"], ["5", "Directory"], ["6", "FIFO"], ["7", "ContiguousFile"], ["g", "GlobalExtendedHeader"], ["x", "ExtendedHeader"], ["A", "SolarisACL"], ["D", "GNUDumpDir"], ["I", "Inode"], ["K", "NextFileHasLongLinkpath"], ["L", "NextFileHasLongPath"], ["M", "ContinuationFile"], ["N", "OldGnuLongPath"], ["S", "SparseFile"], ["V", "TapeVolumeHeader"], ["X", "OldExtendedHeader"]]);
    De = new Map(Array.from(fe).map((i2) => [i2[1], i2[0]]));
    ji = (i2) => i2 === void 0 || i2 < 0 ? void 0 : i2;
    R = class {
      cksumValid = false;
      needPax = false;
      nullBlock = false;
      block;
      path;
      mode;
      uid;
      gid;
      size;
      cksum;
      #e = "Unsupported";
      linkpath;
      uname;
      gname;
      devmaj = 0;
      devmin = 0;
      atime;
      ctime;
      mtime;
      charset;
      comment;
      sparse;
      constructor(e, t = 0, s, n) {
        E(e) ? this.decode(e, t || 0, s, n) : e && this.#t(e);
      }
      decode(e, t, s, n) {
        if (t || (t = 0), !e || !(e.length >= t + 512)) throw new Error("need 512 bytes for header");
        let r = M(e, t + 156, 1), o = /^[xgXLK]$/.test(r), a = o ? void 0 : s, c = o ? void 0 : n;
        if (this.path = a?.path ?? M(e, t, 100), this.mode = a?.mode ?? c?.mode ?? Y(e, t + 100, 8), this.uid = a?.uid ?? c?.uid ?? Y(e, t + 108, 8), this.gid = a?.gid ?? c?.gid ?? Y(e, t + 116, 8), this.size = ji(a?.size ?? Xi(e, t + 124)), this.mtime = a?.mtime ?? c?.mtime ?? ct(e, t + 136, 12), this.cksum = Ki(e, t + 148), c && this.#t(c, true), a && this.#t(a), pe(r) && (this.#e = r || "0"), this.#e === "5" && (this.size = 0), this.#e === "0" && this.path.slice(-1) === "/" && (this.#e = "5"), this.linkpath = M(e, t + 157, 100), N(e, t + 257, t + 263) === "ustar\0") if (this.uname = a?.uname ?? c?.uname ?? M(e, t + 265, 32), this.gname = a?.gname ?? c?.gname ?? M(e, t + 297, 32), this.devmaj = a?.devmaj ?? c?.devmaj ?? Y(e, t + 329, 8) ?? 0, this.devmin = a?.devmin ?? c?.devmin ?? Y(e, t + 337, 8) ?? 0, e[t + 475] !== 0) {
          let d = M(e, t + 345, 155);
          d && (this.path = d + "/" + this.path);
        } else {
          let d = M(e, t + 345, 130);
          d && (this.path = d + "/" + this.path), this.atime = s?.atime ?? n?.atime ?? ct(e, t + 476, 12), this.ctime = s?.ctime ?? n?.ctime ?? ct(e, t + 488, 12);
        }
        let h = 256, l = 0;
        for (let d = t; d < t + 148; d++) h += e[d], l += e[d] >> 7;
        for (let d = t + 156; d < t + 512; d++) h += e[d], l += e[d] >> 7;
        this.cksumValid = h === this.cksum || h - 256 * l === this.cksum, this.cksum === void 0 && h === 256 && (this.nullBlock = true);
      }
      #t(e, t = false) {
        Object.assign(this, Object.fromEntries(Object.entries(e).filter(([s, n]) => !(n == null || s === "size" && (t || Number(n) < 0) || s === "path" && t || s === "linkpath" && t || s === "global"))));
      }
      encode(e, t = 0) {
        if (e || (e = this.block = new Uint8Array(512)), this.#e === "Unsupported" && (this.#e = "0"), !(e.length >= t + 512)) throw new Error("need 512 bytes for header");
        let s = this.ctime || this.atime ? 130 : 155, n = Yi(this.path || "", s), r = n[0], o = n[1];
        this.needPax = !!n[2], this.needPax = j(e, t, 100, r) || this.needPax, this.needPax = _(e, t + 100, 8, this.mode) || this.needPax, this.needPax = _(e, t + 108, 8, this.uid) || this.needPax, this.needPax = _(e, t + 116, 8, this.gid) || this.needPax, this.needPax = _(e, t + 124, 12, this.size) || this.needPax, this.needPax = ht(e, t + 136, 12, this.mtime) || this.needPax, e[t + 156] = Number(this.#e.codePointAt(0)), this.needPax = j(e, t + 157, 100, this.linkpath) || this.needPax, ot("ustar\x0000", e, t + 257), this.needPax = j(e, t + 265, 32, this.uname) || this.needPax, this.needPax = j(e, t + 297, 32, this.gname) || this.needPax, this.needPax = _(e, t + 329, 8, this.devmaj) || this.needPax, this.needPax = _(e, t + 337, 8, this.devmin) || this.needPax, this.needPax = j(e, t + 345, s, o) || this.needPax, e[t + 475] !== 0 ? this.needPax = j(e, t + 345, 155, o) || this.needPax : (this.needPax = j(e, t + 345, 130, o) || this.needPax, this.needPax = ht(e, t + 476, 12, this.atime) || this.needPax, this.needPax = ht(e, t + 488, 12, this.ctime) || this.needPax);
        let a = 256;
        for (let c = t; c < t + 148; c++) a += e[c];
        for (let c = t + 156; c < t + 512; c++) a += e[c];
        return this.cksum = a, _(e, t + 148, 8, this.cksum), this.cksumValid = true, this.needPax;
      }
      get type() {
        return this.#e === "Unsupported" ? this.#e : fe.get(this.#e);
      }
      get typeKey() {
        return this.#e;
      }
      set type(e) {
        let t = String(De.get(e));
        if (pe(t) || t === "Unsupported") this.#e = t;
        else if (pe(e)) this.#e = e;
        else throw new TypeError("invalid entry type: " + e);
      }
    };
    Yi = (i2, e) => {
      if (U(i2) < 100) return [i2, "", false];
      let s = i2.charAt(0) === "/" ? "/" : ".", n = D(i2), r = Ce(i2), o = true;
      do {
        if (n.length <= e && U(n) <= e) {
          if (!o) {
            let a = n.length, c = i2.length;
            for (; i2.charCodeAt(a) === 47; ) a++;
            for (; c > a && i2.charCodeAt(c - 1) === 47; ) c--;
            r = W(i2.slice(a, c));
          }
          return U(r) <= 100 ? [r, n, false] : [r.slice(0, 99), n, true];
        }
        n = D(n), o = false;
      } while (n !== s);
      return [i2.slice(0, 99), "", true];
    };
    M = (i2, e, t) => {
      let s = e, n = Math.min(e + t, i2.length);
      for (; s < n && i2[s] !== 0; ) s++;
      return N(i2, e, s);
    };
    ct = (i2, e, t) => qi(Y(i2, e, t));
    qi = (i2) => i2 === void 0 ? void 0 : new Date(i2 * 1e3);
    Y = (i2, e, t) => Number(i2[e]) & 128 ? Vi(i2.subarray(e, e + t)) : Ji(i2, e, t);
    Vi = (i2) => {
      try {
        return Tt(i2);
      } catch {
        return;
      }
    };
    Xi = (i2, e) => {
      if (Number(i2[e]) & 128) return Y(i2, e, 12);
      let t = Math.min(e + 12, i2.length), s = e;
      for (; s < t && i2[s] === 32; ) s++;
      let n = 0, r = 0;
      for (; s < t && (r = i2[s] - 48) >= 0 && r < 8; ) n = n * 8 + r, s++;
      for (; s < t && i2[s] === 32; ) s++;
      for (; s < t; ) if (i2[s++] !== 0) return;
      return n;
    };
    Ki = (i2, e) => {
      let t = Math.min(e + 8, i2.length), s = e;
      for (; s < t && Ot(i2[s]); ) s++;
      let n = s, r = 0, o = 0;
      for (; s < t && (o = i2[s] - 48) >= 0 && o < 8; ) r = r * 8 + o, s++;
      if (s !== n) return s === t || i2[s] === 0 || Ot(i2[s]) ? r : void 0;
    };
    Ot = (i2) => i2 === 32 || i2 >= 9 && i2 <= 13;
    Zi = (i2) => isNaN(i2) ? void 0 : i2;
    Ji = (i2, e, t) => {
      let s = Number(i2[e]) - 48;
      if (!(s >= 0 && s < 8)) return Zi(parseInt(M(i2, e, t).trim(), 8));
      let n = Math.min(e + t, i2.length), r = 0, o = e;
      for (; o < n && (s = i2[o] - 48) >= 0 && s < 8; ) r = r * 8 + s, o++;
      return r;
    };
    Qi = { 12: 8589934591, 8: 2097151 };
    _ = (i2, e, t, s) => s === void 0 ? false : s > Qi[t] || s < 0 ? (At(s, i2.subarray(e, e + t)), true) : (es(i2, e, t, s), false);
    es = (i2, e, t, s) => ot(ts(s, t), i2, e);
    ts = (i2, e) => is(Math.floor(i2).toString(8), e);
    is = (i2, e) => (i2.length === e - 1 ? i2 : "0".repeat(e - i2.length - 2) + i2 + " ") + "\0";
    ht = (i2, e, t, s) => s === void 0 ? false : _(i2, e, t, Math.floor(s.getTime() / 1e3));
    j = (i2, e, t, s) => s === void 0 ? false : (Pe(s, i2, e, t), s.length !== U(s) || s.length > t);
    Ft = /^\d+$/;
    q = class i {
      atime;
      mtime;
      ctime;
      charset;
      comment;
      gid;
      uid;
      gname;
      uname;
      linkpath;
      dev;
      ino;
      nlink;
      path;
      size;
      mode;
      sparse;
      global;
      constructor(e, t = false) {
        this.atime = e.atime, this.charset = e.charset, this.comment = e.comment, this.ctime = e.ctime, this.dev = e.dev, this.gid = e.gid, this.global = t, this.gname = e.gname, this.ino = e.ino, this.linkpath = e.linkpath, this.mtime = e.mtime, this.nlink = e.nlink, this.path = e.path, this.size = e.size, this.sparse = e.sparse, this.uid = e.uid, this.uname = e.uname;
      }
      encode() {
        let e = this.encodeBody();
        if (e === "") return new Uint8Array(0);
        let t = U(e), s = 512 * Math.ceil(1 + t / 512), n = new Uint8Array(s);
        return new R({ path: ("PaxHeader/" + Ce(this.path ?? "")).slice(0, 99), mode: this.mode || 420, uid: this.uid, gid: this.gid, size: t, mtime: this.mtime, type: this.global ? "GlobalExtendedHeader" : "ExtendedHeader", linkpath: "", uname: this.uname || "", gname: this.gname || "", devmaj: 0, devmin: 0, atime: this.atime, ctime: this.ctime }).encode(n), Pe(e, n, 512, t), n;
      }
      encodeBody() {
        return this.encodeField("path") + this.encodeField("ctime") + this.encodeField("atime") + this.encodeField("dev") + this.encodeField("ino") + this.encodeField("nlink") + this.encodeField("charset") + this.encodeField("comment") + this.encodeField("gid") + this.encodeField("gname") + this.encodeField("linkpath") + this.encodeField("mtime") + this.encodeField("size") + this.encodeField("uid") + this.encodeField("uname");
      }
      encodeField(e) {
        if (this[e] === void 0) return "";
        let t = this[e], s = typeof t == "object" ? t.getTime() / 1e3 : t, n = " " + (e === "dev" || e === "ino" || e === "nlink" ? "SCHILY." : "") + e + "=" + s + `
`, r = U(n), o = Math.floor(Math.log(r) / Math.log(10)) + 1;
        return r + o >= Math.pow(10, o) && (o += 1), o + r + n;
      }
      static parse(e, t, s = false) {
        return i.parseBytes(new TextEncoder().encode(e), t, s);
      }
      static parseBytes(e, t, s = false) {
        return new i(ss(ns(e), t), s);
      }
    };
    ss = (i2, e) => e ? Object.assign({}, e, i2) : i2;
    ns = (i2) => {
      let e = /* @__PURE__ */ Object.create(null), t = 0;
      for (; t < i2.length && i2[t] !== 0; ) {
        let s = t;
        for (; s < i2.length && i2[s] >= 48 && i2[s] <= 57; ) s++;
        let n = t + Number(N(i2, t, s));
        if (s === t || i2[s] !== 32 || i2[s + 1] === 32 || i2[s + 1] === 9 || n <= s + 1 || n > i2.length || i2[n - 1] !== 10) throw new Error("invalid PAX record");
        rs(e, N(i2, s + 1, n - 1)), t = n;
      }
      return e;
    };
    rs = (i2, e) => {
      let t = e.split("=");
      if (t.length === 1) throw new Error("invalid PAX record");
      let s = t.shift();
      if (!s) return i2;
      let n = s.replace(/^SCHILY\.(dev|ino|nlink)/, "$1");
      n.startsWith("GNU.sparse.") && (i2.sparse = true);
      let r = t.join("="), o = r.indexOf("\0"), a = o === -1 ? r : r.slice(0, o);
      switch (n) {
        case "path":
        case "linkpath":
        case "type":
        case "charset":
        case "comment":
        case "gname":
        case "uname":
          i2[n] = a;
          break;
        case "ctime":
        case "atime":
        case "mtime":
          let c = new Date(Number(a) * 1e3);
          isNaN(c.getTime()) || (i2[n] = c);
          break;
        case "size":
          if (!Ft.test(r) || !Number.isSafeInteger(+r)) throw new Error("invalid PAX size");
          i2[n] = +r;
          break;
        case "gid":
        case "uid":
        case "dev":
        case "ino":
        case "nlink":
        case "mode":
          if (!Ft.test(a.trim())) break;
          let h = +a;
          if (!Number.isSafeInteger(h)) break;
          i2[n] = h;
          break;
      }
      return i2;
    };
    A = { name: "gzip", headLength: 2, detect: (i2) => i2[0] === 31 && i2[1] === 139, decompress: () => new DecompressionStream("gzip"), compress: (i2) => {
      let e = new CompressionStream("gzip");
      if (!i2?.portable) return e;
      let t = 0;
      return { writable: e.writable, readable: e.readable.pipeThrough(new TransformStream({ transform: (s, n) => {
        t <= 9 && t + s.length > 9 && (s[9 - t] = 255), t += s.length, n.enqueue(s);
      } })) };
    } };
    Pt = { C: "cwd", f: "file", z: "gzip", P: "preservePaths", U: "unlink", "strip-components": "strip", stripComponents: "strip", "keep-newer": "newer", keepNewer: "newer", "keep-newer-files": "newer", keepNewerFiles: "newer", k: "keep", "keep-existing": "keep", keepExisting: "keep", m: "noMtime", "no-mtime": "noMtime", p: "preserveOwner", L: "follow", h: "follow", onentry: "onEntry", onReadEntry: "onEntry" };
    y = (i2) => {
      let e = Object.assign(/* @__PURE__ */ Object.create(null), i2);
      for (let [t, s] of Object.entries(Pt)) e[t] !== void 0 && (e[s] ??= e[t]), delete e[t];
      return e.noChmod === false && (e.chmod ??= true), delete e.noChmod, e;
    };
    z = (i2) => {
      if (i2.length === 1) return new Uint8Array(i2[0]);
      let e = 0;
      for (let n of i2) e += n.length;
      let t = new Uint8Array(e), s = 0;
      for (let n of i2) t.set(n, s), s += n.length;
      return t;
    };
    k = (i2, e) => Object.assign(/* @__PURE__ */ Object.create(null), i2, e);
    V = (i2, e, t) => {
      if (e == null || e === 0) return t;
      if (e === 1 / 0 || Number.isInteger(e) && Number(e) > 0) return e;
      throw new TypeError(`${i2} must be a positive integer`);
    };
    os = /* @__PURE__ */ new Set(["File", "OldFile", "ContiguousFile"]);
    as = /* @__PURE__ */ new Set(["File", "OldFile", "Link", "SymbolicLink", "CharacterDevice", "BlockDevice", "Directory", "FIFO", "ContiguousFile", "GNUDumpDir", "SparseFile"]);
    Le = (i2) => i2.replaceAll("\\", "/");
    X = class {
      header;
      extended;
      globalExtended;
      type;
      path;
      mode;
      uid;
      gid;
      uname;
      gname;
      size;
      mtime;
      atime;
      ctime;
      linkpath;
      devmaj;
      devmin;
      dev;
      ino;
      nlink;
      absolute;
      ignore;
      invalid = false;
      unsupported = false;
      constructor(e, t, s, n = false) {
        if (!e.path) throw new Error("no path provided for tar.ReadEntry");
        this.header = e, this.extended = t, this.globalExtended = s, this.type = e.sparse && os.has(e.type) ? "SparseFile" : e.type, this.ignore = !as.has(this.type), this.path = n ? Le(e.path) : e.path, this.mode = e.mode && e.mode & 4095, this.uid = e.uid, this.gid = e.gid, this.uname = e.uname, this.gname = e.gname, this.size = e.size ?? 0, this.mtime = e.mtime, this.atime = e.atime, this.ctime = e.ctime;
        let r = this.type === "Link" || this.type === "SymbolicLink";
        this.linkpath = r && e.linkpath ? n ? Le(e.linkpath) : e.linkpath : void 0, this.devmaj = e.devmaj, this.devmin = e.devmin, s && this.#e(s), t && (this.#e(t), t.path != null && (this.path = n ? Le(t.path) : t.path), r && t.linkpath != null && (this.linkpath = n ? Le(t.linkpath) : t.linkpath));
      }
      #e(e) {
        e.uid != null && (this.uid = e.uid), e.gid != null && (this.gid = e.gid), e.uname != null && (this.uname = e.uname), e.gname != null && (this.gname = e.gname), e.mtime != null && (this.mtime = e.mtime), e.atime != null && (this.atime = e.atime), e.ctime != null && (this.ctime = e.ctime), e.dev != null && (this.dev = e.dev), e.ino != null && (this.ino = e.ino), e.nlink != null && (this.nlink = e.nlink);
      }
    };
    Ut = new TextDecoder();
    Ct = (i2) => {
      let e = "";
      for (let t of i2) e += Ut.decode(t, { stream: true });
      return e + Ut.decode();
    };
    Dt = () => new TypeError("Body has already been consumed");
    ue = class extends X {
      #e;
      #t = false;
      #i;
      constructor(e, t, s, n, r) {
        super(e, t, s, n), this.#e = r;
      }
      get bodyUsed() {
        return this.#t;
      }
      get body() {
        if (this.#i) return this.#i;
        let e = false;
        return this.#i = new ReadableStream({ pull: async (t) => {
          e || (this.#s(), e = true);
          let [s] = await this.#n(1);
          s ? t.enqueue(s) : t.close();
        } }, { highWaterMark: 0 });
      }
      #s() {
        if (this.#t) throw Dt();
        this.#t = true;
      }
      #r(e, t = 1 / 0) {
        let s = this.#e;
        for (; s && e.length < t; ) {
          let n = s.readBody(this);
          if (n === null) break;
          if (n === void 0) return false;
          e.push(n);
        }
        return true;
      }
      async #n(e) {
        let t = [];
        for (; !this.#r(t, e); ) await this.#e?.fill();
        return t;
      }
      async bytes() {
        this.#s();
        let e = [];
        for (; !this.#r(e); ) await this.#e?.fill();
        return z(e);
      }
      async arrayBuffer() {
        return (await this.bytes()).buffer;
      }
      async text() {
        return this.#s(), Ct(await this.#n());
      }
      async blob() {
        return this.#s(), new Blob(await this.#n());
      }
    };
    me = class extends X {
      #e;
      #t = false;
      #i;
      constructor(e, t, s, n, r) {
        super(e, t, s, n), this.#e = r;
      }
      get bodyUsed() {
        return this.#t;
      }
      get body() {
        return this.#i ??= this.#s();
      }
      *#s() {
        this.#r();
        for (let e; e = this.#e?.readBody(this); ) yield e;
      }
      #r() {
        if (this.#t) throw Dt();
        this.#t = true;
      }
      #n() {
        this.#r();
        let e = [];
        for (let t; t = this.#e?.readBody(this); ) e.push(t);
        return e;
      }
      bytes() {
        return z(this.#n());
      }
      arrayBuffer() {
        return this.bytes().buffer;
      }
      text() {
        return Ct(this.#n());
      }
    };
    Lt = (i2, e, t, s) => (i2.file && (s.file = i2.file), s.code = typeof t == "object" && t.code || e, s.tarCode = e, s);
    we = (i2, e, t, s = {}) => Object.assign(typeof t == "object" ? t : new Error(`${e}: ${t}`), Lt(i2, e, t, s));
    x = (i2, e, t, s = {}) => {
      let n = Object.hasOwn(s, "recoverable") && s.recoverable === false;
      if (i2.strict || n) throw we(i2, e, t, s);
      Lt(i2, e, t, s), typeof t == "object" && (s = Object.assign(t, s), t = t.message), i2.onwarn?.(e, t, s);
    };
    Mt = 0;
    K = 1;
    Me = 2;
    _e = 3;
    _t = 4;
    lt = { type: "entryEnd" };
    cs = { type: "end" };
    hs = /* @__PURE__ */ new Set(["ExtendedHeader", "OldExtendedHeader", "GlobalExtendedHeader", "NextFileHasLongPath", "NextFileHasLongLinkpath"]);
    ls = /* @__PURE__ */ new Set(["Link", "SymbolicLink", "CharacterDevice", "BlockDevice", "FIFO", "TapeVolumeHeader"]);
    It = (i2, e, t) => {
      for (let s = 0; s < t; s++) if (!i2[e + s * 24] || !i2[e + s * 24 + 12]) return false;
      return true;
    };
    Bt = (i2) => {
      let e = i2.indexOf(0);
      return N(i2, 0, e === -1 ? i2.length : e);
    };
    I = class {
      maxMetaEntrySize;
      position = 0;
      offset = 0;
      #e;
      #t;
      #i;
      #s = [];
      #r;
      #n = 0;
      #a;
      #o = 0;
      #c = Mt;
      #l;
      #d;
      #y;
      #x = 0;
      #f = 0;
      #p = 0;
      #u;
      #w;
      #k;
      #R;
      #S;
      #b = false;
      #g;
      #v = false;
      #m = false;
      #E = 0;
      constructor(e = {}, t) {
        e = this.#e = k(e), this.maxMetaEntrySize = e.maxMetaEntrySize || 1024 * 1024, this.#t = e.filter;
        let s = e.platform === "win32";
        this.#i = t ?? ((n, r, o) => new X(n, r, o, s));
      }
      warn(e, t, s) {
        x(this.#e, e, t, s);
      }
      push(e) {
        this.#b || this.#s.push(e);
      }
      end() {
        this.#b = true;
      }
      get bodyRemain() {
        let e = this.#r, t = this.#c;
        return t !== Me && t !== _e || this.#s.length || e && this.#n < e.length ? 0 : this.#p;
      }
      skipBody() {
        this.#m = this.#c === Me, this.offset += this.#p, this.#f = this.#p = 0, this.#A();
      }
      next() {
        if (this.#m) return this.#m = false, lt;
        for (; ; ) {
          let e = this.#r, t = this.#n;
          if (!e || t === e.length) {
            if (e = this.#r = this.#s.shift(), t = this.#n = 0, !e) {
              if (!this.#b || this.#E === 2) return;
              let l = this.#O();
              if (l) return l;
            }
            continue;
          }
          let s = e.length - t, n = this.#c;
          if (n <= K) {
            let l;
            if (this.#o === 0 && s >= 512) this.#n = t + 512, l = this.#N(e, t);
            else {
              let d = this.#a ??= new Uint8Array(512), p = Math.min(512 - this.#o, s);
              if (d.set(e.subarray(t, t + p), this.#o), this.#n = t + p, this.#o += p, this.#o < 512) continue;
              this.#o = 0, l = this.#N(d, 0);
            }
            if (l) return l;
            continue;
          }
          let r = this.#p, o = s < r ? s : r, a = this.#f, c = o < a ? o : a;
          this.#n = t + o, this.offset += o, this.#p = r - o, this.#f = a - c;
          let h = o === r;
          if (n === _t) {
            let l = this.#y;
            l.set(e.subarray(t, t + c), this.#x), this.#x += c, h && (this.#A(), this.#F(l));
            continue;
          }
          if (h && this.#A(), n !== _e) {
            if (c === 0) {
              if (h) return lt;
              continue;
            }
            return this.#m = h, { type: "body", data: c === e.length ? e : e.subarray(t, t + c) };
          }
        }
      }
      #A() {
        let e = this.#l;
        e && (this.position = this.offset, this.#l = void 0), !e?.invalid && !this.#v && (this.#g = true), this.#v = false, this.#c = K;
      }
      #O() {
        let e = this.#c;
        if (e > K) {
          let t = this.#l, s = (512 - this.#p % 512) % 512, n = this.#p + s;
          this.#l = void 0, this.#y = void 0, this.#c = K, !t?.invalid && !this.#v && (this.#g = true), this.#v = false, this.#m = e === Me, this.warn("TAR_BAD_ARCHIVE", `Truncated input (needed ${n} more bytes, only ${s} available)`, { entry: t, header: this.#d });
          return;
        }
        if (this.#m) return this.#m = false, lt;
        if (this.#S) {
          this.#S = void 0, this.warn("TAR_BAD_ARCHIVE", "Truncated input (in the extension blocks of a GNU sparse header)", { header: this.#d });
          return;
        }
        return this.#E === 0 && (this.#E = 1, (e === Mt || this.#g === false) && this.warn("TAR_BAD_ARCHIVE", "Unrecognized archive format")), this.#E = 2, cs;
      }
      #N(e, t) {
        this.offset += 512, this.#g === void 0 && (this.#g = false);
        let s = this.#S;
        if (s) {
          let f = this.#d;
          if (!e[t + 504]) return this.#S = void 0, this.#z(f, s.ex);
          It(e, t, 21) || this.#h("GNU sparse extension block with an unused extent", f);
          return;
        }
        let n = this.#u, r = this.#w, o = this.#k;
        (r !== void 0 || o !== void 0) && (n = Object.assign(/* @__PURE__ */ Object.create(null), n), n.path ??= r, n.linkpath ??= o);
        let a = new R(e, t, n, this.#R);
        if (a.nullBlock) {
          this.#b = true, this.#r = void 0, this.#s.length = 0, this.#o = 0, this.#c = K;
          return;
        }
        let c = a.type, h = hs.has(c);
        if (!a.cksumValid) {
          this.#T(a, "checksum failure", false);
          return;
        }
        let l = N(e, t + 257, t + 265);
        e[t + 345] && l.startsWith("ustar") && l[5] !== "\0" && l !== "ustar  \0" && this.#h("prefix with an unknown ustar magic", a);
        let d = a.size;
        d === void 0 && this.#h("invalid size", a), (d && ls.has(c) || c === "Directory" && n?.size) && this.#h(`${c} entry with a body`, a), d && !h && c !== "GNUDumpDir" && a.path?.endsWith("/") && this.#h("entry with a body and a directory name", a);
        let p = false;
        if (e[t + 482]) {
          let f = l === "ustar  \0";
          c === "SparseFile" ? ((!f || !It(e, t + 386, 4)) && this.#h("GNU sparse extension without the GNU magic and 4 extents", a), p = true) : f && e[t + 386] && this.#h(`GNU sparse extension in a ${c} header`, a);
        }
        if (!a.path && !h) {
          p && this.#h("path is required", a), this.#T(a, "path is required", true);
          return;
        }
        if ((c === "Link" || c === "SymbolicLink") && !(n?.linkpath ?? a.linkpath)) {
          this.#T(a, "linkpath required", true);
          return;
        }
        if (this.#d = a, this.#f = d, this.#p = 512 * Math.ceil(d / 512), d || (this.#g = true), h) {
          d > this.maxMetaEntrySize && this.#h(`${c} entry larger than maxMetaEntrySize`, a), (c === "NextFileHasLongPath" ? r !== void 0 : c === "NextFileHasLongLinkpath" ? o !== void 0 : c !== "GlobalExtendedHeader" && this.#u) && this.#h(`two ${c} entries for one entry`, a), this.#u && c.startsWith("NextFile") && this.#h(`${c} entry after a PAX header`, a), d > 0 && (this.#y = new Uint8Array(d), this.#x = 0, this.#c = _t);
          return;
        }
        if (p) {
          this.#S = { ex: n };
          return;
        }
        return this.#z(a, n);
      }
      #z(e, t) {
        let s = e.size;
        this.#u = this.#w = this.#k = void 0;
        let n = this.#i(e, t, this.#R);
        return !n.ignore && this.#t && !this.#t(n.path, n) && (n.ignore = true), s ? (this.#l = n, this.#c = n.ignore ? _e : Me) : (this.#c = K, this.position = this.offset, this.#m = !n.ignore), { type: "entry", entry: n };
      }
      #T(e, t, s) {
        this.#u = this.#w = this.#k = void 0;
        let n = s ? e.size : 0;
        n && (this.#d = e, this.#f = n, this.#p = 512 * Math.ceil(n / 512), this.#c = _e, this.#v = true), this.warn("TAR_ENTRY_INVALID", t, { header: e });
      }
      #h(e, t) {
        throw this.#b = true, this.#r = this.#y = void 0, this.#s.length = 0, this.#o = 0, this.#c = K, this.#E = 2, we(this.#e, "TAR_BAD_ARCHIVE", e, { header: t, recoverable: false });
      }
      #F(e) {
        let t = this.#d, s = t.type;
        if (s === "NextFileHasLongPath") {
          this.#w = Bt(e);
          return;
        }
        if (s === "NextFileHasLongLinkpath") {
          this.#k = Bt(e);
          return;
        }
        let n = s === "GlobalExtendedHeader", r;
        try {
          r = q.parseBytes(e, n ? this.#R : void 0, n);
        } catch (o) {
          this.#h(o.message, t);
        }
        if (!n) {
          (r.path !== void 0 && this.#w !== void 0 || r.linkpath !== void 0 && this.#k !== void 0) && this.#h("PAX name after a GNU long name", t), this.#u = r;
          return;
        }
        (r.size !== void 0 || r.path !== void 0 || r.linkpath !== void 0) && this.#h("size or path in a global PAX header", t), this.#R = r;
      }
    };
    ds = 16 * 1024 * 1024;
    Ht = 64 * 1024;
    ps = 1024 * 1024;
    Be = Symbol.for("tar.readFile.skip");
    Ie = class {
      pos = 0;
      size = 0;
      #e;
      #t = Ht;
      constructor(e) {
        this.#e = V("maxReadSize", e, ds);
      }
      next() {
        let e = Math.min(this.#t, this.#e, this.size - this.pos);
        return this.#t *= 2, e;
      }
      skip(e) {
        return e < ps || this.pos + e > this.size ? false : (this.pos += e, this.#t = Ht, true);
      }
    };
    B = (i2, e, t) => {
      let s = new Ie(t);
      return Object.assign(fs(i2, e, s), { [Be]: (n) => s.skip(n) });
    };
    H = (i2, e, t) => {
      let s = new Ie(t);
      return Object.assign(us(i2, e, s), { [Be]: (n) => s.skip(n) });
    };
    dt = () => {
    };
    ge = (i2) => Math.max(512, ...i2.map((e) => e.headLength));
    ms = (i2) => {
      try {
        let e = new R(i2);
        return e.cksumValid || e.nullBlock;
      } catch {
        return false;
      }
    };
    xe = (i2, e, t = "") => i2.find((s) => s.detect(e)) ?? (ms(e) ? void 0 : i2.find((s) => s.extensions?.some((n) => t.endsWith(n))));
    $t = (i2) => typeof i2.maxDecompressionRatio == "number" ? i2.maxDecompressionRatio : 1e3;
    He = (i2, e) => we(i2, "TAR_ABORT", e, { recoverable: false });
    Gt = (i2, e, t) => He(i2, new Error(`max decompression ratio exceeded: ${e.toFixed(2)} > ${t}`));
    ws = () => new TypeError("The body of an entry cannot be read after a later entry");
    ye = class {
      parser;
      current;
      ended = false;
      constructor(e) {
        this.parser = e;
      }
      entry() {
        if (this.current = void 0, this.ended) return null;
        for (let e; e = this.parser.next(); ) {
          if (e.type === "end") return this.ended = true, null;
          if (e.type === "entry" && !e.entry.ignore) return this.current = e.entry;
        }
      }
      body(e) {
        if (e !== this.current) throw ws();
        let t = this.parser.next();
        if (t) return t.type === "body" ? t.data : (this.current = void 0, null);
      }
    };
    Wt = (i2, e) => {
      if (i2.current) return;
      let t = i2.parser.bodyRemain;
      t && e[Be]?.(t) && i2.parser.skipBody();
    };
    ys = (i2) => {
      if (E(i2)) return [i2].values();
      if (rt(i2)) return [new Uint8Array(i2)].values();
      if (P(i2) && (i2 = i2.stream()), Fe(i2)) {
        let e = i2.getReader();
        return { next: () => e.read(), return: () => e.cancel() };
      }
      return Symbol.asyncIterator in i2 ? i2[Symbol.asyncIterator]() : i2[Symbol.iterator]();
    };
    S = class {
      parser;
      #e;
      #t;
      #i;
      #s;
      #r;
      #n;
      #a = false;
      constructor(e, t = {}) {
        t = k(t);
        let s = t.platform === "win32";
        this.parser = new I(t, (n, r, o) => new ue(n, r, o, s, this)), this.#e = new ye(this.parser), this.#t = t, this.#i = ys(e);
      }
      poll() {
        return this.#a ? null : this.#e.entry();
      }
      readBody(e) {
        return this.#e.body(e);
      }
      fill() {
        return this.#n ??= this.#o();
      }
      async #o() {
        try {
          let e = this.#s ??= await this.#c(this.#i), t = this.#r;
          this.#r = void 0, e === this.#i && Wt(this.#e, e);
          let s = t ? { value: t, done: false } : await e.next();
          s.done ? this.parser.end() : this.parser.push(s.value);
        } finally {
          this.#n = void 0;
        }
      }
      async #c(e) {
        let t = this.#t, s = [...t.codecs ?? [], A], n = ge(s), r;
        for (; !r || r.length < n; ) {
          let m = await e.next();
          if (m.done) break;
          r = r ? z([r, m.value]) : m.value;
        }
        let o = r && xe(s, r, t.file);
        if (!o) return this.#r = r, e;
        let a = 0, c = 0, { readable: h, writable: l } = o.decompress(), d = l.getWriter(), p = h.getReader(), f = false;
        (async () => {
          try {
            for (; ; ) {
              if (await d.ready, f) return;
              let m = r ? { value: r, done: false } : await e.next();
              if (r = void 0, f) return;
              if (m.done) return await d.close();
              a += m.value.length, await d.write(m.value);
            }
          } catch (m) {
            f || await d.abort(m).catch(dt);
          }
        })();
        let u = $t(t);
        return { next: async () => {
          let m = await p.read().catch((v) => {
            throw He(t, v);
          });
          if (!m.done) {
            c += m.value.length;
            let v = c / a;
            if (v > u) throw Gt(t, v, u);
          }
          return m;
        }, return: async () => (f = true, await p.cancel().catch(dt), await d.abort().catch(dt), await e.return?.(), { value: void 0, done: true }) };
      }
      async next() {
        try {
          for (; ; ) {
            let e = this.poll();
            if (e) return { value: e, done: false };
            if (e === null) break;
            await this.fill();
          }
        } catch (e) {
          throw await this.return(), e;
        }
        return this.return();
      }
      async return() {
        return this.#a || (this.#a = true, this.#e.current = void 0, await (this.#s ?? this.#i).return?.()), { value: void 0, done: true };
      }
      [Symbol.asyncIterator]() {
        return this;
      }
    };
    b = class {
      parser;
      #e;
      #t;
      #i;
      #s;
      #r;
      #n = false;
      constructor(e, t = {}) {
        t = k(t);
        let s = t.platform === "win32";
        this.parser = new I(t, (n, r, o) => new me(n, r, o, s, this)), this.#e = new ye(this.parser), this.#t = t, this.#i = E(e) ? [e].values() : rt(e) ? [new Uint8Array(e)].values() : e[Symbol.iterator]();
      }
      readBody(e) {
        for (; ; ) {
          let t = this.#e.body(e);
          if (t !== void 0) return t;
          this.#a();
        }
      }
      #a() {
        let e = this.#s ??= this.#o(this.#i), t = this.#r;
        this.#r = void 0, e === this.#i && Wt(this.#e, e);
        let s = t ? { value: t, done: false } : e.next();
        s.done ? this.parser.end() : this.parser.push(s.value);
      }
      #o(e) {
        let t = this.#t, s = [...t.codecs ?? [], A], n = ge(s), r, o;
        for (; (!r || r.length < n) && !(o = e.next()).done; ) r = r ? z([r, o.value]) : o.value;
        let a = r && xe(s, r, t.file);
        if (!r || !a) return this.#r = r, e;
        let { decompressSync: c } = a;
        if (!c) throw He(t, new Error(`the ${a.name} codec has no decompressSync function`));
        let h = [r];
        for (; !(o = e.next()).done; ) h.push(o.value);
        let l = z(h), d = $t(t), p;
        try {
          p = c(l, { maxOutputLength: l.length * d });
        } catch (w) {
          throw He(t, w);
        }
        let f = p.length / l.length;
        if (f > d) throw Gt(t, f, d);
        return [p].values();
      }
      next() {
        try {
          for (; ; ) {
            let e = this.#n ? null : this.#e.entry();
            if (e) return { value: e, done: false };
            if (e === null) break;
            this.#a();
          }
        } catch (e) {
          throw this.return(), e;
        }
        return this.return();
      }
      return() {
        return this.#n || (this.#n = true, this.#e.current = void 0, (this.#s ?? this.#i).return?.()), { value: void 0, done: true };
      }
      [Symbol.iterator]() {
        return this;
      }
    };
    pt = (i2, e) => new S(i2, e);
    jt = (i2, e) => new b(i2, e);
    Yt = (i2, e, t) => (i2 &= 4095, t && (i2 = (i2 | 384) & -19), e && (i2 & 256 && (i2 |= 64), i2 & 32 && (i2 |= 8), i2 & 4 && (i2 |= 1)), i2);
    $e = ["|", "<", ">", "?", ":"];
    ft = $e.map((i2) => String.fromCodePoint(61440 + Number(i2.codePointAt(0))));
    gs = new Map($e.map((i2, e) => [i2, ft[e]]));
    xs = new Map(ft.map((i2, e) => [i2, $e[e]]));
    ut = (i2) => $e.reduce((e, t) => e.split(t).join(gs.get(t)), i2);
    qt = (i2) => ft.reduce((e, t) => e.split(t).join(xs.get(t)), i2);
    Z = (i2) => i2 === 47 || i2 === 92;
    ks = (i2) => i2 >= 65 && i2 <= 90 || i2 >= 97 && i2 <= 122;
    $ = (i2) => {
      let e = i2.length, t = 0;
      if (Z(i2.charCodeAt(0))) {
        if (t = 1, Z(i2.charCodeAt(1))) {
          let s = 2, n = s;
          for (; s < e && !Z(i2.charCodeAt(s)); ) s++;
          if (s < e && s !== n) {
            for (n = s; s < e && Z(i2.charCodeAt(s)); ) s++;
            if (s < e && s !== n) {
              for (n = s; s < e && !Z(i2.charCodeAt(s)); ) s++;
              s === e ? t = s : s !== n && (t = s + 1);
            }
          }
        }
      } else ks(i2.charCodeAt(0)) && i2.charCodeAt(1) === 58 && (t = Z(i2.charCodeAt(2)) ? 3 : 2);
      return i2.slice(0, t);
    };
    ke = (i2) => Z(i2.charCodeAt(0)) || $(i2).length === 3;
    Ge = (i2, e) => {
      let t = ke(e) ? e : i2 + "/" + e, s = $(t);
      return s + C("/", t.slice(s.length)).slice(1);
    };
    Xt = (i2) => {
      let e = $(i2), t = D(i2.slice(e.length));
      return t === "." ? e : e + t;
    };
    We = (i2) => {
      let e = "";
      for (let t; t = $(i2); ) i2.charAt(0) === "/" && i2.slice(0, 4) !== "//?/" && (t = "/"), i2 = i2.slice(t.length), e += t;
      return [e, i2];
    };
    je = (i2) => new ReadableStream({ pull: async (e) => {
      let t = await i2.next();
      t.done ? e.close() : e.enqueue(t.value);
    }, cancel: async () => {
      await i2.return?.();
    } }, { highWaterMark: 0 });
    se = (i2) => {
      let e = i2.length - 1, t = -1;
      for (; e > -1 && i2.charAt(e) === "/"; ) t = e, e--;
      return t === -1 ? i2 : i2.slice(0, t);
    };
    Ss = new TextEncoder();
    Kt = (i2, e) => e ? se(e) + "/" + i2.replace(/^\.(\/|$)/, "") : i2;
    ne = class {
      path;
      type;
      mode;
      uid;
      gid;
      uname;
      gname;
      size;
      mtime;
      atime;
      ctime;
      linkpath;
      dev;
      ino;
      nlink;
      body;
      absolute;
      header;
      constructor(e, t) {
        if (e.type === "Unsupported") throw new Error("writing entry that should be ignored");
        if (typeof t == "string" && (t = Ss.encode(t)), this.path = e.path, this.type = e.type ?? "File", this.mode = e.mode, this.uid = e.uid, this.gid = e.gid, this.uname = e.uname, this.gname = e.gname, e.size === void 0 && t !== void 0 && !E(t) && !P(t)) throw new TypeError("a stream body needs the size option");
        this.size = e.size ?? (E(t) ? t.length : P(t) ? t.size : 0), this.mtime = e.mtime, this.atime = e.atime, this.ctime = e.ctime, this.linkpath = e.linkpath, this.dev = e.dev, this.ino = e.ino, this.nlink = e.nlink, this.body = t;
      }
      encode(e = {}, t = new Uint8Array(512)) {
        e = k(e);
        let s = Kt(this.path, e.prefix), n = this.type === "Link" && this.linkpath !== void 0 ? Kt(this.linkpath, e.prefix) : this.linkpath, { uid: r, gid: o, uname: a, gname: c, size: h, mtime: l, atime: d, ctime: p } = this;
        if (this.header = new R({ path: s, linkpath: n, mode: this.mode, uid: r, gid: o, size: h, mtime: l, type: this.type, uname: a, gname: c, atime: d, ctime: p }), !this.header.encode(t) || e.noPax) return [t];
        let { dev: f, ino: w, nlink: u } = this;
        return [new q({ atime: d, ctime: p, gid: o, gname: c, mtime: l, path: s, linkpath: n, size: h, uid: r, uname: a, dev: f, ino: w, nlink: u }).encode(), t];
      }
    };
    bs = 16 * 1024 * 1024;
    T = () => {
    };
    Se = (i2) => 512 * Math.ceil(i2 / 512);
    J = (i2) => i2.replaceAll("\\", "/");
    mt = (i2) => `${i2.dev}:${i2.ino}`;
    O = { bigint: true };
    wt = ({ dev: i2, ino: e }) => typeof e == "number" && !(Number.isSafeInteger(i2) && Number.isSafeInteger(e));
    Zt = (i2, e) => typeof i2 == typeof e ? i2 === e : Number(i2) === Number(e);
    Ye = (i2, e) => Zt(i2.dev, e.dev) && Zt(i2.ino, e.ino);
    vs = (i2) => typeof i2.size == "number" ? i2 : { isFile: () => i2.isFile(), isDirectory: () => i2.isDirectory(), isSymbolicLink: () => i2.isSymbolicLink(), dev: Number(i2.dev), ino: Number(i2.ino), nlink: Number(i2.nlink), mode: Number(i2.mode), uid: Number(i2.uid), gid: Number(i2.gid), size: Number(i2.size), mtime: i2.mtime, atime: i2.atime, ctime: i2.ctime };
    ii = (i2, e) => typeof i2.ino == "bigint" && typeof e.ino == "bigint" && !(i2.dev === e.dev && i2.ino === e.ino);
    yt = (i2, e) => Object.assign(new Error(i2), { path: e, syscall: "read", code: "EOF" });
    si = (i2, e) => yt(`encountered unexpected EOF: ${i2} has fewer than the ${e} bytes of its stat`, i2);
    ni = (i2, e) => yt(`did not encounter expected EOF: ${i2} has more than the ${e} bytes of its stat`, i2);
    ri = (i2) => i2.absolute ?? i2.path;
    Es = (i2) => Object.assign(new Error("writing more data than expected"), { path: ri(i2) });
    oi = (i2) => Symbol.asyncIterator in i2 || Symbol.iterator in i2;
    Rs = (i2) => typeof i2.encode == "function";
    F = class {
      path;
      absolute;
      up;
      linkpath;
      ready;
      constructor(e, t) {
        this.path = e, this.absolute = t;
      }
    };
    be = class {
      opt;
      fs;
      cwd;
      win32;
      big;
      maxReadSize;
      header;
      codec;
      codecOptions;
      ended = false;
      head;
      tail;
      wake;
      #e = /* @__PURE__ */ new Map();
      constructor(e, t) {
        e = this.opt = k(e), this.fs = e.fs, this.win32 = e.platform === "win32", (e.bigint ?? this.win32) && (this.big = O), this.maxReadSize = V("maxReadSize", e.maxReadSize, bs);
        let { prefix: s, noPax: n } = e;
        this.header = { prefix: s && this.win32 ? J(s) : s, noPax: n };
        let r = e.cwd && (this.win32 ? J(e.cwd) : e.cwd);
        if (r && !(this.win32 ? ke : de)(r)) throw new TypeError("cwd must be an absolute path");
        this.cwd = r && this.#t(r, "");
        let o = e, a = ["gzip", "brotli", "zstd", "compress"].filter((h) => o[h]);
        if (a.length > 1) throw new TypeError(`${a.join(", ")} are mutually exclusive`);
        let [c] = a;
        if (c) {
          let h = e.compress, [l, d] = h ? Array.isArray(h) ? h : [h] : [[...e.codecs ?? [], A].find((p) => p.name === c), o[c]];
          if (!l?.[t]) throw new TypeError(`no codec named ${l?.name ?? c} has a ${t} function`);
          this.codec = l, this.codecOptions = { ...typeof d == "object" ? d : void 0, ...l.name === "gzip" && e.portable ? { portable: true } : void 0 };
        }
      }
      #t(e, t) {
        return this.win32 ? Ge(e, t) : C(e, t);
      }
      resolve(e) {
        if (!this.cwd || !this.fs) throw new TypeError("a path needs the cwd and fs options");
        return this.#t(this.cwd, this.win32 ? J(e) : e);
      }
      add(e) {
        if (this.ended) throw new Error("write after end");
        if (typeof e != "string") this.push(e);
        else {
          let t = this.win32 ? J(e) : e;
          this.push(new F(t || "./", this.resolve(t)));
        }
        return this;
      }
      end() {
        return this.ended = true, this.wake?.(), this;
      }
      push(e) {
        let t = { item: e };
        this.tail ? this.tail.next = t : this.head = t, this.tail = t, this.wake?.();
      }
      shift() {
        this.head = this.head?.next, this.head || (this.tail = void 0);
      }
      needsExact(e) {
        return wt(e) && (e.isDirectory() ? !!this.opt.follow : e.isFile() && e.nlink > 1);
      }
      plan(e, t, s) {
        let { filter: n } = this.opt;
        if (!(n && !n(e.path, vs(t)))) {
          if (t.isDirectory()) {
            for (let r = e.up; r; r = r.up) if (r.key === mt(s)) {
              x(this.opt, "TAR_ENTRY_ERROR", "directory is its own ancestor", { path: e.path, absolute: e.absolute });
              return;
            }
            return "Directory";
          }
          if (t.isSymbolicLink()) return "SymbolicLink";
          if (!t.isFile()) {
            x(this.opt, "TAR_ENTRY_UNSUPPORTED", "unsupported file type", { path: e.path, absolute: e.absolute });
            return;
          }
          if (t.nlink > 1) {
            let r = mt(s), o = this.#e.get(r), a = this.cwd;
            if (o !== e.absolute && o?.startsWith(a.endsWith("/") ? a : a + "/")) return e.linkpath = L(a, o), "Link";
            this.#e.set(r, e.absolute);
          }
          return "File";
        }
      }
      children(e, t, s) {
        let n = e.path === "./" ? "" : e.path.replace(/\/*$/, "/"), r = e.absolute.endsWith("/") ? e.absolute : e.absolute + "/", o = this.opt.follow ? { key: mt(s), up: e.up } : void 0;
        return [...t].sort().map((a) => {
          let c = new F(n + a, r + a);
          return c.up = o, c;
        });
      }
      missing(e, t) {
        if (t?.code !== "ENOENT") throw t;
        x(this.opt, "TAR_ENTRY_ERROR", t, { path: e.path, absolute: e.absolute });
      }
      changed(e, t) {
        x(this.opt, "TAR_ENTRY_ERROR", t === "Directory" ? "directory changed between lstat and readdir" : "file changed between lstat and open", { path: e.path, absolute: e.absolute });
      }
      pathEntry(e, t, s, n, r) {
        let { processUid: o, processUname: a = "" } = this.opt, c = Number(t.uid), h = new ne({ path: e.path, type: s, mode: Number(t.mode), uid: c, gid: Number(t.gid), uname: c === o ? a : "", size: s === "File" ? Number(t.size) : 0, mtime: t.mtime, atime: t.atime, ctime: t.ctime, linkpath: n && this.win32 ? J(n) : n, dev: Number(t.dev), ino: Number(t.ino), nlink: Number(t.nlink) }, r);
        return h.absolute = e.absolute, this.#i(h, true);
      }
      addedEntry(e) {
        if (Rs(e)) return this.#i(e, false);
        let { filter: t } = this.opt;
        if (!(t && !t(e.path, e))) {
          if (e.type === "SparseFile") {
            x(this.opt, "TAR_ENTRY_UNSUPPORTED", "unsupported entry type", { entry: e });
            return;
          }
          return this.#i(new ne(e, e.body), false);
        }
      }
      #i(e, t) {
        let { opt: s, win32: n } = this, r = e.type === "Directory";
        n && !t && (e.path = J(e.path), e.linkpath && (e.linkpath = J(e.linkpath)));
        let [o, a] = s.preservePaths ? ["", e.path] : We(e.path);
        return e.path = a, t && (n && (e.path = qt(e.path)), e.path === "" && (e.path = "./")), o && x(s, "TAR_ENTRY_INFO", `stripping ${o} from absolute path`, { entry: e, path: o + e.path }), t && r && !e.path.endsWith("/") && (e.path += "/"), s.portable && (e.uid = e.gid = e.dev = e.ino = e.nlink = void 0, e.uname = e.gname = void 0, e.atime = e.ctime = void 0), e.mode !== void 0 && (e.mode = Yt(e.mode, r, !!s.portable)), e.mtime = s.noMtime || s.portable && r ? void 0 : s.mtime || e.mtime, e;
      }
    };
    Jt = async (i2, e, t, s, n, r) => {
      for (; t < e.length && s < n; ) {
        let { bytesRead: o } = await i2.read(e, t, e.length - t, s);
        if (o <= 0) throw si(r, n);
        if (o > n - s) throw ni(r, n);
        t += o, s += o;
      }
      return s;
    };
    Qt = (i2, e, t, s, n, r, o) => {
      for (; s < t.length && n < r; ) {
        let a = i2.readSync(e, t, s, t.length - s, n);
        if (a <= 0) throw si(o, r);
        if (a > r - n) throw ni(o, r);
        s += a, n += a;
      }
      return n;
    };
    ai = (i2, e, t) => {
      if (t.length > e) throw Es(i2);
      return e - t.length;
    };
    ci = (i2, e) => {
      if (e) throw yt("encountered unexpected EOF", ri(i2));
      return new Uint8Array(Se(i2.size) - i2.size);
    };
    ve = class extends be {
      jobs;
      #e;
      #t = Promise.resolve();
      constructor(e = {}) {
        super(e, "compress"), this.jobs = V("jobs", this.opt.jobs, 4);
      }
      async next() {
        let e = await (this.#e ??= this.#i()).next();
        return e.done ? { value: void 0, done: true } : e;
      }
      async return() {
        return this.end(), await this.#e?.return(), { value: void 0, done: true };
      }
      [Symbol.asyncIterator]() {
        return this;
      }
      #i() {
        let { codec: e } = this;
        return e?.compress ? this.#s(e.compress(this.codecOptions)) : this.#r();
      }
      async *#s(e) {
        let t = this.#r(), s, n = je({ next: () => t.next().catch((r) => {
          throw s = { er: r }, n.cancel().catch(T), r;
        }) }).pipeThrough(e).getReader();
        try {
          for (; ; ) {
            let r = await n.read();
            if (s) throw s.er;
            if (r.done) break;
            yield r.value;
          }
        } finally {
          await n.cancel().catch(T), await t.return();
        }
      }
      async *#r() {
        try {
          for (; ; ) {
            let e = this.head;
            if (!e) {
              if (this.ended) break;
              await new Promise((s) => this.wake = s);
              continue;
            }
            this.#n();
            let { item: t } = e;
            if (t instanceof F) yield* this.#c(t);
            else if (!oi(t)) yield* this.#d(t);
            else for await (let s of t) yield* this.#d(s);
            this.shift();
          }
          yield new Uint8Array(1024);
        } finally {
          for (let e = this.head; e; e = e.next) {
            let { item: t } = e;
            if (!(t instanceof F) || !t.ready) break;
            await (await t.ready.catch(T))?.handle?.close().catch(T);
          }
        }
      }
      #n() {
        let e = this.fs, t = this.head;
        for (let s = 0; t && s < this.jobs; s++, t = t.next) {
          let n = t.item;
          if (!(n instanceof F)) break;
          if (n.ready) continue;
          let r = this.#a(e, n.absolute);
          r.catch(T);
          let o = this.#t.then(() => r).then(([a, c]) => {
            let h = this.plan(n, a, c);
            return h && { load: this.#o(e, n, a, c, h) };
          }, (a) => this.missing(n, a));
          this.#t = o.catch(T), n.ready = o.then((a) => a?.load), n.ready.catch(T);
        }
      }
      async #a(e, t) {
        let { follow: s } = this.opt, { big: n } = this, r = await (s ? e.stat(t, n) : e.lstat(t, n)), o = this.needsExact(r) ? await (s ? e.stat(t, O) : e.lstat(t, O)) : r;
        return [r, o];
      }
      async #o(e, t, s, n, r) {
        let { absolute: o } = t, { follow: a, noDirRecurse: c } = this.opt, h = { stat: s, id: n, type: r };
        if (r === "SymbolicLink") h.linkpath = await e.readlink(o);
        else if (r === "Directory" && !c) {
          if (h.names = await e.readdir(o), !a) {
            let l = await e.lstat(o, this.big);
            h.changed = !l.isDirectory() || !Ye(s, l);
          }
        } else if (r === "File" && s.size) {
          let l = await e.open(o, "r");
          try {
            let d = Number(s.size), p = Se(d);
            !a && (!Ye(s, await l.stat(this.big)) || wt(s) && ii(await l.stat(O), n === s ? await e.lstat(o, O) : n)) ? h.changed = true : p > this.maxReadSize ? h.handle = l : (h.buf = new Uint8Array(512 + p), await Jt(l, h.buf, 512, 0, d, o));
          } catch (d) {
            throw await l.close().catch(T), d;
          }
          h.handle || await l.close();
        }
        return h;
      }
      async *#c(e) {
        let t = await e.ready;
        if (!t) return;
        let { stat: s, id: n, type: r, names: o, buf: a, handle: c } = t;
        if (t.changed) return this.changed(e, r);
        let h = Number(s.size), l = false;
        try {
          let d = a ? a.subarray(512, 512 + h) : c && this.#l(c, h, e.absolute), p = this.pathEntry(e, s, r, t.linkpath ?? e.linkpath, d);
          if (o) for (let w of this.children(e, o, n)) this.push(w);
          await this.opt.onWriteEntry?.(p);
          let f = a && p.body === d && p.size === h;
          yield* p.encode(this.header, f ? a : void 0), f || (yield* ei(p)), l = true;
        } finally {
          if (c) {
            t.handle = void 0;
            let d = c.close();
            await (l ? d : d.catch(T));
          }
        }
      }
      async *#l(e, t, s) {
        let n = Se(t);
        for (let r = 0; r < t; ) {
          let o = new Uint8Array(Math.min(n - r, this.maxReadSize)), a = await Jt(e, o, 0, r, t, s);
          yield o.subarray(0, a - r), r = a;
        }
      }
      async *#d(e) {
        let t = this.addedEntry(e);
        t && (await this.opt.onWriteEntry?.(t), yield* t.encode(this.header), yield* ei(t));
      }
    };
    Ee = class extends be {
      #e;
      constructor(e = {}) {
        super(e, "compressSync");
      }
      next() {
        let e = (this.#e ??= this.#t()).next();
        return e.done ? { value: void 0, done: true } : e;
      }
      return() {
        return this.ended = true, this.#e?.return(), { value: void 0, done: true };
      }
      [Symbol.iterator]() {
        return this;
      }
      *#t() {
        let { codec: e } = this;
        if (!e?.compressSync) return yield* this.#i();
        yield e.compressSync(z([...this.#i()]), this.codecOptions);
      }
      *#i() {
        for (let e; e = this.head; this.shift()) {
          let { item: t } = e;
          if (t instanceof F) {
            let s = [t];
            for (let n of s) yield* this.#s(n, s);
          } else if (!oi(t)) yield* this.#n(t);
          else for (let s of t) yield* this.#n(s);
        }
        this.ended = true, yield new Uint8Array(1024);
      }
      *#s(e, t) {
        let s = this.fs, { absolute: n } = e, { follow: r, noDirRecurse: o } = this.opt, { big: a } = this, c;
        try {
          c = r ? s.statSync(n, a) : s.lstatSync(n, a);
        } catch (m) {
          return this.missing(e, m);
        }
        let h = this.needsExact(c) ? r ? s.statSync(n, O) : s.lstatSync(n, O) : c, l = this.plan(e, c, h);
        if (!l) return;
        let { linkpath: d } = e, p, f, w, u = false;
        try {
          if (l === "SymbolicLink") d = s.readlinkSync(n);
          else if (l === "Directory" && !o) {
            let ie = s.readdirSync(n);
            if (!r) {
              let le = s.lstatSync(n, a);
              if (!le.isDirectory() || !Ye(c, le)) return this.changed(e, l);
            }
            t.push(...this.children(e, ie, h));
          } else if (l === "File" && c.size) {
            let ie = Number(c.size), le = Se(ie);
            if (w = s.openSync(n, "r"), !r && (!Ye(c, s.fstatSync(w, a)) || wt(c) && ii(s.fstatSync(w, O), h === c ? s.lstatSync(n, O) : h))) return this.changed(e, l);
            le > this.maxReadSize ? f = this.#r(s, w, ie, n) : (p = new Uint8Array(512 + le), Qt(s, w, p, 512, 0, ie, n), f = p.subarray(512, 512 + ie));
          }
          let m = this.pathEntry(e, c, l, d, f);
          this.opt.onWriteEntry?.(m);
          let v = p && m.body === f && m.size === Number(c.size);
          yield* m.encode(this.header, v ? p : void 0), v || (yield* ti(m)), u = true;
        } finally {
          if (w !== void 0 && !u) try {
            s.closeSync(w);
          } catch {
          }
        }
        w !== void 0 && s.closeSync(w);
      }
      *#r(e, t, s, n) {
        let r = Se(s);
        for (let o = 0; o < s; ) {
          let a = new Uint8Array(Math.min(r - o, this.maxReadSize)), c = Qt(e, t, a, 0, o, s, n);
          yield a.subarray(0, c - o), o = c;
        }
      }
      *#n(e) {
        let t = this.addedEntry(e);
        t && (this.opt.onWriteEntry?.(t), yield* t.encode(this.header), yield* ti(t));
      }
    };
    Re = 64 * 1024;
    qe = 4 * Re;
    Ns = () => {
    };
    gt = (i2, e) => {
      if (!e?.length) throw new TypeError("no paths specified to add to archive");
      if (i2.file && !i2.fs) throw new TypeError("the file option needs the fs option");
    };
    hi = async (i2, e, t, s) => {
      for (let n = 0; n < t; ) n += (await i2.write(e, n, t - n, s + n)).bytesWritten;
    };
    xt = async (i2, e, t) => {
      let s = new Uint8Array(qe), n = 0, r = async () => {
        await hi(i2, s, n, t), t += n, n = 0;
      };
      for await (let o of e) (n + o.length > qe || o.length >= Re) && await r(), o.length >= Re ? (await hi(i2, o, o.length, t), t += o.length) : (s.set(o, n), n += o.length);
      await r();
    };
    kt = (i2, e, t, s) => {
      let n = new Uint8Array(qe), r = 0, o = (a, c) => {
        for (let h = 0; h < c; ) h += i2.writeSync(e, a, h, c - h, s + h);
        s += c;
      };
      for (let a of t) (r + a.length > qe || a.length >= Re) && (o(n, r), r = 0), a.length >= Re ? o(a, a.length) : (n.set(a, r), r += a.length);
      o(n, r);
    };
    zs = async (i2, e, t, s) => {
      let n = await e.open(t, "w", s), r = false;
      try {
        await xt(n, i2, 0), r = true;
      } finally {
        let o = n.close();
        await (r ? o : o.catch(Ns));
      }
    };
    Ve = (i2, e) => {
      let { fs: t, strict: s, onwarn: n, codecs: r, platform: o } = i2, a = new ve(i2);
      for (let c of e) if (typeof c != "string" || c.charAt(0) !== "@") a.add(c);
      else {
        let h = a.resolve(c.slice(1));
        a.add(new S(B(t, h, i2.maxReadSize), { strict: s, onwarn: n, codecs: r, platform: o, file: h }));
      }
      return a.end();
    };
    St = (i2, e) => {
      let { strict: t, onwarn: s, codecs: n, platform: r } = i2, o = new Ee(i2);
      for (let a of e) if (typeof a != "string" || a.charAt(0) !== "@") o.add(a);
      else {
        let c = o.resolve(a.slice(1));
        o.add(new b(H(i2.fs, c, i2.maxReadSize), { strict: t, onwarn: s, codecs: n, platform: r, file: c }));
      }
      return o;
    };
    Ke = (i2) => i2.length > 2 && i2.startsWith("./") && i2.charAt(2) !== "/" ? i2.slice(2) : i2;
    Q = (i2, e) => {
      let t = (a) => Ke(se(a)), s = new Set(i2.map(t)), n = new Set(s), r = 0;
      for (let a of s) r = Math.max(r, a.length);
      let o = (a) => {
        let c = t(a), h = c.charAt(0) === "/" ? "/" : ".", l = false;
        for (let d = c.length; d > 0; d = c.lastIndexOf("/", d - 1)) {
          if (d > r) continue;
          let p = c.slice(0, d);
          if (!(p === h || !s.has(p)) && (l = true, n.delete(p), !n.size)) break;
        }
        return l;
      };
      return [(a, c) => {
        let h = !e || e(a, c);
        return o(a) && h;
      }, (a) => {
        for (let c of n) x(a, "TAR_ENTRY_ERROR", `${c}: not found in archive`, { path: c });
      }];
    };
    li = () => new TypeError("list needs input, or file and fs");
    Ze = async (i2, e) => {
      let t = y(i2), { input: s, file: n, fs: r, onEntry: o } = t, a = s ?? (n && r ? B(r, n, t.maxReadSize) : void 0);
      if (!a) throw li();
      let [c, h] = e?.length ? Q(e, t.filter) : [];
      c && (t.filter = c);
      let l = new S(a, t);
      try {
        for (; ; ) {
          let d = l.poll();
          if (d === null) break;
          d === void 0 ? await l.fill() : o && await o(d);
        }
      } finally {
        await l.return();
      }
      h?.(t);
    };
    di = (i2, e) => {
      let t = y(i2), { input: s, file: n, fs: r, onEntry: o } = t, a = s ?? (n && r ? H(r, n, t.maxReadSize) : void 0);
      if (!a) throw li();
      let [c, h] = e?.length ? Q(e, t.filter) : [];
      c && (t.filter = c);
      let l = new b(a, t);
      for (let d of l) o?.(d);
      h?.(t);
    };
    Os = () => {
    };
    pi = (i2, e) => {
      if (!i2.file) throw new TypeError("file is required");
      if (!i2.fs) throw new TypeError("the file option needs the fs option");
      let t = [...i2.codecs ?? [], A];
      if (e?.length) return [t, ...Q(e, i2.filter)];
      if (i2.filter) return [t, i2.filter];
      throw new TypeError("no paths specified to delete");
    };
    fi = (i2) => i2 + "." + Array.from(crypto.getRandomValues(new Uint8Array(16)), (e) => e.toString(16).padStart(2, "0")).join("") + ".tmp";
    bt = async (i2, e) => {
      let t = y(i2), [s, n, r] = pi(t, e), { fs: o, file: a, filter: c, maxReadSize: h, ...l } = t, d = new Uint8Array(ge(s)), p = 0, f = await o.open(a, "r");
      try {
        for (let m = 1; m > 0 && p < d.length; p += m) m = (await f.read(d, p, d.length - p, p)).bytesRead;
      } finally {
        await f.close();
      }
      let w = (await o.stat(a)).mode & 511, u = fi(a);
      await (await o.open(u, "wx", (w || 438) | 128)).close();
      try {
        await re({ ...l, fs: o, file: u, mode: w, compress: xe(s, d.subarray(0, p), a), preservePaths: true, filter: (m, v) => !n(m, v) }, [new S(B(o, a, h), { ...l, file: a })]), await o.chmod?.(u, w), r?.(t), await o.rename(u, a);
      } catch (m) {
        throw await o.unlink(u).catch(Os), m;
      }
    };
    ui = (i2, e) => {
      let t = y(i2), [s, n, r] = pi(t, e), { fs: o, file: a, filter: c, maxReadSize: h, ...l } = t, d = new Uint8Array(ge(s)), p = 0, f = o.openSync(a, "r");
      try {
        for (let m = 1; m > 0 && p < d.length; p += m) m = o.readSync(f, d, p, d.length - p, p);
      } finally {
        o.closeSync(f);
      }
      let w = o.statSync(a).mode & 511, u = fi(a);
      o.closeSync(o.openSync(u, "wx", (w || 438) | 128));
      try {
        Xe({ ...l, fs: o, file: u, mode: w, compress: xe(s, d.subarray(0, p), a), preservePaths: true, filter: (m, v) => !n(m, v) }, [new b(H(o, a, h), { ...l, file: a })]), o.chmodSync?.(u, w), r?.(t), o.renameSync(u, a);
      } catch (m) {
        try {
          o.unlinkSync(u);
        } catch {
        }
        throw m;
      }
    };
    oe = class extends Error {
      path;
      code;
      syscall = "chdir";
      constructor(e, t) {
        super(`${t}: Cannot cd into '${e}'`), this.path = e, this.code = t;
      }
      get name() {
        return "CwdError";
      }
    };
    G = class extends Error {
      path;
      symlink;
      syscall = "symlink";
      code = "TAR_SYMLINK_ERROR";
      constructor(e, t) {
        super("TAR_SYMLINK_ERROR: Cannot extract through symbolic link"), this.symlink = e, this.path = t;
      }
      get name() {
        return "SymlinkError";
      }
    };
    mi = (i2) => {
      let e = i2.mode | 448, { uid: t, gid: s } = i2;
      return { mode: e, needChmod: (e & i2.umask) !== 0, owner: typeof t == "number" && typeof s == "number" && (t !== i2.processUid || s !== i2.processGid) ? { uid: t, gid: s } : void 0 };
    };
    wi = (i2, e) => i2.endsWith("/") ? i2 + e : i2 + "/" + e;
    yi = (i2, e) => {
      let t = i2.replaceAll("\\", "/"), s = [e];
      for (let n = e.length; !t.endsWith(e.slice(0, n)); ) {
        if (n = e.lastIndexOf("/", n - 1), n <= 0) return [e];
        s.push(e.slice(0, n));
      }
      return s;
    };
    gi = async (i2, e, t) => {
      let { mode: s, needChmod: n, owner: r } = mi(t), { cwd: o } = t, a = [];
      if (e === o) {
        let c = "ENOTDIR";
        if (!await i2.stat(e).then((l) => l.isDirectory(), (l) => (c = l?.code || c, false))) throw new oe(e, c);
      } else if (t.preserve) {
        let c = await i2.mkdir(e, { mode: s, recursive: true });
        c && (a = yi(c, e));
      } else {
        let c = L(o, e).split("/"), h = o;
        for (let l = 0; l < c.length; l++) if (h = wi(h, c[l]), !(await i2.lstat(h).catch(() => {
        }))?.isDirectory()) {
          try {
            await i2.mkdir(h, { mode: s });
          } catch (p) {
            let f = await i2.lstat(h).catch((w) => {
              if (!t.unlink) throw w;
            });
            if (f?.isDirectory()) continue;
            if (f && !t.unlink) throw f.isSymbolicLink() ? new G(h, h + "/" + c.slice(l + 1).join("/")) : p;
            try {
              f && await i2.unlink(h).catch((w) => {
                if (w?.code !== "ENOENT") throw w;
              }), await i2.mkdir(h, { mode: s });
            } catch (w) {
              if ((await i2.lstat(h).catch(() => {
              }))?.isDirectory()) continue;
              throw w;
            }
          }
          a.push(h);
        }
      }
      if (r) for (let c of a) await i2.lchown(c, r.uid, r.gid);
      n && await i2.chmod(e, s);
    };
    xi = (i2, e, t) => {
      let { mode: s, needChmod: n, owner: r } = mi(t), { cwd: o } = t, a = [];
      if (e === o) {
        let c = "ENOTDIR", h = false;
        try {
          h = i2.statSync(e).isDirectory();
        } catch (l) {
          c = l?.code || c;
        }
        if (!h) throw new oe(e, c);
      } else if (t.preserve) {
        let c = i2.mkdirSync(e, { mode: s, recursive: true });
        c && (a = yi(c, e));
      } else {
        let c = L(o, e).split("/"), h = o;
        for (let l = 0; l < c.length; l++) {
          h = wi(h, c[l]);
          let d;
          try {
            d = i2.lstatSync(h);
          } catch {
          }
          if (!d?.isDirectory()) {
            try {
              i2.mkdirSync(h, { mode: s });
            } catch (p) {
              let f = i2.lstatSync(h);
              if (f.isDirectory()) continue;
              if (!t.unlink) throw f.isSymbolicLink() ? new G(h, h + "/" + c.slice(l + 1).join("/")) : p;
              i2.unlinkSync(h), i2.mkdirSync(h, { mode: s });
            }
            a.push(h);
          }
        }
      }
      if (r) for (let c of a) i2.lchownSync(c, r.uid, r.gid);
      n && i2.chmodSync(e, s);
    };
    vt = /* @__PURE__ */ Object.create(null);
    ki = 1e4;
    ae = /* @__PURE__ */ new Set();
    Fs = 256;
    Si = (i2) => {
      if (i2.length > Fs) return i2.normalize("NFD").toLocaleLowerCase("en").toLocaleUpperCase("en");
      ae.has(i2) ? ae.delete(i2) : vt[i2] = i2.normalize("NFD").toLocaleLowerCase("en").toLocaleUpperCase("en"), ae.add(i2);
      let e = vt[i2], t = ae.size - ki;
      if (t > ki / 10) {
        for (let s of ae) if (ae.delete(s), delete vt[s], --t <= 0) break;
      }
      return e;
    };
    Ae = class {
      #e = { queue: [], name: "" };
      #t = /* @__PURE__ */ new Map();
      #i = /* @__PURE__ */ new Set();
      #s;
      constructor(e = false) {
        this.#s = e;
      }
      reserve(e, t) {
        return new Promise((s, n) => {
          let r = () => {
            t().then(() => {
              this.#a(r), s();
            }, (o) => {
              this.#a(r), n(o);
            });
          };
          this.#r(e, r);
        });
      }
      #r(e, t) {
        let s = this.#e, n = /* @__PURE__ */ new Set(), r = /* @__PURE__ */ new Set();
        for (let o of this.#s ? ["win32 parallelization disabled"] : e) {
          let a = this.#s ? o : se(Ue(Si(o))), c = s;
          for (let h of a === "." ? [] : a.split("/")) {
            r.add(c);
            let l = c.kids ??= /* @__PURE__ */ new Map(), d = l.get(h);
            d || l.set(h, d = { queue: [], name: h, up: c }), c = d;
          }
          n.add(c);
        }
        for (let o of n) r.delete(o);
        this.#t.set(t, { dirs: r, paths: n });
        for (let o of n) o.queue.push(t);
        for (let { queue: o } of r) {
          let a = o[o.length - 1];
          a instanceof Set ? a.add(t) : o.push(/* @__PURE__ */ new Set([t]));
        }
        this.#n(t);
      }
      #n(e) {
        let { paths: t, dirs: s } = this.#t.get(e);
        for (let n of t) if (n.queue[0] !== e) return;
        for (let { queue: n } of s) {
          let r = n[0];
          if (!(r instanceof Set) || !r.has(e)) return;
        }
        this.#i.add(e), e();
      }
      #a(e) {
        let { paths: t, dirs: s } = this.#t.get(e), n = /* @__PURE__ */ new Set();
        for (let { queue: r } of t) {
          r.shift();
          let o = r[0];
          if (typeof o == "function") n.add(o);
          else if (o) for (let a of o) n.add(a);
        }
        for (let { queue: r } of s) {
          let o = r[0];
          o.size > 1 ? o.delete(e) : (r.shift(), r.length && n.add(r[0]));
        }
        for (let r of t) for (; r.up && !r.queue.length && !r.kids?.size; ) r.up.kids?.delete(r.name), r = r.up;
        this.#i.delete(e), this.#t.delete(e);
        for (let r of n) this.#n(r);
      }
    };
    bi = (i2, e) => {
      if (!i2) return () => "w";
      let { O_CREAT: t, O_TRUNC: s, O_WRONLY: n, O_NOFOLLOW: r, UV_FS_O_FILEMAP: o } = i2, a = s | t | n;
      if (!e) {
        let h = typeof r == "number" ? r | a : "w";
        return () => h;
      }
      if (!o) return () => "w";
      let c = o | a;
      return (h) => h < 524288 ? c : "w";
    };
    Ps = 1024;
    vi = 32768;
    Us = 16;
    Je = /* @__PURE__ */ new Set(["File", "OldFile", "ContiguousFile"]);
    ce = /* @__PURE__ */ new Set(["Directory", "GNUDumpDir"]);
    Cs = /* @__PURE__ */ new Set(["Link", "SymbolicLink"]);
    Ei = (i2, e, t) => i2 !== void 0 ? i2 : e !== void 0 && e === e >>> 0 ? e : t;
    Te = class {
      opt;
      cwd;
      win32;
      strip;
      maxDepth;
      preservePaths;
      unlink;
      keep;
      newer;
      noMtime;
      chmod;
      uid;
      gid;
      preserveOwner;
      forceChown;
      processUid;
      processGid;
      processUmask;
      umask;
      dmode;
      fmode;
      writeFlag;
      resolve;
      dirname;
      fatal;
      constructor(e) {
        let t = this.opt = k(e), s = this.win32 = t.platform === "win32";
        if (this.resolve = s ? Ge : C, this.dirname = s ? Xt : D, typeof t.cwd != "string") throw new TypeError("cwd is required");
        let n = s ? t.cwd.replaceAll("\\", "/") : t.cwd;
        if (!(s ? ke : de)(n)) throw new TypeError("cwd must be an absolute path");
        if (this.cwd = this.resolve(n, ""), typeof t.uid == "number" || typeof t.gid == "number") {
          if (typeof t.uid != "number" || typeof t.gid != "number") throw new TypeError("cannot set owner without number uid and gid");
          if (t.uid !== t.uid >>> 0 || t.gid !== t.gid >>> 0) throw new TypeError("uid and gid must be unsigned 32-bit integers");
          if (t.preserveOwner) throw new TypeError("cannot preserve owner in archive and also set owner explicitly");
          this.uid = t.uid, this.gid = t.gid;
        }
        this.processUid = t.processUid, this.processGid = t.processGid, this.preserveOwner = t.preserveOwner === void 0 && typeof t.uid != "number" ? t.processUid === 0 : !!t.preserveOwner, this.forceChown = t.forceChown === true, this.maxDepth = typeof t.maxDepth == "number" ? t.maxDepth : Ps, this.strip = Number(t.strip) || 0, this.preservePaths = !!t.preservePaths, this.unlink = !!t.unlink, this.keep = !!t.keep, this.newer = !!t.newer, this.noMtime = !!t.noMtime, this.chmod = !!t.chmod, this.processUmask = this.chmod ? typeof t.processUmask == "number" ? t.processUmask : 18 : 0, this.umask = typeof t.umask == "number" ? t.umask : this.processUmask, this.dmode = t.dmode || 511 & ~this.umask, this.fmode = t.fmode || 438 & ~this.umask, this.writeFlag = bi(t.fs.constants, s);
      }
      warn(e, t, s = {}) {
        (e === "TAR_BAD_ARCHIVE" || e === "TAR_ABORT") && (s.recoverable = false), s.cwd = this.cwd, x(this.opt, e, t, s);
      }
      readerOptions() {
        return k(this.opt, { strict: false, onwarn: (e, t, s) => this.warn(e, t, s) });
      }
      entryError(e, t) {
        if (this.fatal?.error === e || e?.name === "CwdError") throw e;
        this.warn("TAR_ENTRY_ERROR", e, { entry: t });
      }
      fail(e) {
        return this.fatal ??= { error: e }, e;
      }
      #e(e, t) {
        let s = e[t];
        if (!s || this.preservePaths) return true;
        let [n, r] = We(s), o = r.replaceAll("\\", "/").split("/");
        if (o.includes("..")) {
          if (t === "path" || e.type === "Link") return this.warn("TAR_ENTRY_ERROR", `${t} contains '..'`, { entry: e, [t]: s }), false;
          let a = (l) => {
            let d = l.findIndex((p) => p !== ".." && p !== "." && p !== "");
            return d !== -1 && l.includes("..", d);
          };
          if (a(o) || a(r.split("/"))) return this.warn("TAR_ENTRY_ERROR", `${t} contains '..' after a path portion`, { entry: e, [t]: s }), false;
          let c = D(W(e.path)), h = W(Ue(c, o.join("/")));
          if (h.startsWith("../") || h === "..") return this.warn("TAR_ENTRY_ERROR", `${t} escapes extraction directory`, { entry: e, [t]: s }), false;
        }
        return n && (e[t] = r, this.warn("TAR_ENTRY_INFO", `stripping ${n} from absolute ${t}`, { entry: e, [t]: s })), true;
      }
      check(e) {
        let t = e.path, s = t.split("/");
        if (this.strip) {
          if (s.length < this.strip) return false;
          if (e.type === "Link") {
            let c = String(e.linkpath).split("/");
            if (c.length < this.strip) return false;
            e.linkpath = c.slice(this.strip).join("/");
          }
          if (s.splice(0, this.strip), s.every((c) => c === "")) return false;
          e.path = s.join("/");
        }
        let { maxDepth: n } = this;
        if (isFinite(n) && s.length > n) return this.warn("TAR_ENTRY_ERROR", "path excessively deep", { entry: e, path: t, depth: s.length, maxDepth: n }), false;
        let { linkpath: r } = e;
        if (r && isFinite(n) && r.split("/").length > n) return this.warn("TAR_ENTRY_ERROR", "linkpath excessively deep", { entry: e, path: t, linkpath: r, maxDepth: n }), false;
        for (let c of ["path", "linkpath"]) {
          let { length: h } = e[c] ?? "";
          if (h > vi) return this.warn("TAR_ENTRY_ERROR", `${c} excessively long`, { entry: e, path: t, length: h, maxLength: vi }), false;
        }
        if (!this.#e(e, "path") || !this.#e(e, "linkpath")) return false;
        let { cwd: o } = this, a = this.resolve(o, e.path);
        if (!this.preservePaths && a !== o && !a.startsWith(o.endsWith("/") ? o : o + "/")) return this.warn("TAR_ENTRY_ERROR", "path escaped extraction target", { entry: e, path: e.path, resolvedPath: a, cwd: o }), false;
        if (a === o && !ce.has(e.type)) return false;
        if (this.win32) {
          let c = $(a);
          a = c + ut(a.slice(c.length));
          let h = $(e.path);
          e.path = h + ut(e.path.slice(h.length));
        }
        if (e.absolute = a, typeof e.mode == "number" && (e.mode &= 511), ce.has(e.type)) e.mode && (e.mode |= 448);
        else if (!Je.has(e.type) && !Cs.has(e.type)) return e.unsupported = true, this.warn("TAR_ENTRY_UNSUPPORTED", `unsupported entry type: ${e.type}`, { entry: e }), false;
        return true;
      }
      reservedPaths(e) {
        let { path: t, linkpath: s } = e, { cwd: n } = this, r = this.resolve(n, t);
        return s ? [r, this.resolve(e.type === "SymbolicLink" ? this.dirname(r) : n, s)] : [r];
      }
      mkdirOptions(e) {
        return { uid: this.uid, gid: this.gid, processUid: this.processUid, processGid: this.processGid, umask: this.processUmask, preserve: this.preservePaths, unlink: this.unlink, cwd: this.cwd, mode: e };
      }
      owner(e) {
        let t = this.forceChown || this.preserveOwner && (typeof e.uid == "number" && e.uid !== this.processUid || typeof e.gid == "number" && e.gid !== this.processGid) || typeof this.uid == "number" && this.uid !== this.processUid || typeof this.gid == "number" && this.gid !== this.processGid, s = Ei(this.uid, e.uid, this.processUid), n = Ei(this.gid, e.gid, this.processGid);
        return t && typeof s == "number" && typeof n == "number" ? { uid: s, gid: n } : void 0;
      }
      times(e) {
        return e.mtime && !this.noMtime ? { atime: e.atime || /* @__PURE__ */ new Date(), mtime: e.mtime } : void 0;
      }
      skip(e, t) {
        return this.keep || this.newer && t.mtime > (e.mtime ?? t.mtime);
      }
      isReusable(e, t) {
        return e.type === "File" && !this.unlink && t.isFile() && t.nlink <= 1 && !this.win32;
      }
      linkParts(e, t) {
        let s = String(e.linkpath);
        return e.type === "Link" ? s.split("/") : L(this.cwd, this.resolve(this.dirname(t), s)).split("/");
      }
      parentParts(e) {
        let { cwd: t } = this, s = e === t ? t : this.dirname(e);
        return s === t ? [] : L(t, s).split("/");
      }
      symlinkError(e, t) {
        return new G(e, this.resolve(this.cwd, t.join("/")));
      }
    };
    Ri = (i2) => i2 + ".DELETE." + Array.from(crypto.getRandomValues(new Uint8Array(16)), (e) => e.toString(16).padStart(2, "0")).join("");
    Ne = class extends Te {
      #e;
      #t;
      #i;
      #s = 0;
      #r;
      #n = false;
      #a;
      constructor(e) {
        super(e), this.#e = this.opt.fs, this.#t = new Ae(this.win32), this.#i = V("jobs", this.opt.jobs, Us);
      }
      async extract(e) {
        let t = new S(e, this.readerOptions()), { onEntry: s } = this.opt, n = !!this.opt.transform;
        try {
          for (; !this.fatal; ) {
            let r = t.poll();
            if (r === null) break;
            if (r === void 0) {
              await t.fill();
              continue;
            }
            if (s && await s(r), r.bodyUsed || !this.check(r)) continue;
            let o = [], a = !n;
            if (a && Je.has(r.type)) for (; ; ) {
              let h = t.readBody(r);
              if (h === null) break;
              if (h === void 0) {
                a = false;
                break;
              }
              o.push(h);
            }
            let c = this.#c(r, o, a ? void 0 : t);
            for (a || await c; this.#s >= this.#i; ) await this.#o();
          }
        } catch (r) {
          this.fail(r);
        }
        for (await t.return().catch((r) => this.fail(r)); this.#s > 0; ) await this.#o();
        if (this.fatal) {
          let { error: r } = this.fatal;
          throw r && typeof r == "object" && "tarCode" in r && Object.assign(r, { cwd: this.cwd }), r;
        }
      }
      #o() {
        return new Promise((e) => {
          this.#r = e;
        });
      }
      #c(e, t, s) {
        return this.#s++, this.#t.reserve(this.reservedPaths(e), async () => {
          try {
            this.fatal || await this.#y(e, t, s);
          } catch (n) {
            try {
              this.entryError(n, e);
            } catch (r) {
              this.fail(r);
            }
          }
          this.#s--, this.#r?.();
        });
      }
      #l(e, t) {
        return gi(this.#e, e, this.mkdirOptions(t));
      }
      #d() {
        return this.#a ??= this.#l(this.cwd, this.dmode).then(() => {
          this.#n = true;
        }, (e) => {
          throw this.#a = void 0, e;
        });
      }
      async #y(e, t, s) {
        let n = this.#e, r = e.absolute, { cwd: o } = this;
        if (this.#n || await this.#d(), r !== o) {
          let c = this.dirname(r);
          c !== o && await this.#l(c, this.dmode);
        }
        let a = await n.lstat(r).catch(() => {
        });
        if (!(a && this.skip(e, a))) {
          if (a && !this.isReusable(e, a) && (a.isDirectory() && ce.has(e.type) ? this.chmod && e.mode && (a.mode & 4095) !== e.mode && await n.chmod(r, e.mode) : r !== o && (a.isDirectory() ? await n.rmdir(r) : await this.#x(r))), Je.has(e.type)) return this.#u(e, r, t, s);
          if (ce.has(e.type)) await this.#p(e, r);
          else {
            await this.#f(this.linkParts(e, r));
            let c = String(e.linkpath);
            e.type === "Link" ? await n.link(this.resolve(o, c), r) : await n.symlink(c, r);
          }
          await this.#f(this.parentParts(r));
        }
      }
      async #x(e) {
        let t = this.#e;
        if (!this.win32) return t.unlink(e);
        let s = Ri(e);
        await t.rename(e, s), await t.unlink(s);
      }
      async #f(e) {
        if (this.preservePaths) return;
        let t = this.cwd;
        for (let s of e) {
          t = this.resolve(t, s);
          let n = await this.#e.lstat(t).catch(() => {
          });
          if (!n) return;
          if (n.isSymbolicLink()) throw this.symlinkError(t, e);
        }
      }
      async #p(e, t) {
        let s = this.#e;
        await this.#l(t, e.mode ?? this.dmode);
        let n = this.times(e);
        n && await s.lutimes(t, n.atime, n.mtime).catch(() => {
        });
        let r = this.owner(e);
        r && await s.lchown(t, r.uid, r.gid).catch(() => {
        });
      }
      async #u(e, t, s, n) {
        let r = this.#e, o = await r.open(t, this.writeFlag(e.size), e.mode ?? this.fmode);
        try {
          if (await this.#f(this.parentParts(t)), n) await this.#w(e, s, n, o);
          else for (let h of s) await o.write(h);
          let a = this.times(e);
          if (a) {
            let { atime: h, mtime: l } = a;
            await o.utimes(h, l).catch(async (d) => {
              await r.utimes(t, h, l).catch(() => {
                throw d;
              });
            });
          }
          let c = this.owner(e);
          if (c) {
            let { uid: h, gid: l } = c;
            await o.chown(h, l).catch(async (d) => {
              await r.chown(t, h, l).catch(() => {
                throw d;
              });
            });
          }
        } catch (a) {
          throw await o.close().catch(() => {
          }), a;
        }
        await o.close();
      }
      async #w(e, t, s, n) {
        let r = 0, o = async () => {
          if (r < t.length) return t[r++];
          try {
            for (; ; ) {
              let f = s.readBody(e);
              if (f !== void 0) return f;
              await s.fill();
            }
          } catch (f) {
            throw this.fail(f);
          }
        }, a = this.opt.transform?.(e);
        if (!a) {
          let f, w;
          try {
            for (let u; (u = await o()) && (await f, !w); ) f = n.write(u).then(() => {
            }, (m) => {
              w = { error: m };
            });
          } finally {
            await f;
          }
          if (w) throw w.error;
          return;
        }
        let c = a.writable.getWriter(), h = a.readable.getReader(), l, d = async (f) => {
          l ??= { error: f }, await h.cancel(f).catch(() => {
          }), await c.abort(f).catch(() => {
          });
        }, p = (async () => {
          try {
            for (let f; f = await o(); ) await c.write(f);
            await c.close();
          } catch (f) {
            await d(f);
          }
        })();
        try {
          for (; ; ) {
            let { done: f, value: w } = await h.read();
            if (f) break;
            await n.write(w);
          }
        } catch (f) {
          await d(f);
        }
        if (await p, l) throw l.error;
      }
    };
    ze = class extends Te {
      #e;
      #t = false;
      constructor(e) {
        super(e), this.#e = this.opt.fs;
      }
      extract(e) {
        let t = new b(e, this.readerOptions()), { onEntry: s } = this.opt;
        try {
          for (let n of t) if (s?.(n), !n.bodyUsed && this.check(n)) try {
            this.#s(n, t);
          } catch (r) {
            this.entryError(r, n);
          }
        } catch (n) {
          throw n && typeof n == "object" && "tarCode" in n && Object.assign(n, { cwd: this.cwd }), n;
        }
      }
      #i(e, t) {
        xi(this.#e, e, this.mkdirOptions(t));
      }
      #s(e, t) {
        let s = this.#e, n = e.absolute, { cwd: r } = this;
        if (this.#t || (this.#i(r, this.dmode), this.#t = true), n !== r) {
          let a = this.dirname(n);
          a !== r && this.#i(a, this.dmode);
        }
        let o;
        try {
          o = s.lstatSync(n);
        } catch {
        }
        if (!(o && this.skip(e, o))) {
          if (o && !this.isReusable(e, o) && (o.isDirectory() && ce.has(e.type) ? this.chmod && e.mode && (o.mode & 4095) !== e.mode && s.chmodSync(n, e.mode) : n !== r && (o.isDirectory() ? s.rmdirSync(n) : this.#r(n))), Je.has(e.type)) return this.#o(e, n, t);
          if (ce.has(e.type)) this.#a(e, n);
          else {
            this.#n(this.linkParts(e, n));
            let a = String(e.linkpath);
            e.type === "Link" ? s.linkSync(this.resolve(r, a), n) : s.symlinkSync(a, n);
          }
          this.#n(this.parentParts(n));
        }
      }
      #r(e) {
        let t = this.#e;
        if (!this.win32) return t.unlinkSync(e);
        let s = Ri(e);
        t.renameSync(e, s), t.unlinkSync(s);
      }
      #n(e) {
        if (this.preservePaths) return;
        let t = this.cwd;
        for (let s of e) {
          t = this.resolve(t, s);
          let n;
          try {
            n = this.#e.lstatSync(t);
          } catch {
            return;
          }
          if (n.isSymbolicLink()) throw this.symlinkError(t, e);
        }
      }
      #a(e, t) {
        let s = this.#e;
        this.#i(t, e.mode ?? this.dmode);
        let n = this.times(e);
        if (n) try {
          s.lutimesSync(t, n.atime, n.mtime);
        } catch {
        }
        let r = this.owner(e);
        if (r) try {
          s.lchownSync(t, r.uid, r.gid);
        } catch {
        }
      }
      #o(e, t, s) {
        let n = this.#e, r = n.openSync(t, this.writeFlag(e.size), e.mode ?? this.fmode);
        try {
          this.#n(this.parentParts(t));
          let o = this.opt.transform?.(e);
          for (; ; ) {
            let h;
            try {
              h = s.readBody(e);
            } catch (l) {
              throw this.fail(l);
            }
            if (!h) break;
            n.writeSync(r, o ? o(h) : h);
          }
          let a = this.times(e);
          if (a) {
            let { atime: h, mtime: l } = a;
            try {
              n.futimesSync(r, h, l);
            } catch (d) {
              try {
                n.utimesSync(t, h, l);
              } catch {
                throw d;
              }
            }
          }
          let c = this.owner(e);
          if (c) {
            let { uid: h, gid: l } = c;
            try {
              n.fchownSync(r, h, l);
            } catch (d) {
              try {
                n.chownSync(t, h, l);
              } catch {
                throw d;
              }
            }
          }
        } catch (o) {
          try {
            n.closeSync(r);
          } catch {
          }
          throw o;
        }
        n.closeSync(r);
      }
    };
    Ai = () => new TypeError("extract needs input or file");
    Qe = async (i2, e) => {
      let t = y(i2), s = t.input ?? (t.file ? B(t.fs, t.file, t.maxReadSize) : void 0);
      if (!s) throw Ai();
      let [n, r] = e?.length ? Q(e, t.filter) : [];
      n && (t.filter = n), await new Ne(t).extract(s), r?.(t);
    };
    Ti = (i2, e) => {
      let t = y(i2), s = t.input ?? (t.file ? H(t.fs, t.file, t.maxReadSize) : void 0);
      if (!s) throw Ai();
      let [n, r] = e?.length ? Q(e, t.filter) : [];
      n && (t.filter = n), new ze(t).extract(s), r?.(t);
    };
    Ni = 64 * 1024;
    zi = {};
    Ds = () => {
    };
    et = () => new Error("cannot append to compressed archives");
    Oi = (i2, e) => {
      let { file: t } = i2;
      if (!t) throw new TypeError("file is required");
      if (i2.gzip || i2.brotli || i2.zstd || t.endsWith(".br") || t.endsWith(".tbr")) throw new TypeError(et().message);
      if (!e?.length) throw new TypeError("no paths specified to add/replace");
    };
    Oe = class {
      buf = new Uint8Array(Ni);
      pos = 0;
      #e;
      #t;
      #i;
      #s;
      constructor(e, t = [], s) {
        this.#e = e, this.#i = [...t, A], this.#s = s, this.#t = new I({ filter: () => false, onwarn: () => {
          throw zi;
        } });
      }
      get position() {
        return this.#t.position;
      }
      get want() {
        return Math.min(Ni, this.#e - this.pos);
      }
      push(e) {
        let t = this.buf.subarray(0, e);
        if (this.pos === 0 && this.#i.some((r) => r.detect(t))) throw et();
        let s = this.#t;
        this.pos += e;
        let n = 0;
        s.push(t);
        try {
          for (let r; r = s.next(); ) {
            if (r.type !== "entry") return false;
            let { entry: o } = r;
            if (n = s.offset + 512 * Math.ceil(o.size / 512), n > this.#e) return false;
            o.mtime && this.#s?.set(o.path, o.mtime);
          }
          this.pos < n && (s.skipBody(), this.pos = n);
        } catch (r) {
          if (r !== zi) throw r;
          return false;
        }
        return e > 0 && this.pos < this.#e;
      }
    };
    he = async (i2, e) => {
      let t = y(i2);
      Oi(t, e);
      let { fs: s, file: n } = t, r = Ve(t, e);
      if (r.codec) throw new TypeError(et().message);
      let o = await s.open(n, "r+").catch((c) => {
        if (c?.code !== "ENOENT") throw c;
        return s.open(n, "w+", t.mode || 438);
      }), a = false;
      try {
        let { size: c } = await o.stat(), h = new Oe(c, t.codecs, t.mtimeCache);
        for (; h.push((await o.read(h.buf, 0, h.want, h.pos)).bytesRead); ) ;
        await xt(o, r, h.position), a = true;
      } finally {
        let c = o.close();
        await (a ? c : c.catch(Ds));
      }
    };
    tt = (i2, e) => {
      let t = y(i2);
      Oi(t, e);
      let { fs: s, file: n } = t, r = St(t, e);
      if (r.codec) throw new TypeError(et().message);
      let o;
      try {
        o = s.openSync(n, "r+");
      } catch (a) {
        if (a?.code !== "ENOENT") throw a;
        o = s.openSync(n, "w+", t.mode || 438);
      }
      try {
        let { size: a } = s.fstatSync(o), c = new Oe(a, t.codecs, t.mtimeCache);
        for (; c.push(s.readSync(o, c.buf, 0, c.want, c.pos)); ) ;
        kt(s, o, r, c.position);
      } catch (a) {
        try {
          s.closeSync(o);
        } catch {
        }
        throw a;
      }
      s.closeSync(o);
    };
    Ls = (i2, e) => {
      let t = e.getTime(), s = i2.getTime();
      return (t % 1e3 === 0 ? Math.floor(s / 1e3) * 1e3 : s) > t;
    };
    Ms = (i2, e) => {
      let t = Ke(e);
      return i2.get(e) ?? i2.get(t) ?? (t.charAt(0) === "/" ? void 0 : i2.get("./" + t));
    };
    Fi = (i2) => {
      let { filter: e } = i2, t = i2.mtimeCache ?? /* @__PURE__ */ new Map();
      return { ...i2, mtimeCache: t, filter: (s, n) => {
        if (e && !e(s, n)) return false;
        if ("isDirectory" in n && n.isDirectory()) return true;
        let r = Ms(t, s);
        return !r || !n.mtime || Ls(n.mtime, r);
      } };
    };
    it = (i2, e) => he(Fi(i2), e);
    Pi = (i2, e) => tt(Fi(i2), e);
    st = 64 * 1024;
    nt = (i2, e = false, t) => {
      let s, n, r = false, o = false, a, c, h = e ? new Uint8Array(st) : void 0, l = 0, d = (u) => new Promise((m) => {
        a = m, i2.write(u, () => m());
      }), p = async (u) => {
        l && await d(u.subarray(0, l)), l = 0;
      }, f = () => {
        o = true, a?.(), c?.();
      }, w = () => {
        f(), i2.destroy();
      };
      return i2.pause(), i2.on("data", (u) => {
        o || (t?.(u), t = void 0, r = false, i2.pause(), s.enqueue(u));
      }), i2.on("end", () => {
        o || s.close();
      }), i2.on("error", (u) => {
        s.error(u), n.error(u), f();
      }), i2.on("close", f), { readable: new ReadableStream({ start: (u) => {
        s = u;
      }, pull: () => {
        r = true, c?.(), i2.resume();
      }, cancel: (u) => {
        n.error(u), w();
      } }, { highWaterMark: 0 }), writable: new WritableStream({ start: (u) => {
        n = u;
        let { signal: m } = u;
        m.addEventListener("abort", () => {
          s.error(m.reason), w();
        });
      }, write: async (u) => {
        h ? (l + u.length > st && await p(h), u.length > st ? await d(u) : (h.set(u, l), l += u.length)) : await d(u), !r && !o && await new Promise((m) => c = m);
      }, close: async () => {
        h && await p(h), await new Promise((u) => {
          a = u, i2.end();
        });
      } }) };
    };
    Hs = (i2) => i2 >= import_node_buffer.constants.MAX_LENGTH ? {} : { maxOutputLength: Math.max(1, Math.floor(i2)) };
    Et = (i2, e, t, s, n) => ({ ...i2, decompress: () => nt(t({ chunkSize: st })), compress: (r) => nt(e(r), true), decompressSync: (r, { maxOutputLength: o }) => {
      try {
        return n(r, Hs(o));
      } catch (a) {
        throw a?.code !== "ERR_BUFFER_TOO_LARGE" ? a : new Error(`max decompression ratio exceeded: the output is larger than ${o} bytes`);
      }
    }, compressSync: s });
    Ui = (i2) => {
      i2[9] = 255;
    };
    Rt = (i2 = Bs) => {
      let { createBrotliCompress: e, createBrotliDecompress: t, brotliCompressSync: s, brotliDecompressSync: n, createZstdCompress: r, createZstdDecompress: o, zstdCompressSync: a, zstdDecompressSync: c } = i2, l = [{ ...Et({ name: "gzip", headLength: 2, detect: (d) => d[0] === 31 && d[1] === 139 }, i2.createGzip, i2.createGunzip, i2.gzipSync, i2.gunzipSync), compress: ({ portable: d, ...p } = {}) => nt(i2.createGzip(p), true, d ? Ui : void 0), compressSync: (d, { portable: p, ...f } = {}) => {
        let w = i2.gzipSync(d, f);
        return p && Ui(w), w;
      } }];
      return e && t && s && n && l.push(Et({ name: "brotli", headLength: 0, detect: () => false, extensions: [".tar.br", ".tbr"] }, e, t, s, n)), r && o && a && c && l.push(Et({ name: "zstd", headLength: 4, detect: (d) => d[0] === 40 && d[1] === 181 && d[2] === 47 && d[3] === 253 }, r, o, a, c)), l;
    };
    ee = Gs;
    te = $s;
    js = process.platform === "win32" ? "win32" : "posix";
    Ys = Rt();
    g = (i2, e, t) => {
      let s = y(i2);
      return s.fs ??= e, s.platform ??= js, s.codecs = [...s.codecs ?? [], ...Ys], t && (s.cwd = (0, import_node_path.resolve)(s.cwd ?? ""), s.processUid ??= process.getuid?.(), s.processGid ??= process.getgid?.(), s.processUname ??= process.env.USER, s.chmod && (s.processUmask ??= process.umask())), s;
    };
    Lo = (i2, e = {}) => pt(i2, g(e, ee, false));
    Mo = (i2, e = {}) => jt(i2, g(e, te, false));
    _o = (i2, e) => Ze(g(i2, ee, false), e);
    Io = (i2, e) => di(g(i2, te, false), e);
    Bo = (i2, e) => Qe(g(i2, ee, true), e);
    Ho = (i2, e) => Ti(g(i2, te, true), e);
    Wo = (i2, e) => he(g(i2, ee, true), e);
    jo = (i2, e) => tt(g(i2, te, true), e);
    Yo = (i2, e) => it(g(i2, ee, true), e);
    qo = (i2, e) => Pi(g(i2, te, true), e);
    Vo = (i2, e) => bt(g(i2, ee, false), e);
    Xo = (i2, e) => ui(g(i2, te, false), e);
  }
});

// src/main/plugins/artifact/signCli.main.ts
var import_node_crypto5 = require("node:crypto");
var import_node_fs4 = require("node:fs");

// src/main/plugins/artifact/signCli.ts
var import_node_crypto4 = require("node:crypto");
var import_node_fs3 = require("node:fs");
var import_node_os2 = require("node:os");
var import_node_path4 = require("node:path");

// packages/plugin-api/src/validation.ts
var import_ajv = __toESM(require_ajv(), 1);
var import_semver = __toESM(require_semver2(), 1);

// packages/plugin-api/src/version.ts
var API_VERSION = "0.2.4";

// packages/plugin-api/src/validation.ts
var ajv = new import_ajv.default({ allErrors: true, removeAdditional: false });
var ENTRY_PATH_GUARD = "^(?![/\\\\])(?![A-Za-z][A-Za-z0-9+.-]*:)(?!\\.\\.(?:[/\\\\]|$))";
var ENTRY_JS_PATTERN = ENTRY_PATH_GUARD + ".+\\.js$";
var ENTRY_CSS_PATTERN = ENTRY_PATH_GUARD + ".+\\.css$";
var CAPABILITY_VALUES = [
  "vault.read",
  "vault.write",
  "secrets",
  "llm.generate",
  "http.fetch",
  "workflow.action",
  "device.usb",
  "pdf.render",
  "pdf.optimize",
  "dialog",
  "resource",
  "activity",
  "web.search"
];
var CATEGORY_VALUES = [
  "ai",
  "communication",
  "business",
  "learning",
  "research",
  "devices",
  "documents"
];
var PLUGIN_MANIFEST_SCHEMA = {
  $schema: "http://json-schema.org/draft-07/schema#",
  type: "object",
  definitions: {
    workflowPort: {
      type: "object",
      required: ["id", "label", "kind"],
      properties: {
        id: { type: "string", minLength: 1 },
        label: { type: "string" },
        kind: { type: "string", minLength: 1 },
        required: { type: "boolean" },
        multiple: { type: "boolean" }
      },
      additionalProperties: false
    },
    // UI-Slot-Beitrag: strikt nur die zwei Slot-Kategorien; optional die speisende Action.
    // KEIN `view`-Feld (fromAction liefert die WidgetView, gegen WIDGET_VIEW_SCHEMA validiert).
    slotDecl: {
      type: "object",
      required: ["slot", "fromAction"],
      properties: {
        slot: { enum: ["dashboard.widget", "sidebar.panel"] },
        fromAction: { type: "string", minLength: 1 }
      },
      additionalProperties: false
    },
    // Datei-Editor-Beanspruchung (ADR plugin-renderer-host §8). Endungs-Form wird zusätzlich in
    // validateManifestSemantics + dem FileEditorResolver normalisiert/geprüft.
    workspaceTabDecl: {
      type: "object",
      required: ["tabId", "label"],
      properties: {
        tabId: { type: "string", minLength: 1, maxLength: 64, pattern: "^[a-z0-9][a-z0-9-]*$" },
        label: { type: "string", minLength: 1, maxLength: 40 },
        // Nur SVG-Pfadbefehle und Zahlen — kein Markup, kein url().
        icon: { type: "string", maxLength: 2e3, pattern: "^[MmLlHhVvCcSsQqTtAaZz0-9 ,.\\-]*$" }
      },
      additionalProperties: false
    },
    fileEditorDecl: {
      type: "object",
      required: ["editorId", "extensions"],
      properties: {
        editorId: { type: "string", minLength: 1 },
        extensions: { type: "array", minItems: 1, items: { type: "string", minLength: 1 } },
        label: { type: "string" }
      },
      additionalProperties: false
    }
  },
  required: [
    "manifestVersion",
    "id",
    "version",
    "label",
    "description",
    "category",
    "capabilities",
    "apiVersion",
    "minAppVersion",
    "author",
    "entrypoints"
  ],
  // STRIKT: unbekannte Top-Level-Felder abweisen — fängt Tippfehler (z.B. `capabilites`).
  additionalProperties: false,
  properties: {
    // v1 wird nicht mehr akzeptiert: hart const:2 + global required. v3 bekommt ein eigenes Schema.
    manifestVersion: { const: 2 },
    id: { type: "string", pattern: "^[a-z][a-z0-9-]*$" },
    version: { type: "string", minLength: 1 },
    label: { type: "string", minLength: 1 },
    description: { type: "string" },
    category: { type: "string", enum: CATEGORY_VALUES },
    // SemVer-Form prüft die Semantik (validRange/valid); hier nur „nicht leer".
    apiVersion: { type: "string", minLength: 1 },
    minAppVersion: { type: "string", minLength: 1 },
    author: {
      type: "object",
      required: ["name"],
      properties: {
        name: { type: "string", minLength: 1 },
        // url wird zusätzlich semantisch auf http(s) geprüft (isHttpUrl) — später klickbar im Store.
        url: { type: "string" },
        email: { type: "string", format: "email" }
      },
      additionalProperties: false
    },
    entrypoints: {
      type: "object",
      // Mindestens ein Code-Einstieg (main ODER renderer); styles ist optional.
      anyOf: [{ required: ["main"] }, { required: ["renderer"] }],
      properties: {
        main: { type: "string", minLength: 1, pattern: ENTRY_JS_PATTERN },
        renderer: { type: "string", minLength: 1, pattern: ENTRY_JS_PATTERN },
        styles: { type: "string", minLength: 1, pattern: ENTRY_CSS_PATTERN }
      },
      additionalProperties: false
    },
    repo: { type: "string" },
    icon: {
      type: "object",
      properties: { text: { type: "string" }, color: { type: "string" } },
      additionalProperties: false
    },
    capabilities: {
      type: "array",
      items: { type: "string", enum: CAPABILITY_VALUES },
      uniqueItems: true
    },
    http: {
      type: "object",
      required: ["allowedHosts"],
      properties: { allowedHosts: { type: "array", items: { type: "string" } } },
      additionalProperties: false
    },
    credentials: {
      type: "array",
      items: {
        type: "object",
        required: ["key", "label"],
        properties: {
          key: { type: "string" },
          label: { type: "string" },
          secret: { type: "boolean" },
          required: { type: "boolean" }
        },
        additionalProperties: false
      }
    },
    module: {
      type: "object",
      required: ["enabledPath"],
      properties: {
        id: { type: "string", pattern: "^[a-z][a-z0-9-]*$" },
        enabledPath: { type: "string", pattern: "^[a-zA-Z][a-zA-Z0-9]*(\\.[a-zA-Z][a-zA-Z0-9-]*)+$" },
        linkedEnabledPaths: {
          type: "array",
          items: { type: "string", pattern: "^[a-zA-Z][a-zA-Z0-9]*(\\.[a-zA-Z][a-zA-Z0-9-]*)+$" },
          uniqueItems: true
        },
        legacyEnabledPath: { type: "string", pattern: "^[a-zA-Z][a-zA-Z0-9]*(\\.[a-zA-Z][a-zA-Z0-9-]*)+$" }
      },
      additionalProperties: false
    },
    settingsSchema: { type: "object" },
    actions: {
      type: "array",
      items: {
        type: "object",
        required: ["id", "requiredCapabilities"],
        properties: {
          id: { type: "string", minLength: 1 },
          label: { type: "string" },
          requiredCapabilities: {
            type: "array",
            items: { type: "string", enum: CAPABILITY_VALUES },
            uniqueItems: true
          },
          inputSchema: { type: "object" },
          outputSchema: { type: "object" },
          isTrigger: { type: "boolean" },
          isWrite: { type: "boolean" },
          widgetProvider: { type: "boolean" },
          privacy: { type: "object" },
          hardLockModule: { type: "string" }
        },
        // STRIKT: unbekannte Action-Felder abweisen — fängt z.B. `outputShema` statt `outputSchema`.
        additionalProperties: false
      }
    },
    // Workflow-Canvas-Bausteine (Palette + Runner-Dispatch). Reine Metadaten — KEIN run().
    // Der Kern baut Palette und Runner generisch daraus auf; statische antares/edoobox-Einträge
    // gibt es nicht mehr (Deletion-Test).
    workflowActions: {
      type: "array",
      items: {
        type: "object",
        required: ["id", "moduleId", "label", "inputs", "outputs"],
        properties: {
          id: { type: "string", minLength: 1 },
          moduleId: { type: "string", minLength: 1 },
          moduleLabel: { type: "string" },
          featureGate: { type: ["string", "null"] },
          label: { type: "string", minLength: 1 },
          description: { type: "string" },
          inputs: { type: "array", items: { $ref: "#/definitions/workflowPort" } },
          outputs: { type: "array", items: { $ref: "#/definitions/workflowPort" } },
          isTrigger: { type: "boolean" },
          isWrite: { type: "boolean" },
          isTerminal: { type: "boolean" },
          hardLockModule: { type: "string" },
          privacy: { type: "object" },
          config: { type: "array", items: { type: "object" } },
          simLine: { type: "string" }
        },
        additionalProperties: false
      }
    },
    ui: {
      type: "object",
      properties: {
        settingsTab: { type: "boolean" },
        // SlotDecl strikt: nur die zwei Slot-Kategorien; KEIN `view`-Template (fromAction liefert die WidgetView).
        dashboardWidget: { $ref: "#/definitions/slotDecl" },
        sidebarPanel: { $ref: "#/definitions/slotDecl" },
        fileEditors: { type: "array", items: { $ref: "#/definitions/fileEditorDecl" } },
        workspaceTabs: { type: "array", items: { $ref: "#/definitions/workspaceTabDecl" } }
      },
      additionalProperties: false
    },
    privacy: {
      type: "object",
      properties: {
        containsPersonalData: { type: "boolean" },
        localOnly: { type: "boolean" }
      },
      additionalProperties: false
    }
  }
};
function formatErrors(fn) {
  return (fn.errors ?? []).map((e) => {
    const where = e.dataPath || e.schemaPath || "";
    return `${where} ${e.message ?? "ung\xFCltig"}`.trim();
  });
}
var validateManifestFn = ajv.compile(PLUGIN_MANIFEST_SCHEMA);
function validateManifest(value) {
  const valid = validateManifestFn(value);
  return { valid, errors: valid ? [] : formatErrors(validateManifestFn) };
}
function validateManifestSemantics(manifest) {
  const errors = [];
  if (!import_semver.default.valid(manifest.version)) {
    errors.push(`Ung\xFCltige SemVer-Version '${manifest.version}'.`);
  }
  if (!import_semver.default.valid(manifest.minAppVersion)) {
    errors.push(`Ung\xFCltige minAppVersion '${manifest.minAppVersion}' (konkrete SemVer erwartet).`);
  }
  if (!import_semver.default.validRange(manifest.apiVersion)) {
    errors.push(`Ung\xFCltige apiVersion-Range '${manifest.apiVersion}'.`);
  }
  if (manifest.repo !== void 0 && !isHttpUrl(manifest.repo)) {
    errors.push(`repo ist keine g\xFCltige http(s)-URL: '${manifest.repo}'.`);
  }
  if (manifest.author?.url !== void 0 && !isHttpUrl(manifest.author.url)) {
    errors.push(`author.url ist keine g\xFCltige http(s)-URL: '${manifest.author.url}'.`);
  }
  for (const [key, value] of Object.entries(manifest.entrypoints ?? {})) {
    if (typeof value === "string" && value.split(/[/\\]/).includes("..")) {
      errors.push(`Entry-Point '${key}' enth\xE4lt ein '..'-Segment: '${value}'.`);
    }
  }
  const declared = new Set(manifest.capabilities);
  const seenActionIds = /* @__PURE__ */ new Set();
  for (const action of manifest.actions ?? []) {
    if (seenActionIds.has(action.id)) {
      errors.push(`Doppelte Action-ID '${action.id}'.`);
    }
    seenActionIds.add(action.id);
    for (const cap of action.requiredCapabilities) {
      if (!declared.has(cap)) {
        errors.push(
          `Action '${action.id}' verlangt Capability '${cap}', die das Manifest nicht deklariert.`
        );
      }
    }
  }
  const actionsById = new Map((manifest.actions ?? []).map((a) => [a.id, a]));
  for (const slotKey of ["dashboardWidget", "sidebarPanel"]) {
    const fromAction = manifest.ui?.[slotKey]?.fromAction;
    if (!fromAction) continue;
    const action = actionsById.get(fromAction);
    if (!action) {
      errors.push(`ui.${slotKey}.fromAction '${fromAction}' referenziert keine deklarierte Action.`);
    } else if (action.widgetProvider !== true || action.isWrite !== false) {
      errors.push(
        `ui.${slotKey}.fromAction '${fromAction}' muss eine Action mit widgetProvider:true UND isWrite:false sein.`
      );
    }
    const expectedSlot = slotKey === "dashboardWidget" ? "dashboard.widget" : "sidebar.panel";
    if (manifest.ui?.[slotKey]?.slot !== expectedSlot) {
      errors.push(`ui.${slotKey}.slot muss exakt '${expectedSlot}' sein.`);
    }
  }
  const seenEditorIds = /* @__PURE__ */ new Set();
  for (const fe2 of manifest.ui?.fileEditors ?? []) {
    if (seenEditorIds.has(fe2.editorId)) {
      errors.push(`Doppelte ui.fileEditors.editorId '${fe2.editorId}'.`);
    }
    seenEditorIds.add(fe2.editorId);
  }
  const seenTabIds = /* @__PURE__ */ new Set();
  for (const wt2 of manifest.ui?.workspaceTabs ?? []) {
    if (seenTabIds.has(wt2.tabId)) errors.push(`Doppelte ui.workspaceTabs.tabId '${wt2.tabId}'.`);
    seenTabIds.add(wt2.tabId);
  }
  if (manifest.ui?.workspaceTabs?.length && !manifest.entrypoints?.renderer) {
    errors.push("ui.workspaceTabs braucht entrypoints.renderer \u2014 ohne Renderer-Bundle mountet niemand den Tab.");
  }
  if (!manifest.entrypoints?.main) {
    if (manifest.actions?.length) {
      errors.push("Renderer-only-Plugin (ohne entrypoints.main) darf keine `actions` deklarieren \u2014 kein Executor registrierbar.");
    }
    if (manifest.workflowActions?.length) {
      errors.push("Renderer-only-Plugin (ohne entrypoints.main) darf keine `workflowActions` deklarieren.");
    }
  }
  return { valid: errors.length === 0, errors };
}
function isHttpUrl(value) {
  try {
    const u = new URL(value);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}
function isApiCompatible(apiVersionRange) {
  if (typeof apiVersionRange !== "string" || !import_semver.default.validRange(apiVersionRange)) {
    return {
      compatible: false,
      kind: "manifest-invalid",
      reason: `Ung\xFCltige apiVersion-Range '${apiVersionRange}'.`
    };
  }
  if (!import_semver.default.satisfies(API_VERSION, apiVersionRange)) {
    return {
      compatible: false,
      kind: "incompatible-api",
      reason: `Inkompatible API-Version: Plugin verlangt '${apiVersionRange}', App bietet '${API_VERSION}'.`
    };
  }
  return { compatible: true };
}
function isAppCompatible(minAppVersion, appVersion) {
  if (typeof minAppVersion !== "string" || !import_semver.default.valid(minAppVersion)) {
    return {
      compatible: false,
      kind: "manifest-invalid",
      reason: `Ung\xFCltige minAppVersion '${minAppVersion}'.`
    };
  }
  if (!import_semver.default.valid(appVersion)) {
    return {
      compatible: false,
      kind: "incompatible-app",
      reason: `App-Version unlesbar ('${appVersion}') \u2014 Kompatibilit\xE4t nicht belegbar.`
    };
  }
  if (import_semver.default.lt(appVersion, minAppVersion)) {
    return {
      compatible: false,
      kind: "incompatible-app",
      reason: `App zu alt: Plugin verlangt mindestens '${minAppVersion}', App ist '${appVersion}'.`
    };
  }
  return { compatible: true };
}

// src/main/plugins/artifact/pack.ts
var import_node_crypto = require("node:crypto");
var import_node_fs = require("node:fs");
var import_node_os = require("node:os");
var import_node_path2 = require("node:path");

// src/main/plugins/artifact/limits.ts
var ARTIFACT_LIMITS = {
  maxFiles: 512,
  maxArchiveBytes: 100 * 1024 * 1024,
  // 100 MiB komprimiert
  maxTotalUnpackedBytes: 250 * 1024 * 1024,
  // 250 MiB entpackt (Summe)
  maxFileBytes: 100 * 1024 * 1024,
  // 100 MiB pro Datei
  maxManifestBytes: 1024 * 1024,
  // 1 MiB
  maxIntegrityBytes: 1024 * 1024,
  // 1 MiB
  maxSigBytes: 16 * 1024,
  // 16 KiB
  maxPathLength: 240,
  maxPathDepth: 8,
  maxSegmentBytes: 100
  // USTAR-Namensfeld (kein PAX) → ≤ 100 ASCII-Bytes pro Segment
};
var ArtifactError = class extends Error {
  code;
  constructor(code, message) {
    super(message);
    this.name = "ArtifactError";
    this.code = code;
  }
};

// src/main/plugins/artifact/format.ts
function canonicalJsonString(value) {
  return JSON.stringify(value, null, 2) + "\n";
}
function canonicalJsonBytes(value) {
  return Buffer.from(canonicalJsonString(value), "utf8");
}
function parseUtf8Json(buf, code, what) {
  if (buf.length >= 3 && buf[0] === 239 && buf[1] === 187 && buf[2] === 191) {
    throw new ArtifactError(code, `${what}: UTF-8-BOM nicht erlaubt`);
  }
  try {
    return JSON.parse(buf.toString("utf8"));
  } catch {
    throw new ArtifactError(code, `${what}: kein g\xFCltiges JSON`);
  }
}
function artifactPathError(p, limits = ARTIFACT_LIMITS) {
  if (typeof p !== "string" || p.length === 0) return "leerer Pfad";
  if (p.length > limits.maxPathLength) return `Pfad l\xE4nger als ${limits.maxPathLength} Zeichen`;
  if (p.includes("\\")) return "Backslash nicht erlaubt";
  if (p.startsWith("/")) return "absoluter Pfad nicht erlaubt";
  if (/[A-Z]/.test(p)) return "Gro\xDFbuchstaben nicht erlaubt (nur lowercase ASCII)";
  if (!/^[a-z0-9._/-]+$/.test(p)) return "unerlaubte Zeichen (nur a\u2013z 0\u20139 . _ - /)";
  if (p.startsWith("./")) return "f\xFChrendes './' nicht erlaubt";
  const segs = p.split("/");
  if (segs.length > limits.maxPathDepth) return `Pfadtiefe gr\xF6\xDFer als ${limits.maxPathDepth}`;
  for (const s of segs) {
    if (s.length === 0) return "leeres Pfadsegment (// oder Slash am Ende)";
    if (s === "." || s === "..") return `'${s}'-Segment nicht erlaubt`;
    if (Buffer.byteLength(s, "utf8") > limits.maxSegmentBytes) {
      return `Pfadsegment l\xE4nger als ${limits.maxSegmentBytes} ASCII-Bytes`;
    }
  }
  return null;
}
function assertArtifactPath(p, limits = ARTIFACT_LIMITS) {
  const err = artifactPathError(p, limits);
  if (err) throw new ArtifactError("path-invalid", `Ung\xFCltiger Pfad '${String(p)}': ${err}`);
  return p;
}
var INTEGRITY_FORMAT_VERSION = 1;
var INTEGRITY_ALGORITHM = "sha256";
var SHA256_HEX = /^[0-9a-f]{64}$/;
var PLAIN_OBJECT = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var hasExactKeys = (o, keys) => {
  const k2 = Object.keys(o);
  return k2.length === keys.length && keys.every((key) => key in o);
};
function validateIntegrityDoc(value, limits = ARTIFACT_LIMITS) {
  if (!PLAIN_OBJECT(value) || !hasExactKeys(value, ["formatVersion", "algorithm", "files"])) {
    throw new ArtifactError("integrity-invalid", "integrity.json: erwartet {formatVersion, algorithm, files}");
  }
  if (value.formatVersion !== INTEGRITY_FORMAT_VERSION) {
    throw new ArtifactError("integrity-invalid", `integrity.json: formatVersion muss ${INTEGRITY_FORMAT_VERSION} sein`);
  }
  if (value.algorithm !== INTEGRITY_ALGORITHM) {
    throw new ArtifactError("integrity-invalid", `integrity.json: algorithm muss '${INTEGRITY_ALGORITHM}' sein`);
  }
  if (!Array.isArray(value.files)) {
    throw new ArtifactError("integrity-invalid", "integrity.json: files muss eine Liste sein");
  }
  let prev = null;
  const files = value.files.map((raw, i2) => {
    if (!PLAIN_OBJECT(raw) || !hasExactKeys(raw, ["path", "size", "sha256"])) {
      throw new ArtifactError("integrity-invalid", `integrity.files[${i2}]: erwartet {path, size, sha256}`);
    }
    const pErr = artifactPathError(raw.path, limits);
    if (pErr) throw new ArtifactError("integrity-invalid", `integrity.files[${i2}].path: ${pErr}`);
    if (typeof raw.size !== "number" || !Number.isSafeInteger(raw.size) || raw.size < 0) {
      throw new ArtifactError("integrity-invalid", `integrity.files[${i2}].size: nichtnegativer Safe-Integer erwartet`);
    }
    if (typeof raw.sha256 !== "string" || !SHA256_HEX.test(raw.sha256)) {
      throw new ArtifactError("integrity-invalid", `integrity.files[${i2}].sha256: 64 lowercase-hex erwartet`);
    }
    const path = raw.path;
    if (prev !== null && !(path > prev)) {
      throw new ArtifactError(
        "integrity-invalid",
        `integrity.files: nicht strikt nach path sortiert/eindeutig ('${prev}' vor '${path}')`
      );
    }
    prev = path;
    return { path, size: raw.size, sha256: raw.sha256 };
  });
  return { formatVersion: INTEGRITY_FORMAT_VERSION, algorithm: INTEGRITY_ALGORITHM, files };
}
var SIG_FORMAT_VERSION = 1;
var SIG_ALGORITHM = "ed25519";
var ED25519_SIG_BYTES = 64;
var BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;
function isCanonicalBase64(s) {
  if (!BASE64.test(s)) return false;
  return Buffer.from(s, "base64").toString("base64") === s;
}
function validateSigEnvelope(value) {
  if (!PLAIN_OBJECT(value) || !hasExactKeys(value, ["formatVersion", "algorithm", "keyId", "signature"])) {
    throw new ArtifactError("sig-invalid", ".sig: erwartet {formatVersion, algorithm, keyId, signature}");
  }
  if (value.formatVersion !== SIG_FORMAT_VERSION) {
    throw new ArtifactError("sig-invalid", `.sig: formatVersion muss ${SIG_FORMAT_VERSION} sein`);
  }
  if (value.algorithm !== SIG_ALGORITHM) {
    throw new ArtifactError("sig-invalid", `.sig: algorithm muss '${SIG_ALGORITHM}' sein`);
  }
  if (typeof value.keyId !== "string" || value.keyId.length === 0) {
    throw new ArtifactError("sig-invalid", ".sig: keyId muss ein nichtleerer String sein");
  }
  if (typeof value.signature !== "string" || !isCanonicalBase64(value.signature)) {
    throw new ArtifactError("sig-invalid", ".sig: signature muss kanonisches Base64 sein");
  }
  const signature = Buffer.from(value.signature, "base64");
  if (signature.length !== ED25519_SIG_BYTES) {
    throw new ArtifactError("sig-invalid", `.sig: signature muss nach Decode ${ED25519_SIG_BYTES} Bytes sein`);
  }
  return {
    envelope: {
      formatVersion: SIG_FORMAT_VERSION,
      algorithm: SIG_ALGORITHM,
      keyId: value.keyId,
      signature: value.signature
    },
    signature
  };
}
var MANIFEST_FILE = "manifest.json";
var INTEGRITY_FILE = "integrity.json";
var SIG_FILE = "integrity.json.sig";

// src/main/plugins/artifact/esmCheck.ts
var BANNED = [
  { re: /\beval\s*\(/, kind: "eval" },
  { re: /\bnew\s+Function\s*\(/, kind: "new Function" },
  { re: /\bimport\.meta\.url\b/, kind: "import.meta.url" }
];
var STATIC_FROM = /(?:^|[\s;}])(?:import|export)\b[^;]*?\bfrom\s*['"]([^'"]+)['"]/g;
var SIDE_EFFECT_IMPORT = /(?:^|[\s;}])import\s*['"]([^'"]+)['"]/g;
var DYNAMIC_IMPORT = /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g;
var isInlineSpecifier = (spec) => spec.startsWith("data:");
function stripComments(code) {
  return code.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:/])\/\/[^\n]*/g, "$1");
}
function findEsmViolations(rawCode) {
  const code = stripComments(rawCode);
  const out = [];
  for (const b2 of BANNED) if (b2.re.test(code)) out.push({ kind: b2.kind });
  const checkSpec = (spec, kind) => {
    if (!isInlineSpecifier(spec)) out.push({ kind, detail: spec });
  };
  for (const m of code.matchAll(STATIC_FROM)) checkSpec(m[1], "static-import");
  for (const m of code.matchAll(SIDE_EFFECT_IMPORT)) checkSpec(m[1], "side-effect-import");
  for (const m of code.matchAll(DYNAMIC_IMPORT)) checkSpec(m[1], "dynamic-import");
  return out;
}
function assertSelfContainedEsm(code, label) {
  const violations = findEsmViolations(code);
  if (!violations.length) return;
  const detail = violations.map((v) => v.detail ? `${v.kind}('${v.detail}')` : v.kind).join(", ");
  throw new Error(
    `'${label}' ist kein selbstenthaltenes Single-File-ESM (ADR plugin-renderer-host \xA75.3, F12): ${detail}. B\xFCndle ALLE Abh\xE4ngigkeiten + Assets inline (data:); kein relativer/bare Import, kein import.meta.url, kein eval/new Function.`
  );
}

// src/main/plugins/artifact/pack.ts
var byPath = (a, b2) => a.path < b2.path ? -1 : a.path > b2.path ? 1 : 0;
async function packPluginArtifact(input) {
  const seen = /* @__PURE__ */ new Set();
  for (const f of input.files) {
    assertArtifactPath(f.path);
    if (f.path === INTEGRITY_FILE || f.path === SIG_FILE) {
      throw new Error(`'${f.path}' darf nicht als Nutzdatei \xFCbergeben werden (wird erzeugt)`);
    }
    if (seen.has(f.path)) throw new Error(`Doppelter Pfad '${f.path}'`);
    seen.add(f.path);
  }
  if (!seen.has(MANIFEST_FILE)) throw new Error(`'${MANIFEST_FILE}' fehlt in den Nutzdateien`);
  const manifestFile = input.files.find((f) => f.path === MANIFEST_FILE);
  if (manifestFile) {
    let rendererRel;
    try {
      rendererRel = JSON.parse(manifestFile.content.toString("utf8"))?.entrypoints?.renderer;
    } catch {
      rendererRel = void 0;
    }
    if (typeof rendererRel === "string") {
      const rf = input.files.find((f) => f.path === rendererRel);
      if (rf) assertSelfContainedEsm(rf.content.toString("utf8"), rendererRel);
    }
  }
  const payload = [...input.files].sort(byPath);
  const entries = payload.map((f) => ({
    path: f.path,
    size: f.content.length,
    sha256: (0, import_node_crypto.createHash)("sha256").update(f.content).digest("hex")
  }));
  const integrity = {
    formatVersion: INTEGRITY_FORMAT_VERSION,
    algorithm: INTEGRITY_ALGORITHM,
    files: entries
  };
  const integrityBytes = canonicalJsonBytes(integrity);
  const signature = (0, import_node_crypto.sign)(null, integrityBytes, input.signKey);
  const sigBytes = canonicalJsonBytes({
    formatVersion: SIG_FORMAT_VERSION,
    algorithm: SIG_ALGORITHM,
    keyId: input.keyId,
    signature: signature.toString("base64")
  });
  const all = [
    ...payload,
    { path: INTEGRITY_FILE, content: integrityBytes },
    { path: SIG_FILE, content: sigBytes }
  ];
  const dir = (0, import_node_fs.mkdtempSync)((0, import_node_path2.join)((0, import_node_os.tmpdir)(), "mgxpack-"));
  try {
    for (const f of all) {
      const abs = (0, import_node_path2.join)(dir, f.path);
      (0, import_node_fs.mkdirSync)((0, import_node_path2.dirname)(abs), { recursive: true });
      (0, import_node_fs.writeFileSync)(abs, f.content);
    }
    const tar = await Promise.resolve().then(() => (init_index_min(), index_min_exports));
    const outPath = (0, import_node_path2.join)(dir, "__artifact.tgz");
    const tarPaths = all.map((f) => f.path).sort();
    await tar.create({ gzip: { level: 9 }, portable: true, cwd: dir, file: outPath }, tarPaths);
    return (0, import_node_fs.readFileSync)(outPath);
  } finally {
    (0, import_node_fs.rmSync)(dir, { recursive: true, force: true });
  }
}

// src/main/plugins/artifact/verify.ts
var import_node_crypto2 = require("node:crypto");
var import_node_zlib = require("node:zlib");
var import_node_stream = require("node:stream");
var import_promises = require("node:stream/promises");
var import_node_fs2 = require("node:fs");
var import_node_path3 = require("node:path");
function perFileCap(path, limits) {
  if (path === SIG_FILE) return limits.maxSigBytes;
  if (path === INTEGRITY_FILE) return limits.maxIntegrityBytes;
  if (path === MANIFEST_FILE) return limits.maxManifestBytes;
  return limits.maxFileBytes;
}
async function gunzipCapped(archive, maxOut) {
  const chunks = [];
  let total = 0;
  const sink = new import_node_stream.Writable({
    write(chunk, _enc, cb) {
      total += chunk.length;
      if (total > maxOut) {
        cb(new ArtifactError("limit-total-size", `Dekomprimierter Inhalt \xFCberschreitet ${maxOut} Bytes`));
        return;
      }
      chunks.push(chunk);
      cb();
    }
  });
  await (0, import_promises.pipeline)(import_node_stream.Readable.from(archive), (0, import_node_zlib.createGunzip)(), sink);
  return Buffer.concat(chunks);
}
async function extractEntries(plainTar, limits) {
  const tar = await Promise.resolve().then(() => (init_index_min(), index_min_exports));
  const files = /* @__PURE__ */ new Map();
  let count = 0;
  let contentTotal = 0;
  try {
    for await (const entry of tar.entries(plainTar)) {
      if (entry.type !== "File") {
        throw new ArtifactError("entry-type", `Eintrag '${entry.path}' ist kein regul\xE4res File (${entry.type})`);
      }
      const pErr = artifactPathError(entry.path, limits);
      if (pErr) throw new ArtifactError("path-invalid", `Eintrag '${entry.path}': ${pErr}`);
      if (files.has(entry.path)) throw new ArtifactError("duplicate-path", `Doppelter Eintrag '${entry.path}'`);
      if (++count > limits.maxFiles) throw new ArtifactError("limit-files", `Mehr als ${limits.maxFiles} Dateien`);
      const cap = perFileCap(entry.path, limits);
      const chunks = [];
      let n = 0;
      for await (const chunk of entry.body) {
        n += chunk.length;
        contentTotal += chunk.length;
        if (n > cap) throw new ArtifactError("limit-file-size", `'${entry.path}' \xFCberschreitet ${cap} Bytes`);
        if (contentTotal > limits.maxTotalUnpackedBytes) {
          throw new ArtifactError("limit-total-size", `Gesamtinhalt \xFCberschreitet ${limits.maxTotalUnpackedBytes} Bytes`);
        }
        chunks.push(Buffer.from(chunk));
      }
      files.set(entry.path, Buffer.concat(chunks));
    }
  } catch (error) {
    if (error instanceof ArtifactError) throw error;
    const reason = error instanceof Error ? error.message : String(error);
    throw new ArtifactError("fileset-mismatch", `Archiv ist nicht lesbar: ${reason}`);
  }
  return files;
}
function readManifest(files) {
  const buf = files.get(MANIFEST_FILE);
  if (!buf) throw new ArtifactError("fileset-mismatch", `'${MANIFEST_FILE}' fehlt im Archiv`);
  const value = parseUtf8Json(buf, "manifest-invalid", MANIFEST_FILE);
  const shape = validateManifest(value);
  if (!shape.valid) throw new ArtifactError("manifest-invalid", `Ung\xFCltiges Manifest: ${shape.errors.join("; ")}`);
  const semantics = validateManifestSemantics(value);
  if (!semantics.valid) throw new ArtifactError("manifest-invalid", `Ung\xFCltiges Manifest: ${semantics.errors.join("; ")}`);
  return value;
}
function assertCompatible(manifest, appVersion) {
  const api = isApiCompatible(manifest.apiVersion);
  if (!api.compatible) {
    throw new ArtifactError(api.kind === "incompatible-api" ? "incompatible-api" : "manifest-invalid", api.reason ?? "API inkompatibel");
  }
  const app = isAppCompatible(manifest.minAppVersion, appVersion);
  if (!app.compatible) {
    throw new ArtifactError(app.kind === "incompatible-app" ? "incompatible-app" : "manifest-invalid", app.reason ?? "App inkompatibel");
  }
}
function assertEntrypointsPresent(manifest, payload) {
  for (const key of ["main", "renderer", "styles"]) {
    const ep = manifest.entrypoints?.[key];
    if (ep && !payload.has(ep)) {
      throw new ArtifactError("entrypoint-missing", `entrypoints.${key} '${ep}' fehlt im Paket`);
    }
  }
}
function writeQuarantine(quarantineDir, files, entries) {
  const root = (0, import_node_path3.resolve)(quarantineDir);
  (0, import_node_fs2.mkdirSync)(root, { recursive: true });
  const write = (rel, buf) => {
    const abs = (0, import_node_path3.resolve)(root, rel);
    if (abs !== root && !abs.startsWith(root + import_node_path3.sep)) {
      throw new ArtifactError("path-invalid", `Pfad verl\xE4sst die Quarant\xE4ne: '${rel}'`);
    }
    (0, import_node_fs2.mkdirSync)((0, import_node_path3.dirname)(abs), { recursive: true });
    (0, import_node_fs2.writeFileSync)(abs, buf);
  };
  for (const e of entries) write(e.path, files.get(e.path));
  write(INTEGRITY_FILE, files.get(INTEGRITY_FILE));
  write(SIG_FILE, files.get(SIG_FILE));
}
function verifyFileMap(files, opts) {
  const limits = opts.limits ?? ARTIFACT_LIMITS;
  const integrityBytes = files.get(INTEGRITY_FILE);
  const sigBytes = files.get(SIG_FILE);
  if (!integrityBytes) throw new ArtifactError("fileset-mismatch", `'${INTEGRITY_FILE}' fehlt`);
  if (!sigBytes) throw new ArtifactError("fileset-mismatch", `'${SIG_FILE}' fehlt`);
  const sigValue = parseUtf8Json(sigBytes, "sig-invalid", SIG_FILE);
  const { envelope, signature } = validateSigEnvelope(sigValue);
  const publicKey = opts.keyring.get(envelope.keyId);
  if (!publicKey) throw new ArtifactError("sig-unknown-key", `Unbekannte keyId '${envelope.keyId}'`);
  if (!(0, import_node_crypto2.verify)(null, integrityBytes, publicKey, signature)) {
    throw new ArtifactError("sig-mismatch", "Signatur passt nicht zu integrity.json");
  }
  const doc = validateIntegrityDoc(parseUtf8Json(integrityBytes, "integrity-invalid", INTEGRITY_FILE), limits);
  const payloadPaths = new Set([...files.keys()].filter((p) => p !== INTEGRITY_FILE && p !== SIG_FILE));
  const listed = new Set(doc.files.map((f) => f.path));
  for (const p of payloadPaths) {
    if (!listed.has(p)) throw new ArtifactError("fileset-mismatch", `Datei '${p}' nicht in integrity.json gelistet`);
  }
  for (const e of doc.files) {
    const buf = files.get(e.path);
    if (!buf) throw new ArtifactError("fileset-mismatch", `In integrity.json gelistete Datei '${e.path}' fehlt`);
    if (buf.length !== e.size) throw new ArtifactError("size-mismatch", `Gr\xF6\xDFe von '${e.path}' weicht ab`);
    if ((0, import_node_crypto2.createHash)("sha256").update(buf).digest("hex") !== e.sha256) {
      throw new ArtifactError("hash-mismatch", `Hash von '${e.path}' weicht ab`);
    }
  }
  const manifest = readManifest(files);
  assertCompatible(manifest, opts.appVersion);
  assertEntrypointsPresent(manifest, payloadPaths);
  return { manifest, files: doc.files };
}
async function verifyPluginArtifact(archive, opts) {
  const limits = opts.limits ?? ARTIFACT_LIMITS;
  if (archive.length > limits.maxArchiveBytes) {
    throw new ArtifactError("archive-too-large", `Archiv \xFCberschreitet ${limits.maxArchiveBytes} Bytes`);
  }
  const headroom = limits.maxFiles * 1024 + 2 * 512;
  const plainTar = await gunzipCapped(archive, limits.maxTotalUnpackedBytes + headroom);
  const files = await extractEntries(plainTar, limits);
  const { manifest, files: entries } = verifyFileMap(files, opts);
  writeQuarantine(opts.quarantineDir, files, entries);
  return {
    id: manifest.id,
    version: manifest.version,
    manifest,
    quarantineDir: (0, import_node_path3.resolve)(opts.quarantineDir),
    files: entries
  };
}
function readPluginDirFiles(dir, limits = ARTIFACT_LIMITS) {
  const root = (0, import_node_path3.resolve)(dir);
  const files = /* @__PURE__ */ new Map();
  let count = 0;
  let total = 0;
  const walk = (abs) => {
    for (const name of (0, import_node_fs2.readdirSync)(abs)) {
      const childAbs = (0, import_node_path3.join)(abs, name);
      const st2 = (0, import_node_fs2.lstatSync)(childAbs);
      if (st2.isSymbolicLink()) throw new ArtifactError("entry-type", `Symlink nicht erlaubt: '${(0, import_node_path3.relative)(root, childAbs).split(import_node_path3.sep).join("/")}'`);
      if (st2.isDirectory()) {
        walk(childAbs);
        continue;
      }
      if (!st2.isFile()) throw new ArtifactError("entry-type", `Kein regul\xE4res File: '${name}'`);
      const rel = (0, import_node_path3.relative)(root, childAbs).split(import_node_path3.sep).join("/");
      const pErr = artifactPathError(rel, limits);
      if (pErr) throw new ArtifactError("path-invalid", `'${rel}': ${pErr}`);
      if (++count > limits.maxFiles) throw new ArtifactError("limit-files", `Mehr als ${limits.maxFiles} Dateien`);
      const cap = rel === SIG_FILE ? limits.maxSigBytes : rel === INTEGRITY_FILE ? limits.maxIntegrityBytes : rel === MANIFEST_FILE ? limits.maxManifestBytes : limits.maxFileBytes;
      if (st2.size > cap) throw new ArtifactError("limit-file-size", `'${rel}' \xFCberschreitet ${cap} Bytes`);
      total += st2.size;
      if (total > limits.maxTotalUnpackedBytes) {
        throw new ArtifactError("limit-total-size", `Gesamtinhalt \xFCberschreitet ${limits.maxTotalUnpackedBytes} Bytes`);
      }
      files.set(rel, (0, import_node_fs2.readFileSync)(childAbs));
    }
  };
  walk(root);
  return files;
}

// src/main/plugins/runtime/keyring.ts
var import_node_crypto3 = require("node:crypto");
var OFFICIAL_KEYS = {
  "mindgraph-release-2026-01": "-----BEGIN PUBLIC KEY-----\nMCowBQYDK2VwAyEAotaSK1jNLSNryc7N5QkfsssLDx5Hs+9GU/frKGhCLSQ=\n-----END PUBLIC KEY-----\n"
};
function keyringFromSpkiMap(map) {
  const keys = /* @__PURE__ */ new Map();
  for (const [keyId, pem] of Object.entries(map)) {
    try {
      keys.set(keyId, (0, import_node_crypto3.createPublicKey)(pem));
    } catch {
    }
  }
  return { get: (id) => keys.get(id) };
}

// src/main/plugins/download.ts
var OWNER_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
var REPO_RE = /^[A-Za-z0-9._-]{1,100}$/;
function parseRepoRef(input) {
  const s = String(input ?? "").trim();
  const m = s.match(/^([^/\s]+)\/([^/\s]+)$/);
  if (!m) throw new ArtifactError("repo-ref-invalid", `Ung\xFCltige Repo-Angabe '${input}' (erwartet owner/repo)`);
  const owner = m[1];
  const repo = m[2].replace(/\.git$/, "");
  if (!OWNER_RE.test(owner) || !REPO_RE.test(repo) || repo === "." || repo === "..") {
    throw new ArtifactError("repo-ref-invalid", `Ung\xFCltige Repo-Angabe '${input}'`);
  }
  return { owner, repo };
}
function parseRepoUrl(url) {
  let u;
  try {
    u = new URL(String(url ?? ""));
  } catch {
    throw new ArtifactError("repo-ref-invalid", `Ung\xFCltige Repo-URL '${url}'`);
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") {
    throw new ArtifactError("repo-ref-invalid", `Repo-URL muss http(s) sein: '${url}'`);
  }
  if (u.hostname.toLowerCase() !== "github.com") {
    throw new ArtifactError("repo-ref-invalid", `Nur github.com-Repo-URLs erlaubt, nicht '${u.hostname}'`);
  }
  const parts = u.pathname.split("/").filter(Boolean);
  if (parts.length < 2) throw new ArtifactError("repo-ref-invalid", `Repo-URL ohne owner/repo: '${url}'`);
  return parseRepoRef(`${parts[0]}/${parts[1]}`);
}

// src/main/plugins/artifact/signCli.ts
var SIGNER_KEY_ID = "mindgraph-release-2026-01";
var POST_VERIFY_APP_VERSION = "9999.0.0";
var SignError = class extends Error {
  constructor(message) {
    super(message);
    this.name = "SignError";
  }
};
var normPem = (pem) => pem.replace(/\r\n/g, "\n").trim();
async function signPlugin(input, deps = {}) {
  const keyId = input.keyId ?? SIGNER_KEY_ID;
  const officialKeys = deps.officialKeys ?? OFFICIAL_KEYS;
  const appVersion = deps.appVersion ?? POST_VERIFY_APP_VERSION;
  const official = officialKeys[keyId];
  if (!official) throw new SignError(`Kein OFFICIAL_KEYS-Eintrag f\xFCr keyId '${keyId}'`);
  const derivedPub = (0, import_node_crypto4.createPublicKey)(input.signKey).export({ type: "spki", format: "pem" }).toString();
  if (normPem(derivedPub) !== normPem(official)) {
    throw new SignError(`Secret-Public-Key \u2260 OFFICIAL_KEYS['${keyId}'] \u2014 falscher Signierschl\xFCssel.`);
  }
  const present = readPluginDirFiles(input.artifactDir, ARTIFACT_LIMITS);
  const manifestBuf = present.get(MANIFEST_FILE);
  if (!manifestBuf) throw new SignError(`${MANIFEST_FILE} fehlt im Artefakt`);
  let manifest;
  try {
    manifest = JSON.parse(manifestBuf.toString("utf8"));
  } catch {
    throw new SignError(`${MANIFEST_FILE} ist kein g\xFCltiges JSON`);
  }
  const schema = validateManifest(manifest);
  if (!schema.valid) throw new SignError(`Manifest ung\xFCltig: ${schema.errors.join("; ")}`);
  const sem = validateManifestSemantics(manifest);
  if (!sem.valid) throw new SignError(`Manifest-Semantik ung\xFCltig: ${sem.errors.join("; ")}`);
  if (manifest.version !== input.expectedVersion) {
    throw new SignError(`manifest.version '${manifest.version}' \u2260 Tag-Version '${input.expectedVersion}'`);
  }
  if (!manifest.repo) throw new SignError("manifest.repo fehlt \u2014 f\xFCr offizielle Signierung erforderlich.");
  const manifestRef = parseRepoUrl(manifest.repo);
  const wantRef = parseRepoRef(input.expectedRepo);
  if (manifestRef.owner.toLowerCase() !== wantRef.owner.toLowerCase() || manifestRef.repo.toLowerCase() !== wantRef.repo.toLowerCase()) {
    throw new SignError(
      `manifest.repo '${manifestRef.owner}/${manifestRef.repo}' \u2260 Input-Repo '${wantRef.owner}/${wantRef.repo}'`
    );
  }
  const expected = /* @__PURE__ */ new Set([MANIFEST_FILE]);
  for (const k2 of ["main", "renderer", "styles"]) {
    const ep = manifest.entrypoints?.[k2];
    if (ep) expected.add(ep);
  }
  for (const e of expected) if (!present.has(e)) throw new SignError(`Erwartete Datei fehlt: '${e}'`);
  for (const p of present.keys()) if (!expected.has(p)) throw new SignError(`Unerwartete Datei im Artefakt: '${p}'`);
  const payloadSet = new Set([...expected].filter((p) => p !== MANIFEST_FILE));
  assertEntrypointsPresent(manifest, payloadSet);
  const files = [...expected].map((p) => ({ path: p, content: present.get(p) }));
  const archive = await packPluginArtifact({ files, signKey: input.signKey, keyId });
  const quarantineDir = (0, import_node_fs3.mkdtempSync)((0, import_node_path4.join)((0, import_node_os2.tmpdir)(), "mgxsign-"));
  try {
    const verified = await verifyPluginArtifact(archive, {
      keyring: keyringFromSpkiMap(officialKeys),
      appVersion,
      quarantineDir
    });
    if (verified.id !== manifest.id || verified.version !== manifest.version) {
      throw new SignError("Post-Verify: id/version des Archivs weichen vom Manifest ab");
    }
  } finally {
    (0, import_node_fs3.rmSync)(quarantineDir, { recursive: true, force: true });
  }
  return archive;
}

// src/main/plugins/artifact/signCli.main.ts
async function main() {
  const pem = process.env.PLUGIN_SIGNING_KEY;
  if (!pem) {
    console.error("::error::PLUGIN_SIGNING_KEY fehlt (Environment release-signing nicht freigegeben?)");
    process.exit(2);
  }
  const artifactDir = process.env.ARTIFACT_DIR;
  const expectedRepo = process.env.PLUGIN_REPO;
  const expectedVersion = process.env.PLUGIN_VERSION;
  const outPath = process.env.OUT_PATH;
  if (!artifactDir || !expectedRepo || !expectedVersion || !outPath) {
    console.error("::error::ARTIFACT_DIR, PLUGIN_REPO, PLUGIN_VERSION, OUT_PATH erforderlich (ENV)");
    process.exit(2);
  }
  let signKey;
  try {
    signKey = (0, import_node_crypto5.createPrivateKey)({ key: pem, format: "pem" });
  } catch {
    console.error("::error::PLUGIN_SIGNING_KEY ist kein g\xFCltiges PEM");
    process.exit(2);
  }
  if (signKey.asymmetricKeyType !== "ed25519") {
    console.error("::error::PLUGIN_SIGNING_KEY ist kein Ed25519-Schl\xFCssel");
    process.exit(2);
  }
  try {
    const archive = await signPlugin({ artifactDir, expectedRepo, expectedVersion, signKey });
    (0, import_node_fs4.writeFileSync)(outPath, archive);
    console.log(`Signiert: ${outPath} (${archive.length} Bytes, repo=${expectedRepo}, v=${expectedVersion})`);
  } catch (err) {
    if (err instanceof SignError || err instanceof ArtifactError) {
      console.error(`::error::Signierung abgelehnt: ${err.message}`);
      process.exit(1);
    }
    console.error("::error::Signierung fehlgeschlagen:", err instanceof Error ? err.message : String(err));
    process.exit(1);
  }
}
void main();
