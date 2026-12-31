from affine import *
patch=np.flatnonzero(np.any(distance[tri]<45,axis=1))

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
