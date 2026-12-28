# 前踢、格擋與閃避連續對照

同一位着衫主角、同一位街坊、同一個持續移動嘅鏡頭。左邊用舊遊戲，右邊用整合動捕後嘅遊戲。由頭到尾冇重設、換人或跳位。工具重用 `tools/hero/action-reel/view.mjs` 嘅燈光、構圖檢查、鞋底量度及字幕，分別喺兩個可信嘅遊戲目錄載入對應模組。兩邊要有相同 long.glb、cuts.glb、物理、Walker 同 60 Hz 出招時鐘。

## 重播

準備好兩邊嘅依賴、Node.js 24 或以上、Playwright Chromium、FFmpeg 嘅 libx264 同 ffprobe。喺新版 afterlight 根目錄執行，`TMPDIR` 指向外置碟。基線目錄預設為同層嘅 rigBase15。

```sh
set -e
: "${TMPDIR:?set TMPDIR}"
before="${BEFORE:-../rigBase15}"
tool=tools/hero/contact-reel-record.mjs
node "$tool" --check "$before" .
out=$(mktemp -d "$TMPDIR/GTAmo-contact.XXXXXX")
node "$tool" "$before" . "$out/compare"
printf '%s\n' "$out/compare/reel.mp4" "$out/compare/sheet.png" "$out/compare/report.json"
```

`--check` 只用 Node，保留 GLB 骨骼、蒙皮及頂點，略過圖像綁定。錄影時單一 Chromium 依次用完整材質畫兩邊，每一個物理 tick 各有一張原圖。FFmpeg 同步並排輸出 1280 × 640、60 fps、5 秒無聲原速影片。輸出目錄必須係 TMPDIR 下嘅新目錄。每邊保留逐格 PNG 同 trace.json，總報告記錄所用遊戲模組、素材、工具、鏡頭、連續輸入、影片同摘要圖嘅雜湊。

## 閱讀證據

| 由 0 起計嘅 tick | 遊戲事件及覆核 |
| --- | --- |
| 15、32 | 起腳時相距 2.32 米。冇鎖定，六個有效 tick 都唔可以扣血。nearestMiss 記錄鞋底距離腰腹表面最近嗰一格。 |
| 64 至 87 | Walker 正常加速、行前同煞停，總共行近 0.88 米。 |
| 103、120 | 再次起腳，核對同一個對手由 60 降至 38 HP。金圈喺命中一刻最接近對手嘅鞋底頂點淡出，保留原位置 14 格。 |
| 166、256 | 同一個對手兩次還擊，先擋格再閃避。兩次均要出現反擊窗口，玩家全程維持 100 HP。 |

逐格用 Trainers 右鞋底頂點對照對手 pelvis、spine、chest 蒙皮三角面，保存最近頂點、三角面編號、世界座標同距離。命中結果另同遊戲 strikeProbe 比對。擋格量度來拳到手臂，閃避量度來拳到 Polo。距離只代表對應蒙皮表面，唔保證全身無穿模。檢查亦會拒絕新舊動作冇明顯變化、角色出框、鏡頭或輸入唔一致及根節點瞬移。呢個獨立場景唔涵蓋城市效能或實體手機。
