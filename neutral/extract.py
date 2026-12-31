"""blender -b --factory-startup --python-exit-code 1 --python neutral/extract.py -- ARMOR_GLB UNIFORM_GLB LEAD_GLB SCRATCH"""
import bpy,math,hashlib,json,sys,struct
from pathlib import Path
from mathutils import Matrix,Vector
from mathutils.kdtree import KDTree
armor,uniform,lead,work=map(lambda s:Path(s).resolve(),sys.argv[sys.argv.index('--')+1:])
work.mkdir(exist_ok=True,parents=True)
def inspect(path):
    blob=path.read_bytes()
    d=json.loads(blob[20:20+struct.unpack_from('<I',blob,12)[0]])
    s=d['skins'][0]
    names=[d['nodes'][i]['name'] for i in s['joints']]
    assert len(names)==len(set(names))
    return hashlib.sha256(blob).hexdigest(),set(names)
ha,na=inspect(armor)
hu,nu=inspect(uniform)
hl,nl=inspect(lead)
assert ha=='96d9356e8407fa9738dbe20d17adf82a1cc408daf37d59e7cb96a3b51e1f8226'
assert hu=='a1a6896bd610f7c606e1775f4ee8fffc953dd7b30d75f0f0fd556a4641c664da'
assert hl=='662b8fde07732f973ac4c61738236b0b315d3538bb939140f19531ae0f58b0d7'
assert len(na)==65 and na<=nl and nu-na==nu-nl=={'neutral_bone'}
def objects():
    return tuple(next(o for o in bpy.context.scene.objects if o.type==kind) for kind in ['MESH','ARMATURE'])
def load(p):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(p),import_pack_images=True)
    return objects()
def weights(m,i):
    return {m.vertex_groups[g.group].name:g.weight for g in m.data.vertices[i].groups if g.weight>0}
def missing(m):
    return [v.index for v in m.data.vertices if set(weights(m,v.index))-nl]
m,a=load(armor)
assert not missing(m)
m,a=load(uniform)
bad=missing(m)
assert len(bad)==8 and all(weights(m,i)=={'neutral_bone':1.0} for i in bad)
good=[v.index for v in m.data.vertices if v.index not in bad]
tree=KDTree(len(good))
for i in good:tree.insert(m.data.vertices[i].co,i)
tree.balance()
def donor(i):
    v=m.data.vertices[i].co
    dist=tree.find(v)[2]
    return min(tree.find_range(v,dist+1e-7),key=lambda r:(r[2],r[1]))[1:]
links={i:donor(i) for i in bad}
seams=[(i,j) for i,(j,d) in links.items() if d<1e-6]
edges=[list(e.vertices) for e in m.data.edges if any(i in bad for i in e.vertices)]
def evaluated():
    bpy.context.view_layer.update()
    obj=m.evaluated_get(bpy.context.evaluated_depsgraph_get())
    return [obj.matrix_world@v.co for v in obj.data.vertices]
rest=evaluated()
def length(points,i,j):return (points[i]-points[j]).length
cases=[(0,0,0),(100,0,0),(0,35,10),(0,-35,-10),(100,65,15),(-100,-65,-15),(0,0,30)]
reference=[]
def probe(label):
    out=[]
    for k,(travel,yaw,pitch) in enumerate(cases):
        def bone(n):return a.pose.bones['mixamorig:'+n]
        bone('Hips').matrix_basis=Matrix.Translation((travel/1000,0,0))
        bone('Head').matrix_basis=Matrix.Rotation(math.radians(yaw),4,'Y')@Matrix.Rotation(math.radians(pitch),4,'X')
        points=evaluated()
        if label=='original':reference.append(points)
        out.append(dict(seamMM=max(length(points,*e) for e in seams)*1000,
           edgeChangeMM=max(abs(length(points,*e)-length(rest,*e)) for e in edges)*1000,
           unaffectedMM=max((points[i]-reference[k][i]).length for i in good)*1000))
    for n in ('Head','Hips'):bone(n).matrix_basis=Matrix.Identity(4)
    bpy.context.view_layer.update()
    return out
