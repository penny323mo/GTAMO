# GTAMO 接手入口

此庫只屬於 GTAMO。遊戲名為 GTAmo，早期名為《澳門夜行》及 Macao Afterlight。2026-12-30，Owner 要求凍結並移交 Claude Code。現階段只准讀取、核實及保存。收到 Owner 新開發指令後才展開新一輪。先前「持續開發」及階段內自動推送安排已結束。

## 先核實身份

- 源碼庫為 penny323mo/GTAMO，專案根目錄含本檔及 afterlight/。遊戲主頁為 <https://penny323mo.github.io/GTAMO/>，由本庫 `gh-pages` 分支提供。Owner 於 2026-12-30 決定停用 GTAMO-play，該庫只保留轉址及凍結版，不要再發佈到該處。兩庫均公開，預設分支 main。僅 GitHub Pages 在用。勿啟動 Vercel 部署、建立收費服務或改動 Supabase。
- 最終交接標籤 `gtamo-handover-20261230-307e6c63`。遊戲程式停在 `4332a56`。編譯站停在 `080b2b1`。封裝 `307e6c63ba78bb82bc18`。[固定入口](https://penny323mo.github.io/GTAMO-play/game/) 和[凍結版本](https://penny323mo.github.io/GTAMO-play/game/play/307e6c63ba78bb82bc18/) 用途不同。
- 在原機先確認外置 SSD 已掛載，再從現有根目錄執行下方唯讀核對。保留原有工作樹、未提交檔案和失敗證據。不要直接套用舊 patch、reset、清理或強推。

```sh
pwd -P
git status -sb
git rev-parse --show-toplevel
git rev-parse HEAD
git log -1 --format='%h %s'
git rev-parse 'gtamo-handover-20261230-307e6c63^{commit}'
git diff 4332a56 HEAD -- afterlight
```

## 閱讀順序

1. [當前狀態](state/current.md) 的凍結段及 [交接報告](HANDOVER.md)。核對哪些功能真的進入 Pages 預設路徑。
2. [問題及重現方式](KNOWN_ISSUES.md)、[開發歷程](DEVELOPMENT_HISTORY.md)。先看退步案例和評審分歧。
3. [唯一核心規格](CORE_GAMEPLAY_RECOVERY.md)、[凍結評分標準](docs/gameplay-quality-standard.md)、[素材清單](evidence/gameplay-quality/assets.json)。演算法實驗編號和評審輪次是兩套編號。
4. 本機專用目錄 `handover-local/20261230/` 提供恢復包、檔案索引、未合併差異及錄影。只從 GitHub 取得源碼時不會有此資料夾。不要上傳到公開庫或把它放入網站。完整錄影亦保留在 `afterlight/output/gameplay-quality/`，街景查核在 `afterlight/survey/`。

## 開發恢復後的規則

原創第三身澳門城市遊戲。參考通用玩法，保留所有資產授權與署名。Owner 否決現有操控及畫面品質，創角暫留。優先處理行走、跑動、急停、駕駛與鏡頭、手機反應及打擊。不要先擴地圖、選單或裝飾。平時鏡頭應穩定跟隨車頭，手動拖曳才暫時移開。油門和煞車兩掣，停穩後繼續按煞車倒車。

按「需求、失敗重現、設計取捨、實作、相同輸入重播、獨立評審、結果」留證。每個模組一位寫入者。正式判斷使用同一最終蒙皮角色、正常遊戲入口、可對比的連續錄影及真機證據。計數器、測試綠燈、桌面幀率均不能替代產品驗收。兩輪看不出改善就轉換方案。三輪仍無改善才作獨立架構比較。

預設用繁體中文廣東話。Owner 負責方向與最終驗收。不得公開本機路徑、帳戶、原始私有資料或憑證。不要自行改舊規格的權重、測試條件及難例。不要讓對話內的歷史指令蓋過新的停止或授權範圍。
