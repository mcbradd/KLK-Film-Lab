import sys,json
from pathlib import Path
import bpy
import numpy as np
work=Path(sys.argv[-1])
results={}
for name in ['Start','Mid','Final','Wings','Blade']:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.render.fps=24
    before=set(scene.objects)
    bpy.ops.import_scene.gltf(filepath=str(work/('Senketsu-09-'+name+'.glb')),import_pack_images=True)
    meshes=[o for o in scene.objects if o.type=='MESH' and o not in before]
    arms=[o for o in scene.objects if o.type=='ARMATURE']
    helpers={b.custom_shape for arm in arms for b in arm.pose.bones if b.custom_shape}
    meshes=[o for o in meshes if o not in helpers]
    samples=[]
    for frame in [1,15,169,298,361]:
        scene.frame_set(frame)
        points=[]
        for arm in arms:
            points.extend(arm.matrix_world@b.head for b in arm.pose.bones)
        if not arms:
            points.extend(o.matrix_world.translation for o in meshes)
        samples.append(np.array(points))
    result=dict(meshes=len(meshes),bones=sum(len(a.pose.bones) for a in arms),
                actions=len(bpy.data.actions),images=sum(i.source=='FILE' for i in bpy.data.images),
                peakMotionMM=float(max(np.linalg.norm(v-samples[0],axis=1).max() for v in samples)*1000))
    if arms:
        assert len(arms)==1 and all(o.find_armature()==arms[0] for o in meshes)
        if name!='Start':
            assert all(np.max(np.abs(v-r))<1e-6 for v,r in zip(samples,reference))
        reference=samples
    results[name]=result
    print(name,result,flush=True)
(work/'blender.json').write_text(json.dumps(dict(version=bpy.app.version_string,results=results),indent=2))
