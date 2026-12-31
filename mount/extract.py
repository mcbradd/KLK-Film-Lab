"""Extract only scalar diagnostics from the private r07 source and viewer."""
import base64
import hashlib
import json
from pathlib import Path
import re
import struct
from functools import lru_cache


import numpy as np
from scipy.spatial.transform import Rotation, Slerp

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
viewer = (ROOT/'Senketsu-07.html').read_bytes()
assert hashlib.sha256(viewer).hexdigest() == 'c7d813567700e48f5ba502e6399a9487f6c8ec4b27846a06ed1a2ed8f0954aef'

def read(name, resource):
    blob = (ROOT/'.dcc/movie/r07'/name).read_bytes()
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
    @lru_cache(None)
    def world(i):
        m = np.eye(4)
        m[:3,:3] = Rotation.from_quat(value(i,'rotation',[0,0,0,1])).as_matrix()*value(i,'scale',[1]*3)
        m[:3,3] = value(i,'translation',[0]*3)
        return world(parents[i]) @ m if i in parents else m
    wrist = world(next(i for i,n in enumerate(nodes) if n['name'].endswith('RightHand')))
    return np.mean([world(i)[:3,3] for i in joints],axis=0), Rotation.from_matrix(wrist[:3,:3])

mount = json.loads(read('blade/mount.json',b'mount'))
track = np.array(mount['track'])
steps = mount['steps']
assert steps == 8 and mount['catch'] == 15 and mount['gone'] == 68
assert b'if(m>=15&&m<a&&f.length===4)' in viewer
orient = Slerp(np.arange(len(track)), Rotation.from_quat(track[:,3:7]))
frames = np.arange(14.75, 68+1/32, 1/32)
palms, wrists = zip(*(palm(f) for f in frames))
palms = np.array(palms)
rot = orient(frames*steps)
scale = np.interp(frames*steps, np.arange(len(track)), track[:,7])
origin = np.column_stack([np.interp(frames*steps, np.arange(len(track)), col) for col in track[:,:3].T])
baked = origin + rot.apply([0,.126,0])*scale[:,None]
held = frames >= 15
live = np.where(held[:,None], palms, baked)
catch = np.flatnonzero(held)[0]
relative = wrists[catch].inv() * rot[catch]
rigid = Rotation.concatenate([w * relative if f >= 15 else r for f,w,r in zip(frames,wrists,rot)])
# Interpolate the authored aim in wrist space at the same eighth-frame keys.
keyed = Rotation.concatenate([w.inv()*r for w,r in zip(wrists[::4],rot[::4])])
local = Slerp(frames[::4],keyed)(frames)
guided = Rotation.concatenate([w*a if f>=15 else r for f,w,a,r in zip(frames,wrists,local,rot)])
def diagnostics(grip, rotation):
    points = (grip + rotation.apply(tip - [0,.126,0])*scale[:,None])*1000
    drift = np.linalg.norm(grip-palms,axis=1)*1000
    travel = np.linalg.norm(np.diff(points,axis=0,prepend=points[:1]),axis=1)
    accel = np.linalg.norm(np.diff(points,n=2,axis=0),axis=1)
    accel = np.pad(accel,(1,1))* (32*24)**2/1000
    angle = (rotation.inv()*rot).magnitude()*180/np.pi
    return np.column_stack([drift,travel,accel,angle])

rows = np.column_stack([frames,diagnostics(baked,rot),diagnostics(live,rot),diagnostics(live,rigid),diagnostics(live,guided)])
# Evaluate both sides of the catch and the half-frame without differencing across a coarse step.
seams = []
for frame in (15, 15.5, 16):
    poses = []
    for f in (frame-0.00001, frame+0.00001):
        center, wrist = palm(f)
        rotation = orient(f*steps)
        position = np.array([np.interp(f*steps, np.arange(len(track)), col) for col in track[:,:3].T])
        offset = rotation.apply([0,.126,0])*track[0,7]
        grip = center if f >= 15 else position+offset
        local_aim = Slerp(frames[::4],keyed)(f)
        poses.append([center, grip, position+rotation.apply(tip)*track[0,7],
                      grip+rotation.apply(tip-[0,.126,0])*track[0,7],
                      grip+(wrist*relative if f>=15 else rotation).apply(tip-[0,.126,0])*track[0,7],
                      grip+(wrist*local_aim if f>=15 else rotation).apply(tip-[0,.126,0])*track[0,7]])
    seams.append([frame,*np.linalg.norm(np.subtract(*poses),axis=1)*1000])



(HERE/'input.mjs').write_text('export const samples = '+json.dumps(rows[:-1].round(6).tolist())+chr(10)+'export const seams = '+json.dumps(np.round(seams,6).tolist())+chr(10))