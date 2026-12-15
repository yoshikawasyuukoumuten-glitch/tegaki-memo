"use strict";
// 手書きメモ 30段目（試し）：サッシ・扉を壁に入れる（実測アプリ2 の記号と同じ描き方）
// 道具「サッシ」：種類と W・壁厚を選んで、壁の線を押す → 押したまま 壁にそって動かして場所を決める。指のある側が部屋の中。はなすと入る。
// 方眼に合わせるときは、まん中が方眼に合う。動かしている間は、線のはしからの寄り寸法を出す。縮尺が要る（本当の寸法）。
// 線の位置：壁の中心線を描いているときは「中心」、壁の面（2本線の内側の線）を押すときは「面」。

const SASH_T = {
  窓: ["引違い", "FIX", "上げ下げ", "縦すべり出し", "横すべり出し"],
  扉: ["片開き", "両開き", "片引き戸", "引違い戸", "引込み戸", "折れ戸"],
  開口: ["開口"],
  木製建具: ["片開き", "両開き", "片引き戸", "引違い戸", "引込み戸", "折れ戸", "枠だけ"],   // 12/16 木枠の決まり（甲賀邸の形）
};
const SASH_W = {窓: [640, 780, 1235, 1640, 1690], 扉: [650, 735, 778, 900, 1620], 開口: [600, 910, 1820], 木製建具: [650, 700, 780, 1235, 1690]};
const SASH_TH = [105, 120, 150, 180];
let sh = {cat: "窓", type: "引違い", w: 1640, t: 120, line: "c", hinge: 0, cut: true};
try { Object.assign(sh, JSON.parse(localStorage.getItem("tegaki-sash") || "{}")); } catch (e) {}
const saveSh = () => localStorage.setItem("tegaki-sash", JSON.stringify(sh));
let shCur = null;     // {a, u, len, st, s, side, pi}

