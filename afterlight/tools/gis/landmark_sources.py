"""Dated observations. Rights are those of the reference, never a game asset."""
def photo(page, date, upload, lon=None, lat=None, angle=None, licence='CC BY-SA 4.0'):
    link='https://commons.wikimedia.org/'
    url=(link+'?curid='+str(page) if isinstance(page,int) else
         page if page.startswith('https:') else link+'wiki/File:'+page)
    return dict(url=url,captured=date,uploadedUTC=upload,published=None,
                lon=lon,lat=lat,cameraAzimuth=angle,licence=licence,inGame=False)

def reference(file,gap,works='缺少竣工後同角度核實',photos=()):
    return dict(file=file+'.md',gap=gap,works=works,reviewed='2026-12-27',photos=list(photos))

aerial=photo(186390581,'2026-03-18 14:59:29','2026-03-18T08:04Z',113.542883,22.187296,None,'CC0 1.0')
central=photo(186969705,'2026-03-20 11:29:43','2026-03-25T06:10Z',113.549215,22.185680,None,'CC0 1.0')
sun='交通事務局 3548/2026 · 12 月 16 至 31 日 18C01 附近重鋪行人路，未核實圍封及完工。https://www.dsat.gov.mo/dsat/croad_detail.aspx?id=278191'
light='交通事務局 2882/2026 · 仙德麗街等照明維修及 12 月 29 至 31 日夜間改道安排，未有完工相。https://www.dsat.gov.mo/dsat/croad_detail.aspx?id=276855'
bay='未核實站位改動及行人隧道工程完工後的白線和實際通行淨空'
east_lake_notice='交通事務局 3740/2026 說明 2026-12-18 湖東街近金銀島臨時搬運，不能確認改建或拆卸。https://www.dsat.gov.mo/dsat/croad_detail.aspx?id=278555'
from_ramp=photo(187224742,'2026-03-20 10:42:46','2026-03-27T17:13Z',113.542701,22.187673,None,'CC0 1.0')
arts_notice=('市政署 2026-07-01 公布藝園道路、園圃及圍欄優化。https://www.gov.mo/zh-hant/news/1248991/ '
             '2026-09-30 公布行人通道工程完成，局部拆欄、更新鋪面及增加約 1,100 平方米綠化。'
             '低亭高度、工程後外觀及通行淨闊待實測。https://www.gov.mo/zh-hant/news/1270410/')
