"use strict";
// 手書きメモ 13段目（試し）：線の種類（実線・点線・一点鎖線・二点鎖線）
// 「直線」の道具で選ぶ。「選ぶ」で選んだ線（筆圧なしの線）の種類も変えられる。長さは紙の上のポイント（1mm＝約2.83）。

const DASH = {
  dot: [5.7, 2.8],                          // 点線（2mm 引いて 1mm あける）
  c1: [17, 2.4, 0, 2.4],                    // 一点鎖線（6mm・点）
  c2: [17, 2.4, 0, 2.4, 0, 2.4],            // 二点鎖線（6mm・点・点）
};
window.DASH = DASH;
// 線の端は丸いので、太さの分だけ 線を短く・すき間を広く する（太い線でもすき間がつぶれない）
function dashFor(d, w) {
  const p = DASH[d]; if (!p) return [];
  return p.map((v, i) => i % 2 === 0 ? Math.max(0.01, v - w) : v + w);
}
window.dashFor = dashFor;
const DASH_NAMES = [["", "実線"], ["dot", "点線"], ["c1", "一点<br>鎖線"], ["c2", "二点<br>鎖線"]];
let lineDash = localStorage.getItem("tegaki-dash") || "";
if (lineDash && !DASH[lineDash]) lineDash = "";
window.lineDash = lineDash;

function drawDash(c, st) {
  const P = st.pts;
  c.save(); c.lineWidth = st.base; c.setLineDash(dashFor(st.d, st.base));
  c.beginPath(); c.moveTo(P[0][0], P[0][1]); for (const q of P.slice(1)) c.lineTo(q[0], q[1]); c.stroke();
  c.restore();
}
window.drawDash = drawDash;

// ボタンの中の小さな見本
function dashSvg(d) {
  const a = d ? DASH[d].map(v => v * 0.6).join(" ") : "";
  return `<svg width="40" height="8" style="display:block"><line x1="1" y1="4" x2="39" y2="4" stroke="currentColor" stroke-width="1.6" ${a ? `stroke-dasharray="${a}"` : ""}/></svg>`;
}
function dashButtons(cur, attr) {
  return `<span class="note">線の種類</span>` + DASH_NAMES.map(([d, n]) =>
    `<button ${attr}="${d}" class="${(cur || "") === d ? "on" : ""}" style="min-width:52px;font-size:11px">${dashSvg(d)}<span>${n}</span></button>`).join("");
}

// 直線の設定の行に足す
const _showLineBox13 = showLineBox;
showLineBox = function () {
  _showLineBox13();
  const box = $("lineBox"), span = document.createElement("span");
  span.style.cssText = "display:flex;gap:5px;align-items:center;margin-left:6px";
  span.innerHTML = dashButtons(lineDash, "data-dash");
  const note = box.querySelector('.note[style*="flex-basis"]');
  box.insertBefore(span, note || null);
  span.querySelectorAll("[data-dash]").forEach(b => b.onclick = () => {
    lineDash = b.dataset.dash; window.lineDash = lineDash; localStorage.setItem("tegaki-dash", lineDash); showLineBox();
  });
};

// 選んだ線の種類を変える（筆圧のある手書きの線・蛍光ペン・写真は変えない）
const _showSelBox13 = showSelBox;
showSelBox = function () {
  _showSelBox13();
  const ok = liveSel().filter(s => !s.pr && !s.hl && !s.ph && s.pts.length > 1);
  if (!ok.length) return;
  const del = $("sCopy") || $("sDel"); if (!del) return;
  const span = document.createElement("span");
  span.style.cssText = "display:flex;gap:5px;align-items:center";
  span.innerHTML = dashButtons(ok.every(s => (s.d || "") === (ok[0].d || "")) ? ok[0].d : "?", "data-sd");
  del.parentNode.insertBefore(span, del);
  span.querySelectorAll("[data-sd]").forEach(b => b.onclick = () => {
    const d = b.dataset.sd;
    changeSel(s => { const n = copyStroke(s); if (!s.pr && !s.hl && !s.ph && s.pts.length > 1) { if (d) n.d = d; else delete n.d; } return n; });
  });
};
const _copyStroke13 = copyStroke;
copyStroke = function (s, ch) { const n = _copyStroke13(s, ch); if (s.d && !(ch && "d" in ch)) n.d = s.d; return n; };
