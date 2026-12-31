import numpy as np, json, hashlib, base64, pathlib
from mathutils.bvhtree import BVHTree
D=pathlib.Path(__file__).parent
raw=base64.b64decode((D/'../../Senketsu-07.html').read_bytes().split(b'data-resource="film">')[1].split(b'<')[0])
sha=hashlib.sha256(raw).hexdigest()
assert sha == 'f7f14bedd53090d404f8224aba33f4b5297c7f8c119fadb71f6f7d5db43b4f38'
end=20+int.from_bytes(raw[12:16],'little')
doc=json.loads(raw[20:end])
nodes=doc['nodes']
def data(i):
    a=doc['accessors'][i]
    v=doc['bufferViews'][a['bufferView']]
    n={'SCALAR':1,'VEC4':4,'VEC3':3,'MAT4':16}[a['type']]
    typ={5123:'u2',5125:'u4',5126:'f4',5121:'u1'}[a['componentType']]
    return np.frombuffer(raw,typ,a['count']*n,end+8+v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,n)
# Run with Blender 5.2 --background --factory-startup --python extract.py.
# Mixer time is (frame + 1)/24, including the 3 intermediate poses.
frames = (np.arange(1441)/4 + 1)/24

def slerp(a,b,t):
    a = a / np.linalg.norm(a,axis=-1,keepdims=True)
    b = b / np.linalg.norm(b,axis=-1,keepdims=True)
    dot = (a*b).sum(-1,keepdims=True)
    b = np.where(dot<0,-b,b)
    angle = np.arccos(np.clip(abs(dot),0,1))/np.pi
    def factor(x):
        return x*np.sinc(x*angle)/np.sinc(angle)
    return factor(1-t)*a + factor(t)*b

tracks = {}
anim = doc['animations'][0]
for channel in anim['channels']:
    target = channel['target']
    sampler = anim['samplers'][channel['sampler']]
    times = data(sampler['input']).ravel()
    values = data(sampler['output'])
    if sampler['interpolation'] == 'STEP':
        values = values[np.searchsorted(times,frames,side='right').clip(1)-1]
    else:
        assert sampler['interpolation'] == 'LINEAR'
        assert np.allclose(times, frames[::4], rtol=0, atol=1e-6)
        left = np.searchsorted(times,frames,side='right').clip(1,len(times)-1)-1
        t = ((frames-times[left])/(times[left+1]-times[left])).clip(0,1)[:,None]
        a,b = values[left].astype(float),values[left+1].astype(float)
        values = slerp(a,b,t) if target['path']=='rotation' else a+t*(b-a)
    tracks[target['node'], target['path']] = values

skin = doc['skins'][0]
joints = skin['joints']
ibm = data(skin['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
p = doc['meshes'][3]['primitives'][0]
attr = p['attributes']
xyz = data(attr['POSITION'])
weights = data(attr['WEIGHTS_0'])
idx = data(attr['JOINTS_0'])
hair = np.array([nodes[j]['name'].startswith('Hair') for j in joints])
moving = (weights*hair[idx]).sum(1)>0
head = joints.index(96)
parent = {k:i for i,node in enumerate(nodes) for k in node.get('children',[])}
active = [i for i,j in enumerate(joints) if j == 96 or parent.get(j) == 96 or parent.get(parent.get(j)) == 96]
neck = joints.index(parent[96])
assert set(idx[weights > 0]) <= set(active+[neck])
active = sorted(active, key=lambda i: 0 if i == head else 1 if parent[joints[i]] == 96 else 2)
rest = json.loads(base64.b64decode((D/'../../Senketsu-07.html').read_bytes().split(b'data-resource="rest">')[1].split(b'<')[0]))
assert all(not k.startswith('Hair') for k in rest)
strict = json.loads((D/'../quathair/curves.json').read_text())['strict']
# Test each contiguous reduction independently. A run starts and ends at
# full gain, so it can be removed without introducing a new transition.
def interpolate(curve):
    return np.interp(np.arange(len(frames))/4,np.arange(361),curve)
gains = np.array([np.zeros(len(frames)),np.ones(len(frames)),interpolate(strict)])[:,:,None]
count = len(gains)
world = {head: np.broadcast_to(np.eye(4), (count,len(frames),4,4))}
for i in [head]+active[1:]:
    j = joints[i]
    node = nodes[j]
    q = tracks[j,'rotation'].astype(float)
    q /= np.linalg.norm(q,axis=1,keepdims=True)
    if hair[i]:
        q = slerp(np.array(node['rotation']),q,gains)
    x,y,z,w = np.moveaxis(q,-1,0)
    m = np.tile(np.eye(4),(count,len(frames),1,1))
    m[:,:,:3,:3] = np.stack([
        1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w),
        2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w),
        2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)
    ],axis=-1).reshape(-1,len(frames),3,3)
    m[:,:,:3,:3] *= np.asarray(tracks.get((j,'scale'),node.get('scale',[1,1,1])))[...,None,:]
    m[:,:,:3,3] = tracks.get((j,'translation'),node['translation'])
    if i == head:
        world[neck] = np.linalg.inv(m)
    else:
        world[i] = world[joints.index(parent[j])] @ m
