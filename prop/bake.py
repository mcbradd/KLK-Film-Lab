"""Add motion to an existing 09 prop download. Output uses the actor time base."""
import sys,json,struct,hashlib
from pathlib import Path
src,out=map(Path,sys.argv[1:3])
raw=src.read_bytes()
assert hashlib.sha256(raw).hexdigest()=='673e718ef48d631ffb26122d8d14ab09af8a758308ccd73f3aaf948e71e893ac'
poses=json.loads((out/'poses.json').read_bytes())
assert len(poses)==4353 and poses[960][0]==15 and poses[-1][-1]==0
end=20+int.from_bytes(raw[12:16],'little')
for step in (1,4,8,'adaptive'):
    doc=json.loads(raw[20:end])
    buf=bytearray(raw[end+8:])
    nodes=doc['nodes']
    moving=len(nodes)
    nodes.append(dict(name='BladeCarrier',children=doc['scenes'][0]['nodes']))
    gate=len(nodes)
    nodes.append(dict(name='VisibilityGate',children=[moving]))
    doc['scenes'][0]['nodes']=[gate]
    def accessor(rows,kind):
        floats=[x for row in rows for x in row]
        data=struct.pack('<%df'%len(floats),*floats)
        doc['bufferViews'].append(dict(buffer=0,byteOffset=len(buf),byteLength=len(data)))
        buf.extend(data)
        a=dict(bufferView=len(doc['bufferViews'])-1,type=kind,componentType=5126,count=len(rows))
        if kind=='SCALAR':
            a.update(min=[min(floats)],max=[max(floats)])
        doc['accessors'].append(a)
        return len(doc['accessors'])-1
    sample=poses[::64//step] if step!='adaptive' else poses[::8]
    times=accessor([[(r[0]+1)/24] for r in sample],'SCALAR')
    samplers,channels=[],[]
    def channel(node,path,values,kind,t=times,interp='LINEAR'):
        channels.append(dict(sampler=len(samplers),target=dict(node=node,path=path)))
        samplers.append(dict(input=t,output=accessor(values,kind),interpolation=interp))
    if step=='adaptive':
        # Keep only translation keys needed to fit even samples within 0.04 mm.
        def split(i,j):
            if j-i<=2:return [poses[i]]
            m=(i+j)//2
            err=sum((poses[m][k]-.5*(poses[i][k]+poses[j][k]))**2 for k in (1,2,3))
            if err<.00004**2:return [poses[i]]
            return split(i,m)+split(m,j)
        points=[r for i in range(0,len(poses)-1,8) for r in split(i,i+8)]+[poses[-1]]
        channel(moving,'translation',[r[1:4] for r in points],'VEC3',accessor([[(r[0]+1)/24] for r in points],'SCALAR'))
    else:
        channel(moving,'translation',[r[1:4] for r in sample],'VEC3')
    channel(moving,'rotation',[r[4:8] for r in sample],'VEC4')
    channel(moving,'scale',[[r[8] if r[0]<68 else poses[-2][8]]*3 for r in sample],'VEC3')
    visibility=accessor([[1/24],[69/24],[361/24]],'SCALAR')
    channel(gate,'scale',[[1]*3,[0]*3,[0]*3],'VEC3',visibility,'STEP')
    doc['animations']=[dict(name='Blade | actor time',channels=channels,samplers=samplers,
        extras=dict(fps=24,frameOffset=1,opacitySmoothstepFrames=[64.5,68]))]
    doc['buffers'][0]['byteLength']=len(buf)
    meta=json.dumps(doc,separators=(',',':')).encode()
    meta+=b' '*(-len(meta)%4)
    with (out/f'Blade-09-x{step}.glb').open('xb') as fp:
        fp.write(struct.pack('<4sIII4s',b'glTF',2,28+len(meta)+len(buf),len(meta),b'JSON'))
        fp.write(meta+struct.pack('<I4s',len(buf),b'BIN\0')+buf)
