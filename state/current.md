# GTAmo 目前狀態

更新於 2026-12-31。方案 B 重建進行中，分支 `claude/rebuild-core`。

- 規格：[SDD](../docs/rebuild/SDD.md)、[總計劃](../docs/rebuild/MASTER_PLAN.md)、[驗收矩陣](../docs/rebuild/ACCEPTANCE.md)、[缺陷總表](../docs/rebuild/DEFECTS.md)、[技術債](../docs/rebuild/TECH_DEBT.md)、[技術決策](../docs/rebuild/DECISIONS.md)、[動作素材登記](../docs/rebuild/motion-ledger.json)
- 主頁：<https://penny323mo.github.io/GTAMO/>，封裝以主頁讀回為準（源碼見 `main` 最新提交）。由本庫 `gh-pages` 分支提供。GTAMO-play 已停用，只留轉址及凍結版。
- 版本保護核對（2026-12-30）：13 個舊工作樹及其提交仍在，交接標籤沒有移動，凍結版可以開啟。工作樹內未提交的內容未逐檔比對。
- 正式版 `/game/` 及凍結版 `307e6c63ba78bb82bc18` 沒有改動。
- 階段：P0。
- 人物：主角及八款途人已改用 Rocketbox 寫實人物及同一套錄影步態。創角功能暫時收起，見[復原清單](../docs/rebuild/RESTORE.md)及[人物庫標準](../docs/rebuild/LIBRARY.md)。
- 打鬥：出拳、踢、格擋、跌倒及起身改用真人錄影，加入步法、擊退及聲音。
- 已改善：車流永久停死、每格重複上載、拍波跑上身、一鍵搶私家車。
- 聲音：腳步、引擎、輪胎、撞車、車門、響按及街道環境已接入，選單可關。已在遊戲輸出錄得訊號，未經真機試聽。
- 搶車後，司機起身會走開。
- 星際酒店：由 Blender 腳本重做，外形及招牌按 2026 年 CC0 實景相量度，開局改為正面望向酒店。車道圍欄、旅遊巴及大堂內部未做。
- 撞車：雙方有動量，車身會凹，有碎片及蒸氣，單車及途人會被撞低。街上人車加倍（手機較少）。星際旁公園地面窿已補。
- 友誼大馬路：39 個地盤已由通用外牆換成專門模型（來源是 Owner 的 Touge Run）。
- 城市日大馬路：雅詩閣、天鑽、美高梅金獅及大電視、城市日前地巴士總站已由 `afterlight/tools/frontage/nape.py` 產生。壹號廣場已核對，總統酒店側面黑牆已改。澳門金融中心未找到實景相，未能核實。
- 任務一「末班船」：接任務、駕駛、打鬥、追賊車、警察追捕、交件、結算及重試，見[規格](../docs/rebuild/MISSION_1.md)。下一步：獨立評審，再按結果排序。
- 品質 56／100：第六輪獨立評審（版本 `63bda47`），見[摘要](../docs/rebuild/REVIEW_6.md)。其後的改動未重評。完成度約 45% 為接手審查數字。實體 iPhone 為 UNVERIFIED。
- 2026-12-31 已改：大佬的車可用來逃走及由該處重試、街上行人、拳腳受擊及側面鏡頭、撞車後塞車、動作捕捉跳躍、司機坐姿。
- 第五輪評審後已改（只有自測）：警察追捕、受擊後退、步行鏡頭跟隨、闊街車流、途人轉街角、小地圖行車路線、碼頭檢查點及交件位置、被前後夾住的車可倒出。
- 其後再改（只有自測）：夜間車頭燈、落車後面向對手、車會停低讓打鬥、撞車耐力、燈柱可撞倒、賊車在車頭前開出及追車有時間上限、對手不再卡入車身並會繞過車角、車邊打鬥鏡頭、任務標記位置。
- 任務一：按鍵試玩程式於桌面由接任務連續走到「任務完成」，最近一次（源碼 `63bda47`）約 7 分鐘，由檢查點重試三次，評級 C。之前兩次（源碼 `4fa4f5b` 之後）未完成，原因已改。程式讀取遊戲內部位置，不等於真人試玩，難度未有真人核實。
- 主要缺口：真機未驗；最重位置曾量得約 90 萬至 100 萬三角形，超出 80 萬目標；聲音未經試聽；打鬥未與標竿錄影比較；夾在車與巴士之間時鏡頭仍偏高；地標以外街景簡單。
- 第六輪之後已改（只有自測）：駕駛物理及車身表現改用 Touge Run 的做法、撞擊有動量、每間商舖各自招牌及店內陳設、長街分成不同樓宇、街道設施、步行起步及急停、手機調色、街上企定傾偈的人、湖邊及海邊欄杆與步道、車尾鐵皮及車牌跟住凹陷、逃走重試時車放回行車線。
- 任務一最近一次自動試玩（源碼 `c338384` 的內容）6 分 13 秒完成，中途失敗三次：找不到車門、被捕、遲到。未經真人試玩。
- 下一步入口：第七輪獨立評審（凍結當時線上版），同時與香港街景標竿並排比較，未達八成不收貨。其後：更多樓宇種類、濕地反光及接觸陰影、對話近鏡、任務延長至約十分鐘。

