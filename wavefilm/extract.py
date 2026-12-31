from PIL import Image
import numpy as np,json,sys
from pathlib import Path
root=Path(sys.argv[1])
out=[]
for view in ['directed','behind']:
    images={name:np.asarray(Image.open(root/f'{view}-{name}.png'),dtype=np.int16)[:,:,:3] for name in ['base','single','triple','mask']}
    shape=images['mask'].min(2)>200
    for name in ['base','single','triple']:
        d=np.abs(images[name]-images['base'])
        mask=d.max(2)>10
        delta=d.max(2)>0
        out.append(dict(view=view,mode=name,changed=int(delta.sum()),gt10=int(mask.sum()),
            overActor=int((mask&shape).sum()),outside=int((mask&~shape).sum()),peak=int(d.max()),
            actorMax=int(d[shape].max()),actorMAE=float(d[shape].mean()),mean=float(d.mean())))
Path(__file__).with_name('metrics.json').write_text(json.dumps(out,indent=2))
