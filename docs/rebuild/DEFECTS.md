# 缺陷總表

來源：接手獨立審查十大問題及 `KNOWN_ISSUES.md` K01 至 K10。逐項追蹤，不因新功能而遺漏。更新日期 2026-12-30。

|級別|缺陷|現況|驗收項|
|---|---|---|---|
|P0|交通車永久停死|**已修**。車輛現在按路網連續行駛，沒有以移走可見車輛代替修正|A1、A2|
|P0|司機被玩家擋住時無限等待|**未修**，核對時確認|A3|
|P0|步跑姿態及重心（K01）|部分。拍波手已移除，腳部及接觸未重建|B1|
|P0|起步、急停、反向（K02）|未修|B2|
|P0|轉鏡、上車、跨區卡頓（K03）|部分。重複上載已移除，入場改善；上車及跨區未重測|H1、H2|
|P0|三角形過多，手機未驗證|未修，下一輪|H2、H4|
|P0|微細轉向及車重（K04）|未修|D1|
|P0|撞後倒不出（K05）|待重測|D1、D2|
|P0|鏡頭遮擋及跳動（K06）|未修|D1、C1|
|P1|側面、背後出拳落空（K07）|**已修**，自動測試四個方向全中|E1|
|P1|對手不走位|部分。單一對手會後退及逼近，圍攻未做|E2|
|P1|受擊、倒地、起身（K08）|部分。已改用錄影，未經獨立評審|E2|
|P1|撞車沒有動量|已修，按質量及撞擊點計算；待獨立評審|D2|
|P1|沒有聲音|已接入腳步、引擎、輪胎、撞車、車門、響按、環境聲。待真機試聽|F1|
|P1|觀音像出面車慢|部分。最可能原因是車損限速，已修；未在 Owner 手機確認|D1|
|P1|沒有任務、警察、失敗後果|第一個任務、通緝、追捕、結算及重試已加入。長度未經人手量度|G1，測試 10 項|
|P1|街道人車稀少|桌面已加倍，手機較少，待真機量度|A4|
|P2|澳門比例及 2026 現況（K09）|未核實，P4 前不擴地圖|—|
|P2|樓宇全部手寫程式|不擴展，日後建立 Blender 流程|—|
|P2|版本及守門設定（K10）|未修|—|
|P1|星際旁公園行走時沉落地面 0.47 至 1.09 米|已修。封閉地底車道不再成為步行地面，有測試|—|
|P1|城市日大馬路一帶欠缺雅詩閣、天鑽、城市日前地巴士總站、美高梅大電視；壹號廣場、澳門金融中心未還原（Owner 指出）|前四項已加入。壹號廣場及澳門金融中心未做。天鑽平台外牆屬估計，沒有相片依據|日間畫面比較，封裝測試|
|P1|友誼大馬路由葡京至東方明珠一段全部是通用外牆，司警局不能辨認（Owner 指出）|已改。39 個地盤改用專門模型，包括司警局、世貿中心、金麗華、華都、建業、南方大廈|封裝測試 3 項，日夜畫面，手機版面 98 至 104 次繪製|
|P2|通用樓宇不臨街的一面，地下是整幅黑牆|已改為有窗牆身。總統酒店側面仍是黑牆|畫面比較|
|P2|車尾貼近建築物時，鏡頭穿入牆內，畫面被牆遮住（文化中心旁重現）|已修。回歸賀禮陳列館南面玻璃沒有碰撞面，已補回|同一位置重播畫面|
|P2|打鬥時樹幹可以擋住鏡頭|公園及大馬路樹幹已納入鏡頭避讓。普通街樹未處理|自動測試；未逐條街實看|
|P1|一對多打鬥，主角背住對手仍然打中（Owner 指出）|已修。兩拳之間及捱打時身體轉向對手，出拳要面向對手才算打中|連續畫面逐格量度，`tests/fight-facing.test.mjs`|
|P1|中拳倒地時兩腳離地向前滑，整個人平飄落地。原錄製其實是「抽走地毯」|已修。鞋踩實、後退半步、屈膝坐跌，上身及落地沿用真人錄製|舊新逐格比較，`tests/recorded-fight.test.mjs`|
|P2|銳角路口的路緣及黃線橫過另一條車路（星際門前最明顯）|已修。凡同一平面相交的街道都按實際路面斷開|俯視及街面畫面，`tests/sun-fork.test.mjs` 等道路測試|
|P2|城市日大馬路分流島與地面同高，出現橫紋閃爍|已修|同一角度畫面|
|P2|陰影下人行道變成海軍藍|已修。材質及天空補光改近中性|四個角度畫面|
|P2|星際酒店晚上塔身全黑|已改，燈帶按夜間照片重做|夜間三個角度對照照片|
|P1|城市日前地總站的巴士近乎方盒，成為打鬥場面的背景|已用 Blender 重做，兩間公司塗裝，貼圖原創|手機打鬥畫面，舊檔測試失敗、新檔通過|
|P2|四個 Python 快取檔誤入公開庫，內含本機資料夾路徑|已移除並加入忽略規則。舊提交紀錄仍保留該等檔案，沒有改寫歷史|檔案清單|
|P1|入場後第一下按掣停頓約 150 毫秒，原因是到那一刻才開啟聲音裝置|已修。改在標題畫面首次觸碰時開啟。電腦上已沒有該次停頓，未在真 iPhone 量度|逐格時間及效能剖析，聲音輸出有量度|
|P1|主角站着不動，警員卡在兩輛車之間，超過一分鐘都捉不到人|已修。警員及匪徒受阻一秒後改用網格尋路|同一位置重播，`tests/mission.test.mjs`|
|P1|全城行人路及安全島使用平滑棕色地面，與馬路難以分辨，路口沒有路緣|已修。改為灰色錯縫地磚（按城市日前地實景相片），每條平地馬路加花崗石邊，轉角亦有。彎位路緣不再有缺口|九個位置前後對比，`tests/pavers.test.mjs`|
|P1|被大廈擋住的橋、海堤及對岸建築仍然送往顯示卡|已改。以建築實體作遮擋，看不見的部分不再提交。110 個位置逐像素比對：平均三角形減少 21–29%，繪製次數減少 14–21%，畫面最多相差 180 個像素（共 33 萬）。最重位置仍有約 100 萬，未達 80 萬預算。真 iPhone 未量度|`tests/street-cover.test.mjs`、逐像素對比|
|P1|由 Facebook、Instagram 等分享的連結帶有追蹤碼，主頁拒絕啟動|已改。只清除已知的追蹤碼後照常啟動，其他陌生參數仍然拒絕|`tests/shared-link.test.mjs`|
|P2|城市日前地候車廊下有一塊沒有登記為地面的石板，行上去陷腳 13 厘米，並伸出路面|已拆除，改用安全島本身的磚面，鋸齒線改為連續。碰撞體 544 件不變|同位置前後截圖|
|P1|警車貼尾時鏡頭升到車頂上方並停留，評審錄得 95 秒|已改。後方車輛最多只把鏡頭抬高約 7 度。四次逃走重播最高 23 度，之前 52 度|`tests/pursuit-camera.test.mjs`|
|P1|警員走進玩家車身，被捕時仍顯示攻擊按鈕|已改。警員走到車側，玩家的車視為障礙；被捕時收起按鈕。遊戲內 159 個取樣沒有重疊|`tests/mission.test.mjs`|
|P1|警察隔着圍欄或草地無法接近時，追捕永遠停頓|已改。車輛停在遠處時警員會下車，仍無法到達則放棄該處並結束搜索|`tests/mission.test.mjs`|
|P1|截停賊車後自己的車多數已壞，兩架警車跟着，無法逃脫；失敗後要由總站重來|已改。打低大佬後可以直接駕走他的車，車況 80%。逃走失敗會由執公文袋的位置再試，車在旁邊並已修好|遊戲內重播一次，未有單元測試|
|P1|街道太空，在星際一帶步行時 45 米內平均只見到 1.6 人|已改。行人優先分布在玩家 50 米內，只在看不到的位置出現，約四成結伴同行。同一路線平均見到 4.1 人，25 米內由 2.7 人增至 8.2 人；三角形中位數增加 9%，真 iPhone 未量度。星際側面及友誼大馬路部分行人路仍沒有路線資料|`tests/street-crowd.test.mjs`、同路線錄影|
|P1|拳腳沒有重量：對手中招後站在原地，主角背脊擋住目標，被打低的人中途起身穿過鏡頭，幾個對手站在同一位置|已改。中招會打開雙臂並急退（ACCAD 急退動作捕捉），命中時停頓 3 至 6 格，鏡頭與雙方連線保持最少 38 度，被打低的人躺到打完為止，對手分開站位。亂按出拳 30 秒內落敗（2/2），混合招式 12 至 14 秒取勝（2/2），格擋為主 24 秒取勝（1/1）。未與 GTA V 及 Sleeping Dogs 錄影並排比較|`tests/recorded-fight.test.mjs`、同一輸入重播|
|P0|被撞的車清醒後每一步都被重設為零速，只能以每秒 3 厘米爬行；80 秒後仍塞住街道，後面最多堵住 12 架|已改。司機回復後正常加速，同樣三宗撞車 16 至 24 秒內恢復通車；其他車會繞過倒地的電單車。沒有移走玩家看得見的車|`tests/street-wreck.test.mjs`（舊代碼兩項均失敗）、同一撞擊重播|
|P1|跳躍像稻草人：雙臂打橫，沒有蹬地和落地緩衝|已改用動作捕捉。原地跳用 CMU 16_01，跑動跳用 ACCAD C19；原地落地會屈膝緩衝。跳躍高度約 1 米，未改|`tests/recorded-fight.test.mjs`、同一輸入重播|
|P2|主角坐車時頭髮穿出車頂|已改。坐姿降低及後移 5 厘米，三個角度截圖沒有再穿出；手與軚盤位置相差約 7 厘米，隔著玻璃才看到|車內量度及截圖|
|P1|鏡頭貼近行道樹時，樹葉或樹幹遮滿畫面，看不到主角|已改。城市模式下，行路及駕駛時，鏡頭 2.35 米內的樹葉及樹幹漸變淡出，陰影保留|`tests/tree-sight.test.mjs`、科英布拉街同一位置前後截圖；未量度手機開銷|
|P2|總統酒店東西兩側地面是空白深色牆|已改。加入石柱、櫥窗、門楣及燈帶，沿用正面材料。未找到側面實景相，屬推測，沒有加任何招牌|`tests/president-hotel.test.mjs`、街面截圖|
|P3|壹號廣場及澳門金融中心與真樓是否一致|已在遊戲內查看：兩處均有專屬大樓及裙樓。網上未找到可用的金融中心外牆相片，未能核實|街面及高空截圖|
|P2|路口有尖刺缺口，黃線及路緣斷成短段|已改。根因：路段接駁處平口收尾留下三角缺口，並且每個接駁點都當作路口縮短 5.8 米。現以圓角補接，路緣按相鄰路面的真實邊界裁剪|`tests/street-joints.test.mjs`、六個路口俯視及四個街面截圖|
|P1|警車貼住車尾，通緝仍會消失|已改。根因：警員以「16 秒沒有再接近」判斷追不到，但穩定跟車時距離本來不會縮短。現只在對方停留原地時計算|`tests/mission.test.mjs`，舊碼失敗|
|P1|未見過警車便可脫身|已改。隱身計時要由警員首次看見玩家後才開始，另設上限。同一腳本七次嘗試脫身兩次，兩次均在重試時。人手難度未核實|`tests/mission.test.mjs`、三輪連續試玩|
|P2|以 1 點生命打贏後，低生命帶入下一場|已改。離開打鬥後，坐在車上亦會恢復，每秒 6 點||
|P2|站在任務車旁，互動鍵選了與途人說話|已改。故事指定的車優先於閒談及拾物||
|P1|徒步鏡頭不跟方向，手機要不停用右手撥動|已改。橫向走動時鏡頭以每秒最多 49 度轉向前進方向，手動撥動後 0.9 秒才恢復，打鬥及面向鏡頭跑時不介入|`tests/walk-view.test.mjs`、四個方向試跑|
|P2|目標車在窄位來回移動二十多秒|已改。4.5 秒走不出 14 米而玩家看不見時，由下一個街角繼續；看得見則視為被困，賊人放棄|`tests/mission.test.mjs`|
|P1|大馬路車流太少|已改善。舊制避免同一條路有第二輛車，並只准車輛由 118 米外入場。現按路寬分配，可由看不見的轉角後進入。五個街點 60 米內平均由 2.5 增至 4.0 輛，友誼大馬路 2.5 增至 4.0，最長停車 13 秒。倫敦街（138 米單線街）仍為 0.2。真實車流量未有數據比對|`tests/street-crowd.test.mjs`、每點 40 秒統計|
|P1|主角中拳中腳時身體不動，也不後退|已改。量得以前後退為 0。現中拳退 0.4 米，中重腳踉蹌退 1.33 米，上身受力加大；對手中重踢後退由 1.15 增至 1.65 米（能自行走回的對手）。同一批打鬥腳本勝負不變|`tests/recorded-fight.test.mjs`、連續截圖|
|P2|途人貼近鏡頭，擋住主角|已改。站在鏡頭與主角之間 2.3 米內的途人暫時收起，旁邊經過及對打中的人保留。車頭擋鏡未處理|`tests/street-crowd.test.mjs`、直度畫面四個位置|
|P1|任務沒有導航路線，玩家只見直線距離，不知單程路怎樣走|已改。小地圖以橙線顯示合法行車路線，走錯路會重算，通緝時仍顯示|`tests/way.test.mjs`、按鍵駕駛至結局|
|P1|碼頭檢查點把任務車放在公園閘門旁，開不出來|已改到宋玉生廣場路邊，落地即可上車|按鍵試駕|
|P1|交件位置在廣場水池後面，車輛要駛入行人廣場|已改到冼星海大馬路旁的廣場入口。由檢查點起 48 秒到達並出現完成畫面。整個任務一次連續完成仍未核實|按鍵試駕及結算截圖|
|P2|途人困在一段最長 36 米的路上，走幾米便掉頭；窄路迎面相遇時兩人一起折返|已改。走到盡頭會接上相連行人路或轉過街角，窄路會側身讓開，不再把人放在孤立短段。星際門前每人每分鐘掉頭由 3.3 次降至約 0.6 次（桌面自測）。街口未有斑馬線的位置仍會折返|`tests/street-crowd.test.mjs`|
|P1|車頭被樹擋住，後面的士貼近車尾一直不走，玩家前後動彈不得|已改。玩家倒車時，後車會退後約 5 米讓路，再後面的車亦會配合；輕碰不再當作撞車|`tests/street-crowd.test.mjs`、實際遊戲重現|
|P2|追賊車時輕微碰撞也會引來警察，兩場追逐同時進行|已改。追賊階段警察不介入，取回公文袋後才開始追捕；賊車離開 130 米後再慢一級|按鍵試玩程式一次連續完成全任務（六次重試）|
|P2|夜間駕駛時車頭燈只照到車前六米，被車身遮住，路面近乎全黑|已改。近光燈照到約 35 米外，街燈光圈加大並相連，夜間城市環境光提高。手機上的額外負擔未在真機量度|前後對照截圖|
|P0|落過車之後，主角出拳方向同身體方向最多差 158 度，成場背住或者側住對手打，傷害照計|已改。落車動畫留低嘅轉向令之後只改一個軸時左右調轉。徒步時每次重新企直再轉向。落車後拳腳與身體方向差 0 至 4 度|tests/stand.test.mjs，落車前後逐格量度|
|P1|車睇唔到企喺或者瞓喺路中心打鬥嘅人，直接揸入佢哋身體，人會企喺車頂穿出|已改。司機會喺前面停低等，視線外等十秒、近玩家等四十五秒後先繼續行，避免永久塞車|tests/street-crowd.test.mjs，車邊打鬥重播 0 次穿車|
|P1|走警察一關重試時架車擺向東，但嗰條路係向西單行，玩家一開車就迎住成條車龍|已改。架車掉頭，玩家企返司機門旁|tests/story-start.test.mjs|
|P1|慢車貼住一個企定嘅行人時，車速每格被清零，油門倒車都完全郁唔到|已改。行人會向旁讓開，冇位讓就容許慢慢駛過|tests/street-crowd.test.mjs，六個角度重播都離開到|
|P2|上一版夜燈太強，車多時路面變奶白|已改。只有玩家架車有遠光，其他車及街燈減弱|tests/ground-light.test.mjs，對照截圖|
|P1|時速六十撞一棵樹或燈柱，車況由 100% 直接跌到 1 至 18%，之後鎖死 29 km/h，走警察一關變相無得贏|已改。同樣一撞扣約四分一，單次最多四成，連撞數次先報廢。舊規則保留畀舊測試|tests/vehicle-wear.test.mjs；同一關重試次數由 6 至 8 次減到 1 次，只有一次重播，機械人路線亦同時改正|
|P2|燈柱似鐵牆，高速擦到即刻停死，跟住被警車圍住|已改。時速 22 公里以上會撞斷燈柱，柱順勢倒下並熄燈，車速約減一成半。樹同牆照舊擋車|tests/knock-over.test.mjs，實機截圖序列（桌面）|
|P2|追賊車一關，賊車會喺玩家車尾方向開走，玩家要喺單行路掉頭先追到|已改。優先由車頭前方嘅街口開出|整段任務重播待核實|
|P0|打鬥時對手被推入玩家架車車身入面，打唔到又行唔出，任務永久卡死|已改。打鬥走位會避開所有車，萬一入咗車身會由最近一邊推返出嚟|tests/bodywork.test.mjs，車邊打三個搶匪連續四次都完成（桌面機械人）|
|P2|追賊車可以拖到 400 秒以上都未有結果|已改。跟住賊車超過 65 秒後，對方會逐漸放棄，貼住追約兩分半內完結。跟甩仍然算失敗|tests/mission.test.mjs。加上限後機械人重播 6 次：4 次截停（11 至 167 秒），2 次失敗，其中 1 次睇片確認係機械人斜插花槽撞樹，另 1 次未查|
|P2|喺車邊打鬥時鏡頭升到好斜，或者縮到好近|部分改善。打鬥時容許車身遮住胸口以下。最差情況（車同巴士夾住）太斜嘅時間由約 22% 去到 5 至 30%，多數約 17%；最大仰角由 1.01 跌到約 0.85，偶然仍見 1.01。夾縫位仍會有車頂擋住下半身|tests/fight-camera-car.test.mjs，桌面機械人重播|
|P2|對手被車角隔住時企定定，打鬥打唔完|已改。對手會沿住車身繞過嚟|tests/bodywork.test.mjs，車邊打鬥連續 12 場都有結果（11 勝 1 負，桌面機械人）|
|P3|由星際酒店開始，左上角顯示「藝園・總統酒店」|已改，顯示星際酒店|tests/story-start.test.mjs|
|P3|任務菱形標記遮住傷害數字同左上角資料|已改。對手喺畫面內就唔顯示標記，標記唔會再入兩邊上角|tests/mission-marker.test.mjs，畫面重播|
|—|早前記低 (-312,-400)、(-120,-150)、(-440,-106) 三處場景缺陷|剔除。係測試腳本將主角放咗入建築物輪廓內，唔係玩家行到嘅位|射線查核及地圖資料|
|P1|（第六輪評審 1）玩家停車不動，追車都會自動贏|已改。要真係有跟住，賊車先會放棄；長時間不動會當跟甩。賊車喺 45 米內被困仍算截停|tests/mission.test.mjs|
|P1|（第六輪評審 2）車停在公文袋上面就執不到|已改。袋被車遮住時，喺車邊就執到|待全段重播覆核|
|P1|（第六輪評審 3）跳躍僵硬，浮起一米|已改。原地跳先屈膝 0.1 秒，高度由 1.03 米減到約 0.63 米，空中收腿。擺手仍然少|tests/jump-gather.test.mjs，畫面序列|
|P1|（第六輪評審 4）大佬約 5 秒就倒|已改。大佬受傷較少，連中三下會頂住反擊。測試中由普通手下的 3 秒變為約 14 秒|tests/fight-facing.test.mjs|
|P2|（第六輪評審 5）只按出拳會變成企定|部分改善。被睇穿的一拳會令主角退後，對手更快反擊|tests/fight-facing.test.mjs，未經獨立覆核|
|P2|（第六輪評審 10）末班船時間太鬆|已改，由 200 秒減到 110 秒。繞路指引未改。難度未經真人核實|tests/mission.test.mjs|
|P1|任務太短：熟練程式不計重試約 3 分鐘，目標約 10 分鐘|未處理|全段重播第 15 次|
|P2|賊車只係喺同一段單行路兜圈|已改。跟設計路線走：巴士總站、城市日大馬路、美高梅、觀音像海邊、文化中心方向，去到尾就放棄|tests/mission.test.mjs。實機重播見到賊車有跟路線，但未有一次成功追到尾|
|P1|追車時玩家架車試過停死約 30 秒，前進倒車都似乎郁唔到|未修正，調查中。可能係遊戲問題，亦可能係測試程式問題|機械人重播錄影|
|P1|行人路同馬路一樣高，成條街似一塊平板|已改。加入有高度嘅麻石路緣（34 厘米闊、有接縫）、微斜行人路、路口落斜；行人及主角會企喺上面。整體仍未到對照遊戲水平|tests/street-relief.test.mjs，城市日大馬路前後截圖|
|P1|路面單色偏藍，無使用痕跡，四線單程路只有一條中線|已改。中灰路面、輪痕、油漬、補路、裂紋、渠蓋、渠口、路邊污漬、巴士站地面字及車道分隔線|同上|
|P1|追車時玩家架車試過停死（跟進）|查清。測試程式喺燈柱前不停倒車，撳前進可以開走；另有任務失敗後畫面暫停。未見車輛本身有問題|逐格紀錄|
|P1|架車似一嚿硬嘢平移：起步慢、轉向冇甩角、鏡頭焊死喺車尾|已改。照 Owner 自己賽車遊戲嘅車輛模型重寫前進駕駛：0–60 km/h 由約 5.2 秒變 2.3 秒，極速 137 km/h，車頭先轉車身後跟，推盡會甩尾再自己收返；鏡頭遲後、隨速度拉闊、撞擊先震|tests/touge-drive.test.mjs，同一輸入新舊逐格數據|
|P1|擦牆會硬停|已改。只扣走撞入牆嘅速度，車頭自動沿牆撥正；正面撞會彈少少同即停|同上|
|P2|急煞同甩尾冇胎痕、冇煙|已改。後輪留胎痕（一次繪製）、輪胎煙，急煞有四條痕|同上|
|P1|撞前車似被人擋住：兩架黐實一齊行|已改。車輛互撞彈力由 16% 加到 34%，前車會彈開、打橫、車身搖，玩家架車短暫失去抓地|tests/crash-recoil.test.mjs、撞車實拍|
|P1|撞到行人冇重量感|已改。按車速鏟起、空中翻一圈、落地彈一下再滑，之後爬返起身；架車減速 8% 繼續行|同上、連撞五人實拍|
|P0|孫逸仙大馬路南面有隱形牆：草地當咗係海，車由 60 km/h 即停|已改。地圖標為公園嘅地方計陸地（約 160×25 米）。舊版一直都有|tests/berth.test.mjs、同一路線重跑|
|P1|擺脫警察一關重試後困死：架車前後被柱同車夾住，或者車頭向海|已改。檢查點揀一個前面有 9 米出路嘅位，海當障礙；人唔會落喺車入面|tests/berth.test.mjs、全程機械試玩 A 級 3:29|
|P2|架車快咗之後賊車同警車太慢|賊車最高約 66 km/h，警車追快車時加約 9 km/h|待真人試玩|
|P1|街舖係貼圖平板；12 個舖名輪住用，同一間舖重複出現|已改（一般街區）。1,517 個虛構舖名按位置分配，140 米內唔重複；20 種行業各有貨架、傢俬；玻璃舖、開放式、騎樓、落閘四種門面；玻璃後有 2.6 米真深度；14 款招牌，近處高清、遠處細圖|tests/street-shops.test.mjs、同角度實拍|
|P2|大廈轉角地下係成幅啡色光牆|已改。磁磚或批盪、石腳、水喉、電錶箱、冷氣機、街招、後門|同上|
|P1|羅馬街西段仲用自己嘅舊舖頭|未改|下一步|
|P1|普通樓宇外牆全部同一款，成條街一個樣|已改（一般街區）。16 款外牆，每約 19 米一棟，相鄰兩棟唔會同款；露台、窗花、冷氣機、百葉窗、晾衫、遮陽板、高低女兒牆|tests/street-walls.test.mjs、日夜實拍|
|P2|個別街景三角形 93–98 萬，超出 80 萬預算（今輪之前已存在）；外牆圖集多用約 33 MB 貼圖記憶|未改|效能輪處理|
|P1|行人路光禿禿，路邊無花槽、欄杆、路樁、垃圾桶|已改（一般街區）。九款配件：花槽樹籬、綠欄杆、雙色路樁、垃圾桶、郵筒、電箱、消防栓、咪錶、路牌；避開燈柱、樹、牆、斑馬線；只畫 75 米內|tests/street-things.test.mjs|
|P2|羅馬街三角形約 115–125 萬、277–295 次繪製，超出 80 萬／200 預算（早已存在）|未改|下一個效能輪|
|P1|人物操控奇怪：推盡搖桿只得散步，要一直按住跑步鍵；散步速度卡在行與跑兩段真人動作之間，步姿似小碎步|已改。輕推行路 1.55、推盡慢跑 3.4、輕按跑步鍵衝刺 6.0 米／秒；加速、轉彎、煞停有重量；每級對正真人錄製動作|tests/stride-pace.test.mjs、觸控搖桿實跑|
|P1|追車可以無限拖：賊車塞死喺遠處仍唔會投降，追幾分鐘都無結果|已改。塞死 14 秒自己放棄；追逾兩分半鐘開始攰；執袋範圍 1.6 米|tests/mission.test.mjs、整個任務實跑|
|P1|手機畫面灰、平，因為調色只喺電腦版做|手機都有同一條調色曲線，放入原有最後輸出步驟，冇加多一次繪圖；接觸陰影仍然只限電腦|同鏡位新舊對照四組，模擬手機尺寸 60 幀；真機未驗|
|P2|羅馬街三角形遠超預算，成半用喺飾條陰影|遠啲嘅泊車淨係車身投影，牆身貼邊唔再重複投影。最重鏡位 133 萬減到 84 萬、157 萬減到 112 萬，仍高過 80 萬目標|新舊對照四組，外觀無可見分別|
|P1|街上人人都喺度行，冇人企低，似佈景|約四成新出現嘅路人會企喺行人道旁：一至三人傾偈、聽電話、撳電話、叉腰，面向同伴，留返路畀人行；鋪頭門口多人過草地邊。動作係 CMU 真人錄製|tests/standing.test.mjs、羅馬街同孫逸仙大馬路實拍；孫逸仙大馬路仍然偏疏|
|P1|車尾睇落好怪：死氣喉似兩粒細轆，撞完之後車牌同尾燈俾鐵皮食咗，穿出黑色碎片（Owner 指出）|車頭車尾鐵皮加密，燈、飾條跟同一個凹位走，車牌當硬板咁移；死氣喉改成嵌入式扁口|tests/dent-parts.test.mjs、同鏡位新舊對照|
|P1|南灣湖邊冇欄杆，架車駛到岸邊好似撞到隱形牆，即刻零速|湖邊同海邊沿岸加連續欄杆，係真實障礙，會彈開同擦住滑行；冇欄杆嘅位（例如公園外岸）仍然係硬停|tests/shore.test.mjs、湖邊三個角度實駛、十個岸邊位置實拍|
|P1|企定嘅路人會頂住慢車，好似有人應場|慢車埋身會讓開兩步；間中貼牆冇位讓嘅人仍要等約一秒先讓到|tests/pedestrian-dodge.test.mjs、實跑二十幾次輕撞|
|P2|執公文袋要企得好準，慢手轉鏡頭會圍住佢兜圈|執袋範圍 1.6 米改 2.2 米|實測最近兜到 1.6 米|
|P1|逃走一關重試時，部車擺返喺行人路，車頭貼住防撞柱，踩油唔郁，只可以倒車|重試時將車擺喺最近嘅行車線，前面要有 16 米空位；搵唔到先用返原位附近|tests/berth.test.mjs、機械人由頭玩到尾一次完成（6:13，中途失敗三次）；未經真人試玩|
|P2|南灣湖同海邊冇人行：地圖冇湖畔步道資料，欄杆旁邊空蕩蕩|沿欄杆自動加離岸兩米嘅直線步道，避開樹同燈柱；有人散步，亦有人一個或者一對挨住欄杆望海（Mesh2Motion CC0 動作）|tests/standing.test.mjs、五個岸邊位置實拍，其中四個見到人|
|P2|同阿澄傾偈只有腳下一行字，睇唔到人講嘢|過膊鏡頭跟住講嘢嗰個切換，上下黑邊，字幕喺下黑邊內，講者用錄影手勢；一行、拖鏡頭或者有人打埋嚟就即刻還返普通鏡頭；兩邊都冇位就唔切|tests/talk-camera.test.mjs、橫向及直向手機尺寸實拍|
|P2|電腦版白車同車窗邊位有雪花咁嘅雜點|環境陰影只取十二個樣本，加邊緣保留降噪；手機冇開呢層，唔受影響|同鏡位新舊對照；本機兩版都係 60 格|
|P2|大路冇分流箭嘴；兩線路個舊箭嘴壓住分道線；巴士站冇黃色停車格|按路網實際可轉方向逐線畫箭嘴（逆行街唔會指入去）；避開巴士站黃漆同路口|`tests/lane-arrows.test.mjs`；四個路口同四個巴士站實景圖|
|P2|樓宇四面都係正面款，後面地下係一排一樣嘅深色窗|冇向街嘅牆改為灰泥後牆：廚廁窗、糞渠喉、冷氣機、水漬；地下有捲閘、鐵門、百葉同瓷磚牆腳。玻璃幕牆大樓照舊|`tests/service-walls.test.mjs`；八個位新舊同鏡位對照|
|P3|後巷同樓宇背面乜都冇|冇門冇閘嘅牆位擺垃圾桶、發泡膠箱、石油氣罐、冷氣外機；避開行人路口、馬路同樓宇|`tests/back-lanes.test.mjs`；八個位實景|
|P1|警車跟住慢車一分鐘都攔唔停（評審 7 第 2 項）|對方慢行超過 2.5 秒，一架警車喺同一行車道超前、切入、減速；其餘貼尾|`tests/police-box.test.mjs`；同一段直路 29 公里時速：舊版一直拉唔到，新版兩次 61、63 秒拘捕|
|P1|一星警察到咗唔拉人；街頭打人撞車冇後果（評審 7 第 3 項）|警員失去視線會追去最後見到嘅位，唔再即刻縮返上車；初次打每個途人、猛撞其他車都計入通緝|五個位實測：之前 3 個拘捕到，而家 5 個都得（13 至 32 秒）|
|P2|被撞途人直立飛高|彈起速度減一半，車速亦會跌多啲|完整測試；未有近鏡對照|
|P2|南灣欄杆旁向內望，鏡頭跳上頭頂、行路偏斜（評審 7 第 5 項）|鏡頭當通透欄杆係實牆；改為望得穿，人仍然行唔過|`tests/chase-railing.test.mjs`：同空地一樣平穩，實牆照舊會避|
|P2|截停車後撳 E 即時跳入車，司機消失（評審 7 第 6 項）|改行同搶車一樣嘅流程：行去司機位、開門、拉人、入座；身邊有敵人先會直接上|城市日大馬路實測 16 格連拍，約 2 秒入座|
|P2|企喺馬路時，經過嘅車內籠會塞滿畫面（評審 7 第 4 項）|鏡頭入到車身範圍時暫時收起嗰架車，離開先再顯示|`tests/lens-inside.test.mjs`；未重做評審嗰個實景|
|P2|街上近處人少（評審 7 第 10 項）|新到途人優先擺近玩家嗰段；舖頭段上限加；電腦版 80 加到 110 人，手機維持 56|五個位量度：20 米內 54 變 77 人，前方 45 米 108 變 167 人，本機仍然 60 格|
|P2|途人成日撞衫，同一條街見到幾個一樣嘅人（評審 7 第 10 項）|衫褲按每個人自己嘅編號染色，皮膚、頭髮、鞋唔郁；冇加任何下載|40 人排隊對比：材質 18 款變 42 款；`tests/cloth-dye.test.mjs`；入場時間同卡頓次數同舊版一樣（各量 3 次）|
|P2|當街打人，附近幾十人冇一個有反應（評審 7）|貼身嘅人走避，遠啲嘅大多數停低望，打到倒地影響範圍更大；俾車撞飛嘅人保留自己件衫|`tests/onlookers.test.mjs`；同一動作重播，停低望嘅人由 0 變最多 24（26 米內 31 人）|
|P1|貼牆打鬥時鏡頭卡死，主角俾擠出畫面|中拳震鏡會將鏡頭推入牆嘅安全距離，之後每次移動都當撞牆；改為震完還原位置，兼且卡住超過 0.3 秒就重新揀位|星際外牆受控重播 1440 格：卡死 1045 變 0；`tests/chase-shake.test.mjs`|
|P2|日間畫面似玩具：天太藍、樹太綠、路面同陰影偏藍（評審 7 光線 58%）|調色改為偏暖、略淡、暗位通透；日間天空改為潮濕灰白，遠處加薄霧；夜晚不變|六條街同時段前後對比，黃昏同夜晚各四條；`tests/harbour-sky.test.mjs`|
|P1|On the Owner's touch device the street was wholly black behind working buttons. three.js stops drawing for good once the graphics device is lost and nothing noticed. The trigger on that device is not yet known; memory is the main suspect (620 MB peak measured on the phone path in WebKit on a Mac at a small size)|`src/render/rescue.ts`: a lost device or two black looks in a row reopen the page straight into the same place with a lighter picture (WebGL at 1.5, then at 1), then say so in words. A device taken from a hidden page costs no quality. The version line shows the level and the pause menu the reason|`tests/rescue.test.mjs`; in WebKit a simulated loss came back into the street without a touch, and a forced black picture went down both levels to the message. Not tested on a real iPhone or iPad|
|P1|Owner request: open the small map into a large one, drop a marker, and have the hero walk there alone, or drive there when at the wheel|`src/ui/town-map.ts` (whole town, pan, pinch, tap to mark), `src/world/errand.ts` (ways on foot along pavements and legal ways in the left lane), `src/sim/autopilot.ts` (works the player's own controls: goes round walls and stopped cars, waits for traffic and red lamps, overtakes standing cars). Any control of the player's takes over. Getting into a car on the way carries on at the wheel|`tests/errand-route.test.mjs`, `tests/autopilot.test.mjs`; played in the game: 400 m drive arrived 2.5 m from the marker, 1.1 km drive without damage, long walks over the crossing where an early version stuck. Pinch not tried on a real phone|
|P2|A turning car only looked along its own path, so its flank could come over a player standing beside it|`TrafficCar.sweeps` tries the next pose first|`tests/turning-car.test.mjs`|
|P1|Street walls without a shop were blurred windows at arm's length (review 7, item 10)|`src/city/service-walls.ts` `groundRelief`, `groundTone`: street level always uses the sharp sheet, with modelled bars, shutter boxes, doors, lintels and pipes|`tests/service-walls.test.mjs`; same four viewpoints before and after|
|P2|A light punch warned only 0.37 s ahead, short for a thumb (review 7, item 9)|On touch devices the arm stays back 8 ticks longer, about half a second in all; heavy blows and desktop unchanged|`tests/recorded-fight.test.mjs`; not tried by hand on a phone|
|P1|A car held fast kept gaining speed on the dial: 87 km/h without moving|`StreetDrive.held`: after ten ticks of driving without movement the speed follows the ground|`tests/touge-drive.test.mjs` (fails at 27.6 m/s without the fix)|
|P1|The escape from the police was lost six times running from one checkpoint|A retry puts both story cars back in a lane, repaired, so the nearer one is never the wedged one; the first police car sets out 6 s after the parcel is picked up instead of 1.2 s|Automatic play-throughs, one key-press bot: before 6 arrests on this stage in one run; after, 0 and 1 in two runs, both finished (5:34 and 5:41). The bot itself was also corrected (it reversed into cars for ever), so part of the gain is the bot's. Not played by a person|
|P1|A punch or kick thrown more than about 2.3 m from an opponent swung at the air on the spot|`src/life/run-in.ts`: from 2.2 to 4.8 m the hero runs in with his ordinary stride and strikes on arrival; the stick away, guard, dodge or a wall calls it off|`tests/run-in.test.mjs`; one press at five distances in the game: 7 of 15 landed before, 15 of 15 after|
|P2|Against the ringleader, hammering one button was as quick as mixing blows|A change of blow does half damage instead of a third and staggers longer|`tests/fight-facing.test.mjs`, six starts averaged: mixed 621 ticks, one button 779. Mixing still costs more blood (37 against 10)|
|P1|Houses without a shop had one bare brown plinth and no way in; air conditioners stood at ankle height|`src/city/porches.ts`: street doors with two steps, canopy, folding gate or glazed door, number plate, bells, letter boxes, pot plants, and a coping on the plinth. No condensers on the ground floor|`tests/porches.test.mjs`; looked at on 新馬路 and 南灣巷. Doors do not open|
|P1|The camera sat inside a moving bus and inside the red kiosks at the bus terminus (review 8, item 1)|`StandingCars.update` takes the lens position: a moving vehicle counts once the lens is in it; the bus is as tall as drawn. `frontages.bin` boxes carry their true height (`tools/frontage/solids.py` `heights`), before all were 1.6 m|`tests/chase-standing.test.mjs`, `tests/frontages.test.mjs`; in the game with a bus placed beside the hero: at 3 and 8 m/s inside in 156 of 156 frames before, 0 after|
|P1|With six bodies on the road a car stopped dead against the next pedestrian (review 8, item 2)|`FormerDrivers`: ten places, and under the wheels the one longest down makes room; failing that the person is brushed aside|`tests/former-drivers.test.mjs`; 26 people struck in a row: 20 refused before, 0 after|
|P2|The big map had no names (review 8, item 10)|`src/ui/map-names.ts`: street and building names from the map data, broad streets first, never over one another|`tests/map-names.test.mjs`|
|P1|Crashes had no weight: the view hardly moved and nothing showed from behind (review 8, item 3)|`DriveLens`: the view is thrown forward and drawn back, the tail hops over the front wheels (picture only, the physics is unchanged); `Wreckage.burst` adds dust and larger pieces|`tests/touge-drive.test.mjs`; same rear-end crash at 86 km/h filmed before and after. A first, weaker version could not be told apart and was made stronger. The lamp post crash was not replayed|
|P2|Somebody waiting for a bus could be beaten again and again and never left (part of review 8, item 7)|`Resident.bolt`: people at a stop run off over open ground and come back after it has been quiet|`tests/onlookers.test.mjs`; same three blows at the stop on Rua de Roma: before the victim stood in place, after they ran. How soon the first star comes is unchanged: an existing test fixes it at two strangers floored|
|P1|The entry page tried once for 5.5 seconds and then stood still. Anyone opening it on a slow line, or while a release was still spreading, never got to the menu; its button only led back to the same page|`tools/latest/index.html` tries again by itself, seven times in all, with more patience each time|`tests/shared-link.test.mjs`; the page served with its files missing for the first 9 seconds: the old one never recovered in 30 s, the new one was at the title within 22 s. Found because the live check after `c5d449f` ran during the switch; repeated twice afterwards without errors|
|P2|Open places were left with people to spare: about 80 of 110 at the bus terminus square (review 8, item 4)|`Traffic.gather`: footways without shops take more while places are free|One run each: 77 to 107 people around (-479,60), 84 to 97 around (-700,40). In the picture the gain is small and the middle of the squares is still empty: OPEN. A first try, preferring footways in sight, made no difference and was taken out|
|P1|Squares and wide pavings were bare ground (review 8, item 4)|`src/city/squares.ts`: planters with a tree, benches, stalls and bins on one lattice for the town, clear of carriageways, pavements, walking lines, walls, lawns and raised decks; drawn with the other kerbside fittings|`tests/squares.test.mjs` on the real map; pictures before and after at (-700,40) and close up. Still open: the strips next to the road there stay bare, and there are not enough people to fill the place|
|P1|Rua de Roma is far over the phone budget: about 1.5 million triangles and 300 draws at phone size by the renderer's own count at (30,-6), target 800k and 200|OPEN. First step: a parked scooter's trim no longer casts its own shadow (`src/roma/parked.ts`)|104k triangles fewer at that spot, pictures alike. Confirmed by what is really submitted: 1,529k before, 1,425k after. Largest left as submitted: scooter trim 104k, van trim 53k, Hang Kei parts about 185k, tree crowns and trunks about 130k with shadows. The renderer already skips what is off screen or behind buildings (`src/render/draw-ranges.ts`); the WebGL fallback does not (2.2 million). Tried and dropped: culling the kit's parts again (6%, and it forces the bounds to be rebuilt on each turn), finest scooters only within 2.3 m (2%). Trimming single objects no longer pays. Frame rate on a real phone UNVERIFIED|
|P1|Punches had no force: whoever was hit in the head stood still (review 8, item 8)|`src/actors/figure-action.ts`: a fist rocks the whole upper body, the rear hand more; the recorded quick retreat, which ducks forward, is straightened after a head blow. `src/life/street-play.ts`: longer steps back|Drawn bones in the game: head behind hips 3-5 degrees before, about 11 degrees after a jab-side blow; frame strips old and new; `tests/recorded-fight.test.mjs` fails on the old code. Not compared with footage of other games|
|P2|A rival waiting their turn stood hidden behind the hero's back (review 8, item 8)|`beside` in `src/life/street-play.ts` steps them out to the side|Film only: still hidden for moments, no longer throughout. Bodies never stood closer than 0.93 m in 30 s of fighting|
|P2|A landed blow still showed the notice that the last one missed|`src/life/encounters.ts` clears it|`tests/recorded-fight.test.mjs`, fails on the old code|
|P1|From StarWorld the whole walk was seen from knee height, looking up: the start picture's angle (-0.30) stayed until the player dragged the view|`src/render/walk-level.ts`: once the walk begins the lens rises behind the hero, unless the player has set a view|In the game: 0.41 m above the feet after 9 s of walking before, 1.93 m after 1.5 s now; `tests/wall-view.test.mjs`|
|P1|With their back to a wall the hero was seen from straight overhead (review 8, item 9)|`src/render/chase.ts`: closer, chest-up framing, sliding along the wall|32 headings at four walls: 7 looked down more than 45 degrees before, none now; pictures old and new; `tests/wall-view.test.mjs` runs the old camera too and shows it failing. The lens moves up to 0.57 m in one frame in a fast turn (0.35 before). Leaving a parked car and tree trunks NOT yet done|
|P2|The planter bushes at the StarWorld forecourt are bare polyhedra close up|OPEN|Seen in a walking picture|
|P1|After getting out beside a parked car the lens stayed up over the roof, looking 48 degrees down, until the hero moved (review 8, item 9)|`src/render/chase.ts`: standing still it now looks for the gap beside the car|Four parked cars in the game: resting view -48, -48, -15, -15 degrees before; -19, -15, -15, -15 after; `tests/wall-view.test.mjs` fails without the fix. At one bay the exit still cuts 3.8 m in a single frame. OPEN|
|P2|Hedges and planter shrubs were bare polyhedra on a green box|`src/city/bush.ts`: sprays of leaves with the street trees' own sheet; the row above marked OPEN is closed by this|Pictures old and new; 1-9k triangles fewer in four places, two draws more; `tests/bush.test.mjs`|
|P1|The robber gave himself up to a player who only followed from afar (review 8, item 5)|`src/life/getaway.ts`: in the story he tires and slows, and stops only with somebody within 30 m|`tests/mission.test.mjs` fails without it (old: stopped after 151 s at 70 m). Two bot missions passed. One bot chase was over 17 s after getting in: too short, OPEN|
|P1|Police who had lost sight of the player still searched, and sent new cars, by the player's real position (review 8, item 6)|`src/life/police.ts`: search and new cars go by the last known place and heading; `src/ui/mission.ts` shows how much longer to stay hidden|New test fails on the old code. Hiding at four spots in the game: old 3 of 4 got away, new 4 of 4; three were alike, so the gain in difficulty is not proven|
|P1|The car chase was over within 12 to 89 s without the robber being touched: he set off the wrong way between railings, met traffic and gave up|`src/life/getaway.ts`: he starts on a street that is wide and straight at first and away from the player, and keeps his nerve longer|Shadowed at a distance: 12, 12, 68, 81, 89 s before; 113, 116, 120 s after, over most of the route. Driving bot: lost him once, caught him in about 27 s on the retry; mission 4:43 instead of 3:08. New test in `tests/mission.test.mjs` fails without it. Ten minutes not reached. OPEN|
|P2|The bot's own car stood jammed at (-533,27) for 40 s during the chase|None needed: the bot had cut the corner on to the bus platform and wedged itself between a bollard and the shelter's posts|`hunt3` replay and the solids listed at that spot|
|P1|The mission was far shorter than ten minutes (bot: 3:08, then 4:43)|`src/life/mission.ts`, `src/life/story.ts`: after the police the player changes cars, drives back to the hotel, protects 阿澄 from three men, takes the ticket and races from there to the pier (170 s)|Bot from the swap on: 5 s, 43 s, 17 s, 2 s; last drive about 60 s. A full unbroken bot run to the new ending has NOT been seen: the longest was still at the swap after 9:31 with three arrests. New test in `tests/mission.test.mjs`. OPEN|
|P1|After an arrest the escape began again boxed in by the queue that had ended the last one: five arrests in a row at one place|`src/life/berth.ts` `calmest`, `src/life/story.ts`: the retry starts from a quieter street close by. No traffic is removed|`tests/calmest.test.mjs`; later bot runs got away after 1 to 3 arrests. Still hard. OPEN|
|P2|No way was drawn on the map from some places, for example (-151,-126): the point asked from lay on a car park's dead end|`src/ui/way.ts`: asks again from other points along the car|No route before, 110 points after; `tests/way-again.test.mjs`|
|P1|With the ringleader's car gone, the car-swap stage had no second car and no marker|`src/life/story.ts` `standby`: another car is provided at a street corner|Bot started at the police escape: stood there for eight minutes before; after the fix it played on to the new ending without a failure in 4:26. No unit test: seen in the game only|
|P1|The story's escape said two stars but knocks on the way raised it to three, and a stopped car was seized just as fast on every retry|`src/life/story.ts`: two stars at most in that stage; `src/life/police.ts`: 35% longer to be seized in a car after each failure, twice at most|Bot from the escape on: before, got away at the first try or not at all in four; after, three runs got away after 1, 2 and 0 arrests. Small sample. New test in `tests/mission.test.mjs` fails without it|
|P1|Getting out where the driver's door has no room cut the view 3.8 m in one frame|`src/render/view-handover.ts`, `src/main.ts`: the picture glides over 0.6 s|Same four bays: largest one-frame move at (95,-3) 3.81 m before, 0.16 m after; the rest unchanged. `tests/view-handover.test.mjs`|
|P1|With the player's car at 0% (about 29 km/h) the robber could not be caught (review 9, item 1)|`src/life/getaway.ts`: he slows down once the pursuer's car is finished|New test in `tests/mission.test.mjs`: under 7 m/s against a limping car, over 9 otherwise. Not replayed in the game yet|
|P2|The get-out hint was printed over somebody speaking, and the pier clock was small (review 9, item 10)|`src/ui/mission.css`|Style change only; not yet seen in a picture. OPEN|
|P1|People were shared out over every footway nearby, mostly behind houses, so streets looked empty (review 9: crowd 40%)|`src/life/traffic.ts`, `src/life/street-life.ts`: footways in view are peopled first, afresh on arrival; same 56 people on a phone|Six places, one reading each: on screen within 25 m 14 -> 30, within 40 m 35 -> 58. Uneven: most of the gain is at two places. New test gives 11 in view on the old code|
|P1|Black glass along the pink office block at the Alameda, and a blank white hoarding in Rua Cidade de Braga (review 9, item 9)|`src/city/rooms.ts` (rooms in real depth behind clear glass), `src/roma/kuong-fai.ts`, `src/roma/nape-offices-wraps.ts` (four original pictures)|Seen in pictures at both places by day; night not looked at. `tests/rooms.test.mjs`|
|P1|Black or boarded ground floors along the MGM, Praceta 24 de Junho and Avenida 24 de Junho (review 9, item 9)|`src/roma/frontages.ts` `openUp`, `src/roma/west-mgm.ts`, `src/city/rooms.ts`: wide street-level panes open into lit rooms, dark glass again beyond 150 m|Pictures by day and night; 1,000 to 8,000 triangles in range. Eight kinds of room, so they do repeat. `tests/rooms.test.mjs`|
|P1|Cars and motorbikes drove into the boss fight (review 9, item 2)|`src/life/traffic.ts` `holdOff`, `src/life/street-play.ts`: drivers pull up short while a fight is on, go on afterwards|Simulated street only: none enter in 87 s, traffic flows again after. In the game itself NOT shown: the scripted fights hardly started. OPEN until seen in the mission|
|P2|Road repairs looked like black holes|`src/render/road-wear.ts`: paler|Picture at Praceta 24 de Junho|
|P1|Escaping the police had no pressure: cars trailed 100 m and more behind (review 9, item 4)|`src/life/police.ts`, `patrol.ts`: a unit over 90 m behind for 7 s hands over to a closer one, out of view; twice as slow after each failure|Bot: middle distance 77 and 79 m before; 27, 40, 78, 68, 82, 51 m after. Large spread, so a modest gain. Escaped first time in 4 of 6|
|P1|A car stopped dead at bollards, railings, signs and bins (review 9, item 6)|`src/life/knock-over.ts`, `src/city/street-things.ts`, `street-placement.ts`: they fly off and the car loses 5 to 12%|Same crash at (109,247): 45 to 0 km/h before, 50 to 42 after. `tests/knock-over.test.mjs`|
|P2|Traffic lights on the driven routes have no solid at all: a car drives through|-|OPEN|
|P1|The side streets of the block opposite the StarWorld were a long wall of dark glass and shutters|`src/roma/hang-kei-retail.ts` `sideShop`: 27 small shops with real rooms, doors, steps, signs and blinds, 18 invented names, never the same twice in a row|Pictures from four sides; `tests/rooms.test.mjs`. Every fourth bay is still a shutter; the shops have no goods outside yet|
|P1|"Protect 阿澄" was only a caption: all three rivals went for the player (review 9, item 8)|`src/life/snatch.ts`, `story.ts`, `mission.ts`: the nearest rival drags 阿澄 off by the arm; one blow makes him let go; 22 m away the stage is lost|Played: watching from the side it is lost after about 27 s, a punch frees her. `tests/snatch.test.mjs`|
|P2|Dragging a driver out of a car went unpunished (review 9, item 7)|`police.ts` offence `jack`: one star at once|`tests/police-box.test.mjs`. The test for police handing over to a nearer car, missing from the last release, was added too|
|P2|Shop signs lay flat on the wall|`hang-kei-retail.ts`: signs over the pavement, crates, clothes rails and menu boards outside the small shops|Pictures. Only this block so far|
|P1|The street beside the StarWorld ran up to two metres into the hotel wall: traffic drove through it and the car that drives itself was stuck there for good|`src/world/hotel-street.ts`: eleven map nodes moved north by up to 2.35 m, lanes drawn through the hotel closed to cars|Found by letting the game drive itself back to the hotel. Before and after pictures; `tests/hotel-street.test.mjs`. 38 more pairs of road and building in the core district overlap: OPEN|
|P1|All over the core district the carriageway, whose width is only an estimate, ran into the houses beside it: walls stood on asphalt and those houses had no shops|`tools/ease-streets.mjs` works out how far each street has to give way, `src/world/ease.ts` moves 92 nodes (3.2 m at most) with crossings, lights, footways and marked bays|Edge of the carriageway inside a wall: 738 m before, 92 m after. Rua de Berlim went from bare walls to shops on its own, since shops need a pavement. `tests/ease.test.mjs`. Rua de Nagasaki still has 17 m without room; Avenida da Amizade, named in hand-made parts, was left as it was; outside the core district nothing is moved yet|
|P2|A chemist, a grocer, an appliance shop and a hairdresser showed the inside of a clinic, a café, a bank and a gallery|Four interiors of their own in the free row of the same sheet, so no more texture memory|`tests/rooms.test.mjs` (fails when the new row is missing); pictures on 羅馬街 and 布魯塞爾街|
|P1|After one block (Q or the block button) the automatic walk and drive to a marker stopped at once, every time, until the page lost focus: the press was never used up and was read as the player taking over|Presses left over are cleared when a walk or drive is asked for (`clearTakeover` in `src/ui/input.ts`, `sendTo` in `src/main.ts`)|Same script on both builds, on foot and in a car: old build stops in 5 of 7 cases (all those after a block), new build in none. `tests/errand-takeover.test.mjs`. Found because the mission bot stood still at the ticket stage after the fight|
|P1|The automatic walk could not leave the railed ramp at (−218, −62): the only way out lies 27 m behind, a detour looks 13 m, so the hero paced at the rail for 22 s, three times over|`WayOut` in `src/sim/autopilot.ts` looks up to 42 m, a little in each tick, once something fixed has held him for 6 s|Same spot, same target: never arrived before, 46 s after; longest frame 40 ms. `tests/autopilot.test.mjs` fails on the old code|
|OPEN|Few moving cars on the street the player looks along: 1.5 of 18 on average over five places|Two ways of choosing drivers by where they go were tried and dropped: 1.38 and 1.52 in view against 1.48, no gain|`flow.mjs`, 20 samples at each place. Next idea: more cars on wide streets only where the frame budget allows|
|P1|Backed right up to a wall the driving camera looked over the car: a strip of roof along the bottom of the picture (review 10, first defect)|Over its own boot the eye rises .75 m and looks 35° down instead of 20°|`tests/pursuit-camera.test.mjs` fails on the old code; pictures of both builds with an unseen wall behind the same car. The police jam itself was not staged again|
|P2|The west end of the school at the mouth of 羅馬街 looked like a sheet of orange paper|Movement joints, tile fields of different tone and faint rain marks; shape and windows unchanged|Pictures from the crossing. Joint positions are invented, not surveyed|
|P1|Between blows everybody in a fight stood with the lead arm held straight out, which review 10 read as a punch frozen for 0.7 s|The recorded guard, steps and retreat carry the lead hand 47 to 57 cm ahead of the head. The arms now start from the hook's set-off, fists by the jaw, and keep the bounce of the guard|`tests/recorded-fight.test.mjs`, old code: hand 0.56 m ahead|
|OPEN|The hero's back can hide the opponent in a fight|Tried a wider fight view (58 degrees off the line instead of 38): the hero hides less, but in 3 of 12 frames a third man stands in front of the lens. No gain, not kept|same fight photographed with both angles|
|P1|Streets such as 馬濟時總督大馬路 and 栢林街 had pavements and shops but nobody on them|Walking routes were only tried on one line 1.91 m from the kerb. Houses stand at an angle, so the line met a wall and the whole block was dropped. A blocked block now looks for the straight line, at a slight angle, that stays open longest. People in the 70 m ahead: 栢林街 7 to 19, two streets from 0 to 2 and 4; no change in the time to build the routes|`tests/street-crowd.test.mjs`, old code: 0 m walked|
|P1|Streets still looked empty: 56 people and 18 cars in the whole neighbourhood on a phone|84 people and 26 cars (150 and 32 on a computer). Ten places: people in the 70 m ahead 129 to 165, cars in the 90 m ahead 12 to 22. Simulation and posing 0.47 ms a frame before and after on the Mac, about 11 more draws; a real iPhone is not measured. With the player on the pavement 82 to 91% of cars are moving and none stands over 26 s|`folk2`, `cost` and `jam` probes, build of this release|
|OPEN|A player who stands in the middle of a road stops the whole queue behind them for as long as they stay|Old and new counts alike: 13 of 26 cars standing over a minute at 宋玉生廣場|`jam2` probe|
|P1|A sprint looked like the jog: review 10 could not tell them apart|The recorded fast run is upright. At a sprint the chest now drives forward about 17 degrees more, head up|`tests/stride-pace.test.mjs`, old code: 1.72 to 1.87 rad only|
|CLOSED|Review 10: camera inside a shop at (−598, −330) with nobody in the picture|That point lies inside a solid building and cannot be walked to; the picture came from placing the hero there. The same happens at (−117, 8.9), where walking stops at 8.46|`inb` probe, `passable` false|
|P2|Angular scraps of grass at the crossing by (−459, 232)|OPEN. The lawn of the median is cut up by the pavement strips and the crossing path|plan drawn from the map data|
|P1|Upper floors of the baked street fronts were flat grey panes on spotless walls (review 10: upper façades 58, large blank walls)|Every pane now shows whole windows, about two metres each: frame, reflected sky and roofs, curtains, blinds, ceiling lights, and about two in five lit at night. Stone has rain marks and patches of different age over 24 by 13 m instead of a clean tile of 6 by 3 m. No triangles or draws added; two sheets of 512 and one of 1024 pixels, about 60 ms more on the Mac while loading|`tests/frontage-glass.test.mjs`; same places by day and at 20:00|
|P2|Closed shops were one clean roller stretched up to 9 m wide, with the to-let paper stretched along with it|A roller to about three metres with a guide rail between, alternate ones turned round; rain runs, hand marks, scrapes and rust at the foot; one to four papers of their own size, not quite level, different from shop to shop|`tests/street-shops.test.mjs`; six shops before and after|
|P1|Daylight was flat: shade in the street as bright as the open sky and blue-grey, so shops did not look lit and houses looked set down on the ground (review 11: light 50)|In the finished game day shade is 38% darker and warm, the sun 25% stronger, reflections 36% lower; night unchanged. A dark band lies on the pavement round every building (one draw, about 1.5 m), which the phone had nothing for|`tests/wall-shade.test.mjs`; nine streets at 16:00 and 11:00, 18:20, 20:30 and rain; frame time unchanged|
|P1|Streets looked empty round the player (review 11: crowd 38) though 60 to 84 people existed|Three causes: on arrival sight was taken from where the lens had been and remembered, so every pavement counted as hidden; far pavements were filled before near ones; and the arrival was missed when the new streets loaded first. Sight now starts from the player until the lens catches up and is renewed every two seconds; visible stretches within 30 m fill first|Nine places, people within 10 m 2.8 to 7.4 and within 25 m 14.8 to 34.4, same total and frame time; `tests/street-crowd.test.mjs` (old code: 0 of 60 within 30 m)|
|P1|Walls between shops were the same white tile or grey stain everywhere (review 11, defect 4)|Eight painted designs at true size (caged window, water meters, glazed staff door, stencilled no-parking wall, stair gate, torn bills, kitchen extract, electricity box), some with modelled parts; left and right of a shop draw from different halves so neighbours never match|`tests/street-shops.test.mjs`; six places|
|P1|Giant blank walls closed several views, such as the end of 馬濟時總督大馬路 (review 11, defect 2)|145 bare walls found offline, about 9,000 empty cells: stacks of kitchen and bathroom windows, stair lights, sills, soil pipes and condensers, lit at night. Two draws, culled by range|`tools/frontage/gables.mjs`, `tests/gable-walls.test.mjs`; frame time unchanged|
|P1|A hard stop or turn about had no weight: the stride faded into standing within a few frames|Slowing down now sinks the hips up to 17 cm and holds them back while both feet stay planted, the chest carries on forward, and the legs come up again like a spring. Player only|`src/actors/brace.ts`, `tests/brace.test.mjs`; the same six moves frame by frame before and after|
|P2|The water meter wall came back in five of six close views (review 12, defect 4)|Sixteen designs instead of eight (earth god's shrine, couplet door, letterboxes, fire inlet, glass bricks and others) and an even spread|`tests/street-shops.test.mjs`|
|OPEN|Independent review 12, given no hint of what had changed: 59/100 (±6) against the Hong Kong game, from 55. Crowd 38 to 50, light 50 to 57, blank walls 45 to 52. Target 80 not met|Next: orange wall at the corner of 羅馬街, vehicles' black seams, trees, dead ground floors|review pictures kept locally|
|P1|The school's end wall at the corner of 羅馬街 looked unfinished: hard dark blocks for rain marks (review 12, worst defect)|Fine fading threads of rain, faint tile batches, a banner and three notice boards on one painted sheet|`src/roma/school-wall.ts`, `tests/school-depth.test.mjs`; same view before and after|
|P1|羅馬街's asphalt was a third as bright as every street it meets, near black in the shade|Both road builders share one tone|`tests/road-tone.test.mjs`|
|P1|Tall vans' tail lamps looked like jagged stickers (review 12, defect 6)|One smooth lens with the indicator and reversing lamp set flush; dark seals on every parked car about a third thinner|`tests/van-lamp.test.mjs` (fails on the old shape)|
|P2|Stone crossings on 羅馬街 were blue in the shade, like a tarpaulin|Neutral grey|`tests/road-tone.test.mjs` (fails on the old tone)|
|P2|Street trees were flat umbrellas of one large leaf, black below (review 12, defect 7)|Rounder heads, more difference in height and width, a finer sheet of old and new leaves, light through the leaves by day. The modelled trees on 羅馬街 are unchanged|`tests/tree-crowns.test.mjs`|
|P1|Dead ground floors: the arcade on 宋玉生廣場 had blank fascias over black glass (review 12, defect 10)|Fifteen different named units, lit rooms behind fourteen windows, a used floor above; one extra draw. The rooms are painted, not modelled|`src/roma/arcade-shops.ts`, `tests/arcade-shops.test.mjs`|
|P1|The long wall on 栢林街 met the pavement with nothing on it|Doors, shutters, louvres, barred windows and meters, only where the generator finds the foot of the wall clear (9 walls, 145 stretches)|`tools/frontage/gables.mjs`, `tests/gable-walls.test.mjs`|
|P2|On walls wider than 30 columns the far windows were placed from the wrong mask bits|Long walls are cut into stretches that fit the mask|`tests/gable-walls.test.mjs`|
|P2|Wall designs between shops repeated within 25 m as often as pure chance (16% of pairs)|Stepped pattern, 7.8% on the 334 real positions|`tests/street-shops.test.mjs`. Correction to review 12, defect 4: the picture script itself chose places showing one same design, so the repeats there were overstated|
|OPEN|Independent review 13: 64/100 (±5) against the Hong Kong game (55, 59, 64 over three reviews). Shop pictures were sampled evenly this time, so the step is not exactly comparable. Target 80 not met|Next: light and contact shade, tree crowns, cars, close crowd|review pictures kept locally|
|P1|Daylight was grey and 15 to 20% darker than the Hong Kong game (review 13, defect 1). Average picture colour measured: theirs 135/106/86, ours about 98/90/80|Warm shade in the print curve, less taken from the sky light, paler asphalt: now about 127/109/91 at four places. Rain turns the warmth off. An earlier test of ours demanded much darker shade; the measurement showed that idea was wrong, so its limits were changed|`src/render/finish.ts`, `src/render/sky.ts`, `tests/wall-shade.test.mjs`|
|P1|Parked cars looked drawn: black ink seams, ribbed lamps, chalky paint (reviews 12 and 13). Root cause of the chalk: a material without its own envMap ignores envMapIntensity, so every reflection strength set in this game did nothing|Paint and car glass now hold a painted street picture; door gaps take the paint's own colour; flat lamp lenses|`src/render/reflections.ts`, `tests/car-paint.test.mjs`|
|OPEN|The same root cause holds for the glass of about thirty buildings|To be tried building by building, with frame cost measured||
|P1|About twenty shops on the west half of Rua de Roma were bare panes of one colour behind their signs (review 13, "dead dark openings"), and two had no name|Painted lit rooms that match the name over the door, 14 kinds, no two the same side by side; the two bare bays are now 順風五金 and 朗日珠寶|`src/roma/west-panes.ts`, `src/roma/shop-rooms.ts`, `tests/west-rooms.test.mjs`|
|INFO|Giving the whole scene the street reflection instead of the plain sky was tried at four places|Hardly visible, windows only got darker: not kept||
|P1|The trees of Rua de Roma were dark heaps of hard shards with leaves a foot long (review 13)|Crown normals lean outwards so a crown is lit as one mass, leaves half as long at 92% of the cover, daylight through them. My first leaf sheet only looked finer: the new test measured the leaves as larger, so it was redrawn. About 70 ms more at load, frame time unchanged (p50 16.8 ms)|`src/roma/furnish-trees.ts`, `src/roma/furnish.ts`, `tests/tree-light.test.mjs`|
|P2|Goods in shops were patches of colour: flowers were dots, shoes were wedges, clothes one shape, prices red on red (review 13)|Flowers with petals, stems and pots on a stepped stand; trainers and leather shoes; dresses, coats and trousers on hangers; televisions with pictures; fridges with handles and prices|`src/city/shop-stock.ts`|
|P2|Lawns ended like paper laid on the pavement (review 13)|Low stone edging and a grass fringe wherever a lawn meets paving, none across roads|`src/render/lawn-edge.ts`, `tests/lawn-edge.test.mjs`|
|INFO|Review 14 (independent, blind to earlier scores and to what changed): 64 (58 to 70), the same as review 13. Road 73, shopfronts 68, signs 74, upper facades 66, walls 67, vehicles 58, trees 52, crowd 55, light 66|Warm light and stocked shops did not move the total. Route changed: crowd, cars, trees and blank towers next, no more shops. Next pictures at the benchmark's own 1920x1080||
|OPEN|Pedestrians fill the camera at the edge of the frame; six stand in a stiff row in 栢林街; two near-twins side by side|Review 14, defects 1 and 7||
|P1|A pedestrian at the lens filled a quarter of the picture (review 14, worst defect)|People and their phones thin out between 2 m and 1.15 m from the lens; shadows stay whole. My first version also thinned the hero with a wall behind (lens at 1.4 m), so the hero is marked solid. WebGPU only: the WebGL fallback does not have it|`src/actors/figures.ts`, `src/actors/street-lead.ts`, `tests/street-lens.test.mjs`|
|P1|Moving cars looked like cartoons: thick black gaps, chalky paint (reviews 13 and 14)|Gaps take the paint's own colour in shade and are about half as wide; paint and glass mirror the street like the parked cars. The body shape itself is unchanged and still simple|`src/actors/saloon.ts`, `src/actors/vehicle.ts`, `tests/street-lens.test.mjs`|
|P2|The electrical shop showed coloured gradients, the ticket shop triangles; street tree trunks were smooth (review 14)|Televisions with pictures and prices, washing machines, fridges; five drawn travel posters; garments on the tailor's rail; bark split into plates|`src/city/rooms.ts`, `src/city/street-trees.ts`|
|P1|Up to a third of the people walking in a street were standing still, blocked: 28.5% in 栢林街, 18.9% in 柏嘉街, 33.8% in 馬濟時總督大馬路 (12 s each, within 30 m). It looked like stiff rows (review 14)|Three causes. Footways drawn as a line gave no room to pass; both people stepped to the same side; people were blocked by somebody behind them or by their own friend. Each now keeps to their own hand. Same measurement after: 4.9%, 2.5%, 3.7%|`src/life/traffic.ts`, `tests/people-passing.test.mjs`|
|P2|Near-twins side by side (review 14)|An arrival takes a body nobody within 14 m has, where one is free. Same-body pairs within 6 m fell by more than half, not to zero, since people walk on and meet|`src/actors/cast.ts`, `tests/people-passing.test.mjs`|
|P1|About 220 m of the north side of 栢林街 was bare wall behind the big blocks, and a blank wall closed 馬濟時總督大馬路 (review 14, defects 3 and 5)|Four rows of invented low houses, 8.6 to 15.4 m high, with shops and a pavement of their own, on ground that was lawn. They are not on the map and carry their own ids. Frame time at the spot unchanged (p50 16.7 to 16.6 ms, 23 more draws). 世界貿易中心's red wall between them is still plain|`src/world/infill.ts`, `src/city/footprint.ts`, `tests/infill.test.mjs`|
|P2|Street trees were clumps of large leaves on smooth orange trunks, the lowest score of review 14 (52)|Leaves two thirds the size, lit partly as one mass; grey bark with plates a hand wide. Same draws and triangles. There are still only two tree shapes|`src/city/street-instances.ts`, `src/city/street-trees.ts`, `tests/street-tree-finish.test.mjs`|
|P1|Roads looked empty: about 30 cars were driving, but only 1 to 6 could be seen from eight spots|On arrival up to half the drivers start on the stretches the player can look along, and long roads take more than one. In view on arrival at four spots: 7, 3, 5, 0 before; 12, 12, 8, 3 after. No car stood longer than 14 s in 42 s at two spots (20 s before)|`src/life/traffic.ts`, `tests/street-traffic-view.test.mjs`|
|P1|Cars looked like toys: slab sides, black drawn seams, crude cabins. The weakest item in independent review 15 (52 of 100)|Every saloon, hatchback, people carrier, taxi, police and parked car now uses one modelled body (aiSim Archer, invented make, MPL-2.0) in three levels of detail, with thin gaps, real lamps, wheels and cabin, and both front doors opening. Traffic cars past 17 m use 10,500 triangles instead of 15,300. Frame time at Rua de Roma unchanged (16.7 to 16.6 ms, 294 to 298 draws). Parked vans still use the old body|`src/actors/sedan.ts`, `src/roma/sedan-drive.ts`, `tools/cars/sedan.py`, `tests/street-sedan.test.mjs`|
|P2|The side elevations of the two Rua de Roma blocks were empty dark shells|Ten invented tenants with their own goods and signs. A full sheet of names now leaves a sign blank; before, it stopped the game from starting|`src/roma/sightline-west.ts`, `src/roma/roma-west-ink.ts`, `tests/west-lettering-full.test.mjs`|
|P1|Street and park tree crowns were smooth domes with stretched leaf strips|Every bough now carries separate sprays of leaves round a dark heart, with ragged outlines. Park trees are lit through by day. Frame time unchanged (16.6 ms), 1,220k to 1,263k triangles at Rua de Roma. The trees of Rua de Roma itself keep their own older model|`src/city/leaf-sprays.ts`, `tests/street-leaf-sprays.test.mjs`|
|P2|Passers-by seemed to hover: one dark patch lay between their feet|A soft mark under each shoe, gone when the foot lifts|`src/actors/figures.ts`, `src/render/ground-light.ts`, `tests/street-soles.test.mjs`|
|P2|Doors of the new cars showed false dents in their reflections; street hydrants were loose blocks|Paint normals follow the large faces round each corner; hydrant redrawn|`tools/cars/sedan.py`, `src/city/street-things.ts`|
|P1|羅馬街同宋玉生廣場拱廊嘅櫥窗係一張平面畫，行過唔會變，仲有卡通店員|玻璃跟住視線計入面嘅房：後牆、兩邊、地磚、光管、櫃枱、陳列架同貼紙，十五行各有自己嘅牆；玻璃有街景倒影。每間舖仍然只係一塊面，唔支援嘅瀏覽器保留舊畫|tests/street-shop-depth.test.mjs；日、夜、後備路徑截圖；羅馬街 16.7 ms、297 draws，同之前一樣|
|P1|企喺街傾偈嘅人成日張開手或者舉高手，幾個人一齊做|換走示意手勢嗰段錄製，改用收手傾偈同等人嘅動作，聽嘅人唔再搶住講|tests/street-standing-arms.test.mjs（舊動作檔會失敗）|
|P2|草地近睇係平面圖|鏡頭 11 米內種草葉，已鋪磚嘅路唔會生草|tests/street-lawn-blades.test.mjs|
|P1|路口行人路係尖角，兩邊石壆喺角位疊住、斷開|兩條街嘅石壆喺角位收短，用短石鋪返 1 至 2.6 米半徑嘅彎，黃線、踏步高度同柏油一齊跟住轉|tests/street-round-corners.test.mjs；俯視前後對比|
|P2|路口中間見到橫街嘅路邊污漬同重疊輪痕，似貼紙|有另一條街經過嘅位唔畫路邊污漬，輪痕只跟較闊嗰條街|俯視前後對比（巴黎街、孫逸仙大馬路）|
|P2|孫逸仙大馬路北邊巴士線冇石壆，只有一條奶白色帶|貼住大街嘅輔助車道當成同一條街，補返外邊石壆同黃線|tests/street-round-corners.test.mjs|
|P2|車門反光一凹一凸，似撞過|烘焙時放平車身側面嘅反光方向，外形不變|public/assets/sedan.bin；羅馬街截圖|
|P3|新櫥窗右邊牆上嘅字左右反轉|兩邊牆各自由左至右讀|羅馬街截圖|
|P1|馬濟時總督大馬路同宋玉生廣場嘅石壆橫過羅馬街路口|羅馬街自己鋪柏油，石壆之前唔知有呢條街；而家按路口實際闊度開返|tests/street-roma-mouths.test.mjs（冇修正時唔合格）|
|P1|街邊貨 Van 係舊式方盒，上車係瞬間坐咗入去|自己用程式畫一款貨 Van（三級細緻度、真前門、後視鏡、鋼轆），泊車同行車共用，上落車有開門動作|tools/cars/van.py；tests/street-van.test.mjs；上落車連續截圖|
|P2|學校外牆橙得太鮮|改做曬過幾個夏天嘅陶磚色|羅馬街截圖|
|P2|燈柱腳銅圈穿崩、樹坑格柵陷入行人路、橫過馬路嘅補痕邊位糊晒|銅圈跟柱身闊度；燈柱、樹同格柵企返喺行人路面；補痕兩端同中段分開貼|柏嘉街、布魯塞爾街、孫逸仙大馬路截圖|
|P1|牆身、柱、招牌箱、捲閘似乾淨膠|`src/render/weathering.ts`：按世界位置加水漬、雨痕、牆腳污、表面粗糙變化，六類城市材質共用；純 WebGL 後備路徑不變|`tests/street-weather-goods.test.mjs`；同機位前後圖；羅馬街幀時間 p50 16.7 ms、297 次繪製，與改前相同|
|P1|舖頭貨品似平面插畫|`tools/blender/goods.py` 以程式砌出十六幅立體貨牆並打燈渲染，`src/city/goods-picture.ts` 換走手繪牆；圖未到或載入失敗時保留手繪牆|同上測試；栢林街花店、馬濟時總督大馬路書店前後圖|
|P1|`b1e6e97` 推咗源碼但網站未更新：封裝拒收 JPG，發佈程式吞咗錯誤|貨牆圖改 WebP（408 KB）；發佈程式一出錯即停；測試先核對每個公開素材合乎封裝規則|`tests/street-weather-goods.test.mjs` 放入 JPG 會失敗|
|P1|路人疊埋同一位置（同行朋友互不避讓、盡頭停步）|`src/life/shoulders.ts` 每步將重疊身體分開，只准踏有路面嘅位，打鬥中及站定嘅人不動|四個街口實測每眼重疊對數 7.6／9.0／9.5／10.2 → 2.4／0.25／2.0／0.25；`tests/street-shoulders.test.mjs`|
|P2|闊路面似一片淨色|`road-wear.ts` 加深車輪痕、整條行車線重鋪、兩邊雨渠；重疊車道不放雨渠|`tests/street-road-detail.test.mjs`；羅馬街 16.7 ms、297 次繪製不變|
|P2|花店賣顏色方塊及生果、客貨車倒後鏡似摺紙、樹池蓋翹起、草叢似倒轉錐|貨架及門前貨盤用立體貨牆局部；倒後鏡改圓殼；樹池蓋跟路面斜度；草叢加矮葉及泥面|同機位前後圖|
|P2|網站夾 7 GB、每次部署 9 至 10 分鐘|發佈時網站只留最近 12 個版本；舊版仍在 `gh-pages` 歷史可取回，文件無引用任何一個|下一次部署時間待量|
|P2|街上無人孭袋、無人排隊，同香港街景差距明顯|`src/actors/bags.ts` 自製背囊、斜孭袋、購物袋，三個批次供全街使用；`standing.ts` 舖頭牆邊 4 至 7 人人龍|`tests/street-bags-queue.test.mjs`；羅馬街 16.7 ms、298 次繪製，栢林街 237 → 246 次|
|P0|企喺司機門邊見到「上車」，撳落卻話「行近車門再試」：羅馬街 18 架泊車有 9 架上唔到，因為泊車位窄，遊戲要求車門可以全開|`StreetFleet.narrowDoor`：兩旁貼住時門開四成，側身入座；落腳位本身有人仍然拒絕|18 架全部上到，`tests/street-hatch-bays.test.mjs`|
|P2|泊車成排同一款轎車|`tools/cars/van.py hatch` 自製小型 SUV（三級細節、獨立車牌位、車身尺寸），取代拉高咗嘅轎車|同上；羅馬街 16.6 ms、298 次繪製、1258k 三角形，無增加|
|P1|羅馬街樹葉似爛紙片，同其他街唔同一套|`leafCrown`：沿用每棵樹原有枝位，換成全城共用葉簇；宋玉生廣場樹籬及花床同步處理|`tests/street-crowns-school.test.mjs`；羅馬街 16.6 ms、297 次繪製、1297k 三角形（+3%）|
|P2|學校側牆大幅淨面|`schoolFittings`：落水管、樓層線、百葉、燈、喉管，全部立體|同上；測試捉到面向相反並已修正|
|P3|轎車輪圈似白色風扇|改深灰金屬|截圖|
|P3|路面行人提示大字（香港版有「望左」）|未加：查唔到澳門官方樣式，唔作假|待資料|
|P1|所有企定嘅路人浮起 6–9 厘米（第 19 次評審發現）|`settleStance`：按鞋底真實位置拉返落地，誤差 1 厘米內|`tests/street-standing-ground.test.mjs`；逐個人連續量度|
|P1|畫面偏啡橙、陰影冇層次|對住香港版用數字校色：陰影藍色比例 0.70→0.81（對方 0.85），飽和度 0.37→0.29（對方 0.29）|16 個固定位截圖|
|P1|瀝青似平面啡膠|`rolled`：石仔顆粒、新舊色差、中性灰|同上；16.7 ms，繪製次數無增加|
|P2|皮膚同衫一樣反光，似膠公仔|`clothNodes`：分開粗糙度、加深衫摺、布邊柔光|截圖|
|P2|細 SUV 輪拱有紅色碎片（rel27 引入）|收窄只用於遠景版本|`tests/street-hatch-bays.test.mjs`|
|P1|車身似啞膠，冇倒影|`lacquer`：清漆層，清晰街景倒影加邊緣天光、車裙塵；行車同泊車都有|截圖；16.8 ms，繪製次數無增加|
|P2|羅馬街口四條路邊石伸出馬路成尖角（第 19 次評審）|路口開闊啲，對齊圓角起點，末端封口|`tests/street-hedge-kerb.test.mjs`|
|P2|分隔島樹籬似啫喱|`hedgeCoat`：真葉簇包住修剪外形|同上|
|P1|闊行人路乾淨到似樣板|`goodsOut`：舖頭按行業擺貨箱、手推車、立牌、平賣枱、摺枱膠凳、花桶；讓開門口同燈柱，計入碰撞|`tests/street-goods-out.test.mjs`；四條街 15 秒，路人貼身經過逾千次，穿過 0 次|
|P2|草地似綠地氈|`turf`：草梗、枯黃、露泥，按世界位置計，唔會重複|同上；截圖|
|P1|排隊嘅人企喺閂咗嘅舖前面|`queueDoor`：隊頭只喺開緊嘅食肆、餅店、茶莊、藥房、生果舖門口|`tests/street-queue-door.test.mjs`；前後截圖|
|P1|MGM 街角底層一片橙色，似紙筒|按相片重做：深棕銅板、橫縫、淺石柱、玻璃門、壁燈|`tools/frontage/nape.py`；前後截圖|
|P1|貼牆樹冠由側邊望似俾刀切|`forward`：生葉之前將葉團移前收薄|`tests/street-crown-back.test.mjs`，舊版失敗|
|P2|面同手太橙|`clothNodes`：皮膚減過量彩度，加輕微不均|前後截圖|
|P2|藥房貼餐牌、書店貼衫海報|招紙跟行業|同第一項測試|
|P2|草梗太光太疏|`tufts`：矮啲、密啲、暗啲|截圖；手機尺寸 p50 16.6 ms、p95 18.6 ms（Mac）|
|P1|貨車同小 SUV 似玩具：純紅方塊尾燈、直條保險槓、平尾板|尾燈包轉角、深紅燈殼加光條；保險槓跟車身彎；腰線、車牌凹位、反光片|前後截圖；`tests/street-van.test.mjs` 面數上限冇改|
|P1|輪拱旁邊穿窿、遠處起黑碎片|`van.py`：格線落正輪拱邊，三級模型都係|`tests/street-car-shells.test.mjs`，舊模型失敗|
|P2|騎士頭髮穿過頭盔，個個撞樣|短髮身形、頭盔啱頭形、六色頭盔、染衫|同上；截圖|
|P1|有樓宇嘅街冇行人：地圖標「禁止步行」（只指行車路面）嘅街，連行人路都冇人|`traffic.ts` `lined`/`beside`；闊行人路加貼舖面路線 `frontWalk`|馬德里街 29 人變 148 人；`tests/street-wide-walks.test.mjs`，舊碼失敗|
|P1|闊行人路空無一物|`wide-walks.ts`：花槽、長椅、樹籬、井蓋、污漬；兩邊通道留空|同上；過萬次近距離經過零穿過；馬德里街多約 20 萬三角面，桌面模擬手機尺寸幀時間冇變|
|P2|教業中學冼星海大馬路外牆大片空白|`school-foot.ts`：壁畫、射燈、水喉、雨漬。壁畫係虛構內容，唔係實景還原|`tests/school-foot.test.mjs`|
|P2|鏡頭貼近時騎士身體淡出但頭盔唔淡|頭盔用同一遮罩|前後截圖|
|P1|闊路口得一大片乾淨瀝青；獨立評審 21 列為扣分第一位|`jointMarks`：路口加轉彎胎痕、補丁、井蓋、裂紋，避開斑馬線、箭咀同巴士站字；只鋪平地路口|`tests/street-junction-wear.test.mjs`；城市日大馬路、波爾圖街實機畫面|
|P1|客貨車同細 SUV 門縫、油箱蓋、腰線斷斷續續，車頂架分段浮起|幼線改用車身同一套網格；車頂架一條過貼住車頂|同上測試；舊車模型喺 0.48 米高就失敗|
|P2|站立路人仰頭 17 至 20 度，兩個人傾偈面貼面|`levelHeads` 逐格將頭校返水平，保留六成點頭；企位由 0.84 米拉開到 1.1 米|同上測試；布魯塞爾街畫面|
|P2|宋玉生廣場光輝商業中心地舖牆閃網點；世貿中心粉紅石太鮮；星際前地紅磚太鮮、植物似膠|房間側牆離柱 1.5 厘米；`dusty` 減四成彩度但保留光度；磚色調舊；改用帶狀葉植物|同上測試；前後畫面|
|P1|路人成日撞樣撞衫，西裝太多；獨立評審 22 列為第一、二位|換色由 6 款加到 24 款（WebGPU），上衣加橫間、格仔、幼間、碎花；高矮差約一成、肥瘦各異；阿伯件褸可換色；西裝減到一成以下。WebGL 後備版只有原本 6 款色|`tests/street-crowd-looks.test.mjs`；布魯塞爾街、馬德里街畫面；每格時間前後一樣|
|P2|車窗似黑板，冇反光|`glaze`：車窗反射街景，側望較強，淺上深下|羅馬街泊車近鏡|
|P2|大草坪太空，同行人路之間似刀切|`lawnBeds`：草邊矮花槽同帶狀葉植物，避開小徑，留通道|同上測試；栢林街畫面|
|P1|樹葉太大似膠花、樹冠一嚿嚿、有光滑綠色圓頂；光線偏冷、紅色過鮮；獨立評審 23 光線 74、樹 76|葉片縮細加密、枝叢間加暗縫、樹冠芯改為有葉紋的暗色；陰影調暖、紅色收斂、環境遮蔽半徑加大。三角形數不變|`tests/street-leaf-sprays.test.mjs`；柏嘉街、羅馬街、城市日大馬路畫面|
|P2|草同草坪石壆生咗喺路口瀝青及行人路圓角上|`laidOver`：直接查實際畫出的路面三角形，不再靠路闊估算；每區約 5 至 9 毫秒|`tests/street-crowd-looks.test.mjs`；城市日大馬路前後畫面|
|P1|幾百米外嘅大廈窗同牆疊埋，斜角一大片窗唔見|反向深度（WebGPU）：鏡頭近平面不變，遠處仍分到窗同牆；載入及每幀時間同前版一樣；純 WebGL 後備路徑不變|`tests/street-crowd-looks.test.mjs`；星際酒店前後畫面；WebKit 手機尺寸、夜雨畫面|
|P2|企喺石壆邊時影子落咗喺下面馬路|`underfoot`：影子跟鞋底高度；跳起時仍落地面|`tests/street-crowd-looks.test.mjs`；布魯塞爾街畫面|
|P2|頭髮邊緣有灰斑；手袋帶浮起；男裝連帽衫印圓點；四角過暗|絨光只加喺布料；帶貼身；圓點只限女裝；暗角減半|獨立評審 24 放大圖及修正後畫面|
|P1|成街同一款流線車，似概念車多過澳門街車；獨立評審 25 車 73 分|自繪三廂房車（`tools/cars/van.py saloon`，冇用外來模型），用於街車、泊車同的士；舊款改做少量「電動車」，街上共五種車身。漆面加輪軌塵、減反光|`tests/street-saloon.test.mjs`（3 項）；羅馬街泊車、孫逸仙大馬路車龍畫面|
|P1|樹冠似一朵朵花，太光太密；評審 25 樹 70 分|光暗改為跟樹枝隨機分佈，顏色收暗，葉簇疏落，枝梢下垂|`tests/street-leaf-sprays.test.mjs`；四個街景畫面|
|P1|獨立評審 26：總分 78，車近睇似玩具（60 分）：窗框單薄、門縫似畫線、輪拱大|三廂車加黑色窗柱、腰線、同色倒後鏡及門柄、落低裙腳、收細輪拱、圓燈杯|`tests/street-saloon.test.mjs`；羅馬街、柏嘉街近景|
|P1|途人步伐同步、擺手一樣（起步相位只有 8 個）|每人有自己嘅起步相位、擺手幅度、胸背及低頭角度；約七分一人邊行邊聽或撳電話（真人錄製動作）|`tests/street-walkers.test.mjs`（3 項）；布魯塞爾街連續畫面|
|P2|獨立評審 26、27：同款同色衫嘅途人並排行（布魯塞爾街、馬德里街）|途人著衫前先睇 20 米內其他人，上衣顏色太近就換一款；冇撞色就保留自己本身嗰款|`tests/street-crowd-looks.test.mjs`；布魯塞爾街畫面|
|P2|評審 26：馬濟時總督大馬路街燈插穿書店簷篷|簷篷覆蓋嘅路邊唔再放燈|`tests/book-shop-lamps.test.mjs`（無修正時失敗）|
|P0|Owner iPhone 實玩：搶車後似幻燈片，十幾幀|被搶司機逃跑時每步試 24 個方向，每次都用全澳海岸線多邊形查地面。多邊形查詢改用分帶索引（答案逐點相同），逃跑改為每秒望路十次；遠處途人隔幀更新|手機解像度加 CPU 減速四倍：搶車後 4.8→34 幀，每幀邏輯 173→3.6 毫秒。`tests/shoreline-lookup.test.mjs`、`tests/street-walkers.test.mjs`。真 iPhone 未核實|
|P0|Owner：搖桿要好似手遊浮動，左下大範圍都用得|手指落喺左下任何空位，搖桿中心就喺嗰度，拉遠會跟手；右邊照舊轉視角|`tests/drive-assist.test.mjs`；手機尺寸真觸控事件實測|
|P0|Owner：揸車一係唔靈敏一係過敏，直線都行唔到|搖桿推幾多就轉幾急（以前推三成已到極限）；推盡唔會自動甩尾；鬆手或輕推會沿路扶直；橫推唔會誤煞車兼保持油門；高速推盡會先收油輕煞。`?assist=0` 可關|同一段震手輸入：舊制五秒後撞牆（損傷 0.42），新制直行 400 米零損傷|
|P1|Owner：打低嘅人五秒就起身，當冇事發生；撞飛嘅車好快走返|打低、撞低嘅人瞓足一分鐘先慢慢起身，之後避開玩家；重撞嘅車留低一分鐘|`tests/recorded-fight.test.mjs`、`tests/crash-recoil.test.mjs`|
|P1|評審 27：房車車頭兩級錯位、霧燈似白方塊、車頭係平板|車頭由中間向兩角收彎；燈組連成一件，深色燈室、圓燈、日行燈；同色輪拱|羅馬街、柏嘉街近景；`tests/street-saloon.test.mjs`|
|P1|Owner：警笛似救護車|原本錄音係兩個音輪流；改為程式合成嘅電子警笛（長嘯加急鳴，620–1480 Hz 滑音），遠處聲音較悶|`tests/street-pursuit.test.mjs`；未經人耳覆核|
|P1|Owner：畀人追冇感覺，唔知警察知唔知、喺邊|警徽、星星連文字（有人報警／追緊你／搵緊你）；畫面邊紅、黃、藍閃；加星有彈出動作|三種狀態嘅手機尺寸截圖|
|P1|Owner：小地圖唔清楚，睇唔到警察方向|地圖跟鏡頭轉，向上就係前面；手機上大三成；警車有車形、方向同視野；圖外警車喺圓邊出箭嘴；失蹤後畫出搜索範圍；任務標記唔再壓住地圖|`tests/street-pursuit.test.mjs`|
|P1|Owner：西灣大橋引道冇護欄，似浮空路|路邊程式跳過所有有斜度嘅路段；全城約 33 公里高架路冇欄、冇橋底、冇橋墩。新增通用橋身（護欄、橋邊、橋底、斜路側牆、橋墩、實體碰撞），跨海大橋引道補欄；樹同燈柱唔再穿過橋面|全城掃描及 `tests/street-viaducts.test.mjs`；西灣、海港前地、奧林匹克、友誼圓形地截圖；車撞欄停低|
|P0|手機流暢度|人物骨架（約二千個節點）唔再每格畀繪圖程式掃描；警笛聲波改查表（搶車後會頓約 0.16 秒，rel42 引入）；的士車頂只量一次。加 `?fps=1` 真機讀數|CPU 降至四分之一：企定 21.8→30.4、跑 20→23.8、搶車 16.9→21.4、揸車 23.3→28.6 fps；`tests/street-quiet-bones.test.mjs`；真機未量|
|P1|Owner：出拳、踢腿、跌低生硬，似未做後期|錄影動作原本等速播放。而家每招先蓄力、加速、命中停兩格、即刻收；膊頭同腰跟住出拳方向轉。對方喺掂到嗰一格就有反應（之前跌低嗰下會企定約 0.12 秒先郁）。跌低時頭胸先甩後、膝頭散、落地彈一下，再放鬆成仰瞓或側瞓，唔再舉住隻手瞓一分鐘|逐格側面截圖；`tests/street-blow-weight.test.mjs`（舊動作 3 項有 2 項唔合格）。未同 Sleeping Dogs 原速錄影對比，未有獨立評審|
|P1|馬路撞入建築物（輕軌站、巴士站上蓋、關口大堂擋住條路）|地圖資料冇寫離地高度。載入時搵出有公眾馬路穿過嘅車站、上蓋、大堂，共 48 座，升高 5.3 米再加柱，柱唔落馬路；路面可以直行直駛|`tests/street-raised-halls.test.mjs`；12 個位置前後截圖。未處理：氹仔客運碼頭、外港客運碼頭、私家車場入口等服務路|
|P1|東城中大馬路及友誼大橋頭平鋪喺海面、冇欄|貼海面嘅橋段補護欄同橋邊|`tests/street-viaducts.test.mjs`；截圖|
|P2|路邊石後面有條黑坑（行人路交界）|磚面鋪到貼住隔籬嗰幅為止|馬濟時總督大馬路前後截圖|
|P0|手機流暢度：每格重傳約 2 MB 冇變過嘅街邊設施資料去圖像晶片|六類模型標咗「動態」，three.js 會無視版本每格重傳。改返有變先傳，並只傳用到嘅部分；跑步時唔再反覆重排整批泊車標記及大廈窗框|跑步每格上傳 2,080 KB → 約 90 KB（量度 `writeBuffer`）；重排每 6 秒 155 → 35 毫秒；`tests/street-upload-once.test.mjs`。模擬慢手機繪圖處理約快 15%，量度噪音大，真機未量|
|P0|邊行邊頓、搶車停頓：每個招牌、每架車、每個途人入鏡都重新整一次繪圖程式|同一款表面、車漆、衫料各自造一份算式，引擎當成新程式；最後一個使用者離開畫面又即刻丟掉。改成同款共用一份，整過就留住|同一段遊玩整程式 75 次 → 21 次；返去行過嘅街重整管線 5–6 條 → 0 條；模擬慢四倍處理器，搶車 27 → 37 格／秒、最長停頓 168 → 93 毫秒（單次量度，真機未量）；`tests/street-keep-shaders.test.mjs`|
|P1|原地跳似條棍升降、落地無卸力；跑跳雙手遮面、落地後仰再彈返直|動作捕捉本身無擺手。加後擺、帶起、落地屈膝卸力；跑跳放低雙手、前後腳跨開、落地直接接返跑步；踏落路邊石唔會誤當大跳|側面逐格前後對比；`tests/street-jump-body.test.mjs`（舊版四項全不過）|
|P2|側閃時一隻手伸直指住對方|閃避全程雙拳收近頭部|同上；手離頭最遠 0.74 米 → 0.48 米內|
|P0|車流轉角時頓一頓：同一款車離開後再出現，車身模型由頭砌過|最多留低 16 款無人用嘅車身；遠處只砌簡化版，行近先砌細緻版；每格最多砌一架新車|同一條 36 秒路線砌車總時間 94 → 23 毫秒（電腦），返到去過嘅街近乎零；`tests/street-car-stock.test.mjs`；搶車及駕駛實玩截圖正常。真機未量|
|P1|跑緊即刻掉頭、急停、起跑時隻腳喺地面滑，掉頭似浮空轉身|三個動作改用真人錄影（ACCAD），畫面按身體實際行咗幾遠揀格，鞋着地就釘住；煞停時重心落低後仰，發力時前傾|着地鞋滑行：掉頭減過半、急停及起跑減四成以上；衝刺掉頭逐格側面錄影；`tests/street-shift-body.test.mjs`。獨立動作評審 53%（47–59），改動後未重評|
|P2|甩咗警察之後畫面冇講，唔知安全未|綠色提示「甩咗警察，安全喇」約三秒半；報警同收隊各有一段警察電台聲|遊戲內實測提示出現及消失；`tests/mission.test.mjs`；聲音未經人耳試聽|
|P1|打鬥時對手隻腳插入行人路；踩住路邊石一隻腳浮空；上落路邊石全身跳一級|每隻鞋各自搵腳下高度，低嗰邊臀部落低、高嗰邊屈膝；身體跟住慢慢上落|打鬥逐格前後對比（腳由插入變踩實）；`tests/street-foot-ground.test.mjs`|
|P1|被打暈似塊板咁成個人向後倒|先軟膝（一先一後）、腰屈、坐低、背脊着地、頭最後；鞋留喺原位|逐格側面錄影；臀部落地前膝角 96° → 70°；`tests/street-blow-weight.test.mjs`|
|P1|連環出拳每拳之間呆等半秒；踢腳伸直停喺空中|拳打中後收到一半就可以接另一邊膊頭，直拳、交叉拳、勾肚一氣呵成；踢中即刻屈膝收腳|打中間隔 30 格 → 24 格（模擬）；逐格錄影；`tests/recorded-fight.test.mjs`。難度影響未經真人核實|
|P1|太陽影每格將成條街唔郁嘅樓、樹、街具重畫一次（約 55 萬三角形）|唔郁嘅影存一份底圖，每格抄返出嚟，只加畫人同車；有嘢換咗或者行開 4 米先重畫底圖；`src/render/still-shade.ts`|影嗰步三角形：企 552k → 74k，行 586k → 275k；桌面減速四倍、同一局輪流開關，處理器時間中位數只由 17.4 → 16.8（企）、19.0 → 18.6 毫秒（行）；四個地點凍格對比，除咗大電視轉畫面之外逐點相同；`tests/street-still-shade.test.mjs`。真機未量|
|P1|揸車太靈敏，手指郁少少車頭就跟（Owner 真機回報，2027-01-01）|搖桿中間位更鈍、最快轉速降低、手指震動先順返再轉；`src/sim/drive-assist.ts`|模擬最快轉速：時速 36 推一半每秒 17 → 13 度、推盡 51 → 39 度；`tests/drive-assist.test.mjs`。真機手感待 Owner 確認|
|P1|原地跳空中定格、落地雙腿筆直|起跳蹲深、空中收腳再放、着地 0.1 秒內坐低|逐格側面錄影；`tests/street-jump-body.test.mjs`|
|P1|Driving fast, the distance was empty haze and buildings sprang up: beyond the centre only 220 m round the car existed|The rest of the town comes in squares of 320 m written on the map thread, up to 1 km off, those ahead of the car first; far walls are made by the same rule as near ones so a building keeps its face; the streets in full are asked for ahead of a moving car|tests/street-far-town.test.mjs; film of drives through the north and Taipa. Left: a short halt when a district changes|
|P1|Between 30 and 60 pictures a second nothing was done about slowness|Resolution gives way a little above 19 ms and never below three quarters; taken back when it does not help|tests/street-frame-pace.test.mjs. Real phone not measured|
|P2|Brown cast, flat whites; running jump folded into a seat|Cleaner grade with a light glow; the stride stays open in the air|film; tests/street-jump-body.test.mjs|
|P1|The sea and the lakes were a picture on the ground: nobody could enter them|Jump or walk off the quay, fall, splash, tread water, breast stroke, crawl at the run button; push at the shore or press jump to climb out where there is room. Recorded swimmers (CMU 126), foam and spray|tests/street-swim.test.mjs; film. Left: boats, cars sinking, splash sounds|
|P1|Tunnels had depth but the ground above them was never opened: a car drove through a void under the sea and people stood inside ramps|`world/cuts.ts` finds every ramp and tube, clips the ground, lawns and water out of the open part and lowers the approach; `render/tunnels.ts` builds walls, coping, rails, tiled tube, ceiling and lamps|`tests/street-levels.test.mjs`; drive through the Taipa underpass from ramp to ramp|
|P1|Sai Van bridge ramps had no inner rail, low ramps were hollow, and walkers were held back by an invisible wall|Rails along both sides, solid flanks to the street, rails can be climbed, walkers are free to go over the edge|`tests/street-viaducts.test.mjs`, `tests/street-levels.test.mjs`|
|P1|A fall from any height cost nothing|Harmless to 3.2 m, hurts more with height, kills from 11.5 m. The death panel has not been seen on screen yet|film of a jump from the Sai Van deck|
|P2|No boats|Eight moorings, a launch that can be boarded, driven and left at a quay or in the water. Touch controls not tried on a phone|`tests/street-boat.test.mjs`|
|P1|Old streets were drawn wider than the gap between their houses: kerbs ran through walls, so there was no pavement and no shop on San Ma Lo and hundreds of others|`tools/fit-streets.mjs` measures the room between mapped house fronts along every ordinary street and writes a width and a small shift per node (`world/fitted-streets.ts`). Kerbs inside houses in the old town fell from 36% to 6% of samples. What is left is mostly lanes under 3 m and roads that pass beneath buildings|`tests/street-arcades.test.mjs`|
|P1|San Ma Lo, Rua das Lorchas and the inner harbour streets could not be recognised|Houses on pillars over the pavement with continuous calçada, green railings, old-town plaster walls and hanging signs, drawn after openly licensed photographs (`city/arcade-row.ts`). Landmarks there (Leal Senado, post office, Hotel Central) are still plain buildings|`tests/street-arcades.test.mjs`, pictures|
|P2|Trees stood on slivers between two carriageways and inside houses|A tree needs 1.15 m to any wall and 1.9 m to another carriageway; none on arcaded streets|pictures|
|P1|Driving into the next part of town stopped the picture (up to 365 ms at 4x CPU slowdown)|The next street and its houses are built in thousands of small steps within 4.5 ms of a picture; walls that stand in both places stay put in the physics world; people walk on while new footways are worked out; bounds of new meshes are measured before they are first drawn|Same 1.5 km ride north, 4x CPU slowdown on a Mac: pictures over 100 ms 43 to 8, p99 112 to 57 ms, longest 365 to 198 ms; p95 rose from 26 to about 35 ms. No phone measured. `staged-zone.test.mjs`|
|P1|Senado Square was grey slabs between unrelated houses|Nine buildings drawn after openly licensed photographs (Leal Senado, Post Office with clock tower, Santa Casa, the yellow arcades, China Plaza, BNU, Hotel Central sign), wave paving from house to house, fountain with globe and lotus bed; stalls and trees kept out (`old-landmarks.ts`)|pictures; `senado-square.test.mjs`; 6 to 12% more triangles there|
|P1|People under the arcades and on laid paving walked with bent knees|They stood at road level while their feet were solved on the stones 11.8 cm higher; both now use the laid paving|same spot before and after; `senado-square.test.mjs`|
|P1|Barra and the inner harbour were unrecognisable|A-Ma Temple with gate, tiled roofs and banners, Barra hill with terraces, boulders and trees, pale paving with dark curves, Moorish Barracks, Maritime Museum, St Lawrence with two towers; worn grey tenements on pillars along the harbour (`old-landmarks.ts`, `barra-hill.ts`)|pictures; `barra-hill.test.mjs`. Temple halls, hill shape and museum are simplified, not surveyed|
|P1|Walls of chest to overhead height stopped people like invisible walls|Jump in front of an edge up to 2.5 m high: reach, hang, pull up, stand on top; any flat top now carries a person|filmed tick by tick; climbed the whole hill in the built game; `wall-climb.test.mjs`. Not tried with a real thumb|
|P1|Pavements broke into separate wedges on the outside of every bend, and a notch showed where one mapped way handed over to the next|The start of each piece was mitred the wrong way; ways that meet end to end now carry one kerb on (`avenue.ts`, `carriedOn`)|from above before and after; `kerb-bends.test.mjs`. Some small cuts remain at junctions of three or more|
|P1|Streets stopped dead in open ground|A street that goes no further ends in a kerb, pavement and bollards. Driveways are left as they are|from above; `kerb-bends.test.mjs`|
|P1|Taipa and Coloane had no hills: Taipa Grande, Taipa Pequena and Alto de Coloane were flat lawns, so nothing there could be recognised|Hills built from the licensed GLO-30 survey, with woods, shrubs, rocks and the mapped footpaths laid over them; people walk them, cars climb them with less grip, the camera stays above the slope|`hills.test.mjs`; pictures walking up, down and driving. Roads on the hills still lie at street level in a cutting; trees beyond 62 m are rounded crowns|
|P1|Streets without cars had no shops: Rua do Cunha was two rows of back doors|Houses now turn their fronts to walking streets too; known trading lanes get shop after shop (`fronting.ts`)|3 shops before, 36 now on Rua do Cunha: `taipa-village.test.mjs`; pictures|
|P1|Taipa village had none of its own buildings|Five Taipa Houses, Our Lady of Carmo and its square, the registry with its colonnade, the kiosk and the Pak Tai temple built after open photographs; five smaller temples share one form|`taipa-village.test.mjs`; pictures beside the references. The shore still lacks its old banyans|
|P1|Cotai was a field of flat blocks with tenement walls and small shops; no resort could be recognised|`src/city/resorts.ts` draws ten resorts on their mapped outlines (Venetian with campanile, Londoner with clock tower, Parisian with tower, Galaxy, City of Dreams, Studio City, Wynn Palace, MGM Cotai, Grand Lisboa Palace, Four Seasons); carved fronts near by. Tower places and sizes that the map lacks are estimates from open photographs|`tests/resorts.test.mjs`; drive down the Strip p95 17 ms, max 32 ms on the Mac|
|P1|Vacant ground of Cotai was paved like a square|87 lots of grass found from the map by `tools/gis/lots.mjs`; 238 date palms along the Strip|aerial pictures|
|P2|The Parisian's tower would have been a solid block|One walks between its four feet|`tests/resorts.test.mjs`|
|P1|司打口 was a lawn with a tenement in it|`src/city/ponte-horta.ts`: stone terrace with steps, trees, seats, playground, granite posts, calçada waves and the round pavilion, after open photographs; paving may now have several levels (`arcade-floor.ts`)|`tests/ponte-horta.test.mjs`|
|P2|The school and the market of 下環街 were ordinary shop houses|Own fronts in `old-landmarks.ts`. The school follows a photograph; the market front is a guess because no photograph was at hand|pictures on the street|
|P3|A few walkers still cross the terrace wall at its inner end|The terrace was made narrower and shorter; 3 crossings by 2 of 84 people in 25 s were counted before it was shortened, not counted again since|open|
|P1|任務以外冇嘢做，揸住的士同揸其他車一樣|揸的士就有人喺路邊揮手截車：停低等佢上車，送去 21 個真實地點之一，按路程收車資；快同穩有貼士，撞車會畀人鬧，有警察追就要落車。任務進行中唔會出現|`src/life/fares.ts`、`tests/fares.test.mjs` 4 項；試玩一程由接客到收錢正常，人客企喺車邊直接上落，未有開後門動作|
|P1|街上冇突發事，行街同揸車都冇意外|冇任務時隔一至兩分鐘，附近會有人畀人搶手袋：追到個賊出手，佢就掉低個袋走；還返物主收 MOP 60，自己袋咗有 MOP 240 但會惹一星通緝；唔理都得|`src/life/robbery.ts`、`tests/robbery.test.mjs` 4 項；自動試玩 4 程有 3 程由追賊玩到還袋，1 程主角夾喺電箱同泊車之間|
|P1|徒步斜住掂到車就即刻企死，要完全背住架車先行得返|撞到車身時沿住車邊繼續行，正面撞先停；唔會畀車推入牆|`src/life/contacts.ts`、`tests/brush-car.test.mjs` 3 項，其中第一項喺舊程式會失敗|
|P1|媽閣街轉角嘅亞婆井前地係一塊草地，鄭家大屋變咗廿幾米高嘅唐樓同時裝舖|按公開相片重做：兩棵榕樹連圓形花基座位、綠色涼亭、茶座、紅磚波浪石仔地、雙頭燈；四周綠屋、粉紅屋、黃屋、白屋同石牆；大屋改返兩層高，有瓦頂、紅牌門口、兩個內院同月門|`src/city/lilau.ts`、`src/city/old-landmarks.ts`、`src/world/raise-halls.ts`、`tests/lilau.test.mjs` 3 項；大屋向媽閣街嗰面冇相片，屬估計；入唔到屋內|
|P1|舊城山邊啲屋高得離譜，兩層屋有廿幾米，街道變咗峽谷|地圖嘅高度係海拔，遊戲嘅街道係平嘅，所以要減返地面高度。地面由 GLO-30 地形同附近最矮嘅屋估算；3590 棟變矮；新口岸平地同手造地標唔改|`src/world/ground-height.ts`、`tools/gis/ground.mjs`、`tests/ground-height.test.mjs` 4 項；有層數記錄嘅山邊屋 35 棟，高度誤差中位數由 16.9 米減到 1.9 米；地面係估算，個別屋仍會有幾米誤差，街道仍然係平，未有斜路|
|P1|崗頂前地認唔到：三角草地，教堂、劇院、圖書館都係普通唐樓，修院門樓唔存在|按公開相片重做：黑白波浪石仔地、大榕樹、黑色涼亭、長凳；黃色聖奧斯定教堂連鐘樓、綠色伯多祿五世劇院連門廊同欄河、何東圖書館連六個拱門嘅圍牆、聖若瑟修院綠色門樓可以行入去|`src/city/santo-agostinho.ts`、`src/city/square-kit.ts`、`tests/santo-agostinho.test.mjs` 2 項；圖書館新翼、教堂側翼嘅石角同門口雕花未做，修院大樓外牆未核對|
|P1|行遠少少就灰晒：四百米外樓房褪色一半，一公里外全白|霧改用立方曲線：四百米保留九成顏色，一公里半先收乾淨；遠景樓房由 1,000 米加到 1,500 米，每幅畫面只交一件俾顯示卡|`src/render/finish.ts`、`src/render/far-city.ts`、`tests/street-far-town.test.mjs` 5 項；Mac 慢四倍快車約 1.1 公里：超過 100 毫秒停頓新 5 至 6 次、舊 5 次；記憶體最多加約 11 MB；真機未量度|
|P1|玫瑰堂同大堂都係普通唐樓，大堂前地得一片灰磚|按公開相片重做：玫瑰堂三層黃色立面連白色灰塑、綠門綠窗、甕形飾同十字架，門前波浪地連棕櫚；大堂雙鐘樓、三道拱門、露台、鐘面；大堂前地噴水池、石十字架、同心圓地紋；主教公署同辦公室|`src/city/church-fronts.ts`、`src/city/church-squares.ts`、`tests/church-squares.test.mjs` 3 項；教堂內部、玫瑰堂右邊拱門側翼、主教公署細節未做，兩座教堂背面係估|
|P1|被打暈嘅人直直咁坐低，先至瞓落地|跌落途中盆骨連上身一齊向後翻、大腿拖後，背脊先着地；盆骨跌到一半時上身後仰由 24 度加到 45 度以上|`src/actors/figure-action.ts`、`tests/recorded-fight.test.mjs`；未再做獨立動作評審|
|P2|舊城地標喺最密嗰區超出手機三角形預算（10.5 萬，上限 9 萬）|冇街望到嘅牆，窗框同拱改用平面同較少段數，返到 8.7 萬|`src/city/old-landmarks.ts`、`tests/senado-square.test.mjs`|
|P1|跑步急轉向時兩腳直直企住，冇重量|煞停時屈膝沉低，盆骨同上身偏向新方向，鞋留喺原位|`src/actors/figure-shift.ts`、`foot-ground.ts`、`tests/street-shift-body.test.mjs`|
|P1|捱腳同打肚之後幾乎冇反應|彎腰、膝頭軟、雙手收埋，約一秒先企返直；打頭照舊後仰|`src/actors/figure-action.ts`、`tests/recorded-fight.test.mjs`|
|P1|跑跳時前腳成程鎖喺腰高|過咗最高點就張開大腿、伸腳搵地|`src/actors/figure-action.ts`；只用側面連續圖核對|
|P1|動作獨立評審第三次：54%（49–59），上次 52%，視為冇實質進步|急轉向第一版側得過火（45%），收細後先發佈，未重新評分；下一步換做法：捱打時逐步踏地、落地緩衝、暈低後雙腳放軟|評審對象係修正前嘅片段|
|P1|捱打退後時鞋喺地上拖行|打鬥時每隻鞋釘喺地面，離身太遠先逐步踏過去；腳唔夠長就沉低盆骨。街坊同主角共用|`src/actors/foot-plant.ts`、`tests/street-foot-plant.test.mjs`（冇呢套時拖行超過 0.4 米，有就少過 0.07 米）|
|P2|暈低嘅人雙膝一直屈起|約兩秒內雙腳滑低放平，起身前再收返|`src/actors/figure-action.ts`、`tests/recorded-fight.test.mjs`|
|P2|原地跳喺空中定格；跑跳落地冇緩衝|起跳蹬直、最高點先收腳；跑跳落地盆骨沉低|`figure-action.ts`、`street-lead.ts`；只用側面連續圖核對|
|P1|動作獨立評審第四次：53%（47–58），連同第三次視為連續兩輪冇實質進步|急轉向 45→55；捱腳 58→45，原因係新踏步同舊「腰向後縮」疊加成坐姿，已改為腰部彎低、盆骨留喺腳上；跑跳改為後腳蹬開|修正後未重新評分。姿勢微調路線暫停，轉做其他項目|
|P1|聖老楞佐堂（風順堂）得個普通黃牆，前面係空地|正面按 2023 年公開相片重畫；加圍牆、兩道閘、天使像、藍頂小亭、聖像花壇、棕櫚同格仔地。真實前園高過街面約兩米，遊戲內做平；教堂背面同室內未做|`src/city/sao-lourenco.ts`、`tests/sao-lourenco.test.mjs`|
|P1|街坊穿過手造廣場嘅牆、水池、花壇|行人路線嘅障礙清單原本漏咗廣場物件；補返後聖老楞佐堂外 30 秒穿牆 38 次變 0 次|`src/render/zone.ts`、`src/main.ts`；其他廣場未逐個計數|
|P1|聖安多尼堂（花王堂）喺遊戲入面係一棟普通住宅|按公開相片重做：灰色麻石正面連石縫、綠窗、右邊鐘樓、三角楣聖像；前地高起 1.28 米，八級樓梯行得上去，有鐵閘、石燈柱、大石十字架；迴旋處加返八角噴水池。教堂室內、兩側細節未做，街道本身嘅斜度仍然係平|`src/city/santo-antonio.ts`、`tests/santo-antonio.test.mjs`|
|P2|企喺度聽人講嘢嘅街坊會成身斜向一邊（最多 23 度）|錄影入面演員第 4 至 7 秒跨步側身；剪走呢段，加咗檢查企姿嘅測試，舊檔會失敗|`tools/people/standing.json`、`tests/street-standing-ground.test.mjs`|
|P1|白鴿巢前地係大片空地，後面公園嘅山唔見咗|按公開相片做大鐘、金葉樹石槽、榕樹、長椅、公園圍欄大門、東方基金會牌坊同大宅；補返白鴿巢、螺絲山一帶、水塘三座低山（舊工具 14 米門檻誤刪）。大宅正門石階門廊未做；公園內亭台、賈梅士石洞未做；山高按測量資料偏低|`src/city/camoes.ts`、`tools/gis/hills.mjs`、`tests/camoes.test.mjs`|
|P1|62 米外嘅山樹變成螢光綠圓球|62–140 米改用同近樹一樣嘅葉片；更遠嘅收暗、去稜角。大潭山最密處多約四萬個三角形，未有真機數據|`src/render/hills.ts`|
|P1|遠處樓頂同近處唔同：高樓屋頂爭 1.92 米、冇女兒牆冇天台物件，行近先彈出嚟|天台梯屋、鐵皮屋、水箱、女兒牆由同一模組按樓宇編號生成，近景遠景同一套（遠景慳去女兒牆內側）。遠景外殼三角形由約 10 萬增至約 36 萬（舊城，四周合計，未計鏡頭外剔除）；CPU ×4 快車 p95 48→44、p99 82→75、中位數 10→16 毫秒，單次量度，真機未量|`src/city/roofscape.ts`、`tests/roofscape.test.mjs`|
|P1|永利、萬利門口有座假山同橄欖色樹球|測量表面高度將大樓當成山，已劃平|`tools/gis/hills.mjs`、`tests/camoes.test.mjs`|
|P1|140 米外嘅山樹係光滑圓球，300 米外露出泥山，再遠變平滑草坡|300 米內全部用真葉片；遠山加樹冠深淺，喺 300 米附近沉落地底同真樹接駁。大潭山頂樹冠層由約 13 萬增至約 17.7 萬三角形，遠山全城約 10.8 萬；真機未量|`src/render/hills.ts`、`src/render/weathering.ts`|
|P1|大三巴牌坊只係一塊普通牆，周圍係草地|按開放授權相片做牌坊四層加山花（十柱、三門、三窗、銅像、浮雕、方尖柱、鴿子同十字架，背面石牆）、48 級石階升 7.2 米、斜坡花床、後面廣場同石階、街名牌；山腳黃色雙層拱廊樓。機械人由街上跑到牌坊後面。浮雕簡化；後面藝術博物館、哪吒廟、背面觀景鐵架未做；真梯級多過遊戲，高差未核實|`src/city/sao-paulo.ts`、`tests/sao-paulo.test.mjs`|
|P1|大炮台係五彩唐樓，冇得上|按開放授權相片做剝落灰牆、城垛、大炮、哨亭、60 級石階、頂上草地同博物館；西面草坡種樹。機械人由街跑到頂。北面入口迴廊、真博物館屋頂細節、山坡高度未做；60 級石階直上西牆係遊戲安排，未核實|`src/city/monte-fort.ts`、`tests/monte-fort.test.mjs`|
|P1|行到炮台頂某位會跌穿地面變游水|地圖喺頂上標咗水池；有我哋鋪嘅地面就當乾地，全城適用|`src/world/street.ts`|
|P1|北區紅街市、關閘畫成普通唐樓|按開放授權相片重做：紅街市磚牆、四角門廊、角樓、鐘樓；關閘舊拱門（行得過）、邊檢大樓同拱形屋頂、石仔地。高度係估計；紅街市入唔到內部；關閘的士站綠色頂棚、巴士站、前面大草地未改|`src/city/red-market.ts`、`src/city/border-gate.ts`、`tests/north-landmarks.test.mjs`|
|P1|全澳球場、跑道、泳池、遊樂場都係空草地|原地圖檔漏收；由 OpenStreetMap 重取 360 個場地，按真實外形鋪場、劃線、圍網、球架、龍門；泳池挖空，可以落水同爬返上岸。同一路線（桌面，CPU 慢 4 倍）各行兩次，p99 前 105／75、後 99／75 毫秒。山上場地未畫；未有人打波；居民行經圍網未查|`tools/gis/sports.mjs`、`src/city/sports-grounds.ts`、`tests/sports.test.mjs`|
|P1|架車去到橋邊、海邊俾隱形牆擋住，亦冇高低差|34 km/h 以上正面撞低欄會翻過去；車底冇地就跌；落地按高度傷車傷司機，體力唔夠會跌死；落水浮約兩秒再沉，司機自己游出嚟；故事架車沉咗會喺附近街口補返。機械人試過：10.4 米天橋落街（體力 100→63）、友誼大橋落海、孫逸仙大馬路岸邊落海、跌死畫面。慢車仍然俾欄擋；欄本身未會爛；輔助駕駛開住會扭返車頭；真人同手機未試|`src/sim/car-leap.ts`、`tests/car-leap.test.mjs`|
|P2|體力條歸零仍然似滿|自己畫條，低過三成轉紅|`src/ui/street-play.ts`|
|P1|松山成座係平地，只有燈塔腳下一小忽高|由同一份測量高度重烤：山脊 80 米、東面第二個山頭約 69 米，同炮台山坡相連；水池、涼亭等 20 座升到山面；機械人由山腳跑到 79 米山頂。坡度（最陡約 53°）為避開山腳街道而定，唔係測量；山上平房用普通外牆，未按相做；吊車同山上路段未做|`tools/gis/hills.mjs`、`tests/hills.test.mjs`|
|P1|平地嘅真實樹林畫成空草地|由地圖 175 片樹林計出 10,800 個生樹格，避開路、屋、水、球場|`tools/gis/woods.mjs`、`src/world/wood-squares.ts`|
|P1|隧道入面見到海水做天花、遠處有塊綠色塞住|海面喺隧道位置挖空；遠景樹冠唔再沉到地底。只影過松山隧道|`src/render/avenue.ts`、`src/render/weathering.ts`|
|P2|地圖標明係「頂棚」嘅 83 個位多數畫成實心唐樓，行唔入|12 米以下嘅改成有柱上蓋，闊身同長身用玻璃頂，柱避開車路；關閘的士站按相做綠玻璃，其餘款式係推算。機械人由側面穿過再沿住行，冇卡|`src/city/canopies.ts`、`tests/canopies.test.mjs`|
|P3|圓柱腳黑影疊咗四次，變黑圈|同一中心只畫一次，幼柱影細啲|`src/render/ground-light.ts`、`src/render/wall-shade.ts`|
|P1|漁人碼頭 18 座樓全部係唐樓樣|按公開相重做：鬥獸場（行得上 15 級座位）、紀念圓柱、荷蘭尖頂屋、白塔、帆布頂大街、巴比倫娛樂場、勵庭海景酒店；里斯本、西班牙、新奧爾良、邁亞米、開普敦各館冇正面相，只按名推斷風格。高度、圓柱位置係估算；勵宮酒店、會展中心、恐龍／火山區未做|`src/city/fishermans-wharf.ts`、`tests/fishermans-wharf.test.mjs`|
|P2|居民避開頂棚，上蓋底下冇人|頂棚唔再當實心樓，居民行得入，柱會避開|`src/world/open-roofs.ts`、`src/life/traffic.ts`|
|P1|錢賺到但冇得使，冇街頭補給|廣場小食車有人睇檔（最近三檔），可以買葡撻、咖喱魚蛋、豬扒包、杏仁餅：即刻補體力，再有三分鐘「飽肚」，出手重啲或者捱得啲；小地圖橙點標位。通緝而警察見到你時唔賣。機械人實買過：體力 40 到 100，錢 300 到 288。未有食嘢動作；平衡未經真人試|`src/life/snacks.ts`、`tests/snacks.test.mjs`|
|P2|小食車招牌空白，檔檔擺生果|招牌寫明食物同價錢，枱面擺返嗰樣食物|`src/city/cart-goods.ts`|
|P1|甩警察只可以走遠等，冇其他方法|冇警察見到時轉另一架車，佢哋要行近先認得（視距減到三成，搜索時間減四成）；油站可以噴漆：停車按 R，150 至 270 蚊，換色換車牌、修好車、即刻清通緝；警察望住就唔做。機械人由馬路揸入氹仔油站實試：兩星變零，錢 700 變 500|`src/life/respray.ts`、`src/life/police.ts`、`tests/respray.test.mjs`|
|P1|地圖上 16 個真油站冇油泵，只係普通上蓋|按地圖位置起白頂、色帶、油泵台同支柱，油泵避開行車線；油站名係虛構，款式冇逐個對相。北安嗰個太多行車線，冇油泵；另有七八個喺樓底或者冇上蓋嘅油站未做|`src/city/fuel-stations.ts`、`src/world/stations.ts`|
|P2|架架車頂同後窗有條幼裂線|倒影圖接口取錯細圖，已改|`src/render/reflections.ts`|
|P3|小地圖小食橙點太多|只顯示最近三檔，另加噴漆標誌，通緝時貼邊指路|`src/ui/street-radar.ts`|
|P2|電單車冇專屬玩法|騎電單車會收到外賣單：埋去攞餐，車尾有保溫箱，趁熱送到；凍咗、撞瀉會扣錢，連續準時有加成，有警察跟住客人唔收。機械人送過一單，錢 300 變 401（用傳送，冇逐條街揸）；難度未經真人試|`src/life/delivery.ts`、`tests/delivery.test.mjs`|
|P1|第 88 版小販同的士乘客用咗同一段編號，可能撞名|小販改用自己一段|`src/life/snacks.ts`|
|P1|觀音堂（普濟禪院）七座殿畫成六層唐樓；蓮峰廟原址係一片樹林，冇廟|按地圖輪廓、公開相片重做：觀音堂有可以行過嘅山門、前庭銅香爐、雲片盆栽、七座低矮瓦頂殿；蓮峰廟有三殿、七層鐵塔香爐、長香爐、石獅、古榕、圍欄；移走高程資料將廟頂同樹當成嘅假山坡|`tests/temples.test.mjs`；試建版相片|
|P2|廟頂瓦紋得幾條粗帶，脊飾係彩色方塊|瓦坑加密，脊飾改低彩度並加寶珠、鰲魚；牆身加磚縫|同上|
|P1|望廈炮台畫成六十米高樓，望廈山被壓低|山體按高程資料升返到約 43 米；炮台按公開相片重做：石牆白邊、1866 門、露天樓梯、平台大炮、桅杆、王棕；由斜路起有樓梯行到頂|`tests/mong-ha.test.mjs`；機械人由山腳行到平台（y 11.8→44.6）|
|P1|喺山上嘅自建樓梯同平台，主角只踩到山泥、跌入地板下面|地面判斷喺山坡上先睇鋪好嘅樓梯／平台，人喺下面遠處先當山坡|同上，`surface` 檢查|
|P2|除咗主線、載客、送餐、追賊，揸車冇嘢可以挑戰|加東望洋計時賽：友誼大馬路起步線停車撳「開賽」，倒數三秒，二十個檢查點、分段快慢、金銀銅獎金，最快圈存喺本機；檢查點之間任你抄路|`tests/lap.test.mjs`；機械人同自動駕駛實跑|
|P2|第一版賽道喺葡京一段逆住單程路行|改成跟現行單程方向，經仙德麗街繞去賈羅布大馬路，一圈 6.3 公里（真正比賽日封路先可以直行）|`tests/lap.test.mjs`「never runs against a one-way street」|
|P1|松山隧道落斜開口橫切海邊馬路，兩道石牆擋住條路，揸車過唔到|引道由分岔口之前開始落斜，去到路底已經入咗隧道；全城掃描得呢一處超過兩米|`tests/cut-crossing.test.mjs`；自動駕駛行過|
|P1|隧道開口俾一塊綠色平面遮住，望唔到隧道（山上樹冠遠景網格近睇時沉喺地面下 0.28 米）|近處將遠景網格收埋，單棵樹照舊|修改前後相片，同一鏡頭|
|P2|計時賽途中輕碰一下就有通緝，成圈作廢|比賽期間碰撞唔報警，撞人照計|自動駕駛後半圈|
|P1|快速駕駛時，砌前面街區嘅個別步驟一次過做太耐，令畫面頓一頓|法線同包圍球改成直接讀陣列（結果一樣）；牆腳陰影、草邊、路面覆蓋、路緣、油站拆細分幾幅畫面做；草葉喺高速時少啲重排|桌面 4 倍減速、每秒 28 米同一條路：過長步驟 154 個共 2516 ms → 約 90 個共 970 ms；慢畫面（>50 ms）64 → 46 幅；`tests/quick-geometry.test.mjs`；前後相片一樣。唔係真機數字|
|P1|氹仔馬場係一大片空草地，看台、報價牌同馬房變咗普通民居|`venues.ts`：按地圖輪廓同公開相片起看台（彩色座位、三層退台）、賽事大樓、沙圈、草圈、白欄、燈柱、報價牌、11 座馬房；遠近同一件模型，唔會彈出嚟。座位可以行上去，沙圈可以揸車|`venues.test.mjs` 3 項；模擬器行上看台最高一行、穿過欄口到草地、揸車喺沙圈到 105 km/h|
|P2|第 93 版第一次測試有兩項唔過：路面改成分段起，但測試冇行完佢|測試改為行完全部步驟，斷言冇改|`street-relief.test.mjs` 5 項|
|P1|氹仔運動場看台、奧林匹克游泳館同體育館變咗舊式民居|`stadium.ts`：泳館按公開相片起（紅屋頂、綠玻璃、白色直坑牆、混凝土框架、坡道、中葡文字）；運動場三邊看台可以行上去，主看台有懸臂頂同四支高燈|`venues.test.mjs`；模擬器行上主看台頂（8.8 米）、東看台頂（5.6 米），行過泳館柱廊|
|P3|馬場招牌冇字|招牌用獨立字圖，唔再漏字|看台、賽事大樓、報價牌截圖|
|P2|街上隨機事件得搶手袋一種|`bullies.ts`：兩個收數佬恐嚇街坊。可以幫手（打低兩個收 MOP 120）、企喺度睇（先警告，後圍攻）、或者行開（佢哋攞錢走人）。同搶袋、的士、外賣、計時賽唔會撞埋一齊|`bullies.test.mjs` 4 項；鍵盤機械人由行近到打低兩個全程一次過|
|P1|快車換街時仲有長步驟（路緣、街邊雜物、海邊欄杆、店舖貨品、招牌、油站）|全部改做分段產生器，格網鍵由字串改數字；幾何同貼圖不變|桌面 4 倍減速各跑兩次：超過 6ms 步驟合計 1120／1246 → 681／755ms；p95 幀 49–51 → 51–53ms，**冇改善**；前後同位截圖一致。唔係真機數據|
|P2|不能換衣服（GTA 基本玩法；角色造型功能收起後未恢復）|`outfitter.ts`：任何開門的服裝／布藝舖門口按 E 買下一套，MOP 160，已買的免費換回，離開再入會記住；無警察望住時換衫可甩通緝。只染外套同褲，面同體型不變。完整創角仍未恢復|`outfitter.test.mjs` 5 項；WebGPU 同 WebGL 各用鍵盤買一次，一星通緝甩到|
|P3|提示訊息蓋住「甩咗警察」；長葡文街名穿過任務欄|有星時提示下移；葡文街名過長以省略號收尾|換衫截圖|
|P2|服裝店、小食檔、油站喺大地圖冇標記，玩家搵唔到|`map-badges.ts`：大小地圖共用圖示；大地圖標全部油站、賽道起點同附近小食檔／服裝店，輕按圖示標記會對準該處並顯示名稱|`map-badges.test.mjs`；地圖截圖|
|P2|揸車時冇隨機事件|`theft.ts`：車主喺路邊追住被偷嘅車跑，追停賊車收 MOP 320，唔追冇損失；沿用任務逃車嘅司機系統|`theft.test.mjs` 3 項；機械人貼住賊車行一次（**唔係真人追車**），起步計算 3.8ms|
|P3|`xian-waterfront` 水波測試偶發失敗（第 98 版首次發佈因此中止）|測試用咗程序開機時間；改為固定起點|連續通過|
|P2|平地同牆面有一排排斜紋（獨立評審第 28 次指出）|陰影偏移跟太陽高度同模糊範圍計，唔再用固定數|`tests/shadow-step.test.mjs`；同一位置前後圖|
|P2|路段交接處路緣落斜再起返，黃線斷開|同方向、闊度差半米內嘅兩端駁埋一齊|`tests/kerb-joins.test.mjs`；議事亭前後圖|
|P2|路口分叉有兩組斑馬線交疊|只留最闊嗰條|`tests/zebras.test.mjs`；前後圖|
|P2|關閘廣場 40 米內零行人|廣場加兩個方向嘅行線，避開草地同障礙；量到 38 人|`tests/open-walks.test.mjs`；機械人點數|
|P3|路氹棕櫚葉似摺紙|葉片改為窄尖；遠景版守住原有三角形預算|`tests/amaral-approach.test.mjs`；前後圖|
|P1|全城 147 幢工廈同 7 幢貨倉地下冇舖，成條街得窗（獨立評審點名司打口）|地舖名單加入工業同貨倉；舊區款式同招牌自動跟返|`tests/factory-shops.test.mjs`；司打口、北區前後圖|
|P2|街頭事件仲少|揸車時路邊有人唔舒服，送去最近醫院，按剩餘時間收錢；撞車扣時間，唔理佢就有白車接手|`tests/lift.test.mjs` 4 項；機械人由上車到收 MOP 458（中途搬車，唔係真人揸）|
|P1|揸快車時新街區未起好就俾下一區打斷，慢機行 2.8 公里 38 次只起好 2 次，周圍得遠景灰樓|起緊嘅區 180 米內仲有用就起埋佢；預先起前面嗰區，距離按車速同上次起區時間計（最多 125 米）|`tests/staged-zone.test.mjs`；同一路線 100 公里時速、四倍降速：街區喺 150 米內嘅時間 15% → 約 51%；二倍降速新舊都係 100%。代價：慢機超過 100 毫秒嘅格 35 → 約 70。真機未量|
|P2|一次過見到好多新樓時，量度三角形分塊用去 35 毫秒|每幅畫面限約 2.5 毫秒，未輪到嘅先全幅畫|`tests/draw-ranges.test.mjs`；直線穿城兩次對照 p95 97–98 → 90 毫秒|
|P1|打完「末班船」之後再冇任務|任務抽成「劇本」資料（人物、地點、對白、限時、人工），加第二單「餅譜」：司打口、媽閣廟前地、沿內港追車、旅遊塔會展中心交貨。完成一單後約 50 秒電話響。進度只存在本機瀏覽器|tests/plots；機械人由電話行到結算（追車同打鬥有腳本代勞），兩單共 17 個檢查點重試正常。未有真人玩過、難度未驗|
|P2|交收時只有對白，現場冇人|兩單嘅收件人都企喺交收點|tests/plots|
|P2|北區向空地嘅樓面變成冇窗背牆|對住 26 米以上空地嘅牆改為有窗立面|tests/open-sides；關閘前後圖|
|P2|的士「旅遊塔」站落喺塔旁草地|改到會展中心門口行車線|tests/fares|
|P2|樹冠似一嚿實心暗餅（評審 28 樹 70 分）|暗位葉提光、外層新葉偏黃綠、底面朝天受光；只改頂點顏色同法線，無加運算|前後對比 v1、v5、v15；改善屬中等|
|P2|媽閣廟前地、旅遊塔前地、星際門前人流疏落|加入廣場人流：40 米內 50→132、39→123、20→55 人|tests/open-walks；sqn 量度|
|P3|共用深色牆喺舖內帶戶外水痕|該色牆唔再計雨漬；隔籬樓淺色外牆仍會見到，未處理|ww1 圖|
|P1|介面層全程壓暗畫面（頂 42%、底 36%、四角），令樹同街景似蒙咗灰|只留頂邊薄薄一層，文字靠自身陰影|rev29 對 rev30 同位圖|
|P1|學校、診所、政府樓同部分矮樓用低清牆紙（每窗位 64 點），近睇全朦|改用普通樓嗰套（256 點）公共建築牆面，唔加記憶體|few-1 圖、tests/open-sides|
|P2|司打口花槽木格欄得半截鋸齒，似浮線|補柱同上下橫檔，格距減半|few-0 圖|
|P1|得兩單任務|第三單「收車」：官也街、馬場巴士站，欠數車要完好揸返；車損過七成即失敗|tests/plots；機械人行到結算，包括爛車重試。難度未經真人驗證|
|記錄|街景評審 29：74%（69–79），低過評審 28 嘅 78%|相片喺樹同人流改動前影；近身人流、樓面重複仍係主要差距|rev29|
|P1|短過 25 米又接唔到第二段嘅行人路被當冇用，成段永遠冇人|保留呢啲路段，只畀人企定傾偈等人，唔會來回踱步；主角附近人流密度同時加密|tests/street-crowd（舊碼 0 人）；幀時 p95 約 19 毫秒，前後冇差|
|P2|牆身污漬係一條條由頭到尾嘅模糊直紋|改成喺窗台或喉管下開始、向下變淡嘅水痕|r28 同位圖|
|P1|高樓由頂到底係同一張格仔|加凹位暗條、部分柱位彩磚同避火層，用現成頂點色，每幅高牆多兩格面|關閘、路氹同位圖|
|P2|冷氣去水喉吊過下層窗中間；關閘棚頂框有鋸齒影|喉管沿牆去到窗邊先落；棚框唔收自己屋頂嘅影|r28-v10、v13|
|記錄|2027-01-02 06:59 外置碟停止回應|git fsck 0 錯、三邊 commit 一致；之後嘅影相同相關測試全部重做|fsck、371 項相關測試|
|記錄|街景評審 30：74%（69–79）|未計本版改動|rev30|
|未解|兩次去到新地點 12 秒後附近冇人，62 次重試冇重現|未搵到原因|dens4 未行完|
|P1|新馬路兩邊巴士站冇站牌、冇人等車、冇巴士停（Owner 指出）|地圖本身有 604 個真站，以前只畫路面字。而家每個站有中葡文站名同真路線號碼嘅站牌（路線資料來自 OpenStreetMap，492 站有）；候車人數按路線數量，新馬路四個站每個 17 至 22 人；巴士會埋站開門，有人上有人落；上車位唔再有欄杆|`tests/bus-stops.test.mjs`，四個站實地相片|
|P1|窄行人路同唔直嘅行人路冇人，一到埗近處好疏|短而窄嘅位會有一兩個人企喺度傾偈或者等人；到埗時優先擺喺望得到嘅位置。八條街一到埗 25 米內望到嘅人由 113 增到 154，下環街由 0 變有人|`tests/street-crowd.test.mjs`|
|P2|玻璃簷篷上面有鋸齒影|簷篷框唔再接收自己嘅影|`tests/canopies.test.mjs`|
|P2|巴士車頭寫「A2 LUZ」，唔似澳門|街上巴士用該站嘅真路線號碼，分藍、綠兩色公司車|實地相片|
|P1|高樓似一塊重複窗格；第 105 版加嘅深色凹位其實從來冇出現|規則要一面牆至少 5 個窗闊，但長牆早就分成每段 3 至 4 個窗，所以唔會觸發。改為喺段與段之間開 1.7 米深嘅真凹位，兩側有牆，遠近一樣；玻璃幕牆唔開|`tests/service-walls.test.mjs`，同一位置前後對照|
|P2|橫牆得顏色冇物件；外牆似糖果色|地面橫牆加水錶、廚房煙喉、信箱、街招、土地神位、電線；黃、薄荷綠減鮮色，屋與屋之間新舊差別加大|同上|
|P2|司打口平台石板過大過新|改為 52×62 厘米錯縫石板，有深淺同去水渠|`tests/ponte-horta.test.mjs`|
|記錄|街景評審 32：74%（69–79），比評審 31 嘅 77% 低，屬波動範圍，即係嗰兩輪冇證實到進步|評審話有人企喺馬路中：實測 11 個地方 817 個企定嘅人，0 個喺行車路|inroad、rev32|
|記錄|評審 33 起，相 8 同相 12 嘅企位移咗去隔籬街上|原位置喺舖頭入面，望唔到街；同之前嘅分數比較時要計呢個分別|rev33|
|P1|市區巴士畫成藍色同綠色，同真車唔符（Owner 指出）|睇 2023 至 2027 年街相核對：澳巴新車橙紅配白、深紅邊，舊車綠配黃帶；新福利黃配白斜塊。每條線按開放地圖嘅營辦商資料用返所屬公司嘅色，站牌路線格同色。公司標誌冇畫。舊綠車佔約六分一係估計；25X、50X、36 等幾條線地圖冇列營辦商，36 當澳巴，未核實|`tests/bus-stops.test.mjs`，同街相並排|
|P1|牆身水漬似抹花咗嘅直條|改為冇硬邊嘅濕痕同向下漸淡嘅水痕，強度減半|評審 33 相 12、14，前後對照|
|P2|街招收咗入牆，得返一張粉紅紙；石油氣樽似玩具|街招、電線移出牆面；樽有肩位、閥門、喉同標籤|同上|
|P2|遠處棕櫚樹頂似疊住幾塊平板|遠景葉改為每邊十片窄葉|路氹連貫公路前後對照|
|記錄|街景評審 33：75%（70–79）|比評審 32 嘅 74% 無實質分別，兩個影相位置有移動。最扣分：抹花牆身、高樓窗格、空曠大路|rev33|
|P2|後巷垃圾箱係一個素盒|改為上闊下窄箱身、坑紋、斜蓋、把手、輪同貼紙|評審 33 相 14|
|記錄|第 108 版第一次發佈被測試攔低|遠景棕櫚三角形超出上限（8,256 對 5,200）。冇放寬上限，改用單三角形葉|`tests/amaral-approach.test.mjs`|
|記錄|大路睇落空曠：試過兩個做法都冇實質增加，已撤回|一、到埗時優先將車放喺玩家前方：冇增加。二、睇唔到又駛走嘅車早啲讓位：六個地方各量四次，60 米內合計由 49 架變 56 架，屬波動範圍|front、turnover 量度|
|更正|黑沙環 32 架車之中有 17 至 18 架停定，原本懷疑路口塞死|量度後證實係正常等紅燈，最長 20 秒，冇塞死|still 量度|
|P1|主角企喺路中間，後面 25 架車排長龍，45 秒都冇人郁|司機停喺 3.4 米外；人企定 4 秒後慢駛繞過，對面 46 米內冇車先借線；人一郁就停返。巴士停遠一米先夠位轉。城市日大馬路實測一分鐘 19 架繞過，最貼 0.66 米。冇移除任何車。循環接駁巴士仍然會等|`tests/round-player.test.mjs`，round 量度|
|P1|Owner 要求平衡畫質、流暢度、人流、車流|定同一把尺：手機畫面大小、處理器減慢四倍，六條街同時記低畫面時間、指令數、清晰度、可見人數同車數。人車計算每格只佔 2 至 3 毫秒，所以冇減人車，改為慳浪費|balance 量度（桌面模擬，唔係真機）|
|P1|遠山拆成 275 塊，佔用大量繪圖指令|每一公里合併成一塊，畫面對照相同。指令數：新馬路 312 至 205，城市日大馬路 351 至 265，路氹 366 至 247。畫面時間受其他程序干擾，未證明到快幾多|`tests/hills.test.mjs`，hillold、hillnew|
|P2|路氹酒店弧形牆整段冇窗，入口似倉庫|短牆段用窄窗；長牆每約八十米有雨棚、玻璃門、地氈同海報。門面係原創設計，唔係照酒店實景|`tests/resorts.test.mjs`，doors|
|P1|第 34 次街景評審 75%（71 至 79），同 74、75 無實質分別。加牆身細節嘅路線連續兩輪冇增長|轉路線：先解決街道本身太空，由路邊停泊車輛開始。高樓窗格、近鏡人群仍未解決|rev34|
|P1|羅馬街一帶以外，全城街道冇路邊泊車，單程街似一條空闊馬路|單程單線、闊六米嘅街右邊畫白線車位，避開路口、斑馬線、巴士站。132 架流動車輛跟住玩家，只喺視線外搬位，可以照樣取走。車位按地圖路寬估計，唔係實地調查|`tests/street-bays.test.mjs`；steal：電單車、私家車各試一次；balance：六街畫面時間同之前相若|
|P2|有泊車嘅街，玩家企喺行車線中間時，司機冇位繞過，會停低等|已知後果，同現實一樣；冇泊車嘅街照舊繞行|`tests/round-player.test.mjs`|
|P1|廣場對面嘅樓似玩具方盒（第 34 次評審第 2 項）|根因：34 米以外成批冷氣機、窗籠、露台、晾衫唔畫。而家 34 至 85 米保留簡化版，位置同近鏡一致|`tests/middle-distance.test.mjs`；rev35 對 r33-v9；六街畫面時間冇變差|
|P1|工作同服務散落全城，玩家要自己撞啱先知有得玩|新增手機（掣或 T 鍵）：主線、送外賣、揸的士、東望洋賽圈、叫車，同附近小食、衣服、噴漆，寫明距離並可帶路；揀咗工作後 150 秒內唔會有搶劫等事件打斷|`tests/phone-list.test.mjs`；844×390 觸控試玩接到外賣單，未有真人試難度|
|P1|喺上海街坐上靠牆電單車，鏡頭停喺招牌橫樑入面，成個畫面變米黃色|鏡頭避開門面資料入面嘅窄身橫樑同簷篷，全部街道有效|`tests/overhead-lens.test.mjs`；同一位置重拍|
|P2|揸車冇響按，行人企喺車頭前面只可以等或者撞|揸車時按 H 或者「響按」掣：車頭前面嘅人行開，附近嘅人望過嚟|844×390 觸控試玩，正前方行人讓開 2.4 米；聲音未經人耳確認|
|P2|架車卡住就要棄車|踩油 2.6 秒都郁唔到，出「返落路」掣，放返最近行車線；損毀保留，被通緝時唔提供|`tests/wedged.test.mjs`；頂住障礙物試玩|
|P3|揸車望唔到後面|鍵盤按住 B 望後面；觸控暫時用手指拖鏡頭|試玩畫面|
|P1|開揚地方（關閘、媽閣、路氹）成幅畫面過光發白，評審連續扣分|鏡頭似相機咁收光：每 0.45 秒用碰撞資料量度鏡頭見到嘅牆同地有幾多曬到太陽，慢慢調暗，最多 32%；背陽窄街同夜晚不變；`?iris=0` 可關|`tests/iris.test.mjs`；平均亮度 關閘 150→121、媽閣 170→140、路氹 145→109，對照遊戲 99–114；議事亭 145 未改善|
|P2|遠望高樓似平頂盒，窗格一式一樣|25 米以上加凸窗直柱（三種排法），60 米以上屋頂加機房同水箱，最高點仍然係地圖實測高度|`tests/bay-windows.test.mjs`、`tests/roofscape.test.mjs`|
|P1|主角同途人由企變行、由行變停係一格過，腳喺地面滑|加真人錄製嘅行路起步同停步（ACCAD B1、B2，CC BY 3.0，同跑步同一位演員）；途人按 3.4 m/s² 加速，見前面有人會提早收步|`tests/street-shift-body.test.mjs`：起步腳滑 0.26→0.12 米，停步 0.19→0.09 米；突然被擋停嘅途人仍然用舊過渡|
|P2|途人背囊兩頭尖似六角形，離開背脊|重畫：邊位圓、有袋蓋、拉鏈、側袋同水樽，貼返背脊|`tests/street-bags-queue.test.mjs`|
|P1|側牆得淨色，招貼係空白紙，裂紋似梯級|招貼換成十六款虛構街招（通告、招租、通渠、尋貓等，冇電話號碼）；灰沙牆加返相片質感（重用遊戲原有嘅 CC0 混凝土）；裂紋改為幼線|`tests/wall-bills.test.mjs`；同位置試片|
|P1|客貨車似膠殼，車尾窗似一塊黑板|車尾加弧度、雨刷、高位煞車燈、反光片；玻璃後面見到座位、頭枕同透光；車身下截同車輪後面有灰塵|`tests/street-van.test.mjs`；近鏡試片|
|P2|途人喺轉角避人之後，冇車喺附近就唔收返側步，會行出路邊|收返側步改由行路本身做|`tests/street-crowd.test.mjs`；150 秒四種人數最近路中 4.36→4.86 米|
|P1|客貨車尾燈係平貼、車尾門縫散開、門柄似碎片|尾燈改為包住車角、有厚度同分格嘅燈殼；門縫貼返車身；門柄有凹位|`tests/street-van.test.mjs`；近鏡試片|
|P1|近鏡途人少，新到嘅人有一半行走咗|四分三新到嘅人向玩家方向行，總人數不變|試版頭三個地點：15 米內 17.3→20.5，前方 9.7→13.3；其餘五個地點未量|
|P2|餐牌同一樣餸重複出現；霓虹招牌葡文壓住燈管；信箱掛咗喺窗前|每款餸一次；葡文移入框內；信箱改掛門柱|`tests/street-crowd.test.mjs`；代碼核對|
|P2|騎樓柱係一大塊淨色|柱角崩口、街招、門牌、喉管，只喺近距離先畫|`tests/wall-bills.test.mjs`|
|P1|路氹酒店大樓似蓋印，每隻窗一樣|窗紙由 4×4 格改 8×8 格，窗簾、反光、窗下牆板各異；每道牆由唔同位置起；高樓加突出直柱同腰線|`tests/resorts.test.mjs`；同位置前後相|
|P2|116 版灰沙質感太重，油漆牆似燈芯絨|紋理減到 55%|同位置前後相|
|P2|(-56.5,-1902.5) 路緣斜口上面有塊多出嘅淺色石條|**未修**：未搵到由邊度畫出|第 38 輪相 12|
