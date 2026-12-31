import json,base64,re,struct,os
from pathlib import Path
b=base64.b64decode(re.search('data-resource="film">([^<]+)',Path(os.environ['FILM_ROOT'],'Senketsu-09.html').read_text(encoding='utf8'))[1])
doc=json.loads(b[20:20+struct.unpack_from('<I',b,12)[0]])

mesh=next(m for m in doc['meshes'] if m['name']=='Shared | Tripo portrait')
prim=mesh['primitives'][0]
mat=doc['materials'][prim['material']]
image=doc['images'][doc['textures'][mat['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]
import numpy as np,io
from PIL import Image
buf=b[28+struct.unpack_from('<I',b,12)[0]:]
def data(i):
 v=doc['bufferViews'][i]
 return buf[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]
img=np.asarray(Image.open(io.BytesIO(data(image['bufferView']))))
acc=doc['accessors'][prim['attributes']['TEXCOORD_0']]
uv=np.frombuffer(data(acc['bufferView']),dtype='<f4').reshape(-1,2)
d=json.load(open('head.json'))['frames'][0]['blockers'][0]
v=np.array(d['points']).reshape(-1,3)*1000
tri=np.array(d['indices']).reshape(-1,3)
def pixels(coords):
 xy=np.floor(coords*np.array(img.shape[:2][::-1])).astype(int)%np.array(img.shape[:2][::-1])
 return img[xy[:,1],xy[:,0]]

ids=[12006,12007,12008,12009,2261,12618]
centroids=[pixels(uv[tri[i]].mean(0,keepdims=True))[0].tolist() for i in ids]
refs={}
for key,center in [('nose',[-7,1494,76]),('cheek',[-40,1510,55]),('forehead',[-20,1580,90])]:
 ix=np.argsort(np.linalg.norm(v-center,axis=1))[:30]
 refs[key]=np.median(pixels(uv[ix]),axis=0).tolist()
texture=dict(ids=ids,centroids=centroids,refs=refs)
