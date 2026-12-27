"""Audit all packaged building ways and associated OSM features. Offline."""
import argparse
from collections import Counter, defaultdict
import gzip
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys
from shapely import STRtree, Point, Polygon, LineString, make_valid
from pack import osm, project, unproject, labels, number, CREDIT, LICENCE

ROOT=Path(__file__).resolve().parents[2]
PACKAGE=ROOT/'public/macao.json.gz'
BOOK=ROOT/'public/GEODATA.txt'
REGISTER=ROOT/'design/roma/landmark-register.json'
NAMES=('name:zh-Hant','name:zh','name:pt','name','name:en','official_name','short_name','alt_name','loc_name')
OLD=('old_name','former_name','disused:name','demolished:name','was:name')
IDENTITY=('building','building:part','man_made','tourism','historic','heritage','heritage:operator',
          'amenity','leisure','shop','office','railway','aeroway','public_transport','highway','landuse','place',
          'building:use','wikidata','wikipedia','brand','start_date','end_date','religion',
          'disused','abandoned','construction','type','building:architecture','architect','memorial')
HEIGHT=('height','building:levels','min_height','ele','roof:height','roof:levels','building:min_level',
        'source:height','height:source','height:accuracy','est_height')
PUBLIC={'university','hospital','clinic','townhall','library','theatre','police','fire_station','post_office',
        'social_facility','courthouse','community_centre','public_building','arts_centre','marketplace',
        'school','college','kindergarten','bus_station','ferry_terminal','embassy','monastery','prison',
        'place_of_worship','public_bath','conference_centre'}
POI=('tourism','historic','shop','leisure','office','amenity','man_made','aeroway','railway','heritage',
     'public_transport','craft','healthcare','sport','memorial','building')
# Exact primary anchors. '永利大廈', '葡京變電站' and '金銀島中心'
# are not references to the resorts, and bus-stop signs are not names of hotels.
KEYWORDS=re.compile(r'^(?:新?葡京(?:酒店)?|永利(?:澳門|皇宮酒店)?|萬利酒店|金銀島(?:湖畔廣場|商場)|'
                    r'YOHO金銀島酒店|博納國際影城金銀島店|亞馬喇前地|嘉樂庇總督大橋|東望洋燈塔|'
                    r'Macau Tower|Hotel Lisboa|Grand Lisboa|Wynn Macau|Guia Lighthouse|Treasure Island)(?:$|\s)',re.I)
# This is an explicit, attributable contradiction, not a generic numerical correction.
CHECKS={230576208:dict(source='https://www.icm.gov.mo/chd/2025/cn/detail/opening1',reviewed='2026-12-27',
    structureHeightM=15,baseDiameterM=7,topDiameterM=5,
    issue='塔身高度與 PBF 的高度欄不符。未核實地形及高程基準，不直接改寫模型。')}

def require(ok,label):
    if not ok: raise ValueError(label)

def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()

def packed(v):
    return json.dumps(v,ensure_ascii=False,sort_keys=True,separators=(',',':'),allow_nan=False).encode()

def ident(t):
    return {k:t[k] for k in NAMES if t.get(k)}

def previous(t):
    return {k:v for k,v in t.items() if v and (k in OLD or k.startswith(('old_name:','former_name:')))}

def title(t):
    return next((t[k] for k in NAMES if t.get(k)),'')

def compact(t):
    # Exclude contact, owner, account, user and address fields.
    return {k:v for k,v in t.items() if k in IDENTITY or k in HEIGHT or k.startswith(('disused:','abandoned:','demolished:')) and k.split(':')[-1] in IDENTITY}

