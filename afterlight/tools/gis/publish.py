"""Produce the standalone ODbL database, with an explicit closure for cropped outer land."""
import gzip, json, sys, hashlib
from pathlib import Path
from shapely.geometry import LineString, Polygon
from shapely.ops import linemerge
from pack import project

def assemble(source):
    geo={**source,'meta':dict(source['meta'])}
    geo['land']=[]
    closure=[project(113.60,22.224),project(113.51,22.224),project(113.51,22.09)]
    open_count=0
    for line in linemerge([LineString(c['points']) for c in geo['coast']]).geoms:
        points=list(line.coords)
        if not line.is_closed:
            open_count+=1
            if points[0][1]<points[-1][1]: points.reverse()
            points.extend(closure)
        shape=Polygon(points)
        if not shape.is_valid: raise ValueError('Review changed shoreline before release')
        if shape.area>20: geo['land'].append({'id':len(geo['land'])+1, 'points':points})
    if open_count!=1: raise ValueError('Review cropped coastline topology')
    geo['meta']['syntheticClosure']=closure
    return geo

def encode(geo):
    buf=json.dumps(geo,ensure_ascii=False,separators=(',',':'),allow_nan=False).encode()
    return gzip.compress(buf,compresslevel=7,mtime=0)

if __name__=='__main__':
    data=assemble(json.loads(Path(sys.argv[1]).read_text()))
    output=encode(data)
    Path(sys.argv[2]).write_bytes(output)
    print(len(output),hashlib.sha256(output).hexdigest())
