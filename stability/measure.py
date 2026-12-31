from pathlib import Path
import cv2,numpy as np,json
cv2.setNumThreads(1)
cv2.ocl.setUseOpenCL(False)
import hashlib,sys
path=Path(sys.argv[1])
assert hashlib.sha256(path.read_bytes()).hexdigest()=='1211237bef0d32b60150ccafd8375cb6b8ffc25e9eaa0487511392bd87ba34b4'
cap=cv2.VideoCapture(str(path))
assert cap.get(cv2.CAP_PROP_FPS)==24 and cap.get(cv2.CAP_PROP_FRAME_COUNT)==361
imgs=[]
for i in range(55):
 ok,img=cap.read()
 assert ok
 if i>=36:imgs.append(img[:,:,1])
def track(a,b,x,y,half,margin=35):
 roi=a[y-half:y+half+1,x-half:x+half+1]
 dst=b[y-half-margin:y+half+margin+1,x-half-margin:x+half+margin+1]
 c=cv2.matchTemplate(dst,roi,cv2.TM_CCOEFF_NORMED)
 _,score,_,(u,v)=cv2.minMaxLoc(c)
 def interp(k,l,r):
  return .5*(k-r)/(k-2*l+r) if abs(k-2*l+r)>1e-10 else 0
 du=interp(*c[v,u-1:u+2]) if 0<u<2*margin else 0
 dv=interp(*c[v-1:v+2,u]) if 0<v<2*margin else 0
 return np.array([u-margin+du,v-margin+dv]),score
def center(img,x,y,h,t):
 r=img[y-h:y+h+1,x-h:x+h+1].astype(float)
 a=np.maximum(r-t,0)
 Y,X=np.indices(r.shape)
 if not a.sum():return np.array([np.nan,np.nan])
 return np.array([(a*X).sum()/a.sum()-h,(a*Y).sum()/a.sum()-h])

rows=[]
for x,y in [(1126,95),(319,103),(99,419)]:
 data=[]
 for i,img in enumerate(imgs):
  direct,score=track(imgs[0],img,x,y,25)
  near,cs=track(imgs[max(i-1,0)],img,x,y,25)
  offset=center(img,x,y,12,175)
  data.append(dict(frame=i+36,offset=direct.tolist(),score=score,step=near.tolist(),stepScore=cs,centroid=offset.tolist() if np.isfinite(offset).all() else None))
 valid=[r for r in data if r['score']>=.7]
 print(x,y,len(valid),'scores',np.round([r['score'] for r in data],2))
 print('shift',np.round([r['offset'] for r in valid],2))
 rows.append(dict(center=[x,y],rows=data))
Path('samples.mjs').write_text('export default '+json.dumps(rows)+'\n')
