from pathlib import Path
import cv2,numpy as np,json
import sys
p=Path(sys.argv[1])
state=json.loads((p/'state.json').read_text())
out=[]
footprints=json.load(open("footprints.json"))
for f,view in state['rows']:
 base,trial,repeat=[cv2.imread(str(p/f'{f}-{view}-{label}.png')) for label in ['base','trial','repeat']]
 delta=np.abs(trial.astype(int)-base).max(2)
 again=np.abs(repeat.astype(int)-base).max(2)
 def center(im,x,y):
  roi=im[y-18:y+19,x-18:x+19,1].astype(float)
  weight=np.maximum(roi-175,0)
  if weight.sum()==0:return None
  yy,xx=np.indices(roi.shape)
  return [float(x-18+np.sum(xx*weight)/weight.sum()),float(y-18+np.sum(yy*weight)/weight.sum())]
 ref={36:(95,440),42:(83,448),54:(79,455)}
 a=center(base,*ref[f]) if view=='directed' else None
 b=center(trial,95,440) if view=='directed' else None
 row=dict(frame=f,view=view,changed=int((delta>0).sum()),strong=int((delta>=10).sum()),peak=int(delta.max()),repeat=int((again>0).sum()),repeatPeak=int(again.max()),base=a,trial=b)
 if view=='directed':
  mask=np.zeros_like(delta,dtype=np.uint8)
  for points in footprints[str(f)]:
   for pos in np.array(points).transpose(1,0,2):
    hull=cv2.convexHull(np.rint(pos).astype(np.int32))
    cv2.fillConvexPoly(mask,hull,1)
  mask=cv2.dilate(mask,np.ones((5,5),'u1'))
  row['outsideStrong']=int(np.sum((delta>=10)&(mask==0)))
  row['outsidePeak']=int(delta[mask==0].max())
  row['centerStrong']=int((delta[200:550,500:800]>=10).sum())
  row['redMean']=float((trial[:,:,2].astype(int)-base[:,:,2]).mean())
 print(row)
 out.append(row)

rows=json.loads(Path('featured.json').read_text())['rows']
output=dict(rows=rows,captures=out,chrome=state['chrome'])
Path('samples.mjs').write_text('export default '+json.dumps(output,allow_nan=False)+'\n')