arts_pan=photo(187225583,'2026-03-20 11:05:06','2026-03-27T17:25:51Z',113.545907,22.189395,None,'CC0 1.0')
sources={
    'artsWest':reference('roma/arts-shelters','西端亭靠近水池，單層銀板和屋頂箱體有近照，近照早於通道工程，無實測高度或用途',arts_notice,[
        photo(143140146,'2023-12-30 16:05:12','2023-12-30T14:16:57Z',113.545158,22.189031),
        photo(143140151,'2023-12-30 16:05:35','2023-12-30T14:17:01Z',113.545258,22.189214)]),
    'artsToilet':reference('roma/arts-shelters','JM22 名稱及位置已核對。當前開放狀態、牆面及出入口淨闊未核',arts_notice,[
        photo(143140148,'2023-12-30 16:05:05','2023-12-30T14:16:57Z',113.545136,22.189014),
        photo(143140239,'2023-12-30 16:08:49','2023-12-30T14:17:32Z',113.545831,22.189339),
        photo(187225582,'2026-03-20 11:05:11','2026-03-27T17:25:52Z',113.545907,22.189395,None,'CC0 1.0')]),
    'artsPlay':reference('roma/arts-shelters','遊樂區旁銀灰亭，有斜柱同形近照。藝園停車場節點不代表行車入口，內部功能未核',arts_notice,[
        photo(143140252,'2023-12-30 16:08:13','2023-12-30T14:17:38Z',113.545656,22.189417),
        arts_pan]),
    'artsEast':reference('roma/arts-shelters','東端亭只見部份入口、側牆及屋頂，機位、出入口淨闊及外立面細節仍有偏差',arts_notice,[
        photo(143140244,'2023-12-30 16:09:38','2023-12-30T14:17:34Z',113.545922,22.189500),
        photo(187225598,'2026-03-20 11:07:04','2026-03-27T17:26:06Z',113.545896,22.189768,None,'CC0 1.0'),arts_pan]),
    'ep6':reference('roma/west-gate','具名地塊及 8.8 米高度標籤已核對。由坡道只見部分石板牆、綠化、屋頂通風部件，背面、維修門及孔位待測',
        east_lake_notice,[from_ramp]),
    'westParcel':reference('roma/west-gate','無名、無實測高度，坡道護欄遮擋基部。小型構築物是否仍存在、用途和高度待核，暫估 3.2 米',
        east_lake_notice,[from_ramp]),
    'p4':reference('roma/west-gate','綠牌內容、弧形鋼架及玻璃已核對。欠工程後同視角相片、簷高、幕牆深度及地下動線實測',
        '公共建設局 2026-12-12 公布概念設計競賽，無法證明 P4 已翻新。https://www.gov.mo/zh-hant/news/1288619/',[
        photo(187224760,'2026-03-20 10:48:31','2026-03-27T17:13Z',113.542704,22.188246,None,'CC0 1.0'),
        from_ramp]),
    'sands':reference('roma/sands','北圓塔 61.8 米，南圓塔、落客簷及實體退台未有實測，欠近期同角度街景',
        '交通事務局 2026-09-04 孫逸仙大馬路近金沙臨時限行，未確認現況。https://www.dsat.gov.mo/dsat/croad_detail.aspx?id=276105',[
        photo('Macau_Fisherman%27s_Wharf_and_Sands_Macau_13-06-2025%281%29.jpg','2025-06-13 17:22:27','2025-06-13T15:15Z',113.560464,22.189006,262.05941770648),
        photo('Wongwt_%E6%BE%B3%E9%96%80%E9%87%91%E6%B2%99%E5%A8%9B%E6%A8%82%E5%A0%B4_%2817260783366%29.jpg','2015-02-07 12:17','2015-05-04T09:33Z',113.555297,22.191992,None,'CC BY-SA 2.0')]),
    'guia':reference('roma/guia','炮台平台約 90 米，塔身採 15 米，其他資料列 18.3 米。未取得山體實測高程及近期同角度攝影',
        '未核實維修竣工狀態及臨時設施。https://geomatics.dsscu.gov.mo/images/geographical_geodetic_control/tripoints2/AB07.jpg'),
    'yoho':reference('roma/yoho','封頂記錄指地上 18 層，仲量聯行指逾 70 米。女兒牆高度 72.1 米、落客層及橋樑細部屬估算',
        '未取得驗收後立面尺寸與同角度拍攝日期。https://www.yohogroup.com/hotel/YOHOTreasureIsland'),
    'amaralPortals':reference('roma/amaral-landing','出入口依據地下步道、樓梯與升降機定位，P4 屋頂及立面、玻璃角度及指示牌未有工程後量測',
        '2025-02-13 市政署公告分階段第三期優化工程，部分行人道及行人隧道維修，缺帶拍攝日期的完工近照。https://www.gcs.gov.mo/news/detail/zh-hant/N25BM6d97A'),
    'amaral':reference('roma/amaral','玻璃扇片、風塔、樹池及配色按多角度相片估算，缺最近完工後帶方位的同位實拍',
        '市政署 2026-10-07 公布部分綠化帶重整，計劃 10 月下旬完成，未見同角度竣工量測。https://www.gov.mo/zh-hant/news/1272086/'),
    'amizadeFuel':reference('roma/amizade-fuel','用地與頂篷輪廓不同，梁底、機位和後場為估算。缺 2026 年同角度近照及永久車流確認',
        '交通事務局 3075/2026 涉及上海街通往友誼大馬路的臨時管制，未能證明油站改建。https://www.dsat.gov.mo/dsat/croad_detail.aspx?id=277255',[
        photo(187278055,'2020-04-28 03:43:14','2026-03-28T12:19:45Z',113.547692,22.190354),
        photo(143143488,'2023-12-30 16:18:46','2023-12-30T14:57:51Z',113.547614,22.190139,32.770538330078125),
        photo(143143487,'2023-12-30 16:18:29','2023-12-30T14:57:51Z',113.547592,22.190164,100.1285506190823)]),
    'orient':reference('roma/landmark-plaza','裙樓 18.4 米、門廊及客房窗格為估值，未有娛樂場停運後正面量測',
        '博監局確認置地娛樂場在 2025-12-30 停止營運，酒店仍在名錄。交通事務局 3075/2026 涉及 10 月 23 日上海街及置地廣場兩側臨時管制。https://www.dsat.gov.mo/dsat/croad_detail.aspx?id=277255',
        [photo(187278078,'2020-04-28 03:43:26','2026-03-28T12:20:01Z',113.54850850005,22.1906475),
         photo(187278088,'2020-04-28 03:43:30','2026-03-28T12:20:06Z',113.548767,22.1907675),
         photo(187278092,'2020-04-28 03:43:34','2026-03-28T12:20:08Z',113.549036,22.190887)]),
    'clube':reference('roma/clube-militar','西廊後方、山花、側面簷口及各進深未實測，11、12 月工程後欠同角度實拍',
        '交通事務局 3667/2026 及 3445/2026，光纖及分道設施屬臨時工程。https://www.dsat.gov.mo/dsat/croad_detail.aspx?id=278407',
        [photo(195224722,'2026-07-02 17:17:01','2026-07-06T09:07Z',113.543983,22.191624),
         photo(151229785,'2024-08-06 17:20:26','2024-08-06T14:37Z',113.543839,22.192019,145.20417391304),
         photo(137695457,'2023-09-16 15:19:38','2023-09-16T14:21Z',113.544075,22.191825,142.70809168738),
         photo(137695454,'2023-09-16 15:21:18','2023-09-16T14:21Z',113.543725,22.191131,349.61962890625)]),
    'lakeview':reference('roma/lakeview','地塊及標籤高度已核對。29 與 30 層資料不一致，缺背面、轉角退台及屋簷實測，近照定位有偏差',
        '市政署 2026-10-07 公布亞馬喇部分綠化帶重整，未核實完工後街角及通道。https://www.gov.mo/zh-hant/news/1272086/',[
        photo(187224742,'2026-03-20 10:42:46','2026-03-27T17:13Z',113.542701,22.187673,None,'CC0 1.0'),
        photo(187224761,'2026-03-20 10:49:59','2026-03-27T17:13Z',113.544000,22.189120,None,'CC0 1.0'),
        photo(187224777,'2026-03-20 10:51:49','2026-03-27T17:14Z',113.543160,22.189086,None,'CC0 1.0'),
        photo(187226980,'2026-03-20 11:01:35','2026-03-27T17:45Z',113.543767,22.189131,None,'CC0 1.0'),
        photo(145592343,'2024-02-20 15:29:01','2024-02-20T14:02Z',113.543089,22.189383,241.63522355507)]),
    'kuong':reference('roma/kuong-fai','西側共牆、門框及地面折角深度未實測，北面被樹冠遮擋',
        '附近候車亭及電纜工程預計至 2027-01-03，未核實實際影響。https://www.dsat.gov.mo/dsat/croad_detail.aspx?id=278451',[
        photo(140954759,'2023-11-17 16:08:01','2023-11-17T11:43:14Z',113.551170,22.189033),
        photo(156205850,'2024-11-12 09:14:22','2024-12-04T06:36:23Z',113.551273,22.188363,None,'CC0 1.0'),
        photo(204704412,'2026-12-12 17:19:44','2026-12-12T15:20:11Z',113.551492,22.188464,292.9)]),
    'president':reference('roma/president-hotel','有蓋車道通視及門廊格距按照片估算，未有十二月份正面量測',
        '藝園路面工程 356 已列 2025-10 進度，最新門前實況仍待覆核。https://www.dsop.gov.mo/construction/4/356/',[
        photo(187228631,'2026-03-20 11:25:05','2026-03-27T18:12Z',113.547365,22.189938,None,'CC0 1.0'),
        *[photo(page,'2026-03-20 '+time,'2026-03-27T18:12Z',113.547747,22.189839,None,'CC0 1.0')
          for page,time in [(187228634,'11:25:11'),(187228632,'11:25:24'),(187228639,'11:25:36')]]]),
    'forum':reference('roma/lusophone','兩翼標高及外地台遮擋待量測，兩張定位照片只作歷史參照',
        '東鄰中級法院擴建工地，未核實完工後通行狀態。https://www.dsop.gov.mo/construction/1/295/',[
        photo(128431897,'2023-02-05 14:54:12','2023-02-05T14:24Z',113.538819,22.183017,173.64),
        photo(129648873,'2023-03-16 16:41:04','2023-03-16T15:30Z',113.536956,22.180469,52.08)]),
    'court':reference('roma/court','正門相片原拍日期、室外標高及擴建翼現況待覆核',
        '中級法院大樓擴建工程尚未核實竣工，施工地界不作已建樓宇。https://www.dsop.gov.mo/construction/1/295/',[
        photo('https://www.dsop.gov.mo/uploadfile/file/45b6e3197b55c9ad1af832f926a590a8.jpg',
              '2026-03-25 10:15:59',None,113.542250484,22.182212102,268.6,'公共建設局，僅供外觀對照'),
        photo(38241211,'2015-01-29 16:41:10','2015-02-06T13:01Z',licence='CC BY-SA 3.0')]),
    'central':reference('roma/central-audit','校門、住戶入口、轉角及沿街鋪面仍缺同批定向實拍'),
    'east':reference('roma/east-audit','需確認上層連接、樓梯出入口、地面淨高及最新行人動線'),
    'park':reference('roma/plaza-drives','地庫車口淨距、坡度及完工後鋪面未有實測','市政署改善四處車口和步道。https://www.gov.mo/zh-hant/news/1010912/'),
    'coast':reference('roma/kun-iam','雕塑側背、廊架密度和島身標高仍需多角度校準',photos=[
        photo('20260724_Centro_Ecum%C3%A9nico_Kun_Iam.jpg','2026-07-24 15:45:13','2026-09-21T07:55Z',113.5518722,22.1865278)]),
    'play':reference('roma-promenade','逐個遊具、棚架和鋪裝範圍尚未完成近距覆核'),
    'science':reference('roma/science-centre','欠側背近照與前地天幕標高','十月拍攝後圍封狀態未知',[
        photo('Macao_Science_Center_01-10-2026%281%29.jpg','2026-10-01 21:14:32','2026-10-02T03:04Z',113.556886,22.186850,191.85),
        photo('Macao_Science_Center_01-10-2026%282%29.jpg','2026-10-01 21:14:16','2026-10-02T03:04Z',113.556581,22.187311,155.56)]),
    'tower':reference('roma/macau-tower','結構剖面優先，舊機艙照片缺可靠方位及現況',photos=[
        photo('https://marchouliston.com/SE_Asia_2012/Fullsize_pics/2012_10_01/IMG_1267_edited-1.jpg','2012-10-01 12:07:14',None,licence='study only, no reuse')]),
    'venue':reference('roma/tower-venue','欠近期廣場實拍，展板為原創',photos=[
        photo('Macau_Tower_exterior_16-03-2023.jpg','2023-03-16 17:48:12','2023-03-16T15:17Z',113.538064,22.180594)]),
    'namVan':reference('roma/zone-b/nam-van-crossing','橋台、排水及防撞欄實物待查','交通事務局 1709/2026 · 綠化保養。https://www.dsat.gov.mo/dsat/croad_detail.aspx?id=274543'),
    'bridges':reference('straits','通道中心線可以重投影，縱斷面、車道闊度和現地通行規則需分橋核實'),
    'seaView':reference('roma/zone-b/seaview','高低差有據，騎樓底及入口仍需同一輪量度',sun),
    'mgm':reference('roma/west-audit','入口雨篷、高度基準及轉角色溫需補拍',sun,[central]),
    'wynn':reference('roma/west-audit','永利、萬利塔冠及簷篷標高未實測',light,[
        photo(194331422,'2026-06-22 20:12:21','2026-06-22T12:14Z',113.543533,22.189458,154.04),
        photo(191794990,'2026-05-11 19:28:30','2026-05-11T16:13Z',113.548339,22.187631,285.11)]),
    'arc':reference('roma/west-audit','短側主拱和落客入口須重拍',photos=[
        photo(191794935,'2026-05-11 19:28:23','2026-05-11T16:12Z',113.548211,22.187669,36.82)]),
    'star':reference('roma/west-audit','原照定位與凱旋門重疊，不可用於入口定點',photos=[
        photo(191794987,'2026-05-11 19:29:54','2026-05-11T16:13Z',113.548403,22.188461,349.17)]),
    'lake':reference('roma/wynn-lake','噴泉時間、招牌定位及燈飾需現場確認',light,[
        photo(187223579,'2026-03-20 11:01:18','2026-03-27T16:56Z',113.543767,22.189131,None,'CC0 1.0'),
        photo(186390583,'2026-03-18 14:59:26','2026-03-18T08:04Z',113.542883,22.187296,None,'CC0 1.0')]),
    'deck':reference('roma/zone-b/one-central-deck','店面、地台折角及服務口尺度未實測',sun,[
        photo(186351860,'2026-03-17 18:40:52','2026-03-17T15:19Z',113.54598,22.186265,None,'CC0 1.0')]),
    'oneCentral':reference('roma/zone-b/one-central','幕牆角度、燈帶及落客位需近照',sun,[central]),
    'homes':reference('roma/one-central-homes','分座轉角、平台後退與第七座平面仍有差異',sun,[
        central,photo(157397088,'2016-06-20 07:19','2025-01-01T02:50Z',113.544777,22.183136,None,'CC BY 2.0')]),
    'lisboa':reference('roma/grand-lisboa','塔冠、入口弧牆及框架需完工後多向實拍',bay,[aerial]),
    'hotel':reference('roma/lisboa-hotel','兩翼翻新外觀與門廊高度未確認','酒店公告東翼翻新。https://hotelisboa.com/media/',[aerial]),
    'station':reference('roma/ferreira-station','站位及連續雨篷寬度需竣工後實測',bay,[aerial]),
    'covers':reference('roma/largo-covers','玻璃上蓋伸入估算車道處需量度，未開地下通行',bay,[aerial]),
    'pavilion':reference('roma/lake-pavilions','車棚方向及白碗相符，柱網、入口和平台標高未有竣工圖',photos=[
        photo(193588901,'2026-06-09 15:15:09','2026-06-09T14:11Z',113.541411,22.182286,194.98),
        photo(129648873,'2023-03-16 16:41:04','2023-03-16T15:30Z',113.536956,22.180469,52.08)]),
    'boc':reference('roma/boc-macau','大堂轉角和地形基準需現地核實',bay,[aerial]),
}

