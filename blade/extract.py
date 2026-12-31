"""Extract only scalar diagnostics from the private r06 source and viewer."""
import base64
import hashlib
import json
from pathlib import Path
import re
import struct
from zipfile import ZipFile

import numpy as np
from scipy.spatial.transform import Rotation, Slerp

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
viewer = (ROOT/'Senketsu-06.html').read_bytes()
assert hashlib.sha256(viewer).hexdigest() == 'a64607ad457fe4eada6966e177760885f6cc85e5c562a52e72448b29168154e6'

def read(name, resource):
    with ZipFile(ROOT/'Senketsu-06-Source.zip') as archive:
        blob = archive.read(name)
    embedded = base64.b64decode(re.search(b'data-resource="'+resource+b'">([^<]+)', viewer)[1])
    assert blob == embedded
    return blob

def glb(blob):
    size = struct.unpack_from('<I', blob, 12)[0]
    doc = json.loads(blob[20:20+size])
    def data(index):
        a = doc['accessors'][index]
        view = doc['bufferViews'][a['bufferView']]
        assert a['componentType'] == 5126 and 'byteStride' not in view
        width = {'VEC3':3,'VEC4':4,'SCALAR':1}[a['type']]
        offset = 28 + size + view.get('byteOffset', 0) + a.get('byteOffset', 0)
        return np.frombuffer(blob, '<f4', a['count']*width, offset).reshape(-1, width)
    return doc, data

blade, positions = glb(read('blade/blade.glb', b'blade'))
assert all(not set(n) & {'translation','rotation','matrix','scale'} for n in blade['nodes'])
vertices = np.vstack([positions(p['attributes']['POSITION']) for m in blade['meshes'] for p in m['primitives']])
tip = vertices[vertices[:,1].argmin()]
actor, data = glb(read('tripo/Lead.glb', b'film'))
nodes = actor['nodes']
parents = {c:i for i,n in enumerate(nodes) for c in n.get('children', [])}
joints = [next(i for i,n in enumerate(nodes) if n['name'].endswith('RightHand'+digit+number))
          for digit in ('Middle','Ring') for number in ('1','4')]
tracks = {}
for animation in actor['animations']:
    if 'camera' in animation.get('name','').lower():
        continue
    for ch in animation['channels']:
        target = ch['target']
        sampler = animation['samplers'][ch['sampler']]
        key = target['node'], target['path']
        mode = sampler.get('interpolation','LINEAR')
        assert key not in tracks and mode in ('LINEAR','STEP')
        tracks[key] = data(sampler['input']).ravel(), data(sampler['output']), mode

def palm(frame):
    time = (frame+1)/24
    def value(i,path,default):
        if (i,path) not in tracks:
            return nodes[i].get(path,default)
        times, keys, mode = tracks[i,path]
        end = np.searchsorted(times,time)
        if end == 0 or end == len(times):
            return keys[0 if end == 0 else -1]
        if mode == 'STEP':
            return keys[end if times[end] == time else end-1]
        sl = slice(end-1,end+1)
        if path == 'rotation':
            return Slerp(times[sl],Rotation.from_quat(keys[sl]))(time).as_quat()
        return keys[end-1]+(keys[end]-keys[end-1])*((time-times[end-1])/(times[end]-times[end-1]))
    def world(i):
        m = np.eye(4)
        m[:3,:3] = Rotation.from_quat(value(i,'rotation',[0,0,0,1])).as_matrix()*value(i,'scale',[1]*3)
        m[:3,3] = value(i,'translation',[0]*3)
        return world(parents[i]) @ m if i in parents else m
    return np.mean([world(i)[:3,3] for i in joints],axis=0)

mount = json.loads(read('blade/mount.json',b'mount'))
track = np.array(mount['track'])
orient = Slerp(np.arange(len(track)), Rotation.from_quat(track[:,3:7]))
samples = []
previous = None
for frame in np.arange(0,mount['gone'],.25):
    i = int(frame)
    row = track[i]+(track[i+1]-track[i])*(frame-i)
    rot = orient(frame)
    lowest = row[1]+row[7]*np.min(vertices @ rot.as_matrix()[1])
    grip = row[:3]+rot.apply([0,.126,0])*row[7]
    point = row[:3]+rot.apply(tip)*row[7]
    step = np.linalg.norm(point-previous) if previous is not None else 0
    error = np.linalg.norm(grip-palm(frame))
    samples.append([frame,*np.round(1000*np.array([lowest,step,error]),5)])
    previous = point
# Each row contains frame, minimum vertex height, tip travel and palm separation.
(HERE/'input.mjs').write_text('export default '+json.dumps(samples)+'\n')
