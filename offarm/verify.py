import numpy as np,json,base64
from pathlib import Path
s=json.loads(Path('sample.json').read_text())
row=s['row']
draw=s['draw']
com=s['common']
def array(v):return np.frombuffer(base64.b64decode(v),dtype=np.float32)
def attr(name):
 n,_,data=draw['attrs'][name]
 return array(data).reshape(-1,n)
def mat(x):return np.asarray(x,dtype=np.float32).reshape(4,4).T
p=attr('position').copy()
indices=attr('skinIndex').astype(int)
weights=attr('skinWeight')
bones=array(row['bones']).reshape(-1,4,4).transpose(0,2,1)
transform=mat(row['modelMatrix'])@mat(row['bindMatrixInverse'])@np.sum(bones[indices]*weights[:,:,None,None],axis=1)@mat(row['bindMatrix'])
ids=np.array([r[0] for r in row['patch']])
assert len(ids)==7
def world(points):
 return (transform@np.c_[points,np.ones(len(points),np.float32)][:,:,None])[:,:,0]
before=world(p)
p[ids]=np.array(row['patch'])[:,1:]
after=world(p)
ref=np.c_[np.array(row['reference']),np.ones(len(ids))]
def err(a,b):return float(np.linalg.norm(a-b,axis=1).max())
def project(x,m):
 q=x@m.T
 return q[:,:3]/q[:,3,None]
result=dict(frame=s['frame'],vertices=len(p),changed=int(np.count_nonzero(np.any(before!=after,axis=1))),
 weights=row['weights'],originalMM=err(before[ids,:3],ref[:,:3])*1000,correctedMM=err(after[ids,:3],ref[:,:3])*1000,
 bytes=7*16,wireBytes=len(json.dumps(row['patch'],separators=(',',':'))))
for name,m in [('shadow',mat(com['lightMatrix'])),('surface',mat(com['projectionMatrix'])@mat(com['viewMatrix']))]:
 result[name+'Ndc']=err(project(after[ids],m),project(ref,m))
 result[name+'OriginalNdc']=err(project(before[ids],m),project(ref,m))
print(result)
Path('trace.json').write_text(json.dumps(result,indent=2))