---

以下為交接時的原文，只作歷史。

# GTAmo 開發已停止，交接版本 307e6c63

## 最終移交 Claude Code

2026-12-30，開發凍結。最終標籤 `gtamo-handover-20261230-307e6c63`。首個收尾標籤保留。兩者之間只有交接文件差異。遊戲程式最後提交 `4332a5603f507fd9229138fd475a57b43075e220`。GTAMO-play 的 main 為 `080b2b140d24123968255c475a25e4589d62540b`。固定封裝 `307e6c63ba78bb82bc18`。 [Claude Code 入口](../CLAUDE.md)、[交接報告](../HANDOVER.md)、[問題清單](../KNOWN_ISSUES.md)、[歷程](../DEVELOPMENT_HISTORY.md)、[SDD](../CORE_GAMEPLAY_RECOVERY.md)。

本機 Vite 加 Pages 設定，以及線上 GitHub Pages，均用 Mac WebKit 新開主選單並進入羅馬街。線上核對 65 項。兩庫均公開。本機與雲端對齊範圍為各庫 main 和源碼交接標籤。未啟用雲端存檔，未重新部署 Vercel。工程完成率未定。凍結版未有完整百分制重評。舊 R23 證據只覆蓋 25／100 權重。街景 0／200。實體 iPhone 未驗收。Owner 未接受核心體驗。

原始本機檔案、實驗、失敗測試及未提交差異由 SSD 專案內 handover-local/20261230/ 保存，不隨公開 Git 發佈。錄影保留在 afterlight/output/gameplay-quality/。進度與待辦由接手團隊另案決定。以下原有日誌包括舊權限及已過時的部署說明，均只作追溯。

## 歷史日誌

2026-12-30 澳門時間 08:45 收到停止開發指示。遊戲停在源碼 4332a56、編譯站 080b2b1。Pages 部署成功，Mac WebKit 經固定入口可免登入到羅馬街。交接標籤 `checkpoint-20261230-307e6c63`。詳見 [交接說明](../docs/HANDOFF.md)。以下是先前工作紀錄，所有未完成工作留待接手團隊決定，未有產品驗收。

2026-12-30 00:43 UTC。源碼基準 bb07676，GitHub Pages 封裝 307e6c63ba78bb82bc18，澳門 08:42。固定入口 https://penny323mo.github.io/GTAMO-play/game/ 。只用 Pages。Mac WebKit 以 d779bdfa 啟動、離線再開、連線更新及主畫面重開已核對。保留公開源碼同編譯站分離。

R49 至 R53。WebGL2 泊車牌局部更新，原路徑累積上傳 361,710,080 → 18,744,296 bytes。行車時減輕中間細幅觸控，40.45 km/h 持續 400 ms 嘅 8 px 微調，由轉 0.7422° 降至 0.4045°。保留大幅、低速、倒車同鍵盤控制。啟用安全角度內受擊腳跟支撐。行人繞鏡由實際顯示方向開始，620 px 快掃由反向 146.86° 至順向 213.14°，整圈後即刻上車及瀏覽器取消手勢有獨立回歸。接近車頂鏡頭仍升高。原始片喺本機 afterlight/output/gameplay-quality/round-53/，版本與讀數見 evidence/gameplay-quality/r53/probe.json。

R52 分層急停兩個盲評分歧，6.2 → 5.6／14，繼續沿用 N。實驗 X 接地 246 組鬆掣採樣，格間滑動超過 35 mm 由 38 組降到 0，未作主觀加分。今輪高峰 4 名含主代理。slope64、creek64 獨立盲評，drag65 修正轉鏡，windproof67 查出上車吞手勢，主代理重現並修正。rhythm67、shock67、entry67 分開進行跑姿、受擊、駕駛視角實驗。保留先前有雙評嘅總基線 10.6／100，75 分未驗證。未有實體 iPhone 證據。

