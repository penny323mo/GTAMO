# 路人受擊、倒地同起身

## 要求同原有問題

連續五次出拳，四次受擊後第五次倒地，保留原本嘅判定、受傷時間同路人位置。直拳要見到頭部追隨胸口回彈，勾拳要護住腹部，起身時先撐地再將重量轉去一邊。舊反應由同一條衝擊曲線控制，頭頸太早一齊回正，起身期間頭部一直停喺骨盆正上方。三項新測試喺舊版全部失敗。

## 原片同轉換

[Quaternius Universal Animation Library](https://quaternius.com/packs/universalanimationlibrary.html) 嘅現成動畫，使用 [KinemIQ v1.0](https://github.com/Kinemiq/free-game-animations/releases/tag/v1.0) 清理同轉骨後嘅 GLB，採用 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。公開資料未註明採用真人動捕。

| 來源 | 幀數 | 遊戲對應 |
|---|---:|---|
| Hit_to_the_head | 14 | 直拳後頭部回彈，按出拳方向鏡射 |
| Hit_to_the_chest | 11 | 軀幹受擊，低勾拳向內收腹 |
| Death_fall_backwards | 72 | 失衡後倒，去除根節點平移，仰臥後仍可以再起身 |
| Move_get_up_from_the_ground | 46 | 撐地後側轉，右臂先移前 |

另檢查過 Hit_knockback，原片骨盆後退約 1.26 米，雙腳會同時離地。現有碰撞體同街道位置需要保持，今次無選用。ACCAD Male2 嘅 A8 至 A10 係主動蹲低再躺下，亦無用作被擊倒。

離線用 Three.js GLTFLoader、AnimationMixer 逐幀核對 30 Hz 原片嘅 67 條軌道。將肩軸、頸相對骨盆嘅方向、雙腕偏移同三節局部旋轉保留為 24 個量化數值。兩個受擊片段由接觸格起步。六個遊戲 tick 內帶入開頭兩至三幀，再播放餘下回彈。雙臂保留原有護面或護肋目標，連接同一個 IK 解算器。重物反彈仍會按命中物方向處理。

倒地時按原片臀部先着地、上身再後仰嘅順序安排。用原有腳底、掌心同背部接地約束覆蓋着地區段，保留路面高度差同模型細節切換處理。起身時胸口先移動，掌心離開地面後再按原片令兩手分開。每段片共用一個只儲存原片座標嘅取樣器，按路人自己嘅遊戲時間獨立定位。唔會為每個街坊下載四份 GLB。

## 驗證

喺 afterlight 目錄，將 `GLB_DIR` 指向原片 GLB 所在資料夾。烘焙工具先驗四個原始 SHA-256，再逐位重建 143 幀。

```sh
node tools/hero/bake-reaction.mjs "$GLB_DIR" --check
node_modules/.bin/tsc --noEmit
node --test --test-concurrency=2 tests/{reaction-take,npc-impact,resident-guard,body-impact,resident-reaction-footing,resident-repeat-draw,resident-impact-turn,combo-contact,reply-contact,throw-impact-*}.test.mjs
```

新增測試涵蓋真實出拳事件、五次命中後的起身流程、逐幀旋轉及位置、打亂取樣順序及重複繪製。原有回歸另檢查高低模型、不同身形、30／60／120 Hz、地面接觸、反擊、手腳移動連續性同投擲物。以上屬 Node 骨架測試，唔代表 iPhone 真機畫面或流暢度驗收。
