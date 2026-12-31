import json,numpy as np,sys
from PIL import Image
from pathlib import Path
p=Path(sys.argv[1])
d=json.load(open(p/'state.json'))
out=[]
for row in d:
 if row['mode']!='base':continue
 name=str(row['frame'])+'-'+row['view']
 a,b,c=[np.array(Image.open(p/(name+'-'+k+'.png'))).astype('i2')[:,:,:3] for k in ['base','patch','bare']]
 points=np.array(row['points'])
 xy=np.c_[960*(points[:,0]+1),540*(1-points[:,1])]
 x0,y0=(xy.min(0)-3).astype(int)
 x1,y1=(xy.max(0)+3).astype(int)
 def mask(x):
    z=x[y0:y1,x0:x1]
    return (z[:,:,1]>180)&(z[:,:,0]<70)&(z[:,:,2]<70)
 vis=mask(b)
 bare=mask(c)
 orig=a[y0:y1,x0:x1][vis]
 out.append(dict(frame=row['frame'],view=row['view'],visible=int(vis.sum()),bare=int(bare.sum()),medianRGB=np.median(orig,axis=0).tolist() if len(orig) else None))
 if row['frame'] in [49,285]:
    center=np.round(xy.mean(0)).astype(int)
    x,y=center
    panel=Image.fromarray(np.hstack([q[y-90:y+90,x-90:x+90].astype('u1') for q in [a,b,c]]))
    panel.save(p/(name+'-panel.png'))
print(out)
Path('browser.json').write_text(json.dumps(out,indent=2))