2026-12-29 12:37 UTC。GitHub Pages 封裝 d779bdfa70ffa572aea4，澳門時間 20:36，固定入口 https://penny323mo.github.io/GTAMO-play/game/ 。兩個 GitHub repo 經讀回均為公開。分開管理源碼同編譯站，只用 GitHub Pages，不部署 Vercel。Mac WebKit 核實舊書籤及離線開啟後上網由 08f87b2c 換到 d779bdfa。人物保留 N，駕駛預設 touring。86 項針對性測試通過。R38 樹邊轉鏡 3.2→3.8/8，R39 駕駛 7.4→8.4/20，兩份獨立評審，唔可跨場景相加。R40 撞巴士後煞停及路面微斜已作針對性修正。全損、長時間連續遊玩、iPhone 真機同整體品質仍未驗收。下輪比較煞停全身動捕及對手起身，唔將未通過盲評嘅實驗設成預設。

2026-12-29 11:28 UTC。以私人 main 0da824a 為基準，R01w、R02w、R03w、R06w 已整合。GitHub Pages 封裝 08f87b2c2a2746d88dde，主畫面澳門 19:26，固定入口 https://penny323mo.github.io/GTAMO-play/game/ 。只發布已編譯的 game/，保留舊版封裝及其他入口，不部署 Vercel。Mac WebKit 實測 d8854f5a 舊書籤、離線及重新連線更新。最終線上狀態須另讀回。

R30 相同 105 次輸入，第二名對手由只中首腳變為 11.283、12.717、14.150 秒命中，HP 38、16、0。stone49 和 willow49 盲評 C01、C03 小樣本 2.4 → 3.0／6。R31 WebGL2 同一位置 350 draws、2,296,110 三角、184 貼圖，預熱後 528 → 19.4 ms，無錄影 367.1 → 20.2 ms。快速反推修正前的 7680a91d，134 秒街道 7,837 個樣本最長 25.9 ms，238 次觸控按下與鬆開相符。最後再修正近中心直角與銳角掃桿，149 項相關驗證通過。release50 獨立覆核已解除阻塞。08f87b2c 再播 105 次觸控仍見同三次命中。見 evidence/gameplay-quality/r27 至 r31，原速影片留在外置 SSD 的 afterlight/output/gameplay-quality。

高峰 4 個實際並行名額含主代理。sight48 處理前方目標，shade47 找出橫過的騎士消失，follow49 修正，hold49 獨立覆核。stall50 定位冷編譯。R29 跑步 lake48、sage48 有分歧，保留 N。systems49 架構覆核後以獨立 T 實驗驗證支撐與位移，尚未啟用。整體沿用上次正式樣本 10.6／100、已覆核權重 25%，iPhone 未驗，街景 0／200。

2026-12-29 10:34 UTC。私人 main 189c729 上整合 R01v 連跳及 R02v 斜撞倒車。獨立 rigcheck43 重現左手單拍 .438 → .021 m，roadcritic44 揾到巴士消失但鄰車阻擋仍殘留 90 拍，已加對照修正。95 項針對性檢查，Pages 封裝 d8854f5abd6fd94bf84f，無參數對照主角 N、recorded、rack、CMU、brace，街道倒車 3.490 米再起步。見 evidence/gameplay-quality/r25/street.json。4 個並行名額含主代理，drive44 交車輛修正，roadfinal44 獨立驗證，willow43 盲審，stride45 跟進全身步態替代。未驗收真機，未提高分數。按 Owner 最新指示只部署 Pages，固定 https://penny323mo.github.io/GTAMO-play/game/ 屬獨立目錄，原有站點保留。

2026-12-29 10:22 UTC。私人 main 4362b45。R01u 同一路線各 10 次跑跳，角色落地時以首隻承重腳吸震，60 Hz 最低點 .200 → .117 秒。測試先 9 項失敗再通過，連相關回歸 76/76。pearl42b、sail42b 兩位獨立評審分別在兩組盲片判定持平，A05/07/08 樣本 3.2 → 3.2/8，不加分。見 evidence/gameplay-quality/r24/mapping.json。並行峰值 4（含主代理），另由 rejump43 重現下一次起跳雙手跳位，rigcheck43 獨立覆核。sole43 量度前腳掌滾動，stride45 查不同全身動捕，drive44 查偏角碰撞恢復。未驗收真機。Vercel 限額中，公開庫未更新。

2026-12-29 09:45 UTC。私人 main 基準 e4957b9，R01t。4 個並行名額含主代理。turncarry40 交付動捕對照，harbor40 與 reef40 獨立原速盲審，pivotcrit40 獨立重現並確認轉攻與加速交接。streetfight41、motionarch41、landing41 接手出招、全身移動替代方案與跑跳承重。

