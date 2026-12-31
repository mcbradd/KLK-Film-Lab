"""Apply only to a private 07 combined review copy."""
import hashlib
from pathlib import Path
import sys
sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from playback import STAMP, build_id

BUILD = 'c9fa79721c76e929517de66865814776801f5be014baaa51a87bc08a980ea2ab'
old = 'if(rimMode>0.) outgoingLight+=rear*pow(grazing,.7)*light;'
new = '''if(rimMode==2.) outgoingLight+=rear*pow(grazing,.7)*light;
            if(rimMode==3.){
              float edge=1.-smoothstep(.001,.007,vEdgeDistance);
              outgoingLight+=rear*(edge*vec3(.12,.045,.04)+pow(grazing,.85)*vec3(.135,.10,.095));
            }'''

geometry = """if(quill){
      const g=mesh.geometry, pos=g.attributes.position, ids=g.index.array;
      const points=[], welded=new Map(), edges=new Map(), sharp=new Set();
      const vertices=Array.from({length:pos.count},(_,i)=>{
        const p=new s.Vector3().fromBufferAttribute(pos,i);
        const key=p.toArray().join(',');
        if(!welded.has(key))welded.set(key,points.push(p)-1);
        return welded.get(key);
      });
      for(let i=0;i<ids.length;i+=3){
        const tri=[0,1,2].map(j=>vertices[ids[i+j]]);
        const [a,b,c]=tri.map(j=>points[j]);
        const normal=b.clone().sub(a).cross(c.clone().sub(a)).normalize();
        for(let j=0;j<3;j++){
          const u=tri[j],v=tri[(j+1)%3],key=Math.min(u,v)*points.length+Math.max(u,v);
          if(edges.has(key)&&edges.get(key).dot(normal)<.45){
            sharp.add(u);
            sharp.add(v);
          }
          edges.set(key,normal);
        }
      }
      const distances=points.map(p=>{
        let best=Infinity;
        for(const i of sharp)best=Math.min(best,p.distanceToSquared(points[i]));
        return Math.sqrt(best);
      });
      g.setAttribute('edgeDistance',new s.Float32BufferAttribute(vertices.map(i=>distances[i]),1));
    }
    mat.onBeforeCompile=shader=>{
      if(quill){
        shader.vertexShader='attribute float edgeDistance; varying float vEdgeDistance;\\n'+
          shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\\nvEdgeDistance=edgeDistance;');
      }
      shader.fragmentShader=(quill?'varying float vEdgeDistance;\\n':'const float vEdgeDistance=1.;\\n')+shader.fragmentShader;
      shader.uniforms.rimMode"""

def apply(source, destination):
    data = source.read_bytes()
    if hashlib.sha256(data).hexdigest() != BUILD:
        raise ValueError('Expected the combined 07 review build')
    for before, after in [
        (old, new),
        ('mode:{value:2}', 'mode:{value:3}'),
        ('mat.onBeforeCompile=shader=>{\n      shader.uniforms.rimMode',
         "const quill=mat.name==='Quill / midnight satin';\n    "+geometry),
        ("=>'wing-turn-light'", "=>quill?'quill-edge':'wing-edge'"),
    ]:
        assert data.count(before.encode()) == 1
        data = data.replace(before.encode(), after.encode())
    data, count = STAMP.subn(rb'<meta name="dcc-build" id="revision" content="__REVISION__">',data)
    assert count == 1
    stamp = hashlib.sha256(data).hexdigest()
    data = data.replace(b'__REVISION__',stamp.encode(),1)
    with destination.open('xb') as output:
        output.write(data)
    assert build_id(destination)==stamp
    return stamp

if __name__ == '__main__':
    apply(*map(Path, sys.argv[1:3]))
