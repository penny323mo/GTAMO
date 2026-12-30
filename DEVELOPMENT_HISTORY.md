# GTAMO 開發歷程及證據索引

以下以 Git 物件、實際檔案和當時的測試紀錄為準。澳門時間 UTC+8。早期設計文件有不同的產品名、網址、可見性及驗收策略，應按日期閱讀。現況以 [HANDOVER.md](HANDOVER.md) 和最終節點 `gtamo-handover-20261230-307e6c63` 為準。

## 由零開始

1. **12 月 26 日，確立邊界。** 首個提交 4111a41 只有 ignore 設定與 [owner-scope.md](afterlight/design/owner-scope.md)。原始 Starter 未齊，在不補造原驗收資料下另行建立工程原型。最初的 R01–R44 工作依賴無法按原件還原。後來使用的 R01–R06 是核心玩法需求編號。
2. **地圖和離線底座。** c83c396 建立可離線啟動的街道路網及移動。原始 [Geofabrik 收據](afterlight/evidence/intake/osm.json) 記錄 2026-12-25T21:21:35Z、橫軸墨卡托投影及旋轉。用 C++17/WASM 做局部幾何，Three.js 畫面，Rapier 參與碰撞。點選地圖、到達及實際駕程必須分開驗證。
3. **角色和第一條路。** 706926e、faa29b5 做成有蒙皮及創角存檔的人物，a5536f1 連接羅馬街與教業中學周邊。其後改膝部、行人路、樓群及遠景。Owner 暫收創角，後期否決人物動作。見 [創角](afterlight/design/hero/creator.md)、[步態](afterlight/design/hero/travel-mixer.md) 和 [街景設計](afterlight/design/street.md)。
4. **城市行走和互動。** 731e730 串接新口岸起點，44f98a7 起處理不同顯示尺寸、轉向及 Safari 工具列移動。50f9087 與 ff9b4cf 引入截車、拾物、街坊、車損、車庫和本地進度。不要將模擬尺寸當作實際裝置。
5. **12 月 27 日，從直入街道改成正式選單。** ccc7036、697c6e3 處理新城 B 區空地、巴士和孫逸仙路口。ee9646b 加小地圖及倒車，8546acc 將開始、繼續、起點與雙踏板帶入 GTAmo。從這時開始，[最早直接入街規格](afterlight/design/first-play.md) 的啟動方式失效。
6. **12 月 28 日，擴區及第一次收尾。** e869ba9 起整合錄製的走跑、交手、拉司機、車門、葡式街道及地標。5b7f440、694acb4 涉及亞馬喇、松山、葡京、舊橋接岸。59af482、a267bba 處理初轉、連拳、離線及上車。b0a0836 經 ee6ca53 合入，保留 [早期封裝及驗證](afterlight/evidence/checkpoint-146cbb27ed522846fb1e.json)。
7. **12 月 29 日，品質否決後重排。** ade151d 開始分開比較人物、戰鬥和四輪方案。f9f0d78、9e7b14b、d0feec5 把血跡和實際受傷、移動表面及衣物連上。798356a、f62c456、8cdfb0f 處理澳門時間、舊快取與操作權轉交。之後針對反向移動、重心、接戰、落地、泊車、反向恢復及視覺卡頓逐步試驗。
8. **12 月 30 日，凍結。** 4332a56 為最後遊戲改動，編譯站 080b2b1。f485991 標註第一個收尾點。最終節點保留本頁、問題清單及下一隊入口。沒有合併停止當刻仍在實驗的跑姿、衝擊和下車鏡頭。

## 放棄、保留與待重驗的方案

|試驗|結論及下次不要重複的做法|證據|
|---|---|---|
|人物替換|24 關節灰衫角色沒有獨立手指。可做步態對照，未能證明握拳、握軚及舊創角相容。Tevy 的 LOD 比較亦未成為正式主角。|[素材紀錄](evidence/gameplay-quality/assets.json)|
|動捕及 IK|全身原始動捕會有離地與位移差。精確鎖腳仍可能令膝蓋或上身生硬。保留來源對照，不再把抬高整個人物當作重定向解法。|[骨架比較規格](afterlight/design/hero/player-capture.md)|
|快速反轉、落地和擺臂|R23、R24、R29 有持平或分歧。R33、R34 的局部評分下降。不同權重不能比較總分高低。|[歷史評分檔](state/improvement-history.json)|
|停步 V、W、X|R44 額外收步較差。R47 收勢可讀性稍升，但重量未確認。R48 同分。R52 分層重心由 6.2 跌至 5.6／14。保留 N。|[R44](evidence/gameplay-quality/r44/)、[R47](evidence/gameplay-quality/r47/)、[R52](evidence/gameplay-quality/r52/)|
|受擊、倒地與起身|R42、45、46 放慢回復或加支撐未證明打擊更有力。R51 接地量測改善但雙評無加分，extended 不作預設。|[R45](evidence/gameplay-quality/r45/)、[R51](evidence/gameplay-quality/r51/)|
|駕駛、回軚及反向|R41 是單一路線。額外 precision 回正方案在部分速度增加突變。R50 改細幅轉向保留大幅輸入，雙評未辨別明顯改善。|[R41](evidence/gameplay-quality/r41/)、[R50](evidence/gameplay-quality/r50/)|
|效能與鏡頭|R31 和 R49 只定位部分編譯及上傳成本。R53 舊測試只對最終角度，錯過反轉。保留失敗舊片及新片，改以每格實際視軸累計。|[R31](evidence/gameplay-quality/r31/)、[R49](evidence/gameplay-quality/r49/)、[R53](evidence/gameplay-quality/r53/)|

