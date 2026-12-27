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
sources={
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

def ref_for(name, way):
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
