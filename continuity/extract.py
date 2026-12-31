"""Derive pixel distances from private runs. Supply reference, delay, buffer and stagger folders."""
from pathlib import Path
import json, sys
from PIL import Image
import numpy as np

def read(root,index):
    for f in sorted((root/f'images-{index}').glob('*.jpg')):
        time=float(f.stem[5:])
        if time>=0:
            with Image.open(f) as image:
                assert image.size==(960,540)
                yield time,np.asarray(image,dtype=np.float32)[90:440,130:830]

def difference(a,b):
    return round(float(np.abs(a-b).mean()),4)

ref,*folders=map(Path,sys.argv[1:])
samples=[]
for t,pixels in read(ref,0):
    if not samples or difference(samples[-1][1],pixels)>1:
        samples.append((t,pixels))
assert len(samples)==13
data=dict(referenceMS=[t for t,_ in samples],runs=[])
for variant,folder in zip(['delay','buffer','stagger'],folders):
    records=json.loads((folder/'result.json').read_bytes())
    for i,record in enumerate(records):
        trial=record['trial']
        key=trial['key']
        elapsed=lambda t:round(t-key['issued'],3)
        images=[]
        previous=None
        for t,pixels in read(folder,i):
            if t>1050:break
            diffs=[difference(pixels,ref) for _,ref in samples]
            images.append([t,diffs,None if previous is None else difference(previous,pixels)])
            previous=pixels
        data.update(build=record['build'],chrome=record['chrome'],resolution=[1920,1080])
        data['runs'].append(dict(variant=variant,readyMS=round(trial['readyMS'],1),trusted=key['trusted'],
            queueMS=elapsed(key['handled']),playMS=elapsed(trial['playMS']),hudMS=elapsed(trial['hudMS']),
            callbacks=[[round(t,3),round(f,5)] for t,f,_ in trial['callbacks']],
            submissions=[[f['phase'],f['frame'],elapsed(f['drawStart']),elapsed(f['drawEnd'])] for f in trial['frames']],
            images=images))
Path(__file__).with_name('trace.json').write_text(json.dumps(data,separators=(',',':'))+'\n')
