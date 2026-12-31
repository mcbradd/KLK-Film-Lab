from pathlib import Path
import json,sys
import numpy as np
from PIL import Image
root=Path(sys.argv[1])
out=[]
for view in ['directed','behind','oblique']:
    images={name:np.asarray(Image.open(root/f'{view}-{name}.png'),dtype=np.int16)[:,:,:3] for name in ['base','triple','guard','mask']}
    shape=images['mask'].min(2)>200
    for name in ['base','triple','guard']:
        d=np.abs(images[name]-images['base'])
        mask=d.max(2)>10
        delta=d.max(2)>0
        out.append(dict(view=view,mode=name,changed=int(delta.sum()),gt10=int(mask.sum()),
            overActor=int((mask&shape).sum()),outside=int((mask&~shape).sum()),peak=int(d.max()),
            actorMax=int(d[shape].max()),actorMAE=float(d[shape].mean()),mean=float(d.mean())))
Path(__file__).with_name('metrics.json').write_text(json.dumps(out,indent=2))
Path(__file__).with_name('timing.json').write_bytes((root/'timing.json').read_bytes())
