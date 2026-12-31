import numpy as np,json
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
from pathlib import Path
d=json.load(open('mesh.json'))
p,first,idx=np.unique(d['rest'],axis=0,return_index=True,return_inverse=True)
idx=idx.ravel()
t=idx[np.array(d['tri']).reshape(-1,3)]
edges=np.unique(np.sort(np.stack([t.ravel(),np.roll(t,-1,axis=1).ravel()],axis=1),axis=1),axis=0)
a,b=edges.T
length=np.linalg.norm(p[a]-p[b],axis=1)
graph=coo_matrix((length,(a,b)),shape=(len(p),len(p))).tocsr()
dist=dijkstra(graph,directed=False,indices=idx[d['patch'][0]])
keys=['mixamorigHead','mixamorigNeck','FaceJaw','FaceSmirk']
allw=np.array([[dict(v).get(k,0) for k in keys] for v in d['w']])
w=allw[first]
m=np.array(json.load(open('matrices.json'))).reshape(-1,4,4,4).transpose(0,1,3,2)[:,:,:3,:].copy()
m[:,:,:,3]*=1000
focus=(dist<=88)&(p[:,2]>-8)&(p[:,1]>1425)&(abs(p[:,0]+6)<50)
used=focus[a]|focus[b]
a,b,length=a[used],b[used],length[used]
active=np.unique(np.r_[a,b])
patch=idx[np.array([i for i,x in d['dist'] if x<=10])]
core=np.isin(a,patch)&np.isin(b,patch)
if __name__=='__main__':
 print('n',focus.sum(),len(a),'min',length.min(),'core',core.sum())
 print('dup',np.max(abs((allw-w[idx])[np.isin(idx,active)])))
 print('missing',[(i,p[i].round(1)) for i in active if w[i].sum()<.9999][:6])
for i in active:
 assert abs(w[i].sum()-1)<1.e-5
def points(weights,frames):
 q=np.column_stack((p[active],np.ones(len(active))))
 return np.einsum('fkij,vkj->fvi',m[frames],weights[active,:,None]*q[:,None,:],optimize=True)
lookup=np.searchsorted(active,[a,b])
def strain(pos):
 return 100*np.abs(np.linalg.norm(pos[:,lookup[0]]-pos[:,lookup[1]],axis=2)/length-1)
if __name__=='__main__':
 frames=np.arange(0,1441,4)
 raw=points(w,frames)
 error=strain(raw)
 print('peak',error.max(),'core',error[:,core].max())
 for j in np.argsort(error.max(0))[-9:]:
  print(j,round(error[:,j].max()),frames[error[:,j].argmax()]/4,[(int(first[i]),*p[i].round(1).tolist(),round(float(w[i,1]),2)) for i in (a[j],b[j])])
