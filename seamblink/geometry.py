import numpy as np
from scipy.spatial import cKDTree
def dot(a,b):return np.einsum('...i,...i->...',a,b)
def norm2(a):return dot(a,a)
def nearest_points(points,triangles):
 a,b,c=triangles[:,0],triangles[:,1],triangles[:,2]
 u,v=b-a,c-a
 normal=np.cross(u,v)
 area=norm2(normal)
 q=points-a
 x=dot(np.cross(q,v),normal)/area
 y=dot(np.cross(u,q),normal)/area
 projected=a+u*x[:,None]+v*y[:,None]
 dist=norm2(points-projected)
 dist[(x<0)|(y<0)|(x+y>1)]=np.inf
 for k in range(3):
  p=triangles[:,k]
  edge=triangles[:,(k+1)%3]-p
  t=np.clip(dot(points-p,edge)/norm2(edge),0,1)
  dist=np.minimum(dist,norm2(points-(p+t[:,None]*edge)))
 return dist
def edge_distance(p,q,a,b):
 u=q-p;v=b-a;w=p-a
 A=dot(u,u);B=dot(u,v);C=dot(v,v);D=dot(u,w);E=dot(v,w)
 determinant=A*C-B*B
 t=np.divide(B*E-C*D,determinant,out=np.full_like(A,np.inf),where=determinant>1e-18)
 s=np.divide(A*E-B*D,determinant,out=np.full_like(A,np.inf),where=determinant>1e-18)
 inside=(t>=0)&(t<=1)&(s>=0)&(s<=1)
 dist=np.full(len(A),np.inf)
 dist[inside]=norm2(w[inside]+t[inside,None]*u[inside]-s[inside,None]*v[inside])
 return dist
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
def point_gap(points,tri):
 cent=tri.mean(axis=1)
 radius=np.linalg.norm(tri-cent[:,None],axis=2).max(axis=1)
 tree=cKDTree(cent)
 d,ids=tree.query(points)
 best=nearest_points(points,tri[ids]).min()**.5
 near=tree.query_ball_point(points,best+radius.max()+1e-7)
 a=np.repeat(np.arange(len(points)),[len(v) for v in near])
 b=np.concatenate(near).astype(int)
 mask=np.linalg.norm(points[a]-cent[b],axis=1)<=best+radius[b]+1e-7
 a,b=a[mask],b[mask]
 dist=nearest_points(points[a],tri[b])
 return float(np.min(dist)**.5)
def surface_gap(a,b):
 c=a.mean(axis=1);d=b.mean(axis=1)
 r=np.linalg.norm(a-c[:,None],axis=2).max(axis=1)
 s=np.linalg.norm(b-d[:,None],axis=2).max(axis=1)
 tree=cKDTree(d)
 # Every triangle has a vertex; vertex-to-vertex distance bounds the true surface minimum.
 best=cKDTree(b.reshape(-1,3)).query(a.reshape(-1,3))[0].min()
 near=tree.query_ball_point(c,best+r+s.max()+1e-7)
 i=np.repeat(np.arange(len(a)),[len(v) for v in near])
 j=np.concatenate(near).astype(int)
 mask=np.linalg.norm(c[i]-d[j],axis=1)<=best+r[i]+s[j]+1e-7
 i,j=i[mask],j[mask]
 x,y=a[i],b[j]
 diff=np.maximum(np.maximum(x.min(axis=1)-y.max(axis=1),y.min(axis=1)-x.max(axis=1)),0)
 keep=norm2(diff)<=best**2+1e-7
 i,j=i[keep],j[keep]
 x,y=a[i],b[j]
 hit,inside=hits(x,y)
 hit2,inside2=hits(y,x)
 cross=hit|hit2
 proper=inside|inside2
 dist=np.full(len(x),np.inf)
 for k in range(3):
  dist=np.minimum(dist,nearest_points(x[:,k],y))
  dist=np.minimum(dist,nearest_points(y[:,k],x))
  for l in range(3):
   dist=np.minimum(dist,edge_distance(x[:,k],x[:,(k+1)%3],y[:,l],y[:,(l+1)%3]))
 dist[cross]=0
 nearest=dist.argmin()
 return float(np.sqrt(dist[nearest])),int(cross.sum()),int(proper.sum()),[int(i[nearest]),int(j[nearest])]
def closest_feature(a,b):
    """Return closest points of a disjoint triangle pair, including edge interiors."""
    pairs=[]
    for i,tri in enumerate([a,b]):
        other=[b,a][i]
        p,q,r=other
        basis=np.stack([q-p,r-p],axis=1)
        for point in tri:
            t,u=np.linalg.lstsq(basis,point-p,rcond=None)[0]
            if t>=0 and u>=0 and t+u<=1:
                target=p+basis@np.array([t,u])
                pairs.append((point,target) if i==0 else (target,point))
            for j in range(3):
                edge=other[(j+1)%3]-other[j]
                target=other[j]+edge*np.clip(np.dot(point-other[j],edge)/np.dot(edge,edge),0,1)
                pairs.append((point,target) if i==0 else (target,point))
    for j in range(3):
        for k in range(3):
            u=a[(j+1)%3]-a[j];v=b[(k+1)%3]-b[k]
            t,s=np.linalg.lstsq(np.stack([u,-v],axis=1),b[k]-a[j],rcond=None)[0]
            if 0<=t<=1 and 0<=s<=1:pairs.append((a[j]+t*u,b[k]+s*v))
    return min(pairs,key=lambda p:np.linalg.norm(p[0]-p[1]))
