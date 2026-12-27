# Kuong Fai · Alameda Dr. Carlos d’Assumpção

## Requirement and constraints

Replace the ten generic near-field shop panels and the distant fallback for office w347053145 with a single original resident model. A park-side view from both normal starts and a close oblique pedestrian view at each end of the frontage must distinguish its rose piers, uninterrupted central glass and punched edge bands. Keep the original park, both intersections and the party wall with w347053141 clear of new geometry. There is no evidence for particular current tenants, logos, signs, vehicle entrances or an interactive interior. Do not author those.

## Acceptance and architecture, before implementation

* Claim only the exact six ordered sites, surveyed height, kind, base, storeys and both names in this map. Omit on missing or conflicting records. Identical records never double the group or collision set. Reuse the six original wall segments.
* Model the actual skew, folded reveals, a deeper glass line, two-storey crown and entrance mullions as geometry. Height 86.7 m, no vertices outside the polygon. The nearest layer should make readable the separate jambs, sill, continuous vs ribbon glazing and recessed threshold. The roof and all main materials remain at range, with hysteresis for smaller members. No storefront generator, cloned flat photo or photo texture.
* Spend at most six batches, 30,000 near and 6,000 distant triangles. Keep the main silhouette fixed across distance, lighting, rain and cell changes. Dispose once even on repeat.
* Check both actual park launch cameras and two oblique corner cameras. Independently rerun the same near and far selection and static ray occlusion in the real Zone. Distinguish visibility through trees from visual acceptance. Capture the failing test first. Runtime integration belongs to Waterfront before its Horizon and local block claims are made.

## Identity and limits of the evidence