def classes(t):
    b=t.get('building','')
    a=t.get('amenity','')
    tour=t.get('tourism','')
    shop=t.get('shop','')
    text=' '.join(ident(t).values())
    if t.get('highway')=='bus_stop' or t.get('public_transport') in {'stop_position','platform'}:
        return ['transitStop']
    result=set()
    if tour: result.add('tourism')
    if t.get('historic') or t.get('heritage') or t.get('memorial') or b in {'ruins','castle','historic','fort'}: result.add('heritage')
    if b in {'hotel','guest_house'} or tour in {'hotel','hostel','guest_house','motel','apartment','resort'} or re.search('酒店|賓館|旅館|飯店|\\bHotel\\b',text,re.I): result.add('lodging')
    if b in {'retail','mall','supermarket'} or shop in {'mall','department_store','shopping_centre','supermarket'} or a=='marketplace' or re.search('商場|購物中心|百貨|八佰伴|商業廣場|Shoppes',text,re.I): result.add('shopping')
    if a in PUBLIC or b in PUBLIC or b in {'government','public','civic','transportation','train_station'} or t.get('office')=='government' or re.search('博物館|中心醫院|消防局|圖書館|中學|小學|衛生中心|大學|教堂|法院|政府合署',text): result.add('public')
    if a in {'casino','cinema','theatre','arts_centre','gambling'} or t.get('leisure') in {'stadium','sports_centre','water_park','amusement_arcade'} or re.search('娛樂場|影城|體育館|文化中心|Casino',text,re.I):result.add('venue')
    if t.get('man_made') in {'tower','lighthouse','bridge','water_tower','communications_tower'} or t.get('aeroway') in {'aerodrome','terminal','control_tower'} or t.get('railway')=='station' or a in {'ferry_terminal','bus_station'}:result.add('infrastructure')
    if previous(t) or any(k.startswith(('demolished:','disused:','abandoned:','was:')) for k in t) or any(t.get(k) not in (None,'no') for k in ('disused','abandoned','end_date')): result.add('former')
    if t.get('landuse')=='construction' or b in {'construction','proposed'} or 'construction' in t:result.add('works')
    if KEYWORDS.search(text) or t.get('wikidata') or t.get('wikipedia'):result.add('identity')
    return sorted(result)

def stamp(f):
    return {'id':f.id,'osmVersion':f.version,'osmEditedUTC':f.timestamp.isoformat().replace('+00:00','Z')}

def location(p):
    lon,lat=unproject(p.x,p.y)
    return {'x':round(p.x,3),'z':round(p.y,3),'lon':round(lon,7),'lat':round(lat,7)}

def describe(f,t):
    return {**stamp(f),'label':title(t),'names':ident(t),'oldNames':previous(t),'tags':compact(t),
            'classes':classes(t)}

def check_building(f,t,pts,b):
    # Compare node by node. This reports the source input, not a measurement
    # of a replacement mesh. Projected centimetres match the packer.
    require(len(pts)>3 and f.nodes[0].ref==f.nodes[-1].ref and pts[:-1]==b['points'],('outline',f.id))
    h=number(t.get('height'));levels=number(t.get('building:levels'))
    inferred='height' if h else 'levels' if levels else 'unknown'
    derived=h or round(levels*3.15+1.2,1) if h or levels else None
    expected={**labels(t),'kind':t['building'],'height':derived,'heightSource':inferred,
              'levels':levels,'base':number(t.get('min_height'),0)}
    for k,v in expected.items():require(b[k]==v,('pack mismatch',f.id,k))

def read_sources(pbf,city):
    expected={b['id']:b for b in city['buildings']}
    require(len(expected)==len(city['buildings']),'duplicate city way')
    rows={};places=[];relations=[]
    # Keep unresolved sites separate. Never move the nearest node into a
    # building solely because its name is similar or the area is busy.
    for f in osm.FileProcessor(str(pbf)).with_locations():
        if f.is_node():
            if not f.tags:continue
            t=dict(f.tags)
            if not (title(t) or previous(t)) or not (any(k in t for k in POI) or previous(t)):continue
            xy=project(f.location.lon,f.location.lat)
            places.append({**describe(f,t),'osmType':'node','coordinate':location(Point(xy))})
        elif f.is_way():
            if f.id in expected:
                t=dict(f.tags)
                pts=[list(project(n.lon,n.lat)) for n in f.nodes]
                check_building(f,t,pts,expected[f.id])
                require(f.id not in rows,('duplicate PBF way',f.id))
                rows[f.id]=describe(f,t)
            elif len(f.tags):
                t=dict(f.tags)
                if not classes(t):continue
                if not (title(t) or previous(t) or t.get('landuse')=='construction' or t.get('building') in {'construction','proposed'}):continue
                if len(f.nodes)<2 or not all(n.location.valid() for n in f.nodes):continue
                pts=[list(project(n.lon,n.lat)) for n in f.nodes]
                closed=len(pts)>=4 and f.nodes[0].ref==f.nodes[-1].ref
                places.append({**describe(f,t),'osmType':'way','closed':closed,'outlineXZ':pts})
        elif f.is_relation() and f.tags:
            t=dict(f.tags)
            if not classes(t) or not (title(t) or previous(t)): continue
            members=[{'id':q.ref,'role':q.role} for q in f.members if q.type=='w' and q.ref in expected]
            relations.append({**describe(f,t),'osmType':'relation','buildingMembers':members})
    require(rows.keys()==expected.keys(),'incomplete PBF building match')
    return rows,places,relations

