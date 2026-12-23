/**
 * MẦM KHOA HỌC – MÁY CHỦ XẾP HẠNG THÁCH ĐẤU (Google Apps Script, dự án RIÊNG, không đụng vào Apps Script cũ)
 * Lưu kết quả các trận thách đấu, trả về:
 *   - bảng xếp hạng chung của mỗi mã thách đấu (cả lớp),
 *   - thống kê phần hổng chung của lớp sau trận,
 *   - điểm rank, hạng (Đồng → Đại Cao Thủ) và top 10 mỗi khối của mỗi trường.
 * Học sinh chỉ tải về đúng phần cần hiển thị, không tải toàn bộ kết quả.
 * Cách cài và cách cập nhật lên bản mới (không mất dữ liệu): xem tệp HUONG-DAN-XEP-HANG.md đi kèm.
 * Bản 3 (23/12/2026): rank gắn với máy (pid) + trường + họ tên; đổi lớp, lên lớp vẫn giữ rank. Đổi máy phải dùng MÃ ĐỔI THIẾT BỊ lấy ở máy cũ.
 * Không chia mùa: điểm rank cộng dồn mãi, không tụt hạng khi sang học kì hay năm học mới.
 * Bản 4 (23/12/2026): tự học đủ 4 bước có tiến bộ +10 (tối đa +30/ngày); trận 2 bạn thắng +30, thua +10, hòa +20;
 *   chỉ từ Cao thủ mới bị trừ 10 khi thua, không xuống dưới 1.400. Cập nhật từ bản cũ: dữ liệu giữ nguyên.
 */

/* ======== LUẬT LEO RANK (sửa số ở đây nếu muốn) ======== */
const TIERS = [   // hạng theo điểm rank
  { k: "dong", n: "Đồng", min: 0 }, { k: "bac", n: "Bạc", min: 100 }, { k: "vang", n: "Vàng", min: 250 },
  { k: "bach-kim", n: "Bạch kim", min: 450 }, { k: "kim-cuong", n: "Kim cương", min: 700 },
  { k: "tinh-anh", n: "Tinh anh", min: 1000 }, { k: "cao-thu", n: "Cao thủ", min: 1400 }
];
const TOP1 = { k: "dai-cao-thu", n: "Đại Cao Thủ" }; // hạng 1 của khối (trong trường), phải đạt Cao thủ
const TOP2_4 = { k: "thach-dau", n: "Thách đấu" };   // hạng 2–4 của khối, phải đạt Cao thủ
const DAILY_MAX = 2;            // mỗi ngày tính tối đa 2 trận
const MIN_PLAYERS_PLACE = 5;    // trận từ 5 em mới cộng điểm thứ hạng
const LOSS_PENALTY = 10;        // từ Cao thủ trở lên: mỗi trận thua trừ 10 (không rớt khỏi hạng đã đạt, tức không dưới 1.400)
const DUEL = { win: 30, lose: 10, tie: 20, loseMin: 5 }; // trận 2 bạn; bạn thua chỉ được +10 khi đạt từ 5 điểm
const SELF = { pts: 10, dayMax: 30, postMin: 5, gainMin: 1 }; // tự học đủ 4 bước: bài kiểm tra lại từ 5 điểm và tăng ít nhất 1 điểm
const TZ = "Asia/Ho_Chi_Minh";
const XFER_HOURS = 24;          // mã đổi thiết bị hết hạn sau 24 giờ, dùng 1 lần

function scorePts_(s) { return s >= 9 ? 30 : s >= 8 ? 22 : s >= 6.5 ? 15 : s >= 5 ? 8 : 0; }
function placePts_(place, n) { if (n < MIN_PLAYERS_PLACE) return 0; if (place === 1) return 15; if (place <= 3) return 10; if (place <= Math.ceil(n / 2)) return 5; return 0; }

