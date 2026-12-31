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
def predicted(k):
    current=skin(k)
    delta=np.einsum('nkij,j,nk->ni',transforms[k,bone_ids][fj[active],:3,:3],x,fw[active])*field[active,None]
    moved=current.copy()
    moved[active]+=delta
    return current,moved
edges=edge[np.isin(edge,active).any(axis=1)]
pairs=np.array([(i,j) for i in active for j in np.flatnonzero(site==site[i]) if i<j])
def stats(current,moved):
    a,b=edges.T
    orig=np.linalg.norm(current[a]-current[b],axis=1)
    new=np.linalg.norm(moved[a]-moved[b],axis=1)
    def normals(v):
        t=v[tb[affected]]
        return np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0])
    a,b=normals(current),normals(moved)
    norm=np.linalg.norm(a,axis=1)*np.linalg.norm(b,axis=1)
    angle=np.rad2deg(np.arccos(np.clip(dot(a,b)/norm,-1,1)))
    seam=lambda v:np.linalg.norm(v[pairs[:,0]]-v[pairs[:,1]],axis=1)
    return dict(edgePercent=float(np.max(np.abs(new/orig-1))*100),edgeMM=float(np.max(np.abs(new-orig))),
        normalDegrees=float(angle.max()),seamDeltaMM=float(np.abs(seam(moved)-seam(current)).max()),
        areaPercent=float(np.max(np.abs(np.linalg.norm(b,axis=1)/np.linalg.norm(a,axis=1)-1))*100))
rows=[]
for k,f in enumerate(times):
    base,corrected=predicted(k)
    c=compute(corrected)
    row=dict(frame=float(f),stats=stats(base,corrected),correction=c)
    rows.append(row)
    if f in [0,49,285,360]:print(f,c['all'],row['stats'],flush=True)
out=dict(hashes=hashes,fieldMM=x.tolist(),radiusMM=radius,affectedVertices=active.tolist(),affectedFaces=affected.tolist(),rows=rows)
(root/'trace.json').write_text(json.dumps(out,separators=(',',':')))