def projected(poly):
    if poly.is_valid:return poly
    return make_valid(poly)

def join(places,relations,polys,ids):
    tree=STRtree(polys)
    matches=defaultdict(list)
    for p in places:
        if p['osmType']=='node':
            pt=p['coordinate']
            shape=Point(pt['x'],pt['z'])
            linked=sorted(ids[i] for i in tree.query(shape,predicate='covered_by'))
            method='nodeCoveredBy'
        else:
            pts=p['outlineXZ']
            shape=projected(Polygon(pts)) if p['closed'] else LineString(pts)
            p['coordinate']=location(shape.representative_point())
            # A land-use boundary is context, not an alternate building name.
            linked=sorted(ids[i] for i in tree.query(shape,predicate='intersects')
                          if shape.area>0 and polys[i].area>0 and shape.intersection(polys[i]).area>=.5*polys[i].area)
            method='coversHalfOfFootprint' if p['closed'] else 'linearNoAssignment'
        p['buildingIds']=linked
        p['association']=method
        for i in linked:matches[i].append(p)
    for p in relations:
        # Preserve the raw membership list but a courtyard (inner ring) is a
        # hole in a multipolygon, not proof that the building belongs to it.
        p['buildingIds']=sorted(set(m['id'] for m in p['buildingMembers'] if m['role']!='inner'))
        p['association']='directWayMember'
        for i in p['buildingIds']:matches[i].append(p)
    return matches

