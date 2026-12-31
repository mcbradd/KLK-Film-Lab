from pathlib import Path
import numpy as np,json
from scipy.spatial import cKDTree
root=Path.cwd()
def directions(n):
    i=np.arange(n)
    z=1-2*(i+.5)/n
    a=i*np.pi*(3-np.sqrt(5))
    return np.stack([np.sqrt(1-z*z)*np.cos(a),np.sqrt(1-z*z)*np.sin(a),z],axis=1)
def intersect(points,tri,group,origin,face,direction):
    a,b,c=tri[face].transpose(1,0,2)
    e1=b-a
    e2=c-a
    ray=direction if direction.ndim==1 else direction[origin]
    h=np.cross(ray,e2)
    det=np.einsum('ij,ij->i',e1,h)
    valid=np.abs(det)>1e-14
    invdet=np.divide(1,det,out=np.zeros_like(det),where=valid)
    v=points[origin]-a
    u=np.einsum('ij,ij->i',v,h)*invdet
    q=np.cross(v,e1)
    w=(q@ray if ray.ndim==1 else np.einsum('ij,ij->i',q,ray))*invdet
    t=np.einsum('ij,ij->i',q,e2)*invdet
    hit=valid&(u>=-1e-8)&(w>=-1e-8)&(u+w<=1+1e-8)&(t>1e-6)
    if direction.ndim==2:hit&=t<1
    blocked=np.zeros((3,len(points)),bool)
    blocked[group[face[hit]],origin[hit]]=True
    return blocked
