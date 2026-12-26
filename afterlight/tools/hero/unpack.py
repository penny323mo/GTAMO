"""Validate pinned CC0 source packages before extracting the art into a new directory."""
from pathlib import Path,PurePosixPath
import argparse,hashlib,json,stat,shutil,zipfile

def candidates(root,prefix,archive):
    seen=set()
    size=0
    for item in archive.infolist():
        path=PurePosixPath(item.filename)
        if item.is_dir():continue
        if (path.is_absolute() or '..' in path.parts or '\\' in item.filename or
                stat.S_ISLNK(item.external_attr>>16) or item.flag_bits&1):
            raise ValueError('unsupported path or link')
        size+=item.file_size
        if size>1_200_000_000 or item.file_size>64_000_000:raise ValueError('unexpected source size')
        if prefix=='mpfb':
            marker='/src/mpfb/data/'
            if marker in item.filename:
                path=PurePosixPath('mpfb',item.filename.split(marker,1)[1])
                if path.parts[1] not in ('targets','3dobjs','rigs'):continue
            elif len(path.parts)==2 and path.name=='LICENSE.md':
                path=PurePosixPath('mpfb','LICENSE.md')
            else:continue
        elif prefix=='system':
            if path.parts[0] not in ('skins','hair','eyes','eyelashes','eyebrows','clothes'):continue
            if path.parts[0]=='skins' and path.parts[1]!='young_asian_male':continue
            if path.parts[0]=='clothes' and path.parts[1]!='shoes06':continue
            path=PurePosixPath('system',path)
        elif not path.is_relative_to(prefix):continue
        target=(root/path).resolve()
        key=str(target).casefold()
        if key in seen or not target.is_relative_to(root):raise ValueError('ambiguous member')
        seen.add(key)
        yield item,target
    if not seen:raise ValueError('no matching art')

def main():
    args=argparse.ArgumentParser()
    args.add_argument('output',type=Path)
    args.add_argument('archives',nargs='+',type=Path)
    a=args.parse_args()
    manifests=json.loads((Path(__file__).resolve().parents[2]/'design/hero/sources.json').read_text())
    packages={s['sha256']:s['prefix'] for s in manifests}
    work=[]
    for z in a.archives:
        with z.open('rb') as stream:h=hashlib.file_digest(stream,'sha256').hexdigest()
        if h not in packages:raise ValueError('untrusted or duplicate archive '+z.name)
        with zipfile.ZipFile(z) as archive:
            work.append((z,list(candidates(a.output.resolve(),packages.pop(h),archive))))
    if packages:raise ValueError('missing '+', '.join(packages.values()))
    a.output.mkdir(exist_ok=False)
    for z,files in work:
        with zipfile.ZipFile(z) as archive:
            for member,out in files:
                out.parent.mkdir(parents=True,exist_ok=True)
                with archive.open(member) as src,out.open('xb') as dst:shutil.copyfileobj(src,dst)
        print(z.name,len(files))

if __name__=='__main__':main()
