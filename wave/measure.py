import numpy as np
from scipy.spatial import ConvexHull
import cv2,json,math
from pathlib import Path
N=2048
i=np.arange(N)
h=1-2*(i+.5)/N
a=i*np.pi*(3-np.sqrt(5))
dirs=np.stack([np.cos(a)*np.sqrt(1-h*h),h,np.sin(a)*np.sqrt(1-h*h)],axis=1)
dirs=np.vstack([dirs,np.eye(3),-np.eye(3),[[0,np.cos(np.pi/6),np.sin(np.pi/6)],[0,np.cos(np.pi/6),-np.sin(np.pi/6)]]])
def unit(v):return v/np.linalg.norm(v)
def axes(n):
 u=unit(np.cross(n,[0,0,1] if abs(n[2])<.95 else [1,0,0]))
 return np.stack([u,np.cross(n,u)])
def torus(n,segments):
 basis=axes(n)
 t=np.arange(segments)*2*np.pi/segments
 s=np.arange(12)*2*np.pi/12
 circle=np.cos(t)[:,None]*basis[0]+np.sin(t)[:,None]*basis[1]
 points=(circle[:,None]*(.1+.04*np.cos(s)[None,:,None])+.008*np.sin(s)[None,:,None]*n)/.14
 p=np.arange(segments*12).reshape(segments,12)
 q=np.roll(p,-1,axis=0)
 r=np.roll(q,-1,axis=1)
 v=np.roll(p,-1,axis=1)
 tri=np.stack([np.stack([p,q,r],axis=-1),np.stack([p,r,v],axis=-1)]).reshape(-1,3)
 return points.reshape(-1,3),tri
layouts={'single':[[0,1,0]],'pair':[[0,np.cos(np.pi/6),s*np.sin(np.pi/6)] for s in [-1,1]],'orthogonal':np.eye(3)}
rays=np.stack([np.cos(np.arange(360)*np.pi/180),np.sin(np.arange(360)*np.pi/180)],axis=1)
def measure(rings,d,grid=192):
 basis=axes(d)
 image=np.zeros((grid,grid),np.uint8)
 reach=np.zeros(360)
 widths=[]
 for points,tri in rings:
  xy=points@basis.T
  hull=xy[ConvexHull(xy).vertices]
  edge=np.roll(hull,-1,axis=0)-hull
  normal=np.stack([edge[:,1],-edge[:,0]],axis=1)
  dist=(normal*hull).sum(1)
  rad=1/np.max(rays@(normal/dist[:,None]).T,axis=1)
  reach=np.maximum(reach,rad)
  widths.append(float(np.min(dist/np.linalg.norm(normal,axis=1))))
  coords=np.rint((xy+1)*(grid-1)/2).astype('i4')
  for t in coords[tri]:
   cv2.fillConvexPoly(image,t,1)
 return [float(min(widths)),float(max(widths)),float(reach.min()),int((reach>=.8).sum()),float(image.sum()/((grid-1)/2)**2/np.pi)]
out={}
resolution={}
for name,ns in layouts.items():
 rings=[torus(np.array(n),48//len(ns)) for n in ns]
 assert sum(len(t) for _,t in rings)==1152
 rows=[measure(rings,d) for d in dirs]
 data=np.array(rows)
 print(name,'min',data.min(0),'median',np.median(data,0),'max',data.max(0),flush=True)
 out[name]=rows
 probes=np.unique([data[:,4].argmin(),data[:,3].argmin(),data[:,2].argmin(),0,N+2,N+5])
 resolution[name]=[[int(k),float(data[k,4]),measure(rings,dirs[k],384)[4]] for k in probes]
Path('samples.mjs').write_text('export default '+json.dumps(dict(directions=dirs.tolist(),layouts=out,resolution=resolution))+'\n')
