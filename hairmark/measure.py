from pathlib import Path
from PIL import Image
import numpy as np,json
from scipy.ndimage import label
from collections import Counter,defaultdict
source=Path.cwd()
out={}
for name,key in [('Mid','FittedRig-Mid'),('Shared','Senketsu-09-Shared')]:
 image=np.array(Image.open(source/f'views/{name}-clay-face-90.png'))
 mask=(image[:,:,:3].max(2)<8)&(image[:,:,3]>250)
 cc,n=label(mask)
 y,x=np.where(cc==cc[202,233])
 print(name,len(x),x.min(),x.max(),y.min(),y.max())
 data=np.load(source/(key+'.npz'))
 p,t=data['p'],data['t']
 xy=np.c_[239.5+p[:,1]*1.6,239.5-(p[:,2]-1555)*1.6]
 ix=np.flatnonzero((xy[t])[:,:,0].min(1)<250)
 ix=ix[(xy[t[ix]][:,:,0].max(1)>215)&(xy[t[ix]][:,:,1].max(1)>182)&(xy[t[ix]][:,:,1].min(1)<220)]
 a,b,c=xy[t[ix]].transpose(1,0,2)
 d=b-a;e=c-a
 det=d[:,0]*e[:,1]-d[:,1]*e[:,0]
 det[np.abs(det)<1e-12]=np.nan
 def ray(x,y):
  q=np.array([x,y])-a
  u=(q[:,0]*e[:,1]-q[:,1]*e[:,0])/det
  v=(d[:,0]*q[:,1]-d[:,1]*q[:,0])/det
  ids=np.where((u>=0)&(v>=0)&(u+v<=1))[0]
  depth=(p[t[ix[ids]]][:,:,0]*np.c_[1-u[ids]-v[ids],u[ids],v[ids]]).sum(1)
  order=np.argsort(-depth)
  return ix[ids[order]],depth[order]

 v,first,inv=np.unique(np.round(p,4),axis=0,return_index=True,return_inverse=True)
 inv=inv.ravel()
 edges=Counter(tuple(sorted([i,j])) for row in inv[t] for i,j in zip(row,np.roll(row,1)))
 adj=defaultdict(list)
 for (i,j),count in edges.items():
  if count==1:adj[i].append(j);adj[j].append(i)
 candidates=[]
 for i in adj:
  if v[i,0]<70 or abs(v[i,1]+4)>20 or abs(v[i,2]-1578)>20:continue
  for j in adj[i]:
   for k in adj[j]:
    for l in adj[k]:
     if len({i,j,k,l})==4 and i in adj[l] and i==min(i,j,k,l) and j<l:candidates.append([i,j,k,l])
 assert len(candidates)==1
 ring=first[candidates[0]]
 polygon=xy[ring]
 def area(ring):
  return np.linalg.norm(np.cross(p[ring[1]]-p[ring[0]],p[ring[2]]-p[ring[0]]))*.5
 def cover(x,y,tri):
  a,b,c=xy[tri]
  u,v=b-a,c-a
  q=np.array([x,y])-a
  det=u[0]*v[1]-u[1]*v[0]
  a=(q[0]*v[1]-q[1]*v[0])/det
  b=(u[0]*q[1]-u[1]*q[0])/det
  return a>=0 and b>=0 and a+b<=1
 tris=[ring[[0,1,2]],ring[[0,2,3]]]
 mark=[(int(a),int(b)) for a,b in zip(x,y)]
 direct=[ray(a,b)[1] for a,b in mark]
 near=sum(len(q)>0 and q[0]>0 for q in direct)
 far=sum(len(q)>0 and q[0]<0 for q in direct)
 covered=sum(any(cover(a,b,tr) for tr in tris) for a,b in mark)
 projectedArea=abs(np.sum(polygon[:,0]*np.roll(polygon[:,1],-1)-polygon[:,1]*np.roll(polygon[:,0],-1)))*.5
 depth=ray(233,202)[1]
 ringNormals=[]
 for q in [tris,[ring[[1,2,3]],ring[[1,3,0]]]]:
  normals=np.array([np.cross(p[r[1]]-p[r[0]],p[r[2]]-p[r[0]]) for r in q])
  normals/=np.linalg.norm(normals,axis=1)[:,None]
  ringNormals.append(float(np.degrees(np.arccos(np.clip(np.dot(*normals),-1,1)))))
 result=dict(diagonalAnglesDeg=ringNormals,markPixels=len(x),near=int(near),far=int(far),covered=covered,boundaryEdges=len(ring),areaMM2=float(sum(area(r) for r in tris)),projectedPixels=float(projectedArea),centerDepthMM=float(depth[0]),nearbyMM=[float(ray(*pt)[1][0]) for pt in [(233,190),(233,215),(219,202),(247,202)]])
 out[name]=result
 print(name,result)
Path('trace.json').write_text(json.dumps(out,indent=2))
