from pathlib import Path
import sys,json
import numpy as np
from PIL import Image
root=Path(sys.argv[1])
data=json.loads((root/'state.json').read_text())
out=[]
for f,y,e in data['rows']:
    stem=f'{f}_{y}_{e}'
    images=[np.asarray(Image.open(root/f'{stem}_{k}.png'),dtype=np.int16)[:,:,:3] for k in ['base','R','L']]
    results=[]
    for img in images[1:]:
        d=np.abs(images[0]-img).max(2)
        ys,xs=np.where(d>10)
        results.append([len(xs),int(d.max()),[int(xs.min()),int(ys.min()),int(xs.max()),int(ys.max())] if len(xs) else None])
    out.append([f,y,e,results])
Path(__file__).with_name('metrics.json').write_text(json.dumps(out))
