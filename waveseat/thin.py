import numpy as np
def unit(v):return v/np.linalg.norm(v)
def axes(n):
 u=unit(np.cross(n,[0,0,1] if abs(n[2])<.95 else [1,0,0]))
 return np.stack([u,np.cross(n,u)])
def torus(n,segments):
 basis=axes(n)
 t=np.arange(segments)*2*np.pi/segments
 s=np.arange(12)*2*np.pi/12
 circle=np.cos(t)[:,None]*basis[0]+np.sin(t)[:,None]*basis[1]
 points=(circle[:,None]*(.135+.005*np.cos(s)[None,:,None])+.003*np.sin(s)[None,:,None]*n)/.14
 p=np.arange(segments*12).reshape(segments,12)
 q=np.roll(p,-1,axis=0)
 r=np.roll(q,-1,axis=1)
 v=np.roll(p,-1,axis=1)
 tri=np.stack([np.stack([p,q,r],axis=-1),np.stack([p,r,v],axis=-1)]).reshape(-1,3)
 return points.reshape(-1,3),tri
layouts={'single':[[0,1,0]],'pair':[[0,np.cos(np.pi/6),s*np.sin(np.pi/6)] for s in [-1,1]],'orthogonal':np.eye(3)}