- 羅馬街同一 db817eb1f5c0261d47e1，比較 N、P（CMU 143_32 原已取得，這次首次在遊戲觸發）。五次站定後反向，135 個有權重樣本。原速片、左側只略過選單 12 格的並排片、格擋失敗及重跑見 afterlight/output/gameplay-quality/round-23/。觸控模擬，未驗 iPhone。9/37 項、權重 25/100，10.6 → 10.6，改善 0。未計分 75。支撐腳、骨盆與肩部欠協調，落地輕，P 保留作比較，未換預設。
- 首次 stopP40 第九次格擋晚 16 幀，觸控於 1581 幀才到、1582 幀已格擋，負載尖峰 124 ms。獨立重試 soloGuard40 12/12 達標，未排除實機卡頓。原 P 用兩個方向時鐘，轉攻時有 1.143 rad 骨盆偏差。d3337c4660d8a2e91f82 改由模擬層共用實錄轉角，30/60/120 Hz、真實 long.glb、StreetPlay 驗證。羅馬街 arcStreet41 與 arcAim41 重播成功，背後同一人血量 60 → 46 → 24 → 10，未就後續修正另加分。未換公開站，Vercel 仍受免費流量限制。

2026-12-29 09:25 UTC。私人 main 基準 01121b9，R03t 格鬥間隙改用 ACCAD E17 已有素材作低位戒備，無自動格擋。79b01841e11a2d6f29c5，65 個資產。4 名額包含主代理。counteraudit40 獨立覆核，turncarry40、attackcarry40 分別接手轉身、定向攻擊。

- 羅馬街 sceneFight38/39，兩邊相同 204 次輸入類別、7 次主角命中、2 次受擊，生命值同為 76。兩段原速 37.60/37.72 秒，並排只略過右方最初 4 個畫面，見 afterlight/output/gameplay-quality/round-22/fight-pair.mp4 約 31 秒。空檔維持胸前戒備，對手仍於第 49 幀打中，真格擋、離開、移動、轉鏡均保留。獨立評審認為改善可見，拳位仍偏高，未作雙評加分。桌面 Chromium 模擬觸控，非 iPhone。轉身 O 仍拒用。
- Vercel 免費團隊於澳門時間 2026-12-29 17:03:05 被套用 FAIR_USE_LIMITS_EXCEEDED，類別 fastDataTransfer。預計 2027-01-28 17:03:05 解封。d364264 候選雲端建置完成，正式及預覽均 HTTP 402 DEPLOYMENT_DISABLED，未更改收費、專案或保護。GitHub Pages /GTAMO-play/latest/ 可用，未將候選覆寫公開站。

2026-12-29 09:10 UTC。私人 main 基準 741288f，R21。四個實際名額含主代理，stance38、bike38、footcrit38、willow38、tide38、turnarch39、contactcrit38 分段完成實作及審查。O 實驗撤出，正式動作開關沿用 N，TypeScript + 封裝 9fa66a72da0201a85db7。公開站未改。

- R01s 同一路線 38 次輸入，左右片只對齊開始時間，原片分開盲評。7/37 細項、20/100 權重，N、O 各 8.6 分，差 0。其餘 80 分未驗，不能與上次 17 分權重原始分數比較。短停 .15 秒後第一或第二步即攻擊，實際骨架髖角 N 0.461/0.444、O 0.560/0.531 rad。結果撤出 O，保留 afterlight/output/gameplay-quality/round-21/{before,after,pivot}.mp4 及 rejected-step/pivot37-v2.patch、重現程式及輸出。分數及原票見 evidence/gameplay-quality/r21。Mac WebKit 路線 p95 25ms，非 iPhone。
- R03s 無搖桿方向、停步對 ±1.1 rad 目標的首七幀，同一承重鞋底低點最大偏移 54.63 → <0.15 mm，敵對格擋 40.01 → <0.01 mm。保持第 10 幀命中。明確搖桿出拳與起腳未解決。Chromium 羅馬街中途建置 9e7f1357ad065d5449f0（含後述電單車實驗）sceneFight38 34.37 秒，七次擊中 NPC、兩次被擊中，見 round-21/combat.mp4。錄影見出拳之間雙臂突然垂低，待改。
- R02s 暫緩。contactcrit38 在斜向離開（x=1.3、z=−3.8、yaw=.15、8.9 m/s）發現並無遮擋卻額外升鏡 .07808 rad，故本批不納入車尾修改。車尾偏軸電單車遮擋測試 38 → 0 / 528，非實景量測。roadTail38 使用保留 N、含關閉的 O 實驗碼之中途建置 0a2178ce1232cbf2a5fa，兩指轉向經五區 131.65 秒。對照 lineRider36 同 274 幀排隊路段，鏡頭 13.35–13.52° 無額外變動。見 round-21/road.mp4。無新素材加分，未將上述控制檢查當品質通過。

