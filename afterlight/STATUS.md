# 《澳門夜行》接續紀錄

## 2026-12-26 10:48 澳門時間

- 既有 GTAmo 空目錄及掛載已核實，本地 Git main，未提交。3 名子代理及主控同時在跑，職責及峰值見 evidence/agents.jsonl。隔離的子代理工作目錄在外置碟 agent-tmp/GTAMO。
- 交接包原件未取得。原工具首次執行 ENOENT。未通過 BASELINE_OK，未根據正式 work.json 排號。保留根目錄予原包。不得製造原收據。
- afterlight 是獨立工程試玩開發。OSM 抽取 6/6，路網測試 3/3，TypeScript 檢查已過，街景放行 0/200。OSM 路線、人物首圖及初步網站調查不能替代正式放行。
- 待做：整合串流、遊戲操作和場景，實測兩個瀏覽器，審核及回歸。iPhone 未連接證實。外部部署未建立，無同名目標。

## 2026-12-26 10:59 澳門時間

- Owner 要求所有開發資源放外置 SSD。macOS 每次先核實 Ext 掛載並在此目錄執行 source tools/ssd.zsh。若未掛載停止，不在內置硬碟另起一份。專案、工作目錄、依賴、程式庫、瀏覽器、測試和渲染輸出、暫存都留在 Ext。
- Owner 已明確授權建立免費私人 repo、commit、push、PR 及免費 Vercel 預覽。保留其他專案。GitHub 私人 penny323mo/GTAMO，main 初始規格 4111a41 已讀回。整合分支 feat/afterlight-city。Vercel Hobby gtamo 已建立，有預覽保護。尚未發佈。
- 本機 npm test 31/31，包括人物、車輛、建築、街道剖面、C++ WASM、地圖串流索引、步跑、碰撞和維修。GIS Python 6/6。瀏覽器首頁首次 RED 404，正在實作。沒有交接工具驗收、真機或正式街景放行。

## 2026-12-26 11:10 澳門時間

已整合羅馬街 WebGPU 及 WebGL2 試玩。桌面 Chromium、WebKit 直屏、Chromium 橫屏實測行走、跳躍、暫停及轉鏡。Chromium 及 WebKit 皆在子路徑測試離線另開頁、移動、重載及私有網址隔離。全澳投影地圖可選區，現時仍開發路線選擇、車流、市民和分支。初版角色及駕駛已可操作，畫面上的進階戰鬥、聲音及地圖按鍵留待接線。進度屬工程試玩，0/200 正式街景。

已修正車身尺度及撞擊時點影響損傷的偏差，現按撞擊法線速度計算。全尺寸 Chromium 可實際使用 WebGPU，獨立 headless shell 初次啟動逾時。瀏覽器驗收不等於實機或正式驗收。
