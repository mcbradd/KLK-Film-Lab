from pathlib import Path
from PIL import Image
import numpy as np,sys,json
root=Path(sys.argv[1])
data=json.loads((root/'state.json').read_text())
def load(file):
    return np.asarray(Image.open(file),dtype=np.int16)[:,:,:3]
def compare(a,b):
    diff=np.abs(a-b)
    d=diff.max(2)
    y,x=np.where(d>10)
    return dict(changed=int(np.count_nonzero(d)),gt10=len(x),peak=int(d.max()),mae=float(diff.mean()),
        bbox=[int(x.min()),int(y.min()),int(x.max()),int(y.max())] if len(x) else None)
rows=[]
for frame,view in data['rows']:
    stem=f'{frame}-{view}'
    a,b,c,d=[load(root/f'{stem}-{name}-{rep}.png') for name in ['original','candidate'] for rep in [0,1]]
    delta=compare(a,c)
    rows.append(dict(frame=frame,view=view,delta=delta,baseRepeat=compare(a,b),candidateRepeat=compare(c,d)))
    print(stem,delta['changed'],delta['gt10'],delta['peak'],delta['bbox'],rows[-1]['baseRepeat']['gt10'],rows[-1]['candidateRepeat']['gt10'])
    panel=Image.new('RGB',(1500,281))
    for i,img in enumerate([a,c,np.clip(np.abs(a-c)*6,0,255)]):
        panel.paste(Image.fromarray(img.astype('uint8')).resize((500,281)),(i*500,0))
    panel.save(root/f'{stem}-overview.png')
    if view!='directed':
        panel=Image.new('RGB',(1500,250))
        for i,img in enumerate([a,c,np.clip(np.abs(a-c)*6,0,255)]):
            panel.paste(Image.fromarray(img.astype('uint8')).crop((400,440,1520,1000)).resize((500,250)),(i*500,0))
        panel.save(root/f'{stem}-detail.png')
data['rows']=rows
(root/'trace.json').write_text(json.dumps(data,separators=(',',':')))