2026-12-29 08:53 UTC。私人 main 基準 d364264。R01q、R02q、R03r 候選 2a1185f5d85269ea476e，沿用 N 及 rack。四個實際名額含主代理，plant36、crash37、guardcrit37、reversecrit37、pivot37 分批執行。上次 d364264 的 Vercel Preview 仍在執行，公開站未覆蓋。

- 羅馬街 12 次接招、52 個模擬觸控事件，guardTouch37 與 guardFace37 交接當格無共同支撐由 4 → 0。第 2 次放手後格擋原本轉 180° 再轉回，修後路線 12 次可見角色朝向最大額外偏轉低於 0.01°。guardFace37 在最後退車修正之前，原速左右對照片 afterlight/output/gameplay-quality/round-20/guard-compare.mp4，右邊略去開局前 5 格。實際目標仍可反擊。側面敵人轉向時腳掌滑動、原 B2 早段擺膝仍待改善。
- 撞牆斜泊夾位 30 km/h rack 退車 1.36 → 6.73 m。獨立覆核揭發第一個修補會誤鎖近處避讓路徑，已改為優先處理首個衝突。新反例短牆、真車各 6.59、4.52 m，正後車仍擋到。實際羅馬街 reverseAfter37 由入口上車、撞車、長按煞車入 R、退後 3.45 m，保留車損再起步，攝影機無報錯，見 round-20/crash-reverse.mp4。Chromium 模擬，無 iPhone 真機證據，未加分。

2026-12-29 08:37 UTC。私人 main 基準 bb9f962。候選 9b2d4eda8364db23fc88，?motion=N&vehicle=rack&strike=cmu&response=brace&vault=step。兩個公開站保留原版。四個並行名額含主代理，stopcrit36、streetdriver36、ridercrit36、facade36 分批獨立查驗。

- R04p 尾隨電單車，lineNew35 及 lineRider36 由羅馬街實際起步，同向重疊段 274 個取樣，舊鏡 14.20–16.31°，新鏡 13.35–13.52°。全程 381.44 m，退車 2.68 m，鏡頭報危險 0 次。外側近身電單車仍可能遮部分尾燈，未解決。原速錄影 afterlight/output/gameplay-quality/round-19/scooter.mp4。
- R01p 保留 B2 收步時骨盆前移，0.35 秒打斷時單格回彈 34.4 → 6.3 mm。recoverPivot36 33.884 秒，38 次模擬觸控，提交 p95 17.2 ms。見 round-19/brake-recovery.mp4，非真機。R18 雙人評審無明顯提升，17 分權重有證據，7.8 → 7.8/100，其餘 83 分未驗證。R19 未完成雙人評分。
- bb9f962 的 Vercel Preview 因 118 件碰撞物比對失敗而停止。將八個花盆斜面同建築外形分開，原有指紋不變。Node 24/26 比對 118 個 Rapier 碰撞體，39,988 bytes 完全一致。雲端須再驗。

2026-12-29 08:15 UTC。私人 main 由 8cdfb0f 向前。封裝 34db28a3360424808d7a，65/65，候選用 ?motion=M&vehicle=rack&strike=cmu&response=brace&vault=step。未更換公開站。以後每批直接推私人 main 並讀回，獨立 Preview 跟公開成品分開。

- R01n 靜止反向起步，先揀支撐側再帶動肩膊及髖部。羅馬街同一段輸入重播，三次最闊鞋底中心橫距 529/625/443 → 385/385/389 mm，髖部對準後承重鞋偏角 92/83/76 → 17/18/17°。B2 短放手再順向推，程式原型兩腳都冇鎖，右腳單格移 11.83 mm。沿用實際承重腳後，兩鞋近地材質點最大滑移低於 1 mm。唔計作動態評分。負方向起步前後步幅仍長。R01m 嘅整段 B15 及 C16 換片實驗未達門檻，未採用。
- R02n、R04n 帶油反打過衝分別由 4.24/1.65/1.12° 降至 3.38/1.33/0.84°（10/30/50 km/h 測試場）。斜後方車身遮擋及回軚臨界已按獨立覆核修正。rearShip35 實際觸控拳腳拳同一個身後目標 60→46→24→10。模擬觸控並非實體電話。
- 玩家驗收仍然未通過。本輪四個並行名額含主代理，restartcrit35、drivecritic35 獨立覆核腳步及車輛。blind1835、opal1835 審查 pivotOld34 / pivotNew35（重入修正前）。R18 對照影片在 afterlight/output/gameplay-quality/round-18/pivot.mp4，裁走右邊開局前 33 幀，原速未插格，左右錄影均保留。

