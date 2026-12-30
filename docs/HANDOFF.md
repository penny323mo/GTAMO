# GTAmo 開發交接紀錄

2026 年 12 月 30 日，澳門時間。開發已停止。這是供下一位維護者復現的工程版本，尚未通過產品驗收。歷史紀錄內的持續開發安排已結束。

## 固定版本

- [線上入口](https://penny323mo.github.io/GTAMO-play/game/) 的主選單顯示 v0.2.0、307e6c63、更新 2026/12/30 08:42。後續復現請用[固定編譯版本](https://penny323mo.github.io/GTAMO-play/game/play/307e6c63ba78bb82bc18/)。
- [遊戲原始碼 4332a56](https://github.com/penny323mo/GTAMO/commit/4332a5603f507fd9229138fd475a57b43075e220) 在 afterlight/。本次交接僅加入文件及停止狀態。初次收尾點為 `checkpoint-20261230-307e6c63`。Claude Code 最終交接標籤為 `gtamo-handover-20261230-307e6c63`。詳見 [完整報告](../HANDOVER.md) 及 [接手入口](../CLAUDE.md)。
- [公開靜態站 080b2b1](https://github.com/penny323mo/GTAMO-play/commit/080b2b140d24123968255c475a25e4589d62540b) 只存放可發佈內容。兩庫各自使用 main。只更新 GitHub Pages。舊 README 和 STATUS 內其他入口及 Vercel 發佈紀錄只供追溯。
- [Pages 部署紀錄](https://github.com/penny323mo/GTAMO-play/actions/runs/52648444986)。已讀回入口、版本清單、指定版本和 Service Worker。Mac WebKit 可免登入到羅馬街，65 項檔案核對一致。實體 iPhone 流暢度、發熱及長時間遊玩未驗收。

## 接手方式

在獨立乾淨的工作目錄使用 Node.js 24 或以上及 npm。先確認版本，再按需要安裝依賴。啟動命令只供接手者使用。

```sh
git status -sb
git rev-parse HEAD
git diff 4332a56 HEAD -- afterlight
cd afterlight
npm ci
npm run typecheck
GTAMO_PAGES_RELEASE=1 npm run dev
```

本機開發模式與 Pages 的預設設定有差異。要核對正式操控，先用固定版本。需要重建時，在獨立副本的 afterlight 內執行 `GTAMO_PAGES_RELEASE=1 npm run build` 和 `node tools/check-release.mjs`。從專案根目錄執行 `node .github/afterlight/release.mjs verify` 可檢查封裝。建置會更新 release-time.json，請保留原有版本紀錄。

## 驗收邊界

[最初範圍](../afterlight/design/owner-scope.md) 和 [核心玩法規格](../CORE_GAMEPLAY_RECOVERY.md) 記錄了方向改變。[評分標準](gameplay-quality-standard.md) 和 [評分檔](../state/gameplay-quality.json) 內的 R23 只覆核人物 9 項，證據權重為 25／100。其後不同路線的局部實驗不可累加。正式街景驗收仍為 0／200 個視向。

請先重播羅馬街的步跑急停、反方向攻擊、B1 上落車、煞停倒車和泊車位大幅轉鏡。車旁遮擋、動作重心、格鬥反應、跨區比例和手機效能仍需實機判斷。R52 的分層收步未取代正式 N 步態。R53 記錄了 620 像素掃動方向修正，沒有整體加分。

- [R50 轉向](../evidence/gameplay-quality/r50/probe.json)、[R51 受擊](../evidence/gameplay-quality/r51/probe.json)、[R52 跑步](../evidence/gameplay-quality/r52/probe.json)、[R53 鏡頭](../evidence/gameplay-quality/r53/probe.json) 分開列出測試環境、版本及限制。
- [素材紀錄](../evidence/gameplay-quality/assets.json) 和 [遊戲署名](../afterlight/public/THIRD-PARTY.txt) 需跟素材一同交接。原始素材、未發佈實驗和本機錄影沒有放在公開站。
- 本機進度按網站及瀏覽器保存。這次交接沒有驗證 Supabase 雲端存檔或跨裝置同步。沒有轉移帳號或憑證。