## 追溯規則

- [STATUS.md](afterlight/STATUS.md) 是 12 月 26 至 28 日的現場紀錄。[state/current.md](state/current.md) 保留後續交接日誌。當時的「私人庫」「Vercel」和「繼續開發」只描述當時。
- [參考影片觀察](docs/reference-gameplay-analysis.md) 有網址、範圍與限制。第三方所稱 GTA VI 畫面未獨立確認遊戲版本、修改或輸入，不得據此斷言原作參數。研究片段和 GTAMO 自己的操作錄影分開處理。
- 證據分佈在 afterlight/evidence/、evidence/gameplay-quality/ 和 SSD 上的 afterlight/output/gameplay-quality/。後者保留 215 個 MP4，並非每個檔案都是獨立操作。跟清單核對時用雜湊辨認原片，不能拿並排重播再加一次分。
- SSD 上的 handover-local/20261230/evidence/linked-videos.json 列 98 組可識別的 video 和 sha256 配對。凍結時 98 組均可由專案相對路徑直接還原。這個分母只計具備該欄位組合的記錄。
- 原始工作區 14 個源碼工作樹、3 個編譯站工作樹的狀態及差異，見 SSD 的 recovery/worktrees.json。原有未提交修改不進正式庫。歸檔只供本機，舊日誌可能含過時路徑。

## 按輪次查證

早期分數是同輪已得分，表列證據權重。局部試驗按它自己的分母列出。R19、R20、R22 在這套目錄中沒有獨立對應資料夾。本機 afterlight/output/gameplay-quality/ 下仍有 round-19/brake-recovery.mp4、round-20/crash-reverse.mp4、round-22/fight-pair.mp4 等原始紀錄。R06 無覆蓋。其餘未評分項不補分。

