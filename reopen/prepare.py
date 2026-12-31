from model import *
from scipy.sparse.csgraph import dijkstra
from scipy.sparse import coo_matrix
seed=tb[19377][2]
site=rep[idx]
edge=np.unique(np.sort(np.concatenate([tb[:,[0,1]],tb[:,[1,2]],tb[:,[2,0]]]),axis=1),axis=0)
pair=np.unique(np.sort(site[edge],axis=1),axis=0)
xyz=np.zeros((int(site.max())+1,3));xyz[site]=fixed*1000
length=np.linalg.norm(xyz[pair[:,0]]-xyz[pair[:,1]],axis=1)
graph=coo_matrix((length,(pair[:,0],pair[:,1])),shape=(len(xyz),len(xyz)))
dist=dijkstra(graph,directed=False,indices=site[seed])[site]
print('affected',[(i,round(dist[i],2)) for i in np.flatnonzero(dist<8)])

x=np.array([.5,0,0])
radius=6.
u=np.clip(dist/radius,0,1)
field=1-u*u*(3-2*u)
active=np.flatnonzero(field>0)
assert len(active)>0
affected=np.flatnonzero(np.any(np.isin(tb,active),axis=1))
patch=np.union1d(patch,affected)
allow=~(wb[:,None,:,None]==wb[patch][None,:,None,:]).any(axis=(2,3))
bone_ids=np.array([source.names.index(k) for k in trial.names])

from scipy.spatial import cKDTree
import io
from PIL import Image

data=dict(position=fixed[active].tolist(),weight=field[active].tolist(),delta=x.tolist())
(root/'field.json').write_text(json.dumps(data))
