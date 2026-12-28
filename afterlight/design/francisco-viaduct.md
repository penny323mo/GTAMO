# 嘉思欄行車天橋 / Viaduto de S. Francisco

## Requirement

At Grand Lisboa the existing elevated asphalt has a black underside with no
thickness or bearing. Its horizontal stock walls stop as soon as the road
climbs. The opposite ramps overlap and some decorative trees pierce the deck.
Keep the same road graph, elevations, driveable ribbons and crossing routes.
Show the cantilevered underside, visible supports and open metal rails from
above and below. Represent the separately mapped glass link across Avenida de
Lisboa without creating a new route for the player.

## Acceptance and decision

- Use the actual WASM mitered edges and the existing grade map. Do not infer a
  new lane, close a fork, change portal grades or add driveable geometry.
  The four known ways must match together. A replacement, duplicate, moved
  vertex, grade change or incomplete local set falls back to the stock roads.
  Handle the glass link separately and only when its own way matches.
- Use one batched indexed mesh per active view. Up to 16,000 triangles near,
  up to 3,000 in the persistent backdrop, sharing one opaque vertex-colour
  material per mesh. Release through Avenue and Horizon. Preserve the coarse
  shell across a partial stream window and replace it only on full handoff.
- Recheck the real road and footway corridors at each support. Limit collision
  to ground foundations and stems. Head beams, overhead glass, the asphalt,
  road markings and railing must not form invisible walls across traffic.
  Probe the three-way diverge, carriageway lines and crossings below in the
  shipped district. Keep every unrelated bridge on its existing path.
- Keep uncropped 1060 × 636 WebKit before and after captures in the same order,
  with the existing district renderer, including failed views. Compare shadow,
  seams, lane openings and the street-level recognisability of this junction.
  No iPhone result, release view, road-scale certification or visual approval
  follows from an automated screenshot.

## Evidence and limitations

Checked on 2026-12-28 in Macao. City extract dated 2026-12-25, © OpenStreetMap
contributors, [ODbL 1.0](https://www.openstreetmap.org/copyright).
The [westbound approach](https://www.openstreetmap.org/way/183827690/history/18),
[return](https://www.openstreetmap.org/way/183827699/history/17),
[Praia Grande curve](https://www.openstreetmap.org/way/206853635/history/14)
and [Lisboa branch](https://www.openstreetmap.org/way/714482012/history/4)
were edited 2022-02-25 16:01:23 UTC. Widths 6.95 m and 3.80 m are game estimates
based on lanes. [Footway 192182411](https://www.openstreetmap.org/way/192182411)
carries layer 2 and an estimated 2.40 m width. The level is relative, with no
surveyed deck height. OSM dates are database dates.

The official spelling is 加思欄. [DSAT's 2024 traffic notice](https://www.dsat.gov.mo/dsat/news_detail.aspx?a_id=532A33DA76D7CAD96542E480E5B901C0)
names both branches and the return. [Notice 3743/2026](https://www.dsat.gov.mo/dsat/croad_detail.aspx?id=278561)
was issued on December 10 for maintenance of flexible delineators on the
nights of December 12–13. These are after the October imagery. The notice
provides no as-built alignment or completion survey.

|Commons study image|Capture per EXIF, local clock|Upload UTC|WGS84 east, north|True azimuth|Author and licence|
|---|---|---|---|---|---|
|[6A bus 2](https://commons.wikimedia.org/?curid=202369755)|2026-10-28 17:30:15|2026-10-28 13:24:45|113.544844, 22.190894|248.582°|LN9267, CC BY-SA 4.0|
|[6A bus 1](https://commons.wikimedia.org/?curid=202369756)|2026-10-28 17:30:13|2026-10-28 13:24:46|113.544853, 22.190894|243.184°|LN9267, CC BY-SA 4.0|
|[Lisboa stop](https://commons.wikimedia.org/?curid=202375036)|2026-10-28 17:23:48|2026-10-28 16:25:09|113.543800, 22.190422|93.287°|LN9267, CC BY-SA 4.0|
|[Grand Lisboa](https://commons.wikimedia.org/?curid=147927504)|2023-11-13 12:30:56|2024-05-01 11:43:08|113.544790, 22.190589|unknown|Kamfutiam Georgez, CC0|
|[Fortaleza](https://commons.wikimedia.org/?curid=137695456)|2023-09-16 15:20:34|2023-09-16 14:21:26|113.543664, 22.191189|161.457°|LN9267, CC BY-SA 4.0|

Original publication dates unknown. Dates of upload and edits above are not
capture dates. [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)
and [CC0](https://creativecommons.org/publicdomain/zero/1.0/).
The images inform a new procedural study of the chamfered fascia, streaked
soffit, pale steel guardrail and framed glazing. No photographs, crops or
textures are shipped. The race barriers visible in October are temporary.
Piers, longitudinal profiles, paint, structural depth and glass height are
approximations. Access to the elevated footway, stairs, lifts, doorways,
indoor links and surveyed clearance need separate evidence and gameplay work.
Other flyovers require individual evidence. In particular a two-node segment
with both ends at zero is not evidence of a raised span.

## Rodrigo Rodrigues turn under both approach spans

Reviewed 2026-12-28 (Macao). [Way 1125564093 v2](https://www.openstreetmap.org/way/1125564093/history/2)
in the 2026-12-25 PBF (SHA-256 `6e71567d04fb55ea667bf888b5b48dd37f9074f6d6e4afcd6f952420bf8ff175`,
© OpenStreetMap contributors, ODbL 1.0) connects 206824315 to 192182431.
The 38 nodes run from 2027471639 to 2027471647. The one-way tertiary road
has no layer tag and resolves to ground. It shares no node with either
of [183827690](https://www.openstreetmap.org/way/183827690) or
[183827699](https://www.openstreetmap.org/way/183827699), both layer 1
bridges. No mapped height limit, bus restriction, height sign on those
nodes or bus route relation for this turn was found. The 4.8 m tag belongs
to 208241286 on a different road.

[DSAT, 2020-12-16](https://www.gov.mo/zh-hant/news/356912/) describes a
temporary closure of the central U-turn near Av. de Lopo Sarmento de
Carvalho. [DSAT, 2024-11-18](https://www.dsat.gov.mo/bus/site/bus_croad_detail.aspx?a_id=B195E140694B8BEA544961B2F531CF05)
lists a 2.2 m restriction there for resurfacing on 2024-11-21 from 00:00
to 07:00. Neither notice establishes permanent clearance. The October
bus photo above faces away from this turn. A current sign, legal bus
access and surveyed dimensions remain unverified. No bus route, traffic
restriction, real-world clearance claim or release credit follows.

**Requirement.** The rigid game coach must not cut through the visible
viaduct on the nominal turn. Preserve the ground route, upper grades,
bearing contacts, guardrails, markings and the open fork. Use a local
variable-depth slab between supports in both render distances. The
underside is an estimated game fit, with no change to traffic or physics.

**Acceptance.** Sweep the larger of the measured vehicle and Motor
bounds along every mapped segment and across all changes of heading,
including the two junctions. Test the full body from ground through the
3.09 m chassis roof with 30 mm vertical tolerance against actual triangles
at both detail levels. Independently probe road height, slab continuity,
positive casting thickness, pier contact and the unchanged flanking
profiles. Preserve existing triangle and render-object limits. This
is a geometry regression on a reference path. It cannot certify arbitrary
steering, route feasibility for real buses, physical iPhone performance
or street likeness.
