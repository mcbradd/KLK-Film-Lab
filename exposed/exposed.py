"""Orthographic visibility of welded edges and area samples in the posed armor rig."""
from baseline import *
from scipy.spatial import cKDTree
import sys
k=source.names.index('mixamorig:LeftForeArm')
joint=rest[k,:3,3]
zone=np.flatnonzero(np.linalg.norm(pos[tris].mean(1)-joint,axis=1)<.045)
near=np.linalg.norm(pos[tris].mean(1)-joint,axis=1)<.090
selected=np.flatnonzero(np.linalg.norm(center-joint,axis=1)<.045)
edges=sides[selected]
unique=np.unique(np.sort(inv[edges],axis=1),axis=0,return_index=True)[1]
edges=edges[unique]
L=length[selected][unique]
xyz=np.c_[pos,np.ones(len(pos))]
def area(points):
    tri=points[tris[zone]]
    return np.linalg.norm(np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]),axis=1)*.5
restArea=area(pos)
assert np.all(restArea>0)
def direction_set(n):
    i=np.arange(n)
    z=1-2*(i+.5)/n
    a=i*np.pi*(3-np.sqrt(5))
    return np.stack([np.sqrt(1-z*z)*np.cos(a),np.sqrt(1-z*z)*np.sin(a),z],axis=1)
def intersect(tri,points,origin,face,direction):
    a,b,c=tri[face].transpose(1,0,2)
    e1=b-a
    e2=c-a
    h=np.cross(direction,e2)
    det=np.einsum('ij,ij->i',e1,h)
    valid=np.abs(det)>1e-14
    invdet=np.divide(1,det,out=np.zeros_like(det),where=valid)
    v=points[origin]-a
    u=np.einsum('ij,ij->i',v,h)*invdet
    q=np.cross(v,e1)
    w=q@direction*invdet
    t=np.einsum('ij,ij->i',q,e2)*invdet
    hit=valid&(u>=-1e-8)&(w>=-1e-8)&(u+w<=1+1e-8)&(t>1e-6)
    blocked=np.bincount(origin[hit],minlength=len(points))>0
    local=np.bincount(origin[hit&near[face]],minlength=len(points))>0
    return ~blocked,~local
def visibility(points,posed,n):
    tri=posed[tris]
    centers=tri.mean(1)
    radius=np.linalg.norm(tri-centers[:,None],axis=2).max(1)+1e-8
    directions=direction_set(n)
    visible=np.zeros((n,len(points)),bool)
    local=np.zeros_like(visible)
    for i,d in enumerate(directions):
        axis=np.cross(d,[0,0,1])
        axis/=np.linalg.norm(axis)
        basis=np.stack([axis,np.cross(d,axis)],axis=1)
        uv=points@basis
        projected=centers@basis
        low=uv.min(0)
        high=uv.max(0)
        possible=np.flatnonzero(np.all((projected>=low-radius[:,None])&(projected<=high+radius[:,None]),axis=1))
        tree=cKDTree(uv)
        candidates=tree.query_ball_point(projected[possible],radius[possible])
        face=np.repeat(possible,list(map(len,candidates)))
        origin=np.concatenate(candidates).astype(int)
        visible[i],local[i]=intersect(tri,points,origin,face,d)
        if i in [0,n//3,2*n//3]:
            sample=np.arange(0,len(points),max(1,len(points)//5))
            brute=intersect(tri,points[sample],np.repeat(np.arange(len(sample)),len(tri)),np.tile(np.arange(len(tri)),len(sample)),d)
            assert np.array_equal(brute[0],visible[i,sample]) and np.array_equal(brute[1],local[i,sample])
    assert np.all(~visible|local)
    return visible,local
def summary(visible,local,weight):
    total=weight.sum()
    weighted=visible@weight/total
    return dict(samples=len(weight),weightedAny=float(visible.any(0)@weight/total),
        weightedLocalAny=float(local.any(0)@weight/total),mean=float(weighted.mean()),
        peak=float(weighted.max()),median=float(np.median(weighted)),
        directions=int(np.count_nonzero(weighted>0)),buried=int((~visible.any(0)).sum()))
def frame(f,n):
    posed=np.einsum('nkij,nj,nk->ni',transforms[f][ji],xyz,wt)
    strain=np.linalg.norm(posed[edges[:,0]]-posed[edges[:,1]],axis=1)/L-1
    ratio=area(posed)/restArea-1
    high=np.abs(strain)>=.5
    severe=np.abs(ratio)>.5
    edgePoints=posed[edges[high]]
    weights=np.array([.25,.5,.75])
    edgeSamples=edgePoints[:,0,None,:]*(1-weights[None,:,None])+edgePoints[:,1,None,:]*weights[None,:,None]
    bary=np.array([[2/3,1/6,1/6],[1/6,2/3,1/6],[1/6,1/6,2/3],[1/3,1/3,1/3]])
    surface=np.einsum('ij,fjk->fik',bary,posed[tris[zone]])
    points=np.vstack([edgeSamples.reshape(-1,3),surface.reshape(-1,3)])
    vis,local=visibility(points,posed,n)
    m=edgeSamples.shape[0]*3
    surfaceMask=np.repeat(severe,4)
    areaWeights=np.repeat(restArea,4)/4
    metrics=dict(frame=f,directions=n,uniqueEdges=len(edges),severeEdges=int(high.sum()),
        worstStrain=float(np.max(abs(strain))*100),areaMM2=float(restArea.sum()*1e6),
        severeAreaMM2=float(restArea[severe].sum()*1e6),severeAreaShare=float(restArea[severe].sum()/restArea.sum()),
        worstEdge=summary(vis[:,3*np.argmax(abs(strain[high])):3*np.argmax(abs(strain[high]))+3],local[:,3*np.argmax(abs(strain[high])):3*np.argmax(abs(strain[high]))+3],np.ones(3)),
        edges=summary(vis[:,:m],local[:,:m],np.repeat(L[high],3)),
        severe=summary(vis[:,m:][:,surfaceMask],local[:,m:][:,surfaceMask],areaWeights[surfaceMask]),
        all=summary(vis[:,m:],local[:,m:],areaWeights))
    print(f,n,metrics,flush=True)
    return metrics
if __name__=='__main__':
    n=int(sys.argv[1])
    rows=[frame(f,n) for f in [5,7,115]]
    (root/f'visibility-{n}.json').write_text(json.dumps(rows,indent=2))
