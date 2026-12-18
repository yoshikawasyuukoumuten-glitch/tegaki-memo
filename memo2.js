"use strict";
// 手書きメモ 2段目：ページ・保存（ドライブ）・開く・PDF
// 置き場所：仕事\秀工務店\<年>\<現場>\メモアプリ\  直したら上書き。別の日に直したら頭6けたを直した日に変え、前の名前は <現場>\不要\ へ移す（消さない）。

// ===== ページ =====
let pages = [], pi = 0;
let meta = {};          // {site, siteId, folderId, name, base, date, jsonId, pdfId}
let dirty = false;
let sources = {};        // 読み込んだ図面PDF {id: {name, driveId, driveName}}。中身は iPad の中（IndexedDB）とドライブ
function newPage(pp) { const p = Object.assign({size: "A4", dir: "縦", grid: false}, pp || {}); if (!p.bg) delete p.bg; return {paper: p, strokes: [], undo: [], redo: []}; }
function stashPage() { const p = pages[pi]; if (!p) return; p.strokes = strokes; p.undo = undoStack; p.redo = redoStack; p.paper = paper; }
function showPage(i) {
  stashPage();
  pi = Math.max(0, Math.min(pages.length - 1, i));
  const p = pages[pi];
  strokes = p.strokes; undoStack = p.undo; redoStack = p.redo; paper = p.paper;
  applyPaper(); fit(); showPageNo();
}
function showPageNo() {
  $("bPage").innerHTML = (pi + 1) + "/" + pages.length + "<br>ページ";
  $("bPrev").disabled = pi === 0; $("bNext").disabled = pi === pages.length - 1;
}
$("bPrev").onclick = () => showPage(pi - 1);
$("bNext").onclick = () => showPage(pi + 1);
$("bPage").onclick = () => toggleDrop("pageBox");
$("bAddPage").onclick = () => {
  stashPage();
  const np = Object.assign({}, paper); delete np.bg;
  pages.splice(pi + 1, 0, newPage(np));
  markDirty(); closeDrops(); showPage(pi + 1);
  toast((pi + 1) + "ページ目を足しました（紙は前のページと同じ。図面のあとは白い紙）");
};
$("bDelPage").onclick = () => {
  if (pages.length === 1) { toast("ページが1つだけなので消せません。「このページを白紙に」を使ってください"); return; }
  if (!confirm((pi + 1) + "ページ目を消しますか？（このページは戻せません）")) return;
  stashPage(); pages.splice(pi, 1); pi = Math.min(pi, pages.length - 1);
  const p = pages[pi]; strokes = p.strokes; undoStack = p.undo; redoStack = p.redo; paper = p.paper;
  markDirty(); closeDrops();
  applyPaper(); fit(); showPageNo();
};

// ===== 書きかけを iPad の中に覚える（アプリを閉じても消えない）=====
let lsTimer = null;
function markDirty() { dirty = true; showTitle(); clearTimeout(lsTimer); lsTimer = setTimeout(localSave, 800); }
function localSave() {
  try { stashPage(); localStorage.setItem("tegaki-current", JSON.stringify({memo: serialize(), meta, dirty, pi, activeL, showL})); }
  catch (e) { toast("iPad の中に覚えきれませんでした。早めに保存してください"); }
}
function showTitle() {
  const t = meta.site ? meta.site + " › " + (meta.base || meta.name) : "（まだ保存していません）";
  $("title").textContent = (dirty ? "● " : "") + t;
  $("fileNote").textContent = meta.site ? "今のメモ：" + meta.site + " › メモアプリ › " + (meta.base || meta.name) : "今のメモ：まだドライブに保存していません";
}

