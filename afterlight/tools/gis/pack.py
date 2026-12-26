"""Compile the per-region OpenStreetMap data into an attributed, local metric map."""
from math import hypot
from pyproj import Transformer
from pyproj.enums import TransformDirection

ORIGIN = (113.5525348, 22.1893276)
CRS = f'+proj=tmerc +lat_0={ORIGIN[1]} +lon_0={ORIGIN[0]} +k=1 +datum=WGS84 +units=m'
_projection = Transformer.from_crs('EPSG:4326', CRS, always_xy=True)
_e, _n = _projection.transform(113.5536438, 22.1897464)
C, S = _e / hypot(_e,_n), _n / hypot(_e,_n)

def rotated(e, n):
    return (round(C*e + S*n,2), round(S*e - C*n,2))

def project(lon, lat):
    return rotated(*_projection.transform(lon,lat))

def unproject(x, z):
    return _projection.transform(C*x+S*z,S*x-C*z,direction=TransformDirection.INVERSE)

import argparse, hashlib, json, re
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
import osmium as osm

DRIVE={'primary','secondary','tertiary','residential','unclassified','service','living_street','trunk',
       'primary_link','secondary_link','tertiary_link','trunk_link','motorway','motorway_link','busway'}
WALK={'footway','pedestrian','steps','cycleway','path'}
YES={'yes','1','true'}
CREDIT='© OpenStreetMap contributors'
LICENCE='ODbL 1.0 https://opendatacommons.org/licenses/odbl/1-0/'

def number(value, default=None):
    match=re.fullmatch(r'\s*([-+]?\d+(?:\.\d+)?)\s*(?:m|km/h)?\s*', value or '')
    return float(match[1]) if match else default

def labels(tags):
    return {'zh': tags.get('name:zh-Hant',tags.get('name:zh','')), 'pt':tags.get('name:pt','')}

def highway(tags, nodes, points):
    kind=tags['highway']
    reverse=tags.get('oneway')=='-1'
    oneway=reverse or tags.get('oneway') in YES or (tags.get('junction')=='roundabout' and tags.get('oneway')!='no')
    if reverse:
        nodes.reverse()
        points.reverse()
    lanes=number(tags.get('lanes'))
    width=number(tags.get('width'))
    guessed=1 if oneway or kind in {'service','living_street'} else 2
    if not lanes and oneway and kind in {'primary','secondary','tertiary'}: guessed=2
    lane_count=int(lanes or guessed)
    estimated=lane_count*3.15+0.65
    if kind=='residential' and oneway and not lanes: estimated=6.2
    if kind in WALK: estimated=2.4 if kind!='pedestrian' else 4.5
    return {**labels(tags),'kind':kind,'points':points,'nodes':nodes,'oneway':oneway,'lanes':lane_count,
            'width':width or round(estimated,2),'widthSource':'tag' if width else ('lanes' if lanes else 'estimated'),
            'bridge':tags.get('bridge','no')!='no','tunnel':tags.get('tunnel','no')!='no',
            'layer':int(number(tags.get('layer'),0)),'maxspeed':number(tags.get('maxspeed')),
            'access':tags.get('motor_vehicle',tags.get('vehicle',tags.get('access',''))),
            'foot':tags.get('foot',''),'junction':tags.get('junction',''),'surface':tags.get('surface','')}

def compile_city(pbf):
    reader=osm.io.Reader(str(pbf))
    header=reader.header()
    stamp=header.get('osmosis_replication_timestamp')
    reader.close()
    if not stamp or datetime.fromisoformat(stamp.replace('Z','+00:00')) > datetime.now(timezone.utc):
        raise ValueError('Missing or future PBF replication timestamp')
    meta={'sha256':hashlib.sha256(pbf.read_bytes()).hexdigest(),'asOf':stamp,'origin':ORIGIN,
          'source':'https://download.geofabrik.de/asia/china/macau/','attribution':CREDIT,'licence':LICENCE,
          'crs':CRS,'rotation':[C,S],'estimatedAppearance':True,'streetReleaseViews':0}
    out={k:[] for k in ('roads','paths','buildings','water','parks','coast','stops','lights','crossings','restrictions')}
    failed=Counter()
    coords={}
    for f in osm.FileProcessor(str(pbf)):
        t=f.tags
        if f.is_node():
            p=list(project(f.location.lon,f.location.lat))
            coords[f.id]=p
            h=t.get('highway')
            bucket={'bus_stop':'stops','traffic_signals':'lights','crossing':'crossings'}.get(h)
            if bucket: out[bucket].append({'id':f.id,**labels(t),'p':p})
        elif f.is_way():
            kind=t.get('highway')
            if kind in DRIVE or kind in WALK:
                if t.get('area')=='yes' or t.get('indoor')=='yes':continue
                bucket='roads' if kind in DRIVE else 'paths'
            elif 'building' in t and t.get('building') not in {'no','construction','ruins','proposed'}: bucket='buildings'
            elif t.get('natural')=='water' or t.get('waterway')=='riverbank':bucket='water'
            elif t.get('natural')=='coastline':bucket='coast'
            elif t.get('leisure') in ('park','garden','playground') or t.get('landuse') in ('grass','forest','recreation_ground') or t.get('natural')=='wood':bucket='parks'
            else:continue
            ids=[a.ref for a in f.nodes]
            try:points=[coords[i] for i in ids]
            except KeyError:
                failed['missingNode']+=1
                continue
            if len(points)<2:continue
            if bucket in ('roads','paths'):
                record=highway(t,ids,points)
            elif bucket=='coast': record={'points':points}
            else:
                if len(points)<4 or ids[0]!=ids[-1]:
                    failed['openShape']+=1
                    continue
                record={'points':points[:-1]}
                if bucket=='buildings':
                    height=number(t.get('height'))
                    levels=number(t.get('building:levels'))
                    record.update({**labels(t),'height':height or round(levels*3.15+1.2,1) if height or levels else None,
                        'levels':levels,'heightSource':'height' if height else ('levels' if levels else 'unknown'),
                        'base':number(t.get('min_height'),0),'kind':t.get('building')})
            out[bucket].append({'id':f.id,**record})
        elif f.is_relation() and t.get('type')=='restriction':
            record={'id':f.id,'rule':t.get('restriction',''),'except':t.get('except',''),
                    'members':[[m.role,m.type,m.ref] for m in f.members]}
            out['restrictions'].append(record)
    meta['counts']={k:len(v) for k,v in out.items()}
    meta['skipped']=dict(failed)
    meta['roadWidthSources']=dict(Counter(r['widthSource'] for r in out['roads']))
    meta['buildingHeightSources']=dict(Counter(r['heightSource'] for r in out['buildings']))
    return {'meta':meta,**out}

def write_json(target,value):
    target.parent.mkdir(parents=True,exist_ok=True)
    target.write_text(json.dumps(value,ensure_ascii=False,allow_nan=False,separators=(',',':'))+'\n')

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('source', type=Path)
    parser.add_argument('target', type=Path)
    args=parser.parse_args()
    city=compile_city(args.source)
    write_json(args.target,city)
    print(json.dumps(city['meta'],ensure_ascii=False, indent=2))
