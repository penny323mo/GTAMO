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
NAM_VAN={484211669,655072301,655139190,655139192,655139194}
TOWER={1546674399,848199020,848284268,64933979,64933974,231074561,848199018,848199019,
       848199021,848199022,848199023,848977869,848977870,848977871,848977872,848977873,
       848977874,848977876,848977877}
SCIENCE={192179996,192180039}
FERREIRA={792954599,792954600,792954601,792954602,751920612}
LISBOA={192182406,1035510714,1035510715,1313391925}
BAYS={2165427430,2914195640,2914195641,2914195642,2914195643,3007408037,7474858434,
      7474858435,7474858436,7474858437,7644921490,7644921491,7644921492,7644921493}
APPROACH={3761479450,7029028733,4063022887}
COVERED={676039937,676039938}
NEEDED=PLAZA|WEST|EAST|SOUTH|NAM_VAN|TOWER|SCIENCE|LISBOA|FERREIRA|COVERED|{1072953222,192179902,192179905}
RELATIONS={6279959,10677169,7588101,21176879,10366309,2590433,11551012,13857747}
ARTS={2917006405,518471408}
CIDADE={1942291770,3761482572}
SIGNALS=ARTS|CIDADE
LAKE_TREES={9459090236,9459090237,9459090238,9459090239,9459090246,9459090247}
LAKE_ROWS={1025960468,1025960469,1025960470}
LAKE_SCRUB=1312959441
LAKE_GEOMETRY={**{i:('natural','tree_row',False) for i in LAKE_ROWS},
               LAKE_SCRUB:('natural','scrub',True),1300555546:('landuse','forest',True),
               1461842507:('highway','footway',False)}
