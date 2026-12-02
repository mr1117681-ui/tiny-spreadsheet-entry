// Tiny spreadsheet evaluator: make.fun formula subset v1 (kit SPEC.md).
// Reads $MAKEFUN_INPUT_DIR/<id>/workbook.txt, writes <id>/values.txt.
// A value is [kind, data]: 'n' number, 's' text, 'b' boolean, 'e' error, 'z' blank.
// Errors are thrown as values and caught at cell boundaries.
import { readFileSync, mkdirSync, writeFileSync, readdirSync } from 'node:fs';
const IN = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const OUT = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const Num = (v) => ['n', v], Str = (v) => ['s', v], Bol = (v) => ['b', v], Err = (c) => ['e', c], BLANK = ['z', 0];
const fail = (c) => { throw Err(c); };
const NT = /^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?%?$/;
function toNum(v) {
  if (v[0] === 'e') throw v;
  if (v[0] === 'n') return v;
  if (v[0] === 'b') return Num(v[1] ? 1 : 0);
  if (v[0] === 'z') return Num(0);
  const s = v[1].trim();
  if (!NT.test(s)) fail('#VALUE!');
  const p = s.endsWith('%');
  return Num(Number(p ? s.slice(0, -1) : s) / (p ? 100 : 1));
}
function toTxt(v) {
  if (v[0] === 'e') throw v;
  if (v[0] === 's') return v;
  if (v[0] === 'z') return Str('');
  if (v[0] === 'b') return Str(v[1] ? 'TRUE' : 'FALSE');
  return Str(String(Number(v[1].toPrecision(15))));
}
function toBool(v) {
  if (v[0] === 'e') throw v;
  if (v[0] === 'b') return v;
  if (v[0] === 'n') return Bol(v[1] !== 0);
  if (v[0] === 'z') return Bol(false);
  const l = v[1].toLowerCase();
  return l === 'true' ? Bol(true) : l === 'false' ? Bol(false) : fail('#VALUE!');
}
const toInt = (v) => Num(Math.trunc(toNum(v)[1]));

// Parser (Pratt). Precedence: comparison 1, & 2, + - 3, * / 4, ^ 5, all left
// assoc; postfix % and prefix sign bind tighter than ^, so -2^2 is 4.
const PREC = { '<=': 1, '>=': 1, '<>': 1, '=': 1, '<': 1, '>': 1, '&': 2, '+': 3, '-': 3, '*': 4, '/': 4, '^': 5 };
function parse(src) {
  let i = 0;
  const ws = () => { while (src[i] === ' ' || src[i] === '\t') i++; };
  const at = (s) => { ws(); return src.startsWith(s, i) ? (i += s.length, true) : false; };
  const refTok = () => {
    const m = /^\$?([A-Za-z])\$?(\d+)/.exec(src.slice(i));
    if (!m) return null;
    i += m[0].length;
    return ['ref', m[1].toUpperCase().charCodeAt(0) - 65, +m[2]];
  };
  function prim() {
    ws();
    const num = /^\d+(?:\.\d*)?|^\.\d+/.exec(src.slice(i));
    if (num) { i += num[0].length; return Num(Number(num[0])); }
    const str = /^"((?:""|[^"])*)"/.exec(src.slice(i));
    if (str) { i += str[0].length; return Str(str[1].replace(/""/g, '"')); }
    if (src[i] === '(') { i++; const x = expr(0); at(')'); return ['grp', x]; }
    const ref = refTok();
    if (ref) {
      if (at(':')) {
        const b = refTok();
        return ['rng', Math.min(ref[1], b[1]), Math.min(ref[2], b[2]), Math.max(ref[1], b[1]), Math.max(ref[2], b[2])];
      }
      return ref;
    }
    const word = /^[A-Za-z]+/.exec(src.slice(i));
    if (word) {
      i += word[0].length;
      const up = word[0].toUpperCase();
      if (up === 'TRUE' || up === 'FALSE') return Bol(up === 'TRUE');
      if (at('(')) {
        const args = [];
        if (!at(')')) {
          for (;;) { args.push(expr(0)); if (!at(',')) break; }
          at(')');
        }
        return ['call', up, args];
      }
    }
    return ['bad'];
  }
  function unary() {
    if (at('-')) return ['neg', unary()];
    if (at('+')) return ['pos', unary()];
    let n = prim();
    while (at('%')) n = ['pct', n];
    return n;
  }
  function expr(min) {
    let l = unary();
    for (;;) {
      ws();
      let op = null;
      for (const o in PREC) if (PREC[o] >= min && src.startsWith(o, i)) { op = o; break; }
      if (!op) return l;
      i += op.length;
      l = ['bin', op, l, expr(PREC[op] + 1)];
    }
  }
  return expr(0);
}

