"""Read the archived r06 GLB in memory. Run with Python, NumPy and SciPy."""
from pathlib import Path
import hashlib
import json
import struct
import zipfile
import numpy as np
from scipy.spatial.transform import Rotation, Slerp

HERE = Path(__file__).resolve().parent
with zipfile.ZipFile(HERE.parents[1] / 'Senketsu-06-Source.zip') as archive:
    raw = archive.read('tripo/Lead.glb')
digest = hashlib.sha256(raw).hexdigest()
assert digest == '7cbf9fa56b160e9d2d6db5af0505e09fa8d61e2a46d00fd2e80e51877bc398cc'
size = struct.unpack_from('<I', raw, 12)[0]
doc = json.loads(raw[20:20+size])
nodes = doc['nodes']
names = [n['name'].split(':')[-1] for n in nodes]
parents = {c:i for i,n in enumerate(nodes) for c in n.get('children', [])}
animation = doc['animations'][0]


def data(index):
    a = doc['accessors'][index]
    view = doc['bufferViews'][a['bufferView']]
    assert 'byteStride' not in view
    dtype = {5121:'u1', 5123:'<u2', 5125:'<u4', 5126:'<f4'}[a['componentType']]
    width = {'SCALAR':1, 'VEC3':3, 'VEC4':4, 'MAT4':16}[a['type']]
    offset = 28 + size + view.get('byteOffset', 0) + a.get('byteOffset', 0)
    return np.frombuffer(raw, dtype, a['count']*width, offset).reshape(-1, width)


tracks = {}
for channel in animation['channels']:
    target = channel['target']
    sampler = animation['samplers'][channel['sampler']]
    mode = sampler.get('interpolation', 'LINEAR')
    assert mode in ('LINEAR','STEP')
    tracks[target['node'], target['path']] = data(sampler['input']).ravel(), data(sampler['output']), mode


def pose(frame):
    time = (frame+1)/24
    matrices = {}

    def world(i):
        if i in matrices:
            return matrices[i]
        def value(path, default):
            if (i, path) not in tracks:
                return nodes[i].get(path, default)
            times, keys, mode = tracks[i, path]
            if time <= times[0]:
                return keys[0]
            if time >= times[-1]:
                return keys[-1]
            end = np.searchsorted(times, time)
            if mode == 'STEP':
                return keys[end if times[end] == time else end-1]
            if path == 'rotation':
                return Slerp(times[end-1:end+1], Rotation.from_quat(keys[end-1:end+1]))(time).as_quat()
            f = (time-times[end-1])/(times[end]-times[end-1])
            return (1-f)*keys[end-1] + f*keys[end]
        m = np.eye(4)
        m[:3,:3] = Rotation.from_quat(value('rotation', [0,0,0,1])).as_matrix() * value('scale', [1]*3)
        m[:3,3] = value('translation', [0]*3)
        matrices[i] = world(parents[i]) @ m if i in parents else m
        return matrices[i]
    return np.array([world(i) for i in range(len(nodes))])


mesh = nodes[names.index('Start | Tripo 1')]
primitive, = doc['meshes'][mesh['mesh']]['primitives']
attributes = primitive['attributes']
skin = doc['skins'][mesh['skin']]
binds = data(skin['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
positions = data(attributes['POSITION'])
positions = np.column_stack((positions, np.ones(len(positions))))
joints = data(attributes['JOINTS_0'])
weights = data(attributes['WEIGHTS_0'])
dominant = np.array([names[skin['joints'][i]] for i in joints[np.arange(len(weights)), weights.argmax(axis=1)]])
fingers = np.flatnonzero(np.char.startswith(dominant, 'RightHand'))
faces = data(primitive['indices']).reshape(-1,3)
cuff = faces[np.all(dominant[faces] == 'LeftForeArm', axis=1)]


def vertices(matrices, ids):
    transforms = matrices[skin['joints']] @ binds
    deformed = transforms[joints[ids]] @ positions[ids,None,:,None]
    return 1000 * (weights[ids,:,None] * deformed[:,:,:3,0]).sum(axis=1)


def closest(hand, triangles):
    """Project onto each triangle interior and its three closed edges."""
    best = np.inf
    a,b,c = triangles.transpose(1,0,2)
    u,v = b-a,c-a
    normal = np.cross(u,v)
    area = np.sum(normal**2, axis=1)
    for index, point in enumerate(hand):
        x = np.sum(np.cross(point-a,v)*normal, axis=1) / area
        y = np.sum(np.cross(u,point-a)*normal, axis=1) / area
        candidates = [np.column_stack((1-x-y,x,y))]
        for i in range(3):
            edge = triangles[:,(i+1)%3] - triangles[:,i]
            t = np.clip(np.sum((point-triangles[:,i])*edge, axis=1) / np.sum(edge**2, axis=1), 0, 1)
            bary = np.zeros((len(triangles),3))
            bary[:,i], bary[:,(i+1)%3] = 1-t,t
            candidates.append(bary)
        for bary in candidates:
            delta = np.einsum('ij,ijk->ik', bary, triangles) - point
            distances = np.linalg.norm(delta, axis=1)
            distances[np.any(bary < 0, axis=1)] = np.inf
            face = distances.argmin()
            if distances[face] < best:
                best = distances[face]
                match = fingers[index], cuff[face], bary[face]
    return match


poses = [pose(frame) for frame in range(8)]
hand = vertices(poses[0], fingers)
triangles = vertices(poses[0], cuff.ravel()).reshape(-1,3,3)
finger, triangle, bary = closest(hand, triangles)
print(dominant[finger], finger, triangle, bary)
frames = []
for matrices in poses:
    def joint(name):
        return matrices[names.index(name)]
    def position(name):
        return 1000 * joint(name)[:3,3]
    def rotation(name):
        return Rotation.from_matrix(joint(name)[:3,:3]).as_matrix()
    tip = vertices(matrices, [finger])[0]
    contact = bary @ vertices(matrices, triangle)
    wrist = position('RightHand')
    offset = rotation('LeftForeArm').T @ (tip-wrist)
    frames.append(dict(shoulder=position('RightArm'), elbow=position('RightForeArm'), wrist=wrist,
                       tip=tip, contact=contact, offset=offset, cuff=rotation('LeftForeArm')))
payload = dict(sha256=digest, joint=dominant[finger], vertex=int(finger), face=triangle, bary=bary, frames=frames)
(HERE/'input.mjs').write_text('export default '+json.dumps(payload,default=lambda x:x.tolist(),allow_nan=False)+'\n')
