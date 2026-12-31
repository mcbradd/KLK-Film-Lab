from pathlib import Path
import sys,json
from PIL import Image
import numpy as np
root=Path(sys.argv[1])
data=json.loads((root/'trace.json').read_text())
out=[]
for name in ['original','candidate']:
 im=np.asarray(Image.open(root/f'285-low-{name}-0.png'),dtype=np.float32)[:,:,:3]
 brightness=im@np.array([.2126,.7152,.0722])
 y=np.arange(619,725)
 x=np.rint(np.interp(y,[619,655,725],[964,969,974])).astype(int)
 delta=brightness[y,x+2]-brightness[y,x-2]
 steps=np.stack([brightness[y,x+k+1]-brightness[y,x+k] for k in range(-2,2)],axis=1)
 for sl in [slice(0,36),slice(36,None),slice(None)]:
    v=np.abs(delta[sl])
    out.append(dict(name=name,first=int(y[sl][0]),last=int(y[sl][-1]),mean=float(v.mean()),p95=float(np.percentile(v,95)),peak=float(np.abs(steps[sl]).max())))
    print(out[-1])
data['seam']=out
(root/'trace.json').write_text(json.dumps(data,separators=(',',':')))
