# 皇朝區街坊對話及近戰

## 目標同驗收

依據主線 street-play 規格。玩家行近可見街坊可以交談，出拳、踢腿或掟中對方先觸發衝突。各招須有可預判前搖、有效期同收招，單招只可命中一次。格擋或及時閃避後可反擊，拉開距離、遮擋或離區會解除。玩家及街坊都可恢復，無血腥畫面。唔修改人物原有移動、骨架、路線進度、控制鍵或交通程式。

驗收以真正 Walker、Resident、Physics.sight 同固定時間步狀態為邊界。測試對話切換、按住鍵唔重複、攻擊各階段、近遠及背向判別、隔牆、格擋、閃避、兩種反擊按法、投擲擊中、多 NPC、脫離、回復、暫停、換人及換區清理。使用原遊戲新口岸路徑回歸，視覺及真機由整合後另驗。

## 串接約定

`createEncounters({physics,notice?})` 每個玩家一個。呼叫 `step(dt,player,people,input)`，輸入 talk、punch、kick、guard、dodge、counter 同可選 yaw，guard 係持續按下，其餘按下沿觸發。以 `onHit` 接可提物件事件。讀 `playerPose`、`npcPose(id)`、`hud` 及 `holds(id)`。每次只暫停正在回應嘅路人，不改路線。動作傳回 action、stage、phase、stagePhase、windupEnd、activeEnd、yaw。使用 60 Hz 模擬時鐘，30 或 120 Hz 呼叫仍獲一致時序。`cancel()` 解除當前互動，`reset()` 另回復玩家體力。

## 狀態及時序

stage 表示前搖 windup、有效段 active 或收招 recovery。phase 係全招進度，stagePhase 係當段進度，windupEnd、activeEnd 係兩個分界，全部以 0 至 1 表示。表內每格 1/60 秒，數值係遊戲設定，原始資料見 encounters-pose.ts。

| 動作 | 前搖 | 有效 | 收招 | 距離 m | 扣血 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 玩家出拳 strike | 10 | 5 | 15 | 1.38 | 14 |
| 踢腿 kick | 17 | 6 | 20 | 1.79 | 22 |
| 反擊 counter | 6 | 5 | 15 | 1.74 | 30 |
| 閃避 dodge | 5 | 13 | 13 | － | － |
| 街坊出拳 strike | 22 | 6 | 22 | 1.61 | 12 |

- 交談範圍 2.22 米，離開 2.56 米、超時 8 秒、開始動作、視線受阻或路人離場就停止。過路中、上車中及隱藏人物排除。按一次開始，第二次接下句，第三次結束。
- 普通攻擊要面向對方，起手鎖定最近合資格居民，出手再查高度、角度、距離及 Rapier 視線。每次只計一個目標一次命中。攻擊、反擊及對話連住 Resident 實例，換區出現同編號人物唔會食到之前嗰拳。投擲事件按編號、接觸位置、高度及視線覆核，每步同一人只收最大衝量一次。
- 面向攻擊格擋 2 格後生效，閃避只喺有效段避開。成功擋開或避開正面攻擊，hud.canCounter 開放 21 格，包括擋住嗰格。下一次 punch 或 counter 都可反擊。多人同格出手以距離、編號決定優先次序。重擊造成 24 格硬直，普通命中 17 格。
- 受擊先還手。超出 1.61 米連續 96 格、即時超過 4.8 米或視線受阻時停止。遠處被物件擊中只短暫反應。玩家初始 100 HP，街坊初始 60 HP，脫離後分別等 3.5 同 3 秒，再每 6 格回 1 點。倒地後玩家 114 格回到 40，街坊 96 格回到 30。倒地唔接受額外攻擊。
- 暫停、轉車或換區呼叫 cancel()，保留玩家 HP 並清理舊對象、動作、提示及未消化嘅輸入同投擲，已按住嘅掣要先放開。回到起點用 reset()。每步最多接受 0.25 秒，避免背景恢復後一次補完多招。

## 宿主最少對接

用 createThrowables({physics,ground:groundHeight,onHit:encounters.onHit})。每步先推進物件，再將同一批可見路人傳入 encounters.step(dt,player,people,input)。讀 encounters.playerPose 及 encounters.npcPose(resident.id) 取得姿勢。

Traffic 居民迴圈只喺 encounters.holds(person.id) 為假時調用 person.advance(...)。暫停時仍保留可見人物入 people 名單。重畫用傳回嘅動作、yaw 同進度覆蓋行路姿勢，保留路線。釋放後延續下一步，唔補行暫停咗嗰段時間。hud.locked 表示有未完成嘅動作，供按鍵優先次序使用。唔好將鎖定狀態換成角色推進、強制轉身或攝影機轉動。

## 驗證範圍

執行 node --test tests/encounters*.test.mjs。路線測試以 Traffic 產生嘅新口岸路人，按宿主預計採用嘅條件呼叫 Resident.advance，驗證停低、其他路人繼續同由原位恢復。額外隔離測試接入實際可提物件回呼，使用校舍、恆基花園、街具及停泊車輛嘅 285 個碰撞體，30、60、120 Hz 分別測試有牆同無牆。額外加設嘅牆只用來測遮擋。以上未包括主入口、骨架造型、瀏覽器畫面、iPhone 真機或發佈驗收。
