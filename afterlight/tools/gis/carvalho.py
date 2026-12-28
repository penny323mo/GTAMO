"""Write the independently attributed road grant used by tools/credits.mjs."""
from pathlib import Path
import hashlib
import json
import sys
from pack import osm,project,CRS,C,S,LICENCE,CREDIT
from plaza import SOURCE

WAYS={22988070,1463993665,173871927,183958886,138278270,241738665,138278268,138278269,183749849,285688167}
KEYS={'access','bus','psv','taxi','motor_vehicle','oneway','highway','maxweight'}

def extract(path):
    if hashlib.sha256(path.read_bytes()).hexdigest()!=SOURCE:
        raise ValueError('Expected the same OSM replication as the base map')
    reader=osm.io.Reader(str(path))
    stamp=reader.header().get('osmosis_replication_timestamp')
    reader.close()
    rows={}
    for o in osm.FileProcessor(str(path)).with_locations():
        if not o.is_way() or o.id not in WAYS:
            continue
        tags={k:v for k,v in o.tags if k in KEYS}
        if o.id in rows or tags.get('access')!='no' or any(tags.get(k)!='yes' for k in ('bus','taxi','psv')):
            raise ValueError('Review changed Carvalho permissions '+str(o.id))
        rows[o.id]=dict(version=o.version,editTime=o.timestamp.isoformat().replace('+00:00','Z'),
                        nodes=[n.ref for n in o.nodes],points=[project(n.lon,n.lat) for n in o.nodes],tags=tags)
    if rows.keys()!=WAYS:raise ValueError('Missing Carvalho access record')
    meta=dict(sha256=SOURCE,asOf=stamp,crs=CRS,rotation=[C,S],licence=LICENCE,attribution=CREDIT)
    return dict(meta=meta,carvalhoAccess=rows)

if __name__=='__main__':
    print(json.dumps(extract(Path(sys.argv[1])),ensure_ascii=False,separators=(',',':'),sort_keys=True))
