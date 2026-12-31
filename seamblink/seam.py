import json,numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from geometry import hits,edge_distance
from pathlib import Path
d=json.load(open('poses.json'))
p=np.array(d['p'])*1000
tri=np.array(d['tri']).reshape(-1,3)
w=d['weights']
a,b=tri[:,0],tri[:,1]
n,groups=connected_components(coo_matrix((np.ones(len(a)),(a,b)),shape=(len(p),len(p))),directed=False)
weights=np.array([[dict(v).get(z,0) for z in ['FaceUpper','FaceLower']] for v in w])
def pose(row):
 m=np.array(row['transforms']).reshape(2,4,4).transpose(0,2,1)
 m[:,:3,3]*=1000
 return p+np.einsum('nk,kij,nj->ni',weights,m[:,:3]-np.eye(4)[:3],np.c_[p,np.ones(len(p))])
def grid(g):
 ids=np.flatnonzero(groups==g)
 xs=np.unique(p[ids,0])
 rows=[ids[p[ids,0]==x] for x in xs]
 return [r[np.argsort(p[r,1])] for r in rows]
def pair(u,l):
 upper,lower=grid(u),grid(l)
 print([len(v) for v in upper if len(v)!=12],[len(v) for v in lower if len(v)!=10])
 upper=np.array([r[0] for r in upper])[:,None]
 lower=np.array([r[-1] for r in lower])[:,None]
 assert np.array_equal(p[upper[:,0],0],p[lower[:,0],0])
 mask=(p[:,0]<0)==(u==3)
 lashes=np.flatnonzero(mask & (weights[:,0]>0) & (groups!=u))
 lash=np.flatnonzero(np.isin(tri[:,0],lashes))
 print('lashes',len(lashes),len(lash),len(np.unique(groups[lashes])))
 return upper,lower,tri[groups[tri[:,0]]==u],tri[groups[tri[:,0]]==l],tri[lash]
eyes=[pair(3,5),pair(86,88)]

def candidate(a,b):
    x,y=p[a][:,:,0],p[b][:,:,0]
    i,j=np.where((x.min(1)[:,None]<=y.max(1)+.0004)&(x.max(1)[:,None]>=y.min(1)-.0004))
    return i,j
def cross(a,b,ij):
    i,j=ij
    low1,high1=a.min(1),a.max(1)
    low2,high2=b.min(1),b.max(1)
    mask=np.all((low1[i]<=high2[j])&(high1[i]>=low2[j]),axis=1)
    i,j=i[mask],j[mask]
    x,y=a[i],b[j]
    inside=hits(x,y)[1]|hits(y,x)[1]
    return i[inside],j[inside]
def check(q,eye,pairs):
    upper,lower,A,B,L=eye
    z=q[upper[:,0]]-q[lower[:,0]]
    aa,bb,ll=q[A],q[B],q[L]
    assert np.max(abs(q[np.unique(np.concatenate([A,B,L]))][:,0]-p[np.unique(np.concatenate([A,B,L]))][:,0]))<0.0002
    i,j=cross(aa,bb,pairs[0])
    k,h=cross(ll,bb,pairs[1])
    c,d=cross(ll,aa,pairs[2])
    xs=aa[i,:,0].mean(1)
    core=np.abs(xs-p[upper[44,0],0])<5
    span=float(np.ptp(xs)) if len(xs) else 0
    return dict(centerMM=float(z[44,1]),depthMM=float(z[44,2]),edgeGapMM=float(np.linalg.norm(z[44])),
                openColumns=int(np.sum(z[:,1]>0)),maxOpeningMM=float(z[:,1].max()),
                crossings=len(i),centralCrossings=int(core.sum()),crossSpanMM=span,lashLower=len(k),lashUpper=len(c))
pairs=[[candidate(A,B),candidate(L,B),candidate(L,A)] for _,_,A,B,L in eyes]
rows=[]
for row in d['rows']:
    q=pose(row)
    data=[check(q,eye,ij) for eye,ij in zip(eyes,pairs)]
    rows.append(dict(frame=row['f'],right=data[0],left=data[1]))
    if row['f'] in [0,63,102,299,302]:print(rows[-1])
for side in ['right','left']:
    print(side,{k:(min(r[side][k] for r in rows),max(r[side][k] for r in rows)) for k in rows[0][side]})
Path('trace.json').write_text(json.dumps(dict(rows=rows),indent=2))