Reviewed 2026-12-27, Macau time. [OSM w347053145](https://www.openstreetmap.org/way/347053145), v9 edited 2024-10-02 03:59:58 UTC, is a 21-storey office building, height 86.7 m, base 0, 159–207 Alameda Dr. Carlos d’Assumpção. The 2026-12-25 21:21:35 UTC [Geofabrik snapshot](https://download.geofabrik.de/asia/china/macau/) has SHA-256 `6e71567d04fb55ea667bf888b5b48dd37f9074f6d6e4afcd6f952420bf8ff175`. The six vertices reproject to the precise local polygon in the shipped city. Its centroid is 22.1881782 N, 113.5503527 E, local (−256.366, 33.379), area 2,343.18 m². © OpenStreetMap contributors, [ODbL 1.0](https://www.openstreetmap.org/copyright). Keep the project's existing database attribution and distribution terms.

* The 55.20 m park elevation faces w208241209. North and south returns measure 42.45 m and meet w208241273 Rua Cidade de Coimbra and w820474485 Rua Cidade do Porto. The address nodes [506](https://www.openstreetmap.org/node/6277692107) and [505](https://www.openstreetmap.org/node/6277692113) set the respective longitudinal positions for the two original relief numerals. Their casting, supporting rail, door framing and colour are artistic estimates. The [2024 commercial register](https://bo.dsaj.gov.mo/bo/ii/2024/48/conservrca.asp?mobile=1) independently associates 181–187 on the Alameda with this office centre.
* Do not merge 13.6 m w347053141 光輝苑 along the shared 55.21 m rear edge. Keep the silver-blue 中土大廈 w347053137 across Coimbra separate. Bus stop n2165427703 lies at (−243.25, −9.18), north of the carriageway. The diamond windows behind [the 1A stop](https://commons.wikimedia.org/?curid=147314195) cannot be attributed to this office. The old surveyed bank node from 2017 cannot establish current occupancy.
* The [traffic notice of 2026-12-03](https://www.dsat.gov.mo/dsat/croad_detail.aspx?id=278451) covers shelter, bollard and cable work near 東南亞商業中心 from 2026-12-12 to 2027-01-03. The [Lot 12 government office project](https://www.dsop.gov.mo/construction/1/318/) is separate. Neither establishes a changed footprint or permanent new frontage here.

### Photographic cross-check

Times under capture are the file’s original camera clock. Their offsets were not independently established. Upload and most recent Commons description revision are UTC, read separately on 2026-12-27. Independent first publication dates are unknown for all rows. Coordinates are as recorded, not survey fixes. An absent image heading is unknown. Direction to site is a derived bearing to the footprint centroid, not an observation of the optical axis.

| File and author | Capture | Upload UTC | Description revision UTC | Camera lat, lon / true heading if recorded / bearing to site | Evidence and use |
| --- | --- | --- | --- | --- | --- |
| [140954759 · Dinkun Chen](https://commons.wikimedia.org/?curid=140954759), CC BY-SA 4.0 | 2023-11-17 16:08:01 | 2023-11-17 11:43:14 | 2025-05-27 01:09:49 | 22.189033, 113.551170 / unknown / 221.7° | Rose structural grid, reflective centre, banded end and two-storey upper lights beside the silver-blue neighbour. Historical detail. |
| [156205850 · JohnLEE Brothers](https://commons.wikimedia.org/?curid=156205850), CC0 | 2024-11-12 09:14:22 | 2024-12-04 06:36:23 | 2026-02-22 12:09:23 | 22.188363, 113.551273 / unknown / 257.8° | Upper park-facing grid and short windows on both outer bays. Historical detail, partial occlusion. |
| [204704412 · LN9267](https://commons.wikimedia.org/?curid=204704412), CC BY-SA 4.0 | 2026-12-12 17:19:44 | 2026-12-12 15:20:11 | 2026-12-12 17:22:19 | 22.188464, 113.551492 / 292.9° / 254.9° | Recent oblique background confirms the banded mass between the oval-window and silver neighbours. Camera heading differs by 38°, so no dimensions were read from it. |
| [147314195 · LN9267](https://commons.wikimedia.org/?curid=147314195), CC BY-SA 4.0 | 2024-04-12 16:32:25 | 2024-04-12 14:10:52 | 2026-12-07 16:05:32 | 22.188608, 113.550553 / 284.6° / 203.4° | Negative control on the other side of Coimbra. No diamond windows or shop graphics used. |

These publicly viewable files were research references only. No source image, crop, pixel sampling, sign, branded material or texture is distributed. The ten-bay reading, masonry thickness, metal finish, side and rear details, roof treatment and two lower levels are estimates from limited views. Close views of each entrance and the full Porto side are still missing. Do not count this model as an accepted real-street segment.

## Verification on the isolated application

The absent module failed first. Adding the two number plates exposed the first digit behind the Porto stone pier. A failing off-centre ray on both sides of the plaque was added before changing the jamb. Six tests cover exact adoption, six collision walls, geometry, player frusta, LOD, disposal and both end addresses. Seven court tests were run alongside them.

The independent integration probe uses a private Waterfront wiring copy, the 59° 1902×1170 game camera, real street and park geometry, Rapier capsule clearance and an 11×11 stratified ray grid. For each view count rays whose first opaque static hit belongs to this group, divided by grid rays intersecting the group in isolation. The park windows are fixed from the preceding 156×96 city survey, x=0–47/y=0–41 and x=127–155/y=0–40. Both corner views use the entire frame.

| Pose | Camera input | Visible / eligible rays | Stone / glass first hits |
| --- | --- | ---: | ---: |
| Garden | Unmodified garden walk | 57 / 121 | 14 / 23 |
| Alameda | Unmodified alameda walk | 19 / 117 | 7 / 10 |
| Coimbra | (−232.8, 4.22), yaw −0.844154, pitch −0.1 | 65 / 66 | 49 / 7 |
| Porto | (−231.6, 65.6), yaw −2.356194, pitch −0.1 | 44 / 58 | 26 / 11 |

All four player locations and chase arms were clear. The north park entrance is heavily occluded by existing trees. Departure through two non-resident zones and return kept this group mounted without generic shop anchors, local solids or a distant replacement for the same ID. Draws and triangles are 4 / 17,928 near, 3 / 13,272 intermediate and 2 / 5,530 far. This is static geometry evidence. It does not establish human recognition, traffic-time visibility, browser lighting, performance, or physical iPhone acceptance.
