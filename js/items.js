// Trang bị: sinh ngẫu nhiên vô hạn phẩm chất, dòng thuộc tính, chi phí nâng cấp.
import { S, rand, pick, fmt, pct } from './util.js';

export const SLOTS = { weapon: 'Vũ khí', helm: 'Mũ lông chim', armor: 'Giáp', boots: 'Giày', ring: 'Nhẫn', charm: 'Bùa hộ mệnh' };
export const KINDS = {
  kiem: { n: 'Kiếm', r: 3, arc: 1.25, rate: 2.3, m: 1, d: 'Cân bằng, chém nhanh ba nhịp' },
  giao: { n: 'Giáo', r: 4.6, arc: .5, rate: 1.95, m: 1.25, d: 'Tầm xa, đâm xuyên hàng' },
  riu: { n: 'Rìu', r: 3.4, arc: 2.1, rate: 1.35, m: 1.95, d: 'Chậm mà nặng, hất văng quái' },
  no: { n: 'Nỏ', r: 10.5, arc: 0, rate: 2, m: .85, d: 'Bắn xa, phẩm càng cao càng nhiều tên' },
};
const TIER = [['Thường', '#d8d2c4'], ['Tốt', '#5fd07a'], ['Hiếm', '#4aa8ff'], ['Sử Thi', '#c77bff'], ['Huyền Thoại', '#ffa62b'], ['Thần Thoại', '#ff4d5e']];
const STAR = ['#ff4d5e', '#38f0d0', '#ff7ae0', '#fff27a', '#8ab4ff', '#9dff6a'];
export const tierName = t => t < 6 ? TIER[t][0] : 'Thần Thoại ★' + (t - 5);
export const tierCol = t => t < 6 ? TIER[t][1] : STAR[(t - 5) % 6];
const BASE = {
  kiem: ['Kiếm Đồng', 'Kiếm Lạc Việt', 'Kiếm Thuận Thiên'], giao: ['Giáo Tre', 'Giáo Đông Sơn', 'Giáo Thánh Gióng'],
  riu: ['Rìu Đá', 'Rìu Thạch Sanh', 'Rìu Lôi Công'], no: ['Nỏ Tre', 'Nỏ Cổ Loa', 'Nỏ Liên Châu'],
  helm: ['Mũ Lông Vịt', 'Mũ Chim Lạc', 'Mũ Hùng Vương'], armor: ['Giáp Vỏ Cây', 'Giáp Đồng', 'Giáp Vảy Rồng'],
  boots: ['Dép Cỏ', 'Hài Da', 'Hài Vạn Dặm'], ring: ['Nhẫn Ốc', 'Nhẫn Ngọc Trai', 'Nhẫn Kim Quy'], charm: ['Bùa Gỗ', 'Vuốt Cọp', 'Trứng Tiên Rồng'],
};
const EPI = ['Sương Sớm', 'Gió Ngàn', 'Lửa Thiêng', 'Sấm Động', 'Trăng Khuyết', 'Sóng Dữ', 'Đại Ngàn', 'Bất Diệt', 'Tiên Dung', 'Âu Cơ', 'Lạc Long', 'Sơn Tinh', 'Thủy Tinh', 'Phù Đổng', 'Vô Song', 'Hoàng Hôn'];
export const AFF = {
  atkP: ['Sát thương', .06], hpP: ['Máu', .07], crit: ['Tỉ lệ chí mạng', .035], cdmg: ['Sát thương chí mạng', .12], leech: ['Hút máu', .012],
  spd: ['Tốc đánh', .04], burn: ['Tỉ lệ thiêu đốt', .06], chain: ['Tỉ lệ sét lan', .05], frost: ['Tỉ lệ đóng băng', .04], gold: ['Vàng nhận', .1], cdr: ['Hồi chiêu nhanh', .04],
};
const KEYS = Object.keys(AFF);
let uid = Date.now();
export function rollTier(luck = 0) { let t = 0, p = .3 + luck; while (Math.random() < Math.min(.8, p) && t < 200) { t++; p = .27 + luck * .35; } return t; }
export function makeItem(lv, tier, slot, kind) {
  slot = slot || pick(['weapon', 'weapon', 'helm', 'armor', 'boots', 'ring', 'charm']);
  if (slot === 'weapon') kind = kind || pick(Object.keys(KINDS));
  const b = BASE[kind || slot], it = { id: ++uid, slot, kind, lv: Math.max(1, lv), t: tier, p: 0, q: rand(.9, 1.1), a: [] };
  it.n = b[Math.min(2, tier >> 1)] + (tier > 0 ? ' ' + pick(EPI) : '');
  for (let i = 0; i < Math.min(5, tier + (Math.random() < .4 ? 1 : 0)); i++) addAff(it);
  return it;
}
function addAff(it) { const k = pick(KEYS.filter(k => !it.a.some(a => a[0] === k))); it.a.push([k, +rand(.8, 1.2).toFixed(2)]); }
export const affVal = (it, a) => AFF[a[0]][1] * a[1] * (1 + .25 * it.t);
const MAIN = { weapon: [9, 0, 0], helm: [0, 26, 3], armor: [0, 42, 6], boots: [0, 18, 3], ring: [3, 10, 0], charm: [2.4, 20, 0] };
export function itemStats(it) {
  const k = S(it.lv) * (1 + .3 * it.t) * (1 + .08 * it.p) * it.q * (1 + .25 * (it.ev || 0)), m = MAIN[it.slot];
  return { atk: m[0] * k, hp: m[1] * k, def: m[2] * k };
}
export function score(it) {
  if (!it) return 0; const s = itemStats(it); let m = 1; for (const a of it.a) m += affVal(it, a) * .8;
  return (s.atk * 6 + s.hp + s.def * 4) * m;
}
// Giá tính theo cấp nhân vật (nếu cao hơn cấp món đồ) vì cấp cường hóa được kế thừa khi thay đồ.
let costLv = 1; export const setCostLv = l => { costLv = l; };
export const enhCost = it => Math.ceil(14 * S(Math.max(costLv, it.lv)) * Math.pow(1 + it.p, 1.55));
export const ascCost = it => Math.ceil(it.god ? 24 * Math.pow(it.t - 5, 1.5) : 10 * Math.pow(it.t + 1, 1.7));
export const sellVal = it => Math.ceil(6 * S(it.lv) * (1 + it.t * .8) + (it.p ? 14 * S(it.lv) * Math.pow(it.p, 2.4) * .2 : 0));
export function ascend(it) { it.t++; if (it.a.length < 5) addAff(it); }
export function statLines(it) {
  const s = itemStats(it), o = []; if (s.atk) o.push(['Công', '+' + fmt(s.atk)]); if (s.hp) o.push(['Máu', '+' + fmt(s.hp)]); if (s.def) o.push(['Thủ', '+' + fmt(s.def)]);
  for (const a of it.a) o.push([AFF[a[0]][0], '+' + pct(affVal(it, a))]); return o;
}

