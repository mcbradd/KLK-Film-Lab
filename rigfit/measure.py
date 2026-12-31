from transfer import *
from geometry import *
from scipy.spatial import cKDTree
from collections import Counter
ta=source.triangles();tb=trial.triangles()
d,idx=cKDTree(pos).query(fixed)
assert d.max()<1e-6
_,rep=np.unique(np.round(pos*1e6).astype(int),axis=0,return_inverse=True)
wa=rep[ta];wb=rep[idx[tb]]
keys=lambda faces:Counter(tuple(sorted(row)) for row in faces)
assert sum((keys(wa)-keys(wb)).values())==3 and not keys(wb)-keys(wa)
patch_id=np.flatnonzero(np.any(np.isin(ta,bad),axis=1))
patch_keys=set(keys(wa[patch_id]))
patch=np.array([i for i,row in enumerate(wb) if tuple(sorted(row)) in patch_keys])
assert len(patch)==len(patch_id)==6
assert keys(wa[patch_id])==keys(wb[patch])
print('patched',patch)
dominant=np.array(trial.names)[fj[np.arange(len(fj)),fw.argmax(axis=1)]]
tag=np.where(np.all(dominant[tb]=='mixamorig:Head',axis=1),'head',np.where(np.any(np.char.find(dominant[tb],'Shoulder')>=0,axis=1),'shoulder',np.where(np.any(np.char.find(dominant[tb],'Neck')>=0,axis=1),'neck','other')))
neighbors=np.array([k for k in range(len(tb)) if k not in patch])
allow=~(wb[:,None,:,None]==wb[patch][None,:,None,:]).any(axis=(2,3))
def compute(points):
    tris=points[tb]
    tri=tris[patch]
    center=tris.mean(axis=1)
    radius=np.linalg.norm(tris-center[:,None],axis=2).max(axis=1)
    tree=cKDTree(center)
    near=tree.query_ball_point(center[patch],radius[patch]+radius.max()+6.)
    pairs=[(i,j) for i,group in enumerate(near) for j in group if allow[j,i] and np.linalg.norm(center[patch[i]]-center[j])<=radius[patch[i]]+radius[j]+6]
    ids=np.array(pairs,dtype=int)
    i,j=ids.T
    a,b=tri[i],tris[j]
    hits1,proper1=hits(a,b);hits2,proper2=hits(b,a)
    crossing=hits1|hits2
    proper=proper1|proper2
    dis=np.full(len(a),np.inf)
    for k in range(3):
        dis=np.minimum(dis,nearest_points(a[:,k],b))
        dis=np.minimum(dis,nearest_points(b[:,k],a))
        for l in range(3):
            dis=np.minimum(dis,edge_distance(a[:,k],a[:,(k+1)%3],b[:,l],b[:,(l+1)%3]))
    dis[crossing]=0
    result={}
    for name in ['all','head','neck','shoulder']:
        sel=np.ones(len(i),bool) if name=='all' else tag[j]==name
        if not np.any(sel):continue
        loc=np.flatnonzero(sel)[np.argmin(dis[sel])]
        result[name]=dict(minMM=float(np.sqrt(dis[loc])),crossings=int(crossing[sel].sum()),proper=int(proper[sel].sum()),
          pair=[int(patch[i[loc]]),int(j[loc])],pairs=[[int(patch[i[l]]),int(j[l])] for l in np.flatnonzero(sel&proper)])
    primary=np.flatnonzero(proper)
    segments=[]
    for k in primary:
        target=b[k]
        n=np.cross(target[1]-target[0],target[2]-target[0])
        n/=np.linalg.norm(n)
        src=a[k]
        depth=(src-target[0])@n
        segments.append([int(patch[i[k]]),int(j[k]),float(depth.min()),float(depth.max())])
    result['all']['planeExtentsMM']=segments
    return result
def skin(k):
    bone_ids=np.array([source.names.index(n) for n in trial.names])
    w=fixed.astype(float)
    m=transforms[k,bone_ids]
    xyz=np.einsum('nkij,nj,nk->ni',m[fj],np.c_[w,np.ones(len(w))],fw)*1000
    return xyz
rows=[]
checks=[]
for k,frame in enumerate(times):
    r=compute(skin(k))
    rows.append(dict(frame=float(frame),contacts=r))
    if frame in [0,20,43,49,54,222,285,295.8125,360]:
        ids=np.unique(tb[np.r_[patch,[17804,17803,2781,2782,20822,8089]]])
        coords=skin(k)[ids]
        checks.append(dict(frame=float(frame),transforms={name:transforms[k,source.names.index(name)].tolist() for name in trial.names},coords=coords.tolist()))
        print(frame, r['all']['proper'],r['all']['minMM'],flush=True)
(root/'checks.json').write_text(json.dumps(dict(samples=checks,indices=ids.tolist(),rest=fixed[ids].tolist(),faces=tb[np.r_[patch,[17804,17803,2781,2782,20822,8089]]].tolist())))
out=dict(hashes=hashes,positionsMM=float(d.max()*1000),frames=len(rows),originalFaces=len(ta),correctedFaces=len(tb),patch=patch.tolist(),rows=rows)
(root/'trace.json').write_text(json.dumps(out,separators=(',',':')))
