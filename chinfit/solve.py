from fit import *
from scipy.optimize import minimize
eligible=focus&(w[:,1]>0)&(w[:,0]>0)&(p[:,1]>1432.01)
edit=np.flatnonzero(eligible)
x,y=lookup
frames=np.unique(np.r_[0:1441:40,49*4,268*4,285*4,289*4])
pos=points(w,frames)
ident=np.zeros_like(w)
ident[:,0]=1
neck=np.zeros_like(w)
neck[:,1]=1
flow=points(ident,frames)-points(neck,frames)
baseline=strain(pos).max(0)/100
def fit(cap,penalty=0,bound=None):
 lim=np.minimum(w[edit,1],cap/np.max(np.linalg.norm(flow[:,np.searchsorted(active,edit)],axis=-1),axis=0))
 q=np.zeros(len(active))
 slots=np.searchsorted(active,edit)
 def loss(v):
  q[slots]=v
  delta=flow*q[None,:,None]
  shape=pos+delta
  e=shape[:,x]-shape[:,y]
  mag=np.linalg.norm(e,axis=2)
  r=mag/length-1
  high=np.maximum(abs(r)-.12,0)
  excess=np.maximum(abs(r)-np.minimum(baseline+.1,.96),0)
  value=np.sum(penalty*excess**2+high**4+.08*r**2)+.003*np.sum(delta**2)
  de=(2*penalty*excess*np.sign(r)+4*high**3*np.sign(r)+.16*r)/length/mag
  g=de[:,:,None]*e
  grad=np.bincount(x,weights=(g*flow[:,x]).sum((0,2)),minlength=len(q))-np.bincount(y,weights=(g*flow[:,y]).sum((0,2)),minlength=len(q))+.006*(flow*delta).sum((0,2))
  return value,grad[slots]
 opt=minimize(loss,np.zeros(len(edit)),jac=True,method='L-BFGS-B',bounds=[(0,z) for z in lim],options=dict(maxiter=300,ftol=1e-10))
 if bound is not None:
  from scipy.optimize import NonlinearConstraint
  cutoff=np.maximum(baseline,np.minimum(.98,baseline+bound))
  E=np.eye(len(active))[:,slots]
  inds=np.where((E[x]+E[y]).sum(1)>0)[0]
  def constraint(v):
   q[slots]=v
   shape=pos+flow*q[None,:,None]
   e=shape[:,x]-shape[:,y]
   mag=np.linalg.norm(e,axis=2)
   r=mag/length-1
   k=np.argmax(abs(r),axis=0)
   j=np.arange(len(k))
   der=e[k,j]*np.sign(r[k,j])[:,None]/(length*mag[k,j])[:,None]
   jac=(der*flow[k,x]).sum(1)[:,None]*E[x]-(der*flow[k,y]).sum(1)[:,None]*E[y]
   return (cutoff-abs(r[k,j]))[inds],-jac[inds]
  opt=minimize(lambda z:loss(z/100)[0],opt.x*100,jac=lambda z:loss(z/100)[1]/100,method='SLSQP',constraints=[dict(type='ineq',fun=lambda z:constraint(z/100)[0],jac=lambda z:constraint(z/100)[1]/100)],bounds=[(0,z*100) for z in lim],options=dict(maxiter=250,ftol=1e-7))
  assert opt.success
  opt.x/=100
 print('solve',cap,opt.success,opt.nit)
 revised=w.copy()
 revised[edit,0]+=opt.x
 revised[edit,1]-=opt.x
 return revised

if __name__=='__main__':
 orig=points(w,slice(None))
 base=strain(orig).max(0)
 for bound in [.12,.25]:
  trial=fit(12,bound=bound)
  pts=points(trial,slice(None))
  s=strain(pts).max(0)
  print(bound,s.max(),s[core].max(),np.percentile(s,95),sum(s>100),sum((s>100)&(base<=100)),max(s-base))
  np.save('con%d'%round(bound*100),trial)
  assert max(s-base)<bound*100+.01
 np.save('open',fit(20))
 Path('ids.json').write_text(json.dumps(first[active].tolist()))
