from PIL import Image
import numpy as np,json
from pathlib import Path
a,b=[np.array(Image.open(f'{name}/sample_000.png')).astype('i2') for name in ['patched','original']]
d=abs(a-b).max(2)
y,x=np.where(d>0)
r=dict(width=a.shape[1],height=a.shape[0],pixels=len(x),peak=int(d.max()),over2=int((d>2).sum()),bbox=[int(x.min()),int(y.min()),int(x.max()),int(y.max())] if len(x) else [])
Path('pixels.json').write_text(json.dumps(r,indent=2))
