"""Build the dressed, mobile game character in the isolated character workspace."""
from pathlib import Path
import json,sys,hashlib
from fit import fitted
from shape import surface,refine,tailor
from glb import Document
from satchel import workshop
from portrait import eyes,trim,tufts,occlude
from tailoring import embroider,runners
here=Path.cwd()
parts,bones=fitted(here)
doc=Document(bones)
for spec in json.loads((here/'art/records.json').read_text()):
    doc.picture(spec['name'],here/'art'/spec['out'])
summary={}
dressed={}
for name,mesh in parts.items():
    if name=='Trousers':mesh=refine(refine(mesh))
    if name=='Polo':mesh=refine(mesh)
    tailor(mesh,bones)
    if name=='Iris':
        dressed[name],dressed['Cornea']=eyes(mesh)
    elif name=='Hair':
        dressed[name]=trim(mesh)
        dressed['Crown']=tufts(dressed[name],bones)
    else:dressed[name]=surface(mesh)
for accessory in workshop(dressed,bones):dressed[accessory['name']]=accessory
dressed['Stitch']=embroider(dressed)
dressed['RunnerTrim']=runners(dressed,bones)
occlude(dressed)
for name,part in dressed.items():
    doc.part(part)
    summary[name]=len(part['faces'])
path=Path(sys.argv[1] if len(sys.argv)>1 else 'long.glb')
doc.save(path)
print(summary,'total',sum(summary.values()),'bytes',path.stat().st_size,hashlib.sha256(path.read_bytes()).hexdigest())
