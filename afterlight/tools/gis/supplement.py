"""Regenerate public/GEODATA.txt on stdout from the matching Geofabrik extract."""
from pathlib import Path
import hashlib
import json
import sys
from pack import osm,project,CRS,C,S,LICENCE,CREDIT
from plaza import SOURCE,WAYS as PLAZA
from cover import extract,MARKS,CHANNELS
from reclaimed_ground import contours

SOUTH={968963802,192179912,9762043,1024726895,1024726909,1024726910,1024726899,1024726898,192180025,
       770557470,708558323,543902198,231068755,376509790,346900285,1024726900,1024726904,1024726905,
       1024726906,1024726907,1024726908,673661077,1479297719,404194489,*range(1026990111,1026990118)}
WEST={192179913,192179994,422413329,422413327,192179929,192179934,378721696,192179915,605485397,422413308,422413309}
EAST={192179917,192179918,770372402,468000707,805212877,805212878,1029642990,770372401,192179981}
NEEDED=PLAZA|WEST|EAST|SOUTH
RELATIONS={6279959,10677169}
CROSSINGS={1942291743,8676728116,8676744418,8676744419,8676744420}
HEADER="""澳門夜行 • 地圖及地形來源

© OpenStreetMap contributors
https://www.openstreetmap.org/copyright
Database licence — Open Database License 1.0
https://opendatacommons.org/licenses/odbl/1-0/

The vector database is available free of charge under ODbL 1.0 in two parts.
1. Download macao.json.gz next to this file and decompress with gzip for the city.
2. Read the UTF-8 JSON below the marker in this file for the additional ways, land use, marine nodes and relations.
The vector layers are separate from the game software, artwork, height field and save data.

Source extract — https://download.geofabrik.de/asia/china/macau/
PBF replication timestamp — 2026-12-25T21:21:35Z
PBF SHA-256 — 6e71567d04fb55ea667bf888b5b48dd37f9074f6d6e4afcd6f952420bf8ff175
Changes include metric projection, feature selection, estimated heights and widths,
normalised traffic directions, coastline closure and a clipped section of the sea wall.
Coordinates in metres follow the base map. For local easting E and northing N,
x = C E + S N and z = S E - C N, with [C,S] in meta.rotation.
Closed rings omit their repeated final node. Way and relation keys are OSM IDs.
zoneB includes original longitude and latitude in ll, points in metres and road IDs
referencing macao.json.gz. Original closed ways retain their first node at the end
of ll and nodes. The metric rings omit that repeated node. reclaimedContours holds
clipped ground cover polygons in metres, with estimated road and building setbacks.
editTime and edited record OSM edits only. Neither establishes a photography date.

氹仔北岸地形 • Taipa ridge study
produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.
https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/DEM/resources/license/License-COPDEM-30.pdf
https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N22_00_E113_00_DEM/Copernicus_DSM_COG_10_N22_00_E113_00_DEM.tif
Tile SHA-256 — 074e13244e6da6745bcf76150fdc6e06f774140a7aac796785922fce962eacbb
The original surface model was sampled, filtered for roof spikes and clipped to
three hills for the distant landscape. All local features and lighting remain estimates.
No street photography is embedded. Unsuitable for navigation.

--- ODbL supplement / JSON ---"""

def zone_b(stamp):
    # Retain both the WGS84 snapshot and metre coordinates as used by the game.
    path=Path(__file__).resolve().parents[2]/'design/roma/zone-b/source.json'
    zone=json.loads(path.read_text(encoding='utf-8'))
    meta=zone['meta']
    if (meta['sha256'],meta['asOf'],meta['crs'],meta['rotation'])!=(SOURCE,stamp,CRS,[C,S]):
        raise ValueError('Mismatched Zone B extract')
    for way in zone['ways']:
        points=[project(*p) for p in way['ll']]
        if way['nodes'][0]==way['nodes'][-1]:
            if points[0]!=points[-1]:raise ValueError('Unclosed Zone B ring')
            points.pop()
        way['points']=points
    for node in zone['nodes']:
        node['point']=project(*node['ll'])
    return zone

def main(path):
    if hashlib.sha256(path.read_bytes()).hexdigest()!=SOURCE:
        raise ValueError('Expected the same OSM replication as the base map')
    reader=osm.io.Reader(str(path))
    stamp=reader.header().get('osmosis_replication_timestamp')
    reader.close()
    ways,relations,marks,crossings={},{},{},{}
    for o in osm.FileProcessor(str(path)).with_locations():
        if o.is_node() and o.id in MARKS:
            xy=project(o.location.lon,o.location.lat)
            marks[o.id]=dict(point=xy,version=o.version,editTime=str(o.timestamp),tags=dict(o.tags))
        if o.is_node() and o.id in CROSSINGS:
            tags=dict(o.tags)
            if tags.get('highway')!='crossing' or tags.get('crossing') not in ('traffic_signals','marked'):
                raise ValueError('Unexpected pedestrian crossing '+str(o.id))
            ll=(o.location.lon,o.location.lat)
            crossings[o.id]=dict(ll=ll,point=project(*ll),version=o.version,
                                 editTime=o.timestamp.isoformat().replace('+00:00','Z'),tags=tags)
        if o.is_way() and o.id in NEEDED:
            points=[project(n.lon,n.lat) for n in o.nodes]
            closed=points[0]==points[-1]
            if closed:points.pop()
            segment=o.id==543902198
            if segment:
                points=points[points.index((-257.11,263.47)):points.index((206.4,453.5))+1]
            ways[o.id]=dict(points=points,closed=closed,partial=segment,version=o.version,editTime=str(o.timestamp))
        if o.is_relation() and o.id in RELATIONS:
            members=[(m.ref,m.role) for m in o.members]
            if not all(m.type=='w' and m.ref in NEEDED for m in o.members):
                raise ValueError('Missing member for relation '+str(o.id))
            relations[o.id]=dict(members=members,version=o.version,editTime=str(o.timestamp))
    if ways.keys()!=NEEDED or relations.keys()!=RELATIONS:
        raise ValueError(str((NEEDED-ways.keys(),RELATIONS-relations.keys())))
    if marks.keys()!=MARKS:raise ValueError('Unresolved navigation mark')
    if crossings.keys()!=CROSSINGS:raise ValueError('Unresolved pedestrian crossing')
    payload=dict(meta=dict(sha256=SOURCE,asOf=stamp,crs=CRS,rotation=[C,S],licence=LICENCE,attribution=CREDIT),
                 landUse=extract(path),marks=marks,channels=CHANNELS,ways=ways,relations=relations,
                 pedestrianCrossings=crossings,zoneB=zone_b(stamp),reclaimedContours=contours(Path(__file__).resolve().parents[2]))
    print(HEADER)
    print(json.dumps(payload,ensure_ascii=False,separators=(',',':'),sort_keys=True))

if __name__=='__main__': main(Path(sys.argv[1]))
