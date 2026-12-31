from pathlib import Path
import sys,base64,struct,json,re,hashlib
s=Path(sys.argv[1]).read_bytes()
assert hashlib.sha256(s).hexdigest()=='21614ce92d12fd81ad60258d9a6abae2632fe9782b000b40de7455d3afe9328a'
m=re.search(b'data-resource="film">([^<]+)',s)
blob=base64.b64decode(m[1])
n=struct.unpack_from('<I',blob,12)[0]
doc=json.loads(blob[20:20+n])
payload=bytearray(blob[28+n:])
mesh=next(m for m in doc['meshes'] if m['name']=='Shared | Tripo portrait')
a=doc['accessors'][mesh['primitives'][0]['indices']]
v=doc['bufferViews'][a['bufferView']]
assert a['componentType']==5123 and a['count']==46206 and v['byteLength']==92412
end=v['byteOffset']+v['byteLength']
payload[end:end]=struct.pack('<6H',11215,11282,12443,11215,11222,11282)
for view in doc['bufferViews']:
 if view.get('byteOffset',0)>=end:view['byteOffset']+=12
v['byteLength']+=12
a['count']+=6
doc['buffers'][0]['byteLength']=len(payload)
j=json.dumps(doc,separators=(',',':')).encode()
j+=b' '*(-len(j)%4)
body=struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(payload),b'BIN\0')+payload
actor=struct.pack('<4sII',b'glTF',2,len(body)+12)+body
with open('actor.glb','xb') as f:f.write(actor)
s=s[:m.start(1)]+base64.b64encode(actor)+s[m.end(1):]
js=Path(sys.argv[2]).read_text('utf8')
assert hashlib.sha256(js.encode()).hexdigest()=='ae9b9be1f47f7f629963d8384af00d35e55088ec7c7034ac1ebc27593ecca0a4'
js=js.replace("const play=document.querySelector('#play'),seek=document.querySelector('#seek')","for(const play of document.querySelectorAll('#play,#reset')){").replace(" let id=null"," }\n const seek=document.querySelector('#seek')\n let id=null")
s=s.replace(b'</body>',b'<script>'+js.encode()+b'</script></body>')
with open('review.html','xb') as f:f.write(s)
print(hashlib.sha256(s).hexdigest())