ISLAND=1065579453
YARDS={1265047723,1265047725,275266744}
AMIZADE_FUEL=572077909
CROSSINGS={1942291743,8676728116,8676744418,8676744419,8676744420}
HEADER="""GTAmo • 地圖及地形來源

© OpenStreetMap contributors
https://www.openstreetmap.org/copyright
Database licence — Open Database License 1.0
https://opendatacommons.org/licenses/odbl/1-0/

The vector database is available free of charge under ODbL 1.0 in two parts.
1. Download macao.json.gz next to this file and decompress with gzip for the city.
2. Read the UTF-8 JSON below the marker in this file for the additional ways, land use, landmark and marine nodes and relations.
The vector layers are separate from the game software, artwork, height field and save data.

Source extract — https://download.geofabrik.de/asia/china/macau/
PBF replication timestamp — 2026-12-25T21:21:35Z
PBF SHA-256 — 6e71567d04fb55ea667bf888b5b48dd37f9074f6d6e4afcd6f952420bf8ff175
Changes include metric projection, feature selection, estimated heights and widths,
normalised traffic directions, coastline closure and a clipped section of the sea wall.
For Nam Van Lake, relation 7588101 shares one edge with land 1. The game follows
the rest of outer way 484211669 there and retains all four inner rings as land.
Coordinates in metres follow the base map. For local easting E and northing N,
x = C E + S N and z = S E - C N, with [C,S] in meta.rotation.
Closed rings omit their repeated final node. Way and relation keys are OSM IDs.
zoneB includes original longitude and latitude in ll, points in metres and road IDs
referencing macao.json.gz. Original closed ways retain their first node at the end
of ll and nodes. The metric rings omit that repeated node. reclaimedContours holds
clipped ground cover polygons in metres, with estimated road and building setbacks.
busBays records the fourteen mapped A to E boarding points on the surveyed platforms.
approaches records venue parking portals and a crossing of unknown marking type.
artsCrossings distinguishes the northern traffic signal from the southern crossing.
cidadeRefuge links the island outline to two separate signal crossings.
lakesideLink preserves three tree rows, six tree locations and scrub and forest boundaries and a footway.
lakeYards identifies the three mapped lots near the tower, preserving access tags.
amizadeFuel records the service lot boundary. The canopy dimensions are estimates.
These complete metric rings omit the repeated closing node recorded in ll and nodes.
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
    ways,relations,marks,crossings,landmarks={},{},{},{},{}
    bays,approaches={},{}
    planting,trees={},{}
    arts,signals,island,yards,fuel={},{},{},{},{}
    for o in osm.FileProcessor(str(path)).with_locations():
        if o.is_node() and o.id in LAKE_TREES:
            if o.tags.get('natural')!='tree':raise ValueError('Changed tree '+str(o.id))
            ll=(o.location.lon,o.location.lat)
            trees[o.id]=dict(ll=ll,point=project(*ll),version=o.version,
                             editTime=o.timestamp.isoformat().replace('+00:00','Z'),tags=dict(o.tags))
        if o.is_way() and o.id in LAKE_GEOMETRY:
            ll=[(n.lon,n.lat) for n in o.nodes]
            nodes=[n.ref for n in o.nodes]
            closed=nodes[0]==nodes[-1]
            key,value,is_ring=LAKE_GEOMETRY[o.id]
            if closed!=is_ring or o.tags.get(key)!=value:
                raise ValueError('Changed planting '+str(o.id))
            planting[o.id]=dict(ll=ll,nodes=nodes,points=[project(*p) for p in (ll[:-1] if closed else ll)],
                                partial=False,closed=closed,version=o.version,editTime=str(o.timestamp),tags=dict(o.tags))
        if o.is_node() and o.id in SIGNALS:
            ll=(o.location.lon,o.location.lat)
            tags=dict(o.tags)
            if o.id==2917006405:
                if tags.get('highway')!='traffic_signals':raise ValueError('Changed Arts signal')
            elif (tags.get('highway'),tags.get('crossing'))!=('crossing','traffic_signals'):
                raise ValueError('Changed crossing '+str(o.id))
            group=arts if o.id in ARTS else signals
            group[o.id]=dict(ll=ll,point=project(*ll),version=o.version,
                             editTime=o.timestamp.isoformat().replace('+00:00','Z'),tags=tags)
        if o.is_way() and (o.id in (ISLAND,AMIZADE_FUEL) or o.id in YARDS):
            ll=[(n.lon,n.lat) for n in o.nodes]
            nodes=[n.ref for n in o.nodes]
            tags=dict(o.tags)
            if o.id==ISLAND:
                group,key,value=island,'area:highway','traffic_island'
            elif o.id==AMIZADE_FUEL:
                group,key,value=fuel,'amenity','fuel'
                if tags.get('height')!='6.4' or 'building' in tags:
                    raise ValueError('Changed Amizade fuel parcel')
            else:
                group,key,value=yards,'amenity','parking'
            if tags.get(key)!=value or nodes[0]!=nodes[-1] or len(nodes)<4:
                raise ValueError('Unexpected parcel '+str(o.id))
            group[o.id]=dict(ll=ll,nodes=nodes,points=[project(*p) for p in ll[:-1]],
                             partial=False,closed=True,version=o.version,editTime=str(o.timestamp),tags=tags)
        if o.is_node() and (o.id in BAYS or o.id in APPROACH):
            ll=(o.location.lon,o.location.lat)
            keys={'name','highway','public_transport','amenity','local_ref','asset_ref','shelter','crossing'}
            tags={k:v for k,v in o.tags if k in keys}
            points=bays if o.id in BAYS else approaches
            points[o.id]=dict(point=project(*ll),ll=ll,tags=tags,version=o.version,editTime=str(o.timestamp))
        if o.is_node() and o.id==7914304898:
            ll=(o.location.lon,o.location.lat)
            tags={k:v for k,v in o.tags if k in ('name','height','man_made','tower:type')}
            landmarks[o.id]=dict(ll=ll,point=project(*ll),version=o.version,editTime=str(o.timestamp),tags=tags)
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
            if o.id in FERREIRA or o.id in LISBOA or o.id in COVERED:
                keys={'area','highway','covered','bus','oneway','foot','name','public_transport','building'}
                ways[o.id]['tags']={k:v for k,v in o.tags if k in keys}
            if o.id in TOWER or o.id in SCIENCE:
                keys={'height','min_height','building:part','building:material','description','roof:direction'}
                ways[o.id]['tags']={k:v for k,v in o.tags if k in keys}
        if o.is_relation() and o.id in RELATIONS:
            members=[(m.ref,m.role) for m in o.members]
            if not all(m.type=='w' and m.ref in NEEDED for m in o.members):
                raise ValueError('Missing member for relation '+str(o.id))
            if o.id==7588101 and (dict(members)!={wid:'outer' if wid==484211669 else 'inner' for wid in NAM_VAN}
                                   or o.tags.get('water')!='lake' or len(members)!=5):
                raise ValueError('Unexpected Nam Van Lake outline')
            keys={'type','name','name:zh','name:pt','building','building:levels','height','min_height',
                  'leisure','water','natural','amenity','landuse'}
            tags={k:v for k,v in o.tags if k in keys}
            relations[o.id]=dict(members=members,version=o.version,editTime=str(o.timestamp),tags=tags)
    if bays.keys()!=BAYS or approaches.keys()!=APPROACH:raise ValueError('Missing approach node')
    if ways.keys()!=NEEDED or relations.keys()!=RELATIONS:
        raise ValueError(str((NEEDED-ways.keys(),RELATIONS-relations.keys())))
    if landmarks.keys()!={7914304898}:raise ValueError('Missing Macau Tower')
    if marks.keys()!=MARKS:raise ValueError('Unresolved navigation mark')
    if crossings.keys()!=CROSSINGS:raise ValueError('Unresolved pedestrian crossing')
    if arts.keys()!=ARTS or signals.keys()!=CIDADE or island.keys()!={ISLAND} or yards.keys()!=YARDS:
        raise ValueError('Missing Arts, Cidade or lake record')
    if fuel.keys()!={AMIZADE_FUEL}:raise ValueError('Missing Amizade fuel parcel')
    if trees.keys()!=LAKE_TREES or planting.keys()!=LAKE_GEOMETRY.keys():
        raise ValueError('Missing lakeside planting')
    meta=dict(sha256=SOURCE,asOf=stamp,crs=CRS,rotation=[C,S],licence=LICENCE,attribution=CREDIT)
    payload=dict(meta=meta,artsCrossings=arts,cidadeRefuge=dict(meta=meta,signals=signals,ways=island),lakeYards=yards,amizadeFuel=fuel,
                 lakesideLink=dict(ways=planting,nodes=trees),
                 landUse=extract(path),marks=marks,landmarks=landmarks,channels=CHANNELS,ways=ways,relations=relations,
                 busBays=bays,approaches=approaches,
                 pedestrianCrossings=crossings,zoneB=zone_b(stamp),reclaimedContours=contours(Path(__file__).resolve().parents[2]))
    print(HEADER)
    print(json.dumps(payload,ensure_ascii=False,separators=(',',':'),sort_keys=True))

if __name__=='__main__': main(Path(sys.argv[1]))