/* ======== LƯU TRỮ ======== */
const MH = ["id", "ts", "code", "grade", "ms", "mode", "season", "school", "cls", "name", "pkey", "pid", "score", "sec", "status", "weakTags", "pts"];
const RH = ["id", "ts", "code", "grade", "school", "cls", "name", "pkey", "pid"];
const SH = ["id", "ts", "grade", "school", "cls", "name", "pkey", "pid", "sessionId", "pre", "post", "code"];  // trang TuHoc: chu trình tự học
const XH = ["xcode", "ts", "from", "pkey", "grade", "school", "status", "usedTs", "to"];   // trang DoiMay: mã đổi thiết bị
function sheet_(name, head) {
  const ss = SpreadsheetApp.getActive(); let s = ss.getSheetByName(name);
  if (!s) { s = ss.insertSheet(name); s.appendRow(head); s.setFrozenRows(1); }
  return s;
}
function rows_(name, head) {
  const v = sheet_(name, head).getDataRange().getValues(); const h = v.shift();
  return v.filter(r => r[0] !== "").map(r => { const o = {}; h.forEach((k, i) => o[k] = r[i]); return o; });
}
const norm_ = s => String(s == null ? "" : s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[đĐ]/g, "d").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const clsKey_ = s => norm_(s).replace(/ /g, ".");
const pkey_ = o => norm_(o.school) + "|" + clsKey_(o.cls) + "|" + norm_(o.name);  // thông tin học sinh: trường + lớp + họ tên
const idKey_ = o => norm_(o.school) + "|" + norm_(o.name);                             // không có lớp: lên lớp vẫn là em đó
const acc_ = (pid, o) => String(pid || "") + "|" + idKey_(o);                          // hồ sơ rank = máy + trường + họ tên
// dữ liệu bản 2 lưu hồ sơ dạng máy|trường|lớp|tên: bỏ phần lớp cho khớp bản 3
const accFix_ = a => { const x = String(a || "").split("|"); return x.length === 4 ? x[0] + "|" + x[1] + "|" + x[3] : String(a || ""); };
/* Đổi thiết bị: hồ sơ ở máy mới (to) nối vào hồ sơ máy cũ (from). Máy cũ sau khi chuyển thì các trận mới tính vào hồ sơ mới, riêng. */
function xfers_() {
  const used = rows_("DoiMay", XH).filter(x => x.status === "used"), outBy = {}, inBy = {};
  used.forEach(x => { const t = new Date(x.usedTs).getTime(), f = accFix_(x.from), to = accFix_(x.to); outBy[f] = { code: x.xcode, t }; inBy[to] = { from: f, t }; });
  return { outBy, inBy };
}
function root_(X, acc, ts) {
  const o = X.outBy[acc]; if (o && ts > o.t) return acc + "@" + o.code;   // máy cũ chơi tiếp sau khi chuyển: hồ sơ mới
  for (let i = 0; i < 30 && X.inBy[acc]; i++) acc = X.inBy[acc].from;     // máy mới → hồ sơ gốc
  return acc;
}
// Cột "season" trong trang TranDau chỉ để tham khảo (bản 3 không chia mùa nữa).
function season_(t) {
  const d = new Date(t), m = +Utilities.formatDate(d, TZ, "M"), y = +Utilities.formatDate(d, TZ, "yyyy");
  if (m >= 8) return y + "-" + (y + 1) + " HK1"; if (m === 1) return (y - 1) + "-" + y + " HK1"; return (y - 1) + "-" + y + " HK2";
}
const day_ = t => Utilities.formatDate(new Date(t), TZ, "yyyy-MM-dd");
const out_ = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);

/* ======== NHẬN KẾT QUẢ TỪ WEB ======== */
function doPost(e) {
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const b = JSON.parse(e.postData.contents);
    if (b.kind !== "self" && !/^K[6-9]-(GHK1|CHK1|GHK2|CHK2)-(20|30|[LHST])-[A-Z2-9]{6}$/.test(String(b.code || ""))) return out_({ error: "bad code" });
    if (!b.id || !b.name || !b.cls || !b.school) return out_({ error: "missing" });
    const sheetName = b.kind === "review" ? "OnTap" : b.kind === "self" ? "TuHoc" : "TranDau", head = b.kind === "review" ? RH : b.kind === "self" ? SH : MH;
    const s = sheet_(sheetName, head);
    const last = s.getLastRow();
    if (last > 1) { const ids = s.getRange(Math.max(2, last - 3000), 1, Math.min(3000, last - 1) + 1, 1).getValues().flat(); if (ids.indexOf(b.id) >= 0) return out_({ ok: true, dup: true }); }
    const ts = new Date();
    const o = Object.assign({}, b, { ts, pkey: pkey_(b), season: season_(ts), grade: +b.grade || +String(b.code)[1] });
    if (b.kind === "self") { o.pre = Math.max(0, Math.min(10, +b.pre || 0)); o.post = Math.max(0, Math.min(10, +b.post || 0)); o.grade = +b.grade || ""; }
    else if (b.kind !== "review") { o.score = Math.max(0, Math.min(10, +b.score || 0)); o.sec = Math.max(0, +b.sec || 0); o.weakTags = String(b.weakTags || ""); o.pts = JSON.stringify(b.pts || []); }
    s.appendRow(head.map(k => o[k] == null ? "" : o[k]));
    CacheService.getScriptCache().removeAll(["board|" + b.code, "rank|" + norm_(b.school) + "|" + o.grade]);
    return out_({ ok: true });
  } catch (err) { return out_({ error: String(err) }); }
  finally { lock.releaseLock(); }
}

