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
report=json.loads((root/'saved.json').read_text()) if (root/'saved.json').exists() else json.loads((root/'trace.json').read_text())['saved']
folder=Path(os.environ['OUTPUT_DIR'])
outfile=folder/'uniform-neck-trial.glb'
assert hashlib.sha256(outfile.read_bytes()).hexdigest()==report['glb']
final=GLB(outfile)
assert final.names==trial.names
assert np.array_equal(final.bind(),trial.bind())
assert final.doc['samplers']==trial.doc['samplers']
assert len(final.doc['images'])==len(trial.doc['images'])==3
def pixels(g):
 for image in g.doc['images']:
  view=g.doc['bufferViews'][image['bufferView']];start=view.get('byteOffset',0)
  yield np.asarray(Image.open(io.BytesIO(g.blob[start:start+view['byteLength']])).convert('RGBA'))
textureDiff=[int(np.max(np.abs(a.astype('i2')-b.astype('i2')))) for a,b in zip(pixels(final),pixels(trial))]
print('texture',textureDiff)
assert textureDiff==[0,0,0]
pos3,j3,w3=final.geometry()
assert len(pos3)==len(fixed)
assert np.array_equal(final.triangles(),tb)
assert np.array_equal(j3,fj) and np.array_equal(w3,fw)
expected=fixed.astype(float)+field[:,None]*x/1000
error=np.linalg.norm(expected-pos3,axis=1)*1000
print('rest',error.max(),'changed',np.count_nonzero(np.linalg.norm(pos3-fixed,axis=1)>1e-6))
assert error.max()<.001
assert np.count_nonzero(np.linalg.norm(pos3-fixed,axis=1)>1e-6)==len(active)
def motion(k):
    m=transforms[k,bone_ids]
    return np.einsum('nkij,nj,nk->ni',m[j3,:3],np.c_[pos3,np.ones(len(pos3))],w3)*1000
if __name__=='__main__':
    rows=[]
    checks=[]
    probe=np.unique(tb[np.r_[patch,[17804,17803,2781,2782,20822,8089]]])
    for k,f in enumerate(times):
        points=motion(k)
        r=compute(points)
        rows.append(dict(frame=float(f),clearanceMM=r['all']['minMM'],proper=r['all']['proper'],pairs=r['all']['crossings']))
        if f in [0,20,43,49,54,222,285,295.8125,360]:
            samples={name:transforms[k,source.names.index(name)].tolist() for name in trial.names}
            checks.append(dict(frame=float(f),transforms=samples,coords=points[probe].tolist()))
            print(f,r['all']['minMM'],r['all']['proper'],flush=True)
    print('total',sum(r['proper']>0 for r in rows),min((r['clearanceMM'],r['frame']) for r in rows))
    out=dict(saved=report,textureDiff=textureDiff,changed=len(active),restMM=float(error.max()),
             triangleCount=len(tb),weightsMatch=True,bindMatch=True,topologyMatch=True,rows=rows)
    (root/'trace.json').write_text(json.dumps(out,separators=(',',':')))
    (root/'checks.json').write_text(json.dumps(dict(samples=checks,indices=probe.tolist(),rest=pos3[probe].tolist(),faces=tb[np.r_[patch,[17804,17803,2781,2782,20822,8089]]].tolist(),patchSize=len(patch))))