def inspect(frame,n,cone=False):
    d=json.loads((root/f'frame-{frame}.json').read_text())
    tri=[]
    groups=[]
    for m in d['mesh']:
        vertices=np.array(m['positions']).reshape(-1,3)
        faces=np.array(m['indices']).reshape(-1,3)
        tri.append(vertices[faces])
        groups.extend([['body','head','socket'].index(m['kind'])]*len(faces))
        if m['kind']=='body':body=vertices
    tri=np.concatenate(tri)
    groups=np.array(groups)
    target=d['target']
    edge=target['measures']
    faces=target['normals']
    strain=np.array([e['strain'] for e in edge])
    normal=np.array([f['cos'] for f in faces])
    selected=np.flatnonzero(strain>=50)
    worst=np.argmax(strain)
    coords=body[np.array([[e['a'],e['b']] for e in edge])]
    t=np.array([.25,.5,.75])[None,:,None]
    edgepoints=coords[:,0,None]*(1-t)+coords[:,1,None]*t
    bary=np.array([[2/3,1/6,1/6],[1/6,2/3,1/6],[1/6,1/6,2/3],[1/3,1/3,1/3]])
    facepoints=np.einsum('ij,fjk->fik',bary,body[np.array([f['f'] for f in faces])])
    points=np.vstack([edgepoints.reshape(-1,3),facepoints.reshape(-1,3)])
    center=tri.mean(1)
    radius=np.linalg.norm(tri-center[:,None],axis=2).max(1)+1e-8
    blocked=np.zeros((n,3,len(points)),bool)
    for i,ray in enumerate(directions(n)):
        x=np.cross(ray,[0,0,1])
        x/=np.linalg.norm(x)
        basis=np.stack([x,np.cross(ray,x)],axis=1)
        uv=points@basis
        projected=center@basis
        low=uv.min(0)
        high=uv.max(0)
        possible=np.flatnonzero(np.all((projected>=low-radius[:,None])&(projected<=high+radius[:,None]),axis=1))
        candidates=cKDTree(uv).query_ball_point(projected[possible],radius[possible])
        face=np.repeat(possible,list(map(len,candidates)))
        origin=np.concatenate(candidates).astype(int)
        blocked[i]=intersect(points,tri,groups,origin,face,ray)
        if i in [0,n//3,2*n//3]:
            sample=np.arange(0,len(points),max(1,len(points)//5))
            brute=intersect(points[sample],tri,groups,np.repeat(np.arange(len(sample)),len(tri)),np.tile(np.arange(len(tri)),len(sample)),ray)
            assert np.array_equal(brute,blocked[i][:,sample])
    if cone:
        testindices=np.r_[np.arange(3*np.argmax(strain),3*np.argmax(strain)+3),len(edge)*3+np.flatnonzero(np.repeat(normal<0,4))]
        clear=np.flatnonzero((~blocked[:,0,testindices]).any(1))
        print('self-clear',frame,clear.tolist(),flush=True)
        dirs=directions(n)
        probes=[]
        for idx in clear:
            source=dirs[idx]
            right=np.cross(source,[0,0,1])
            right/=np.linalg.norm(right)
            up=np.cross(right,source)
            for ring in [0,.25,.5,1,2,3,4,5]:
                for theta in np.arange(0,360,22.5):
                    vec=source+np.tan(np.radians(ring))*(right*np.cos(np.radians(theta))+up*np.sin(np.radians(theta)))
                    probes.append(vec/np.linalg.norm(vec))
        probes=np.unique(np.round(probes,10),axis=0)
        stats=[]
        patch=points[testindices]
        for ray in probes:
            dot=(center-patch.mean(0))@ray
            perp=center-patch.mean(0)-dot[:,None]*ray
            possible=np.flatnonzero(np.linalg.norm(perp,axis=1)<=(radius+np.linalg.norm(patch-patch.mean(0),axis=1).max()+1e-7))
            face=np.tile(possible,len(patch))
            origin=np.repeat(np.arange(len(patch)),len(possible))
            b=intersect(patch,tri,groups,origin,face,ray)
            stats.append([int((~b[0,:3]).sum()),int((~b[:,:3].any(0)).sum()),int((~b[0,3:]).sum()),int((~b[:,3:].any(0)).sum())])
        stats=np.array(stats)
        print('cone',frame,len(stats),stats.max(0),np.count_nonzero(stats,axis=0),flush=True)
        return dict(frame=frame,probeCount=len(stats),anySamples=stats.max(0).tolist(),directions=np.count_nonzero(stats,axis=0).tolist())
    camera=np.array(d['camera'])
    projection=np.array(d['projection']).reshape(4,4).T
    clip=np.c_[points,np.ones(len(points))]@projection.T
    ndc=clip[:,:3]/clip[:,3:4]
    inframe=(abs(ndc)<=1).all(1)&(clip[:,3]>0)
    directed=np.zeros((3,len(points)),bool)
    for i in range(len(points)):
        directed[:,i]=intersect(points,tri,groups,np.full(len(tri),i),np.arange(len(tri)),camera-points)[...,i]
    size=len(edge)*3
    lengths=np.repeat([e['mm'] for e in edge],3)
    areas=np.repeat([f['area'] for f in faces],4)
    out=dict(frame=frame,look=d['info']['costume'],triangles=len(tri),directions=n,peakStrain=float(strain.max()),p95=float(np.percentile(strain,95)),minCos=float(normal.min()),opposedCount=int((normal<0).sum()))
    def summarize(indices,weights):
        if not len(indices):return None
        b=blocked[:,:,indices]
        v=~b.any(1)
        bodyOnly=~b[:,0]
        w=weights/weights.sum()
        cameraVisible=inframe[indices]&~directed[:,indices].any(0)
        return dict(samples=len(indices),anyVisible=float(v.any(0)@w),meanVisible=float((v@w).mean()),peakVisible=float((v@w).max()),
            selfOnlyAny=float(bodyOnly.any(0)@w),selfOnlyMean=float((bodyOnly@w).mean()),directed=float(cameraVisible@w),
            directedSelfOnly=float((inframe[indices]&~directed[0,indices])@w),inFrame=float(inframe[indices]@w),
            accessoryBlockedMean=float((bodyOnly&b[:,2]) .mean(0)@w),headBlockedMean=float((bodyOnly&b[:,1]).mean(0)@w))
    high=np.flatnonzero(np.repeat(strain>=50,3))
    peak=np.arange(3*worst,3*worst+3)
    opposed=np.flatnonzero(np.repeat(normal<0,4))
    out['severeEdges']=summarize(high,lengths[high])
    out['worstEdge']=summarize(peak,lengths[peak])
    out['opposed']=summarize(size+opposed,areas[opposed])
    out['opposedFaces']=[dict(cos=float(normal[i]),areaMM2=faces[i]['area'],**summarize(size+np.arange(4*i,4*i+4),np.ones(4))) for i in np.flatnonzero(normal<0)]
    out['allFaces']=summarize(size+np.arange(len(areas)),areas)
    out['worstEdgeMM']=edge[worst]['mm']
    out['worstEdgeVisibleSamples']=(~blocked[:,:,peak].any(1)).sum(0).tolist()
    out['highEdges']=[dict(ids=[edge[i]['a'],edge[i]['b']],strain=float(strain[i]),lengthMM=edge[i]['mm'],**summarize(np.arange(i*3,i*3+3),np.ones(3))) for i in selected]
    print(frame,round(out['peakStrain'],2),out['opposedCount'],[(k,tuple(round(out[k][n]*100,1) for n in ['anyVisible','meanVisible','directed','selfOnlyAny'])) for k in ['severeEdges','worstEdge','opposed','allFaces'] if out[k]],flush=True)
    return out
rows=[inspect(frame,384) for frame in [291,298,299]]
(root/'metrics.json').write_text(json.dumps(dict(rows=rows,cone=([inspect(frame,384,True) for frame in [291,299]] if '--cone' in __import__('sys').argv else [])),indent=2))
