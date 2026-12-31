"""Extract numeric evidence from private runs. Arguments: reference run directory and buffered run directory."""
from pathlib import Path
import sys, json
from PIL import Image
import numpy as np

def crop(path):
    with Image.open(path) as image:
        assert image.size == (960,540)
        return np.asarray(image,dtype=np.float32)[90:440,130:830]

def distance(a,b):
    return round(float(np.abs(a-b).mean()),6)

def frames(root,index):
    for path in sorted((root/f'images-{index}').glob('*.jpg')):
        yield float(path.stem[5:]),crop(path)

ref,root=map(Path,sys.argv[1:3])
sample=list(frames(ref,0))
reference_run=json.loads((ref/'result.json').read_text())[0]
submitted=reference_run['summary']['firstSubmitMS']
reference=next(image for time,image in sample if 0<time<submitted and any(t>submitted and distance(image,later)==0 for t,later in sample))
records=json.loads((root/'result.json').read_text())
data=dict(build=records[0]['build'],chrome=records[0]['chrome'],resolution=[1920,1080],runs=[])
for i,record in enumerate(records):
    trial=record['trial']
    key=trial['key']
    elapsed=lambda t: round(t-key['issued'],3)
    images=[]
    previous=None
    for time,image in frames(root,i):
        images.append([time,distance(image,reference),distance(image,previous) if previous is not None else None])
        previous=image
    submissions=[[f['phase'],f['frame'],elapsed(f['drawStart']),elapsed(f['drawEnd'])] for f in trial['frames']]
    data['runs'].append(dict(trusted=key['trusted'],handledMS=elapsed(key['handled']),firstRAFms=elapsed(trial['firstRAF']),
        hudMS=elapsed(trial['hudMS']),readyMS=round(trial['readyMS'],1),label=trial['playLabel'],
        preview=[[elapsed(t),f] for t,f in trial['previewFrames']],images=images,
        callbacks=[[round(t,3),round(f,5)] for t,f,_ in trial['callbacks']],submissions=submissions))
Path(__file__).with_name('trace.json').write_text(json.dumps(data,separators=(',',':'))+'\n')
