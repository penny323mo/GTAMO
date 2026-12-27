"""Reproject the resident district and individually trace all special sites."""
import gzip
import hashlib
import json
import math
from pathlib import Path
import subprocess
import sys
from pack import osm,project,unproject,C,S,CREDIT,LICENCE
from plaza import SOURCE
from landmark_sources import ref_for,sources

def require(condition, label):
    if not condition:
        raise ValueError(label)

def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()

def north(dx,dz):
    return round(math.degrees(math.atan2(C*dx+S*dz,S*dx-C*dz)),3)%360

def coordinate(x,z):
    lon,lat=unproject(x,z)
    return dict(lon=round(lon,7),lat=round(lat,7))

def spot(p):
    # Mean of surveyed vertices. It may lie outside a concave building.
    return [sum(q[i] for q in p)/len(p) for i in (0,1)]

def measure(p):
    return round(sum(math.dist(a,b) for a,b in zip(p,p[1:])),2)

def stamp(o):
    return dict(id=o.id,version=o.version,edited=o.timestamp.isoformat().replace('+00:00','Z'))

themes={2590433:'science',6279959:'wynn',7588101:'namVan',10366309:'venue',
        10677169:'east',11551012:'park',13857747:'hotel',21176879:'tower'}

def report(pbf):
    require(sha(pbf)==SOURCE,'PBF hash')
    package=Path('public/macao.json.gz')
    book=Path('public/GEODATA.txt')
    with gzip.open(package) as f:
        city=json.load(f)
    sup=json.loads(book.read_text().split('--- ODbL supplement / JSON ---\n')[1])
    mounted=json.loads(subprocess.check_output(['node','tools/gis/landmarks.mjs']))
    scene=mounted['manifest']
    r=osm.io.Reader(str(pbf))
    asof=r.header().get('osmosis_replication_timestamp')
    r.close()
    for meta in [city['meta'],sup['meta']]:
        require(meta['sha256']==SOURCE and meta['asOf']==asof,'mixed snapshot')
    source=dict(sha256=SOURCE,asOf=asof,credit=CREDIT,licence=LICENCE,url=city['meta']['source'],
                streetsAccepted=0,required=200,supplementSha256=sha(book),citySha256=sha(package))
    bridges={i:(bridge,role) for bridge,g in scene['crossings'].items() for role,ids in g.items() for i in ids}
    roads={w['id']:w for w in city['roads']}
    buildings={w['id']:w for w in city['buildings']}
    owners={i:k for k,g in scene['modules'].items() for i in g}
    selected=set(mounted['sample']['buildings'])|set(mounted['sample']['roads'])|set(bridges)
    extras={int(i):row for i,row in sup['ways'].items()}
    nodes={int(i):row for group in ['marks','landmarks','busBays','approaches','pedestrianCrossings']
           for i,row in sup[group].items()}
    parcel_groups=(sup['cidadeRefuge']['ways'],sup['lakeYards'],sup['amizadeFuel'])
    extra_parcels={int(i):row for group in parcel_groups for i,row in group.items()}
    require(len(extra_parcels)==sum(map(len,parcel_groups)),'duplicate lot in supplement')
    extra_signals={int(i):row for group in (sup['cidadeRefuge']['signals'],sup['artsCrossings'])
                   for i,row in group.items()}
    require(set(extra_parcels)=={1065579453,1265047723,1265047725,275266744,572077909},'parcel identities')
    require(set(extra_signals)=={2917006405,518471408,1942291770,3761482572},'signal identities')
    require(not (extras.keys()&extra_parcels.keys() or nodes.keys()&extra_signals.keys()),'duplicate supplement')
    plant={int(i):row for i,row in sup['lakesideLink']['ways'].items()}
    trees={int(i):row for i,row in sup['lakesideLink']['nodes'].items()}
    require(set(plant)=={1025960468,1025960469,1025960470,1312959441,1300555546,1461842507},'lakeside polygons and rows')
    require(set(trees)=={9459090236,9459090237,9459090238,9459090239,9459090246,9459090247},'tree locations')
    require(not ((extras.keys()|extra_parcels.keys())&plant.keys() or
                 (nodes.keys()|extra_signals.keys())&trees.keys()),'duplicate lakeside source')
    extras.update(plant)
    nodes.update(trees)
    extras.update(extra_parcels)
    nodes.update(extra_signals)
    stamps={}
    verified=set()
    relations=[]
    ledgers={}
    for o in osm.FileProcessor(str(pbf)).with_locations():
        if o.is_node() and o.id in nodes:
            rec=nodes[o.id]
            xy=list(project(o.location.lon,o.location.lat))
            require(xy==rec['point'] and rec['version']==o.version,('node',o.id))
            require(rec['editTime'] in (str(o.timestamp),stamp(o)['edited']),('date',o.id))
            if o.id in extra_signals or o.id in trees:
                require(rec['ll']==[o.location.lon,o.location.lat] and rec['tags']==dict(o.tags),('node source',o.id))
            verified.add(o.id)
        if o.is_relation() and o.id in themes:
            rec=sup['relations'][str(o.id)]
            members=[[m.ref,m.role] for m in o.members]
            require(members==rec['members'] and all(m.type=='w' and m.ref in extras for m in o.members),('relation',o.id))
            require(o.version==rec['version'] and str(o.timestamp)==rec['editTime'],('relation version',o.id))
            relations.append(dict(**stamp(o),ref=themes[o.id],members=members,name=o.tags.get('name'),visualApproval=False))
        if not o.is_way() or (o.id not in selected and o.id not in extras):
            continue
        pts=[list(project(n.lon,n.lat)) for n in o.nodes]
        if o.id in extras:
            rec=extras[o.id]
            if o.id in plant:
                require(rec['nodes']==[n.ref for n in o.nodes] and rec['ll']==[[n.lon,n.lat] for n in o.nodes],
                        ('lakeside references',o.id))
                require(rec['tags']==dict(o.tags) and not rec['partial'] and rec['closed']==(pts[0]==pts[-1]),
                        ('lakeside shape or tags',o.id))
            if o.id in extra_parcels:
                require(rec['nodes']==[n.ref for n in o.nodes] and rec['ll']==[[n.lon,n.lat] for n in o.nodes],
                        ('parcel references',o.id))
                require(rec['tags']==dict(o.tags) and not rec['partial'] and rec['closed'],('parcel tags',o.id))
            closed=pts[0]==pts[-1]
            check=pts[:-1] if closed else pts
            if rec['partial']:
                require(o.id==543902198,'unexpected partial extract')
                check=check[check.index([-257.11,263.47]):check.index([206.4,453.5])+1]
            require(rec['points']==check and closed==rec['closed'],('aux points',o.id))
            require(o.version==rec['version'] and str(o.timestamp)==rec['editTime'],('aux version',o.id))
        if o.id in selected:
            if o.id in buildings:
                require(pts[0]==pts[-1] and pts[:-1]==buildings[o.id]['points'],('ring',o.id))
            else:
                require(o.id in roads,('missing road',o.id))
                ids=[n.ref for n in o.nodes]
                if o.tags.get('oneway')=='-1':
                    pts.reverse()
                    ids.reverse()
                require(pts==roads[o.id]['points'] and ids==roads[o.id]['nodes'],('road',o.id))
        stamps[o.id]=stamp(o)
        ledgers[o.id]=hashlib.sha256(json.dumps([o.version,pts],separators=(',',':')).encode()).hexdigest()
    require(set(stamps)==selected|set(extras),'missing way')
    require(set(nodes)==verified and set(themes)=={s['id'] for s in relations},'missing node or relation')
    visits=[]
    for v in scene['visits']:
        dx,dz=math.sin(v['yaw']),math.cos(v['yaw'])
        visits.append(dict(**v,**coordinate(v['x'],v['z']),azimuth=north(dx,dz)))
    arrivals=[dict(**v,**coordinate(v['x'],v['z']),azimuth=north(math.sin(v['yaw']),math.cos(v['yaw'])))
              for v in scene['arrivals']]
    sites=[]
    for i,name in sorted(owners.items()):
        b=buildings[i]
        x,z=spot(b['points'])
        v=min(visits,key=lambda q:math.hypot(x-q['x'],z-q['z']))
        ref=ref_for(name,i)
        sites.append({**stamps[i],**coordinate(x,z),'module':name,'points':len(b['points']),
                      'zh':b['zh'],'pt':b['pt'],'heightInputM':b['height'],'heightSource':b['heightSource'],
                      'from':v['id'],'bearing':north(x-v['x'],z-v['z']),'ref':ref,
                      'gap':sources[ref]['gap'],'visualApproval':False})
    parcel_sites=[]
    require(set(scene['parcels'])=={'amizadeFuel'},'missing mounted lot')
    for name,mount in sorted(scene['parcels'].items()):
        i=mount['id']
        require(set(sup[name])=={str(i)} and i not in buildings and i not in roads,('parcel ownership',i))
        lot=extra_parcels[i]
        require(lot['points']==mount['points'] and lot['tags']['amenity']=='fuel',('mounted parcel',i))
        x,z=spot(lot['points'])
        v=min(visits,key=lambda q:math.hypot(x-q['x'],z-q['z']))
        parcel_sites.append({**stamps[i],**coordinate(x,z),'module':name,'points':len(lot['points']),
                             'amenity':lot['tags']['amenity'],'heightInputM':float(lot['tags']['height']),
                             'heightSource':'height','from':v['id'],'bearing':north(x-v['x'],z-v['z']),
                             'ref':name,'gap':sources[name]['gap'],'visualApproval':False})
    marine=[]
    for i,(bridge,role) in sorted(bridges.items()):
        line=roads[i]['points']
        require(roads[i]['bridge'],('unmarked bridge',i))
        a,b=line[0],line[-1]
        marine.append(dict(**stamps[i],bridge=bridge,role=role,ref='bridges',metres=measure(line),
                           first=coordinate(*a),last=coordinate(*b),bearing=north(b[0]-a[0],b[1]-a[1])))
    counts={k:len(sup[k]) for k in ['ways','marks','landmarks','busBays','approaches','pedestrianCrossings']}
    counts.update(lakesidePlanting=sum('natural' in w['tags'] for w in plant.values()),
                  lakesideTrees=len(trees),lakesideForest=sum(w['tags'].get('landuse')=='forest' for w in plant.values()),
                  lakesidePath=sum(w['tags'].get('highway')=='footway' for w in plant.values()))
    counts.update(artsCrossings=len(sup['artsCrossings']),cidadeSignals=len(sup['cidadeRefuge']['signals']),
                  cidadeRefuge=len(sup['cidadeRefuge']['ways']),lakeYards=len(sup['lakeYards']),
                  amizadeFuel=len(sup['amizadeFuel']))
    digest=hashlib.sha256(json.dumps(sorted(ledgers.items()),separators=(',',':')).encode()).hexdigest()
    return dict(source=source,scene=scene,visits=visits,arrivals=arrivals,sites=sites,parcelSites=parcel_sites,bridges=marine,
                wayCount=len(stamps),projectedSha256=digest,supplement=counts,references=sources,
                relations=sorted(relations,key=lambda r:r['id']))

if __name__=='__main__':
    if len(sys.argv)!=2:
        raise SystemExit('python3 -B tools/gis/landmarks.py MACAU_PBF')
    print(json.dumps(report(Path(sys.argv[1])),ensure_ascii=False,indent=2))
