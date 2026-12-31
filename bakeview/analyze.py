from pathlib import Path
import numpy as np,json,sys
from PIL import Image
root=Path(sys.argv[1])
ref=Path(sys.argv[2])
data=json.loads((root/'state.json').read_text())
def image(path):
    return np.asarray(Image.open(path),dtype=np.int16)[:,:,:3]
def compare(a,b):
    diff=np.abs(a-b)
    strongest=diff.max(2)
    return dict(changed=int(np.count_nonzero(strongest)),gt10=int(np.count_nonzero(strongest>10)),peak=int(strongest.max()),mae=float(diff.mean()))
out={key:data[key] for key in ['originalSHA','actorSHA','chrome','runs']}
out['captures']=[]
for item in data['captures']['original']:
    view,frame=item['view'],item['frame']
    stem=f'{view}-{frame}'
    a,b=[image(root/f'{name}-{stem}.png') for name in ['original','baked']]
    metrics=dict(view=view,frame=frame,original=compare(a,b))
    frames=[a,b]
    if view!='orbit':
        c=image(ref/f'{stem}-revised.png')
        metrics['revised']=compare(c,b)
        metrics['referenceBase']=compare(a,image(ref/f'{stem}-base.png'))
        frames=[a,c,b]
    panel=Image.new('RGB',(512*len(frames),288))
    for i,p in enumerate(frames):panel.paste(Image.fromarray(p.astype('uint8')).resize((512,288)),(i*512,0))
    panel.save(root/f'{stem}-overview.jpg',quality=95)
    cx,cy=np.mean(np.asarray(item['projected'])[:,:2],axis=0)
    cx=int((1+cx)*960);cy=int((1-cy)*540)
    width=340 if view=='tight' else 200
    box=(cx-width,cy-width//2,cx+width,cy+width//2)
    panel=Image.new('RGB',(500*len(frames),250))
    for i,p in enumerate(frames):
        panel.paste(Image.fromarray(p.astype('uint8')).crop(box).resize((500,250)),(i*500,0))
    panel.save(root/f'{stem}-detail.png')
    out['captures'].append(metrics)
    print(stem,metrics['original'],metrics.get('revised'))
out['scan']=[float(m) for m in np.linalg.norm(np.subtract(data['scan']['baked'],data['scan']['original']),axis=2).max(1)*1000]
out['scrub']=[]
for a,b in zip(data['scrub']['original'],data['scrub']['baked']):
    out['scrub'].append(dict(frame=a['frame'],weightMax=max(abs(v) for v in b['weights']),maxMM=float(np.linalg.norm(np.subtract(a['positions'],b['positions']),axis=1).max()*1000),originalMS=a['submitMS'],bakedMS=b['submitMS']))
(root/'trace.json').write_text(json.dumps(out,separators=(',',':')))
