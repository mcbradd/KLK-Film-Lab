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
samples=np.concatenate([eye[1][-1] for eye in eyes])
counts=[[len(mask) for mask in masks] for _,masks in eyes]
assert counts==[[635,3359,4519],[546,2893,3936]]
lookup=np.full(len(p),-1)
lookup[samples]=np.arange(len(samples))
from scipy.spatial import cKDTree
def exposure(q,yaw):
 a=np.deg2rad(yaw)
 projected=q@np.array([[np.cos(a),0,np.sin(a)],[0,1,0],[-np.sin(a),0,np.cos(a)]])
 c=projected[tri]
 for item in frame['blockers']:
  verts=np.array(item['points']).reshape(-1,3)*1000
  tris=np.array(item['indices']).reshape(-1,3)
  other=verts[tris]@np.array([[np.cos(a),0,np.sin(a)],[0,1,0],[-np.sin(a),0,np.cos(a)]])
  c=np.concatenate([c,other])
 pts=projected[samples]
 center=c.mean(1)
 radius=np.linalg.norm(c[:,:,:2]-center[:,None,:2],axis=2).max(1)+1e-8
 nearby=cKDTree(pts[:,:2]).query_ball_point(center[:,:2],radius)
 i=np.repeat(np.arange(len(c)),list(map(len,nearby)))
 j=np.concatenate(nearby).astype(int)
 a,b,c=c[i].transpose(1,0,2)
 u,v=b-a,c-a
 r=pts[j]-a
 det=u[:,0]*v[:,1]-u[:,1]*v[:,0]
 valid=abs(det)>1e-12
 d=np.where(valid,det,1)
 x=(r[:,0]*v[:,1]-r[:,1]*v[:,0])/d
 y=(u[:,0]*r[:,1]-u[:,1]*r[:,0])/d
 blocked=valid&(x>=-1e-8)&(y>=-1e-8)&(x+y<=1+1e-8)&(x*u[:,2]+y*v[:,2]-r[:,2]>1e-5)
 visible=np.ones(len(pts),bool)
 visible[j[blocked]]=False

 def count(mask):
  return [int(mask[lookup[ix]].sum()) for _,masks in eyes for ix in masks]
 isolated=np.ones(len(pts),bool)
 isolated[j[blocked&(i<len(tri))]]=False
 return count(isolated),count(visible)
rows=[]
for frame in d['frames']:
 f=frame['f']
 q=np.array(frame['pos']).reshape(-1,3)*1000
 for yaw in [-30,0,30]:
  isolated,head=exposure(q,yaw)
  rows.append([f,yaw,isolated,head])
 print(f,flush=True)
output=dict(counts=counts,rows=rows)
open('samples.mjs','w').write('export default '+json.dumps(output)+'\n')
