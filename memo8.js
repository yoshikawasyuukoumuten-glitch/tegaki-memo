"use strict";
// 手書きメモ 8段目（試し）：いくつかのメモをタブで並べて、押して切り替える
// iPad の中：tegaki-tabDocs＝タブの並び [{id, t(名前), j(ドライブの元データのid)}]、tegaki-curdoc＝今のタブ、tegaki-doc-<id>＝それぞれの書きかけ

const MAX_TABS = 8;
let tabDocs = [], curDoc = null, switching = false;
const newDocId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
function docTitle() {
  if (meta.base || meta.name) return meta.base || meta.name;
  const s = Object.values(sources || {}).find(v => v.kind !== "photo");
  if (s && s.name) return s.name.replace(/\.pdf$/i, "");
  return "新しいメモ";
}
function isEmptyDoc() {
  stashPage();
  return !meta.site && !Object.keys(sources || {}).length && pages.every(p => !p.strokes.length);
}
function saveDocList() { localStorage.setItem("tegaki-tabDocs", JSON.stringify(tabDocs)); localStorage.setItem("tegaki-curdoc", curDoc); }

// 書きかけを覚える：今のタブの所にも入れる
const _localSave8 = localSave;
localSave = function () {
  _localSave8();                                  // tegaki-current（前からの所）
  if (!curDoc) return;
  try {
    localStorage.setItem("tegaki-doc-" + curDoc, localStorage.getItem("tegaki-current"));
    const d = tabDocs.find(x => x.id === curDoc);
    if (d) { d.t = docTitle(); d.j = meta.jsonId || null; d.dirty = !!dirty; }
    saveDocList(); showTabs();
  } catch (e) { toast("iPad の中に覚えきれませんでした。使わないタブを閉じて、早めに保存してください", 7000); }
};
const _showTitle8 = showTitle;
showTitle = function () { _showTitle8(); const d = tabDocs.find(x => x.id === curDoc); if (d) { d.t = docTitle(); d.dirty = !!dirty; showTabs(); } };

// ===== タブを並べる =====
function showTabs() {
  let h = tabDocs.map(d => `<div class="tab ${d.id === curDoc ? "on" : ""}"><button class="tg" data-id="${d.id}"><span class="tn">${d.dirty ? "● " : ""}${esc(d.t || "新しいメモ")}</span></button><button class="tx" data-x="${d.id}" title="閉じる">×</button></div>`).join("");
  h += `<button class="tadd" id="tAdd" title="新しいメモ">＋</button>`;
  $("tabs").innerHTML = h;
  $("tabs").querySelectorAll("[data-id]").forEach(b => b.onclick = () => switchDoc(b.dataset.id));
  $("tabs").querySelectorAll("[data-x]").forEach(b => b.onclick = () => closeDoc(b.dataset.x));
  $("tAdd").onclick = () => addDoc();
}
function resetTools() {
  if (typeof meas !== "undefined") { meas = null; poly = null; calib = false; }
  if (typeof sel !== "undefined") { sel = []; lasso = null; }
  closeDrops(); setTool(tool === "select" || tool === "measure" ? "pen" : tool);
}
function loadDoc(id) {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem("tegaki-doc-" + id) || "null"); } catch (e) {}
  curDoc = null;            // 読みこむ間は、どのタブの名前も書きかえない
  switching = true;
  try {
    if (saved && saved.memo) {
      if (saved.showL) Object.assign(showL, saved.showL); if (saved.activeL) activeL = saved.activeL;
      loadMemo(saved.memo, saved.meta || {}, saved.pi || 0); dirty = !!saved.dirty;
    } else startNew();
  } finally { switching = false; }
  curDoc = id; resetTools(); showTitle(); if (window.showLayers) showLayers();
  localStorage.setItem("tegaki-current", localStorage.getItem("tegaki-doc-" + id) || "");
  saveDocList(); showTabs();
}
function switchDoc(id) {
  if (id === curDoc) return;
  localSave();
  loadDoc(id);
}
function addDoc(silent) {
  if (tabDocs.length >= MAX_TABS) { toast("タブは " + MAX_TABS + " こまでです。使わないタブを閉じてください", 6000); return false; }
  localSave();
  const id = newDocId();
  tabDocs.push({id, t: "新しいメモ"});
  curDoc = id;
  switching = true; try { startNew(); } finally { switching = false; }
  resetTools(); localSave();
  if (!silent) toast("新しいメモのタブを足しました");
  return true;
}
function closeDoc(id) {
  const d = tabDocs.find(x => x.id === id); if (!d) return;
  if (d.dirty && !confirm("「" + (d.t || "新しいメモ") + "」には、まだ保存していない書き込みがあります。閉じると消えます。閉じますか？")) return;
  const idx = tabDocs.indexOf(d);
  tabDocs.splice(idx, 1); localStorage.removeItem("tegaki-doc-" + id);
  if (id === curDoc) {
    curDoc = null;
    if (tabDocs.length) loadDoc(tabDocs[Math.min(idx, tabDocs.length - 1)].id);
    else { const nid = newDocId(); tabDocs.push({id: nid, t: "新しいメモ"}); curDoc = nid; switching = true; try { startNew(); } finally { switching = false; } resetTools(); localSave(); }
  }
  saveDocList(); showTabs();
}

// 「新しいメモ」は、今のメモを消さずに、タブを足す
$("bNewMemo").onclick = () => { closeDrops(); addDoc(); };

// ドライブから「開く」ときは、別のタブに開く（もう開いているメモなら、そのタブへ）
const _loadMemo8 = loadMemo;
loadMemo = function (d, m, page) {
  if (switching || !curDoc) return _loadMemo8(d, m, page);
  const open = m && m.jsonId && tabDocs.find(x => x.j === m.jsonId);
  if (open) { if (open.id !== curDoc) switchDoc(open.id); toast("このメモは、もうタブで開いています"); return; }
  if (!isEmptyDoc()) { if (!addDoc(true)) return; }
  _loadMemo8(d, m, page);
  dirty = false; showTitle(); localSave();
};

// ===== はじめ：前の書きかけを1つ目のタブにする =====
(function initTabs() {
  try { tabDocs = JSON.parse(localStorage.getItem("tegaki-tabDocs") || "[]"); } catch (e) { tabDocs = []; }
  tabDocs = tabDocs.filter(d => d && d.id && localStorage.getItem("tegaki-doc-" + d.id));
  curDoc = localStorage.getItem("tegaki-curdoc");
  if (!tabDocs.length) {                 // 初めて：今のメモ（tegaki-current から読んだもの）を1つ目に
    curDoc = newDocId(); tabDocs = [{id: curDoc, t: docTitle()}];
    localSave();
  } else if (!tabDocs.some(d => d.id === curDoc)) loadDoc(tabDocs[0].id);
  else { localSave(); }               // 今のタブは、はじめに読んだ tegaki-current と同じ
  showTabs();
})();