/* ======== TRẢ DỮ LIỆU CHO WEB ======== */
function doGet(e) {
  const p = e.parameter || {};
  try {
    if (p.action === "board") return out_(board_(String(p.code || "")));
    if (p.action === "rank") return out_(rank_(p));
    if (p.action === "xfernew") return out_(xferNew_(p));
    if (p.action === "xferuse") return out_(xferUse_(p));
    return out_({ ok: true, app: "mkh-xep-hang" });
  } catch (err) { return out_({ error: String(err) }); }
}
function cached_(key, sec, fn) {
  const c = CacheService.getScriptCache(), hit = c.get(key); if (hit) return JSON.parse(hit);
  const v = fn(); try { c.put(key, JSON.stringify(v), sec); } catch (e) { } return v;
}
// lần làm đầu tiên của mỗi học sinh với mỗi mã (lần sau không tính)
function firsts_(matches) {
  const f = {}; matches.forEach(r => { const k = r.code + "#" + r.pkey; if (!f[k] || new Date(r.ts) < new Date(f[k].ts)) f[k] = r; });
  return Object.keys(f).map(k => f[k]);
}
function placeOf_(list) { // xếp theo điểm, bằng điểm thì ai nhanh hơn đứng trên
  list.sort((a, b) => b.score - a.score || a.sec - b.sec); list.forEach((r, i) => r._place = i + 1); return list;
}
function board_(code) {
  return cached_("board|" + code, 20, () => {
    const all = rows_("TranDau", MH).filter(r => r.code === code); if (!all.length) return { code, n: 0, rows: [], stats: null };
    const list = placeOf_(firsts_(all));
    const n = list.length, tags = {}, q = [];
    list.forEach(r => { String(r.weakTags || "").split(/\s+/).filter(Boolean).forEach(t => tags[t] = (tags[t] || 0) + 1);
      let p = []; try { p = JSON.parse(r.pts || "[]"); } catch (e) { } p.forEach((v, i) => { q[i] = (q[i] || 0) + (+v || 0); }); });
    return { code, n, rows: list.map(r => ({ place: r._place, name: r.name, cls: r.cls, score: +r.score, sec: +r.sec, status: r.status })),
      stats: { n, avg: list.reduce((t, r) => t + (+r.score), 0) / n, pass: list.filter(r => +r.score >= 5).length / n, tags, q: q.map(v => (v || 0) / n) } };
  });
}
const tierIdx_ = pts => { let i = 0; TIERS.forEach((t, k) => { if (pts >= t.min) i = k; }); return i; };
/* Tính điểm rank cho mọi học sinh từ đầu (dữ liệu nhỏ nên tính lại mỗi lần là chắc chắn đúng). */
function matchGain_(r, s, P, prev, reviewed) {
  const n = r._n, top = P.best >= TIERS.length - 1;   // đã lên Cao thủ
  let lost = false, g;
  if (n === 2) { // trận 2 bạn
    const o = r._opp, tie = o && +o.score === s && +o.sec === +r.sec;
    if (tie) g = DUEL.tie; else if (r._place === 1) g = DUEL.win; else { lost = true; g = s >= DUEL.loseMin ? DUEL.lose : 0; }
  } else { // làm một mình hoặc trận từ 3 bạn: điểm bài + thứ hạng + tiến bộ + tự ôn
    g = scorePts_(s) + placePts_(r._place, n);
    if (prev.length && s >= prev.reduce((t, x) => t + x, 0) / prev.length + 1) g += 10;
    if (reviewed[r.code + "#" + r.pkey] || !String(r.weakTags || "").trim()) g += 5;
    lost = n >= 3 && r._place > Math.ceil(n / 2);           // nửa dưới bảng là thua
  }
  if (top && lost) g = -LOSS_PENALTY;
  return g;
}
function computeAll_() {
  const matches = rows_("TranDau", MH), reviews = rows_("OnTap", RH), selfs = rows_("TuHoc", SH);
  const reviewed = {}; reviews.forEach(r => reviewed[r.code + "#" + r.pkey] = true);
  const first = firsts_(matches), byCode = {};
  first.forEach(r => (byCode[r.code] = byCode[r.code] || []).push(r));
  Object.keys(byCode).forEach(c => { const l = placeOf_(byCode[c]); l.forEach(r => { r._n = l.length; if (l.length === 2) r._opp = l[0] === r ? l[1] : l[0]; }); });
  const X = xfers_(), byP = {}, add = (r, kind) => { const a = root_(X, acc_(r.pid, r), new Date(r.ts).getTime()); r._kind = kind; (byP[a] = byP[a] || []).push(r); };
  first.forEach(r => add(r, "match"));
  const seenSess = {}; selfs.forEach(r => { if (seenSess[r.sessionId]) return; seenSess[r.sessionId] = true; add(r, "self"); });
  const players = {};
  Object.keys(byP).forEach(pk => {
    const list = byP[pk].sort((a, b) => new Date(a.ts) - new Date(b.ts));
    const P = { pkey: pk, pts: 0, best: 0, n: 0, self: 0 }, perDay = {}, selfDay = {}, hist = {}, done = {};
    const apply = g => { P.pts = Math.max(P.pts + g, TIERS[P.best].min); P.best = Math.max(P.best, tierIdx_(P.pts)); };
    list.forEach(r => {
      P.name = r.name; P.cls = r.cls; P.school = r.school; if (+r.grade) P.grade = +r.grade; P.schoolKey = norm_(r.school);
      const d = day_(r.ts);
      if (r._kind === "self") { // tự học đủ 4 bước, có tiến bộ
        if (+r.post >= SELF.postMin && +r.post - +r.pre >= SELF.gainMin && (selfDay[d] || 0) + SELF.pts <= SELF.dayMax) { selfDay[d] = (selfDay[d] || 0) + SELF.pts; apply(SELF.pts); P.self++; }
        return;
      }
      if (done[r.code]) return; done[r.code] = true; // mỗi mã thách đấu chỉ tính 1 lần cho mỗi hồ sơ (kể cả khi đổi lớp)
      perDay[d] = (perDay[d] || 0) + 1;
      const s = +r.score, h = hist[r.mode] = hist[r.mode] || [];
      if (perDay[d] <= DAILY_MAX) { apply(matchGain_(r, s, P, h.slice(-3), reviewed)); P.n++; }
      h.push(s);
    });
    if (P.grade) players[pk] = P;
  });
  return players;
}
function rank_(p) {
  const school = norm_(p.school), grade = +p.grade;
  const table = cached_("rank|" + school + "|" + grade, 60, () => {
    const all = computeAll_();
    const list = Object.keys(all).map(k => all[k]).filter(P => P.schoolKey === school && P.grade === grade)   // xếp ở khối của trận gần nhất
      .map(P => ({ pkey: P.pkey, name: P.name, cls: P.cls, pts: P.pts, n: P.n }))
      .sort((a, b) => b.pts - a.pts || a.name.localeCompare(b.name));
    let elite = 0;
    list.forEach((r, i) => { r.place = i + 1; const t = TIERS[tierIdx_(r.pts)]; r.tier = t.k; r.tierName = t.n;
      if (r.pts >= TIERS[TIERS.length - 1].min) { elite++; if (elite === 1) { r.tier = TOP1.k; r.tierName = TOP1.n; } else if (elite <= 4) { r.tier = TOP2_4.k; r.tierName = TOP2_4.n; } } });
    return list;
  });
  const meAcc = acc_(p.pid, p), X = xfers_(), o = X.outBy[meAcc];
  const mine = table.find(r => r.pkey === root_(X, meAcc, Date.now())) || null;
  if (o && !mine) return { total: table.length, top: table.slice(0, 10).map(r => ({ place: r.place, name: r.name, cls: r.cls, pts: r.pts, tier: r.tier, tierName: r.tierName, n: r.n })), me: null, moved: new Date(o.t).toISOString() };
  const pub = r => ({ place: r.place, name: r.name, cls: r.cls, pts: r.pts, tier: r.tier, tierName: r.tierName, n: r.n });
  if (!mine) { // em vừa lên khối mới, chưa làm trận nào ở khối này: vẫn hiện điểm đang có
    const P = computeAll_()[root_(X, meAcc, Date.now())];
    if (P) { const t = TIERS[tierIdx_(P.pts)]; return { total: table.length, top: table.slice(0, 10).map(pub), me: { place: null, name: P.name, cls: P.cls, pts: P.pts, tier: t.k, tierName: t.n, n: P.n, grade: P.grade } }; }
  }
  return { total: table.length, top: table.slice(0, 10).map(pub), me: mine ? pub(mine) : null };
}

