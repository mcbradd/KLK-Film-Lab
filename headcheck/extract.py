import bpy,sys,json,numpy as np
from pathlib import Path
for name in sys.argv[sys.argv.index('--')+1:]:
 bpy.ops.wm.open_mainfile(filepath=str(Path(name).resolve()),load_ui=False,use_scripts=False)
 for a in bpy.data.objects:
  if a.type=='ARMATURE':a.data.pose_position='REST'
 for o in bpy.data.objects:
  if o.type=='MESH':
   o.animation_data_clear()
   o.hide_viewport=o.hide_render=False
   o.hide_set(False)
 bpy.context.scene.frame_set(1)
 bpy.context.view_layer.update()
 output={}
 for o in bpy.data.objects:
  if o.type!='MESH' or not o.name.endswith(('Tripo 1','Tripo portrait')):continue
  p=np.array([tuple(o.matrix_world@v.co) for v in o.data.vertices])*1000
  o.data.calc_loop_triangles()
  t=np.array([tuple(f.vertices) for f in o.data.loop_triangles])
  output[o.name]=(p,t)
  print(Path(name).name,o.name,p.shape,p.min(0),p.max(0))
  np.savez(Path(name).stem+'-'+o.name.split(' | ')[0]+'.npz',p=p,t=t)