2026-12-29 07:44 UTC。**Owner 拒收，核心玩法仍在重建。** 私人 main 已合入 #14、#15、#16。公開 GTAMO-play main 63ad3d7，Vercel 及 GitHub Pages 都由 /latest/ 進入 b1cbca6fbe3d6b9a8656，澳門 15:33，每邊 63/63 及羅馬街。新主選單返前台、復線重新查版。部署前舊分頁仍須從固定連結重開一次。指定版同離線存檔保留。公開編譯只更新選單相關模組。

- 私人候選 ebdbd66130be4fdc5579，65 個封裝資產。無參數 natural/F/recorded/compliant，實驗參數 ?motion=L&vehicle=rack&strike=cmu&response=brace&vault=step。未放上公開站。rearOld32 真觸控背後出拳再接腳轉錯 180°，rearFix32、整合版 rearAll33 再現同一目標 60→46→24→10。車頭撞牆旁邊有等燈巴士，stock 固定步倒 2.25 秒，右側間隙 8/30 cm 由 0.22/0.41 m 變 6.57/6.50 m。保留正後方碰撞及原始力學對照，未作實機駕駛驗收。
- R16 K→L 同路線 15.2→15.2（11/37，31 分權重），R17 承重轉移 12→12（11/37，30 分權重），都無雙人可辨識改善。移植 6 段既有 CMU 角位，已在 briskL32、runL32、jogTurn33 真正觸發，未升級為預設。B15 鞋底交接仍硬，近膝頂點 30 Hz 奇偶最大 246.7/236.3 mm，包含根移動。下一步切換至實測支撐期選段，停止微調舊 IK。
- 最高有效並行 4/4（含主代理）。glint1632、lane1632、shade1733、wind1733 獨立盲審，touchcapture32 重現連招、kicklook33 覆核，clearance33 及 reversecritic33 測駕駛，footfall33、footweight34 測承重同真實時序，latestcheck33 及 resumecritic33 查恢復入口。主代理負責整合、發佈及證據。

- R14 同組 25.6 → 25.6，已驗 73 分。兩位盲審未見明顯差距，同時見到花店跳躍卡住。R15 同組 17.8 → 19.8，21/37，覆蓋 59 分。兩位均辨認 A08、D01、D03 改善，D05、E03 只一人升級，保留原分。控制情境不同，勿跨輪相減。衣物血跡變化未獲辨認，不擴大採用。
- R15 羅馬街實際輸入由起跳至恢復走跑 231 → 53 ticks。中途版本 F738–743 避障失敗，令相機與物理都用斜面後 0/1880。見 [證據](../evidence/gameplay-quality/r15/street.json)。人物仍擦玻璃，動作輕、出拳觸感未達標，駕駛、iPhone 實機及能耗未由呢組重驗。下一步比較真人轉彎動捕同承重腳交接，優先消除膝部跳動。
- 4 個並行名額含主代理。wallrepro29 重現碰撞，collisioncheck30 補放手重現，floristcam30 處理鏡頭，kind1531 及 rock1531 獨立盲審。cacheaudit31 及 bookcheck31 獨立檢查入口，kneeedge30、graphgate31、stance31 分別研究轉彎及重新落腳。

- 品質與工程分開。R1 配對 20.0 → 20.8，兩邊均有證據項目 0 變化。R2 配對 21.6 → 26.0，按權重已觀察 68/100。各組來源、情境與覆蓋不同，不能相減。R3 27.6 → 27.0，R4 29.8 → 29.8（已觀察 69/100），碰撞僅增加形變和凹痕在盲審未有增加重量感。改用受限回彈及角動量。R5 配對 26.8 → 26.0，兩邊可比較項目無分差，已觀察 74/100。R6 ruby 交出樣本評級，opal 因無法連續目視全部保留。未驗 100/100，雙人可計 0 項，未能推斷分數升跌。歷輪評審採瀏覽器 1× 全段播放及關鍵畫面時間序列，不能視作親眼連續原速驗收。未驗證不加分。實體 iPhone 未驗，正式街景沿用 0/200，沒有按灰盒加分。尚無 6/6 個核心需求通過正式驗收。
- 入口見 [單一 SDD](../CORE_GAMEPLAY_RECOVERY.md)、[影片觀察及排除項目](../docs/reference-gameplay-analysis.md)、[素材及使用證據](../evidence/gameplay-quality/assets.json)、[固定量表](../docs/gameplay-quality-standard.md) 和 [評分與缺口](gameplay-quality.json)。本機原片、輸入及失敗追蹤在外置驗證工作樹 afterlight/output/playwright/<代號>/，以全新目錄執行 afterlight/tools/hero/street-controls.mjs。stages/ 保存封裝，logs/ 保存逐次數據、審核及工具結果。嚴禁將原片、診斷或目錄副本發佈。
- 同時上限含主代理共 4，峰值 4。主代理負責整合、外觀、操作、攝影機、上落車與瀏覽器。gait_walk 負責步態、crash_escape 負責物理、aim_dir 負責戰鬥、smooth_frames 負責效能、rig_arch 作獨立架構評審、wheel_contact 作碰撞替代、fight_fall 作 NPC 倒地及起身。indigo/ember、sage/fennel、basil/cedar、topaz/cobalt、amber/jasper、ruby/opal 依序獨立評審。gait_arch24 反方否決 F 直行自然度。floor_support 檢查倒地碰樹、boarding_critique 處理車門和構圖、coldframe24 分析夜景首次載入。onyx/jade 覆核 R7 轉身、車身、上落及支撐，未達正式驗收。人數按實際空位輪替。
- 較早封裝 candidate1 3565c23c2021a977efd8、mount1 8c72d7fdb64c94c19192、door1 bc2ada34e72bafc36fba、floor2 7a5bc2c891af0ac6ee4d、gaitraw1 9e78c2695faf98520121、gaitsole2 fdcee648196cd3a38da2。較早獨立預覽用 ?motion=G&vehicle=articulated，無 diagnostics。必須記錄 figure、motion、pace、vehicle、combat、sequence、floor、diagnostics 及實際啟用狀態，不能用候選參數代表公開預設。

