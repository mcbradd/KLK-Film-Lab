from pathlib import Path
source=Path.cwd()
import numpy as np,json
from pathlib import Path
d=json.loads((source/'data.json').read_text())
rest=np.array(d['rest'])*1000
distance=np.linalg.norm(rest-np.array(d['joint'])*1000,axis=1)
bones=d['bones']
raw=np.fromfile(source/'poses.bin').reshape(497,-1)
x=raw[:,:rest.size].reshape(497,-1,3)*1000
m=raw[:,rest.size:].reshape(497,-1,4,4).transpose(0,1,3,2).copy()
m[:,:,:3,3]*=1000
f=np.array(d['faces'])
tri=np.array(d['tri']).reshape(-1,3)
from collections import Counter
ids=np.array([6027,6028,6016,6018,5745,5747])
w=np.array([.1,.1,-.1,-.1,.1,.1])
upper=bones.index('mixamorigLeftArm')
lower=bones.index('mixamorigLeftForeArm')
y=x.copy()
y[:,ids]+=np.einsum('fij,nj,n->fni',(m[:,lower]-m[:,upper])[:,:3],np.c_[rest[ids],np.ones(len(ids))],w)
assert abs(np.linalg.norm(y-x,axis=2).max()-4.468070840805804)<1e-8
patch=np.flatnonzero(np.any(distance[tri]<45,axis=1))
active=np.flatnonzero(np.isin(tri,ids).any(1))
weld=np.unique(np.round(rest,5),axis=0,return_inverse=True)[1].ravel()
assert len(patch)==len(f)
def dot(a,b):return (a*b).sum(-1)
def normal(c):
    n=np.cross(c[:,1]-c[:,0],c[:,2]-c[:,0])
    return n/np.linalg.norm(n,axis=1,keepdims=True)
def interval(c,dist,axis):
    other=np.roll(dist,-1,axis=1)
    a=dot(c,axis[:,None])
    b=np.roll(a,-1,axis=1)
    valid=(dist*other<0)
    val=np.divide(a*other-b*dist,other-dist,out=np.zeros_like(a),where=valid)
    return np.where(valid,val,np.inf).min(1),np.where(valid,val,-np.inf).max(1)
def segments(xx):
    c=xx[tri]
    lo,hi=c.min(1),c.max(1)
    near=np.flatnonzero(np.all((lo<=hi[patch].max(0))&(hi>=lo[patch].min(0)),axis=1))
    i,j=np.where(np.all((lo[patch,None]<=hi[near])&(hi[patch,None]>=lo[near]),axis=2))
    i,j=patch[i],near[j]
    keep=((i<j)|~np.isin(j,patch))&~(weld[tri[i]][:,:,None]==weld[tri[j]][:,None,:]).any((1,2))
    i,j=i[keep],j[keep]
    a,b=c[i],c[j]
    na,nb=normal(a),normal(b)
    da=dot(a-b[:,0,None],nb[:,None])
    db=dot(b-a[:,0,None],na[:,None])
    axis=np.cross(na,nb)
    norm=np.linalg.norm(axis,axis=1)
    axis/=np.maximum(norm[:,None],1e-15)
    l1,h1=interval(a,da,axis)
    l2,h2=interval(b,db,axis)
    length=np.minimum(h1,h2)-np.maximum(l1,l2)
    keep=(length>1e-7)&(norm>1e-9)
    # Measure the shorter side of the straddle for both triangles and use the smaller value.
    depth=np.minimum(np.minimum(-da.min(1),da.max(1)),np.minimum(-db.min(1),db.max(1)))
    return {(min(a,b),max(a,b)):(float(l),float(v)) for a,b,l,v in zip(i[keep],j[keep],length[keep],depth[keep])}
def metrics(pairs):
    length=np.array([v[0] for v in pairs.values()])
    depth=np.array([v[1] for v in pairs.values()])
    return dict(count=len(length),totalMM=float(length.sum()),maximumMM=float(length.max(initial=0)),
        tiny=int((length<.1).sum()),large=int((length>=5).sum()),largeMM=float(length[length>=5].sum()),
        depthProxyMM=float(depth.max(initial=0)),deep=int((depth>=5).sum()))
rows=[]
segmentsByPair=[Counter(),Counter()]
stats=[Counter(),Counter()]
for t in range(497):
    old,new=segments(x[t]),segments(y[t])
    for counts,pairs in zip(stats,[old,new]):counts.update(pairs.keys())
    for totals,pairs in zip(segmentsByPair,[old,new]):
        for pair,(length,depth) in pairs.items():totals[pair]+=length
    removed=old.keys()-new.keys()
    added=new.keys()-old.keys()
    rows.append(dict(frame=298+t/8,baseline=metrics(old),trial=metrics(new),
        added=metrics({k:new[k] for k in added}),removed=metrics({k:old[k] for k in removed})))
def summary(key):
    a=[r[key] for r in rows]
    return dict(total={n:sum(r[n] for r in a) for n in ['count','totalMM','tiny','large','largeMM','deep']},
        peak={n:max(r[n] for r in a) for n in ['count','totalMM','maximumMM','depthProxyMM']},
        peakFrame=max(rows,key=lambda r:r[key]['totalMM'])['frame'],medianMM=float(np.median([r['totalMM'] for r in a])))
out=dict(rows=rows,summary={n:summary(n) for n in ['baseline','trial','added','removed']},
      persistence=[dict(unique=len(c),persistent=sum(v>=400 for v in c.values()),maxFrames=max(c.values())) for c in stats])
out['persistentLengthShare']=[sum(lengths[pair] for pair in count if count[pair]>=400)/sum(lengths.values()) for count,lengths in zip(stats,segmentsByPair)]
out['worseFrames']=sum(r['trial']['totalMM']>r['baseline']['totalMM'] for r in rows)
out['worseLargeFrames']=sum(r['trial']['largeMM']>r['baseline']['largeMM'] for r in rows)
out['maxAddedFrame']=max(rows,key=lambda r:r['added']['maximumMM'])['frame']
print(out['persistentLengthShare'],out['worseFrames'],out['worseLargeFrames'],out['maxAddedFrame'])
print(out['summary'],out['persistence'])
Path('trace.json').write_text(json.dumps(out,indent=2))
