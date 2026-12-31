import numpy as np,json
from pathlib import Path
d=json.loads(Path('data.json').read_text())
rest=np.array(d['rest'])*1000
distance=np.linalg.norm(rest-np.array(d['joint'])*1000,axis=1)
bones=d['bones']
raw=np.fromfile('poses.bin').reshape(497,-1)
x=raw[:,:rest.size].reshape(497,-1,3)*1000
m=raw[:,rest.size:].reshape(497,-1,4,4).transpose(0,1,3,2).copy()
m[:,:,:3,3]*=1000
e=np.array([[a['a'],a['b']] for a in d['edges']])
f=np.array(d['faces'])
tri=np.array(d['tri']).reshape(-1,3)
lens=np.linalg.norm(rest[e[:,0]]-rest[e[:,1]],axis=-1)
def strain(x):return np.abs(np.linalg.norm(x[:,e[:,0]]-x[:,e[:,1]],axis=-1)/lens-1)*100
s=strain(x)

def dot(a,b):return np.einsum("...i,...i->...",a,b)
def hits(a,b):
 edge=np.roll(a,-1,axis=1)-a
 u=b[:,1]-b[:,0];v=b[:,2]-b[:,0]
 h=np.cross(edge,v[:,None])
 det=dot(u[:,None],h)
 inv=np.divide(1,det,out=np.zeros_like(det),where=np.abs(det)>1e-12)
 s=a-b[:,0,None]
 x=dot(s,h)*inv
 q=np.cross(s,u[:,None])
 y=dot(edge,q)*inv
 t=dot(v[:,None],q)*inv
 inside=(np.abs(det)>1e-12)&(x>=-1e-9)&(y>=-1e-9)&(x+y<=1+1e-9)&(t>=-1e-9)&(t<=1+1e-9)
 proper=inside&(x>1e-9)&(y>1e-9)&(x+y<1-1e-9)&(t>1e-9)&(t<1-1e-9)
 return np.any(inside,axis=1),np.any(proper,axis=1)
from scipy.spatial.transform import Rotation
upper=bones.index('mixamorigLeftArm')
lower=bones.index('mixamorigLeftForeArm')
eligible=[i for i,w in enumerate(d['weights']) if distance[i]<45 and {j for j,_ in w}=={upper,lower}]
def task(ids):
 ids=np.array(ids)
 weights=np.array([dict(d['weights'][i])[lower] for i in ids])
 delta=np.einsum('fij,nj->fni',(m[:,lower]-m[:,upper])[:,:3],np.c_[rest[ids],np.ones(len(ids))])
 limit=np.minimum(.14,6/np.linalg.norm(delta,axis=2).max(0))
 lo=-np.minimum(limit,weights)
 hi=np.minimum(limit,1-weights)
 def move(w):
  y=x.copy()
  y[:,ids]+=delta*w[None,:,None]
  return y
 return move,lo,hi
def cross(xx,ff):
 a,b,c=xx[:,ff].transpose(2,0,1,3)
 return np.cross(b-a,c-a)
def unit(a):return a/np.linalg.norm(a,axis=-1,keepdims=True)
def normal(y,ff):
 q=Rotation.from_matrix(m[:,:,:3,:3].reshape(-1,3,3)).as_quat().reshape(497,-1,4)
 ref=unit(cross(rest[None],ff))[0]
 expected=np.zeros((497,len(ff),3))
 for j in range(3):
  weights=[d['weights'][i] for i in ff[:,j]]
  anchor=q[:,[w[0][0] for w in weights]]
  value=np.zeros_like(anchor)
  for k in range(4):
   v=q[:,[w[k][0] if len(w)>k else 0 for w in weights]]
   w=np.array([w[k][1] if len(w)>k else 0 for w in weights])
   value+=v*(np.sign((anchor*v).sum(2))*w)[...,None]
  value=unit(value)
  expected+=Rotation.from_quat(value.reshape(-1,4)).apply(np.tile(ref,(497,1))).reshape(497,-1,3)
 return (unit(cross(y,ff))*unit(expected)).sum(2)

ids=np.array([6027,6028,6016,6018,5745,5747])
move,lo,hi=task(ids)
delta=move(np.ones(len(ids)))[:,ids]-x[:,ids]
active=np.flatnonzero(np.isin(tri,ids).any(1))
baseline=normal(x,tri[active])
ref=unit(cross(x,tri[active]))
weld=np.unique(np.round(rest,5),axis=0,return_inverse=True)[1].ravel()
pairs0=[]
for t,xx in enumerate(x):
 c=xx[tri]
 low=c.min(1);high=c.max(1)
 nearby=np.flatnonzero(((low<=high[active].max(0)+12)&(high>=low[active].min(0)-12)).all(1))
 i,j=np.where(((low[active,None]<=high[nearby]+12)&(high[active,None]>=low[nearby]-12)).all(2))
 i=active[i];j=nearby[j]
 valid=~(weld[tri[i]][:,:,None]==weld[tri[j]][:,None,:]).any((1,2))
 i=i[valid];j=j[valid]
 pairs0.append(np.array([np.full(len(i),t),i,j]).T)
pairs0=np.concatenate(pairs0)
print('candidate pairs',len(pairs0))
def contact(y,ps):
 t,i,j=ps.T
 a=y[t[:,None],tri[i]]
 b=y[t[:,None],tri[j]]
 valid=((a.min(1)<=b.max(1))&(a.max(1)>=b.min(1))).all(1)
 a=a[valid];b=b[valid]
 return ps[valid][hits(a,b)[1]|hits(b,a)[1]]
ps=pairs0[(pairs0[:,1]<pairs0[:,2])|~np.isin(pairs0[:,2],active)]
old=contact(x,ps)
hand=[i for i,weights in enumerate(d['weights']) if any('LeftHand' in bones[a] for a,b in weights)]
assert not set(hand).intersection(ids)
w=np.array([.1,.1,-.1,-.1,.1,.1])
def verify(w):
 y=move(w)
 a=set(map(tuple,old));c=set(map(tuple,contact(y,ps)))
 n=normal(y,tri[active])
 b=strain(y)
 return dict(handMM=float(np.linalg.norm(y[:,hand]-x[:,hand],axis=2).max()),weights=w.tolist(),peakMM=float(np.linalg.norm(y-x,axis=2).max()),new=len(c-a),removed=len(a-c),negative=int(((n<0)&(baseline>=0)).sum()),recovered=int(((n>=0)&(baseline<0)).sum()),p95=np.percentile(b[[0,8]],95,axis=1).tolist(),peak=b[[0,8]].max(1).tolist(),highest=float(b.max()),worstRise=float(np.max(np.percentile(b,95,axis=1)-np.percentile(s,95,axis=1))))


scales=[0,1,.5,.1,.01,.001,.0001,.00001]
rows=[verify(w*scale) for scale in scales]
out=dict(ids=ids.tolist(),poses=len(x),edges=len(e),handVertices=len(hand),baselinePairs=len(old),scales=scales,rows=rows)
Path('samples.mjs').write_text('export default '+json.dumps(out,allow_nan=False)+'\n')
