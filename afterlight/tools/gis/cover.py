"""Extract the types discarded by the original combined parks layer."""
import gzip, hashlib, json, sys
from pathlib import Path
from pack import osm
from plaza import SOURCE

CHANNELS={
    'carvalho': [10888916125,10888916124,10888916123,10888916122],
    'amizade-north': [12461963974,12461963973],
    'amizade-south': [10886802297,10888305504,10888535345,10888535346],
    'saiVan': [10888551033,10888551030,10888551032,10888551031],
    'macau-north': [12461963980,12461963979,12461963978,12461963977],
    'macau-south': [12461980872,12461980871,12461980870,12461980873]
}
MARKS={i for ids in CHANNELS.values() for i in ids}

def study(area):
    x,z=zip(*area['points'])
    return min(x)<340 and max(x)>-890 and min(z)<440 and max(z)>-340

def extract(pbf):
    if hashlib.sha256(pbf.read_bytes()).hexdigest()!=SOURCE:raise ValueError('Mismatched PBF')
    with gzip.open(Path(__file__).resolve().parents[2]/'public/macao.json.gz') as f:
        city=json.load(f)
    if city['meta']['sha256']!=SOURCE:raise ValueError('Mismatched game map')
    ids={w['id'] for w in city['parks'] if study(w)}
    cover={}
    for o in osm.FileProcessor(str(pbf)):
        if o.is_way() and o.id in ids:
            t=dict(o.tags)
            cover[o.id]=t.get('leisure') or t.get('landuse') or t.get('natural')
    if cover.keys()!=ids or not all(cover.values()):raise ValueError('Missing park class')
    return cover

if __name__=='__main__':
    cover=extract(Path(sys.argv[1]))
    print('// © OpenStreetMap contributors · ODbL 1.0 · tools/gis/cover.py · 2026-12-25')
    print('export const landUse:Record<number,string>={')
    for i,v in sorted(cover.items()):print(f"  {i}:'{v}',")
    print('}')
