from transfer import *
from scipy.spatial import cKDTree
from zipfile import ZipFile
from collections import Counter,defaultdict
archive='2.zip' if os.environ['RIG']=='armor' else '5.zip'
path=Path(os.environ['OBJ_DIRECTORY'])/archive
expected={'2.zip':'a0adf1738213532ccc0b62e1198496a95f6b08863603f59eb383b49d352e269a',
          '5.zip':'eca8acf7d574ac11977bff48266aeebd725e7ed587877b74542ad7e718ca4d77'}
assert hashlib.sha256(path.read_bytes()).hexdigest()==expected[archive]
with ZipFile(path) as z:
    lines=z.read(next(k for k in z.namelist() if k.endswith('.obj'))).decode().splitlines()
v=np.array([l.split()[1:4] for l in lines if l.startswith('v ')],float)
faces=[tuple(int(q.split('/')[0])-1 for q in l.split()[1:]) for l in lines if l.startswith('f ')]
tris=source.triangles()
d,idx=cKDTree(v).query(pos)
rev,revIdx=cKDTree(pos).query(v)

u,inv=np.unique(pos,axis=0,return_inverse=True)
objMap=cKDTree(u).query(v)[1]
a=Counter(tuple(sorted(row)) for row in inv[tris])
b=Counter(tuple(sorted(objMap[list(f)])) for f in faces if len(f)==3)
chosen=[]
for f in faces:
    if len(f)==3:
        chosen.append([f])
        continue
    options=[[(f[j],f[(j+1)%4],f[(j+2)%4]) for j in (start,start+2)] for start in (0,1)]
    def score(opt):
        return sum(a[tuple(sorted(objMap[list(t)]))] for t in opt)
    opt=max(options,key=score)
    b.update(tuple(sorted(objMap[list(t)])) for t in opt)
    chosen.append(opt)

for i,f in enumerate(faces):
    if len(f)!=4:continue
    old=[tuple(sorted(objMap[list(t)])) for t in chosen[i]]
    if not any(b[t]>a[t] for t in old):continue
    start=1 if chosen[i][0][0]==f[0] else 0
    opt=[(f[j],f[(j+1)%4],f[(j+2)%4]) for j in (start,start+2)]
    new=[tuple(sorted(objMap[list(t)])) for t in opt]
    if all(b[t]<a[t] for t in new):
        b.subtract(old)
        b.update(new)
        chosen[i]=opt
assert a==b
print('matched',len(tris))
# Trace strict loops on original OBJ adjacency. Keep UV and positional splits separate.
edge=lambda p,q:tuple(sorted((p,q)))
inc=defaultdict(set)
owners=defaultdict(list)
rings=defaultdict(set)
turns=defaultdict(set)
for face in faces:
    es=[edge(x,y) for x,y in zip(face,face[1:]+face[:1])]
    for j,e in enumerate(es):
        owners[e].append(face)
        inc[e[0]].add(e)
        inc[e[1]].add(e)
        if len(face)==4:
            rings[e].add(es[(j+2)%4])
            turns[face[j]].add(frozenset([es[j-1],e]))
loops=defaultdict(set)
for vertex,edges in inc.items():
    if len(edges)!=4 or len(turns[vertex])!=4 or any(len(owners[e])!=2 or any(len(f)!=4 for f in owners[e]) for e in edges):continue
    for e in edges:
        other=[h for h in edges if h!=e and frozenset([e,h]) not in turns[vertex]]
        if len(other)==1:loops[e].add(other[0])
def components(graph):
    seen=set()
    for e in owners:
        if e in seen:continue
        todo=[e]
        group=set()
        while todo:
            h=todo.pop()
            if h in group:continue
            group.add(h)
            todo.extend(graph[h]-group)
        seen.update(group)
        yield group,all(len(graph[h])==2 for h in group)
