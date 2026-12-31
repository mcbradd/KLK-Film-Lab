from pose import *
from geometry import *
def cameras(path,frame,yaw):
    source=json.loads(path.read_text())
    frames=source['frames']
    a,b=frames[int(frame)]['camera'],frames[int(frame)+1]['camera']
    def value(k):
        return np.asarray(a[k])+(np.asarray(b[k])-np.asarray(a[k]))*(frame%1)
    center=value('target')
    eye=value('position')
    x=np.clip((frame-4)/10,0,1)
    shift=.19*(1-x*x*(3-2*x))
    center[1]+=shift
    eye[1]+=shift
    assert value('roll')==0 and np.linalg.norm((eye-center)[:2])<1e-6
    rot=Rotation.from_euler('y',yaw,degrees=True).as_matrix()
    return (center+rot@(eye-center))*1000,rot,540/np.tan(np.deg2rad(value('fov')/2))
def projected(values,cam):
    eye,rot,focal=cam
    v=(values-eye)@rot
    z=-v[:,2]
    assert np.min(z)>.01
    return np.c_[v[:,0]*focal/z+960,v[:,1]*focal/z+540,1/z]
def surfaces(mat):
    verts=[];indices=[];offset=0
    for node in doc['nodes']:
        name=node.get('name','')
        if 'mesh' not in node or not name.startswith(('Shared |','Start |')):continue
        prim,=doc['meshes'][node['mesh']]['primitives']
        a=prim['attributes']
        pos=read(a['POSITION'])
        joint=read(a['JOINTS_0']);wt=read(a['WEIGHTS_0'])
        v=np.einsum('nkij,nj,nk->ni',(mat@bind)[joint,:3],np.c_[pos,np.ones(len(pos))],wt)*1000
        verts.append(v)
        indices.append(read(prim['indices']).reshape(-1,3)+offset)
        offset+=len(v)
    return np.concatenate(verts),np.concatenate(indices)
def visibility(points,surface,faces,cam):
    p=projected(points,cam)
    mesh=projected(surface,cam)
    tris=mesh[faces]
    bounds=tris[:,:,:2]
    minxy=bounds.min(axis=1)
    maxxy=bounds.max(axis=1)
    good=np.all((minxy<=p[:,:2].max(axis=0))&(maxxy>=p[:,:2].min(axis=0)),axis=1)
    tris=tris[good];minxy=minxy[good];maxxy=maxxy[good]
    visible=[]
    for q in p:
        if not (0<=q[0]<=1920 and 0<=q[1]<=1080):
            visible.append(False);continue
        where=np.all((minxy<=q[:2])&(maxxy>=q[:2]),axis=1)
        a,b,c=tris[where].transpose(1,0,2)
        u=b-a;v=c-a;w=q-a
        det=u[:,0]*v[:,1]-u[:,1]*v[:,0]
        good=np.abs(det)>1e-15
        x=np.divide(w[:,0]*v[:,1]-w[:,1]*v[:,0],det,out=np.zeros_like(det),where=good)
        y=np.divide(u[:,0]*w[:,1]-u[:,1]*w[:,0],det,out=np.zeros_like(det),where=good)
        inside=good&(x>=-1e-9)&(y>=-1e-9)&(x+y<=1+1e-9)
        z=a[:,2]+u[:,2]*x+v[:,2]*y
        visible.append(not np.any(inside&(z>q[2]+1e-8)))
    return np.array(visible)
def arc(center,frame):
    points=[]
    weights=[]
    for i in range(5):
        life=np.clip((frame-1-i*.93)/10.4,0,1)
        alpha=np.sin(np.pi*life)**1.3*.85
        if alpha==0:continue
        angle=np.linspace(0,np.pi*(1.2+i*.11),89)
        size=1000*(.035+.168*life*life)
        local=np.c_[np.cos(angle),np.sin(angle),np.zeros(len(angle))]*size
        rotation=Rotation.from_euler('XYZ',[.4*np.sin(i*8),.3*np.cos(i*3),i*5+life*6]).as_matrix()
        points.extend(center+local@rotation.T)
        weights.extend([alpha]*(len(angle)))
    return np.array(points),np.array(weights)
