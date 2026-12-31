import json,numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
d=json.load(open('head.json'))
p=np.array(d['p'])*1000
tri=np.array(d['tri']).reshape(-1,3)
w=d['weights']
a,b=tri.ravel(),np.roll(tri,1,axis=1).ravel()
n,groups=connected_components(coo_matrix((np.ones(len(a)),(a,b)),shape=(len(p),len(p))),directed=False)

eyes=[]
for g in np.flatnonzero(np.bincount(groups)==8901):
 side=np.sign(p[groups==g,0].mean())
 mid,cz=(-44,1535.6) if side<0 else (24.5,1537.2)
 r=np.hypot(p[:,0]-mid+side*1.32,p[:,1]-cz-.17)
 eyes.append((int(g),[np.flatnonzero((groups==g)&(r<=limit)) for limit in [2.34,5.45,6.57]]))
eyes.sort(key=lambda pair:p[groups==pair[0],0].mean())
from numba import njit,prange
from pathlib import Path
samples=np.concatenate([m[0] for _,m in eyes])
assert [len(m[0]) for _,m in eyes]==[635,546]

@njit(parallel=True)
def grid(verts,faces,angles,ids):
 out=np.zeros((len(angles),2),np.int32)
 for k in prange(len(angles)):
  a,e=np.deg2rad(angles[k,0]),np.deg2rad(angles[k,1])
  x=verts[:,0]*np.cos(a)-verts[:,2]*np.sin(a)
  z=verts[:,0]*np.sin(a)+verts[:,2]*np.cos(a)
  y=verts[:,1]*np.cos(e)-z*np.sin(e)
  z=verts[:,1]*np.sin(e)+z*np.cos(e)
  order=np.argsort(y[ids])
  keys=y[ids[order]]
  low,high=keys[0],keys[-1]
  left,right=np.min(x[ids]),np.max(x[ids])
  clear=np.ones(len(ids),np.int32)
  for f in faces:
   i,j,h=f
   bottom=min(y[i],y[j],y[h])
   if bottom>high:continue
   top=max(y[i],y[j],y[h])
   if top<low:continue
   xl,xr=min(x[i],x[j],x[h]),max(x[i],x[j],x[h])
   if xl>right or xr<left:continue
   ux,uy=x[j]-x[i],y[j]-y[i]
   vx,vy=x[h]-x[i],y[h]-y[i]
   det=ux*vy-uy*vx
   if abs(det)<=1e-12:continue
   for l in range(np.searchsorted(keys,bottom-1e-7),len(keys)):
    if keys[l]>top+1e-7:break
    r=order[l]
    s=ids[r]
    if not clear[r] or x[s]<xl-1e-7 or x[s]>xr+1e-7:continue
    dx,dy=x[s]-x[i],y[s]-y[i]
    u,v=(dx*vy-dy*vx)/det,(ux*dy-uy*dx)/det
    if min(u,v)>=-1e-8 and u+v<=1+1e-8 and u*(z[j]-z[i])+v*(z[h]-z[i])+z[i]-z[s]>1e-5:
     clear[r]=0
  out[k,0]=clear[:635].sum()
  out[k,1]=clear[635:].sum()
 return out

angles=np.array([(yaw,pitch) for pitch in range(-30,31,5) for yaw in range(-180,180,5)])
rows=[]
for frame in d['frames']:
 f=frame['f']
 if f not in (10,30,48,63,116,145,222,275,333,354):continue
 v=[np.array(frame['pos']).reshape(-1,3)]
 faces=[tri]
 for b in frame['blockers']:
  faces.append(np.array(b['indices']).reshape(-1,3)+sum(map(len,v)))
  v.append(np.array(b['points']).reshape(-1,3))
 visible=grid(np.concatenate(v)*1000,np.concatenate(faces),angles,samples)
 rows.append([f,visible.tolist()])
 print(f,visible.max(axis=0),flush=True)
Path('samples.mjs').write_text('export default '+json.dumps(rows,separators=(',',':'))+'\n')
