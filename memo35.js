"use strict";
// 手書きメモ 35：左の列の整理（12/16 信明さん「B でお願い」）
// 似た道具を1つのボタンにまとめて、押すと上の行の左はしに中身が出る（前に使ったものを覚えておく）。
//   線・図形 ＝ 直線・図形 ／ 線編集 ＝ 複線・伸縮・コーナー ／ 記号 ＝ 設備・建具・木造
// 並び：ペン 蛍光 消す 選ぶ ┆ 線・図形 線編集 塗る ┆ 測る 記号 ┆ 戻す やり直し
// もとのボタン（直線・図形・複線・伸縮・設備・建具）は、見えなくしただけで、中では今までどおり使う。
let eqLastCat = localStorage.getItem("tegaki-eqlast") || (eqCat !== "木造" ? eqCat : "電気");
const GRP = [
  {id: "gLine", ic: "／", name: "線・図形", items: [
    {k: "line", n: "／ 直線", go: () => $("bLine").onclick(), on: () => tool === "line" && lineShape === "line"},
    {k: "shape", n: "△ 図形", go: () => $("bShape").onclick(), on: () => tool === "line" && lineShape !== "line"}]},
  {id: "gEdit", ic: "✂", name: "線編集", items: [
    {k: "offset", n: "⫽ 複線", go: () => setTool("offset"), on: () => tool === "offset"},
    {k: "trim", n: "⇥ 伸縮", go: () => { trMode = "trim"; localStorage.setItem("tegaki-trmode", trMode); trBase = null; crFirst = null; setTool("trim"); }, on: () => tool === "trim" && trMode === "trim"},
    {k: "corner", n: "⌐ コーナー", go: () => { trMode = "corner"; localStorage.setItem("tegaki-trmode", trMode); trBase = null; crFirst = null; setTool("trim"); }, on: () => tool === "trim" && trMode === "corner"}]},
  {id: "gSym", ic: "⚡", name: "記号", items: [
    {k: "equip", n: "⚡ 設備", go: () => { if (eqCat === "木造") { eqCat = EQUIP[eqLastCat] && eqLastCat !== "木造" ? eqLastCat : "電気"; eqIdx = 0; saveEq(); } setTool("equip"); }, on: () => tool === "equip" && eqCat !== "木造"},
    {k: "sash", n: "🚪 建具", go: () => setTool("sash"), on: () => tool === "sash"},
    {k: "wood", n: "▣ 木造", go: () => { if (eqCat !== "木造") { eqLastCat = eqCat; localStorage.setItem("tegaki-eqlast", eqCat); eqCat = "木造"; eqIdx = 0; saveEq(); } setTool("equip"); }, on: () => tool === "equip" && eqCat === "木造"}]},
];
(function () {
  const T = $("tools");
  const css = document.createElement("style");
  css.textContent = "#tools .tdv{flex:0 0 auto;height:0;border-top:2px dashed #aaa;margin:1px 6px} #grpBox button{font-weight:bold} #grpBox{padding-right:6px;border-right:1px solid #ccc}";
  document.head.append(css);
  for (const g of GRP) {
    const b = document.createElement("button"); b.id = g.id; b.innerHTML = `<span class="ic">${g.ic}</span>${g.name}`;
    b.onclick = () => { const k = localStorage.getItem("tegaki-" + g.id) || g.items[0].k; (g.items.find(i => i.k === k) || g.items[0]).go(); };
    g.btn = b;
  }
  const hide = ["bLine", "bShape", "bOffset", "bTrim", "bEquip", "bSash"];
  hide.forEach(id => { const e = $(id); if (e) e.style.display = "none"; });
  const dv = () => { const d = document.createElement("div"); d.className = "tdv"; return d; };
  const kids = [...T.children], spacer = kids.find(e => e.tagName === "DIV" && !e.id);
  const known = new Set(["bPen", "bHl", "bErLine", "bSel", "bFill", "bMeas", "bUndo", "bRedo", ...hide]);
  const others = kids.filter(e => e !== spacer && !known.has(e.id));      // 消す（部分）など、ほかのボタンは「選ぶ」のあとにそのまま
  const order = [$("bPen"), $("bHl"), $("bErLine"), $("bSel"), ...others, dv(), GRP[0].btn, GRP[1].btn, $("bFill"), dv(), $("bMeas"), GRP[2].btn, spacer, $("bUndo"), $("bRedo"), ...hide.map(id => $(id)).filter(Boolean)];
  for (const e of order) if (e) T.append(e);
})();
const grpBox = document.createElement("div"); grpBox.id = "grpBox"; grpBox.className = "optrow";
$("opts").prepend(grpBox);
function curGrp() { for (const g of GRP) { const it = g.items.find(i => i.on()); if (it) return {g, it}; } return null; }
function refreshGrp() {
  const c = curGrp();
  for (const g of GRP) g.btn.classList.toggle("on", !!c && c.g === g);
  grpBox.classList.toggle("open", !!c);
  if (!c) return;
  localStorage.setItem("tegaki-" + c.g.id, c.it.k);
  grpBox.innerHTML = c.g.items.map(i => `<button data-gk="${i.k}" class="${i === c.it ? "on" : ""}">${i.n}</button>`).join("");
  grpBox.querySelectorAll("[data-gk]").forEach(b => b.onclick = () => c.g.items.find(i => i.k === b.dataset.gk).go());
  // 線編集の行（伸縮／コーナー）は、この行と同じなので出さない
  if (typeof trBox !== "undefined") trBox.classList.remove("open");
  // 設備の種類から「木造」を外す（木造は「記号」の中で選ぶ）。木造のときは、ほかの種類を出さない
  const eb = $("equipBox");
  if (eb && tool === "equip") eb.querySelectorAll("[data-cat]").forEach(b => { b.style.display = (b.dataset.cat === "木造") === (eqCat === "木造") ? "" : "none"; });
}
{ const _st = setTool; setTool = function (t) { _st(t); refreshGrp(); }; }
{ const _so = showOpts; showOpts = function () { _so(); refreshGrp(); }; }
{ const _se = showEquipBox; showEquipBox = function () { _se(); refreshGrp(); }; }
refreshGrp();