- R7 配對 16.0 → 16.0，覆蓋 46/100。R8 27.2 → 30.2，新增觀察項目導致數字變化，可比項目無增分。R9 32.2 → 32.2，R10 30.4 → 30.4，R11 32.2 → 32.2，覆蓋 82/100，29/37 項。各輪影片和覆蓋不同。R11 仍拒收起停、上落車及撞擊質感。gait_arch27 實測轉身來源與支撐時鐘分裂，換片時已承重踝需 217 mm 修正。
- 私人 PR #14 分支 f9f0d78，Vercel 獨立 H 預覽 e792767bfdc578853075 用 ?motion=H&vehicle=manifold&strike=cmu&response=load，受傷效果預設開。實測羅馬街連拳初擊 79.6 → 22.1 ms，WebKit 側身受擊 86 → 23 ms。舊存檔、新舊程式同時開啟及離線重開已在兩個 Mac 瀏覽器跑過。封裝與獨立工作樹 65 個檔案內容一致。詳見 [R9 實測](../evidence/gameplay-quality/r9/impacts.json)。stamina25 已完成 1227.9 秒，跨 42 區，4808 m 徒步和 382 m 駕駛，1× 觀看至尾。Mac Chromium 取樣，實體 iPhone、熱衰退及正式街景仍未驗。
- R12 舊新同輪 32.8 → 30.4，覆蓋 79/100。出拳時機不對等，扣除該組後可比權重 62，差值 0。R13 同輪 28.4 → 28.4，26/37 項，覆蓋 74/100，兩邊都 0 加分。11 項未驗，理論上限 54.4。新一組換了街頭路線，勿跨組相減。iPhone、工程百分比未驗證，正式街景 0/200。
- K 獨立封裝 020be7cd31beb01ecdb1，程式快照 0fd98ee732cd698f8ae3156a42bcf189f4466d4a。?motion=K&vehicle=cage&strike=cmu&response=load&vault=step。兩個封裝均各 65 個資產，普通封裝 5353837a243e95d89b43。整套本機回歸 3,112 和發佈 21 項均無跳過。舊登入與創角存檔不改，公開預設仍未換。線上成功以部署讀回為準。
- 衣物血跡綁蒙皮，投擲接觸追到同一受擊人。handsAct28 與 handsBlank28 同 92 按，兩腳兩拳及一次還擊，傷害相同，效果 5 和 0 次。移出範圍繼續顯示戰鬥鍵，撳到地圖或鏡頭的問題分開測。交接測試及 80 組版面見 [完整收據](../evidence/gameplay-quality/r13/input-transfer.json)。目前 bone 對照不適合作投擲命中來源的單獨驗證。
- 羅馬街花槽六次跨越，鏡頭失效 20 → 0 幀，跨越期最大鏡頭單格位移 4.049 → 0.236 m。兩輪盲審都認為中段停留過久，不接受此動作節奏。保留碰撞保護，改用兩步踏過。跑步急轉的動作搜尋原型在 132 組對照發現退步，留在隔離測試，不進入本次封裝。另檢查倒車誤判、跟尾車輛遮擋、貼牆倒出及背後受擊。
- 峰值 4 含主代理。本次實作及檢查包括 leap28（跨越）、carfeel28（轉向）、combatfeel28（受擊）、hudcheck28（觸控）、support_arch28（獨立架構）、jade1328 和 garnet1328（動態盲審）、holdgate29（發佈覆核）。追加實驗由 railrun29、bumper29 分別負責跨越及車鏡。下個接續點為整合通過對照的實驗，先前的觸控及轉身失敗記錄保留。

