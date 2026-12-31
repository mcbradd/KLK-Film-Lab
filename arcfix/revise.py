from affine import *
from scipy.optimize import minimize
times=np.unique(np.r_[np.arange(0,512,16),171:203:2,511])
ff=tri[active]
q=normal(x,ff,True)[times]
base=ref[times]
def slice_pts(points):
 r=x[times][:,points]
 mask=np.isin(points,region)
 return r,(r-x[times,6028].reshape(len(times),*([1]*points.ndim),3))*mask[...,None],mask[...,None]*w[times].reshape(len(times),*([1]*(points.ndim+1)))
R,E,W=slice_pts(e)
F,V,H=slice_pts(ff)
v0=x[times][:,region]-x[times,6028,None]
dv=np.stack([unit(np.cross(*cross(x[times],tri[[l,r]]).transpose(1,0,2))) for l,r in [(879,9196),(879,1682),(1682,9199)]],axis=1)
activeL=np.array([(times>=174)&(times<=201),times>=174,times>=199]).T
def value(u):
 D=u[:9].reshape(3,3);off=u[9:]
 r=R+(E@D.T+off)*W
 lengths=np.linalg.norm(r[:,:,0]-r[:,:,1],axis=2)
 strain=100*np.abs(lengths/lens-1)
 pts=F+(V@D.T+off)*H
 cosine=(unit(np.cross(pts[:,:,1]-pts[:,:,0],pts[:,:,2]-pts[:,:,0]))*q).sum(2)
 overlap=np.linalg.norm(dv+w[times,None,None]*(dv@D.T),axis=2)
 disp=np.linalg.norm(w[times,None,None]*(v0@D.T+off),axis=2)
 areas=np.linalg.norm(np.cross(pts[:,:,1]-pts[:,:,0],pts[:,:,2]-pts[:,:,0]),axis=2)/np.linalg.norm(np.cross(F[:,:,1]-F[:,:,0],F[:,:,2]-F[:,:,0]),axis=2)
 guards=np.r_[(areas-1.42).ravel(),(.80-areas).ravel(),(np.minimum(base,.02)-cosine)[base>=0],(overlap-1+.00001*w[times,None])[activeL],(disp-2.45).ravel(),np.percentile(strain,95,axis=1)-np.percentile(s[times],95,axis=1)-1e-7,(strain[:,visible]-s[times][:,visible]-.01).ravel()]
 return strain,guards
def cost(u):
 b,_=value(u)
 return b[:8,visible].mean()+b[0,visible[0]]*.5+.1*(u@u)
r=minimize(cost,.38*np.load("protected.npy"),method='SLSQP',bounds=[(-.55,.55)]*9+[(-2,2)]*3,constraints={'type':'ineq','fun':lambda u:-value(u)[1]},options={'maxiter':60,'ftol':1e-7})
print(r.success,r.message,r.fun,r.x,value(r.x)[1].max(),flush=True)
np.save('revised.npy',r.x)
assert r.success
