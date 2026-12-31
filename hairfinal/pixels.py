import json,numpy as np,sys
from PIL import Image
from pathlib import Path
p=Path(sys.argv[1])
d=json.load(open(p/'state.json'))
out=[]
for row in d:
 if row['mode']!='base':continue
 name=str(row['frame'])+'-'+row['view']
 a,c=[np.array(Image.open(p/(name+'-'+k+'.png'))).astype('i2')[:,:,:3] for k in ['base','B']]
 other=next(r for r in d if r['mode']=='B' and r['frame']==row['frame'] and r['view']==row['view'])
 assert np.max(np.abs(np.array(other['points'])-np.array(row['points'])))<1e-8
 points=np.array(row['points'])
 xy=np.c_[960*(points[:,0]+1),540*(1-points[:,1])]
 x0,y0=(xy.min(0)-3).astype(int)
 x1,y1=(xy.max(0)+3).astype(int)
 def diff(x,y):
    delta=np.max(abs(x-y),axis=2)
    patch=delta[y0:y1,x0:x1]
    return dict(changed=int((patch>2).sum()),peak=int(patch.max()),outside=int((delta>2).sum()-(patch>2).sum()))
 out.append(dict(frame=row['frame'],view=row['view'],B=diff(a,c)))
 if row['frame'] in [49,285]:
    x,y=np.round(xy.mean(0)).astype(int)
    panel=Image.fromarray(np.hstack([q[y-90:y+90,x-90:x+90].astype('u1') for q in [a,c]]))
    panel.save(p/(name+'-panel.png'))
Path('browser.json').write_text(json.dumps(out,indent=2))
print([r for r in out if r['frame'] in [49,285]])
