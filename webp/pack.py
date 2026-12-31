import io,json,struct
import numpy as np
from PIL import Image
def repack(data,method=0):
 n=struct.unpack_from('<I',data,12)[0]
 g=json.loads(data[20:20+n])
 src=data[28+n:]
 replacements={}
 for t in g['textures']:
  im=g['images'][t['source']]
  if im['mimeType']!='image/png': continue
  i=im['bufferView']
  v=g['bufferViews'][i]
  start=v.get('byteOffset',0)
  image=Image.open(io.BytesIO(src[start:start+v['byteLength']]))
  buf=io.BytesIO()
  image.save(buf,'WEBP',quality=90,method=method,lossless=True)
  replacements[i]=buf.getvalue()
  assert np.array_equal(np.asarray(image),np.asarray(Image.open(buf)))
  im['mimeType']='image/webp'
  t.setdefault('extensions',{})['EXT_texture_webp']={'source':t.pop('source')}
 assert len(replacements)==3
 for key in ('extensionsUsed','extensionsRequired'):
  g.setdefault(key,[]).append('EXT_texture_webp')
 binary=bytearray()
 for i,v in enumerate(g['bufferViews']):
  start=v.get('byteOffset',0)
  chunk=replacements.get(i,src[start:start+v['byteLength']])
  v.update(byteOffset=len(binary),byteLength=len(chunk))
  binary.extend(chunk)
  binary.extend(bytes(-len(binary)%4))
 g['buffers'][0]['byteLength']=len(binary)
 head=json.dumps(g,separators=(',',':')).encode()
 head+=b' '*(-len(head)%4)
 return struct.pack('<4sIII4s',b'glTF',2,28+len(head)+len(binary),len(head),b'JSON')+head+struct.pack('<I4s',len(binary),b'BIN\0')+binary
