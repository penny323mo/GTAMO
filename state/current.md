# GTAmo · 核心玩法修復進行中

2026-12-29 04:08 UTC。**Owner 拒收，尚在重建**。外置獨立分支 fix/core-gameplay-recovery，私人 main ee6ca5340b6ccbeb2b9580a0dff22a414ced0141，公開 GTAMO-play 758b6e80a21fd6c9618afc223c8a5a9050b63721。上次核對兩公開站均為 146cbb27ed522846fb1e。本輪限獨立 Preview，勿覆蓋 production 或混合私人來源與公開編譯。原創角、存檔及澳門地圖保留。暫停擴區和選單微調。

- 品質與工程分開。R1 配對 20.0 → 20.8，兩邊均有證據項目 0 變化。R2 配對 21.6 → 26.0，按權重已觀察 68/100。各組來源、情境與覆蓋不同，不能相減。R3 27.6 → 27.0，R4 29.8 → 29.8（已觀察 69/100），碰撞僅增加形變和凹痕在盲審未有增加重量感。改用受限回彈及角動量。R5 配對 26.8 → 26.0，兩邊可比較項目無分差，已觀察 74/100。R6 ruby 交出樣本評級，opal 因無法連續目視全部保留。未驗 100/100，雙人可計 0 項，未能推斷分數升跌。歷輪評審採瀏覽器 1× 全段播放及關鍵畫面時間序列，不能視作親眼連續原速驗收。未驗證不加分。實體 iPhone 未驗，正式街景沿用 0/200，沒有按灰盒加分。尚無 6/6 個核心需求通過正式驗收。
- 入口見 [單一 SDD](../CORE_GAMEPLAY_RECOVERY.md)、[影片觀察及排除項目](../docs/reference-gameplay-analysis.md)、[素材及使用證據](../evidence/gameplay-quality/assets.json)、[固定量表](../docs/gameplay-quality-standard.md) 和 [評分與缺口](gameplay-quality.json)。本機原片、輸入及失敗追蹤在外置驗證工作樹 afterlight/output/playwright/<代號>/，以全新目錄執行 afterlight/tools/hero/street-controls.mjs。stages/ 保存封裝，logs/ 保存逐次數據、審核及工具結果。嚴禁將原片、診斷或目錄副本發佈。
- 同時上限含主代理共 4，峰值 4。主代理負責整合、外觀、操作、攝影機、上落車與瀏覽器。gait_walk 負責步態、crash_escape 負責物理、aim_dir 負責戰鬥、smooth_frames 負責效能、rig_arch 作獨立架構評審、wheel_contact 作碰撞替代、fight_fall 作 NPC 倒地及起身。indigo/ember、sage/fennel、basil/cedar、topaz/cobalt、amber/jasper、ruby/opal 依序獨立評審。gait_arch24 反方否決 F 直行自然度。floor_support 檢查倒地碰樹、boarding_critique 處理車門和構圖、coldframe24 分析夜景首次載入。onyx/jade 覆核 R7 轉身、車身、上落及支撐，未達正式驗收。人數按實際空位輪替。
- 最近封裝 candidate1 3565c23c2021a977efd8、mount1 8c72d7fdb64c94c19192、door1 bc2ada34e72bafc36fba、floor2 7a5bc2c891af0ac6ee4d、gaitraw1 9e78c2695faf98520121、gaitsole2 fdcee648196cd3a38da2。獨立預覽用 ?motion=G&vehicle=articulated，無 diagnostics。必須記錄 figure、motion、pace、vehicle、combat、sequence、floor、diagnostics 及實際啟用狀態，不能用候選參數代表公開預設。

- R7 onyx/jade 16 個共同項目，16.0 → 16.0，覆蓋 46/100。R8 river825/lagoon825 六組覆核及 R9 五組覆核在進行中。首份意見仍覺得收步僵硬，下一組以原始全身骨盆軌跡取代循環收步。steady_lens25、contact_strike25、impact_resolve25 分別負責上車遮擋、受擊及撞車。不得將接觸量測、頓幀消失或單人偏好換算成品質加分。
- 私人 PR #14 上次部署 ade151d 的 G。今次 H 獨立候選 e792767bfdc578853075 用 ?motion=H&vehicle=manifold&strike=cmu&response=load，受傷效果預設開。實測羅馬街連拳初擊 79.6 → 22.1 ms，WebKit 側身受擊 86 → 23 ms。舊存檔、新舊程式同時開啟及離線重開已在兩個 Mac 瀏覽器跑過。封裝與獨立工作樹 65 個檔案內容一致。詳見 [R9 實測](../evidence/gameplay-quality/r9/impacts.json)。同一受擊點跟隨骨架仍有偏離皮膚問題，正試蒙皮表面定位。20 分鐘 stamina25 未完成，實體 iPhone 未驗。

