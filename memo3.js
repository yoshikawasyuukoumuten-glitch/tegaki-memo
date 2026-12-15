"use strict";
// 手書きメモ 3段目：図面PDFを読み込んで下じきにする・層（図面／手書き 黒／寸法 青／指示 赤）
// PDF を絵にする部品は pdf.js（pdfjs\、Mozilla、Apache-2.0）

// ===== iPad の中の置き場（IndexedDB）：図面PDFの中身 =====
let idbP = null;
function idb() {
  if (!idbP) idbP = new Promise((res, rej) => {
    const r = indexedDB.open("tegaki", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("src");
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  return idbP;
}
async function idbPut(k, v) { const db = await idb(); return new Promise((res, rej) => { const t = db.transaction("src", "readwrite"); t.objectStore("src").put(v, k); t.oncomplete = res; t.onerror = () => rej(t.error); }); }
async function idbGet(k) { const db = await idb(); return new Promise((res, rej) => { const r = db.transaction("src").objectStore("src").get(k); r.onsuccess = () => res(r.result || null); r.onerror = () => rej(r.error); }); }

// ===== pdf.js =====
let pdfjsP = null;
function pdfjs() {
  if (!pdfjsP) pdfjsP = import("./pdfjs/pdf.min.mjs").then(m => { m.GlobalWorkerOptions.workerSrc = "pdfjs/pdf.worker.min.mjs"; return m; });
  return pdfjsP;
}
const docs = new Map();      // src -> Promise<PDFDocumentProxy>
function getDoc(src) {
  if (!docs.has(src)) docs.set(src, (async () => {
    const lib = await pdfjs();
    const bytes = await idbGet(src);
    if (!bytes) throw new Error("図面PDFの中身が iPad にありません");
    return lib.getDocument({data: bytes.slice(), cMapUrl: "pdfjs/cmaps/", cMapPacked: true, standardFontDataUrl: "pdfjs/standard_fonts/", wasmUrl: "pdfjs/wasm/"}).promise;
  })());
  const p = docs.get(src);
  p.catch(() => docs.delete(src));
  return p;
}

// ===== 図面の下じき：ふだんは1枚の絵、大きく広げたら見えている所だけ細かく描き直す =====
const bgBase = new Map();     // "src|page" -> {canvas, k}
const bgBusy = new Set();
let hi = null, hiTask = null, hiTimer = null;
const MAXPX = 12e6;           // iPad の絵の大きさの上限より小さく
async function makeBase(bg) {
  const key = bg.src + "|" + bg.page;
  if (bgBase.has(key) || bgBusy.has(key)) return;
  bgBusy.add(key);
  try {
    const page = await (await getDoc(bg.src)).getPage(bg.page);
    const k = Math.min(3, Math.sqrt(MAXPX / (bg.w * bg.h)));
    const vp = page.getViewport({scale: k});
    const c = document.createElement("canvas"); c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
    const cx = c.getContext("2d"); cx.fillStyle = "#fff"; cx.fillRect(0, 0, c.width, c.height);
    await page.render({canvasContext: cx, viewport: vp}).promise;
    bgBase.set(key, {canvas: c, k});
    if (bgBase.size > 4) bgBase.delete(bgBase.keys().next().value);
    redraw();
  } catch (e) { toast("図面を出せませんでした：" + e.message, 8000); }
  finally { bgBusy.delete(key); }
}
function drawBg(c) {
  const bg = paper.bg, key = bg.src + "|" + bg.page;
  const b = bgBase.get(key);
  if (!b) { makeBase(bg); return; }
  c.drawImage(b.canvas, 0, 0, bg.w, bg.h);
  if (hi && hi.key === key && hi.s === view.s && hi.x === view.x && hi.y === view.y) c.drawImage(hi.canvas, hi.rx, hi.ry, hi.rw, hi.rh);
  else if (view.s * dpr > b.k * 1.15) { clearTimeout(hiTimer); hiTimer = setTimeout(renderHi, 250); }
}
async function renderHi() {
  if (!paper.bg || cur) return;
  const bg = paper.bg, key = bg.src + "|" + bg.page;
  const sc = view.s * dpr;
  const rx = Math.max(0, -view.x / view.s), ry = Math.max(0, -view.y / view.s);
  const rx1 = Math.min(bg.w, (W - view.x) / view.s), ry1 = Math.min(bg.h, (H - view.y) / view.s);
  if (rx1 <= rx || ry1 <= ry) return;
  const cw = Math.ceil((rx1 - rx) * sc), ch = Math.ceil((ry1 - ry) * sc);
  if (cw * ch > MAXPX) return;
  if (hiTask) { try { hiTask.cancel(); } catch (e) {} }
  const want = {key, s: view.s, x: view.x, y: view.y};
  try {
    const page = await (await getDoc(bg.src)).getPage(bg.page);
    const c = document.createElement("canvas"); c.width = cw; c.height = ch;
    const cx = c.getContext("2d"); cx.fillStyle = "#fff"; cx.fillRect(0, 0, cw, ch);
    hiTask = page.render({canvasContext: cx, viewport: page.getViewport({scale: sc}), transform: [1, 0, 0, 1, -rx * sc, -ry * sc]});
    await hiTask.promise; hiTask = null;
    if (view.s !== want.s || view.x !== want.x || view.y !== want.y || !paper.bg) return;
    hi = Object.assign(want, {canvas: c, rx, ry, rw: cw / sc, rh: ch / sc});
    redraw();
  } catch (e) { hiTask = null; }
}
window.drawBg = drawBg;

// PDF に入れる図面の絵（1インチに200点ほど、JPEG）
async function bgJpeg(bg) {
  const page = await (await getDoc(bg.src)).getPage(bg.page);
  const k = Math.min(200 / 72, Math.sqrt(MAXPX / (bg.w * bg.h)));
  const vp = page.getViewport({scale: k});
  const c = document.createElement("canvas"); c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
  const cx = c.getContext("2d"); cx.fillStyle = "#fff"; cx.fillRect(0, 0, c.width, c.height);
  await page.render({canvasContext: cx, viewport: vp}).promise;
  const blob = await new Promise(res => c.toBlob(res, "image/jpeg", 0.88));
  const bytes = new Uint8Array(await blob.arrayBuffer());
  c.width = c.height = 1;
  return {w: Math.ceil(vp.width), h: Math.ceil(vp.height), bytes};
}
window.bgJpeg = bgJpeg;

// ===== 図面PDFを読み込む =====
$("bImport").onclick = () => $("fImport").click();
$("fImport").onchange = async () => {
  const f = $("fImport").files[0]; $("fImport").value = "";
  if (!f) return;
  closeDrops();
  importPdf(new Uint8Array(await f.arrayBuffer()), f.name);
};
async function importPdf(bytes, fname) {
  const f = {name: fname};
  toast("図面を読み込んでいます…", 60000);
  try {
    const id = "src" + Date.now();
    await idbPut(id, bytes);
    const doc = await getDoc(id);
    const n = doc.numPages;
    const np = [];
    for (let i = 1; i <= n; i++) {
      const vp = (await doc.getPage(i)).getViewport({scale: 1});
      np.push(newPage({bg: {src: id, page: i, w: r2(vp.width), h: r2(vp.height)}}));
    }
    stashPage();
    sources[id] = {name: f.name};
    const empty = pages.length === 1 && !pages[0].strokes.length && !pages[0].paper.bg;
    let at;
    if (empty) { pages = np; at = 0; }
    else { pages.splice(pi + 1, 0, ...np); at = pi + 1; }
    pi = at; const p = pages[pi]; strokes = p.strokes; undoStack = p.undo; redoStack = p.redo; paper = p.paper;
    showL.bg = true;
    applyPaper(); fit(); showPageNo(); markDirty(); showLayers();
    toast("「" + f.name + "」を読み込みました（" + n + "ページ）" + (empty ? "" : "。今のページの後ろに入れました"), 6000);
  } catch (e) { toast("読み込めませんでした：" + e.message, 8000); }
}

// ===== ドライブから図面PDFを選ぶ（現場のフォルダの中を見ていく）=====
$("bImportDrive").onclick = async () => {
  if (busy) return;
  try { await getToken(); } catch (e) { toast(e.message); return; }
  closeDrops();
  const site = await pickSite("どの現場の図面ですか");
  if (!site) return;
  const stack = [site];
  const p = openModal("図面PDFを選ぶ");
  const show = async () => {
    const cur = stack[stack.length - 1];
    $("mHead").textContent = stack.map(s => s.name).join(" › ");
    $("mBody").innerHTML = "<p>読んでいます…</p>";
    try {
      const items = await gList(`'${cur.id}' in parents and (mimeType='${FOLDER}' or mimeType='application/pdf')`, "folder,name");
      const fol = items.filter(x => x.mimeType === FOLDER), pdf = items.filter(x => x.mimeType !== FOLDER);
      let h = stack.length > 1 ? `<button class="it" data-up="1">↑ 上のフォルダへ</button>` : "";
      h += fol.map(x => `<button class="it" data-f="${x.id}" data-n="${esc(x.name)}">📁 ${esc(x.name)}</button>`).join("");
      h += pdf.map(x => `<button class="it" data-p="${x.id}" data-n="${esc(x.name)}">📄 ${esc(x.name)}</button>`).join("");
      if (!fol.length && !pdf.length) h += "<p>このフォルダには、フォルダも PDF もありません。</p>";
      $("mBody").innerHTML = h;
      const up = $("mBody").querySelector("[data-up]"); if (up) up.onclick = () => { stack.pop(); show(); };
      $("mBody").querySelectorAll("[data-f]").forEach(b => b.onclick = () => { stack.push({id: b.dataset.f, name: b.dataset.n}); show(); });
      $("mBody").querySelectorAll("[data-p]").forEach(b => b.onclick = () => closeModal({id: b.dataset.p, name: b.dataset.n}));
    } catch (e) { $("mBody").innerHTML = `<p>${esc(e.message)}</p>`; }
  };
  show();
  const pick = await p;
  if (!pick) return;
  toast("ドライブから取ってきています…", 60000);
  try {
    const bytes = new Uint8Array(await (await gd(`drive/v3/files/${pick.id}?alt=media`)).arrayBuffer());
    await importPdf(bytes, pick.name);
  } catch (e) { toast("取ってこられませんでした：" + e.message, 8000); }
};

// ===== 層のボタン =====
function showLayers() {
  const act = LAYERS.find(l => l.id === activeL);
  $("lyName").innerHTML = `<span class="dot" style="background:${act.color}"></span>${act.name}`;
  let h = `<div class="ly"><button class="eye ${showL.bg ? "" : "off"}" data-eye="bg">図面<br>${showL.bg ? "見せる" : "隠す"}</button></div>`;
  for (const L of LAYERS) {
    if (L.photoOnly) { h += `<div class="ly"><button class="eye ${showL[L.id] ? "" : "off"}" data-eye="${L.id}">${L.name}<br>${showL[L.id] ? "見せる" : "隠す"}</button></div>`; continue; }
    h += `<div class="ly"><button class="sel ${L.id === activeL ? "on" : ""}" data-sel="${L.id}"><span><span class="dot" style="background:${L.color}"></span>${L.name}</span>${L.id === activeL ? "書いている" : "ここに書く"}</button>` +
      `<button class="eye ${showL[L.id] ? "" : "off"}" data-eye="${L.id}">${showL[L.id] ? "見せる" : "隠す"}</button></div>`;
  }
  $("layerBox").innerHTML = h;
  $("layerBox").querySelectorAll("[data-sel]").forEach(b => b.onclick = () => {
    activeL = b.dataset.sel; showL[activeL] = true; setTool("pen"); showLayers(); redraw(); localSave();
  });
  $("layerBox").querySelectorAll("[data-eye]").forEach(b => b.onclick = () => {
    const id = b.dataset.eye;
    showL[id] = !showL[id];
    if (id === activeL && !showL[id]) {     // 書いている層を隠したら、書く層を見えている別の層に変える
      const next = LAYERS.find(L => L.id !== id && !L.photoOnly && showL[L.id]) || LAYERS.find(L => L.id !== id && !L.photoOnly);
      activeL = next.id; showL[activeL] = true;
      toast(LAYERS.find(L => L.id === id).name + "を隠しました。これからは「" + next.name + "」の層に書きます", 5000);
    }
    showLayers(); redraw(); localSave();
  });
}
$("bLayer").onclick = () => { showLayers(); toggleDrop("layerBox"); };
showLayers(); redraw();
