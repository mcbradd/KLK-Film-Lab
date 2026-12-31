from pathlib import Path
root=Path(".")
import numpy as np,json
from pathlib import Path
d=json.loads((root/'data.json').read_text())
rest=np.array(d['rest'])*1000
distance=np.linalg.norm(rest-np.array(d['joint'])*1000,axis=1)
bones=d['bones']
raw=np.fromfile(root/'poses.bin').reshape(513,-1)
x=raw[:,:rest.size].reshape(513,-1,3)*1000
m=raw[:,rest.size:].reshape(513,-1,4,4).transpose(0,1,3,2).copy()
m[:,:,:3,3]*=1000
e=np.array([[a['a'],a['b']] for a in d['edges']])
f=np.array(d['faces'])
tri=np.array(d['tri']).reshape(-1,3)
lens=np.linalg.norm(rest[e[:,0]]-rest[e[:,1]],axis=-1)
def strain(x):return np.abs(np.linalg.norm(x[:,e[:,0]]-x[:,e[:,1]],axis=-1)/lens-1)*100
s=strain(x)
from scipy.spatial.transform import Rotation
def cross(xx,ff):
 a,b,c=xx[:,ff].transpose(2,0,1,3)
 return np.cross(b-a,c-a)
def unit(a):return a/np.linalg.norm(a,axis=-1,keepdims=True)
def normal(y,ff,expectedOnly=False):
 q=Rotation.from_matrix(m[:,:,:3,:3].reshape(-1,3,3)).as_quat().reshape(513,-1,4)
 ref=unit(cross(rest[None],ff))[0]
 expected=np.zeros((513,len(ff),3))
 for j in range(3):
  weights=[d['weights'][i] for i in ff[:,j]]
  anchor=q[:,[w[0][0] for w in weights]]
  value=np.zeros_like(anchor)
  for k in range(4):
   v=q[:,[w[k][0] if len(w)>k else 0 for w in weights]]
   w=np.array([w[k][1] if len(w)>k else 0 for w in weights])
   value+=v*(np.sign((anchor*v).sum(2))*w)[...,None]
  value=unit(value)
  expected+=Rotation.from_quat(value.reshape(-1,4)).apply(np.tile(ref,(513,1))).reshape(513,-1,3)
 if expectedOnly:return unit(expected)
 return (unit(cross(y,ff))*unit(expected)).sum(2)
def dot(a,b):return (a*b).sum(-1)
def plane(c):
    n=np.cross(c[:,1]-c[:,0],c[:,2]-c[:,0])
    return n/np.linalg.norm(n,axis=1,keepdims=True)
def interval(c,dist,axis):
    other=np.roll(dist,-1,axis=1)
    a=dot(c,axis[:,None])
    b=np.roll(a,-1,axis=1)
    valid=(dist*other<0)
    val=np.divide(a*other-b*dist,other-dist,out=np.zeros_like(a),where=valid)
    return np.where(valid,val,np.inf).min(1),np.where(valid,val,-np.inf).max(1)

ids=np.unique(tri[[879,1682,9196,9199,9518]])
active=np.flatnonzero(np.isin(tri,ids).any(1))
ff=tri[active]
weld=np.unique(np.round(rest,5),axis=0,return_inverse=True)[1].ravel()
expected=normal(x,ff,True)
ref=(unit(cross(x,ff))*expected).sum(2)
visible=np.flatnonzero((s[0]>50)&np.isin(e,[6026,6027,6028,6016,6018]).any(1))
blend=np.stack([sum(m[:,j,:3,:3]*v for j,v in d['weights'][i]) for i in ids],axis=1)
t=np.arange(513)/512
fade=(1-t)**2*(1+2*t)
def target(name):
 u=np.load(root/(name+'.npy'))
 return fade[:,None,None]*((x[:,ids]-x[:,6028,None])@u[:9].reshape(3,3).T+u[9:])
