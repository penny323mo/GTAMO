"""Project a pinned OSM extract onto the Rua de Roma block. No network."""
import argparse, hashlib, json, math, pathlib
import osmium
WAYS={
    170528195:'roma', 1030068512:'west_block', 1030068515:'west_connector',
    41896782:'jaime_near',173873588:'jaime_far',297728952:'xian',
    328757037:'podium',328757031:'tower3',328757034:'tower2',
    328757029:'tower1',192179960:'tower4',192179930:'school',
    404191640:'court',192179909:'museum',
    328757027:'kin_heng_long_podium',192179954:'kin_heng_long_front',
    328757047:'tong_nam_ah_podium',328757044:'tong_nam_ah_front'
}
NODES={
    1816987771:'origin',518488395:'end',14055962200:'cross_w',
    14055995805:'cross_e',14055995806:'stop',10225546597:'international_section',
    7642875267:'address261',5171899568:'jaime_school_near',
    5171899569:'jaime_school_far',5171899570:'jaime_podium_near',
    5171899571:'jaime_podium_far'
}
TAGS={'highway','oneway','lanes','surface','name','name:zh','name:pt','building',
      'building:levels','height','addr:housenumber','leisure','crossing',
      'crossing:markings','crossing_ref','direction','amenity','foot'}
PIN='6e71567d04fb55ea667bf888b5b48dd37f9074f6d6e4afcd6f952420bf8ff175'
class Reference(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.features={}
    def record(self,elem,kind):
        return {'type':kind,'id':elem.id,'version':elem.version,
                'updated_at':elem.timestamp.isoformat().replace('+00:00','Z'),
                'url':f'https://www.openstreetmap.org/{kind}/{elem.id}/history/{elem.version}',
                'tags':{k:v for k,v in elem.tags if k in TAGS}}
    def node(self,n):
        if n.id in NODES:
            self.features[NODES[n.id]]=dict(self.record(n,'node'),ll=(n.location.lat,n.location.lon))
    def way(self,w):
        if w.id in WAYS:
            self.features[WAYS[w.id]]=dict(self.record(w,'way'),ll=[(n.lat,n.lon) for n in w.nodes])
def build(pbf):
    digest=hashlib.sha256(pbf.read_bytes()).hexdigest()
    if digest!=PIN: raise ValueError('Snapshot changed. Review geometry and evidence before adoption.')
    with osmium.io.Reader(str(pbf)) as r:
        replication=r.header().get('osmosis_replication_timestamp')
    f=Reference()
    f.apply_file(str(pbf),locations=True)
    features=f.features
    if set(features)!=set(WAYS.values())|set(NODES.values()): raise ValueError('Missing controls')
    a,b=features['origin']['ll'],features['end']['ll']
    if features['roma']['ll'][0]!=a or features['roma']['ll'][-1]!=b: raise ValueError('Route mismatch')
    ky=111195.08
    kx=ky*math.cos(math.radians((a[0]+b[0])/2))
    x1=(b[1]-a[1])*kx
    y1=(b[0]-a[0])*ky
    length=math.hypot(x1,y1)
    def project(lat,lon):
        x=(lon-a[1])*kx
        y=(lat-a[0])*ky
        return [round((x*x1+y*y1)/length,2) or 0,round((x*y1-y*x1)/length,2) or 0]
    for r in features.values():
        ll=r.pop('ll')
        if r['type']=='way':r['points']=[project(*pt) for pt in ll]
        else:r['point']=project(*ll)
    return {'schema':'roma-block-1','license':'ODbL 1.0','attribution':'© OpenStreetMap contributors',
            'terms':'https://www.openstreetmap.org/copyright','source':'https://download.geofabrik.de/asia/china/macau/macau-261225.osm.pbf',
            'pbf_sha256':digest,'pbf_replication_utc':replication,
            'start':dict(node=1816987771,lat=a[0],lon=a[1]),
            'end':dict(node=518488395,lat=b[0],lon=b[1]),
            'length_m':round(length,2),'bearing_deg':round(math.degrees(math.atan2(x1,y1)),2),
            'axes':'[s metres along ENE road, d metres to driver right]. OSM centrelines and footprint edges, no elevations.',
            'kerb_width_m':None,'metres_per_degree':dict(lat=ky,lon=round(kx,8)),
            'features':features}
if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('pbf',type=pathlib.Path)
    args=p.parse_args()
    print(json.dumps(build(args.pbf),indent=2,ensure_ascii=False))
