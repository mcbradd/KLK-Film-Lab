from probe import *
uv=np.zeros(len(p))
pigment=np.zeros(len(p),bool)
for g,side,mid,cz in [(1,-1,-44,1535.6),(84,1,24.5,1537.2)]:
 ids=np.flatnonzero(groups==g)
 v=p[ids]
 u=(v[:,0]-mid)/side/(13.7 if side<0 else 16)
 bump=np.abs(np.cos(u*np.pi/2))**.74
 z=(v[:,1]-cz-2.5*u+4.28*bump)/(8.91*bump)
 uv[ids]=z
 pigment[ids]=(z>.047)&(z<.953)&(bump>.42)
