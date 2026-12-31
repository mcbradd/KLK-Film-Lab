from pathlib import Path
import sys,json
import numpy as np
from PIL import Image
root=Path(sys.argv[1])
rows=[]
for model in ['base','normals','seams']:
 for key in ['111','110','101','100','011','010','001','000']:
    a=np.asarray(Image.open(root/f'{model}-{key}.png'),dtype=float)[:,:,:3]
    luma=a@np.array([.2126,.7152,.0722])
    def seam(y0,y1,x0,x1):
        y=np.arange(y0,y1)
        x=np.rint(np.interp(y,[y0,y1],[x0,x1])).astype(int)
        left=luma[y,x-2]
        right=luma[y,x+2]
        diff=right-left
        near=np.stack([luma[y,x+i+1]-luma[y,x+i] for i in range(-2,2)],axis=1)
        return [round(float(np.mean(diff)),2),round(float(np.mean(abs(diff))),2),round(float(np.max(abs(near))),2)]
    result=[seam(518,557,962.15,963.55),seam(558,583,963.55,965.14)]
    print(model,key,result)
    rows.append(dict(model=model,control=key,upper=result[0],lower=result[1]))
Path(__file__).with_name('seam.json').write_text(json.dumps(rows,indent=2))
