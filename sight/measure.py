from pathlib import Path
from material import texture,pixels,uv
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

from scipy.spatial import cKDTree
samples=eyes[0][1][0]
assert len(samples)==635
def trace(q,frame,yaw):
 a=np.deg2rad(yaw)
 direction=np.array([np.sin(a),0,np.cos(a)])
 basis=np.array([[np.cos(a),0,-np.sin(a)],[0,1,0]]).T
 pts=q[samples]
 parts=[q[tri]]
 for item in frame['blockers']:
  verts=np.array(item['points']).reshape(-1,3)*1000
  tris=np.array(item['indices']).reshape(-1,3)
  parts.append(verts[tris])
 sizes=np.cumsum([0]+list(map(len,parts)))
 c=np.concatenate(parts)
 projected=c@basis
 center=projected.mean(1)
 radius=np.linalg.norm(projected-center[:,None],axis=2).max(1)+1e-8
 nearby=cKDTree(pts@basis).query_ball_point(center,radius)
 i=np.repeat(np.arange(len(c)),list(map(len,nearby)))
 j=np.concatenate(nearby).astype(int)
 a,b,c=c[i].transpose(1,0,2)
 u,v=b-a,c-a
 r=pts[j]-a
 h=np.cross(direction,v)
 det=(u*h).sum(1)
 valid=abs(det)>1e-12
 inv=np.divide(1,det,out=np.zeros_like(det),where=valid)
 x=(r*h).sum(1)*inv
 s=np.cross(r,u)
 y=(s@direction)*inv
 z=(s*v).sum(1)*inv
 blocked=valid&(x>=-1e-8)&(y>=-1e-8)&(x+y<=1+1e-8)&(z>1e-5)
 src=np.searchsorted(sizes[1:],i,side='right')
 result=[]
 for k in range(3):
  take=np.flatnonzero(blocked&(src==k))
  index=take[np.argsort(z[take])]
  _,first=np.unique(j[index],return_index=True)
  hit=index[first]
  loc=pts[j[hit]]+z[hit,None]*direction
  length=z[hit]
  ids=i[hit]-sizes[k]
  result.append((j[hit],ids,loc,length))
 return result

def report(frame,yaw):
 q=np.array(frame['pos']).reshape(-1,3)*1000
 parts=trace(q,frame,yaw)
 occ=np.zeros((3,len(samples)),bool)
 depth=np.full_like(occ,np.inf,dtype=float)
 faces=np.full_like(occ,-1,dtype=int)
 for k,(ix,face,loc,z) in enumerate(parts):
  occ[k,ix]=True
  depth[k,ix]=z
  faces[k,ix]=face
 hit=depth.argmin(0)
 first=[int(((hit==k)&occ[k]).sum()) for k in range(3)]
 ix,face,loc,z=parts[1]
 info=dict(frame=frame['f'],yaw=yaw,blocked=[int(v) for v in occ.sum(1)],first=first,clear=int((~occ.any(0)).sum()),portraitFaces=np.unique(face).tolist(),depthMM=[] if not len(z) else np.percentile(z,[0,50,100]).tolist(),hitXMM=[] if not len(z) else [float(loc[:,0].min()),float(loc[:,0].max())])
 if yaw==30:
  item=frame['blockers'][0]
  v=np.array(item['points']).reshape(-1,3)*1000
  tri=np.array(item['indices']).reshape(-1,3)[face]
  a,b,c=v[tri].transpose(1,0,2)
  u,vectors=b-a,c-a
  l=np.linalg.pinv(np.stack([u,vectors],axis=2))
  bary=(l@(loc-a)[...,None])[...,0]
  coords=uv[tri[:,0]]+bary[:,0,None]*(uv[tri[:,1]]-uv[tri[:,0]])+bary[:,1,None]*(uv[tri[:,2]]-uv[tri[:,0]])
  rgb=pixels(coords).astype(float)
  refs=np.array(list(texture['refs'].values()))
  nearest=np.linalg.norm(rgb[:,None]-refs[None],axis=2).argmin(1)
  info['hitRGB']=np.median(rgb,axis=0).tolist()
  info['closest']=np.bincount(nearest,minlength=3).tolist()
 return info
rows=[]
for frame in d['frames']:
 for yaw in [-30,0,10,15,20,21,22,23,24,25,26,27,28,29,30]:
  row=report(frame,yaw)
  print(frame['f'],yaw,row['blocked'],row['first'],row['clear'])
  rows.append(row)
 for endpoint in [0,635]:
  lo,hi=15,30
  for k in range(11):
   mid=(lo+hi)/2
   count=report(frame,mid)['blocked'][1]
   if count>=max(1,endpoint):hi=mid
   else:lo=mid
  print('boundary',endpoint,lo,hi)
  rows.extend([report(frame,lo),report(frame,hi)])
Path('samples.mjs').write_text('export default '+json.dumps(dict(rows=rows,texture=texture))+'\n')