// ===== 元データの形 =====
const r2 = v => Math.round(v * 100) / 100;
function serialize() {
  return {
    kind: "手書きメモ", ver: 2, app: VER, name: meta.name || "", site: meta.site || "", saved: new Date().toISOString(),
    sources,
    pages: pages.map(p => ({
      paper: p.paper, scale: p.scale || null,
      layers: LAYERS.map(L => ({id: L.id, name: L.name, color: L.color, show: showL[L.id],
        strokes: p.strokes.filter(st => (st.L || "hand") === L.id).map(st => { const a = []; for (const q of st.pts) a.push(r2(q[0]), r2(q[1]), r2(q[2])); const o = {b: st.base, pr: st.pr ? 1 : 0, p: a}; if (st.c) o.c = st.c; if (st.hl) o.h = 1; if (st.ph) o.ph = st.ph; if (st.g) o.g = st.g; if (st.d) o.d = st.d; if (st.fl) { o.fl = 1; o.fa = st.fa; } return o; })}))
    }))
  };
}
function deserialize(d) {
  if (!d || d.kind !== "手書きメモ" || !Array.isArray(d.pages)) throw new Error("手書きメモの元データではありません");
  return d.pages.map(pg => {
    const p = newPage(pg.paper);
    if (pg.scale) p.scale = pg.scale;
    for (const L of pg.layers || []) for (const j of L.strokes || []) {
      const pts = []; for (let i = 0; i + 2 < j.p.length; i += 3) pts.push([j.p[i], j.p[i + 1], j.p[i + 2]]);
      if (!pts.length) continue;
      const st = {id: nextId++, ord: nextId, L: L.id || "hand", base: j.b, pr: !!j.pr, pts}; if (j.c) st.c = j.c; if (j.h) st.hl = true; if (j.ph) st.ph = j.ph; if (j.g) st.g = j.g; if (j.d) st.d = j.d; if (j.fl) { st.fl = true; st.fa = j.fa || 0.3; } calcBB(st); p.strokes.push(st);
    }
    p.strokes.sort((a, b) => a.ord - b.ord);
    return p;
  });
}
function loadMemo(d, m, page) {
  pages = deserialize(d); meta = m || {}; sources = d.sources || {};
  pi = Math.max(0, Math.min(page || 0, pages.length - 1));
  const p = pages[pi]; strokes = p.strokes; undoStack = p.undo; redoStack = p.redo; paper = p.paper;
  applyPaper(); fit(); showPageNo(); showTitle();
}
function startNew() {
  let pp = {}; try { pp = JSON.parse(localStorage.getItem("tegaki-paper") || "{}"); } catch (e) {}
  pages = [newPage(pp)]; pi = 0; meta = {}; dirty = false; sources = {};
  const p = pages[0]; strokes = p.strokes; undoStack = p.undo; redoStack = p.redo; paper = p.paper;
  applyPaper(); fit(); showPageNo(); showTitle();
}
$("bNewMemo").onclick = () => {
  if (dirty && !confirm("保存していない書き込みがあります。新しいメモにすると消えます。よいですか？")) return;
  closeDrops(); startNew(); localSave();
};
$("bFile").onclick = () => { showTitle(); toggleDrop("fileBox"); };

// ===== 知らせ・選ぶ画面 =====
let toastT = null;
function toast(msg, ms) { const t = $("toast"); t.textContent = msg; t.style.display = "block"; clearTimeout(toastT); toastT = setTimeout(() => t.style.display = "none", ms || 4000); }
let modalDone = null;
function openModal(title) { $("mHead").textContent = title; $("mBody").innerHTML = "<p>読んでいます…</p>"; $("modal").classList.add("open"); return new Promise(res => modalDone = res); }
function closeModal(v) { $("modal").classList.remove("open"); const f = modalDone; modalDone = null; f && f(v); }
$("mCancel").onclick = () => closeModal(null);
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));

