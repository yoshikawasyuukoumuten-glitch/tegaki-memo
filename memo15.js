"use strict";
// 手書きメモ 15段目（試し）：上書き保存 と 別名で保存
// 上書き保存（上の段のボタン）：今までの保存と同じ。同じ日は同じファイルに上書き、別の日は今日の日付の名前にして、前の名前は「不要」へ。
// 別名で保存（ファイル ▾）：現場と新しい名前を選んで、新しいファイルとして入れる。前のファイルはそのまま残す（動かさない）。

$("bSaveAs").onclick = async () => {
  if (busy) return;
  try { await getToken(); } catch (e) { toast(e.message); return; }
  closeDrops();
  const s = await pickSite("別名で保存：どの現場に入れますか");
  if (!s) return;
  const n = cleanName(prompt("新しい名前を入れてください（名前の頭には今日の日付が付きます）\n前のファイルは、そのまま残ります", meta.name ? meta.name + "_2" : ""));
  if (!n) { toast("名前が空なので、別名で保存をやめました"); return; }
  if (s.id !== meta.siteId) {         // 別の現場なら、図面PDF・写真もその現場の メモアプリ フォルダに入れ直す
    for (const sc of Object.values(sources)) { delete sc.driveId; delete sc.driveName; }
  }
  meta = {site: s.name, siteId: s.id, name: n};      // 新しいファイルとして保存（前のファイルの番号を持たない＝前のは動かさない）
  showTitle();
  await $("bSave").onclick();
};