def audit_rows(city,runtime,book,rows,places,relations):
    shapes=[Polygon(b['points']) for b in city['buildings']]
    polys=[projected(p) for p in shapes]
    ids=[b['id'] for b in city['buildings']]
    require(ids==[b['id'] for b in runtime['rows']],'runtime row order')
    matches=join(places,relations,polys,ids)
    tree=STRtree(polys)
    records={s['id']:s for s in book['sites']}
    profile=runtime['rows']
    mounted=set(runtime['scene']['owned']+runtime['scene']['fronts'])
    references=book['references']
    results=[]
    for j,b in enumerate(city['buildings']):
        i=b['id'];s=rows[i];r=profile[j];p=polys[j]
        require(not p.is_empty and p.area>0,('degenerate',i))
        primary=s['classes'];sources=matches[i]
        signals={c for q in sources for c in q['classes']}
        poi=[q for q in sources if q['osmType']=='node']
        categories=sorted(set(primary)|signals)
        valid=shapes[j].is_valid
        # Only nearly coincident outlines, not a tower sitting on a much wider podium.
        twins=[]
        for k in tree.query(p,predicate='intersects'):
            if j==k or min(p.area,polys[k].area)<max(p.area,polys[k].area)*.91:continue
            if p.intersection(polys[k]).area >= .9*max(p.area,polys[k].area):twins.append(ids[k])
        tags=s['tags'];label=s['label'];packedName=bool(b['zh'] or b['pt'])
        local=bool(b['pt'] and b['zh'])
        h=b['height'];levels=b['levels'];data=[]
        if not valid:data.append('invalid_polygon')
        if not label:data.append('no_building_name')
        elif not packedName:data.append('name_not_packed')
        elif not local:data.append('one_local_name_missing')
        if not h:data.append('unknown_height')
        elif b['heightSource']=='levels':data.append('height_from_storeys')
        if levels is None:data.append('unknown_storeys')
        if not valid or r['shellError']:data.append('shell_review')
        if h and levels and levels>0 and not 2<=(h-b['base'])/levels<=7:data.append('storey_ratio_outlier')
        if 'height' in tags and number(tags['height']) is None:data.append('unparsed_height')
        if i in CHECKS and h!=CHECKS[i]['structureHeightM']:data.append('height_datum_conflict')
        if twins:data.append('coincident_rings')
        if any(len(q['buildingIds'])>1 for q in poi):data.append('ambiguous_node')
        if s['oldNames'] or 'former' in categories:data.append('former_name_or_use')
        if s['names'].get('name:zh-Hant') and s['names'].get('name:zh') and s['names']['name:zh-Hant']!=s['names']['name:zh']:
            data.append('chinese_name_variants')
        prominent=(h or 0)>=60 or p.area>=2500
        if prominent:categories=sorted(set(categories)|{'largeOrTall'})
        if poi:categories=sorted(set(categories)|{'namedNode'})
        rec=records.get(i);ref=references.get(rec['ref']) if rec else None
        if rec:
            require(rec['points']==len(b['points']) and rec['version']==s['osmVersion'] and
                    rec['edited']==s['osmEditedUTC'] and rec['module']==r['module'] and
                    rec['heightSource']==b['heightSource'] and rec['heightInputM']==b['height'] and ref,
                    ('register mismatch',i))
        # A snapshot audit cannot confer independent street-photo approval.
        verified=bool(rec and rec.get('visualApproval') is True)
        audit={'registered':bool(rec),'reference':rec['ref'] if rec else None,'reviewed':ref.get('reviewed') if ref else None,
               'referencePhotos':len(ref['photos']) if ref else 0,'gap':rec.get('gap') if rec else None,
               'visualApproval':verified,'latestFieldCaptureVerified':False}
        high=bool(set(categories)&{'identity','heritage','tourism','shopping','lodging','public','infrastructure','venue'})
        namedPois=sorted(q['id'] for q in poi)
        conflict=bool(set(data)&{'height_datum_conflict','shell_review','unparsed_height'})
        focus=any(KEYWORDS.search(v) for v in [label]+[q['label'] for q in poi if 'transitStop' not in q['classes']])
        # Weight a POI anchor more strongly than an enclosing site. Do not let an
        # unrelated flat or pumping station inherit a resort name from a parcel.
        impact=bool((set(primary)|{c for q in poi for c in q['classes']})-{'transitStop','former','works'})
        reasons=[]
        def add(label,condition,points):
            if condition:reasons.append((label,points))
        add('source_conflict',conflict,125)
        add('owner_focus',focus,56)
        add('unresolved_named_site',not label and bool(poi) and not h and high,12)
        add('active_venue',bool(set(primary)&{'heritage','lodging','venue'}),10)
        add('direct_landmark',high and impact,23)
        add('site_context',high and not impact,10)
        add('not_custom',i not in mounted,20)
        add('unmeasured_height',not h,18)
        add('height_from_storeys',b['heightSource']=='levels',7)
        add('tall_or_wide',prominent,14)
        add('hidden_anchor',not packedName and (bool(poi) or label) and high,10)
        add('overlap',bool(twins),9)
        add('former_use','former' in categories,8)
        add('high_rise',(h or 0)>=90,6)
        add('site_needs_review',not verified and i in mounted,8)
        score=sum(n for _,n in reasons)
        names='packed' if packedName else 'pbfOnly' if label else 'unnamed'
        centre=p.centroid
        results.append(dict(**s,resident=r['resident'],taipaBackdrop=r['taipaBackdrop'],render=r['role'],module=r['module'],
            packedNames={'zh':b['zh'],'pt':b['pt']},nameStatus=names,classesDirect=primary,
            categories=categories,linkedNodeIds=namedPois,linkedWays=sorted(q['id'] for q in sources if q['osmType']=='way'),
            linkedRelations=sorted(q['id'] for q in sources if q['osmType']=='relation'),
            centre=location(centre),centreInside=p.covers(centre),interior=location(p.representative_point()),
            outlineXZ=b['points'],areaM2=round(p.area,2),ringValid=valid,coincident=sorted(twins),
            height={'inputM':h,'source':b['heightSource'],'levels':levels,'baseM':b['base'],
                    'genericRoofM':r['shellRoofM'],'genericSource':r['shellHeightSource'],'genericError':r['shellError'],
                    'genericApplies':r['role']=='ordinary','referenceCheck':CHECKS.get(i)},
            sourceMatched=True,sourceFieldsComplete=bool(valid and local and h and b['heightSource']=='height' and
                                                      levels is not None and levels>0 and not conflict),
            gaps=data,audit=audit,score=score,reasons=[v for v,_ in reasons]))
    require(set(records)==mounted,'custom ownership/register drift')
    return results

