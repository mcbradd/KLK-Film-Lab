"""CPU-only local surface projections. No render, graphics context or asset export."""
from pathlib import Path
import sys,math,json
sys.path.insert(0,str(Path(__file__).resolve().parent))
from adjust import *
import os,hashlib
source_path=Path(os.environ['MOTION_JSON'])
data=source_path.read_bytes()
motionHash=hashlib.sha256(data).hexdigest()
assert motionHash=='c8428c12378ae2fa72aedecdbddb4c34b46f337c494b4a4e2701086eae770011'
cameras=[f['camera'] for f in json.loads(data)['frames']]
frames=[32.8,32.84375,32.875,32.9375,33,33.0625,33.09375,33.125,33.2]
def camera(frame,yaw):
    index=int(frame);t=frame-index
    a,b=cameras[index],cameras[index+1]
    interp=lambda k:(1-t)*np.asarray(a[k])+t*np.asarray(b[k])
    pos=interp('position');target=interp('target')
    assert interp('roll')==0 and np.max(np.abs((pos-target)[:2]))<1e-9
    d=math.radians(yaw)
    spin=np.array([[math.cos(d),0,math.sin(d)],[0,1,0],[-math.sin(d),0,math.cos(d)]])
    eye=target+spin@(pos-target)
    return eye,spin,float(interp('fov'))
def project(verts,cam):
    eye,rot,fov=cam
    camera_space=(verts[:,[0,2,1]]*[1,1,-1]-eye)@rot
    depth=-camera_space[:,2]
    assert np.min(depth)>.02
    focal=540/math.tan(math.radians(fov/2))
    return np.column_stack([camera_space[:,0]*focal/depth+960,camera_space[:,1]*focal/depth+540,1/depth])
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

def gather_frame(f):
    scene.frame_set(int(f)+1,subframe=f%1)
    target=geo(head)[tip[0]]
    objects2=[head]+[o for o in scene.objects if o.type=='MESH' and not o.hide_render and o!=head]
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
    return target,heads,others
def raster(meshes,cam,center,supersample):
    size=128*supersample
    depth=np.full((size,size),-np.inf)
    owner=np.full((size,size),-1,dtype='i')
    face=np.full((size,size),-1,dtype='i')
    smooth=np.zeros((size,size,3))

    for k,(verts,faces,normals) in enumerate(meshes):
        pos=project(verts,cam)
        pos[:,:2]=(pos[:,:2]-center)*supersample+size/2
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
            vals=w[mask,None]*a[2]*nn[0]+u[mask,None]*b[2]*nn[1]+v[mask,None]*c[2]*nn[2]
            smooth[sub][mask]=vals/np.maximum(np.linalg.norm(vals,axis=1,keepdims=True),1e-15)
    return owner,face,smooth

def compare(frame,yaw,supersample,target,heads,others):
    cam=camera(frame,yaw)
    center=np.round(project(target[None,:],cam)[0,:2])
    base,tri0,n0=raster([heads[0],*others],cam,center,supersample)
    result=dict(frame=frame,yaw=yaw,supersample=supersample,views=[])
    for i,radius in enumerate([24,44],1):
        owner,tri1,n1=raster([heads[i],*others],cam,center,supersample)
        local=np.flatnonzero(np.any(dist[tri[0]]<radius,axis=1))
        patch0=(base==0)&np.isin(tri0,local)
        patch1=(owner==0)&np.isin(tri1,local)
        both=patch0&patch1&(tri0==tri1)
        angles=np.degrees(np.arccos(np.clip(np.sum(n0[both]*n1[both],axis=1),-1,1)))
        silhouette=(base>=0)^(owner>=0)
        ownership=(base==0)^(owner==0)
        assert not np.any(silhouette[[0,-1]]) and not np.any(silhouette[:,[0,-1]])
        coverage=silhouette.reshape(128,supersample,128,supersample).mean((1,3))
        result['views'].append(dict(radius=radius,silhouettePx2=float(silhouette.sum()/supersample**2),
          swappedPx2=float(ownership.sum()/supersample**2),visiblePx2=float(patch0.sum()/supersample**2),
          maxPixelCoverage=float(coverage.max()),halfPixels=int((coverage>=.5).sum()),
          p95=float(np.percentile(angles,95)) if angles.size else None))
    return result
rows=[]
for frame in frames:
    target,heads,others=gather_frame(frame)
    for yaw in [0,150]:
        sample=compare(frame,yaw,4,target,heads,others)
        rows.append(sample)
        print(frame,yaw,[(r['radius'],r['silhouettePx2'],r['swappedPx2'],r['p95']) for r in sample['views']],flush=True)
    if frame==33:
        for yaw in [0,150]:
            rows.append(compare(frame,yaw,8,target,heads,others))
(root/'trace.json').write_text(json.dumps(dict(hash=digest,motionHash=motionHash,viewport=[1920,1080],rows=rows),indent=2))
