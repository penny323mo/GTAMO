# 皇朝西側酒店群

## Requirement
A single stream-safe west district for the actual Rua de Roma projection. Preserve the massing and street openings of Macau's L'Arc, StarWorld, Wynn + Encore and MGM. Keep their skyline readable out to 1.4 km. Original geometry only, no logos, third-party imagery, cloned game art, remote requests, copied materials or synthetic survey claims. Real-world street acceptance increment 0.

## Baseline and decision
At d6bdf22 the old sightline module includes Encore. Its extrusion alone overlaps the unnamed-height Encore Tower envelope. The resident map query covers 220 m from each section edge, the game camera ends at 650 m and the fog reaches 192 m. A site-aware fallback must therefore use the exact attributed map anchors, maintain normal depth testing and share the host's camera. The owner of engine.ts must move its far plane past 1.4 km, e.g. 1.8 km. Remove only the matching Encore call and ID from the old sightline pass. Keep Sands. Create this group once per Zone, including views outside Rua de Roma. Exclude westIds everywhere before building ordinary footprints. Preserve original routing, ground and the worker's data. Existing Avenue owns the asphalt, traffic and crossings.

## Acceptance criteria
1. Nine exclusive building IDs at exact stamped projection coordinates. The shared Wynn ground perimeter and its open court must match the two measured rings of OSM multipolygon 6279959. Never add podium to tower height. Preserve the two real tower directions and their different crowns.
2. Real silhouettes have contrasting wave tiers, independent arc and fan-window geometry, a U-shaped StarWorld tower, the two bronze curtain-wall ribbons and tiered podium trim. Real pedestrian-scale doors, piers, glazing, shaded rebates, canopies and lobby panels stand at the road approaches. Preserve road centrelines and existing portals.
3. Primary skyline remains visible at 1400 m with no near detail when distant. No new fetches, standard PBR, indexed geometry, outward normals and stable UVs. At most 12 far and 32 near batches. Fewer than 32000 far and 120000 near visible triangles. Target below 22 MiB authored geometry and texture storage. Stable buffers for 600 camera positions, release resources exactly once. Distinguish headless WebGL2, WebGPU and genuine iPhone testing.
4. Build TypeScript and run Node regression tests. Inspect real projected streets, multiple bearings, at least one rain/night pose and a 1.4 km witness. Prove independently replayable patch and exclusion list. All styling and portal locations not confirmed by measured site survey remain provisional.

## Survey register · reviewed 2026-12-26 in Macau

### Geometry, co-ordinates and exclusions

© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). [Geofabrik Macau extract](https://download.geofabrik.de/asia/china/macau/), replication 2026-12-25T21:21:35Z. The source PBF SHA-256 is `6e71567d04fb55ea667bf888b5b48dd37f9074f6d6e4afcd6f952420bf8ff175`. All shared payloads of the full source map and shipped compressed map compare equal, including 11,955 buildings and 7,620 roads. The runtime pack also includes land and its synthetic closure metadata. Keep map attribution visible and retain GEODATA.txt.

Bounds below use the midpoint of each projected bounding box. Longitude precedes latitude. Bearing is clockwise from true north at the Rua de Roma project origin (113.5525348, 22.1893276). The inverse game rotation is east = 0.92670755x + 0.37578334z, north = 0.37578334x − 0.92670755z followed by tools/gis/pack.py unproject. Heights are the tagged values above local ground. Density and floor spacing are artistic estimates. These points describe buildings. Camera locations and entrance measurements require separate evidence.

| Exclusive way | Role | Midpoint x,z in m | Longitude, latitude | Range and bearing | Top in m |
| --- | --- | --- | --- | --- | --- |
| 192179913 | 凱旋門 podium | −409.04, −78.41 | 113.5485733, 22.1885956 | 416 m · 259° | 52.0 |
| 192179994 | 凱旋門 shaft | −400.38, −73.55 | 113.5486689, 22.1885844 | 407 m · 258° | 213.8 |
| 422413329 | 星際 lower volume | −411.18, −216.28 | 113.5480517, 22.1897422 | 465 m · 276° | 88.3 |
| 422413327 | 星際 upper U | −411.81, −206.00 | 113.5480835, 22.1896540 | 460 m · 275° | 162.5 |
| 192179929 | 永利 | −670.42, −149.84 | 113.5459642, 22.1883063 | 687 m · 261° | 94.5 |
| 192179934 | 萬利 Encore | −516.43, −38.47 | 113.5477539, 22.1878969 | 518 m · 252° | 177.5 |
| 378721696 | Encore envelope | −512.40, −37.58 | 113.5477933, 22.1879031 | 514 m · 252° | Unknown |
| 192179915 | 美高梅 podium | −577.24, 185.52 | 113.5480237, 22.1858160 | 606 m · 230° | 20.3 |
| 605485397 | 美高梅 tower | −560.98, 219.80 | 113.5482947, 22.1855843 | 603 m · 227° | 120.0 |

Only those nine ways belong to westIds. [Wynn's OSM multipolygon](https://www.openstreetmap.org/relation/6279959) has a 23.1 m podium. Outer 422413308 and inner 422413309 are constituent rings. The runtime building list omits that relation, so the generator restores both projected rings with an open court. The 1.14 m step atop the low Encore envelope is estimated. Leave unrelated 1418312719 and Sands ways 164195448, 667429625, 1201888817 with their current owners. The exact ordered rings identify portal edges. An incomplete tile or a changed vertex order falls back to the audited projection pending a new survey.

### Address and architectural cross-checks

- [MGTO 凱旋門](https://www.macaotourism.gov.mo/zh-hant/accommodation/l-arc-hotel-macau) and the [hotel location](https://www.larcmacau.com/index.php/zh-tw/location-tw) anchor the main approach on 城市日大馬路 278 號. Its licensed hotel floors cover only part of the high-rise. The mapping from the spoken name 海船門 to 凱旋門 remains provisional.
- [MGTO 星際](https://www.macaotourism.gov.mo/zh-hant/accommodation/starworld-hotel) gives 仙德麗街 338 號. [Hotel](https://www.starworldmacau.com/buswifi/en) and [architect](https://roccostudio.com/portfolio-item/star-world-macau/) corroborate the identity. Floor counts differ between the map and architect. Use absolute tagged heights, the blue U-shaped tower, red side returns and pale street screen. The two modelled approaches remain estimates.
- [MGTO 永利](https://www.macaotourism.gov.mo/zh-hant/accommodation/wynn/?class=0) locates the complex between 沙格斯大馬路, 城市日大馬路 and 仙德麗街. The [operator report, page 5](https://cdn.wynnresorts.com/image/upload/v1745933218/visitwynn_pdfs_files/Wynn-Resorts-Sustainability-Report-2018.pdf#page=5) provides historical context for the two bronze forms.
- [MGTO 美高梅](https://www.macaotourism.gov.mo/zh-hant/accommodation/mgm-macau) gives 孫逸仙大馬路 1101 號. The [operator overview](https://static.mgm.mo/pdf/2020/offers/corporate-events-mgm-macau-sales-kit-tcen.pdf#page=1) supports three offset wave bands. Their exact setbacks and the gold lobby ribs are estimates. OSM check_date 2025-03-15 is a map review date.
- All official pages are for identification and visual comparison. Photo capture dates within those pages and reproduction rights were not established. No content from those pages ships in the game.

### Junctions and active works

City data has paired one-way alignments. 仙德麗街 Rua Cidade de Sintra meets 城市日大馬路 Avenida 24 de Junho at shared nodes (113.5475248, 22.1900552) and (113.5476002, 22.1897655). The 城市日前地 pair reaches (113.5485163, 22.1872699) and (113.5486711, 22.1873284). 倫斯泰特大馬路 Avenida Sir Anders Ljungstedt meets 聖德倫街 at (113.5485965, 22.1893630). The nine checked ways are 819799018, 1476224885, 1476224886, 819664361, 820474487, 893983709, 819799017, 1476224888, 819061621. The clearance test samples 2,340 centreline points with a 0.31 m allowance. It covers permanent hotel boundaries only. The shared Avenue pass retains all junctions and markings.

- [DSAT 3339/2026, issued 2026-11-06](https://www.dsat.gov.mo/dsat/croad_detail.aspx?id=277795) schedules restricted traffic for road works near StarWorld on the inner lane of 仙德麗街 from 2026-11-23 to 2027-03-31 and 城市日大馬路 from 2026-12-28 to 2027-01-23. The second stage was still upcoming on review day.
- [DSAT 2882/2026, issued 2026-09-29](https://www.dsat.gov.mo/DSAT/croad_detail.aspx?id=276855) covers selected overnight lighting work near Wynn, including 2026-12-29 through 31 from midnight to 07:00. Review day is outside the listed December windows.
- [DSAT 3384/2026, issued 2026-11-10](https://www.dsat.gov.mo/DSAT/croad_detail.aspx?id=277863) scheduled railing work by 倫斯泰特大馬路. [DSAT 3557/2026, issued 2026-11-26](https://www.dsat.gov.mo/dsat/croad_detail.aspx?id=278221) concerned loading access near L'Arc. Both windows ended 2026-12-09. Completion and current barrier positions remain unverified.
- Preserve mapped permanent geometry until dated, geolocated observations identify the works. Temporary lane closures, current signs and the final railing arrangement remain outside this visual patch.

### Dated public references

Reviewed 2026-12-26. Capture values are the date fields declared on each file page, retained at source precision without inferring local time zones. Upload columns record the first Commons history entry in UTC. Separate publication dates, camera GPS coordinates and camera azimuths are unknown. A tower midpoint is never substituted for a camera location. All images were inspected only for reference. No pixels, textures, signs or logos were imported. Licence labels were read from each file's own licence template.

| File and creator | Declared capture | First upload UTC | Licence | Use and uncertainty |
| --- | --- | --- | --- | --- |
| [凱旋門 · LN9267](https://commons.wikimedia.org/wiki/File:L%27Arc_Macau_11-05-2026.jpg) | 2026-05-11 19:28:23 | 2026-05-11 16:12 | CC BY-SA 4.0 | Seven arches and entrance vaults, predates road works |
| [星際 · LN9267](https://commons.wikimedia.org/wiki/File:StarWorld_Hotel_11-05-2026.jpg) | 2026-05-11 19:29:54 | 2026-05-11 16:13 | CC BY-SA 4.0 | Blue bands and distinct lower returns, predates road works |
| [永利 · Yumeto](https://commons.wikimedia.org/wiki/File:20251231_Wynn_Macau.jpg) | 2025-12-31 17:59:21 | 2026-11-15 05:12 | CC BY-SA 4.0 | Bronze curve and setback, older capture despite recent upload |
| [澳門美高梅 · LN9267](https://commons.wikimedia.org/wiki/File:MGM_Macau_09-07-2024.jpg) | 2024-07-09 16:04:24 | 2024-07-09 14:39 | CC BY-SA 4.0 | Historical curved lobby and upper bands |
| [凱旋門 · Max-Leonhard von Schaper](https://commons.wikimedia.org/wiki/File:L%27Arc_Casino_Macau.jpg) | 2013-11-30 23:08:23 | 2013-11-30 15:09 | CC BY-SA 3.0 | Historical tower silhouette only |
| [星際 · WiNG](https://commons.wikimedia.org/wiki/File:Hotel_Overview_20080629_large.jpg) | 2008-06-29 | 2008-07-01 14:22 | CC BY 3.0 | File rotation dated 2011-12-19 is a revision |
| [永利及萬利 · OJ-JP](https://commons.wikimedia.org/wiki/File:Wynn_Macau_and_Encore.jpg) | 2018-06-16 | 2023-01-02 04:23 | CC BY-SA 4.0 | Historical tower pair |
| [美高梅入口 · WiNG](https://commons.wikimedia.org/wiki/File:MGM_Grand_Macau_Main_Enterance.jpg) | 2008-06-29 | 2008-07-02 08:48 | CC BY 3.0 | Historical vestibule only |
| [Rejected location · Qrzzzz](https://commons.wikimedia.org/wiki/File:Golden_Lion_Statue_at_MGM_Macau_main_entrance,_Macau,_August_2025.jpg) | 2025-08-20 | 2026-01-28 16:32 | CC BY-SA 4.0 | The author identifies MGM Cotai. Excluded despite the filename |

### Verification boundary

The far view uses projected buildings and the host sky with a 1,850 m clip, looking from (845, 115, 7) toward (−555, 75, 7). Its horizontal range is 1,400 m. The fixture isolates the district to test visibility across an empty sea tile. Nearby street fixtures stream the real city and retain the original camera depth tests. Ordinary land detail still ends at the worker limit in some elevated views. The standing start is a separate production-bundle route test. Actual walking indoors, precise entrance positions, device frame rate, thermal behaviour and final visual approval remain open. Street survey credit stays at zero.