def tally(values):
    return dict(sorted(Counter(values).items()))

def stats(group):
    return dict(buildings=len(group),render=tally(r['render'] for r in group),nameStatus=tally(r['nameStatus'] for r in group),
        chineseAndPortuguese=sum(bool(r['packedNames']['zh'] and r['packedNames']['pt']) for r in group),
        withPbfName=sum(bool(r['label']) for r in group),withNamedNode=sum(bool(r['linkedNodeIds']) for r in group),
        height=tally(r['height']['source'] for r in group),classes=tally(c for r in group for c in r['categories']),
        gaps=tally(c for r in group for c in r['gaps']),hasSourceFields=sum(r['sourceFieldsComplete'] for r in group),
        matched=sum(r['sourceMatched'] for r in group),visualApproval=sum(r['audit']['visualApproval'] for r in group),
        withReferenceContext=sum(bool(r['audit']['referencePhotos']) for r in group))

def overview(rows):
    ordinary=[r for r in rows if r['render']=='ordinary']
    return {'all':stats(rows),'ordinary':stats(ordinary),'custom':stats([r for r in rows if r['render']!='ordinary']),
        'ordinaryWithoutPackedName':stats([r for r in ordinary if r['nameStatus']!='packed']),
        'ordinaryUnnamed':stats([r for r in ordinary if r['nameStatus']=='unnamed'])}

def focus_row(b,nodes):
    labels=[nodes[i]['label'] for i in b['linkedNodeIds'] if nodes[i]['classes']]
    return {k:b[k] for k in ('id','label','render','module','resident','score','reasons','gaps','centre','categories','nameStatus')} | {
        'importantNodeLabels':labels,'heightInputM':b['height']['inputM'],'heightSource':b['height']['source'],
        'genericRoofM':b['height']['genericRoofM'] if b['render']=='ordinary' else None,'visualApproval':b['audit']['visualApproval']}

def dumps(rows):
    # Deterministic gzip header with no input path or wall clock.
    import io
    out=io.BytesIO()
    with gzip.GzipFile(fileobj=out,mode='wb',filename='',mtime=0,compresslevel=7) as stream:
        for row in rows:stream.write(packed(row)+b'\n')
    return out.getvalue()

def formatted(value):
    return (json.dumps(value,ensure_ascii=False,indent=2,sort_keys=True,allow_nan=False)+'\n').encode()

