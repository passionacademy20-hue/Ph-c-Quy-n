// node test/engine.test.js
const assert = require('assert'), X = require('../js/engine.js');
function perft(b, s, d) {
  const l = X.legal(b, s); if (d === 1) return l.length;
  let n = 0;
  for (const m of l) { const f = (m / 90) | 0, t = m % 90, q = b[t]; b[t] = b[f]; b[f] = 0; n += perft(b, -s, d - 1); b[f] = b[t]; b[t] = q; }
  return n;
}
[44, 1920, 79666, 3290240].forEach((n, i) => assert.strictEqual(perft(X.start(), 1, i + 1), n));
console.log('perft 1-4 đúng');
const mv = (r, c, r2, c2) => (r * 9 + c) * 90 + r2 * 9 + c2;
assert.strictEqual(X.notation(X.start(), mv(7, 7, 7, 4)), 'Pháo 2 bình 5');
assert.strictEqual(X.notation(X.start(), mv(0, 7, 2, 6)), 'Mã 8 tấn 7');
// Chiếu bí trong 1 nước: AI phải thấy
let b = X.parse('4k4/R8/9/9/9/9/9/9/8R/3K5');
let r = X.think(b, 1, { ms: 800 });
{ const f = (r.move / 90) | 0; b[r.move % 90] = b[f]; b[f] = 0; assert.strictEqual(X.legal(b, -1).length, 0); assert(X.inCheck(b, -1)); }
// Lộ mặt tướng
b = X.parse('4k4/9/9/9/4R4/9/9/9/4K4');
assert(X.legal(b, 1).filter(m => ((m / 90) | 0) === 40).every(m => m % 9 === 4));
// Trường chiếu: Xe đỏ chiếu mãi => Đỏ thua
const g = new X.Game(); g.b = X.parse('3k5/9/9/9/9/9/9/9/3R5/5K3'); g.turn = -1; g.keys = ['x'];
for (const m of [mv(0, 3, 0, 4), mv(8, 3, 8, 4), mv(0, 4, 0, 3), mv(8, 4, 8, 3)]) g.legal().includes(m) || assert.fail('nước sai ' + m), g.play(m);
for (let i = 0; i < 3 && !g.result; i++) for (const m of [mv(0, 3, 0, 4), mv(8, 3, 8, 4), mv(0, 4, 0, 3), mv(8, 4, 8, 3)]) if (!g.result) g.play(m);
assert.strictEqual(g.result.win, -1);
// AI không tiếp tục chiếu lặp lại
{ const q = new X.Game(); q.b = X.parse('3k5/9/9/9/9/9/9/9/3R5/5K3'); q.turn = -1; q.keys = ['x'];
  for (const m of [mv(0, 3, 0, 4), mv(8, 3, 8, 4), mv(0, 4, 0, 3), mv(8, 4, 8, 3), mv(0, 3, 0, 4)]) q.play(m);
  assert(q.repeats().includes(mv(8, 3, 8, 4))); }
// Hoàn tác khôi phục nguyên trạng, và AI mạnh thắng AI yếu
const h = new X.Game(); let n = 0;
while (!h.result && n++ < 160) {
  const o = h.turn > 0 ? { ms: 150 } : { depth: 1, noise: 60, ms: 100 };
  const q = X.think(h.b, h.turn, { ...o, avoid: h.repeats() }); assert(h.legal().includes(q.move)); h.play(q.move);
}
console.log('Tự đấu:', h.log.length, 'nước', h.result); assert(h.result && h.result.win === 1);
while (h.log.length) h.undo(); assert.deepStrictEqual(h.b, X.start());
r = X.think(X.start(), 1, { ms: 2500 }); console.log('Khai cuộc:', X.notation(X.start(), r.move), 'sâu', r.depth, 'nút', r.nodes);
console.log('OK');
