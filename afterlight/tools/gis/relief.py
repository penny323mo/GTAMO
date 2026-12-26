"""Generate the visible Taipa ridges from the licensed GLO-30 DSM.

Pass the N22E113 GeoTIFF. Requires tifffile with imagecodecs, numpy, and pack.py's GIS environment.
The importer does not download, open or write any other raster tile.
"""
from pathlib import Path
import hashlib
import sys
import numpy as np
import tifffile
from pack import unproject

SOURCE='074e13244e6da6745bcf76150fdc6e06f774140a7aac796785922fce962eacbb'
PATCHES=[(-780,2910,45,36,32),(-2320,2240,40,34,25),(-880,2470,30,26,24)]

def patch(d,x,z,step,w,h):
    j,i=np.mgrid[0:h,0:w]
    lon,lat=unproject(x+i*step,z+j*step)
    col,row=(lon-113)*3600,(23-lat)*3600
    u,v=col.astype(int),row.astype(int)
    if np.min(u)<3 or np.min(v)<3 or np.max(u)>3596 or np.max(v)>3596:
        raise ValueError('Patch outside N22E113')
    def read(a,b):
        l,k=col-u,row-v
        return ((1-l)*d[v+b,u+a]+l*d[v+b,u+a+1])*(1-k)+((1-l)*d[v+b+1,u+a]+l*d[v+b+1,u+a+1])*k
    # Isolated high pixels in a surface model may be the roofs of buildings.
    # Bound these against their neighbourhood. Retain ridges and real saddles.
    neighbours=np.array([read(a,b) for a in range(-1,2) for b in range(-1,2)])
    m=np.median(neighbours,axis=0)
    y=np.minimum(read(0,0),m+8)*.72+.28*m
    sustained=np.percentile([read(a,b) for a in range(-2,3) for b in range(-2,3)],35,axis=0)
    edge=np.minimum.reduce((i,j,w-1-i,h-1-j))
    y*=np.clip((sustained-7)/16,0,1)*np.clip(edge/3,0,1)
    if not np.all(np.isfinite(y)):raise ValueError('Invalid DSM sample')
    result=np.round(y).astype(int)
    print(' {x:%s,z:%s,step:%s,rows:['%(x,z,step))
    for a in result:print('   ['+','.join(str(max(0,t)) for t in a)+'],')
    print(' ]},')

def generate(path):
    if hashlib.sha256(path.read_bytes()).hexdigest()!=SOURCE:
        raise ValueError('Check the source version before refreshing')
    with tifffile.TiffFile(path) as f:
        tags=f.pages[0].geotiff_tags
        if tags['ModelTiepoint']!=[0,0,0,113,23,0] or abs(tags['ModelPixelScale'][0]-1/3600)>1e-9:
            raise ValueError('Unexpected WGS84 grid orientation')
        d=f.pages[0].asarray()
    if d.shape!=(3600,3600):raise ValueError('Unexpected pixel spacing')
    print('// Generated using tools/gis/relief.py. See public/GEODATA.txt for the full attribution.')
    print('// Derived from Copernicus WorldDEM-30. Separate from the ODbL vector database.')
    print('export const terrain=[')
    for position in PATCHES:patch(d,*position)
    print(']')

if __name__=='__main__':generate(Path(sys.argv[1]))
