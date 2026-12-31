from PIL import Image
import numpy as np,json,sys
from pathlib import Path
root=Path(sys.argv[1])
out=[]
for view in ['directed','behind']:
    a,b=[np.asarray(Image.open(root/f'{view}-{name}.png'),dtype=np.int16)[:,:,:3] for name in ['original','lit']]
    d=np.abs(a-b)
    rgb=np.array([.2126,.7152,.0722])
    luma=(b-a)@rgb
    out.append(dict(view=view,changed=int(np.count_nonzero(d.max(2))),gt10=int(np.count_nonzero(d.max(2)>10)),
        peak=int(d.max()),luma=float(luma.mean()),meanAbs=float(d.mean()),centerLuma=float(luma[250:850,680:1240].mean()),
        brightened=int(np.count_nonzero(luma>10))))
Path(__file__).with_name('metrics.json').write_text(json.dumps(out,indent=2))