faces = data(p['indices']).reshape(-1,3)
a = faces[moving[faces].all(1)]
b = faces[(~moving[faces]).all(1)]
pts = np.column_stack([xyz,np.ones(len(xyz))])
mat = np.zeros((count,len(frames),len(joints),3,4))
for i in active+[neck]:
    mat[:,:,i] = (world[i] @ ibm[i])[...,:3,:]
def deform(frame, mask):
    points = np.zeros((count,mask.sum(),3))
    for slot in range(4):
        bone = idx[mask,slot]
        points += np.einsum('gvij,vj->gvi',mat[:,frame,bone],pts[mask])*weights[mask,slot,None]
    return points.astype('f')

_,weld = np.unique(np.round(xyz*1e5),axis=0,return_inverse=True)
wa,wb = weld.ravel()[a],weld.ravel()[b]
hair_faces = np.cumsum(moving)[a] - 1
fixed_faces = np.cumsum(~moving)[b] - 1
def hits(points, fixed):
    tree = BVHTree.FromPolygons(points.tolist(),hair_faces.tolist(),all_triangles=True)
    return {(i,j) for i,j in tree.overlap(fixed) if not set(wa[i]).intersection(wb[j])}

rows = []
for f in range(len(frames)):
    points = deform(f,moving)
    fixed = BVHTree.FromPolygons(deform(f,~moving)[0].tolist(),fixed_faces.tolist(),all_triangles=True)
    rest = hits(points[0],fixed)
    original = hits(points[1],fixed) - rest
    options = []
    for index,pose in enumerate(points):
        if index == 2 and gains[index,f,0] == 1:
            options.append(options[1])
            continue
        contacts = hits(pose,fixed) - rest
        peak = np.linalg.norm(pose-points[0],axis=1).max()*1000
        options.append([len(contacts),len(contacts-original),round(float(peak),5)])
    rows.append(options)
    if f%200 == 0: print(f,flush=True)

corrected = strict.copy()
for start in range(1,len(strict)):
    if strict[start] == 1 or strict[start-1] != 1:
        continue
    stop = strict.index(1,start)
    if any(row[2][1] for row in rows[4*(start-1):4*stop+1]):
        corrected[start:stop] = [1]*(stop-start)
assert max(abs(x-y) for x,y in zip(corrected,corrected[1:])) < .050001
for row,gain in zip(rows,interpolate(corrected)):
    row.append(row[1] if gain == 1 else row[2])
    assert row[3][1] == 0
(D/'curves.json').write_text(json.dumps(dict(strict=corrected),separators=(',',':'))+'\n')
meta = dict(sha256=sha,hairTriangles=len(a),headTriangles=len(b),movingVertices=int(moving.sum()),fps=24)
(D/'samples.mjs').write_text('export default '+json.dumps(dict(meta,rows=rows,strict=strict,corrected=corrected),separators=(',',':'))+'\n')

