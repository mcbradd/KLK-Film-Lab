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
samples=np.concatenate([eye[1][0] for eye in eyes])
assert len(samples)==1181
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


item=d['frames'][0]['blockers'][0]
f=np.array(item['indices']).reshape(-1,3)
v=np.array(item['points']).reshape(-1,3)*1000
weights=np.array([sum(w for n,w in row if n.startswith('Hair')) for row in item['weights']])
triWeight=weights[f]
refs=np.array(list(texture['refs'].values()))
def classify(rgb):
 return np.linalg.norm(rgb[...,None,:]-refs,axis=-1).argmin(-1)==2
centroid=pixels(uv[f].mean(1))
color=classify(centroid)
weld=np.unique(np.round(v,4),axis=0,return_inverse=True)[1].ravel()
a,b=weld[f].ravel(),np.roll(weld[f],1,axis=1).ravel()
n,g=connected_components(coo_matrix((np.ones(len(a)),(a,b)),shape=(weld.max()+1,)*2),directed=False)
rows=[]
allhits=[]
for frame in d['frames']:
 q=np.array(frame['pos']).reshape(-1,3)*1000
 for yaw in [-60,-45,-30,-15,0,15,20,25,30,35,40,45,60]:
  parts=trace(q,frame,yaw)
  near=np.full((3,len(samples)),np.inf)
  for k,(ix,face,loc,z) in enumerate(parts):
   near[k,ix]=z
  ix,face,loc,z=parts[1]
  hit=near[:,ix].argmin(0)==1
  ix,face,loc,z=ix[hit],face[hit],loc[hit],z[hit]
  pos=np.array(frame['blockers'][0]['points']).reshape(-1,3)*1000
  a,b,c=pos[f[face]].transpose(1,0,2)
  bary=(np.linalg.pinv(np.stack([b-a,c-a],axis=2))@(loc-a)[...,None])[...,0]
  coords=uv[f[face,0]]+bary[:,0,None]*(uv[f[face,1]]-uv[f[face,0]])+bary[:,1,None]*(uv[f[face,2]]-uv[f[face,0]])
  rgb=pixels(coords)
  check=classify(rgb)
  allhits.append(np.column_stack([np.full(len(ix),frame['f']),np.full(len(ix),yaw),rgb,check,z,loc,face,ix]))
  methods={'maxRGB70':rgb.max(1)<=70,'weightAny':triWeight[face].max(1)>0,'weightAll':triWeight[face].min(1)>0,'weightMean':triWeight[face].mean(1)>.01,'centroid':color[face],'majority':classify(pixels(uv[f[face]])).sum(1)>=2,'allRGB':classify(pixels(uv[f[face]])).all(1),'component':g[weld[f[face,0]]]==g[weld[f[12008,0]]]}
  counts={key:[int((pred&check).sum()),int((pred&~check).sum()),int((~pred&check).sum()),int((~pred&~check).sum())] for key,pred in methods.items()}
  rows.append(dict(frame=frame['f'],yaw=yaw,firstPortrait=len(ix),firstLid=int(((near.argmin(0)==0)&np.isfinite(near[0])).sum()),dark=int(check.sum()),methods=counts))

allhits=np.concatenate(allhits)
assert len(allhits)==7747
print('maxRGB70',np.sum([r['methods']['maxRGB70'] for r in rows],axis=0))

Path('samples.mjs').write_text('export default '+json.dumps(rows)+'\n')