|輪次|對照與候選|權重|證據入口|
|---|---|---|---|
|R1|20 → 20.8|53|[全部檔案](evidence/gameplay-quality/r1/)|
|R2|21.6 → 26|68|[全部檔案](evidence/gameplay-quality/r2/)，[主要紀錄](evidence/gameplay-quality/r2/mapping.json)|
|R3|27.6 → 27|73|[全部檔案](evidence/gameplay-quality/r3/)，[主要紀錄](evidence/gameplay-quality/r3/mapping.json)|
|R4|29.8 → 29.8|69|[全部檔案](evidence/gameplay-quality/r4/)，[主要紀錄](evidence/gameplay-quality/r4/mapping.json)|
|R5|26.8 → 26|74|[全部檔案](evidence/gameplay-quality/r5/)，[主要紀錄](evidence/gameplay-quality/r5/mapping.json)|
|R6|無可計分樣本|0|[全部檔案](evidence/gameplay-quality/r6/)，[主要紀錄](evidence/gameplay-quality/r6/mapping.json)|
|R7|16 → 16|46|[全部檔案](evidence/gameplay-quality/r7/)，[主要紀錄](evidence/gameplay-quality/r7/mapping.json)|
|R8|27.2 → 30.2|80|[全部檔案](evidence/gameplay-quality/r8/)，[主要紀錄](evidence/gameplay-quality/r8/mapping.json)|
|R9|32.2 → 32.2|79|[全部檔案](evidence/gameplay-quality/r9/)，[主要紀錄](evidence/gameplay-quality/r9/mapping.json)|
|R10|30.4 → 30.4|76|[全部檔案](evidence/gameplay-quality/r10/)，[主要紀錄](evidence/gameplay-quality/r10/mapping.json)|
|R11|32.2 → 32.2|82|[全部檔案](evidence/gameplay-quality/r11/)，[主要紀錄](evidence/gameplay-quality/r11/mapping.json)|
|R12|32.8 → 30.4|79|[全部檔案](evidence/gameplay-quality/r12/)，[主要紀錄](evidence/gameplay-quality/r12/mapping.json)|
|R13|28.4 → 28.4|74|[全部檔案](evidence/gameplay-quality/r13/)，[主要紀錄](evidence/gameplay-quality/r13/mapping.json)|
|R14|25.6 → 25.6|73|[全部檔案](evidence/gameplay-quality/r14/)，[主要紀錄](evidence/gameplay-quality/r14/mapping.json)|
|R15|17.8 → 19.8|59|[全部檔案](evidence/gameplay-quality/r15/)，[主要紀錄](evidence/gameplay-quality/r15/street.json)|
|R16|15.2 → 15.2|31|[全部檔案](evidence/gameplay-quality/r16/)，[主要紀錄](evidence/gameplay-quality/r16/mapping.json)|
|R17|12 → 12|30|[全部檔案](evidence/gameplay-quality/r17/)，[主要紀錄](evidence/gameplay-quality/r17/mapping.json)|
|R18|7.8 → 7.8|17|[全部檔案](evidence/gameplay-quality/r18/)，[主要紀錄](evidence/gameplay-quality/r18/mapping.json)|
|R21|8.6 → 8.6|20|[全部檔案](evidence/gameplay-quality/r21/)，[主要紀錄](evidence/gameplay-quality/r21/mapping.json)|
|R23|10.6 → 10.6|25|[全部檔案](evidence/gameplay-quality/r23/)，[主要紀錄](evidence/gameplay-quality/r23/mapping.json)|
|R24|局部 3.2 → 3.2|8|[全部檔案](evidence/gameplay-quality/r24/)，[主要紀錄](evidence/gameplay-quality/r24/mapping.json)|
|R25|局部 3.2 → 3.2|8|[全部檔案](evidence/gameplay-quality/r25/)，[主要紀錄](evidence/gameplay-quality/r25/street.json)|
|R26|局部 10.6 → 10.6|25|[全部檔案](evidence/gameplay-quality/r26/)，[主要紀錄](evidence/gameplay-quality/r26/mapping.json)|
|R27|局部 4.8 → 4.8|12|[全部檔案](evidence/gameplay-quality/r27/)，[主要紀錄](evidence/gameplay-quality/r27/mapping.json)|
|R28|工程或路線紀錄|—|[全部檔案](evidence/gameplay-quality/r28/)，[主要紀錄](evidence/gameplay-quality/r28/road.json)|
|R29|局部 10.6 → 10.6|25|[全部檔案](evidence/gameplay-quality/r29/)，[主要紀錄](evidence/gameplay-quality/r29/mapping.json)|
|R30|局部 2.4 → 3|6|[全部檔案](evidence/gameplay-quality/r30/)|
|R31|工程或路線紀錄|—|[全部檔案](evidence/gameplay-quality/r31/)，[主要紀錄](evidence/gameplay-quality/r31/online.json)|
|R32|局部 11.8 → 11.8|25|[全部檔案](evidence/gameplay-quality/r32/)，[主要紀錄](evidence/gameplay-quality/r32/anchor.json)|
|R33|局部 8.6 → 7.4|20|[全部檔案](evidence/gameplay-quality/r33/)，[主要紀錄](evidence/gameplay-quality/r33/probe.json)|
|R34|局部 11.2 → 10.6|25|[全部檔案](evidence/gameplay-quality/r34/)，[主要紀錄](evidence/gameplay-quality/r34/probe.json)|
|R35|工程或路線紀錄|—|[全部檔案](evidence/gameplay-quality/r35/)|
|R36|局部 3.8 → 3.8|8|[全部檔案](evidence/gameplay-quality/r36/)，[主要紀錄](evidence/gameplay-quality/r36/probe.json)|
|R37|工程或路線紀錄|—|[全部檔案](evidence/gameplay-quality/r37/)，[主要紀錄](evidence/gameplay-quality/r37/probe.json)|
|R38|局部 3.2 → 3.8|8|[全部檔案](evidence/gameplay-quality/r38/)，[主要紀錄](evidence/gameplay-quality/r38/probe.json)|
|R39|局部 7.4 → 8.4|20|[全部檔案](evidence/gameplay-quality/r39/)，[主要紀錄](evidence/gameplay-quality/r39/probe.json)|
|R40|工程或路線紀錄|—|[全部檔案](evidence/gameplay-quality/r40/)，[主要紀錄](evidence/gameplay-quality/r40/probe.json)|
|R41|工程或路線紀錄|—|[全部檔案](evidence/gameplay-quality/r41/)，[主要紀錄](evidence/gameplay-quality/r41/static.json)|
|R42|局部 2 → 2|5|[全部檔案](evidence/gameplay-quality/r42/)，[主要紀錄](evidence/gameplay-quality/r42/probe.json)|
|R43|局部 6.8 → 6.8|14|[全部檔案](evidence/gameplay-quality/r43/)，[主要紀錄](evidence/gameplay-quality/r43/probe.json)|
|R44|局部 6.6 → 5.6|14|[全部檔案](evidence/gameplay-quality/r44/)，[主要紀錄](evidence/gameplay-quality/r44/probe.json)|
|R45|局部 2 → 2|5|[全部檔案](evidence/gameplay-quality/r45/)，[主要紀錄](evidence/gameplay-quality/r45/probe.json)|
|R46|局部 2 → 2|5|[全部檔案](evidence/gameplay-quality/r46/)，[主要紀錄](evidence/gameplay-quality/r46/probe.json)|
|R47|局部 5.6 → 6.2|14|[全部檔案](evidence/gameplay-quality/r47/)，[主要紀錄](evidence/gameplay-quality/r47/probe.json)|
|R48|局部 6.8 → 6.8|14|[全部檔案](evidence/gameplay-quality/r48/)，[主要紀錄](evidence/gameplay-quality/r48/probe.json)|
|R49|工程或路線紀錄|—|[全部檔案](evidence/gameplay-quality/r49/)，[主要紀錄](evidence/gameplay-quality/r49/probe.json)|
|R50|局部 3.2 → 3.2|11|[全部檔案](evidence/gameplay-quality/r50/)，[主要紀錄](evidence/gameplay-quality/r50/probe.json)|
|R51|局部 2.6 → 2.6|5|[全部檔案](evidence/gameplay-quality/r51/)，[主要紀錄](evidence/gameplay-quality/r51/probe.json)|
|R52|局部 6.2 → 5.6|14|[全部檔案](evidence/gameplay-quality/r52/)，[主要紀錄](evidence/gameplay-quality/r52/probe.json)|
|R53|工程或路線紀錄|—|[全部檔案](evidence/gameplay-quality/r53/)，[主要紀錄](evidence/gameplay-quality/r53/probe.json)|