// 記号の線（s：線の向き mm、n：部屋の内側へ mm。壁は n=0〜-t）→ [{pts:[[s,n]...], w:太さ, d}]
function sashLines(o) {
  const t = o.t, w = o.w, s0 = o.s - w / 2, s1 = o.s + w / 2, mid = o.s, out = [];
  const L = (p, q, wd = 0.5, d) => out.push({pts: [p, q], w: wd, d});
  const PL = (pts, wd = 0.5, d) => out.push({pts, w: wd, d});
  const arc = (h, other, n0, vs, r) => { const sg = Math.sign(other - h) || 1, a = []; for (let i = 0; i <= 18; i++) { const th = Math.PI / 2 * i / 18; a.push([h + sg * r * Math.cos(th), n0 + vs * r * Math.sin(th)]); } PL(a, 0.4); };
  const panel = (a, b, n1, n2, d) => PL([[a, n1], [b, n1], [b, n2], [a, n2], [a, n1]], 0.6, d);
  if (o.cat !== "木製建具") { L([s0, 0], [s0, -t]); L([s1, 0], [s1, -t]); }   // 両はし
  if (o.cat === "窓") {
    L([s0, 0], [s1, 0], 0.4); L([s0, -t], [s1, -t], 0.4);
    if (o.type === "引違い") { L([s0, -t * 0.42], [mid + 30, -t * 0.42], 0.9); L([mid - 30, -t * 0.58], [s1, -t * 0.58], 0.9); }
    else if (o.type === "上げ下げ") { L([s0, -t * 0.42], [s1, -t * 0.42], 0.9); L([s0, -t * 0.58], [s1, -t * 0.58], 0.9); }
    else L([s0, -t * 0.5], [s1, -t * 0.5], 0.9);
  } else if (o.cat === "扉") {
    const n0 = 0, vs = 1;
    if (o.type === "片開き") { const h = o.hinge ? s1 : s0, so = o.hinge ? s0 : s1; L([h, n0], [h, n0 + vs * w], 1.1); arc(h, so, n0, vs, w); }
    else if (o.type === "両開き") { L([s0, 0], [s0, w / 2], 1.1); arc(s0, mid, 0, 1, w / 2); L([s1, 0], [s1, w / 2], 1.1); arc(s1, mid, 0, 1, w / 2); }
    else if (o.type === "片引き戸" || o.type === "引込み戸") {
      const dir = o.hinge ? 1 : -1, kata = o.type === "片引き戸", n1 = kata ? 10 : -t * 0.5 - 12, n2 = kata ? 40 : -t * 0.5 + 12;
      panel(s0 - 20, s1 + 20, n1, n2);
      panel(s0 - 20 + dir * w, s1 + 20 + dir * w, n1, n2, "dot");
      const y = kata ? 130 : 110, a0 = mid - dir * w * 0.2, a1 = mid + dir * w * 0.2;
      L([a0, y], [a1, y], 0.5); L([a1, y], [a1 - dir * 50, y + 35], 0.5); L([a1, y], [a1 - dir * 50, y - 35], 0.5);
    } else if (o.type === "引違い戸") { panel(s0, mid + 25, -t * 0.5 + 2, -t * 0.5 + 22); panel(mid - 25, s1, -t * 0.5 - 22, -t * 0.5 - 2); }   // サッシ（アルミ）の引違い戸。木製の引違い戸は下の「木製建具」の所（12/16 重なり 30）
    else if (o.type === "折れ戸") { const k = Math.min(w * 0.2, 180); PL([[s0, 0], [s0 + w / 4, k], [mid, 0], [mid + w / 4, k], [s1, 0]], 0.9); }
  } else if (o.cat === "木製建具") {
    // 木枠の決まり（261203_木枠の決まり_決定版.md、甲賀邸）：枠 見付24・見込み 壁＋20（チリ10）、戸 35、軌跡は点線。W は開口（枠の外から外）
    const F = 24, C = 10, D = 35, nA = C, nB = -t - C, L0 = s0 + F, L1 = s1 - F, lw = L1 - L0;
    const frame = (a, b) => PL([[a, nA], [b, nA], [b, nB], [a, nB], [a, nA]], 0.6);
    const leaf = (pts) => PL(pts.concat([pts[0]]), 0.7);
    const darc = (cx, cy, r, a0, a1) => { const a = []; for (let i = 0; i <= 18; i++) { const th = a0 + (a1 - a0) * i / 18; a.push([cx + r * Math.cos(th), cy + r * Math.sin(th)]); } PL(a, 0.35, "dot"); };
    if (o.type === "片引き戸") {
      // 戸は部屋の側の壁の面にそって走る：すき間 15、戸 35。戸が当たる縦枠は見込みが深い
      const dir = o.hinge ? 1 : -1, n1 = C + 5, n2 = n1 + D, hit = dir > 0 ? s0 : s1;
      frame(s0, s0 + F); frame(s1 - F, s1);
      PL(dir > 0 ? [[s0, nA], [s0, n2 + 15], [s0 + F, n2 + 15], [s0 + F, nA]] : [[s1, nA], [s1, n2 + 15], [s1 - F, n2 + 15], [s1 - F, nA]], 0.6);
      leaf([[L0 - 10, n1], [L1 + 10, n1], [L1 + 10, n2], [L0 - 10, n2]]);
      PL([[L0 - 10 + dir * lw, n1], [L1 + 10 + dir * lw, n1], [L1 + 10 + dir * lw, n2], [L0 - 10 + dir * lw, n2], [L0 - 10 + dir * lw, n1]], 0.4, "dot");
      const y = n2 + 90, a0 = mid - dir * lw * 0.2, a1 = mid + dir * lw * 0.2;
      L([a0, y], [a1, y], 0.5); L([a1, y], [a1 - dir * 50, y + 35], 0.5); L([a1, y], [a1 - dir * 50, y - 35], 0.5);
      return out;
    }
    frame(s0, s0 + F); frame(s1 - F, s1);
    L([s0, 0], [s0, -t], 0.5); L([s1, 0], [s1, -t], 0.5);
    if (o.type === "片開き") {
      const r = o.hinge, h = r ? L1 : L0, sg = r ? -1 : 1;           // 吊元
      leaf([[h, 0], [h + sg * D, 0], [h + sg * D, lw], [h, lw]]);
      darc(h, 0, lw, Math.PI / 2, r ? Math.PI : 0);
    } else if (o.type === "両開き") {
      const hw = lw / 2 - 1.5;   // 12/16 決定：突き合わせ・すき間 3
      leaf([[L0, 0], [L0 + D, 0], [L0 + D, hw], [L0, hw]]); darc(L0, 0, hw, Math.PI / 2, 0);
      leaf([[L1, 0], [L1 - D, 0], [L1 - D, hw], [L1, hw]]); darc(L1, 0, hw, Math.PI / 2, Math.PI);
    } else if (o.type === "引違い戸") {
      const c = -t / 2;
      leaf([[L0, c + 2], [mid + 15, c + 2], [mid + 15, c + 2 + D], [L0, c + 2 + D]]);
      leaf([[mid - 15, c - 2], [L1, c - 2], [L1, c - 2 - D], [mid - 15, c - 2 - D]]);
    } else if (o.type === "引込み戸") {
      const dir = o.hinge ? 1 : -1, c = -t / 2;
      leaf([[L0 - 10, c - D / 2], [L1 + 10, c - D / 2], [L1 + 10, c + D / 2], [L0 - 10, c + D / 2]]);
      PL([[L0 - 10 + dir * lw, c - D / 2], [L1 + 10 + dir * lw, c - D / 2], [L1 + 10 + dir * lw, c + D / 2], [L0 - 10 + dir * lw, c + D / 2], [L0 - 10 + dir * lw, c - D / 2]], 0.4, "dot");
      const y = 110, a0 = mid - dir * lw * 0.2, a1 = mid + dir * lw * 0.2;
      L([a0, y], [a1, y], 0.5); L([a1, y], [a1 - dir * 50, y + 35], 0.5); L([a1, y], [a1 - dir * 50, y - 35], 0.5);
    } else if (o.type === "折れ戸") {
      const k = Math.min(lw * 0.22, 200), q = lw / 4;
      PL([[L0, 0], [L0 + q * 0.5, k], [L0 + q, 0]], 0.7); PL([[L1, 0], [L1 - q * 0.5, k], [L1 - q, 0]], 0.7);
    }
    return out;
  } else L([s0, -t / 2], [s1, -t / 2], 0.4, "dot");
  return out;
}
function shWall(raw) {                       // 押した線（いちばん近い まっすぐな所）
  const st = strokeAt(raw);
  if (!st || st.fl || st.ph || st.hl || st.pts.length < 2) return null;
  const P = cleanPts(st.pts);
  let bi = 0, bd = Infinity;
  for (let i = 1; i < P.length; i++) { const d = segDist(raw, P[i - 1], P[i]); if (d < bd) { bd = d; bi = i; } }
  const a = P[bi - 1], b = P[bi], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
  if (len < 1e-6) return null;
  return {st, a, u: [dx / len, dy / len], len};
}
function shPlace(raw) {                      // 指の所 → 壁の上の位置 s と 部屋の側
  const c = shCur, k = pageScale();
  let s = (raw[0] - c.a[0]) * c.u[0] + (raw[1] - c.a[1]) * c.u[1];
  const cr = c.u[0] * (raw[1] - c.a[1]) - c.u[1] * (raw[0] - c.a[0]);
  if (Math.abs(cr) * view.s > 6) c.side = cr > 0 ? 1 : -1;
  snapMark = null;
  if (snapX) {
    const p = [c.a[0] + c.u[0] * s, c.a[1] + c.u[1] * s], g = typeof moveNode === "function" ? moveNode(p) : null;
    if (g) { s = (g[0] - c.a[0]) * c.u[0] + (g[1] - c.a[1]) * c.u[1]; snapMark = {p: [c.a[0] + c.u[0] * s, c.a[1] + c.u[1] * s], pi}; }
    else { const h = snapHit(raw); if (h) s = (h[0] - c.a[0]) * c.u[0] + (h[1] - c.a[1]) * c.u[1]; }
  }
  c.s = s;
}
function shStrokes(c, preview) {
  const k = pageScale(); if (!k) return [];
  const o = {cat: sh.cat, type: sh.type, w: sh.w, t: sh.t, hinge: sh.hinge, s: c.s * k};
  const v = [-c.u[1] * c.side, c.u[0] * c.side];          // 部屋の内側の向き
  const off = sh.line === "c" ? sh.t / 2 : 0;              // 中心線のときは、線から t/2 内側が部屋の面
  const at = q => { const s = q[0] / k, n = (q[1] - off) / k; return [c.a[0] + c.u[0] * s + v[0] * n, c.a[1] + c.u[1] * s + v[1] * n]; };
  // 中心線のとき：n=0 を部屋の面にするので、記号を t/2 だけ部屋の側へ（線 n = +t/2 … -t/2 の所が壁）
  const fix = q => [q[0], q[1] + off * 2];
  const gid = "wd" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  return sashLines(o).map(l => {
    const st = toStroke(l.pts.map(q => at(fix(q))), l.w);
    st.L = "note"; st.g = gid;          // 建具の層（12/16） if (l.d) st.d = l.d; if (preview) st.c = "rgba(30,136,255,.85)";
    return st;
  });
}
// 窓・扉の所の壁の線を切る：押した線と、壁の厚みの中にある平行な線（2本線の壁の向こうの線）
function shCut(c) {
  const k = pageScale(), t = sh.t / k, w = sh.w / k, off = sh.line === "c" ? t / 2 : 0;
  const v = [-c.u[1] * c.side, c.u[0] * c.side];
  const s0 = c.s - w / 2, s1 = c.s + w / 2, rem = [], add = [];
  const dup = Q => { const o = []; Q.forEach((q, i) => { o.push([q[0], q[1], 0.5]); if (i > 0 && i < Q.length - 1) o.push([q[0], q[1], 0.5]); }); return o; };
  for (const st of strokes) {
    if (st.ph || st.hl || st.fl || st.g || st.pr || !showL[st.L || "hand"] || st.pts.length > 60) continue;
    const P = cleanPts(st.pts); if (P.length < 2) continue;
    const closed = P.length > 3 && Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]) < 1e-3;
    for (let i = 1; i < P.length; i++) {
      const a = P[i - 1], b = P[i], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy);
      if (l < 1e-6 || Math.abs((dx * c.u[1] - dy * c.u[0]) / l) > 0.02) continue;          // 平行でない
      const n = (a[0] - c.a[0]) * v[0] + (a[1] - c.a[1]) * v[1];                        // 押した線からの離れ（部屋の側が＋）
      if (n > off + t * 0.1 || n < off - t * 1.1) continue;                              // 壁の厚みの外
      const ta = (a[0] - c.a[0]) * c.u[0] + (a[1] - c.a[1]) * c.u[1], tb = (b[0] - c.a[0]) * c.u[0] + (b[1] - c.a[1]) * c.u[1];
      const lo = Math.min(ta, tb), hi = Math.max(ta, tb);
      if (lo > s0 + 1e-6 || hi < s1 - 1e-6) continue;                                    // 開口の全体にかかっていない
      const pt = s_ => { const r = (s_ - ta) / (tb - ta); return [a[0] + dx * r, a[1] + dy * r]; };
      const first = ta < tb ? pt(s0) : pt(s1), second = ta < tb ? pt(s1) : pt(s0);        // a から近い順
      let pieces;
      if (closed) { const ring = P.slice(0, -1), n2 = ring.length, seq = [second]; for (let j = 0; j < n2; j++) seq.push(ring[(i + j) % n2]); seq.push(first); pieces = [seq]; }
      else pieces = [P.slice(0, i).concat([first]), [second].concat(P.slice(i))];
      rem.push(st);
      for (const pc of pieces) {
        const Q = pc.filter((q, j) => j === 0 || Math.hypot(q[0] - pc[j - 1][0], q[1] - pc[j - 1][1]) > 1e-4);
        if (Q.length >= 2 && Math.hypot(Q[0][0] - Q[Q.length - 1][0], Q[0][1] - Q[Q.length - 1][1]) + Q.length > 2.001) { const ns = copyStroke(st, {g: undefined}); delete ns.g; ns.pts = dup(Q); calcBB(ns); add.push(ns); }
      }
      break;
    }
  }
  return {rem, add};
}
const _penDown30 = penDown, _penMove30 = penMove, _penUp30 = penUp;
penDown = function (e) {
  if (tool !== "sash") return _penDown30(e);
  penId = e.pointerId;
  if (!pageScale()) { toast("このページはまだ縮尺がないので、サッシの大きさが決まりません（紙 ▾ で縮尺を選ぶか、測るで縮尺を合わせてください）", 6000); return; }
  const raw = toPage(e.clientX, e.clientY), w = shWall(raw);
  if (!w) { toast("壁の線を押してください（まっすぐな線）"); return; }
  shCur = Object.assign(w, {side: 1, s: 0, pi});
  // はじめの部屋の側：線の上を押したときは、前の側か、線の下（右）側
  shPlace(raw); redraw();
};
penMove = function (e) {
  if (tool !== "sash") return _penMove30(e);
  if (!shCur) return;
  shPlace(toPage(e.clientX, e.clientY)); redraw();
};
penUp = function (e) {
  if (tool !== "sash") return _penUp30(e);
  penId = null; snapMark = null;
  const c = shCur; shCur = null;
  if (!c) { redraw(); return; }
  const add = shStrokes(c, false);
  if (!add.length) { redraw(); return; }
  const cut = sh.cut ? shCut(c) : {rem: [], add: []};
  const rs = new Set(cut.rem);
  strokes = strokes.filter(x => !rs.has(x)).concat(cut.add, add); sortStrokes();
  pushAction({t: "keep", rem: cut.rem, add: cut.add.concat(add)});
  showL.note = true; redraw();
  toast(`${sh.type === "開口" ? "開口" : sh.type}${sh.code && sh.cat === "窓" ? " " + sh.code : ""} W${sh.w} を入れました。向きがちがうときは「戻す」で消して、部屋の側に指を少しずらして入れなおしてください`, 4000);
};
const _drawMeas30 = drawMeas;
drawMeas = function (c) {
  _drawMeas30(c);
  if (tool !== "sash" || !shCur || shCur.pi !== pi) return;
  for (const st of shStrokes(shCur, true)) { inkStyle(c, st.c); drawStroke(c, st); }
  const k = pageScale(); if (!k) return;
  const s0 = shCur.s * k - sh.w / 2, s1 = shCur.len * k - (shCur.s * k + sh.w / 2);
  const label = `${sh.code && sh.cat === "窓" ? "リクシル " + sh.code + "　" : ""}W${sh.w}${sh.cat === "木製建具" ? "（内法 " + fmt(sh.w - 48) + "）" : ""}　寄り ${fmt(s0)} ／ ${fmt(s1)}`;
  const s = view.s, p = [shCur.a[0] + shCur.u[0] * shCur.s, shCur.a[1] + shCur.u[1] * shCur.s];
  c.save(); c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const mx = p[0] * s + view.x, my = p[1] * s + view.y - 40;
  c.font = "bold 16px -apple-system, sans-serif"; const tw = c.measureText(label).width;
  c.fillStyle = "rgba(255,255,255,.92)"; c.fillRect(mx - tw / 2 - 6, my - 18, tw + 12, 24);
  c.fillStyle = "#1e5bd8"; c.textAlign = "center"; c.fillText(label, mx, my);
  c.restore();
};
window.drawMeas = drawMeas;

