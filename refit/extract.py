"""From DCC run Blender 5.2 in background with Senketsu-08.blend, --python FilmLab/refit/extract.py -- G:/KLK-FilmLab/refit."""
import bpy, json, hashlib, math, sys
from pathlib import Path
from mathutils import Matrix, Vector
import numpy as np
root=Path.cwd()
work=Path(sys.argv[-1])
file,=list((root/'.dcc/lab-tripo').glob('*.glb'))
studio=json.loads((root/'FilmLab/studio/input.mjs').read_text().split('export default ')[1])['Studio']
assert hashlib.sha256(file.read_bytes()).hexdigest()==studio['sha']
master=Path(bpy.data.filepath)
report=json.loads((root/'.dcc/movie/r08/tripo/Lead.report.json').read_bytes())
assert hashlib.sha256(master.read_bytes()).hexdigest()==report['sourceHash']
scene=bpy.context.scene
ref=scene.objects['Performer']
bpy.ops.import_scene.gltf(filepath=str(file),import_pack_images=True)
source,=[o for o in scene.objects if o.type=='ARMATURE' and o!=ref]
def collect(arm):
    entries=[b for b in arm.data.bones if b.name.startswith('mixamorig:')]
    bones={b.name.split(':')[1]:b for b in entries}
    assert len(entries)==len(bones)==65
    return bones
a,b=collect(ref),collect(source)
assert set(a)==set(b)==set(studio['points'])
for name in a:
    assert (a[name].parent and a[name].parent.name)==(b[name].parent and b[name].parent.name)
assert all((source.matrix_world@bone.head_local-Vector((x,-z,y))).length<1e-6
           for name,bone in b.items() for x,y,z in [studio['points'][name]])
def rest(arm,rig):
    return {name:arm.matrix_world@bone.head_local for name,bone in rig.items()}
target,raw=rest(ref,a),rest(source,b)
def span(p):
    return (p['Head']-p['Hips']).length
def heading(p):
    direction=p['LeftArm']-p['RightArm']
    return math.atan2(direction.y,direction.x)
yaw=heading(target)-heading(raw)
align=Matrix.Rotation(yaw,3,'Z')
scale=span(target)/span(raw)
def basis(arm,bone):
    return (arm.matrix_world@bone.matrix_local).to_quaternion().to_matrix()
maps={k:(align@basis(source,b[k])).transposed()@basis(ref,a[k]) for k in a}
def pose(arm,rig):
    return {k:arm.matrix_world@arm.pose.bones[bone.name].head for k,bone in rig.items()}
def palm(points):
    return sum((points['RightHand'+finger+i] for finger in ('Middle','Ring') for i in ('1','4')),Vector())/4
def metrics(p,goal):

    out={}
    for side in ('Left','Right'):
        upper,lower,hand=[side+n for n in ('Arm','ForeArm','Hand')]
        v=p[lower]-p[upper]
        u=goal[lower]-goal[upper]
        def elevation(vec):
            return math.degrees(math.acos(max(-1,min(1,-vec.z/vec.length))))
        out[side]=dict(elevation=abs(elevation(v)-elevation(u)),
            shoulder=(p[upper]-goal[upper]).length*1000,
            elbow=(p[lower]-goal[lower]).length*1000,
            wrist=(p[hand]-goal[hand]).length*1000,
            tip=(p[side+'HandMiddle4']-goal[side+'HandMiddle4']).length*1000,
            reachDeficit=max(0,(goal[hand]-p[upper]).length-v.length-(p[hand]-p[lower]).length)*1000)
    out['palm']=(palm(p)-palm(goal)).length*1000
    return out
def fit(goal,actual,contact=False):
    # Solve each two-link arm in the target world frame with the authored bend plane.
    def point(name):
        return goal['Hips']+scale*(align@(actual[name]-actual['Hips']))
    def rotate(name,delta):
        bone=source.pose.bones[b[name].name]
        desired=align.transposed()@delta.to_matrix()@align@bone.matrix.to_quaternion().to_matrix()
        matrix=bone.matrix.copy()
        matrix=desired.to_4x4()
        matrix.translation=bone.head
        bone.matrix=matrix
        bpy.context.view_layer.update()
    for side in ('Left','Right'):
        upper,lower,hand=[side+n for n in ('Arm','ForeArm','Hand')]
        start,mid,end=map(point,(upper,lower,hand))
        l1,l2=(mid-start).length,(end-mid).length
        wanted=goal[hand]
        if contact and side=='Right':
            wanted=end+palm(goal)-palm({k:point(k) for k in actual})
        axis=(wanted-start).normalized()
        d=min(l1+l2,max(abs(l1-l2),(wanted-start).length))
        pole=goal[lower]-start
        pole=(pole-axis*axis.dot(pole)).normalized()
        x=(d*d+l1*l1-l2*l2)/(2*d)
        elbow=start+axis*x+pole*math.sqrt(max(0,l1*l1-x*x))
        wrist=start+axis*d
        original=source.pose.bones[b[hand].name].matrix.to_quaternion()
        rotate(upper,(mid-start).rotation_difference(elbow-start))
        current=pose(source,b)
        rotate(lower,(align@(current[hand]-current[lower])).rotation_difference(wrist-elbow))
        present=source.pose.bones[b[hand].name].matrix.to_quaternion()
        rotate(hand,(align@original.to_matrix()@present.to_matrix().transposed()@align.transposed()).to_quaternion())
    actual=pose(source,b)
    return {k:point(k) for k in actual}

frames=[0,5,15,16,24,65,68,101,126,155,169,177,239,298,305,350,360]
rows=[]
for frame in frames:
    scene.frame_set(frame+1)
    goal=pose(ref,a)
    row={'frame':frame}
    for mode in ('naive','aligned'):
        for name in a:
            rot=ref.pose.bones[a[name].name].matrix_basis.to_quaternion().to_matrix()
            if mode=='aligned':
                rot=maps[name]@rot@maps[name].transposed()
            source.pose.bones[b[name].name].matrix_basis=rot.to_4x4()
        bpy.context.view_layer.update()
        actual=pose(source,b)
        p={k:goal['Hips']+scale*(align@(v-actual['Hips'])) for k,v in actual.items()}
        row[mode]=metrics(p,goal)
        if mode=='aligned':
            for name in a:
                r=ref.pose.bones[a[name].name].matrix.to_quaternion().to_matrix()
                q=source.pose.bones[b[name].name].matrix.to_quaternion().to_matrix()
                assert np.max(abs(np.array(align@q@maps[name])-np.array(r)))<1e-5
    solved=fit(goal,actual)
    row['fitted']=metrics(solved,goal)
    for side in ('Left','Right'):
        assert abs(row['fitted'][side]['wrist']-row['aligned'][side]['reachDeficit'])<.01
        for x,y in [('Arm','ForeArm'),('ForeArm','Hand')]:
            assert abs((solved[side+x]-solved[side+y]).length-(p[side+x]-p[side+y]).length)<1e-6
    grip=fit(goal,pose(source,b),True)
    row['contact']=metrics(grip,goal)
    for side in ('Left','Right'):
        for x,y in [('Arm','ForeArm'),('ForeArm','Hand')]:
            assert abs((grip[side+x]-grip[side+y]).length-(p[side+x]-p[side+y]).length)<1e-6
    rows.append(row)
out=dict(sourceHash=studio["sha"],masterHash=report["sourceHash"],bones=65,scale=scale,yawDegrees=math.degrees(yaw),sourceSpanMM=span(raw)*1000,targetSpanMM=span(target)*1000,rows=rows)
(work/'result.json').write_text(json.dumps(out,indent=2))