/* ======== MÃ ĐỔI THIẾT BỊ ======== */
const XABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function xferNew_(p) { // máy cũ lấy mã
  if (!p.pid || !p.name || !p.cls || !p.school) return { error: "Thiếu thông tin học sinh." };
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const pk = pkey_(p), from = acc_(p.pid, p), X = xfers_();
    if (X.outBy[from]) return { error: "Rank trên máy này đã được chuyển sang máy khác rồi." };
    const sh = sheet_("DoiMay", XH), v = sh.getDataRange().getValues();
    for (let i = 1; i < v.length; i++) if (accFix_(v[i][2]) === from && v[i][6] === "new") sh.getRange(i + 1, 7).setValue("cancel"); // mã cũ chưa dùng hết hiệu lực
    let code; do { code = ""; for (let i = 0; i < 6; i++) code += XABC[Math.floor(Math.random() * 32)]; } while (v.some(r => r[0] === code));
    const ts = new Date(); sh.appendRow([code, ts, from, pk, +p.grade || "", p.school, "new", "", ""]);
    return { ok: true, code, expires: new Date(ts.getTime() + XFER_HOURS * 3600e3).toISOString() };
  } finally { lock.releaseLock(); }
}
function xferUse_(p) { // máy mới nhập mã + đúng họ tên, lớp, trường
  const code = String(p.code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (!p.pid || !code) return { error: "Thiếu mã." };
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = sheet_("DoiMay", XH), v = sh.getDataRange().getValues(), to = acc_(p.pid, p);
    const i = v.findIndex((r, k) => k > 0 && r[0] === code);
    if (i < 0) return { error: "Mã đổi thiết bị không đúng." };
    const r = v[i];
    if (r[6] === "used") return { error: "Mã này đã được dùng rồi." };
    if (r[6] !== "new") return { error: "Mã này đã bị thay bằng mã mới hơn. Em dùng mã mới nhất." };
    if (Date.now() - new Date(r[1]).getTime() > XFER_HOURS * 3600e3) return { error: "Mã đã hết hạn (quá " + XFER_HOURS + " giờ). Em lấy mã mới ở máy cũ." };
    const old = String(r[3]).split("|"); // trường|lớp|tên lúc lấy mã; lớp được phép khác (em lên lớp mới)
    if (old[0] + "|" + old[2] !== idKey_(p)) return { error: "Họ tên hoặc trường chưa khớp với máy cũ. Em nhập đúng như ở máy cũ (lớp có thể là lớp mới)." };
    if (accFix_(r[2]) === to) return { error: "Em đang dùng chính máy cũ. Mã này phải nhập ở máy mới." };
    const X = xfers_(); if (X.inBy[to] || X.outBy[to]) return { error: "Máy này đã nhận hoặc chuyển rank của em trước đó." };
    sh.getRange(i + 1, 7, 1, 3).setValues([["used", new Date(), to]]);
    CacheService.getScriptCache().removeAll(["rank|" + norm_(p.school) + "|" + (+r[4]), "rank|" + norm_(p.school) + "|" + (+p.grade)]);
    return { ok: true };
  } finally { lock.releaseLock(); }
}