// ---------- Cường hóa bộ: tính theo món thấp nhất trong đủ 6 ô; b = phần công và máu cộng thêm, lấy mốc cao nhất, không cộng dồn ----------
export const SETFX = [{ at: 7, n: 'Ngọc Quang', c: '#92f5dc', d: 'Trận ngọc dưới chân, ánh sáng chạy dọc giáp', b: .05 }, { at: 9, n: 'Tử Điện', c: '#b9a2ff', d: 'Hai dải linh khí tím quấn quanh người, bước chân phát sáng', b: .1 }, { at: 12, n: 'Kim Long Hộ Thể', c: '#ffd766', d: 'Rồng vàng cuộn quanh thân', b: .18 }];
export function setInfo(eq) { const ks = Object.keys(SLOTS), low = Math.min(...ks.map(k => eq[k] ? eq[k].p : -1)), st = SETFX.filter(s => low >= s.at).length, nx = SETFX[st]; return { low, st, nx, b: SETFX[st - 1]?.b || 0, miss: nx ? ks.filter(k => !eq[k] || eq[k].p < nx.at) : [] }; }

// ---------- Thần khí: sở hữu vĩnh viễn, cấp luôn theo nhân vật ----------
export const GODS = {
  thuanthien: { n: 'Thuận Thiên Kiếm', slot: 'weapon', kind: 'kiem', c: '#ffc93a', fx: 'Kiếm khí vàng xuyên mọi kẻ địch phía trước', a: ['atkP', 'crit', 'cdmg', 'leech', 'spd'], lore: 'Gươm báu Long Vương cho Lê Lợi mượn, hoàn lại ở hồ Gươm.' },
  auco: { n: 'Kiếm Tiên Âu Cơ', slot: 'weapon', kind: 'kiem', c: '#ff7ac8', fx: 'Gọi phượng hoàng bay xuyên trận, mỗi lần hồi 4% máu', a: ['atkP', 'leech', 'spd', 'cdr', 'hpP'], lore: 'Rèn từ lông tiên của mẹ Âu Cơ.' },
  thachsanh: { n: 'Rìu Thần Thạch Sanh', slot: 'weapon', kind: 'riu', c: '#ff8a2a', fx: 'Bổ nứt đất, đá nhọn trồi lên thành hàng', a: ['atkP', 'cdmg', 'leech', 'hpP', 'crit'], lore: 'Chiếc rìu đã hạ Chằn Tinh và Đại Bàng.' },
  loicong: { n: 'Búa Thiên Lôi', slot: 'weapon', kind: 'riu', c: '#6aa8ff', fx: 'Giáng sét xuống nhiều kẻ địch cùng lúc', a: ['atkP', 'chain', 'crit', 'cdmg', 'cdr'], lore: 'Lưỡi búa của Thần Sấm rơi xuống trần gian.' },
  phudong: { n: 'Roi Sắt Phù Đổng', slot: 'weapon', kind: 'giao', c: '#ff5030', fx: 'Dựng ba cột lửa thiêu đốt phía trước', a: ['atkP', 'burn', 'hpP', 'cdmg', 'spd'], lore: 'Roi sắt Thánh Gióng dùng đánh giặc Ân.' },
  thuytinh: { n: 'Đinh Ba Thủy Tinh', slot: 'weapon', kind: 'giao', c: '#3ac8ff', fx: 'Băng nhọn mọc quanh người, làm chậm kẻ địch', a: ['atkP', 'frost', 'crit', 'cdr', 'hpP'], lore: 'Vũ khí Thủy Tinh dâng nước đánh Sơn Tinh.' },
  kimquy: { n: 'Nỏ Thần Kim Quy', slot: 'weapon', kind: 'no', c: '#2af0c0', fx: 'Mười mũi tên tự tìm mục tiêu', a: ['atkP', 'spd', 'crit', 'cdmg', 'chain'], lore: 'Lẫy nỏ làm từ móng Rùa Vàng, một phát ngàn tên.' },
  longquan: { n: 'Nỏ Lạc Long Quân', slot: 'weapon', kind: 'no', c: '#8aff4a', fx: 'Bắn ra rồng xanh cắn xé liên tục', a: ['atkP', 'crit', 'leech', 'burn', 'spd'], lore: 'Cánh nỏ uốn từ sừng Rồng tổ.' },
  mu: { n: 'Mũ Lông Chim Hùng Vương', slot: 'helm', c: '#ffc93a', fx: 'Vòng hào quang trống đồng sau lưng', a: ['hpP', 'crit', 'cdr', 'atkP', 'gold'], lore: 'Mười ba lông chim Lạc của vua dựng nước.' },
  giap: { n: 'Giáp Sắt Phù Đổng', slot: 'armor', c: '#ff7a3a', fx: 'Mọc đôi cánh thần', a: ['hpP', 'leech', 'cdmg', 'atkP', 'frost'], lore: 'Bộ giáp cả làng Gióng góp sắt để rèn.' },
  hai: { n: 'Hài Vạn Dặm', slot: 'boots', c: '#5af0ff', fx: 'Chạy nhanh hơn 20%', a: ['spd', 'hpP', 'cdr', 'crit', 'gold'], lore: 'Một bước đi vạn dặm.' },
  nhan: { n: 'Nhẫn Ngọc Mỵ Châu', slot: 'ring', c: '#ff9ae0', fx: 'Tích linh khí Hóa Thần nhanh gấp rưỡi', a: ['crit', 'cdmg', 'atkP', 'leech', 'chain'], lore: 'Ngọc trai kết từ giọt nước mắt.' },
  trung: { n: 'Trứng Rồng Trăm Con', slot: 'charm', c: '#9aff7a', fx: 'Hóa Thần kéo dài thêm 5 giây', a: ['atkP', 'hpP', 'cdr', 'burn', 'spd'], lore: 'Một trong trăm trứng của Âu Cơ chưa nở.' },
};
export const makeGod = k => ({ id: ++uid, god: k, slot: GODS[k].slot, kind: GODS[k].kind, n: GODS[k].n, lv: 1, t: 6, p: 0, q: 1.35, a: GODS[k].a.map(x => [x, 1]) });
export const colOf = it => it?.god ? GODS[it.god].c : tierCol(it?.t || 0);
export const nameOf = it => it.god ? 'Thần Khí' + (it.t > 6 ? ' ★' + (it.t - 6) : '') : tierName(it.t);
export const nextName = it => it.god ? 'Thần Khí ★' + (it.t - 5) : tierName(it.t + 1);
export const sealCost = own => Math.min(8, 1 + own);
