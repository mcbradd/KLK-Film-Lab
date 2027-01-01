import * as T from '../vendor/three.js'
import {n,width,cross,add} from './motion.mjs'

// Directional highlights adapted from the lab’s earlier satin gust study.
// Gold identifies one continuous edge, silver marks the opposite edge.
function satin(){
  return new T.ShaderMaterial({
    side:T.DoubleSide,
    vertexShader:`
      attribute vec3 widthAxis;
      varying vec3 N,B;
      varying vec2 st;
      void main(){
        st=uv;
        N=normalMatrix*normal;
        B=normalMatrix*widthAxis;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 N,B;
      varying vec2 st;
      float gloss(vec3 n,vec3 b,vec3 l) {
        vec3 h=normalize(l+vec3(0.,0.,1.));
        float a=dot(h,normalize(cross(b,n)));
        float c=dot(h,b);
        return exp(-63.*a*a-11.*c*c)*smoothstep(.1,.6,dot(n,h));
      }
      void main(){
        vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);
        vec3 b=normalize(B-n*dot(n,B));
        vec3 l=normalize(vec3(-.5,.75,.73));
        float y=abs(st.y*2.-1.);
        float aa=max(.001,fwidth(y)*.52);
        float gold=1.-smoothstep(.016-aa,.016+aa,abs(y-.876));
        gold=max(gold,smoothstep(.968-aa,.968+aa,y));
        float weave=sin(st.y*310.)*(1.-smoothstep(.006,.024,fwidth(st.y)));
        float hem=smoothstep(.9,.96,y);
        vec3 tone=gl_FrontFacing?vec3(.55,.013,.071):vec3(.013,.25,.29);
        vec3 dye=mix(tone,tone*.40,hem);
        float bar=abs(fract(st.x*24.+.5)-.5);
        float line=1.-smoothstep(.025,.045+fwidth(st.x)*18.,bar);
        float inlay=smoothstep(.54,.62,y)*(1.-smoothstep(.69,.75,y));
        dye+=line*inlay*vec3(.35,.15,.10);
        vec3 trim=st.y>.5?vec3(1.,.56,.09):vec3(.62,.78,1.);
        dye=mix(dye,trim,gold);
        vec3 col=dye*(.31+.87*max(0.,dot(n,l))+.045*weave)+trim*gold*.34;
        col+=vec3(1.,.69,.48)*gloss(n,b,l)*.84;
        col+=vec3(.82,.43,.66)*gloss(n,b,normalize(vec3(.61,-.79,.19)))*.72;
        col+=vec3(.63,.29,.19)*gloss(n,b,normalize(vec3(-.47,-.76,.37)));
        col+=vec3(1.,.24,.12)*pow(1.-abs(n.z),3.)*.49;
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  })
}
// Widen the same centerline in the supplied perpendicular frame.
// A small arch catches the highlight. The two hems lie on the frame.
export function model(scene){
  const geo=new T.BufferGeometry(), steps=16, columns=steps+1
  const attr=()=>new T.BufferAttribute(new Float32Array((n+1)*columns*3),3)
  const position=attr(),axis=attr(),indices=[],uv=[]
  for(let i=0;i<=n;i++)for(let j=0;j<=steps;j++){
    uv.push(i/n,j/steps)
    const a=i*columns+j,b=a+columns
    if(i<n&&j<steps)indices.push(a,b,a+1,b,b+1,a+1)
  }
  geo.setIndex(indices)
  geo.setAttribute('position',position)
  geo.setAttribute('widthAxis',axis)
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  const mesh=new T.Mesh(geo,satin())
  mesh.frustumCulled=false
  scene.add(mesh)
  scene.add(new T.HemisphereLight(0xfff7ec,0x7f97be,1.9))
  const light=new T.DirectionalLight(0xfff3ed,2.1)
  light.position.set(3,5,4)
  scene.add(light)
  const clip=new T.Group()
  const brass=new T.MeshStandardMaterial({color:0xffba51,metalness:.4,roughness:.28})
  const slate=new T.MeshStandardMaterial({color:0x202d43,roughness:.25})
  function part(shape,mat,y){
    const obj=new T.Mesh(shape,mat)
    obj.position.y=y
    clip.add(obj)
  }
  part(new T.CylinderGeometry(.073,.073,.80,32),slate,0)
  for(const side of [-1,1]){
    part(new T.CylinderGeometry(.085,.085,.075,32),brass,side*.37)
    part(new T.SphereGeometry(.073,20,12),brass,side*.405)
    part(new T.CylinderGeometry(.079,.079,.014,32),brass,side*.29)
  }
  scene.add(clip)
  return rows=>{
    rows.forEach(({center,tangent,across},i)=>{
      const normal=cross(tangent,across)
      for(let j=0;j<=steps;j++){
        const k=i*columns+j,t=j/steps*2-1
        const p=add(add(center,across,width*t/2),normal,.04*(1-t*t))
        position.setXYZ(k,...p)
        axis.setXYZ(k,...across)
      }
    })
    position.needsUpdate=axis.needsUpdate=true
    geo.computeVertexNormals()
    clip.position.set(...rows[0].center)
    clip.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(...rows[0].across))
  }
}