// ----- ボタンと設定の行 -----
function shIcon(cat, type) {
  const g = cat === "木製建具" ? sashLines({cat, type, w: 700, t: 130, hinge: 0, s: 350}).map(l => ({pts: l.pts.map(q => [q[0] / 11.7, q[1] / 11.7])})) : sashLines({cat, type, w: 60, t: 16, hinge: 0, s: 30});
  let d = "";
  for (const l of g) d += "M" + l.pts.map(q => q[0].toFixed(1) + " " + (-q[1] + 20).toFixed(1)).join("L");
  return `<svg viewBox="-12 -50 84 80" width="34" height="22" style="display:block;margin:0 auto"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>`;
}
const bSash = document.createElement("button");
bSash.id = "bSash"; bSash.innerHTML = `<span class="ic">🚪</span>建具`;
$("bEquip").after(bSash);
bSash.onclick = () => setTool("sash");
const shBox = document.createElement("div"); shBox.id = "sashBox"; shBox.className = "optrow";
$("equipBox").after(shBox);
function showSashBox() {
  const wood = sh.cat === "木製建具";
  let h = `<button data-grp="sash" class="${wood ? "" : "on"}" style="font-weight:bold">サッシ</button><button data-grp="wood" class="${wood ? "on" : ""}" style="font-weight:bold">木製<br>建具</button>`;
  if (!wood) h += `<span class="note" style="margin-left:4px">│</span>` + ["窓", "扉", "開口"].map(c => `<button data-sc="${c}" class="${c === sh.cat ? "on" : ""}">${c === "扉" ? "ドア" : c}</button>`).join("");
  h += `<span class="note" style="margin-left:4px">種類</span>` + SASH_T[sh.cat].map(t => `<button data-st="${t}" class="${t === sh.type ? "on" : ""}" style="min-width:54px;font-size:11px">${shIcon(sh.cat, t)}${t}</button>`).join("");
  if (sh.type === "片開き" || sh.type === "片引き戸" || sh.type === "引込み戸") h += `<button id="shHinge">${sh.type === "片開き" ? "吊元を" : "引く向きを"}<br>反対に</button>`;
  h += `<span class="note" style="margin-left:4px">${wood ? "W（開口）" : "W"}</span>` + SASH_W[sh.cat].map(v => `<button class="sm ${v === sh.w ? "on" : ""}" data-sw="${v}">${v}</button>`).join("");
  const cu = !SASH_W[sh.cat].includes(sh.w);
  h += `<button id="shNum" class="${cu ? "on" : ""}">${cu ? sh.w + "<br>（数字）" : "数字で<br>入れる"}</button>`;
  h += `<span class="note" style="margin-left:4px">壁厚</span>` + SASH_TH.map(v => `<button class="sm ${v === sh.t ? "on" : ""}" data-th="${v}">${v}</button>`).join("");
  h += `<span class="note" style="margin-left:4px">押す線</span><button class="sm ${sh.line === "c" ? "on" : ""}" data-sl="c">壁の<br>中心</button><button class="sm ${sh.line === "f" ? "on" : ""}" data-sl="f">壁の面<br>(内側)</button>`;
  h += `<button id="shCut" class="${sh.cut ? "on" : ""}">${sh.cut ? "壁の線を<br>切る" : "壁の線を<br>切らない"}</button>`;
  h += `<button id="shSnap" class="${snapX ? "on" : ""}">${snapX ? "方眼に<br>合わせる" : "方眼に<br>合わせない"}</button>`;
  shBox.innerHTML = h;
  shBox.querySelectorAll("[data-grp]").forEach(b => b.onclick = () => {
    const to = b.dataset.grp === "wood" ? "木製建具" : (sh.lastSash || "窓");
    if (sh.cat !== "木製建具") sh.lastSash = sh.cat;
    sh.cat = to; sh.type = SASH_T[to].includes(sh["type_" + to]) ? sh["type_" + to] : SASH_T[to][0];
    if (!SASH_W[to].includes(sh.w)) sh.w = SASH_W[to][to === "窓" || to === "扉" ? 3 : to === "木製建具" ? 2 : 1];
    saveSh(); showSashBox(); });
  shBox.querySelectorAll("[data-sc]").forEach(b => b.onclick = () => { sh.cat = b.dataset.sc; sh.type = SASH_T[sh.cat][0]; if (!SASH_W[sh.cat].includes(sh.w)) sh.w = SASH_W[sh.cat][sh.cat === "窓" ? 3 : sh.cat === "扉" ? 3 : 1]; saveSh(); showSashBox(); });
  shBox.querySelectorAll("[data-st]").forEach(b => b.onclick = () => { sh.type = b.dataset.st; sh["type_" + sh.cat] = sh.type; saveSh(); showSashBox(); });
  shBox.querySelectorAll("[data-sw]").forEach(b => b.onclick = () => { sh.w = Number(b.dataset.sw); saveSh(); showSashBox(); });
  shBox.querySelectorAll("[data-th]").forEach(b => b.onclick = () => { sh.t = Number(b.dataset.th); saveSh(); showSashBox(); });
  shBox.querySelectorAll("[data-sl]").forEach(b => b.onclick = () => { sh.line = b.dataset.sl; saveSh(); showSashBox(); });
  if ($("shHinge")) $("shHinge").onclick = () => { sh.hinge = sh.hinge ? 0 : 1; saveSh(); toast(sh.type === "片開き" ? "吊元を反対にしました（次に入れるものから）" : "引く向きを反対にしました（次に入れるものから）"); };
  $("shNum").onclick = () => {
    const v = prompt("W（幅 mm）を入れてください", sh.w); if (v == null) return;
    const n = Number(String(v).replace(/[^\d.]/g, "")); if (!(n > 0)) { toast("数字を入れてください"); return; }
    sh.w = n; saveSh(); showSashBox();
  };
  $("shCut").onclick = () => { sh.cut = !sh.cut; saveSh(); showSashBox(); };
  $("shSnap").onclick = () => { setSnapX(!snapX); showSashBox(); };
}
HINTS.sash = "建具（サッシ・木製建具）：種類と W を選んで、壁の線を押す。押したまま壁にそって動かして場所を決め、指を部屋の側へ少しずらすと、そちらが部屋の中。はなすと入ります。";
{ const _so = showOpts; showOpts = function () { _so(); shBox.classList.toggle("open", tool === "sash"); if (tool === "sash") showSashBox(); }; }
{ const _st = setTool; setTool = function (t) { if (t !== "sash") shCur = null; _st(t); bSash.classList.toggle("on", t === "sash"); if (t === "sash" && activeL !== "note") { activeL = "note"; showL.note = true; if (window.showLayers) showLayers(); } }; }
