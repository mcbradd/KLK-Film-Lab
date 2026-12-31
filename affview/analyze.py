from pathlib import Path
import numpy as np,sys,json
from PIL import Image
work=Path(sys.argv[1])
data=json.loads((work/'state.json').read_text())
out=dict(chrome=data['chrome'],rows=[],scans=data['scans'],scrub={k:[[r['frame'],r['weight'],r['maxMM'],r['error']] for r in v] for k,v in data['scrub'].items()})
for a,b,c,d in zip(*[iter(data['rows'])]*4):
    prefix=f'{a["view"]}-{a["frame"]}'
    tex=[np.asarray(Image.open(work/f'{prefix}-{name}.png'),dtype=np.int16)[:,:,:3] for name in ['base','protected','revised','base-repeat']]
    for row,img in zip([b,c,d],tex[1:]):
        change=np.abs(tex[0]-img)
        y,x=np.where(change.max(2)>1)
        box=[int(x.min()),int(y.min()),int(x.max()),int(y.max())] if len(x) else None
        metrics=dict(view=a['view'],frame=a['frame'],name=row['candidate'] if row is not d else 'repeat',maxMM=row['maxMM'],error=row['error'],changed=int(np.count_nonzero(change.max(2))),gt1=len(x),gt10=int(np.count_nonzero(change.max(2)>10)),box=box,peak=int(change.max()),mae=float(change.mean()))
        print(metrics['view'],metrics['frame'],metrics['name'],metrics['changed'],metrics['gt10'],metrics['peak'],box)
        out['rows'].append(metrics)
    panel=Image.new('RGB',(1536,288))
    for i,p in enumerate(tex[:3]):
        panel.paste(Image.fromarray(p.astype('uint8')).resize((512,288)),(i*512,0))
    panel.save(work/f'{prefix}-overview.jpg',quality=94)
    cx,cy=np.mean(np.asarray(a['projected'])[:,:2],axis=0)
    cx=int((1+cx)*960);cy=int((1-cy)*540)
    width=350 if a['view']=='tight' else 190
    crop=(cx-width,cy-width//2,cx+width,cy+width//2)
    panel=Image.new('RGB',(1500,250))
    for i,p in enumerate(tex[:3]):
        panel.paste(Image.fromarray(p.astype('uint8')).crop(crop).resize((500,250)),(i*500,0))
    panel.save(work/f'{prefix}-detail.png')
(work/'metrics.json').write_text(json.dumps(out,separators=(',',':')))
