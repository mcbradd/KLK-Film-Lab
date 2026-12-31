"""Replace only the weight sampler in a copy. Run python refine.py after export.py."""
import json, struct, hashlib, sys
from pathlib import Path

root = Path(__file__).resolve().parent
meta = json.loads((root/'wind09.json').read_text())
file = (root/'wind09.glb').read_bytes()
assert hashlib.sha256(file).hexdigest() == meta['glbSha256']
header = struct.unpack_from('<4sIIII',file)
assert header[:3] == (b'glTF',2,len(file)) and header[4] == 0x4e4f534a
end = 20+header[3]
doc = json.loads(file[20:end])
blob = bytearray(file[end+8:])
assert struct.unpack_from('<II',file,end) == (len(blob),0x004e4942)
assert len(doc['buffers']) == 1 and doc['buffers'][0]['byteLength'] == len(blob)
a, = [a for a in doc['animations'] if a['name']==meta['object']]
channel, = a['channels']
assert channel['target']['path'] == 'weights'
sampler = a['samplers'][channel['sampler']]
assert sampler['interpolation'] == 'LINEAR'
def read(idx):
    accessor = doc['accessors'][idx]
    view = doc['bufferViews'][accessor['bufferView']]
    assert accessor['componentType']==5126 and accessor['type']=='SCALAR'
    return struct.unpack_from('<%df'%accessor['count'],blob,view['byteOffset']+accessor.get('byteOffset',0))
times, values = read(sampler['input']),read(sampler['output'])
assert len(times)==len(values)==361
fps=meta['fps']
keys = {round(t*fps):v for t,v in zip(times,values)}
step = int(sys.argv[1])
assert step in (4,8,16)
for f,v in meta['samples']:
    if f not in keys and f*step%1==0 and 258<f<261:
        keys[f]=v
frames=sorted(keys)
frames=[f for i,f in enumerate(frames) if i==0 or i==len(frames)-1 or keys[frames[i-1]]!=keys[f] or keys[f]!=keys[frames[i+1]]]
def append(values):
    data=struct.pack('<%df'%len(values),*values)
    doc['bufferViews'].append(dict(buffer=0,byteOffset=len(blob),byteLength=len(data)))
    blob.extend(data)
    doc['accessors'].append(dict(bufferView=len(doc['bufferViews'])-1,componentType=5126,
        count=len(values),type='SCALAR',min=[min(values)],max=[max(values)]))
    return len(doc['accessors'])-1
sampler['input']=append([f/fps for f in frames])
sampler['output']=append([keys[f] for f in frames])
doc['buffers'][0]['byteLength']=len(blob)
js=json.dumps(doc,separators=(',',':')).encode()
js+=b' '*(-len(js)%4)
out=struct.pack('<4sIIII',b'glTF',2,28+len(js)+len(blob),len(js),0x4e4f534a)+js
out+=struct.pack('<II',len(blob),0x004e4942)+blob
(root/f'wind09packed{step}.glb').write_bytes(out)
print(len(frames),len(out)-len(file),hashlib.sha256(out).hexdigest())
