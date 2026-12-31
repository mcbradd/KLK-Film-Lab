from mathutils.bvhtree import BVHTree
import numpy as np, json, pathlib
D=pathlib.Path(__file__).parent
cache=np.load(D/'cache.npz')
a,b,samples,moving=[cache[k] for k in ('a','b','samples','moving')]
# Weld coincident UV seams before excluding topological neighbors.
_,weld=np.unique(np.round(samples[0,1]*1e5),axis=0,return_inverse=True)
weld=weld.ravel()
wa,wb=weld[a],weld[b]
def hits(p,head):
    hair=BVHTree.FromPolygons(p.tolist(),a.tolist(),all_triangles=True)
    return {(i,j) for i,j in hair.overlap(head) if not np.isin(wa[i],wb[j]).any()}
rows=[]
for pose,neutral in samples:
    head=BVHTree.FromPolygons(neutral.tolist(),b.tolist(),all_triangles=True)
    original=hits(pose,head)
    rest=hits(neutral,head)
    delta=pose-neutral
    reduced=hits(neutral+delta*.75,head)
    # Ease the hair amplitude over a 15 mm band next to fixed triangles.
    strength=np.ones((len(pose),1))
    for k in np.flatnonzero(moving):
        distance=head.find_nearest(pose[k],.015)[3]
        if distance is not None:
            u=distance/.015
            strength[k]=u*u*(3-2*u)
    local=hits(neutral+delta*strength,head)
    rows.append([len(rest),len(original-rest),len(reduced-rest),len(reduced-original-rest),round(float(np.linalg.norm(delta,axis=1).max()*1000),4),len(local-rest),len(local-original-rest),round(float(np.linalg.norm(delta*strength,axis=1).max()*1000),4)])
    if len(rows)==1:print(rows)
(D/'samples.mjs').write_text('export default '+json.dumps(dict(sha256=str(cache['sha']),hairTriangles=len(a),headTriangles=len(b),rows=rows))+'\n')
