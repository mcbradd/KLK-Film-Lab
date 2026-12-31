from model import *
import model
assert step==1
start=np.zeros(3*len(active))
for it in range(10):
 model.penalty=10**min(5,1+it//2)
 if cuts:
  mat,margin=zip(*cuts.values())
  model.C=csr_matrix(np.stack(mat))
  model.margin=margin
 lim=np.where(np.isin(active,list(frozen)),0.,1.25)
 res=minimize(loss,start,method='L-BFGS-B',jac=True,bounds=[(-v,v) for v in np.repeat(lim,3)],options={'maxiter':100,'ftol':1e-8})
 delta=np.zeros_like(u,dtype=float)
 delta[active]=res.x.reshape(-1,3)
 rows,bad=inspect(delta)
 print(it,len(frozen),res.nit,[(round(r['after']['p95'],2),r['added'],r['removed'],r['after']['negative']-r['before']['negative']) for r in rows],flush=True)
 start=res.x
 if not bad and all(r['added']==0 for r in rows):break
 frozen.update(bad)
np.save('constrained.npy',delta)
Path('constrained.json').write_text(json.dumps(rows,indent=2))