original=probe('original')
def bind(mode):
    for i,(j,_) in links.items():
        for n in weights(m,i):m.vertex_groups[n].remove([i])
        for n,w in (weights(m,j) if mode=='nearest' else {'mixamorig:Head':1.0}).items():
            m.vertex_groups[n].add([i],w,'REPLACE')
    assert not missing(m)
bind('head')
head=probe('head')
bind('nearest')
assert not a.data.bones['neutral_bone'].children
bpy.context.view_layer.objects.active=a
bpy.ops.object.mode_set(mode='EDIT')
a.data.edit_bones.remove(a.data.edit_bones['neutral_bone'])
bpy.ops.object.mode_set(mode='OBJECT')
m.vertex_groups.remove(m.vertex_groups['neutral_bone'])
nearest=probe('nearest')
dest=work/'uniform-weight-trial.blend'
assert not dest.exists()
bpy.ops.wm.save_as_mainfile(filepath=str(dest))
bpy.ops.wm.open_mainfile(filepath=str(dest))
m,a=objects()
assert not missing(m)
reopened=probe('reopened')
assert nearest==reopened
fixed=[]
for k,(travel,yaw,pitch) in enumerate(cases):
    a.pose.bones['mixamorig:Hips'].matrix_basis=Matrix.Translation((travel/1000,0,0))
    a.pose.bones['mixamorig:Head'].matrix_basis=Matrix.Rotation(math.radians(yaw),4,'Y')@Matrix.Rotation(math.radians(pitch),4,'X')
    fixed.append(evaluated())
for n in ('Head','Hips'):a.pose.bones['mixamorig:'+n].matrix_basis=Matrix.Identity(4)
bpy.context.view_layer.update()
glb=dest.with_suffix('.glb')
assert not glb.exists()
bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',export_animations=False,export_yup=True)
assert inspect(glb)[1]==na
index=KDTree(len(rest))
for i,p in enumerate(fixed[0]):index.insert(p,i)
index.balance()
prior=[weights(m,i) for i in range(len(rest))]
m,a=load(glb)
assert not missing(m)
def weight_diff(x,y):return sum(abs(x.get(n,0)-y.get(n,0)) for n in x.keys()|y.keys())
correspond=[]
for i,v in enumerate(evaluated()):
    w=weights(m,i)
    options=index.find_range(v,1e-6)
    assert options
    error,dist,j=min((weight_diff(w,prior[j]),dist,j) for _,j,dist in options)
    correspond.append((j,error,dist))
roundtrip=dict(vertices=len(correspond),joints=len(a.data.bones),maxWeightError=max(r[1] for r in correspond),maxRestMM=1000*max(r[2] for r in correspond),maxPoseMM=[])
for k,(travel,yaw,pitch) in enumerate(cases):
    a.pose.bones['mixamorig:Hips'].matrix_basis=Matrix.Translation((travel/1000,0,0))
    a.pose.bones['mixamorig:Head'].matrix_basis=Matrix.Rotation(math.radians(yaw),4,'Y')@Matrix.Rotation(math.radians(pitch),4,'X')
    points=evaluated()
    roundtrip['maxPoseMM'].append(max((points[i]-fixed[k][j]).length*1000 for i,(j,_,_) in enumerate(correspond)))
print('ROUNDTRIP',roundtrip)
out=dict(roundtrip=roundtrip,sha=[ha,hu,hl],version=bpy.app.version_string,counts=[len(na),len(nu),len(nl)],vertices=len(rest),affected=len(bad),coincident=len(seams),
         distancesMM=[d*1000 for _,d in links.values()],edges=len(edges),cases=cases,original=original,head=head,nearest=nearest,reopened=reopened)
Path(__file__).with_name('trace.json').write_text(json.dumps(out,indent=2)+'\n')
