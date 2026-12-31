"""Run Blender 5.2 --factory-startup -b Senketsu-09.blend --python-exit-code 1 -P edit.py."""
import bpy,hashlib,json,sys,numpy as np
from pathlib import Path
from mathutils import Vector
root=Path(__file__).resolve().parent
source=Path(bpy.data.filepath)
sha=lambda path:hashlib.sha256(path.read_bytes()).hexdigest()
digest=sha(source)
assert digest=='7dbff29e62b56fee556ac509433f756eccdecca2b1842e49e65c7c22021bd84f'
dest=root/'Trial.blend'
assert not dest.exists()
looks={'Start':15,'Mid':156,'Final':343}
portrait='Shared | Tripo portrait'
vertex=3428
def mesh_coords(obj):
 a=np.empty(len(obj.data.vertices)*3,dtype='f')
 obj.data.vertices.foreach_get('co',a)
 return a.reshape(-1,3)
def coords(obj):
 m=np.asarray(obj.matrix_world)
 return mesh_coords(obj)@m[:3,:3].T+m[:3,3]
def snapshot():
 scene=bpy.context.scene
 head=scene.objects[portrait]
 meshes={o.name:o for o in scene.objects if o.type=='MESH'}
 assert sum(o.data==head.data for o in meshes.values())==1
 assert head.find_armature()==scene.objects['Performer']
 base={n:mesh_coords(o) for n,o in meshes.items()}
 poses={}
 for look,frame in looks.items():
  scene.frame_set(frame+1)
  graph=bpy.context.evaluated_depsgraph_get()
  active=[o.name for o in meshes.values() if not o.hide_render and o.name.endswith('| Tripo 1')]
  assert active==[look+' | Tripo 1']
  assert not head.hide_render
  arm=scene.objects['Performer']
  b=np.stack([np.asarray(arm.matrix_world@bone.matrix) for bone in arm.pose.bones])
  poses[look]=dict(bones=b,mesh={k:coords(o.evaluated_get(graph)) for k,o in meshes.items() if not o.hide_render})
 scene.frame_set(1)
 return base,poses
def compare(before,after,expected):
 a,b=before;new,poses=after
 assert a.keys()==new.keys()
 changed={name:np.flatnonzero(np.any(a[name]!=new[name],axis=1)).tolist() for name in a if not np.array_equal(a[name],new[name])}
 assert changed==({portrait:[vertex]} if expected else {})
 metrics=[]
 for look,frame in looks.items():
  assert b[look]['mesh'].keys()==poses[look]['mesh'].keys()
  assert np.array_equal(b[look]['bones'],poses[look]['bones'])
  delta={name:np.linalg.norm(v-poses[look]['mesh'][name],axis=1)*1000 for name,v in b[look]['mesh'].items()}
  changed={k:np.flatnonzero(v>1e-6).tolist() for k,v in delta.items() if np.max(v)>1e-6}
  print(look,[(k,len(v),float(delta[k].max())) for k,v in changed.items()])
  assert changed==({portrait:[vertex]} if expected else {})
  metrics.append(dict(look=look,frame=frame,tipMM=float(delta[portrait][vertex]),otherMM=float(max(np.max(np.delete(v,vertex) if k==portrait else v) for k,v in delta.items()))))
 return metrics
initial=snapshot()
head=bpy.context.scene.objects[portrait]
assert len(head.data.vertices)==11235
old=head.data.vertices[vertex].co.copy()
assert sum(np.linalg.norm(np.array(v.co)-np.array(old))<1e-6 for v in head.data.vertices)==1
assert head.vertex_groups[head.data.vertices[vertex].groups[0].group].name=='mixamorig:Head'
delta=head.matrix_world.to_3x3().inverted()@Vector((0,0,.00025))
head.data.vertices[vertex].co=old+delta
head.data.update()
bpy.context.view_layer.update()
edited=snapshot()
compare(initial,edited,True)
bpy.ops.wm.save_as_mainfile(filepath=str(dest),copy=True)
bpy.ops.wm.open_mainfile(filepath=str(dest))
reopened=snapshot()
compare(edited,reopened,False)
result=compare(initial,reopened,True)
head=bpy.context.scene.objects[portrait]
head.data.vertices[vertex].co=old
head.data.update()
bpy.context.view_layer.update()
compare(initial,snapshot(),False)
assert sha(source)==digest
out=dict(sourceSha256=digest,trialSha256=sha(dest),version=bpy.app.version_string,vertex=vertex,sharedInstances=1,
  meshCount=len(initial[0]),rigJoints=128,reverted=True,poses=result)
(root/'edit.json').write_text(json.dumps(out,indent=2))
print(out)
