from baseline import *
from geometry import hits
k=source.names.index('mixamorig:LeftForeArm')
joint=rest[k,:3,3]
d=np.linalg.norm(pos-joint,axis=1)
sel=np.flatnonzero(np.linalg.norm(center-joint,axis=1)<.045)
p=sides[sel]
L=length[sel]
patch=np.flatnonzero(np.any(d[tris]<.045,axis=1))
F=tris[patch]
hand=np.flatnonzero(np.any((ji==k+1)&(wt>0),axis=1))
feather=np.clip((.045-d)/.025,0,1)
feather=feather**2*(3-2*feather)
assert not np.any(feather[hand])
xyz=np.c_[pos,np.ones(len(pos))]
rot=transforms[:,:,:3,:3]
rigid=float(np.max(abs(rot.swapaxes(-1,-2)@rot-np.eye(3))))
det=float(np.max(abs(np.linalg.det(rot)-1)))
assert max(rigid,det)<1e-5
left,_,right=np.linalg.svd(rot)
projected=left@right
adjustment=float(np.max(abs(projected-rot)))
rot[:]=projected
assert np.max(abs(rot.swapaxes(-1,-2)@rot-np.eye(3)))<1e-12
def mul(a,b):
    return np.concatenate([a[...,3:]*b[...,:3]+b[...,3:]*a[...,:3]+np.cross(a[...,:3],b[...,:3]),
        a[...,3:]*b[...,3:]-np.sum(a[...,:3]*b[...,:3],axis=-1,keepdims=True)],axis=-1)
def conjugate(a):
    return a*np.array([-1,-1,-1,1])
def dq(q,t):
    dual=.5*mul(np.c_[t,np.zeros(len(t))],q)
    qr=q[ji]
    anchor=qr[np.arange(len(pos)),wt.argmax(1)]
    signs=np.where(np.einsum('nki,ni->nk',qr,anchor)<0,-1,1)
    signed=wt*signs
    real=np.einsum('nk,nki->ni',signed,qr)
    part=np.einsum('nk,nki->ni',signed,dual[ji])
    norm=np.linalg.norm(real,axis=1,keepdims=True)
    real/=norm
    part/=norm
    part-=real*np.sum(real*part,axis=1,keepdims=True)
    offset=2*mul(part,conjugate(real))[:,:3]
    out=Rotation.from_quat(real).apply(pos)+offset
    return out,real,int(np.count_nonzero(signed<0)),float(norm.min())
def cross(x):
    return np.cross(x[F[:,1]]-x[F[:,0]],x[F[:,2]]-x[F[:,0]])
ref=cross(pos)
A=np.linalg.norm(ref,axis=1)
assert A.min()>0
ref=ref/A[:,None]
weld=inv[tris]
def intersections(x):
    c=x[tris]
    lo,hi=c.min(1),c.max(1)
    mid=(lo+hi)*.5
    rad=np.linalg.norm(hi-lo,axis=1)*.5
    near=cKDTree(mid).query_ball_point(mid[patch],rad[patch]+rad.max())
    i=np.repeat(patch,[len(a) for a in near])
    j=np.concatenate(near)
    keep=np.all((hi[i]>=lo[j])&(hi[j]>=lo[i]),axis=1)
    i,j=i[keep],j[keep]
    keep=~(weld[i,:,None]==weld[j,None,:]).any((1,2))
    i,j=i[keep],j[keep]
    pairs=np.unique(np.sort(np.stack([i,j],axis=1),axis=1),axis=0)
    i,j=pairs.T
    hit=hits(c[i],c[j])[1]|hits(c[j],c[i])[1]
    return set(map(tuple,pairs[hit]))
def measure(x,base,expected):
    ext=np.linalg.norm(x[p[:,0]]-x[p[:,1]],axis=1)/L-1
    N=cross(x)
    area=np.linalg.norm(N,axis=1)
    cosine=np.sum(N*expected,axis=1)/area
    drift=np.linalg.norm(x-base,axis=1)*1000
    return dict(p95=float(np.percentile(abs(ext),95)*100),peak=float(abs(ext).max()*100),
        areaP95=float(np.percentile(abs(area/A-1),95)*100),minArea=float((area/A).min()),
        negative=int((cosine<0).sum()),minCosine=float(cosine.min()),
        driftMM=float(drift.max()),elbowMM=float(drift[d<.045].max()),handMM=float(drift[hand].max()))
rows=[]
checks=dict(adjustment=adjustment,rigid=rigid,det=det,signed=0,signErrorMM=0.,rigidErrorMM=0.,minNorm=1.)
for frame,m in enumerate(transforms):
    q=Rotation.from_matrix(m[:,:3,:3]).as_quat()
    t=m[:,:,3]
    base=np.einsum('nkij,nj,nk->ni',m[ji],xyz,wt)
    full,real,signed,norm=dq(q,t)
    checks['signed']+=signed
    checks['minNorm']=min(checks['minNorm'],norm)
    rigidNodes=wt.max(1)>.999999
    checks['rigidErrorMM']=max(checks['rigidErrorMM'],float(np.linalg.norm(full[rigidNodes]-base[rigidNodes],axis=1).max()*1000))
    if frame in [0,7,37,154,285,360]:
        flipped=dq(q*np.where(np.arange(len(q))[:,None]%2,-1,1),t)[0]
        checks['signErrorMM']=max(checks['signErrorMM'],float(np.linalg.norm(flipped-full,axis=1).max()*1000))
    soft=base+(full-base)*feather[:,None]
    expected=Rotation.from_quat(real[F.ravel()]).apply(np.repeat(ref,3,axis=0)).reshape(-1,3,3).mean(1)
    expected/=np.linalg.norm(expected,axis=1,keepdims=True)
    row={'frame':frame}
    for name,x in [('linear',base),('full',full),('feather',soft)]:
        r=measure(x,base,expected)
        pairs=intersections(x)
        if name=='linear':old=pairs
        r.update(pairs=len(pairs),new=len(pairs-old),removed=len(old-pairs))
        row[name]=r
    rows.append(row)
    if frame%30==0:print(frame,row,flush=True)
assert checks['rigidErrorMM']<1e-6 and checks['signErrorMM']<1e-6
(root/'dq.json').write_text(json.dumps(dict(checks=checks,faces=len(F),rows=rows),indent=2))
print(checks)