def generate(pbf):
    city=json.loads(gzip.decompress(PACKAGE.read_bytes()))
    meta=city['meta'];book=json.loads(REGISTER.read_text())
    runtime=json.loads(subprocess.check_output(['node','tools/gis/landmark-inventory.mjs'],cwd=ROOT))
    require(book['scene']==runtime['scene'],'runtime differs from landmark-register, regenerate the register first')
    source=book['source']
    require(sha(pbf)==meta['sha256']==source['sha256'],'wrong PBF snapshot')
    require(sha(PACKAGE)==source['citySha256'] and sha(BOOK)==source['supplementSha256'],'wrong city or supplement')
    regenerated=json.loads(subprocess.check_output([sys.executable,'-B','tools/gis/landmarks.py',str(pbf.resolve())],cwd=ROOT))
    require(regenerated==book,'register does not match the PBF, associated project sources or runtime ownership')
    reader=osm.io.Reader(str(pbf))
    try:require(reader.header().get('osmosis_replication_timestamp')==source['asOf']==meta['asOf'],'timestamp mismatch')
    finally:reader.close()
    pbfrows,places,relations=read_sources(pbf,city)
    rows=audit_rows(city,runtime,book,pbfrows,places,relations)
    resident=[b for b in rows if b['resident']]
    streamed=[b for b in rows if not b['resident']]
    require(len(rows)==meta['counts']['buildings'] and len(resident)==runtime['scene']['inventory']['buildings'],'partition')
    knownParcels={s['id']:s['module'] for s in book['parcelSites']}
    byId={b['id']:b for b in rows}
    nodes={p['id']:p for p in places if p['osmType']=='node'}
    extras=places+relations
    for q in extras:
        q['visualApproval']=False
        q['registeredParcel']=knownParcels.get(q['id']) if q['osmType']=='way' else None
        q['customMembers']=[i for i in q['buildingIds'] if byId[i]['render']!='ordinary']
        q['residentMembers']=[i for i in q['buildingIds'] if byId[i]['resident']]
    # A building and its context have different denominators. Keep major
    # unmapped venues and construction areas available even without a match.
    unassigned=[q for q in extras if not q['buildingIds'] and not q['registeredParcel']
                and set(q['classes'])&{'heritage','public','venue','tourism','infrastructure','lodging','shopping','works'}]
    unassigned.sort(key=lambda q:(-int(bool(KEYWORDS.search(q['label']))),-int('works' in q['classes']),
                                    -int('heritage' in q['classes']),q['osmType'],q['id']))
    queue=sorted(rows,key=lambda r:(-int(r['resident']),-r['score'],r['id']))
    priority={'resident':[],'outsideResident':[],'customReview':[]}
    for b in queue:
        key='customReview' if b['render']!='ordinary' else 'resident' if b['resident'] else 'outsideResident'
        if len(priority[key])<75:priority[key].append(focus_row(b,nodes))
    priority['unassignedContext']=[{k:q.get(k) for k in ('osmType','id','label','coordinate','classes','association')}
                                   for q in unassigned[:75]]
    summary={'unassignedImportantContext':len(unassigned),'source':dict(source,registerSha256=sha(REGISTER),credit=CREDIT,licence=LICENCE),
             'all':overview(rows),'resident':overview(resident),'outsideResident':overview(streamed),
             'taipaBackdrop':stats([b for b in rows if b['taipaBackdrop']]),
             'spatial':{kind:{'total':len(group),'unassigned':sum(not q['buildingIds'] for q in group),
                'multiple':sum(len(q['buildingIds'])>1 for q in group)} for kind in ('node','way','relation')
                for group in [[q for q in extras if q['osmType']==kind]]},
             'approvalScope':'Building input comparison only. No new field approval, street credit or inferred capture dates.',
             'schema':1}
    # Preserve the independent bridge and relation denominators. The original
    # register just regenerated the individual source geometries, versions and
    # associations; none is silently promoted to a separate building.
    linked={k:book[k] for k in ['bridges','relations','parcelSites','visits','arrivals','references']}
    summary['registered']={k:len(v) for k,v in linked.items()}
    summary['registered']['recomputed']=True
    artifacts={'register-links.json':formatted(linked),'summary.json':formatted(summary),'priority.json':formatted(priority),
               'buildings.jsonl.gz':dumps(queue),'context.jsonl.gz':dumps(extras)}
    artifacts['manifest.sha256']=''.join(hashlib.sha256(v).hexdigest()+'  '+k+'\n' for k,v in artifacts.items()).encode()
    return artifacts,summary

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--pbf',type=Path,required=True)
    parser.add_argument('--out',type=Path,required=True)
    parser.add_argument('--check',action='store_true',help='Rebuild in memory and fail on any byte difference')
    args=parser.parse_args()
    files,s=generate(args.pbf)
    if not args.check:args.out.mkdir(parents=True,exist_ok=True)
    for name,data in files.items():
        target=args.out/name
        if args.check or target.exists():
            require(target.is_file() and target.read_bytes()==data,'mismatched '+name+' (use a fresh directory for a new inventory)')
    if not args.check:
        for name,data in files.items():
            target=args.out/name
            if not target.exists():
                with target.open('xb') as f:f.write(data)
    print(json.dumps({'checked':args.check,'buildings':s['all']['all']['buildings'],'resident':s['resident']['all']['buildings'],
          'ordinary':s['resident']['ordinary']['buildings'],'visualApproval':s['all']['all']['visualApproval'],
          'spatial':s['spatial']},ensure_ascii=False))

if __name__=='__main__':main()
