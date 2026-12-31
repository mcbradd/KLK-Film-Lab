from trial import *
region=np.unique(tri[[879,1682,9196,9199,9518]])
visible=np.flatnonzero((s[0]>50)&np.isin(e,[6026,6027,6028,6016,6018]).any(1))
active=np.flatnonzero(np.isin(tri,region).any(1))
ref=normal(x,tri[active])
w=1-np.arange(513)/512
w=w*w*(3-2*w)
def warp(u):
 y=x.copy()
 y[:,region]+=w[:,None,None]*((x[:,region]-x[:,6028,None])@u[:9].reshape(3,3).T+u[9:])
 return y