## 玩家可見缺陷與下一個實驗

頻率按可重現路線描述，未量到玩家母體分佈。收益、成本為相對估算。

|ID／需求|出現情境與嚴重性|根因、已試方法與證據|下一步及預期收益／成本|
|---|---|---|---|
|01 R01|每段步行，極高|舊步鐘、落腳目標改寫來源髖膝。B/C 動捕、D 原生循環在 authorC1、authorD1 未有可靠優勢。快步 60 幀只有 4 幀左膝與 D 來源相同|K 真實直跑每秒 3.68 → 3.32 步，起步與轉向時已有姿勢仍對不上來源。以真實軌跡同步全身支撐與起步，優先停止重複修補下肢，高／高|
|02 R01|落地、斜坡與急轉，高|鞋面權重、約束與過渡不連續。soleS7D、soleS7C、soleS7TD。E 首個實驗落地 490mm 斷層，已有修正，陡斜路膝跳及急轉扭膝仍需評審|castPoint27 與 launchCast27 同樣有 8 幀花槽視線失效。沿實際穿越距離計算起跳，再看蒙皮、落地、窄角與鏡頭，高／高|
|03 R02|急轉、高速碰撞，高|舊模型幾何直接轉向。hybridRide2、massCorner21 有四輪力學，但視覺重量不足，撞擊瞬間全殼同時凹陷|cage 撞停泊車首 100ms 新增前端壓縮，仍須看碰後操控、煞停及倒離的原速比較，高／高|
|04 R02|斜撞後長按煞車，極高|報廢鎖死與反彈楔入車縫，hybridRide1 倒出約 0.09m，hybridRide2 及直撞對照可退超過 3m|保留損壞，濕路、坡道、多車重複碰撞重測，高／中|
|05 R03|倒拉後放手連打，高|未保留收招方向。chainA1 只有一拳，chainB1 三拳同一目標，前段載入長度不同|rearPlant23、repeatPlant23 及 rearPlantWK23 各三下向同一身後目標，保留角度及距離門檻，仍須查支撐腳，中／中|
|06 R03|所有連擊與還擊，高|身體準備與受擊軌跡過似。comboOlder21、comboNew21、fightNewWK21 與 series*21 證實額外 E4、E5、E7 及頭胸樣本開關。後段敵人反應分歧|衣面黏附及投擲接觸點已在 Chromium 和 WebKit 實街觸發。仍需查出拳的髖、肩、拳峰與對方受力時序，高／高|
|07 R04|泊位上落車，高|直接交接首幀鏡頭跳 4.35m。transferA1、transferB2、transferWK2 走近、開門、入座後首幀 0.044/0.022m|doorK27 交接已經改用同一車門和跨座，近車畫面仍有身體突變，逐格查手肘、車門高度、下車承重，高／高|
|08 R04|拖鏡後立即上車，高|同幀未達手勢目標。arcSwipes2 全部到達但鏡頭穿葉。crownReplay1 三速度視線碰葉 24→0，仍需檢查構圖|cornerOld26 完整手勢有 4/8 失敗，cornerSill26 及 cornerKit26 各 8/8 到達。同幀與 4 幀快拖仍有延遲，保留避障並縮短取景等待，中／中|
|09 R06|跨區與首次開門，高|編譯及開門現切幾何，獨立 WebGL2 同路線出現物料 42.5→18.9ms，跨區 56.2→29.1ms。轉鏡未見提速|黃昏燈池及平地陰影啟動預熱，首次連結 3→0。WebGPU 入 6.3 m 近車視距時仍有即場編譯，高／中|
|10 R06|長玩、熱降頻及轉向輸入，高|soakE21 1233 秒有 24 次大批 trace 讀取干擾。後段困在局部路口，不能推論持續全城穩定|stamina25 已跑超過 20 分鐘，完整原速重播一次，仍是 Mac 環境。需行動裝置獨立跑、跨區及測熱衰退，高／高|

## 轉方案決策

兩輪不明顯時停止沿用舊 IK 微調。獨立架構覆核提出錄製根軌跡＋接觸狀態機、動作配對、主動關節物理。先比較第一項與獨立 E，保留後兩項的搜尋及物理負荷風險。第三方示例的非商業動作資料不可帶入遊戲。工程測試、素材數、切換開關與證據檔案數均不能直接換成品質分數。
