import numpy as np,json
from pathlib import Path
d=json.load(open('poses.json'))
ring=d['ring']
def mat(a):return np.array(a).reshape(4,4).T
def project(p,m):
    v=np.c_[p/1000,np.ones(len(p))]@m.T
    q=v[:,:3]/v[:,3,None]
    return np.c_[960*(q[:,0]+1)-.5,540*(1-q[:,1])-.5,q[:,2]]
def compare(row,view):
    m=mat(view['m'])@mat(row['headFrame'])
    p=[np.array(s['points']).reshape(-1,3) for s in row['sets']]
    tris=[np.array(s['indices']).reshape(-1,3) for s in row['sets']]
    xyz=[project(v,m) for v in p]
    polygon=xyz[0][ring]
    box=np.array([polygon[:,:2].min(0),polygon[:,:2].max(0)])
    x,y=np.meshgrid(np.arange(max(0,int(np.floor(box[0,0]))),min(1920,int(np.ceil(box[1,0]))+1)),np.arange(max(0,int(np.floor(box[0,1]))),min(1080,int(np.ceil(box[1,1]))+1)))
    samples=np.c_[x.ravel(),y.ravel()]
    def depth(vertices,faces):
        tri=vertices[faces]
        mask=np.all((tri[:,:,:2].max(1)>=box[0])&(tri[:,:,:2].min(1)<=box[1]),axis=1)
        tri=tri[mask]
        a,b,c=tri.transpose(1,0,2)
        u,v=b-a,c-a
        det=u[:,0]*v[:,1]-u[:,1]*v[:,0]
        results=np.full(len(samples),np.inf)
        for k in range(len(tri)):
            if abs(det[k])<1e-10:continue
            q=samples-a[k,:2]
            s=(q[:,0]*v[k,1]-q[:,1]*v[k,0])/det[k]
            t=(u[k,0]*q[:,1]-u[k,1]*q[:,0])/det[k]
            valid=(s>=0)&(t>=0)&(s+t<=1)
            z=a[k,2]+s*u[k,2]+t*v[k,2]
            results[valid]=np.minimum(results[valid],z[valid])
        return results
    patch=depth(polygon,np.array([[1,2,3],[1,3,0]]))
    actor=depth(xyz[0],tris[0])
    strands=depth(xyz[1],tris[1])
    inside=np.isfinite(patch)
    bare=inside&(patch<actor-1e-8)
    visible=bare&(patch<strands-1e-8)
    return dict(frame=row['f'],view=view['name'],projected=int(inside.sum()),bare=int(bare.sum()),visible=int(visible.sum()),covered=int((bare&~visible).sum()),center=np.round(polygon[:,:2].mean(0),2).tolist())
rows=[compare(row,view) for row in d['data'] for view in row['views']]
Path('trace.json').write_text(json.dumps(rows,indent=2))
for name in sorted({r['view'] for r in rows}):
 subset=[r for r in rows if r['view']==name]
 print(name,'projected',sum(r['projected'] for r in subset),'bare',sum(r['bare'] for r in subset),'visible',sum(r['visible'] for r in subset),'peak',max(r['visible'] for r in subset))
print('peak',max(rows,key=lambda r:r['visible']))
