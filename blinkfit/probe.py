import json,numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
d=json.load(open('head.json'))
p=np.array(d['p'])*1000
tri=np.array(d['tri']).reshape(-1,3)
w=d['weights']
a,b=tri[:,0],tri[:,1]
n,groups=connected_components(coo_matrix((np.ones(len(a)),(a,b)),shape=(len(p),len(p))),directed=False)
from scipy.spatial import cKDTree
iris=np.zeros(len(p),bool)
pupil=np.zeros(len(p),bool)
for g,side,mid,cz in [(1,-1,-44,1535.6),(84,1,24.5,1537.2)]:
 r=np.hypot(p[:,0]-mid+side*1.32,p[:,1]-cz-.17)
 iris|=(groups==g)&(r<=6.57)
 pupil|=(groups==g)&(r<=2.34)
samples=np.flatnonzero(iris)
def layer(frame,q,angle=0,cam=False):
    c=q[tri]
    cls=groups[tri[:,0]]
    for i,item in enumerate(frame['blockers']):
        verts=np.array(item['points']).reshape(-1,3)*1000
        tris=np.array(item['indices']).reshape(-1,3)
        c=np.concatenate([c,verts[tris]])
        cls=np.r_[cls,np.full(len(tris),-1-i)]
    if cam:
        eye=np.array(frame['camera'])*1000
        axis=eye-np.array([-10,1536,58])
        axis/=np.linalg.norm(axis)
        right=np.cross([0,1,0],axis)
        right/=np.linalg.norm(right)
        mat=np.array([right,np.cross(axis,right),axis]).T
        def project(x):
            y=(x-eye)@mat
            return np.concatenate([y[...,:2]/(-y[...,2:])*1000,1000/y[...,2:]*-1],axis=-1)
    else:
        a=np.deg2rad(angle)
        mat=np.array([[np.cos(a),0,np.sin(a)],[0,1,0],[-np.sin(a),0,np.cos(a)]])
        def project(x):return x@mat
    c=project(c)
    pts=project(q[samples])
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
    denom=np.where(valid,det,1)
    x=(r[:,0]*v[:,1]-r[:,1]*v[:,0])/denom
    y=(u[:,0]*r[:,1]-u[:,1]*r[:,0])/denom
    hit=valid&(x>=-1e-8)&(y>=-1e-8)&(x+y<=1+1e-8)
    depth=x*u[:,2]+y*v[:,2]-r[:,2]
    if cam:
        # Undo inverse depth after perspective interpolation.
        depth=1000/pts[j,2]-1000/(pts[j,2]+depth)
    visible=np.ones(len(pts),bool)
    visible[j[hit&(depth>1e-5)]]=False
    lid=np.isin(cls[i],[3,5,86,88])
    behind=np.full(len(pts),-np.inf)
    np.maximum.at(behind,j[hit&lid],depth[hit&lid])
    return visible,behind
if __name__=='__main__':
 for frame in d['frames']:
    q=np.array(frame['pos']).reshape(-1,3)*1000
    vis,behind=layer(frame,q)
    direct,_=layer(frame,q,cam=True)
    print(frame['f'],[(sum(vis&(groups[samples]==g)),sum(direct&(groups[samples]==g))) for g in [1,84]],'behind',sum(vis&np.isfinite(behind)), 'gap',sum(vis&~np.isfinite(behind)), 'max',np.max(-behind[vis&np.isfinite(behind)],initial=0))
    if frame['f']==102:
        for g in [1,84]:
            pts=q[samples[vis&(groups[samples]==g)]]
            print('range',np.round(pts.min(0),2),np.round(pts.max(0),2))
        print('camera',frame['camera'])
