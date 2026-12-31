"""Run Blender 5.2 --factory-startup -b Trial.blend --python-exit-code 1 -P cast.py."""
from pathlib import Path
import bpy,sys,hashlib,json,struct,numpy as np,os
root=Path(__file__).resolve().parent
sys.path.insert(0,str(root))
sys.dont_write_bytecode=True
from complexion import correct
sha=lambda file:hashlib.sha256(file.read_bytes()).hexdigest()
trial=Path(bpy.data.filepath)
edit=json.loads((root/'edit.json').read_text())
assert sha(trial)==edit['trialSha256']
s=bpy.context.scene
arm=s.objects['Performer']
head=s.objects['Shared | Tripo portrait']
target=edit['vertex']
frames=[1,16,34,66,102,157,212,298,299,344,361]
def coords(o):
 obj=o.evaluated_get(bpy.context.evaluated_depsgraph_get())
 a=np.empty(len(obj.data.vertices)*3,dtype='f');obj.data.vertices.foreach_get('co',a)
 m=np.array(obj.matrix_world)
 return a.reshape(-1,3)@m[:3,:3].T+m[:3,3]
def sample(arm,head,idx):
 rows=[]
 for f in frames:
  bpy.context.scene.frame_set(f)
  rows.append(np.array([coords(head)[idx],arm.matrix_world@arm.pose.bones['mixamorig:Head'].head]))
 return np.array(rows)
expected=sample(arm,head,target)
meshes=[o for o in s.objects if o.type=='MESH' and o.name.startswith(('Start |','Mid |','Final |','Shared |'))]
assert len(meshes)==13
for o in meshes:
 if o.animation_data and o.animation_data.action:
  ac=o.animation_data.action
  for layer in ac.layers:
   for strip in layer.strips:
    for bag in strip.channelbags:
     for fc in list(bag.fcurves):
      if fc.data_path in ('hide_viewport','hide_render'):bag.fcurves.remove(fc)
 o.hide_set(False);o.hide_viewport=False;o.hide_render=False;o.hide_select=False
arm.hide_set(False);arm.hide_viewport=False;arm.hide_select=False
s.frame_set(1)
def glb(path):
 b=path.read_bytes()
 n=struct.unpack_from('<I',b,12)[0]
 doc=json.loads(b[20:20+n])
 assert all('uri' not in a for a in doc['images']+doc['buffers'])
 def read(i):
  a=doc['accessors'][i];v=doc['bufferViews'][a['bufferView']]
  assert not v.get('byteStride')
  start=28+n+v.get('byteOffset',0)+a.get('byteOffset',0)
  size={5121:1,5123:2,5125:4,5126:4}[a['componentType']]*{'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]*a['count']
  return b[start:start+size]
 attributes={}
 for mesh in doc['meshes']:
  assert len(mesh['primitives'])==1
  prim=mesh['primitives'][0]
  attributes[mesh['name']]={k:hashlib.sha256(read(i)).hexdigest() for k,i in prim['attributes'].items()}
  attributes[mesh['name']]['indices']=hashlib.sha256(read(prim['indices'])).hexdigest()
 return doc,attributes,read
results=[]
for look in ['Start','Mid','Final']:
 selected=[o for o in meshes if o.name.startswith(('Shared |',look+' |'))]
 assert len(selected)==(11 if look=='Start' else 4)
 bpy.ops.object.select_all(action='DESELECT')
 bpy.context.view_layer.objects.active=arm
 for o in [arm,*selected]:o.select_set(True)
 path=root/(look+'.glb')
 assert not path.exists()
 if not path.exists():
  assert bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',export_apply=False,export_animations=True,export_animation_mode='SCENE',export_frame_range=True,export_force_sampling=True,export_optimize_animation_size=True,use_selection=True)=={'FINISHED'}
  correct(path)
 data,attrs,read=glb(path)
 assert len(data['skins'])==len(data['animations'])==1
 assert len(data['skins'][0]['joints'])==128
 assert all(k.startswith(('Shared |',look+' |')) for k in attrs)
 base=Path(os.environ['CAST_DIRECTORY'])/(look+'.glb')
 before,old,oldread=glb(base)
 assert old.keys()==attrs.keys()
 changed={name:[k for k,v in vals.items() if old[name].get(k)!=v] for name,vals in attrs.items() if old[name]!=vals}
 assert list(changed)==['Shared | Tripo portrait'],changed
 def position(doc,read):
  prim=next(m for m in doc['meshes'] if m['name']=='Shared | Tripo portrait')['primitives'][0]
  return np.frombuffer(read(prim['attributes']['POSITION']),dtype='f').reshape(-1,3)
 raw0=position(before,oldread)
 raw1=position(data,read)
 delta=np.linalg.norm(raw0-raw1,axis=1)*1000
 ids=np.flatnonzero(delta>1e-6)
 assert len(ids)>0
 assert np.allclose(delta[ids],.25,atol=.001)
 assert np.max(np.linalg.norm(raw1[ids]-raw1[ids[0]],axis=1))<1e-6
 def anim_hash(doc,read):
  return [hashlib.sha256(read(s['output'])).hexdigest() for s in doc['animations'][0]['samplers']]
 assert anim_hash(before,oldread)==anim_hash(data,read)
 assert read(data['skins'][0]['inverseBindMatrices'])==oldread(before['skins'][0]['inverseBindMatrices'])
 results.append(dict(look=look,sha256=sha(path),sourceSha256=sha(base),meshCount=len(attrs),joints=128,
     changedAttributes=changed[head.name],splitVertices=len(ids),exportedMM=float(delta.max()),motionUnchanged=True,
     headPosition=raw1[ids[0]].tolist(),headDigest=attrs[head.name]['POSITION']))
 print(look,changed,ids.tolist(),flush=True)
assert len(set(r['headDigest'] for r in results))==1
for r in results:
 bpy.ops.wm.read_factory_settings(use_empty=True)
 path=root/(r['look']+'.glb')
 bpy.ops.import_scene.gltf(filepath=str(path),import_pack_images=True)
 imported=bpy.context.scene
 arm,=[o for o in imported.objects if o.type=='ARMATURE']
 head=imported.objects['Shared | Tripo portrait']
 assert len(arm.data.bones)==128
 imported_meshes=[o for o in imported.objects if o.type=='MESH' and o.find_armature()==arm]
 assert len(imported_meshes)==r['meshCount']
 helpers=[o.name for o in imported.objects if o.type=='MESH' and o not in imported_meshes]
 assert not helpers or helpers==['Icosphere']
 r['importHelpers']=len(helpers)
 ref=np.asarray(r.pop('headPosition'))[[0,2,1]]*[1,-1,1]
 arm.data.pose_position='REST'
 bpy.context.view_layer.update()
 rest=coords(head)
 arm.data.pose_position='POSE'
 bpy.context.view_layer.update()
 idx=int(np.argmin(np.linalg.norm(rest-ref,axis=1)))
 assert np.linalg.norm(rest[idx]-ref)<1e-6
 actual=sample(arm,head,idx)
 error=np.linalg.norm(actual-expected,axis=2)*1000
 r.update(reopened=True,poseChecks=len(frames),maxPoseMM=float(error[:,0].max()),maxJointMM=float(error[:,1].max()))
 print(r['look'],r['maxPoseMM'],r['maxJointMM'],flush=True)
(root/'casts.json').write_text(json.dumps(results,indent=2))