// Compare: a blank takes the other side's type (0, "" or FALSE); types order
// number < text < boolean; text compares case-insensitively.
const ZV = { n: 0, s: '', b: false };
function cmp(a, b) {
  if (a[0] === 'e') throw a;
  if (b[0] === 'e') throw b;
  if (a[0] === 'z') a = [b[0], ZV[b[0]]];
  if (b[0] === 'z') b = [a[0], ZV[a[0]]];
  const rk = (t) => 'nsb'.indexOf(t);
  if (rk(a[0]) !== rk(b[0])) return rk(a[0]) - rk(b[0]);
  if (a[0] === 'n') return a[1] - b[1];
  if (a[0] === 's') {
    const x = a[1].toLowerCase(), y = b[1].toLowerCase();
    return x === y ? 0 : x < y ? -1 : 1;
  }
  return (a[1] ? 1 : 0) - (b[1] ? 1 : 0);
}
function arith(op, a, b) {
  if (op === '&') return Str(toTxt(a)[1] + toTxt(b)[1]);
  if (op === '=' || op === '<>' || op === '<' || op === '>' || op === '<=' || op === '>=') {
    const c = cmp(a, b);
    return Bol({ '=': c === 0, '<>': c !== 0, '<': c < 0, '>': c > 0, '<=': c <= 0, '>=': c >= 0 }[op]);
  }
  const x = toNum(a)[1], y = toNum(b)[1];
  let v;
  if (op === '+') v = x + y;
  else if (op === '-') v = x - y;
  else if (op === '*') v = x * y;
  else if (op === '/') {
    if (!y) fail('#DIV/0!');
    v = x / y;
  } else {
    if (!x) {
      if (!y) fail('#NUM!');
      if (y < 0) fail('#DIV/0!');
    }
    v = Math.pow(x, y);
    if (Number.isNaN(v)) fail('#NUM!');
  }
  return Number.isFinite(v) ? Num(v) : fail('#NUM!');
}
// Lookup for VLOOKUP/MATCH: blanks, errors and other-typed cells skipped.
// Type 0: first equal. Type 1: last at or below, stop at first above.
// Type -1: last at or above, stop at first below.
function lookup(val, cells, type) {
  let found = -1;
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i];
    if (c[0] === 'z' || c[0] === 'e' || c[0] !== val[0]) continue;
    const d = cmp(c, val);
    if (type === 0) { if (!d) return i; }
    else if (type === 1) { if (d > 0) break; found = i; }
    else { if (d < 0) break; found = i; }
  }
  return found;
}
function ev(n, sh) {
  switch (n[0]) {
    case 'n': case 's': case 'b': return n;
    case 'bad': fail('#NAME?');
    case 'ref': return cellVal(n[1], n[2], sh);
    case 'rng': fail('#VALUE!');
    case 'grp': case 'pos': return ev(n[1], sh);
    case 'neg': return Num(-toNum(ev(n[1], sh))[1]);
    case 'pct': return Num(toNum(ev(n[1], sh))[1] / 100);
    case 'bin': {
      const l = ev(n[2], sh);
      if (l[0] === 'e') throw l;
      return arith(n[1], l, ev(n[3], sh));
    }
    case 'call': return callFn(n[1], n[2], sh);
  }
  fail('#VALUE!');
}

