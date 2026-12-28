# GTAmo 動作對比

從兩個可信嘅 `afterlight` 目錄分別載入遊戲本身嘅角色、骨架、物理同動畫。左邊係基線，右邊係合併後版本。每段為 10 秒、30 fps 無聲影片，按 60 Hz 模擬時鐘播放。呢個獨立角色場景唔代表城市或 iPhone 實機效能。

準備 Node.js 24+、兩份已按各自 lockfile 安裝依賴嘅遊戲、Playwright Chromium、支援 libx264 嘅 FFmpeg 同 ffprobe。兩份遊戲須用相同 long.glb、cuts.glb、行走同物理模組。喺新版 `afterlight` 執行，先將 `BEFORE` 指向基線嘅 `afterlight`，`TMPDIR` 指向外置 SSD 暫存目錄。

```sh
set -e
: "${BEFORE:?set BEFORE}" "${TMPDIR:?set TMPDIR}"
tool=tools/hero/action-reel/record.mjs
node "$tool" --check jump "$BEFORE" .
node "$tool" --check punch "$BEFORE" .
out=$(mktemp -d "$TMPDIR/GTAmo-actions.XXXXXX")
node "$tool" jump "$BEFORE" . "$out/jump"
node "$tool" punch "$BEFORE" . "$out/punch"
printf '%s\n' "$out/jump/reel.mp4" "$out/punch/reel.mp4"
```

- `--check` 無需瀏覽器或編碼器。Node 只略過 GLB 圖像綁定，保留原有頂點、蒙皮同骨架，逐格核對動作及構圖。正式錄影會用完整材質，每次只開一個瀏覽器。
- `jump` 涵蓋原地、步行、跑步起跳同空中收步。`punch` 喺三個角度重播同一組五拳，核對命中格、拳頭同受擊表面距離、左右手及扣血。
- 每個輸出目錄必須全新。保留 `reel.mp4`、`sheet.png`、`report.json`、兩邊各自嘅 `trace.json` 同原始 PNG。完整報告記錄來源 SHA-256、輸入、鏡頭、骨架同影片摘要。跨機 GPU、字型、編碼器可能令畫面雜湊不同。
