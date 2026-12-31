"""Normalize the portrait color input after Blender's glTF material export."""
import json,struct,hashlib
from pathlib import Path
def correct(file):
    file=Path(file)
    data=file.read_bytes()
    assert data[:4]==b'glTF'
    offset=20+struct.unpack_from('<I',data,12)[0]
    record=json.loads(data[20:offset])
    main=next(m for m in record['meshes'] if m['name']=='Shared | Tripo portrait')
    p=main['primitives'][0]
    mat=record['materials'][p['material']]
    assert 'baseColorTexture' in mat['pbrMetallicRoughness'] and 'normalTexture' in mat
    attrs=p['attributes']
    def white(k):
        a=record['accessors'][attrs[k]]
        v=record['bufferViews'][a['bufferView']]
        assert a['normalized'] and a['type']=='VEC4' and a['componentType'] in [5121,5123] and 'byteStride' not in v
        start=offset+8+v.get('byteOffset',0)+a.get('byteOffset',0)
        pixels=data[start:start+a['count']*(4 if a['componentType']==5121 else 8)]
        return all(x==255 for x in pixels)
    if 'COLOR_1' in attrs:
        assert white('COLOR_0') and not white('COLOR_1'), 'Only remove a proven all-white placeholder.'
        attrs['COLOR_0']=attrs.pop('COLOR_1')
        raw=json.dumps(record,separators=(',',':')).encode()
        raw+=b' '*(-len(raw)%4)
        file.write_bytes(struct.pack('<4sIII4s',b'glTF',2,20+len(raw)+len(data)-offset,len(raw),b'JSON')+raw+data[offset:])
    else:assert not white('COLOR_0')
    print('Verified tinted portrait',file.name)
