import numpy as np, json, hashlib, base64, pathlib
from scipy.spatial.transform import Rotation
D=pathlib.Path(__file__).parent
raw=base64.b64decode((D/'../../Senketsu-06.html').read_bytes().split(b'data-resource="film">')[1].split(b'<')[0])
sha=hashlib.sha256(raw).hexdigest()
assert sha==json.loads((D/'../../.dcc/movie/r06/tripo/Lead.json').read_text())['validation']['glb_sha256']
end=20+int.from_bytes(raw[12:16],'little')
doc=json.loads(raw[20:end])
nodes=doc['nodes']
def data(i):
    a=doc['accessors'][i]
    v=doc['bufferViews'][a['bufferView']]
    n={'SCALAR':1,'VEC4':4,'VEC3':3,'MAT4':16}[a['type']]
    typ={5123:'u2',5125:'u4',5126:'f4',5121:'u1'}[a['componentType']]
    return np.frombuffer(raw,typ,a['count']*n,end+8+v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,n)
from scipy.interpolate import interp1d
from scipy.spatial.transform import Slerp

skin=doc['skins'][0]
joints=skin['joints']
ibm=data(skin['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
p=doc['meshes'][3]['primitives'][0]
attr=p['attributes']
xyz=data(attr['POSITION'])
weights=data(attr['WEIGHTS_0'])
idx=data(attr['JOINTS_0'])
hair=np.array(['Hair.Bob' in nodes[j]['name'] for j in joints])
moving=(weights*hair[idx]).sum(1)>0
print('moving',moving.sum(), 'weights',weights.sum(1).min())
assert moving.sum()==5039
frames=np.arange(361)/24
anim=doc['animations'][0]
tracks={}
for c in anim['channels']:
    target=c['target']
    s=anim['samplers'][c['sampler']]
    time=data(s['input']).ravel()
    values=data(s['output'])
    key=target['node'],target['path']
    if target['path']=='rotation':
        tracks[key]=Slerp(time,Rotation.from_quat(values))(frames.clip(time.min(),time.max())).as_matrix()
    else:
        tracks[key]=interp1d(time,values,axis=0)(frames.clip(time.min(),time.max()))
parent={k:i for i,node in enumerate(nodes) for k in node.get('children',[])}
def matrix(i):
    n=nodes[i]
    m=np.tile(np.eye(4),(len(frames),1,1))
    rot=tracks.get((i,'rotation'),Rotation.from_quat(n.get('rotation',[0,0,0,1])).as_matrix())
    m[:,:3,:3]=rot*tracks.get((i,'scale'),np.array(n.get('scale',[1,1,1])))[:,None,:] if (i,'scale') in tracks else rot*np.array(n.get('scale',[1,1,1]))
    m[:,:3,3]=tracks.get((i,'translation'),n.get('translation',[0,0,0]))
    return matrix(parent[i])@m if i in parent else m
head=matrix(96)
bones=np.stack([matrix(i) for i in joints],axis=1)
skinmat=np.linalg.inv(head)[:,None]@bones@ibm
base=skinmat.copy()
base[:,hair]=skinmat[:,joints.index(96),None]
pts=np.column_stack([xyz,np.ones(len(xyz))])
def deform(mat):
    return np.einsum('vw,vwij,vj->vi',weights,mat[idx,:3],pts)



faces=data(p['indices']).reshape(-1,3)
a=faces[moving[faces].all(1)]
b=faces[(~moving[faces]).all(1)]
print(len(a),len(b))
samples=[]
for f in range(361):
    pose=deform(skinmat[f])
    neutral=deform(base[f])
    samples.append([pose,neutral])
np.savez(D/'../../.dcc/hairfit.npz',a=a,b=b,samples=np.array(samples,dtype='f'),moving=moving,sha=sha)
