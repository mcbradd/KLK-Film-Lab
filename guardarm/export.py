from bake import *
from inspectglb import *
import hashlib
assert hashlib.sha256(b).hexdigest()=='662b8fde07732f973ac4c61738236b0b315d3538bb939140f19531ae0f58b0d7'
offset,coeff,bases=basis('revised')
rank=4
keys=np.arange(0,513,16)
node=doc['nodes'][128]
mesh=doc['meshes'][node['mesh']]
prim=mesh['primitives'][0]
assert len(mesh['primitives'])==1 and 'targets' not in prim
buf=bytearray(b[28+struct.unpack_from('<I',b,12)[0]:])
def view(array):
 start=len(buf)
 buf.extend(array.tobytes())
 doc['bufferViews'].append(dict(buffer=0,byteOffset=start,byteLength=array.nbytes))
 return len(doc['bufferViews'])-1
def accessor(obj):
 doc['accessors'].append(obj)
 return len(doc['accessors'])-1
idx=view(ids.astype('<u2'))
buf.extend(b'\x00\x00')
prim['targets']=[]
mesh['weights']=[0]*rank
for shape in bases[:rank]:
 v=(shape.reshape(7,3)/1000).astype('<f4')
 a=accessor(dict(componentType=5126,count=len(rest),type='VEC3',min=np.minimum(v.min(0),0).tolist(),max=np.maximum(v.max(0),0).tolist(),sparse=dict(count=7,indices=dict(bufferView=idx,componentType=5123),values=dict(bufferView=view(v)))))
 prim['targets'].append(dict(POSITION=a))
times=((299+keys/256)/24).astype('<f4')
times[-1]=np.nextafter(times[-1],np.float32(-np.inf))
weights=coeff[keys,:rank].astype('<f4')
assert np.all(weights[-1]==0)
guard=np.nextafter(times[0],np.float32(-np.inf))
times=np.r_[guard,times]
weights=np.vstack([np.zeros((1,rank),'f4'),weights])
print('guard frame',float(guard)*24-1,'start',float(times[1])*24-1)
anim=doc['animations'][0]
ti=accessor(dict(bufferView=view(times),type='SCALAR',componentType=5126,count=len(times),min=[float(times[0])],max=[float(times[-1])]))
wi=accessor(dict(bufferView=view(weights),type='SCALAR',componentType=5126,count=weights.size))
anim['channels'].append(dict(sampler=len(anim['samplers']),target=dict(node=128,path='weights')))
anim['samplers'].append(dict(input=ti,output=wi,interpolation='LINEAR'))
doc['buffers'][0]['byteLength']=len(buf)
j=json.dumps(doc,separators=(',',':')).encode()
j+=b' '*(-len(j)%4)
body=struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(buf),b'BIN\x00')+buf
Path('guard.glb').write_bytes(struct.pack('<4sII',b'glTF',2,len(body)+12)+body)
print('delta bytes',len(body)+12-len(b),'weights',weights.min(),weights.max())