# The survey review and the later works update have independent dates.
for key in ('artsWest','artsToilet','artsPlay','artsEast'):
    sources[key]['worksUpdate']=dict(
        agency='市政署 IAM',notice='https://www.gov.mo/zh-hant/news/1270410/',
        published='2026-09-30T19:04:00+08:00',openingPerNotice='2026-10-01',
        reviewed='2026-12-28',captured=None,inGame=False,
        use='工程事實覆核，無採用公告圖像或版面',
        gap='無四亭實測尺寸，局部拆欄、綠化邊界及鋪面逐段位置待測')


def ref_for(name, way):
    if name=='artsShelters':
        return {405596035:'artsWest',405596040:'artsToilet',405596045:'artsPlay',405596046:'artsEast'}[way]
    if name=='amaralPortals' and way==826813152:return 'p4'
    if name=='streets' and way in (164195448,667429625,1201888817,1418312721):
        return 'sands'
    if name in ('school','hangKei','streets','xian'):
        return 'central'
    if name=='coast':
        return 'coast' if way==231068755 else 'play'
    if name=='promenade':
        return 'play'
    if name=='casino':
        if way in (192179913,192179994):return 'arc'
        if way in (422413327,422413329):return 'star'
        if way in (192179915,605485397,605485398):return 'mgm'
        return 'wynn'
    return name
