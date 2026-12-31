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
for i,(base,z,pairs,locked) in list(zip(ids,poses))[::step]:
 b=base[F]*1000
 normal=rawNormal(b)
 nr=normal/np.linalg.norm(normal,axis=1,keepdims=True)
 xdata.append((base[p]*1000,z[p]*drive[i],b,z[F]*drive[i],nr,np.linalg.norm(normal,axis=1)))
def loss(dx):
 a=np.vstack((dx.reshape(-1,3),np.zeros(3)))
 val=.004*np.sum(a*a)
 grad=.008*a
 for e,J,b,K,n,area in xdata:
  y=e+np.einsum('nkij,nkj->nki',J,a[P])
  diff=y[:,1]-y[:,0]
  l=np.linalg.norm(diff,axis=1)
  err=l/(L*1000)-1
  tail=np.maximum(abs(err)-.39,0)
  val+=np.sum(err**4+.05*err**2+5*tail**2)
  g=diff*((4*err**3+.1*err+10*tail*np.sign(err))/(l*L*1000))[:,None]
  np.add.at(grad,P,np.einsum('nkij,nki->nkj',J,np.stack((-g,g),axis=1)))
  v=b+np.einsum('nkij,nkj->nki',K,a[S])
  c=rawNormal(v)
  h=np.einsum('ij,ij->i',c,n)/area
  ne=np.minimum(h-.75,0)
  val+=5*ne@ne
  dc=n*(10*ne/area)[:,None]
  dv1=np.cross(v[:,2]-v[:,0],dc);dv2=np.cross(dc,v[:,1]-v[:,0])
  np.add.at(grad,S,np.einsum('nkij,nki->nkj',K,np.stack((-dv1-dv2,dv1,dv2),axis=1)))
 return val,grad[:-1].ravel()
frozen=set(np.concatenate([pose[3] for pose in poses if len(pose[3])]))
print('free',len(set(active)-frozen))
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
  for pair in c-pairs:bad.update(weld[list(pair)].ravel())
  dot=np.sum(cross(new)*cross(base),axis=1)
  bad.update(inv[F[dot<=0]].ravel())
  rows.append(dict(frame=float(times[i]),angle=float(angles[i]),weight=float(drive[i]),before=a,after=b,pairs=len(pairs),remaining=len(c),added=len(c-pairs),removed=len(pairs-c),reversed=int((dot<=0).sum())))
 return rows,bad
assert step==8
for it in range(4):
 lim=np.where(np.isin(active,list(frozen)),0.,1.25)
 res=minimize(loss,np.zeros(3*len(active)),method='L-BFGS-B',jac=True,bounds=[(-v,v) for v in np.repeat(lim,3)],options={'maxiter':100,'ftol':1e-8})
 delta=np.zeros_like(u,dtype=float)
 delta[active]=res.x.reshape(-1,3)
 rows,bad=inspect(delta)
 print(it,len(frozen),res.nit,[(round(r['after']['p95'],2),r['added'],r['removed'],r['after']['negative']-r['before']['negative']) for r in rows[::step]],flush=True)
 if not bad:break
 frozen.update(bad)
np.save('outer.npy',delta)
Path('outer.json').write_text(json.dumps(rows,indent=2))
