"""Run python -B FilmLab/revision/extract.py with NumPy and SciPy."""
from pathlib import Path
import base64
import hashlib
import json
import struct
import numpy as np
from scipy.spatial.transform import Rotation, Slerp

HERE = Path(__file__).resolve().parent
grip = HERE.parent / 'grip'
marker = json.loads((grip / 'input.mjs').read_text().split('export default ')[1])
samples = {}
reference = None
for version in ('06', '07'):
    html = (HERE.parents[1] / f'Senketsu-{version}.html').read_bytes()
    raw = base64.b64decode(html.split(b'data-resource="film">')[1].split(b'<')[0])
    digest = hashlib.sha256(raw).hexdigest()
    if version == '06':
        assert digest == marker['sha256']
    print(version, digest)
    size = struct.unpack_from('<I', raw, 12)[0]
    doc = json.loads(raw[20:20+size])
    nodes = doc['nodes']
    names = [n['name'].split(':')[-1] for n in nodes]
    parents = {c:i for i,n in enumerate(nodes) for c in n.get('children', [])}
    animation, = [a for a in doc['animations'] if 'camera' not in a.get('name', '').lower()]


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


    binary = raw[size+28:]
    if version == '06':
        original = doc, binary
    else:
        prior, source = original
        assert prior.keys() == doc.keys()
        assert [k for k in doc if doc[k] != prior[k]] == ['scenes']
        assert len(source) == len(binary)
        changed = []
        for i, view in enumerate(doc['bufferViews']):
            start = view.get('byteOffset', 0)
            end = start + view['byteLength']
            if source[start:end] != binary[start:end]:
                changed.append(i)
        assert changed == list(range(209, 220))
        targets = {}
        for channel in animation['channels']:
            sampler = animation['samplers'][channel['sampler']]
            view = doc['accessors'][sampler['output']]['bufferView']
            if view in changed:
                targets[view] = names[channel['target']['node']]
        assert set(targets) == set(changed)
        print(targets)
    ids = [marker['vertex'], *marker['face']]
    assert dominant[ids].tolist() == [marker['joint']] + ['LeftForeArm']*3
    assert np.any(np.all(faces == marker['face'],axis=1))
    static = [positions[ids], weights[ids], joints[ids]]
    if reference is None:
        reference = static
    for a,b in zip(reference,static):
        assert np.array_equal(a,b)
    frames = []
    for index in range(29):
        frame = index / 4
        matrices = pose(frame)
        def joint(name):
            return 1000*matrices[names.index(name),:3,3]
        points = vertices(matrices,ids)
        frames.append(dict(wrist=joint('RightHand'),elbow=joint('RightForeArm'),
                           tip=points[0],contact=marker['bary'] @ points[1:]))
    samples[version] = dict(sha256=digest,frames=frames)
    for f,row in enumerate(frames[::4]):
        if version == '06':
            for key,value in row.items():
                assert np.allclose(value,marker['frames'][f][key],rtol=0,atol=1e-5)

(HERE/'input.mjs').write_text('export default '+json.dumps(samples,default=lambda x:x.tolist(),allow_nan=False)+'\n')
