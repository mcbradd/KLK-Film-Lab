from pathlib import Path
import sys, json
from PIL import Image
import numpy as np
root=Path(sys.argv[1])
data=json.loads((root/'state.json').read_text())
rows=[]
def read(path):
 return np.asarray(Image.open(path),dtype=np.int16)[:,:,:3]
for f,v,pt in data['rows']:
 stem=f'{f}-{v}'
 a,b=[read(root/f'{stem}-{name}-0.png') for name in ['original','candidate']]
 d=np.abs(a-b)
 y,x=np.where(d.max(2)>10)
 cx,cy=(1+pt[0])*960,(1-pt[1])*540
 box=[int(x.min()),int(y.min()),int(x.max()),int(y.max())] if len(x) else None
 repeat=None
 if f==145:
  repeat=[]
  for name,base in [('original',a),('candidate',b)]:
   delta=np.abs(base-read(root/f'{stem}-{name}-1.png')).max(2)
   repeat.append([int(np.count_nonzero(delta>10)),int(delta.max())])
 rows.append(dict(frame=f,view=v,changed=int(np.count_nonzero(d.max(2))),gt10=len(x),below800=int(np.count_nonzero(d[800:].max(2)>10)),peak=int(d.max()),bbox=box,chin=[round(cx,1),round(cy,1)],repeat=repeat))
 print(f,v,len(x),int(d.max()),box,round(cx),round(cy),repeat,flush=True)
 panel=Image.new('RGB',(1536,288))
 for i,img in enumerate([a,b,np.clip(d*4,0,255)]):
  panel.paste(Image.fromarray(img.astype('uint8')).resize((512,288)),(512*i,0))
 panel.save(root/f'{stem}-overview.png')
 width=400 if v!='directed' else 160
 bounds=(int(cx-width),int(cy-width*.6),int(cx+width),int(cy+width*.6))
 panel=Image.new('RGB',(1500,300))
 for i,img in enumerate([a,b,np.clip(d*4,0,255)]):
  panel.paste(Image.fromarray(img.astype('uint8')).crop(bounds).resize((500,300)),(500*i,0))
 panel.save(root/f'{stem}-detail.png')
data['rows']=rows
(root/'trace.json').write_text(json.dumps(data,separators=(',',':')))