## Git 時間線

下表逐項列出最終文件提交之前，兩庫 main 的完整可達提交，包括合併紀錄。時間已轉為澳門。提交名稱依作者原文。最後一項交接提交由頁首標籤識別，完整雜湊記在本機收據。

### 源碼庫，73 筆

|澳門日期時間|提交|原始摘要|
|---|---|---|
|12-26 10:58|[4111a41c](https://github.com/penny323mo/GTAMO/commit/4111a41c1714c9929d6534968e9f7d55538eedf2)|docs: record owner scope and independent acceptance boundaries for Macao Afterlight|
|12-26 11:14|[c83c3967](https://github.com/penny323mo/GTAMO/commit/c83c3967fa5e65331c2009642cdce93b55cdcf4d)|feat: build an offline-capable Macao streets and mobility prototype|
|12-26 11:18|[cf92c1b4](https://github.com/penny323mo/GTAMO/commit/cf92c1b4adc37192d91ce024bf6c96385781b748)|fix: gate Vercel builds to previews and repair arcade ground geometry|
|12-26 12:06|[706926e5](https://github.com/penny323mo/GTAMO/commit/706926e578dfeb6eaff7589ce17bab7c00aa0d5a)|feat: fit a skinned runner, add an inspection studio and pin Roma survey controls|
|12-26 13:14|[faa29b58](https://github.com/penny323mo/GTAMO/commit/faa29b58b5df5d6427f1e13deb79955a36a39fa9)|feat: build an editable anime runner with six hairstyles, local saves and fitted motion|
|12-26 14:03|[a5536f1f](https://github.com/penny323mo/GTAMO/commit/a5536f1f0eb932356e28775354f0d3d2bbbe35c4)|feat: run Rua de Roma past Hang Kei and Kao Yip with streamed facades and fitted pavement|
|12-26 14:08|[8e4cfdc7](https://github.com/penny323mo/GTAMO/commit/8e4cfdc75f454eb9a191f6eaeb3ca0cb48a0841d)|build: strip local debugging data before releasing the public web game|
|12-26 14:18|[d6bdf22f](https://github.com/penny323mo/GTAMO/commit/d6bdf22f1ac206d530fd158377baff502de5e85e)|test: verify anonymous GitHub Pages and Vercel gameplay and offline launch|
|12-26 14:32|[17410dd6](https://github.com/penny323mo/GTAMO/commit/17410dd64dfa9747c73003829a8eba897312b4c2)|fix: align loaded knees and smooth walking and running with stable touch intent|
|12-26 14:51|[a1f079bf](https://github.com/penny323mo/GTAMO/commit/a1f079bfa6f42fd3b9ffe5169aaf3b367030bd38)|feat: keep NAPE streets in view and deepen the Rua de Roma streetscape|
|12-26 15:55|[731e730f](https://github.com/penny323mo/GTAMO/commit/731e730f2f9b7bc5f2803b9cd57dd78ff441cb9b)|feat: connect twelve NAPE walks across the gardens, waterfront and cultural district|
|12-26 16:08|[44f98a7c](https://github.com/penny323mo/GTAMO/commit/44f98a7c7571ddab4b3b76530f10a0fbe7cd2ca1)|feat: adapt street, map and touch controls to iPhone Duo display changes|
|12-26 16:13|[c9e615a9](https://github.com/penny323mo/GTAMO/commit/c9e615a9137c851e8b114cff5c1c9df23e454536)|fix: keep the active joystick anchored while Safari bars slide|
|12-26 16:22|[b8d0f30e](https://github.com/penny323mo/GTAMO/commit/b8d0f30ee06519e97840ee2d8d8554a8bb293aa2)|fix: respect asymmetric display margins across iPhone Duo controls|
|12-26 16:35|[630e3540](https://github.com/penny323mo/GTAMO/commit/630e354006aa93ddee28ac6b1cf7dbd7c71116e1)|test: record both public Duo builds and replay gestures across folds and browser lifecycle|
|12-26 16:39|[2dc92208](https://github.com/penny323mo/GTAMO/commit/2dc92208ef6ffa0636b210c8adc66691a3fe6a9d)|feat: connect graded harbour crossings and light the NAPE waterfront approaches|
|12-26 16:41|[d43120ca](https://github.com/penny323mo/GTAMO/commit/d43120caa7a09db2290adb486879d2bc3e24bb9b)|fix: keep Duo category controls tappable with all four option labels visible|
|12-26 16:49|[acc22b1b](https://github.com/penny323mo/GTAMO/commit/acc22b1b39f61eb6c1ead8eb4b6738efb0558edb)|test: record Duo tap targets, two-host offline proof and coastline route checks|
|12-26 17:15|[50f90874](https://github.com/penny323mo/GTAMO/commit/50f9087487333366ee71f99b9914109e370ff207)|feat: open Roma street driving, hailing, throwables and resident encounters with Duo controls|
|12-26 17:20|[c0771203](https://github.com/penny323mo/GTAMO/commit/c0771203d3b3475954237c6e22f772578460e243)|fix: keep street pickups grounded and throw trajectories independent of redraws|
|12-26 17:25|[d77b2cc7](https://github.com/penny323mo/GTAMO/commit/d77b2cc73f81c432c51a15dee517e90847bfc247)|fix: cancel pending actions on pause, reach around curbs and detail traffic cars|
|12-26 17:37|[5f86ba29](https://github.com/penny323mo/GTAMO/commit/5f86ba29e9fbd7e76f7ebc6d984494008997fda0)|test: record both public street builds, Duo gestures, guide routes and gameplay evidence|
|12-26 17:54|[ff9b4cfb](https://github.com/penny323mo/GTAMO/commit/ff9b4cfb29e99167847c12edc3c9f1e9a765a8a2)|feat: add Roma garage, recoverable towing, vehicle damage and local street progress|
|12-26 17:57|[bd189ec7](https://github.com/penny323mo/GTAMO/commit/bd189ec7a0314a6a99c3578afcf4652f3d7d6d30)|fix: update vehicle condition on the same frame as the repair receipt|
|12-26 17:57|[439bb750](https://github.com/penny323mo/GTAMO/commit/439bb7505439e47ed62874fa1afe351249b3671d)|Merge pull request #1 from penny323mo/feat/afterlight-city|
|12-27 09:32|[ccc70363](https://github.com/penny323mo/GTAMO/commit/ccc70363f77e01d5806189c98bcdaf6d6f5947bf)|Restore Zone B streets and drivable coaches, protect arrivals and fix stale launches|
|12-27 09:32|[bdd4b672](https://github.com/penny323mo/GTAMO/commit/bdd4b672f8bb50fa8fd1040380a1e3ddf3620492)|Merge pull request #2 from penny323mo/fix/zone-b-streets-and-coaches|
|12-27 10:56|[697c6e3a](https://github.com/penny323mo/GTAMO/commit/697c6e3a7e91ebc0d26a864621b9973fc5246d17)|Restore the Sun Yat-Sen junction, coach clearance and versioned offline starts|
|12-27 10:59|[15ae88a3](https://github.com/penny323mo/GTAMO/commit/15ae88a3f3a9fb4c8acd6c92827fceefc5563a42)|Merge pull request #3 from penny323mo/fix/sun-yat-sen-and-offline-launch|
|12-27 18:31|[ee9646bb](https://github.com/penny323mo/GTAMO/commit/ee9646bb0658b079d8bb922a5fe28d0f6e437deb)|Restore Macao landmarks and westbound streets, add mini map and reverse controls|
|12-27 18:47|[05f27cb3](https://github.com/penny323mo/GTAMO/commit/05f27cb3d8cf006aae6baf44c4b2f9024d8af0ae)|Keep driving receipts clear of the mini map and service costs on narrow displays|
|12-27 18:49|[bc50ec09](https://github.com/penny323mo/GTAMO/commit/bc50ec094b2332bb6861cf2891a1a49bd015e9aa)|Merge pull request #4 from penny323mo/feat/nam-van-westbound|
|12-27 22:01|[8546acc8](https://github.com/penny323mo/GTAMO/commit/8546acc887ffeb689a48819edd594698fb59a0ea)|Launch GTAmo with illustrated mobile menus, selectable starts and two-pedal driving|
|12-27 22:02|[0bf9abe3](https://github.com/penny323mo/GTAMO/commit/0bf9abe3c055ffced45297a11a952b1d616d9921)|Merge pull request #5 from penny323mo/feat/arts-garden-and-nam-van|
|12-28 01:05|[e869ba97](https://github.com/penny323mo/GTAMO/commit/e869ba97c6bab6efa78ca322d7e8fea65444bbe0)|Bring recorded walking and running, street encounters and Macau junctions into GTAmo|
|12-28 01:06|[834e3233](https://github.com/penny323mo/GTAMO/commit/834e3233767a99dbe8ad69461de41752229dc417)|Merge pull request #6 from penny323mo/feat/roma-streets-and-movement|
|12-28 01:14|[a33d36f6](https://github.com/penny323mo/GTAMO/commit/a33d36f63284c609be7b214eae9b0f6d41049692)|Keep transferred cars solid during encounters and detail the Handover Gifts Museum|
|12-28 01:15|[3d33554c](https://github.com/penny323mo/GTAMO/commit/3d33554c3ad28ba32f1074eb9e73a07ee2bcc8d6)|Merge pull request #7 from penny323mo/fix/claimed-car-occlusion-and-museum|
|12-28 08:55|[8b07605d](https://github.com/penny323mo/GTAMO/commit/8b07605d2649cd097d7fd0f90d6756acfc92191b)|Animate time-based car exits and body hooks, restore cross-district landmarks|
|12-28 08:56|[8a360311](https://github.com/penny323mo/GTAMO/commit/8a3603112777f18c258ea1b8dc7a672b8bedc60b)|Merge pull request #8 from penny323mo/feat/door-combos-and-harbour|
|12-28 09:41|[5b7f4402](https://github.com/penny323mo/GTAMO/commit/5b7f44022d331db17f0bc8e99e7e750d6ff69eb2)|Fix thrown prop and punch contacts, rebuild the Lisboa crown, Amaral stops and Guia annexes|
|12-28 09:42|[21f34847](https://github.com/penny323mo/GTAMO/commit/21f3484710f83dfb255d0c90316cf1208dec78c2)|Merge pull request #9 from penny323mo/feat/amaral-bays-and-impact|
|12-28 11:59|[694acb42](https://github.com/penny323mo/GTAMO/commit/694acb4276fbfc24fe21373b651ec7729f160d0c)|Connect the Carvalho approaches and steady turns, impacts and braking in GTAmo|
|12-28 11:59|[f21dd1a2](https://github.com/penny323mo/GTAMO/commit/f21dd1a28c638eec06da6404b8695127a7128154)|Merge pull request #10 from penny323mo/feat/carvalho-landfall-and-footwork|
|12-28 16:25|[59af482d](https://github.com/penny323mo/GTAMO/commit/59af482d1031c025baf150551854729509d36beb)|Retarget player movement, jumps and strikes and fix first-turn stalls and parked-camera oscillation|
|12-28 16:26|[9996f6e1](https://github.com/penny323mo/GTAMO/commit/9996f6e1fbc262788336947a9f900eabbfbb480b)|Merge pull request #11 from penny323mo/fix/mobile-latency-and-character-motion|
|12-28 17:44|[a267bbaa](https://github.com/penny323mo/GTAMO/commit/a267bbaab5e36bcd6b9d8cd4675cc01c7b87fdce)|Speed up GTAmo street entry, verify offline reuse and accept punches on contact|
|12-28 17:45|[d8527d7b](https://github.com/penny323mo/GTAMO/commit/d8527d7b5fe77304b0ac7c75bde2a06855be1799)|Merge pull request #12 from penny323mo/perf/mobile-start-and-contact-input|
|12-28 19:04|[b0a08366](https://github.com/penny323mo/GTAMO/commit/b0a083663379cf76c903ea9cf80a8ccf2cc02664)|Checkpoint GTAmo street rendering, vehicle reuse, NPC contact and bridge routing|
|12-28 19:05|[ee6ca534](https://github.com/penny323mo/GTAMO/commit/ee6ca5340b6ccbeb2b9580a0dff22a414ced0141)|Merge pull request #13 from penny323mo/perf/street-views-and-vehicle-reuse|
|12-29 11:27|[ade151d5](https://github.com/penny323mo/GTAMO/commit/ade151d5142eaa9d9f43d51f03930520fd8e0789)|Rebuild street locomotion, directional combat and the four-wheel driving preview|
|12-29 12:08|[f9f0d78b](https://github.com/penny323mo/GTAMO/commit/f9f0d78b4eddcbee1422c5d8690f63753bc1e7ff)|Tie impacts and blood to resolved damage and improve vehicle and action transitions|
|12-29 14:09|[9e7b14b9](https://github.com/penny323mo/GTAMO/commit/9e7b14b9e3cd9c6681ab492bffd0bb1a4315d76d)|Bind blood to moving surfaces and preserve attack inputs during street interactions|
|12-29 14:17|[d0feec5d](https://github.com/penny323mo/GTAMO/commit/d0feec5d967a3d10427b8eacea9337094461cc9c)|Stabilize driving and vault landings and bind blood to cloth under impact|
|12-29 14:17|[d60c5624](https://github.com/penny323mo/GTAMO/commit/d60c5624c03c970235067725cb5d74c9d5e756c0)|Merge core gameplay recovery, contact effects and driving refinements (#14)|
|12-29 14:32|[798356ae](https://github.com/penny323mo/GTAMO/commit/798356aeb4b91090fb0ce94b77029e9ed2757ab0)|Show Macao update time and resolve the latest verified game at launch|
|12-29 14:33|[f62c4561](https://github.com/penny323mo/GTAMO/commit/f62c4561857a12926dc5e59f8933c68780bbbaab)|Show the game update time and refresh idle menus from the live release (#15)|
|12-29 15:11|[cbd2d32b](https://github.com/penny323mo/GTAMO/commit/cbd2d32b9c183730ce6ee2a8c06f5e3096afffcf)|Keep live bookmarks current and clear the florist landing trap|
|12-29 15:11|[4d1e0aed](https://github.com/penny323mo/GTAMO/commit/4d1e0aed3a0efb9e7952caa6a8c48556ea77d5ef)|Keep Safari bookmarks current and recover sloped street landings (#16)|
|12-29 15:44|[159a1128](https://github.com/penny323mo/GTAMO/commit/159a1128a51e30f36b8238e6138c9df9f0100a8d)|Refresh restored menus and preserve steering clearance and rear attack intent|
|12-29 15:45|[8cdfb0f7](https://github.com/penny323mo/GTAMO/commit/8cdfb0f75168fa1e005ffdb951533528381d8796)|Refresh restored menus and preserve steering clearance and rear attack intent (#17)|
|12-29 16:15|[bb9f9625](https://github.com/penny323mo/GTAMO/commit/bb9f96250a524007c4cb066ca376f4b3b06f5bdc)|Plant the turning foot on reverse launches and steady vehicle recovery|
|12-29 16:37|[d364264f](https://github.com/penny323mo/GTAMO/commit/d364264fcf91c094541890083f55c75418acdb90)|Keep the road view steady behind scooters and carry weight through walk stops|
|12-29 16:53|[741288f8](https://github.com/penny323mo/GTAMO/commit/741288f8143adfcb59b95eb9da0abf5e5445b9cc)|Keep the stance through combat and preserve a way out of angled parking|
|12-29 17:11|[01121b91](https://github.com/penny323mo/GTAMO/commit/01121b91710fcc84acb71bf6e20512eb31a65593)|Plant the lead foot against the visible combat facing|
|12-29 17:26|[e4957b95](https://github.com/penny323mo/GTAMO/commit/e4957b952ac6a30d7fec58dd8fd8b9f04333323a)|Keep a live fighting stance between landed blows|
|12-29 17:48|[4362b45c](https://github.com/penny323mo/GTAMO/commit/4362b45c35abb830135145e1bd9ced8e47452ada)|Share a captured standing turn between combat, sprint and planted feet|
|12-29 18:22|[189c7297](https://github.com/penny323mo/GTAMO/commit/189c729784faec4fa01ae07b079cac441cab15fe)|Absorb sprint landings before the first supporting foot releases|
|12-29 18:34|[0da824aa](https://github.com/penny323mo/GTAMO/commit/0da824aa060d4cb3d4c8f7b8639dcf40806afc39)|Release GTAmo gameplay on GitHub Pages and clear reverse contact jams|
|12-29 19:28|[aca6b37c](https://github.com/penny323mo/GTAMO/commit/aca6b37c5edb5b7e2c9e15736f195eeccc371561)|Align second strikes with the screen and eliminate the first rear-rider stall|
|12-29 20:39|[bb076762](https://github.com/penny323mo/GTAMO/commit/bb076762eef29e46dda6ff599f32ae4e2e34c2c0)|Improve throttle, braking, reverse recovery and touch camera handoff|
|12-30 08:44|[4332a560](https://github.com/penny323mo/GTAMO/commit/4332a5603f507fd9229138fd475a57b43075e220)|Preserve swipe direction and soften fine steering on the street|
|12-30 08:48|[f4859914](https://github.com/penny323mo/GTAMO/commit/f485991440dd76ba28156222a3c21a99a782ca80)|Record final GTAmo handoff and stop development at 307e6c63|

### 編譯站，28 筆

|澳門日期時間|提交|原始摘要|
|---|---|---|
|12-26 14:08|[1273b9a0](https://github.com/penny323mo/GTAMO-play/commit/1273b9a0506654f332d73d8eb18bb177c9feac32)|Publish playable Rua de Roma web build cc3172a147e8f0793c00|
|12-26 14:54|[db9de5c0](https://github.com/penny323mo/GTAMO-play/commit/db9de5c0bb6a14ba2009da6f698e8fa73e0c16d5)|Publish Macao Afterlight a38ff6e0d5dfe4bb8911|
|12-26 15:55|[48f530b9](https://github.com/penny323mo/GTAMO-play/commit/48f530b9b93c9dbc63aea7de09368e9c2034754b)|Publish Macao Afterlight fb36110d203748dc8985|
|12-26 16:08|[b307cb1e](https://github.com/penny323mo/GTAMO-play/commit/b307cb1e9908ccadf99c56452ae48552ae04f2cb)|Publish Macao Afterlight a98018d23c091c19bb0c|
|12-26 16:13|[db36732f](https://github.com/penny323mo/GTAMO-play/commit/db36732f9bdce9959784f53d642e3c416ee9c949)|Publish Macao Afterlight 249b7af328f4891b189c|
|12-26 16:22|[915283c1](https://github.com/penny323mo/GTAMO-play/commit/915283c175044d4e5f16d867929c6f47de64f2fe)|Publish Macao Afterlight df89e32d6273c63988ae|
|12-26 16:42|[aa64be59](https://github.com/penny323mo/GTAMO-play/commit/aa64be59ea9bed9603e45c51d624e1af9d46b7a9)|Publish Macao Afterlight 93b044860d509624a63e|
|12-26 17:26|[ee519120](https://github.com/penny323mo/GTAMO-play/commit/ee5191204aaab4a431e460f184ccd18968a671f2)|Publish Macao Afterlight 3a9f2230c303454968e1|
|12-26 17:58|[86124e54](https://github.com/penny323mo/GTAMO-play/commit/86124e54c23ab2b581ed1eae9b23713ccbe215d6)|Publish Macao Afterlight 20ad03e9fbaa93a7a139|
|12-26 18:03|[4e28ab2a](https://github.com/penny323mo/GTAMO-play/commit/4e28ab2a8ea8f131eb495fa9af338c3888b741f2)|Serve a separate play entry for previously installed caches of Macao Afterlight 20ad03e9fbaa93a7a139|
|12-27 09:34|[8ca02d3e](https://github.com/penny323mo/GTAMO-play/commit/8ca02d3ebe14857e97522796a8f7d3ac01fa04d8)|Publish Macao Afterlight b1695632022f45f315ab|
|12-27 11:00|[1ef2ffb8](https://github.com/penny323mo/GTAMO-play/commit/1ef2ffb8e849d2503eb8b832c5fe840e8d926a0f)|Publish Macao Afterlight 9a58ccf24d9d153228f1|
|12-27 18:50|[eebda799](https://github.com/penny323mo/GTAMO-play/commit/eebda799b99a6c5df1214605d7aca7d56edb43bd)|Publish Macao Afterlight 1cc4534e0ebbc8f0b998|
|12-27 22:03|[00e40d3e](https://github.com/penny323mo/GTAMO-play/commit/00e40d3ebacde1b00e7e92794d9e12f82d33cbc0)|Publish GTAmo 0bd974cdab614c5e7797|
|12-28 01:17|[b2980f21](https://github.com/penny323mo/GTAMO-play/commit/b2980f21d259679b359df005fe695152a7fa9475)|Publish GTAmo b36e38c5c577cb3afa1f|
|12-28 08:59|[570ab875](https://github.com/penny323mo/GTAMO-play/commit/570ab875c78b102776751f3c8d02ef8f974b0379)|Publish GTAmo ec4d1d96847cd2e6606b|
|12-28 09:43|[c3f2e84c](https://github.com/penny323mo/GTAMO-play/commit/c3f2e84c309c8a602472a59343e7d0e5292002cb)|Publish GTAmo 0a07a45bec1fd9fa9372|
|12-28 11:55|[27eb883b](https://github.com/penny323mo/GTAMO-play/commit/27eb883ba5a6a47ee8c115c6d058979554a7bb3e)|Publish GTAmo a670592f53a88009eddd|
|12-28 16:11|[99febcd6](https://github.com/penny323mo/GTAMO-play/commit/99febcd6a3d00a15b72233699300edfac1c1aa3d)|Publish GTAmo 6ff83948a85b66ad8803|
|12-28 17:45|[01906b39](https://github.com/penny323mo/GTAMO-play/commit/01906b39b67e0abc6aad7e0a247cc83283a1f5c8)|Publish GTAmo 4189d036921465d3ee4e|
|12-28 19:05|[758b6e80](https://github.com/penny323mo/GTAMO-play/commit/758b6e80a21fd6c9618afc223c8a5a9050b63721)|Publish GTAmo 146cbb27ed522846fb1e|
|12-29 14:34|[f615502f](https://github.com/penny323mo/GTAMO-play/commit/f615502fd6e5388f3f68c50220b528584f324d48)|Refresh the game at a stable address and show release time in Macao|
|12-29 15:05|[8f066e28](https://github.com/penny323mo/GTAMO-play/commit/8f066e282998515f6ae5e6790b66660ed94f06e4)|Keep the latest GTAmo address when saving a game bookmark|
|12-29 15:34|[63ad3d75](https://github.com/penny323mo/GTAMO-play/commit/63ad3d757141bc3837dfa4235cb6090db3cd6c89)|Refresh the GTAmo menu when a saved tab returns online (b1cbca6fbe3d6b9a8656)|
|12-29 18:35|[24d3efe8](https://github.com/penny323mo/GTAMO-play/commit/24d3efe83cd9373b84630470e0ed0268613d7e8a)|Launch GTAmo driving and character recovery on Pages (d8854f5abd6fd94bf84f)|
|12-29 19:29|[84a3acdc](https://github.com/penny323mo/GTAMO-play/commit/84a3acdcb82a778a971a08aac77f3cb65caf90b7)|Fix touch combat direction and rider shader hitch (08f87b2c2a2746d88dde)|
|12-29 20:39|[5f37aa04](https://github.com/penny323mo/GTAMO-play/commit/5f37aa0483b2f58a2d7fd1604411102cb65a7cab)|Improve driving, collision recovery and camera control on GitHub Pages (d779bdfa70ffa572aea4)|
|12-30 08:44|[080b2b14](https://github.com/penny323mo/GTAMO-play/commit/080b2b140d24123968255c475a25e4589d62540b)|Improve steering and preserve long touch turns on GitHub Pages (307e6c63ba78bb82bc18)|
