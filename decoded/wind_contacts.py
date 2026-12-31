from pathlib import Path
import bpy, json, numpy as np
from mathutils.bvhtree import BVHTree as BVH
root=Path(__file__).resolve().parent
meta=json.loads((root/'wind.json').read_text())
names,counts=zip(*meta['objects'])
scene=bpy.context.scene
polygons=[[tuple(t.vertices) for t in scene.objects[name].data.polygons] for name in names]
def get(filename):
    return np.fromfile(root/filename,dtype='<f4').reshape(-1,sum(counts),3)
def trees(arr):
    return [BVH.FromPolygons(vertices,faces) for vertices,faces in zip(np.split(arr,np.cumsum(counts)[:-1]),polygons)]
def pairs(arr):
    groom,body,portrait=trees(arr)
    return set(groom.overlap(body)),set(groom.overlap(portrait))
from mathutils import Vector
source=[]
for f,_ in meta['samples']:
    scene.frame_set(int(f),subframe=f%1)
    row=[]
    for name in names:
        obj=scene.objects[name].evaluated_get(bpy.context.evaluated_depsgraph_get())
        for vertex in obj.data.vertices:
            x,y,z=obj.matrix_world@vertex.co
            row.append([x,z,-y])
    source.append(np.array(row,dtype='f'))
baseline=get('wind.bin')[1:]
inputsets={'authored':source,'trial':baseline}
for name in ['wind','windpacked4','windpacked8','windpacked16']:
    inputsets[name]=get(name+'.pose')
out={}
for name,arrays in inputsets.items():
    rows=[]
    for i,arr in enumerate(arrays):
        intersections=pairs(arr)
        if name=='trial':reference=out['authored']
        elif name!='authored':reference=out['trial']
        metrics=[]
        for j,group in enumerate(intersections):
            other=set(map(tuple,reference[i]['pairs'][j])) if name!='authored' else group
            metrics.append([len(group),len(group-other),len(other-group)])
        rows.append(dict(frame=meta['samples'][i][0]-1,pairs=[sorted(g) for g in intersections],metrics=metrics))
    out[name]=rows
    print(name,[[sum(row['metrics'][j][k] for row in rows) for k in range(3)] for j in range(2)])
    print([(r['frame'],r['metrics']) for r in rows if any(m[1] or m[2] for m in r['metrics'])][:8])
(root/'wind_contacts.json').write_text(json.dumps(out))
