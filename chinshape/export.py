from pathlib import Path
import base64,re,json,struct,os,hashlib
file=Path(os.environ['FILM_ROOT'])/'Senketsu-09.html'
actor=base64.b64decode(re.search('data-resource="film">([^<]+)',file.read_text('utf8'))[1])
assert hashlib.sha256(actor).hexdigest()=='662b8fde07732f973ac4c61738236b0b315d3538bb939140f19531ae0f58b0d7'
n=struct.unpack_from('<I',actor,12)[0]
doc=json.loads(actor[20:20+n])
from fit import *
import sys
payload=bytearray(actor)
attr=doc['meshes'][4]['primitives'][0]['attributes']
acc=doc['accessors'][attr['WEIGHTS_0']]
view=doc['bufferViews'][acc['bufferView']]
assert acc['componentType']==5126 and acc['count']==len(idx) and view['byteLength']==16*len(idx)
table=np.frombuffer(payload,dtype='<f4',offset=28+n+view['byteOffset'],count=4*len(idx)).reshape(-1,4)
orig=table.copy()
assert sys.argv[1] in ['trial30','trial100']
trial=np.load(sys.argv[1]+'.npy')
ja=doc['accessors'][attr['JOINTS_0']]
assert ja['componentType']==5121
j=np.frombuffer(payload,np.uint8,count=4*len(idx),offset=28+n+doc['bufferViews'][ja['bufferView']]['byteOffset']).reshape(-1,4)
for i in np.where((w[idx,1]-trial[idx,1])>1e-7)[0]:
 h,l=int(np.flatnonzero(j[i]==71)[0]),int(np.flatnonzero(j[i]==70)[0])
 assert np.allclose(orig[i,[h,l]],w[idx[i],:2],atol=1e-6)
 table[i,l]=trial[idx[i],1]
 table[i,h]=float(orig[i,h])+float(orig[i,l])-float(table[i,l])
assert np.allclose(orig.sum(1),table.sum(1),atol=1.e-7)
if sys.argv[1]=='trial100':
 j[(table==0)&(orig>0)]=0
print(np.sum(np.any(table!=orig,axis=1)),hashlib.sha256(payload).hexdigest())
Path(sys.argv[1]+'.glb').write_bytes(payload)
