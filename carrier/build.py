"""Build a separate actor-clock wing GLB from the downloaded prop and viewer capture."""
import hashlib,sys,struct,json,base64,re
from pathlib import Path
import numpy as np
work=Path(sys.argv[1])
source=Path(sys.argv[2]).read_bytes()
viewer=Path('Senketsu-09.html').read_bytes()
assert hashlib.sha256(viewer).hexdigest()==json.loads((work/'capture.json').read_bytes())['build']
assert source==base64.b64decode(re.search(b'data-resource="wings">([^<]+)',viewer)[1])
rows=json.loads((work/'samples.json').read_bytes())
length=struct.unpack_from('<I',source,12)[0]
doc=json.loads(source[20:20+length])
binary=bytearray(source[28+length:])
scene=doc['scenes'][doc['scene']]
clip,=doc['animations']
assert len(clip['channels'])==11
input_index=clip['samplers'][0]['input']
assert all(s['input']==input_index for s in clip['samplers'])
acc=doc['accessors'][input_index]
view=doc['bufferViews'][acc['bufferView']]
assert acc['count']==361
times=np.arange(1,362,dtype='<f4')/24
binary[view['byteOffset']:view['byteOffset']+view['byteLength']]=times.tobytes()
acc.update(min=[float(times[0])],max=[float(times[-1])])
carrier=len(doc['nodes'])
doc['nodes'].append(dict(name='Chest carrier',children=scene['nodes'],scale=[0,0,0]))
scene['nodes']=[carrier]
def append(values,kind):
    array=np.asarray(values,dtype='<f4')
    index=len(doc['accessors'])
    item=dict(bufferView=len(doc['bufferViews']),componentType=5126,count=len(array),type=kind)
    if kind=='SCALAR':
        item.update(min=[float(array[0])],max=[float(array[-1])])
    doc['accessors'].append(item)
    doc['bufferViews'].append(dict(buffer=0,byteOffset=len(binary),byteLength=array.nbytes))
    binary.extend(array.tobytes())
    return index
def track(path,input_id,values,kind,interpolation='LINEAR'):
    clip['channels'].append(dict(sampler=len(clip['samplers']),target=dict(node=carrier,path=path)))
    clip['samplers'].append(dict(input=input_id,output=append(values,kind),interpolation=interpolation))
keys=rows[::2]+[rows[-1]]
clock=append([(r[0]+1)/24 for r in keys],'SCALAR')
track('translation',clock,[r[1] for r in keys],'VEC3')
rotations=np.array([r[2] for r in keys])
for i in range(1,len(rotations)):
    if rotations[i]@rotations[i-1]<0:rotations[i]*=-1
track('rotation',clock,rotations,'VEC4')
gate=append([1/24,156/24,299/24,361/24],'SCALAR')
track('scale',gate,[[0]*3,[1]*3,[0]*3,[0]*3],'VEC3','STEP')
doc['buffers'][0]['byteLength']=len(binary)
header=json.dumps(doc,separators=(',',':')).encode()
header+=b' '*(-len(header)%4)
out=struct.pack('<4sIII4s',b'glTF',2,28+len(header)+len(binary),len(header),b'JSON')+header
out+=struct.pack('<I4s',len(binary),b'BIN\0')+binary
(work/'Senketsu-09-Wings-Mounted.glb').write_bytes(out)
print(len(out),len(keys))
