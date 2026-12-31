from model import *
from pathlib import Path
import json
p=Path(__file__).resolve().parent
trace=json.loads((p/'trace.json').read_text())
active=np.array(trace['affectedVertices'])
seed=tb[19377][2]
mesh=fixed
key=rep[idx]
edge=np.unique(np.sort(np.concatenate([tb[:,[0,1]],tb[:,[1,2]],tb[:,[2,0]]]),axis=1),axis=0)
group=np.unique(np.sort(key[edge],axis=1),axis=0)
from scipy.sparse.csgraph import dijkstra
from scipy.sparse import coo_matrix
xyz=np.zeros((int(key.max())+1,3));xyz[key]=mesh*1000
dist=np.linalg.norm(xyz[group[:,0]]-xyz[group[:,1]],axis=1)
graph=coo_matrix((dist,(group[:,0],group[:,1])),shape=(len(xyz),len(xyz)))
gd=dijkstra(graph,directed=False,indices=key[seed])[key]
u=np.clip(gd/6,0,1)
w=1-u*u*(3-2*u)
assert np.array_equal(np.flatnonzero(w>0),active)
probe=json.loads((Path(os.environ['RIGFIT_CHECKS'])).read_text())
out=dict(samples=probe['samples'],position=mesh[active].tolist(),weight=w[active].tolist(),
    vertices=active.tolist(),delta=trace['fieldMM'],indices=probe['indices'],faces=probe['faces'],rest=probe['rest'])
(p/'checks.json').write_text(json.dumps(out))
