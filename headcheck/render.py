import bpy,sys,math,json,time
from pathlib import Path
from mathutils import Vector
root=Path.cwd()
out=root/'views'
out.mkdir(exist_ok=True)
sources=sys.argv[sys.argv.index('--')+1:]
for src,labels in zip(sources,[['Start','Mid','Final'],['Shared']]):
 bpy.ops.wm.open_mainfile(filepath=str(Path(src).resolve()),load_ui=False,use_scripts=False)
 s=bpy.context.scene
 s.frame_set(146)
 for o in s.objects:
  if o.type=='ARMATURE':o.data.pose_position='REST'
  if o.type=='MESH':
   o.animation_data_clear()
   o.hide_viewport=o.hide_render=False
   o.hide_set(False)
  if o.type in ['LIGHT','CAMERA']:o.hide_render=True
 bpy.context.view_layer.update()
 s.render.engine='CYCLES'
 s.cycles.device='CPU'
 s.cycles.samples=8
 s.cycles.use_denoising=False
 s.cycles.use_adaptive_sampling=False
 s.render.use_persistent_data=True
 s.cycles.max_bounces=1
 s.cycles.diffuse_bounces=0
 s.cycles.glossy_bounces=0
 s.render.image_settings.file_format='PNG'
 s.render.image_settings.color_mode='RGBA'
 s.render.film_transparent=True
 s.render.resolution_percentage=100
 s.render.resolution_x=s.render.resolution_y=480
 s.render.use_compositing=False
 s.render.use_sequencer=False
 s.view_settings.view_transform='AgX'
 s.view_settings.look='None'
 s.view_settings.exposure=0
 s.world=bpy.data.worlds.new('Neutral')
 s.world.color=(.15,.15,.15)
 mat=bpy.data.materials.new('Clay')
 mat.use_nodes=True
 surface=mat.node_tree.nodes.get('Principled BSDF')
 surface.inputs['Base Color'].default_value=(.47,.45,.43,1)
 surface.inputs['Roughness'].default_value=.82
 bpy.context.view_layer.material_override=mat
 camera=bpy.data.cameras.new('Matched profiles')
 camera.type='ORTHO'
 cam=bpy.data.objects.new('Profile',camera)
 s.collection.objects.link(cam)
 s.camera=cam
 lights=[]
 for i in range(2):
  data=bpy.data.lights.new('Area'+str(i),'AREA')
  data.shape='DISK'
  light=bpy.data.objects.new('Area'+str(i),data)
  s.collection.objects.link(light)
  lights.append(light)
 for label in labels:
  names=[label+' | Tripo 1'] if label!='Shared' else ['Shared | Tripo portrait','Mid | Tripo 1']
  for o in s.objects:
   if o.type=='MESH':o.hide_render=o.name not in names
  for mode,locations in [('clay',[(.45,-.7,2.2,18,.75),(-.55,-.3,1.62,9,.72)]),('rake',[(-.75,-.16,1.8,26,.28),(.5,.22,1.65,10,.4)])]:
   for light,(x,y,z,energy,size) in zip(lights,locations):
    light.location=(x,y,z)
    light.rotation_euler=(Vector((0,0,1.49))-light.location).to_track_quat('-Z','Y').to_euler()
    light.data.energy=energy
    light.data.size=size
   for kind,scale,z,angles in [('face',.30,1.555,[0,-45,45,-90,90]),('shoulders',.54,1.49,[0,-90,90,180])]:
    camera.ortho_scale=scale
    for yaw in angles:
     a=math.radians(yaw)
     target=Vector((-.008,0,z))
     cam.location=target+Vector((3*math.sin(a),-3*math.cos(a),0))
     cam.rotation_euler=(target-cam.location).to_track_quat('-Z','Y').to_euler()
     s.render.filepath=str(out/f'{label}-{mode}-{kind}-{yaw}.png')
     bpy.ops.render.render(write_still=True)
     print('CAPTURE',label,mode,kind,yaw,flush=True)
