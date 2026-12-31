"""CPU-only local surface projections. No render, graphics context or asset export."""
from pathlib import Path
import sys,math,json
sys.path.insert(0,str(Path(__file__).resolve().parent))
from adjust import *
views=[(135,0),(150,0),(0,35),(15,35),(30,35),(45,35),(60,35),(75,35),(90,35),(315,35),(330,35),(345,35),(0,65),(15,65)]
frame=33
scene.frame_set(frame+1)
target=geo(head)[tip[0]]
objects2=[head]+[o for o in scene.objects if o.type=='MESH' and not o.hide_render and o!=head]
original=[head.data.vertices[i].co.copy() for i in indices]
def gather(o):
    obj=o.evaluated_get(dg)
    mesh=obj.data
    mesh.calc_loop_triangles()
    verts=geo(o)
    faces=np.array([t.vertices[:] for t in mesh.loop_triangles],dtype=int)
    normals=np.array([n.vector[:] for n in mesh.corner_normals])
    ids=np.array([t.loops[:] for t in mesh.loop_triangles],dtype=int)
    nm=normals@np.linalg.inv(np.asarray(obj.matrix_world)[:3,:3])
    nm/=np.maximum(np.linalg.norm(nm,axis=1,keepdims=True),1e-15)
    return verts,faces,nm[ids]
others=[gather(o) for o in objects2[1:]]
heads=[]
for radius in [0,24,44]:
    curve=falloff(radius) if radius else np.zeros(len(indices))
    for idx,c,old in zip(indices,curve,original):
        head.data.vertices[idx].co=old+Vector(delta*c)
    head.data.update()
    bpy.context.view_layer.update()
    heads.append(gather(head))
for idx,old in zip(indices,original):head.data.vertices[idx].co=old
head.data.update()
bpy.context.view_layer.update()
def vector(yaw,pitch):
    if yaw=='directed':
        v=np.asarray(scene.camera.matrix_world.translation)-target
        return v/np.linalg.norm(v)
    y,p=map(math.radians,(yaw,pitch))
    return np.array([math.sin(y)*math.cos(p),-math.cos(y)*math.cos(p),math.sin(p)])
def basis(d):
    right=np.cross(d,[0,0,1])
    right/=np.linalg.norm(right)
    return np.stack([right,np.cross(d,right),d],axis=1)
def raster(meshes,d,pixel):
    size=round(120/pixel)
    depth=np.full((size,size),-np.inf)
    owner=np.full((size,size),-1,dtype='i')
    face=np.full((size,size),-1,dtype='i')
    smooth=np.zeros((size,size,3))
    projection=basis(d)
    for k,(verts,faces,normals) in enumerate(meshes):
        pos=(verts-target)@projection*1000
        pos[:,:2]=pos[:,:2]/pixel+size/2
        xyz=pos[faces]
        low=np.ceil(xyz[:,:,:2].min(axis=1)-.5).astype(int).clip(0,size)
        high=np.floor(xyz[:,:,:2].max(axis=1)-.5).astype(int).clip(-1,size-1)
        valid=np.flatnonzero((low<=high).all(axis=1))
        for i in valid:
            lo=low[i];hi=high[i]
            a,b,c=xyz[i]
            ex,ey=b[0]-a[0],b[1]-a[1]
            fx,fy=c[0]-a[0],c[1]-a[1]
            det=ex*fy-ey*fx
            if abs(det)<1e-10:continue
            x=np.arange(lo[0],hi[0]+1)+.5-a[0]
            y=np.arange(lo[1],hi[1]+1)[:,None]+.5-a[1]
            u=(x*fy-y*fx)/det
            v=(y*ex-x*ey)/det
            w=1-u-v
            z=w*a[2]+u*b[2]+v*c[2]
            sub=np.s_[lo[1]:hi[1]+1,lo[0]:hi[0]+1]
            mask=(u>=-1e-10)&(v>=-1e-10)&(w>=-1e-10)&(z>depth[sub])
            if not mask.any():continue
            depth[sub][mask]=z[mask]
            owner[sub][mask]=k
            face[sub][mask]=i
            nn=normals[i]
            vals=w[mask,None]*nn[0]+u[mask,None]*nn[1]+v[mask,None]*nn[2]
            smooth[sub][mask]=vals/np.maximum(np.linalg.norm(vals,axis=1,keepdims=True),1e-15)
    return owner,face,smooth
def evaluate(yaw,pitch,pixel):
    d=vector(yaw,pitch)
    base,tri0,n0=raster([heads[0],*others],d,pixel)
    row=dict(yaw=yaw,pitch=pitch,pixelMM=pixel,views=[])
    for i,radius in enumerate([24,44],1):
        owner,tri1,n1=raster([heads[i],*others],d,pixel)
        active=np.flatnonzero(np.any(dist[tri[0]]<radius,axis=1))
        local0=(base==0)&np.isin(tri0,active)
        local1=(owner==0)&np.isin(tri1,active)
        both=local0&local1
        dot=np.sum(n0[both]*n1[both],axis=1)
        angle=np.degrees(np.arccos(np.clip(dot,-1,1)))
        same=tri0[both]==tri1[both]
        stable=angle[same]
        geometric=lambda h:np.cross(h[0][h[1][active,1]]-h[0][h[1][active,0]],h[0][h[1][active,2]]-h[0][h[1][active,0]])
        na,nb=geometric(heads[0]),geometric(heads[i])
        faceAngle=np.degrees(np.arccos(np.clip((na*nb).sum(axis=1)/(np.linalg.norm(na,axis=1)*np.linalg.norm(nb,axis=1)),-1,1)))
        visible=np.isin(active,tri0[local0])
        changed=(base>=0)^(owner>=0)
        row['views'].append(dict(radius=radius,silhouetteMM2=float(changed.sum()*pixel**2),
            visiblePatchMM2=float(local0.sum()*pixel**2),
            exchangedMM2=float(((base==0)^(owner==0)).sum()*pixel**2),
            switchedMM2=float((~same).sum()*pixel**2),
            stableP95=float(np.percentile(stable,95)) if len(stable) else None,
            faceNormalPeak=float(np.max(faceAngle[visible])) if visible.any() else None,
            normalP95=float(np.percentile(angle,95)) if len(angle) else None,
            normalPeak=float(np.max(angle)) if len(angle) else None,
            commonMM2=float(both.sum()*pixel**2)))
    return row
runs=[]
for yaw,pitch in views+[('directed',0)]:
    row=evaluate(yaw,pitch,.25)
    runs.append(row)
    print(yaw,pitch,[(v['radius'],round(v['silhouetteMM2'],3),round(v['exchangedMM2'],3),round(v['normalP95'] or 0,3)) for v in row['views']],flush=True)
fine=[evaluate(yaw,pitch,.125) for yaw,pitch in [(135,0),(150,0),(0,35),(90,35),(345,35),('directed',0)]]
out=dict(hash=digest,frame=frame,views=runs,fine=fine,objects=len(objects2),cropMM=120,
         version=bpy.app.version_string)
(root/'trace.json').write_text(json.dumps(out,indent=2))
