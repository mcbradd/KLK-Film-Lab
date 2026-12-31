"""Run from DCC with the download folder after the independent Blender imports."""
import hashlib,io,json,sys,base64,re,struct
from pathlib import Path
import numpy as np
from PIL import Image

work=Path(sys.argv[1])
data=json.loads((work/'downloads.json').read_bytes())
blender=json.loads((work/'blender.json').read_bytes())
viewer=Path('Senketsu-09.html').read_bytes()
sha=lambda blob:hashlib.sha256(blob).hexdigest()
assert sha(viewer)==data['build'] and not data['errors']
def embedded(resource):
    return base64.b64decode(re.search(b'data-resource="'+resource.encode()+b'">([^<]+)',viewer)[1])
def inspect(blob,name):
    length=struct.unpack_from('<I',blob,12)[0]
    assert struct.unpack_from('<4sII',blob)==(b'glTF',2,len(blob))
    doc=json.loads(blob[20:20+length])
    binary=memoryview(blob)[28+length:]
    assert doc['buffers']==[{'byteLength':len(binary)}]
    assert struct.unpack_from('<I4s',blob,20+length)==(len(binary),b'BIN\0')
    used={key:set() for key in ['nodes','meshes','materials','textures','images','samplers','skins','accessors','bufferViews']}
    def take(key,index):
        assert 0<=index<len(doc[key])
        used[key].add(index)
        return doc[key][index]
    def view(i):
        v=take('bufferViews',i)
        assert v['buffer']==0 and not v.get('byteStride')
        offset=v.get('byteOffset',0)
        assert offset%4==0 and offset+v['byteLength']<=len(binary)
        return binary[offset:offset+v['byteLength']]
    def array(i):
        a=take('accessors',i)
        width={'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16,'SCALAR':1}[a['type']]
        dtype={5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']]
        values=np.frombuffer(view(a['bufferView']),dtype,offset=a.get('byteOffset',0),count=width*a['count'])
        assert np.isfinite(values).all()
        return values.reshape(-1,width)
    def visit(i):
        n=take('nodes',i)
        for c in n.get('children',[]):visit(c)
    for node in doc['scenes'][doc['scene']]['nodes']:visit(node)
    nodes=doc['nodes']
    meshes={}
    triangles=vertices=imagesBytes=0
    maxWeightError=0
    skin=None
    for i in sorted(used['nodes']):
        node=nodes[i]
        if 'mesh' not in node:continue
        mesh=take('meshes',node['mesh'])
        assert mesh['name'] not in meshes
        if name in ['Start','Mid','Final']:
            assert node['name'].split(' | ')[0] in [name,'Shared']
        if 'skin' in node:
            skin=take('skins',node['skin'])
        parts=[]
        for p in mesh['primitives']:
            attrs={key:array(idx) for key,idx in p['attributes'].items()}
            count=len(attrs['POSITION'])
            assert all(len(a)==count for a in attrs.values())
            indices=array(p['indices'])
            assert indices.max()<count and len(indices)%3==0
            vertices+=count
            triangles+=len(indices)//3
            if skin:
                assert attrs['JOINTS_0'].max()<len(skin['joints'])
                weights=attrs['WEIGHTS_0']
                assert weights.min()>=0
                maxWeightError=max(maxWeightError,float(abs(weights.sum(axis=1)-1).max()))
            mat=take('materials',p['material'])
            textures=[]
            for obj in [mat,mat.get('pbrMetallicRoughness',{})]:
                for key,value in obj.items():
                    if not key.endswith('Texture'):continue
                    assert 'TEXCOORD_'+str(value.get('texCoord',0)) in attrs
                    tex=take('textures',value['index'])
                    if 'sampler' in tex:take('samplers',tex['sampler'])
                    image=take('images',tex['source'])
                    textures.append((key,sha(view(image['bufferView']))))
            parts.append((sha(indices),{key:sha(v) for key,v in attrs.items()},textures))
        meshes[mesh['name']]=parts
    sizes=[]
    for image in doc.get('images',[]):
        content=view(image['bufferView'])
        imagesBytes+=len(content)
        with Image.open(io.BytesIO(content)) as im:
            im.load()
            assert Image.MIME[im.format]==image['mimeType']
            sizes.append(list(im.size))
    joints=[]
    if skin:
        assert set(skin['joints'])<=used['nodes']
        binds=array(skin['inverseBindMatrices'])
        assert len(binds)==len(skin['joints'])
        assert np.all(abs(np.linalg.det(binds.reshape(-1,4,4)))>1e-9)
        joints=[nodes[i]['name'] for i in skin['joints']]
        assert len(joints)==len(set(joints))==128 and maxWeightError<1e-5
    tracks={}
    denseTracks=0
    first=last=None
    clips=doc.get('animations',[])
    for clip in clips:
        for channel in clip['channels']:
            target=channel['target']
            assert target['node'] in used['nodes']
            key=(nodes[target['node']]['name'],target['path'])
            assert key not in tracks
            sampler=clip['samplers'][channel['sampler']]
            times=array(sampler['input']).ravel()
            values=array(sampler['output'])
            assert len(times)==len(values) and len(times) in (2,361) and np.all(np.diff(times)>0)
            start=1 if skin else 0
            schedule=np.arange(361) if len(times)==361 else np.array([0,360])
            assert np.max(abs(times-(schedule+start)/24))<1e-6
            denseTracks+=int(len(times)==361)
            first,last=float(times[0]),float(times[-1])
            tracks[key]=(sha(times),sha(values),sampler.get('interpolation','LINEAR'))
    unused={key:len(doc.get(key,[]))-len(indices) for key,indices in used.items()}
    if any(unused.values()):print(name,unused,[a for i,a in enumerate(doc['accessors']) if i not in used['accessors']])
    metrics=dict(meshes=len(meshes),triangles=triangles,vertices=vertices,
        textures=len(used['textures']),images=len(sizes),imageBytes=imagesBytes,imageSizes=sizes,
        bones=len(joints),clips=len(clips),tracks=len(tracks),denseTracks=denseTracks,firstSeconds=first,lastSeconds=last,
        maxWeightError=maxWeightError,unused=sum(unused.values()))
    return metrics,meshes,tracks,(joints,sha(binds)) if skin else None

lead,original,animation,bind=inspect(embedded('film'),'Lead')
for name,file in data['files'].items():
    blob=(work/('Senketsu-09-'+name+'.glb')).read_bytes()
    assert sha(blob)==file['sha'] and len(blob)==file['bytes']
    metrics,meshes,tracks,skin=inspect(blob,name)
    if name in ['Wings','Blade']:
        assert blob==embedded(name.lower())
    else:
        expected={k:v for k,v in original.items() if k.split(' | ')[0] in [name,'Shared']}
        assert meshes==expected and tracks==animation and skin==bind
    imported=blender['results'][name]
    for key in ['meshes','bones','images']:assert metrics[key]==imported[key]
    assert metrics['clips']==imported['actions']
    file.update(metrics,peakMotionMM=imported['peakMotionMM'])
    print(name,metrics)
data.update(leadBytes=len(embedded('film')),blender=blender['version'],lead=lead)
Path(__file__).with_name('result.json').write_text(json.dumps(data,indent=2)+'\n')