// Functions.
const box = (t) => [t[1], t[2], t[0] === 'rng' ? t[3] - t[1] + 1 : 1, t[0] === 'rng' ? t[4] - t[2] + 1 : 1];
const ei = (a, sh) => toInt(ev(a, sh));
function cellsOf(a, sh) {
  const out = [];
  if (a[0] === 'ref') out.push(cellVal(a[1], a[2], sh));
  else for (let r = a[2]; r <= a[4]; r++) for (let c = a[1]; c <= a[3]; c++) out.push(cellVal(c, r, sh));
  return out;
}
function agg(name, args, sh) {
  if (!args.length) fail('#VALUE!');
  let sum = 0, cnt = 0, mn = Infinity, mx = -Infinity, out = '';
  const take = (v) => { sum += v; cnt++; if (v < mn) mn = v; if (v > mx) mx = v; };
  for (const a of args) {
    const isRef = a[0] === 'ref' || a[0] === 'rng';
    let vals;
    if (isRef) vals = cellsOf(a, sh);
    else if (name === 'COUNT') { try { vals = [ev(a, sh)]; } catch { continue; } }
    else vals = [ev(a, sh)];
    for (const v of vals) {
      if (name === 'COUNT') {
        if (isRef) { if (v[0] === 'n') cnt++; }
        else if (v[0] === 'n' || v[0] === 'b' || v[0] === 's' && NT.test(v[1].trim())) cnt++;
        continue;
      }
      if (v[0] === 'e') throw v;
      if (name === 'CONCAT') { out += toTxt(v)[1]; continue; }
      if (isRef) { if (v[0] === 'n') take(v[1]); continue; }
      take(toNum(v)[1]);
    }
  }
  if (name === 'COUNT') return Num(cnt);
  if (name === 'CONCAT') return Str(out);
  if (name === 'SUM') return Number.isFinite(sum) ? Num(sum) : fail('#NUM!');
  if (name === 'AVERAGE') {
    if (!cnt) fail('#DIV/0!');
    const v = sum / cnt;
    return Number.isFinite(v) ? Num(v) : fail('#NUM!');
  }
  return Num(cnt ? (name === 'MIN' ? mn : mx) : 0);
}
const dayMs = (y, m, d) => { const t = new Date(0); t.setUTCFullYear(y, m, d); return t.getTime(); };
const EPOCH = dayMs(1899, 11, 30);
function callFn(name, args, sh) {
  if (name === 'SUM' || name === 'AVERAGE' || name === 'MIN' || name === 'MAX' || name === 'COUNT' || name === 'CONCAT') return agg(name, args, sh);
  if (name === 'IF') {
    if (args.length < 2 || args.length > 3) fail('#VALUE!');
    return toBool(ev(args[0], sh))[1] ? ev(args[1], sh) : args.length === 3 ? ev(args[2], sh) : Bol(false);
  }
  if (name === 'VLOOKUP') {
    if (args.length < 3 || args.length > 4) fail('#VALUE!');
    const v = ev(args[0], sh);
    if (v[0] === 'e') throw v;
    if (v[0] === 'z') fail('#N/A');
    const t = args[1];
    if (t[0] !== 'ref' && t[0] !== 'rng') fail('#VALUE!');
    const col = ei(args[2], sh)[1];
    let ap = true;
    if (args.length === 4) ap = toBool(ev(args[3], sh))[1];
    if (col < 1) fail('#VALUE!');
    const [c0, r0, w, h] = box(t);
    if (col > w) fail('#REF!');
    const first = [];
    for (let r = 0; r < h; r++) first.push(cellVal(c0, r0 + r, sh));
    const row = lookup(v, first, ap ? 1 : 0);
    return row < 0 ? fail('#N/A') : cellVal(c0 + col - 1, r0 + row, sh);
  }
  if (name === 'INDEX') {
    if (args.length < 2 || args.length > 3) fail('#VALUE!');
    const t = args[0];
    if (t[0] !== 'ref' && t[0] !== 'rng') fail('#VALUE!');
    const [c0, r0, w, h] = box(t);
    let row, col;
    if (args.length === 2) {
      const a = ei(args[1], sh)[1];
      if (h === 1 && w > 1) { row = 1; col = a; } else { row = a; col = 1; }
    } else {
      row = ei(args[1], sh)[1];
      col = ei(args[2], sh)[1];
    }
    if (row < 1 || col < 1) fail('#VALUE!');
    if (row > h || col > w) fail('#REF!');
    return cellVal(c0 + col - 1, r0 + row - 1, sh);
  }
  if (name === 'MATCH') {
    if (args.length < 2 || args.length > 3) fail('#VALUE!');
    const v = ev(args[0], sh);
    if (v[0] === 'e') throw v;
    if (v[0] === 'z') fail('#N/A');
    const t = args[1];
    if (t[0] !== 'ref' && t[0] !== 'rng') fail('#VALUE!');
    let type = 1;
    if (args.length === 3) type = Math.sign(ei(args[2], sh)[1]);
    const [c0, r0, w, h] = box(t);
    if (h > 1 && w > 1) fail('#N/A');
    const i = lookup(v, cellsOf(t, sh), type);
    return i < 0 ? fail('#N/A') : Num(i + 1);
  }
  if (name === 'LEFT' || name === 'RIGHT') {
    if (args.length < 1 || args.length > 2) fail('#VALUE!');
    const s = toTxt(ev(args[0], sh))[1];
    let n = 1;
    if (args.length === 2) n = ei(args[1], sh)[1];
    if (n < 0) fail('#VALUE!');
    return Str(name === 'LEFT' ? s.slice(0, n) : n ? s.slice(-n) : '');
  }
  if (name === 'LEN') {
    if (args.length !== 1) fail('#VALUE!');
    return Num(toTxt(ev(args[0], sh))[1].length);
  }
  if (name === 'DATE') {
    if (args.length !== 3) fail('#VALUE!');
    const y = ei(args[0], sh)[1], m = ei(args[1], sh)[1], d = ei(args[2], sh)[1];
    if (y < 1900 || y > 9999) fail('#NUM!');
    const s = Math.round((dayMs(y, m - 1, d) - EPOCH) / 864e5);
    return s < 61 || s > 2958465 ? fail('#NUM!') : Num(s);
  }
  if (name === 'YEAR' || name === 'MONTH' || name === 'DAY') {
    if (args.length !== 1) fail('#VALUE!');
    const s = Math.floor(toNum(ev(args[0], sh))[1]);
    if (s < 61 || s > 2958465) fail('#NUM!');
    const t = new Date(EPOCH + s * 864e5);
    return Num(name === 'YEAR' ? t.getUTCFullYear() : name === 'MONTH' ? t.getUTCMonth() + 1 : t.getUTCDate());
  }
  fail('#NAME?');
}

