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
edge=lambda p,q:tuple(sorted((p,q)))
inc=defaultdict(set)
owners=defaultdict(list)
for face in faces:
    for x,y in zip(face,face[1:]+face[:1]):
        owners[edge(x,y)].append(face)
sideSet={edge(objMap[x],objMap[y]) for x,y in owners}
glbEdges=np.unique(np.sort(np.concatenate([tris[:,[0,1]],tris[:,[1,2]],tris[:,[2,0]]]),axis=1),axis=0)
sides=np.array([e for e in glbEdges if edge(*inv[e]) in sideSet])
length=np.linalg.norm(pos[sides[:,0]]-pos[sides[:,1]],axis=1)
center=pos[sides].mean(1)
