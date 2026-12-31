from pathlib import Path
import cv2,numpy as np,json
cv2.setNumThreads(1)
cv2.ocl.setUseOpenCL(False)
d=json.load(open('poses.json'))
p=np.array(d['projections']).reshape(-1,4,4).transpose(0,2,1)
stars=np.array(d['stars']).reshape(-1,3)
def project(points,cam):
 clip=np.c_[points,np.ones(len(points))]@cam.T
 ndc=clip[:,:2]/clip[:,3:4]
 return np.array([640.,360.])+ndc*[640.,-360.]
sp=np.array([project(stars,cam) for cam in p])

def capture(path):
 cap=cv2.VideoCapture(str(path),cv2.CAP_FFMPEG)
 imgs=[]
 for i in range(55):
  ok,img=cap.read()
  assert ok
  if i in [36,42,54]:imgs.append(img)
 return imgs
import sys,os,hashlib
sourceFile=Path(sys.argv[1])
filmFile=Path(os.environ['FILM_ROOT'])/'Senketsu-09.mp4'
assert hashlib.sha256(sourceFile.read_bytes()).hexdigest()=='1211237bef0d32b60150ccafd8375cb6b8ffc25e9eaa0487511392bd87ba34b4'
assert hashlib.sha256(filmFile.read_bytes()).hexdigest()=='dac4fa235f03dba2bf3076a9285a6623f0661bb5b1f3ba0a869872add102bc21'
ref=capture(sourceFile)
r09=capture(filmFile)
def center(img,xy,scale,half=12,threshold=175):
 x,y=np.rint(xy*scale).astype(int)
 w=int(round(half*scale))
 roi=img[y-w:y+w+1,x-w:x+w+1,1].astype(float)
 ys,xs=np.indices(roi.shape)
 v=np.maximum(roi-threshold,0)
 xx,yy=(v*xs).sum()/v.sum(),(v*ys).sum()/v.sum()
 return np.array([x-w+xx,y-w+yy])/scale
source=np.array([center(img,np.array([99,419]),1.) for img in ref])
viewer=np.array([center(img,xy,1.5) for img,xy in zip(r09,sp[:,0])])
print('source',source,'r09',viewer,'model',sp[:,0])
print('shift',np.linalg.norm(source[2]-source[0]),np.linalg.norm(viewer[2]-viewer[0]),np.linalg.norm(sp[2,0]-sp[0,0]))
print('error',np.linalg.norm(viewer-sp[:,0],axis=1))
def size(part,cam):
 xy=project(part,cam)
 return np.ptp(xy,axis=0)
head=[np.concatenate([np.array(q['pos']).reshape(-1,3) for q in parts if q['name'].startswith('Shared')]) for parts in d['positions']]
glove=[np.array(parts[-1]['pos']).reshape(-1,3)[[any('LeftHand' in bone and wt>.5 for bone,wt in w) for w in parts[-1]['weights']]] for parts in d['positions']]
result={'reference':source.tolist(),'r09':viewer.tolist(),'star':sp[:,0].tolist(),'starDrifts':np.linalg.norm(sp[2]-sp[0],axis=1).tolist()}
for label,parts in [('head',head),('glove',glove)]:
 rows=np.array([[size(part,cam) for cam in p] for part in parts])
 print(label,'actual',np.round(rows[[0,1,2],[0,1,2]],2),'held camera',np.round(rows[:,0],2),'held pose',np.round(rows[0],2))
 result[label]=rows.tolist()

checks=[]
for half in [8,12,16,20,24]:
 for threshold in [150,175]:
  c=np.array([center(img,[99,419],1,half,threshold) for img in ref])
  a=np.array([center(img,xy,1.5,half,threshold) for img,xy in zip(r09,sp[:,0])])
  checks.append([half,threshold,float(np.linalg.norm(c[2]-c[0])),float(np.linalg.norm(a[2]-a[0]))])
result['checks']=checks
source=np.array([99.,419.])
ndc=(source-[640,360])/[640,-360]
H=np.array([ndc[0],ndc[1],0,1])
A=np.linalg.inv(p[0])@H
A=A[:3]/A[3]
D=np.array(d['cameras'][0])
V=A-D
def project(z):
 pt=D+V*((z-D[2])/V[2])
 clip=p@np.r_[pt,1]
 xy=clip[:,:2]/clip[:,3:4]*[640,-360]+[640,360]
 return xy,np.linalg.norm(xy[2]-xy[0])
for z in [-17.7,-36,-100,-350,-1000]:
 xy,offset=project(z)
 print(z,offset,xy)
lo,hi=-3000,0
for k in range(40):
 mid=(lo+hi)/2
 if project(mid)[1]>2.2360679775:hi=mid
 else:lo=mid
print('depth',lo)
result['depthAtMaxPixelShift']=float(lo)
result['sourceRayProjectedAt36M']=project(-36)[0].tolist()

result['depthTests']=[[z,float(project(z)[1])] for z in [-17.7,-36,-72,-100,-350,-1000]]
Path('samples.mjs').write_text('export default '+json.dumps(result,allow_nan=False)+'\n')