// ===== Google ドライブ（実測アプリと同じ登録を使う）=====
const CLIENT_ID = "332458196500-76atl3lol1g09k4n3nb053qvb96j5fjf.apps.googleusercontent.com";
const SCOPE = "https://www.googleapis.com/auth/drive";
const FOLDER = "application/vnd.google-apps.folder";
const SHIGOTO_ID = "1SSUx2TLUwt5WLGowAaLyPDwNyH3wceIe";   // ドライブの「仕事」（パソコン › マイ ノートパソコン › 仕事）
let gtok = null, gexp = 0, tokc = null;
function getToken() {      // ボタンを押したすぐ後に呼ぶ（ログインの小さな画面が開けるように）
  return new Promise((res, rej) => {
    if (gtok && Date.now() < gexp - 60000) return res(gtok);
    if (!(window.google && google.accounts && google.accounts.oauth2)) return rej(new Error("Google のログインの部品が読めません。ネットを確かめてください"));
    if (!tokc) tokc = google.accounts.oauth2.initTokenClient({client_id: CLIENT_ID, scope: SCOPE, callback: () => {}});
    tokc.callback = r => {
      if (r.error) return rej(new Error("ログインできませんでした"));
      if (!google.accounts.oauth2.hasGrantedAllScopes(r, SCOPE)) return rej(new Error("ドライブの許可が付いていません。もう一度押して、許可に印を入れてください"));
      gtok = r.access_token; gexp = Date.now() + (r.expires_in || 3600) * 1000; res(gtok);
    };
    tokc.error_callback = () => rej(new Error("ログインの画面が閉じられました"));
    tokc.requestAccessToken();
  });
}
async function gd(path, opt = {}) {
  const t = await getToken();
  let r;
  try { r = await fetch("https://www.googleapis.com/" + path, Object.assign({}, opt, {headers: Object.assign({}, opt.headers || {}, {Authorization: "Bearer " + t})})); }
  catch (e) { throw new Error("ネットにつながっていません"); }
  if (r.status === 401) { gtok = null; throw new Error("ログインが切れました。もう一度押してください"); }
  if (!r.ok) throw new Error("ドライブでうまくいきませんでした（" + r.status + "）");
  return r;
}
const qq = s => encodeURIComponent(s);
const qs = s => String(s).replace(/\\/g, "\\\\").replace(/'/g, "\\'");
async function gList(q, order) {
  const r = await gd(`drive/v3/files?q=${qq(q + " and trashed=false")}&fields=files(id,name,mimeType,modifiedTime)&orderBy=${qq(order || "name")}&pageSize=1000`);
  return (await r.json()).files || [];
}
async function gChild(parent, name, folder) {
  const f = await gList(`'${parent}' in parents and name='${qs(name)}'` + (folder ? ` and mimeType='${FOLDER}'` : ""));
  return f[0] || null;
}
async function gFolder(parent, name) {     // 無ければ作る
  const f = await gChild(parent, name, true);
  if (f) return f.id;
  const r = await gd("drive/v3/files?fields=id", {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({name, mimeType: FOLDER, parents: [parent]})});
  return (await r.json()).id;
}
async function gUpload(name, parent, body, type, id) {
  const fd = new FormData();
  fd.append("metadata", new Blob([JSON.stringify(id ? {} : {name, parents: [parent]})], {type: "application/json"}));
  fd.append("file", new Blob([body], {type}));
  return (await gd(`upload/drive/v3/files${id ? "/" + id : ""}?uploadType=multipart&fields=id,name`, {method: id ? "PATCH" : "POST", body: fd})).json();
}
async function gMove(id, from, to) { await gd(`drive/v3/files/${id}?addParents=${to}&removeParents=${from}&fields=id`, {method: "PATCH", headers: {"Content-Type": "application/json"}, body: "{}"}); }

// 現場を選ぶ：仕事 › 秀工務店 › <年> の中のフォルダ
let hqId = null;
async function pickSite(title) {
  const p = openModal(title);
  try {
    if (!hqId) { const h = await gChild(SHIGOTO_ID, "秀工務店", true); if (!h) throw new Error("ドライブに「仕事 › 秀工務店」が見つかりません"); hqId = h.id; }
    const years = (await gList(`'${hqId}' in parents and mimeType='${FOLDER}'`)).filter(f => /^\d{4}$/.test(f.name)).sort((a, b) => b.name.localeCompare(a.name));
    if (!years.length) throw new Error("「秀工務店」の中に年のフォルダがありません");
    let recent = []; try { recent = JSON.parse(localStorage.getItem("tegaki-sites") || "[]"); } catch (e) {}
    const showYear = async y => {
      $("mBody").innerHTML = "<p>読んでいます…</p>";
      const sites = (await gList(`'${y.id}' in parents and mimeType='${FOLDER}'`)).sort((a, b) => a.name.localeCompare(b.name, "ja"));
      const rc = recent.filter(r => sites.some(s => s.id === r.id));
      let h = `<div class="lbl">年</div><div class="yrs">` + years.map(v => `<button data-y="${v.id}" class="${v.id === y.id ? "on" : ""}">${esc(v.name)}</button>`).join("") + "</div>";
      if (rc.length) h += `<div class="lbl">最近使った現場</div>` + rc.map(s => `<button class="it" data-id="${s.id}" data-n="${esc(s.name)}">📁 ${esc(s.name)}</button>`).join("");
      h += `<div class="lbl">${esc(y.name)} の現場</div>` + sites.map(s => `<button class="it" data-id="${s.id}" data-n="${esc(s.name)}">📁 ${esc(s.name)}</button>`).join("");
      $("mBody").innerHTML = h;
      $("mBody").querySelectorAll("button[data-y]").forEach(b => b.onclick = () => showYear(years.find(v => v.id === b.dataset.y)).catch(e => toast(e.message)));
      $("mBody").querySelectorAll("button[data-id]").forEach(b => b.onclick = () => {
        const s = {id: b.dataset.id, name: b.dataset.n};
        recent = [s].concat(recent.filter(r => r.id !== s.id)).slice(0, 5);
        localStorage.setItem("tegaki-sites", JSON.stringify(recent));
        closeModal(s);
      });
    };
    const thisYear = String(new Date().getFullYear());
    await showYear(years.find(y => y.name === thisYear) || years[0]);
  } catch (e) { $("mBody").innerHTML = `<p>${esc(e.message)}</p>`; }
  return p;
}

const ymd = () => { const d = new Date(); return String(d.getFullYear()).slice(2) + String(d.getMonth() + 1).padStart(2, "0") + String(d.getDate()).padStart(2, "0"); };
const cleanName = s => String(s || "").replace(/[\\/:*?"<>|\r\n\t]/g, "").trim();

// ===== 保存 =====
let busy = false;
$("bSave").onclick = async () => {
  if (busy) return;
  try { await getToken(); } catch (e) { toast(e.message); return; }
  busy = true; $("bSave").disabled = true;
  try {
    stashPage();
    if (!meta.siteId) {
      const s = await pickSite("どの現場に保存しますか");
      if (!s) return;
      const n = cleanName(prompt("メモの名前を入れてください（例：キッチン寸法）\n名前の頭には今日の日付が付きます", ""));
      if (!n) { toast("名前が空なので、保存をやめました"); return; }
      meta = {site: s.name, siteId: s.id, name: n};
    }
    toast("保存しています…", 60000);
    if (!meta.folderId) meta.folderId = await gFolder(meta.siteId, "メモアプリ");
    const today = ymd();
    await uploadSources();
    const body2 = JSON.stringify(serialize());
    const pdf = await makePdf();
    if (meta.jsonId && meta.date === today) {
      // 同じ日：同じファイルに上書き
      await gUpload(null, null, body2, "application/json", meta.jsonId);
      if (meta.pdfId) await gUpload(null, null, pdf, "application/pdf", meta.pdfId);
      else meta.pdfId = (await gUpload(meta.base + ".pdf", meta.folderId, pdf, "application/pdf")).id;
    } else {
      // 初めて・別の日：今日の日付の名前で入れて、前の名前のものは「不要」へ
      let base = today + "_" + meta.name, k = 1;
      const have = new Set((await gList(`'${meta.folderId}' in parents`)).map(f => f.name));
      while (have.has(base + "_元データ.json") || have.has(base + ".pdf")) base = today + "_" + meta.name + "_" + (++k);
      const j = await gUpload(base + "_元データ.json", meta.folderId, body2, "application/json");
      const p = await gUpload(base + ".pdf", meta.folderId, pdf, "application/pdf");
      if (meta.jsonId) {
        const fu = await gFolder(meta.siteId, "不要");
        await gMove(meta.jsonId, meta.folderId, fu);
        if (meta.pdfId) await gMove(meta.pdfId, meta.folderId, fu);
      }
      Object.assign(meta, {jsonId: j.id, pdfId: p.id, date: today, base});
    }
    dirty = false; localSave(); showTitle();
    toast("保存しました：" + meta.site + " › メモアプリ › " + meta.base + ".pdf と _元データ.json", 6000);
  } catch (e) { toast(e.message, 8000); }
  finally { busy = false; $("bSave").disabled = false; }
};

// 読み込んだ図面PDF（元の形のまま）を、同じ メモアプリ フォルダに1回だけ入れる
async function uploadSources() {
  const used = new Set(pages.map(p => p.paper.bg && p.paper.bg.src).filter(Boolean));
  for (const id of used) {
    const sc = sources[id];
    if (!sc || sc.driveId) continue;
    const bytes = await idbGet(id);
    if (!bytes) throw new Error("図面PDF「" + sc.name + "」の中身が iPad にありません。もう一度読み込んでください");
    const nm = ymd() + "_元図面_" + cleanName(sc.name.replace(/\.pdf$/i, "")) + ".pdf";
    const r = await gUpload(nm, meta.folderId, bytes, "application/pdf");
    sc.driveId = r.id; sc.driveName = nm;
  }
}
// 開いたメモの図面PDFが iPad に無ければ、ドライブから取ってくる
async function fetchSources() {
  for (const [id, sc] of Object.entries(sources)) {
    if (await idbGet(id)) continue;
    if (!sc.driveId) continue;
    const buf = new Uint8Array(await (await gd(`drive/v3/files/${sc.driveId}?alt=media`)).arrayBuffer());
    await idbPut(id, buf);
  }
}

// ===== 開く =====
$("bOpen").onclick = async () => {
  if (busy) return;
  if (dirty && !confirm("保存していない書き込みがあります。別のメモを開くと消えます。よいですか？")) return;
  try { await getToken(); } catch (e) { toast(e.message); return; }
  closeDrops();
  const s = await pickSite("どの現場のメモを開きますか");
  if (!s) return;
  const p = openModal(s.name + " のメモ");
  try {
    const f = await gChild(s.id, "メモアプリ", true);
    const all = f ? await gList(`'${f.id}' in parents`, "modifiedTime desc") : [];
    const js = all.filter(x => /_元データ\.json$/.test(x.name));
    if (!js.length) { $("mBody").innerHTML = "<p>この現場には、まだメモがありません。</p>"; }
    else {
      $("mBody").innerHTML = js.map(x => `<button class="it" data-id="${x.id}">📝 ${esc(x.name.replace(/_元データ\.json$/, ""))}</button>`).join("");
      $("mBody").querySelectorAll("button[data-id]").forEach(b => b.onclick = () => closeModal(js.find(x => x.id === b.dataset.id)));
    }
    const pick = await p;
    if (!pick) return;
    toast("開いています…", 30000);
    const d = JSON.parse(await (await gd(`drive/v3/files/${pick.id}?alt=media`)).text());
    const base = pick.name.replace(/_元データ\.json$/, "");
    const pdf = all.find(x => x.name === base + ".pdf");
    const m = /^(\d{6})_(.*)$/.exec(base);
    sources = d.sources || {};
    await fetchSources();
    loadMemo(d, {site: s.name, siteId: s.id, folderId: f.id, name: d.name || (m ? m[2] : base), base, date: m ? m[1] : "", jsonId: pick.id, pdfId: pdf ? pdf.id : null});
    dirty = false; localSave(); showTitle();
    toast("開きました：" + base + "（" + pages.length + "ページ）");
  } catch (e) { closeModal(null); toast(e.message, 8000); }
};

// ===== PDF（見えている線を重ねた1冊。紙の大きさはページごと）=====
const pn = v => (Math.round(v * 100) / 100).toString();
const rgb = hex => { const n = parseInt(hex.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255].map(v => pn(v)).join(" "); };
function pageOps(pg, hasImg, phs) {
  let w, h;
  if (pg.paper.bg) { w = pg.paper.bg.w; h = pg.paper.bg.h; }
  else { const [a, b] = PAPERS[pg.paper.size]; [w, h] = pg.paper.dir === "縦" ? [a * MM, b * MM] : [b * MM, a * MM]; }
  const Y = y => pn(h - y), X = pn;
  const o = [];
  if (hasImg) o.push(`q ${pn(w)} 0 0 ${pn(h)} 0 0 cm /Im0 Do Q`);
  o.push("1 J 1 j");
  if (pg.paper.grid && !pg.paper.bg && showL.grid !== false) {
    if (window.wakuClipOps) o.push(...wakuClipOps(pg, Y));     // 図面枠のときは、枠の内側だけ
    const st = gridStep(pg.paper);
    const gr = gridRatio(pg.paper);
    for (const major of [false, true]) {
      if (!major && st < 2.5) continue;          // 細い線が紙の上で 1mm より混むときは、こい線だけ
      o.push(major ? "0.77 G 0.35 w" : "0.89 G 0.25 w");
      for (let i = 0; i * st <= w + 0.01; i++) if ((i % gr === 0) === major) o.push(`${X(i * st)} 0 m ${X(i * st)} ${pn(h)} l S`);
      for (let j = 0; j * st <= h + 0.01; j++) if ((j % gr === 0) === major) o.push(`0 ${Y(j * st)} m ${pn(w)} ${Y(j * st)} l S`);
    }
  }
  if (pg.paper.grid && !pg.paper.bg && showL.grid !== false && window.wakuClipOps && wakuClipOps(pg, Y).length) o.push("Q");
  if (window.wakuOps) o.push(...wakuOps(pg, Y));       // 図面枠と表題欄
  // 貼った写真（線より下）
  for (const ph of phs || []) {
    const a = ph.st.pts[0], b = ph.st.pts[1];
    o.push(`q ${pn(b[0] - a[0])} 0 0 ${pn(b[1] - a[1])} ${X(a[0])} ${Y(b[1])} cm /${ph.name} Do Q`);
  }
  let col = "";
  const vis = pg.strokes.filter(st => !st.ph && showL[st.L || "hand"]);
  // 塗り（半透明。線より下）
  for (const st of vis) {
    if (!st.fl || st.pts.length < 3) continue;
    const P = st.pts;
    o.push(`q /GF${Math.round((st.fa || 0.3) * 100)} gs ${rgb(inkOf(st))} rg ${X(P[0][0])} ${Y(P[0][1])} m ` + P.slice(1).map(q => `${X(q[0])} ${Y(q[1])} l`).join(" ") + " h f Q");
  }
  const hls = vis.filter(st => st.hl);
  if (hls.length) {
    o.push("q /GSm gs");
    for (const st of hls) {
      const P = st.pts, c0 = rgb(st.c || "#fff066");
      let d = `${c0} RG ${pn(st.base)} w ${X(P[0][0])} ${Y(P[0][1])} m`;
      if (P.length === 1) d += ` ${X(P[0][0] + 0.01)} ${Y(P[0][1])} l`;
      for (let k = 1; k < P.length; k++) {
        const s0 = k === 1 ? P[0] : mid(P[k - 2], P[k - 1]), c = P[k - 1], e = mid(P[k - 1], P[k]);
        const c1 = [s0[0] + 2 / 3 * (c[0] - s0[0]), s0[1] + 2 / 3 * (c[1] - s0[1])], c2 = [e[0] + 2 / 3 * (c[0] - e[0]), e[1] + 2 / 3 * (c[1] - e[1])];
        d += ` ${X(c1[0])} ${Y(c1[1])} ${X(c2[0])} ${Y(c2[1])} ${X(e[0])} ${Y(e[1])} c`;
      }
      if (P.length > 1) d += ` ${X(P[P.length - 1][0])} ${Y(P[P.length - 1][1])} l`;
      o.push(d + " S");
    }
    o.push("Q");
  }
  for (const st of vis) {
    if (st.hl || st.fl) continue;
    const c0 = rgb(inkOf(st));
    if (c0 !== col) { o.push(`${c0} RG ${c0} rg`); col = c0; }
    const P = st.pts, n = P.length;
    if (st.d && window.DASH && DASH[st.d] && n > 1) {     // 点線・一点鎖線・二点鎖線（筆圧なしの線）
      o.push(`[${dashFor(st.d, st.base).map(pn).join(" ")}] 0 d ${pn(st.base)} w ${X(P[0][0])} ${Y(P[0][1])} m ` + P.slice(1).map(q => `${X(q[0])} ${Y(q[1])} l`).join(" ") + " S [] 0 d");
      continue;
    }
    if (n === 1) { const r = widthOf(st, P[0][2]); o.push(`${pn(r)} w ${X(P[0][0])} ${Y(P[0][1])} m ${X(P[0][0])} ${Y(P[0][1])} l S`); continue; }
    for (let k = 1; k < n; k++) {
      if (k === 1) {
        const m = mid(P[0], P[1]);
        o.push(`${pn(widthOf(st, P[0][2]))} w ${X(P[0][0])} ${Y(P[0][1])} m ${X(m[0])} ${Y(m[1])} l S`);
      } else {
        const s0 = mid(P[k - 2], P[k - 1]), c = P[k - 1], e = mid(P[k - 1], P[k]);
        const c1 = [s0[0] + 2 / 3 * (c[0] - s0[0]), s0[1] + 2 / 3 * (c[1] - s0[1])], c2 = [e[0] + 2 / 3 * (c[0] - e[0]), e[1] + 2 / 3 * (c[1] - e[1])];
        o.push(`${pn(widthOf(st, c[2]))} w ${X(s0[0])} ${Y(s0[1])} m ${X(c1[0])} ${Y(c1[1])} ${X(c2[0])} ${Y(c2[1])} ${X(e[0])} ${Y(e[1])} c S`);
      }
    }
    const t = mid(P[n - 2], P[n - 1]);
    o.push(`${pn(widthOf(st, P[n - 1][2]))} w ${X(t[0])} ${Y(t[1])} m ${X(P[n - 1][0])} ${Y(P[n - 1][1])} l S`);
  }
  return {w, h, ops: o.join("\n")};
}
async function deflate(u8) {
  if (!window.CompressionStream) return null;
  const s = new Blob([u8]).stream().pipeThrough(new CompressionStream("deflate"));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
async function makePdf() {
  stashPage();
  const enc = new TextEncoder();
  const objs = [];               // [文字 or Uint8Array の並び]
  const n = pages.length;
  objs.push(["<< /Type /Catalog /Pages 2 0 R >>"]);
  objs.push([`<< /Type /Pages /Count ${n} /Kids [${pages.map((_, i) => `${3 + i * 2} 0 R`).join(" ")}] >>`]);
  // ページの番号：1=カタログ 2=ページの束、そのあと ページごとに [ページ, 中身, (図面の絵)]
  const kids = [];
  const body = [];
  for (let i = 0; i < n; i++) {
    const pg = pages[i];
    const img = (pg.paper.bg && showL.bg && window.bgJpeg) ? await bgJpeg(pg.paper.bg) : null;
    const phs = [];
    for (const st of pg.strokes) {
      if (!st.ph || !showL[st.L || "hand"]) continue;
      const sc = sources[st.ph], bytes = await idbGet(st.ph);
      if (sc && bytes) phs.push({name: "P" + phs.length, st, bytes, w: sc.w, h: sc.h});
    }
    const {w, h, ops} = pageOps(pg, !!img, phs);
    const raw = enc.encode(ops), z = await deflate(raw);
    const data = z || raw;
    const pid = 3 + body.length, cid = pid + 1, iid = img ? pid + 2 : 0;
    let nx = pid + 2 + (img ? 1 : 0);
    phs.forEach(ph => ph.obj = nx++);
    const xo = (img ? `/Im0 ${iid} 0 R ` : "") + phs.map(ph => `/${ph.name} ${ph.obj} 0 R`).join(" ");
    kids.push(pid);
    body.push([`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pn(w)} ${pn(h)}] /Contents ${cid} 0 R /Resources << ${xo ? `/XObject << ${xo} >>` : ""} /ExtGState << /GSm << /Type /ExtGState /BM /Multiply >> /GF20 << /Type /ExtGState /ca 0.2 >> /GF30 << /Type /ExtGState /ca 0.3 >> /GF45 << /Type /ExtGState /ca 0.45 >> /GF100 << /Type /ExtGState /ca 1 >> >> >> >>`]);
    body.push([`<< /Length ${data.length}${z ? " /Filter /FlateDecode" : ""} >>\nstream\n`, data, "\nendstream"]);
    if (img) body.push([`<< /Type /XObject /Subtype /Image /Width ${img.w} /Height ${img.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.bytes.length} >>\nstream\n`, img.bytes, "\nendstream"]);
    for (const ph of phs) body.push([`<< /Type /XObject /Subtype /Image /Width ${ph.w} /Height ${ph.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${ph.bytes.length} >>\nstream\n`, ph.bytes, "\nendstream"]);
  }
  objs[1] = [`<< /Type /Pages /Count ${n} /Kids [${kids.map(k => k + " 0 R").join(" ")}] >>`];
  objs.push(...body);
  const parts = [], offs = []; let len = 0;
  const put = x => { const b = typeof x === "string" ? enc.encode(x) : x; parts.push(b); len += b.length; };
  put("%PDF-1.4\n"); put(new Uint8Array([0x25, 0xE2, 0xE3, 0xCF, 0xD3, 0x0A]));
  objs.forEach((o, i) => { offs.push(len); put(`${i + 1} 0 obj\n`); o.forEach(put); put("\nendobj\n"); });
  const xref = len;
  put(`xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map(v => String(v).padStart(10, "0") + " 00000 n \n").join(""));
  put(`trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  const out = new Uint8Array(len); let k = 0; for (const b of parts) { out.set(b, k); k += b.length; }
  return out;
}

// ===== はじめ =====
(function init() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem("tegaki-current") || "null"); } catch (e) {}
  resize();
  if (saved && saved.memo) {
    try { if (saved.showL) Object.assign(showL, saved.showL); if (saved.activeL) activeL = saved.activeL; loadMemo(saved.memo, saved.meta || {}, saved.pi || 0); dirty = !!saved.dirty; showTitle(); }
    catch (e) { startNew(); }
  } else startNew();
  initFloat();
})();