## 玩家可見缺陷與下一個實驗

頻率按可重現路線描述，未量到玩家母體分佈。收益、成本為相對估算。

|ID／需求|出現情境與嚴重性|根因、已試方法與證據|下一步及預期收益／成本|
|---|---|---|---|
|01 R01|每段步行，極高|舊步鐘、落腳目標改寫來源髖膝。B/C 動捕、D 原生循環在 authorC1、authorD1 未有可靠優勢。快步 60 幀只有 4 幀左膝與 D 來源相同|E/F 直行盲審無明確改善。F 1915 姿態內 Grab 步跑共 1415，轉身 203，腿部轉身混合上限 11%。G 以 07_09 取代不對稱步行 16_47，跑步支撐在 30/60/120 Hz 跳脫已修。labWalkG24、stableG24、stableGWK24。反向急停仍偏硬，下一步比較真實制動及轉身過渡，高／高|
|02 R01|落地、斜坡與急轉，高|鞋面權重、約束與過渡不連續。soleS7D、soleS7C、soleS7TD。E 首個實驗落地 490mm 斷層，已有修正，陡斜路膝跳及急轉扭膝仍需評審|跨車頭、斜坡、路壆檢查最終蒙皮與膝跳，高／高|
|03 R02|急轉、高速碰撞，高|舊模型幾何直接轉向。hybridRide2、massCorner21 有四輪力學，但視覺重量不足，撞擊瞬間全殼同時凹陷|平面撞擊未辨優勢，oldStroke24/bodyStroke24 另比較獨立四角車殼與受力位移，高／高|
|04 R02|斜撞後長按煞車，極高|報廢鎖死與反彈楔入車縫，hybridRide1 倒出約 0.09m，hybridRide2 及直撞對照可退超過 3m|保留損壞，濕路、坡道、多車重複碰撞重測，高／中|
|05 R03|倒拉後放手連打，高|未保留收招方向。chainA1 只有一拳，chainB1 三拳同一目標，前段載入長度不同|rearPlant23、repeatPlant23 及 rearPlantWK23 各三下向同一身後目標，保留角度及距離門檻，仍須查支撐腳，中／中|
|06 R03|所有連擊與還擊，高|身體準備與受擊軌跡過似。comboOlder21、comboNew21、fightNewWK21 與 series*21 證實額外 E4、E5、E7 及頭胸樣本開關。後段敵人反應分歧|guardRise24 有 73/171 個樣本穿入樹碰撞盒，改用落地方向預測及支撐點，fallAgainst24 / fallSlide24，高／高|
|07 R04|泊位上落車，高|直接交接首幀鏡頭跳 4.35m。transferA1、transferB2、transferWK2 走近、開門、入座後首幀 0.044/0.022m|車位 6601 有 121 格上車，原鏡頭中段已 4.31m 高。doorOrigin24/doorEase24 改保留車門取景，對側增加開門與跨座，骨架驗證後仍需實機檢視，高／中|
|08 R04|拖鏡後立即上車，高|同幀未達手勢目標。arcSwipes2 全部到達但鏡頭穿葉。crownReplay1 三速度視線碰葉 24→0，仍需檢查構圖|squareCompliant23 倒車 13 幀穿樹，fixedRear24 降至 0，兩人仍見倒車盲區，高／中|
|09 R06|跨區與首次開門，高|編譯及開門現切幾何，獨立 WebGL2 同路線出現物料 42.5→18.9ms，跨區 56.2→29.1ms。轉鏡未見提速|黃昏燈池及平地陰影啟動預熱，首次連結 3→0。WebGPU 入 6.3 m 近車視距時仍有即場編譯，高／中|
|10 R06|長玩、熱降頻及轉向輸入，高|soakE21 1233 秒有 24 次大批 trace 讀取干擾。後段困在局部路口，不能推論持續全城穩定|longFoot23 1228.56 秒 30,714 個編碼幀無相鄰全同，提交 p95 17.9 ms。135.53 秒首次夜景載入，longFoot23/wholeTrip24/pulseFoot24 等候差異大，隔離 shader 與錄影，高／高|

## 轉方案決策

兩輪不明顯時停止沿用舊 IK 微調。獨立架構覆核提出錄製根軌跡＋接觸狀態機、動作配對、主動關節物理。先比較第一項與獨立 E，保留後兩項的搜尋及物理負荷風險。第三方示例的非商業動作資料不可帶入遊戲。工程測試、素材數、切換開關與證據檔案數均不能直接換成品質分數。
