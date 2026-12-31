from setup_trial import *
from scipy.optimize import minimize
active=np.unique(inv[d<.040])
assert not np.intersect1d(active,inv[hand]).size
assert np.all(np.isin(np.flatnonzero(np.isin(inv[tris],active).any(1)),patch))
N=len(u)
idx=np.full(N,len(active),dtype=int);idx[active]=np.arange(len(active))
P=idx[inv[p]]
S=idx[inv[F]]
def rawNormal(y):
 return np.cross(y[:,1]-y[:,0],y[:,2]-y[:,0])
xdata=[]
for i,(base,z,pairs,locked) in zip(ids,poses):
 b=base[F]*1000
 normal=rawNormal(b)
 nr=normal/np.linalg.norm(normal,axis=1,keepdims=True)
 xdata.append((base[p]*1000,z[p]*drive[i],b,z[F]*drive[i],nr,np.linalg.norm(normal,axis=1)))
from scipy.sparse import csr_matrix
cuts={}
def separate(i,pair,base,z):
 # Hold a separating plane from the original pose for each newly crossing pair.
 r,t=tris[list(pair)]
 a,b=base[r]*1000,base[t]*1000
 e,f=np.roll(a,-1,0)-a,np.roll(b,-1,0)-b
 axes=np.vstack([np.cross(e[0],e[1]),np.cross(f[0],f[1]),np.cross(e[:,None],f).reshape(-1,3)])
 axes=axes/np.maximum(1e-20,np.linalg.norm(axes,axis=1,keepdims=True))
 axes=np.vstack([axes,-axes])
 gap=np.min(b@axes.T,axis=0)-np.max(a@axes.T,axis=0)
 best=gap.argmax()
 if gap[best]<=1e-8:return False
 n=axes[best]
 for x in r:
  for y in t:
   g=np.zeros((len(active)+1,3))
   g[idx[inv[x]]]+=drive[i]*(n@z[x])
   g[idx[inv[y]]]-=drive[i]*(n@z[y])
   cuts[i,pair,x,y]=(g[:-1].ravel(),(base[y]-base[x])@n*1000-.2*gap[best])
 return True
def loss(dx):
 a=np.vstack((dx.reshape(-1,3),np.zeros(3)))
 val=.004*np.sum(a*a)
 grad=.008*a
 for e,J,b,K,n,area in xdata:
  y=e+np.einsum('nkij,nkj->nki',J,a[P])
  diff=y[:,1]-y[:,0]
  l=np.linalg.norm(diff,axis=1)
  err=l/(L*1000)-1
  val+=np.sum(err**4+.05*err**2)
  g=diff*((4*err**3+.1*err)/(l*L*1000))[:,None]
  np.add.at(grad,P,np.einsum('nkij,nki->nkj',J,np.stack((-g,g),axis=1)))
  v=b+np.einsum('nkij,nkj->nki',K,a[S])
  c=rawNormal(v)
  h=np.einsum('ij,ij->i',c,n)/area
  ne=np.minimum(h-.75,0)
  val+=5*ne@ne
  dc=n*(10*ne/area)[:,None]
  dv1=np.cross(v[:,2]-v[:,0],dc);dv2=np.cross(dc,v[:,1]-v[:,0])
  np.add.at(grad,S,np.einsum('nkij,nki->nkj',K,np.stack((-dv1-dv2,dv1,dv2),axis=1)))
 g=grad[:-1].ravel()
 if cuts:
  e=np.maximum(C@dx-margin,0)
  val+=penalty*(e@e)
  g+=2*penalty*(C.T@e)
 return val,g
frozen=set()
def inspect(delta):
 bad=set()
 rows=[]
 for i,(base,z,pairs,locked) in zip(ids,poses):
  new=base+drive[i]*np.einsum('nij,nj->ni',z,delta[inv])*.001
  c=intersections(new)
  q=Rotation.from_matrix(rot[i]).as_quat()
  real=dq(q,transforms[i,:,:,3])[1]
  exp=Rotation.from_quat(real[F.ravel()]).apply(np.repeat(ref,3,axis=0)).reshape(-1,3,3).mean(1)
  exp/=np.linalg.norm(exp,axis=1,keepdims=True)
  a,b=[measure(x,base,exp) for x in [base,new]]
  for pair in (sorted(c-pairs) if step==1 else []):
   if not separate(i,pair,base,z):bad.update(weld[list(pair)].ravel())
  dot=np.sum(cross(new)*cross(base),axis=1)
  bad.update(inv[F[dot<=0]].ravel())
  rows.append(dict(frame=float(times[i]),angle=float(angles[i]),weight=float(drive[i]),before=a,after=b,pairs=len(pairs),remaining=len(c),added=len(c-pairs),removed=len(pairs-c),reversed=int((dot<=0).sum())))
 return rows,bad