regions={}
loopEdges=defaultdict(list)
for name in ['LeftForeArm','RightForeArm','Neck']:
    k=source.names.index('mixamorig:'+name)
    center=rest[k,:3,3]
    axis=np.array([0.,1.,0.]) if name=='Neck' else np.array([0.,0.,1.])
    region={e for e in owners if np.linalg.norm(v[list(e)].mean(0)-center)<.045}
    data=dict(edges=len(region),quads=sum(len(f)==4 for f in faces if np.linalg.norm(v[list(f)].mean(0)-center)<.045),
              triangles=sum(len(f)==3 for f in faces if np.linalg.norm(v[list(f)].mean(0)-center)<.045))
    for label,graph in [('loops',loops),('rings',rings)]:
        candidates=[]
        for group,closed in components(graph):
            if not group&region:continue
            xyz=v[np.unique(list(group))]
            if np.max(np.linalg.norm(xyz-center,axis=1))>.08:continue
            if not closed or len(group)<4:continue
            midpoint=xyz.mean(0)
            span=np.ptp(xyz@axis)
            radii=np.linalg.norm((xyz-center)-np.outer((xyz-center)@axis,axis),axis=1)
            if span>.06 or np.linalg.norm(midpoint-center)>.04:continue
            basis=[0,2] if name=='Neck' else [0,1]
            winding=0
            if label=='loops':
                start=min(group)
                curr=start
                prev=None
                total=0
                while True:
                    nxt=next(h for h in sorted(graph[curr]) if h!=prev)
                    shared,prior=sorted(set(curr)&set(nxt)),sorted(set(curr)-set(nxt))
                    if not shared or not prior:break
                    x,y=(v[[prior[0],shared[0]]]-center)[:,basis].T
                    total+=np.angle(np.exp(1j*np.diff(np.arctan2(y,x))[0]))
                    prev,curr=curr,nxt
                    if curr==start:
                        winding=round(abs(total)/(2*np.pi))
                        break
            if label=='loops' and winding:
                loopEdges[name].append({edge(objMap[x],objMap[y]) for x,y in group})
            candidates.append(dict(winding=winding if label=='loops' else None,edges=len(group),spanMM=float(span*1000),radiusMM=float(np.mean(radii)*1000)))
        data[label]=candidates
    regions[name]=data

# Measure the actual GLB triangle edges corresponding to original polygon sides.
sideSet={edge(objMap[x],objMap[y]) for x,y in owners}
glbEdges=np.unique(np.sort(np.concatenate([tris[:,[0,1]],tris[:,[1,2]],tris[:,[2,0]]]),axis=1),axis=0)
sides=np.array([e for e in glbEdges if edge(*inv[e]) in sideSet])
length=np.linalg.norm(pos[sides[:,0]]-pos[sides[:,1]],axis=1)
center=pos[sides].mean(1)
if neutral>=0:
    bad=np.flatnonzero(((ji==neutral)&(wt>0)).any(axis=1))
    good=np.setdiff1d(np.arange(len(pos)),bad)
    donor=good[cKDTree(pos[good]).query(pos[bad])[1]]
    ji=ji.copy()
    wt=wt.copy()
    ji[bad]=ji[donor]
    wt[bad]=wt[donor]
else:
    bad=[]
for name,data in regions.items():
    k=source.names.index('mixamorig:'+name)
    ids=np.flatnonzero((np.linalg.norm(center-rest[k,:3,3],axis=1)<.045)&(length>1e-7))
    nodes,local=np.unique(sides[ids],return_inverse=True)
    homogeneous=np.c_[pos[nodes],np.ones(len(nodes))]
    groups=[np.array([edge(*inv[e]) in group for e in sides[ids]]) for group in loopEdges[name]]
    assert all(mask.any() for mask in groups)
    peaks=[0.0]*len(groups)
    samples=[]
    for frame,m in enumerate(transforms):
        posed=np.einsum('nkij,nj,nk->ni',m[ji[nodes]],homogeneous,wt[nodes])
        pairs=posed[local.reshape(-1,2)]
        change=np.abs(np.linalg.norm(pairs[:,0]-pairs[:,1],axis=1)/length[ids]-1)*100
        for i,mask in enumerate(groups):
            peaks[i]=max(peaks[i],float(change[mask].max()))
        samples.append(dict(frame=frame,p95=float(np.percentile(change,95)),peak=float(change.max())))
    data['motion']=dict(windingLoopPeakPct=peaks,edges=len(ids),peakP95=max(samples,key=lambda row:row['p95']),peakEdge=max(samples,key=lambda row:row['peak']),samples=samples)
    print(name,data['loops'],data['motion']['peakP95'],data['motion']['peakEdge'])
out=dict(archive=archive,rig=os.environ['RIG'],triangles=len(tris),objVertices=len(v),glbVertices=len(pos),glbLocations=len(u),
         quads=sum(len(f)==4 for f in faces),triFaces=sum(len(f)==3 for f in faces),matchedTriangles=sum((a&b).values()),
         maxForwardMM=float(d.max()*1000),maxReverseMM=float(rev.max()*1000),reverseOver003MM=int((rev>.00003).sum()),
         correctedNeutral=len(bad),regions=regions)
(root/(os.environ['RIG']+'.json')).write_text(json.dumps(out,separators=(',',':')))