// Workbook: literal cells hold values, formula cells hold ASTs.
function cellVal(c, r, sh) { return evalCell(c + ',' + r, sh); }
function evalCell(key, sh) {
  if (sh.vals.has(key)) return sh.vals.get(key);
  if (sh.cyc.has(key)) return Err('#CIRC!');
  const node = sh.cells.get(key);
  if (!node) return BLANK;
  if (node[0] === 'n' || node[0] === 's' || node[0] === 'b') return node;
  let v;
  try { v = ev(node, sh); } catch (e) { v = Array.isArray(e) ? e : Err('#VALUE!'); }
  sh.vals.set(key, v);
  return v;
}
// Every reference or range a formula names, as cell keys.
function refs(n, f) {
  if (!Array.isArray(n)) return;
  if (n[0] === 'ref') { f(n[1], n[2]); return; }
  if (n[0] === 'rng') {
    for (let r = n[2]; r <= n[4]; r++) for (let c = n[1]; c <= n[3]; c++) f(c, r);
    return;
  }
  for (const x of n) refs(x, f);
}
function loadSheet(text) {
  const sh = { cells: new Map(), vals: new Map(), cyc: new Set(), order: [] };
  for (const line of text.split('\n')) {
    if (!line) continue;
    const t = line.indexOf('\t');
    const m = /^([A-Z])([0-9]+)$/.exec(line.slice(0, t));
    const key = (m[1].charCodeAt(0) - 65) + ',' + (+m[2]);
    const c = line.slice(t + 1);
    if (c[0] === '=') { sh.cells.set(key, parse(c.slice(1))); sh.order.push(key); }
    else if (c[0] === "'") sh.cells.set(key, Str(c.slice(1)));
    else if (c === 'TRUE') sh.cells.set(key, Bol(true));
    else if (c === 'FALSE') sh.cells.set(key, Bol(false));
    else if (/^-?\d+(\.\d+)?$/.test(c)) sh.cells.set(key, Num(Number(c)));
    else sh.cells.set(key, Str(c));
  }
  // A formula cell is on a cycle when its reference graph reaches itself.
  const fset = new Set(sh.order);
  const deps = (key) => {
    const s = new Set();
    refs(sh.cells.get(key), (a, b) => { const k = a + ',' + b; if (fset.has(k)) s.add(k); });
    return s;
  };
  for (const key of sh.order) {
    const seen = new Set([key]);
    const stack = [...deps(key)];
    while (stack.length) {
      const k = stack.pop();
      if (k === key) { sh.cyc.add(key); break; }
      if (seen.has(k)) continue;
      seen.add(k);
      for (const e of deps(k)) stack.push(e);
    }
  }
  return sh;
}
function fmt(v) {
  if (v[0] === 'n') return String(v[1]);
  if (v[0] === 's') return JSON.stringify(v[1]);
  if (v[0] === 'b') return v[1] ? 'TRUE' : 'FALSE';
  if (v[0] === 'e') return v[1];
  return '0';
}
for (const id of readdirSync(IN).sort()) {
  const sh = loadSheet(readFileSync(IN + '/' + id + '/workbook.txt', 'utf8'));
  const lines = [];
  for (const key of sh.order) {
    const [c, r] = key.split(',');
    lines.push(String.fromCharCode(65 + +c) + r + '\t' + fmt(evalCell(key, sh)));
  }
  mkdirSync(OUT + '/' + id, { recursive: true });
  writeFileSync(OUT + '/' + id + '/values.txt', lines.join('\n') + '\n');
}