def prefilter():
 ps=[]
 for k,xx in enumerate(x):
  c=xx[tri]
  low=c.min(1);high=c.max(1)
  near=np.flatnonzero(((low<=high[active].max(0)+6)&(high>=low[active].min(0)-6)).all(1))
  i,j=np.where(((low[active,None]<=high[near]+6)&(high[active,None]>=low[near]-6)).all(2))
  i=active[i];j=near[j]
  valid=((i<j)|~np.isin(j,active))&~(weld[tri[i]][:,:,None]==weld[tri[j]][:,None,:]).any((1,2))
  i=i[valid];j=j[valid]
  ps.append(np.array([np.full(len(i),k),i,j]).T)
 return np.concatenate(ps)
def segments(y):
 k,i,j=ps.T
 a=y[k[:,None],tri[i]]
 b=y[k[:,None],tri[j]]
 valid=((a.min(1)<=b.max(1))&(a.max(1)>=b.min(1))).all(1)
 a=a[valid];b=b[valid]
 na,nb=plane(a),plane(b)
 da=dot(a-b[:,0,None],nb[:,None])
 db=dot(b-a[:,0,None],na[:,None])
 axis=np.cross(na,nb)
 norm=np.linalg.norm(axis,axis=1)
 axis/=np.maximum(norm[:,None],1e-15)
 l1,h1=interval(a,da,axis)
 l2,h2=interval(b,db,axis)
 length=np.minimum(h1,h2)-np.maximum(l1,l2)
 keep=(length>1e-7)&(norm>1e-9)
 mask=np.zeros(len(ps),bool)
 mask[valid]=keep
 total=np.bincount(k[mask],weights=length[keep],minlength=513)
 return mask,total
ps=prefilter()
base,old=segments(x)
def assess(delta,refDelta):
 y=x.copy()
 y[:,ids]+=delta
 b=strain(y)
 mask,length=segments(y)
 c=unit(cross(y,ff))
 opposed=dot(c,expected)
 err=np.linalg.norm(delta-refDelta,axis=2)
 area=np.linalg.norm(cross(y,ff),axis=2)/np.linalg.norm(cross(x,ff),axis=2)
 return dict(errorMM=float(err.max()),rmsMM=float(np.sqrt(np.mean(err**2))),new=int((mask&~base).sum()),removed=int((base&~mask).sum()),maxLengthRise=float((length-old).max()),sumLengthDelta=float((length-old).sum()),newOpposed=int(((opposed<0)&(ref>=0)).sum()),minCos=float(dot(c,unit(cross(x,ff))).min()),minArea=float(area.min()),maxArea=float(area.max()),peakMM=float(np.linalg.norm(delta,axis=2).max()),maxVisibleRise=float((b-s)[:,visible].max()),maxP95Rise=float((np.percentile(b,95,axis=1)-np.percentile(s,95,axis=1)).max()))
def basis(name):
 offset=target(name)
 delta=np.linalg.solve(blend,offset[...,None])[...,0]
 u,sigma,v=np.linalg.svd(delta.reshape(513,-1),full_matrices=False)
 print(name,ids,'cond',np.linalg.cond(blend).max(),'sigma',sigma[:10])
 coeff=u*sigma
 scale=np.abs(coeff).max(0)
 return offset,coeff/scale,v*scale[:,None]
def play(weights,bases):
 return (blend@((weights.astype('f4')@((bases/1000).astype('f4'))).reshape(513,-1,3,1)*1000))[...,0]
def run():
 results={}
 for name in ['protected','revised']:
  offset,coeff,bases=basis(name)
  rows=[]
  for rank in [1,2,3,4,5,6,7,8,10,12,16,21]:
   for step in [1,4,8,16,32,64]:
    keys=np.arange(0,513,step)
    values=coeff[keys,:rank].astype('f4')
    weights=np.array([np.interp(t,t[keys],v) for v in values.T]).T
    delta=play(weights,bases[:rank])
    row=dict(rank=rank,keys=len(keys),**assess(delta,offset))
    rows.append(row)
    if step in [1,16] and rank in [2,4,6,8,12,21]:print(rank,step,*[round(row[k],7) for k in ['errorMM','new','maxLengthRise','newOpposed','maxVisibleRise','maxP95Rise']])
  results[name]=dict(reference=assess(offset,offset),trials=rows)
  Path('results.json').write_text(json.dumps(results,indent=2))
if __name__=='__main__':run()
