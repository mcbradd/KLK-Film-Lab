"""Read the archived r07 GLB in memory. Run with Python, NumPy and SciPy."""
from pathlib import Path
import hashlib
import json
import struct
import zipfile
import numpy as np
from scipy.spatial.transform import Rotation, Slerp

HERE = Path(__file__).resolve().parent
with zipfile.ZipFile(HERE.parents[1] / 'Senketsu-07-Source.zip') as archive:
    raw = archive.read('tripo/Lead.glb')
digest = hashlib.sha256(raw).hexdigest()
assert digest == 'f7f14bedd53090d404f8224aba33f4b5297c7f8c119fadb71f6f7d5db43b4f38'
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


hand = faces[np.all(np.char.startswith(dominant[faces], 'RightHand'), axis=1)]
left = faces[np.all(np.char.startswith(dominant[faces], 'LeftHand'), axis=1)]

marker = json.loads((HERE.parent/'grip/input.mjs').read_text()[15:])
finger, triangle, bary = marker['vertex'], marker['face'], marker['bary']
assert dominant[finger] == marker['joint'] and np.all(dominant[triangle] == 'LeftForeArm')
frames = []
for step in range(17):
    matrices = pose(step/4)
    pts = vertices(matrices, np.arange(len(positions)))
    tip = pts[finger]
    contact = bary @ pts[triangle]
    delta = contact-tip

    weight = np.interp(step/4, range(5), [1,1,.75,.25,0])
    row = dict(tip=tip, contact=contact, weight=weight)
    frames.append(row)
    for region, region_faces in [('cuff', cuff), ('leftHand',left)]:
        a, b = pts[hand], pts[region_faces]
        low, high = a.min(axis=1), a.max(axis=1)
        other_low, other_high = b.min(axis=1), b.max(axis=1)
        candidates = np.zeros((len(a),len(b)),dtype=bool)
        for shift in [0,delta,delta*weight]:
            # Include boundary contacts within the browser test tolerance.
            candidates |= np.all((low[:,None]+shift <= other_high+1e-8) &
                                 (high[:,None]+shift >= other_low-1e-8), axis=2)
        i,j = np.where(candidates)
        row[region] = np.stack([a[i], b[j]],axis=1)
payload = dict(sha256=digest, handFaces=len(hand), cuffFaces=len(cuff), leftHandFaces=len(left), frames=frames)
(HERE/'input.mjs').write_text('export default '+json.dumps(payload,default=lambda x:x.tolist(),allow_nan=False)+chr(10))
